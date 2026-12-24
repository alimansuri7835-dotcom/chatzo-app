import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { Room, User } from '../types';
import { DEFAULT_AVATAR_DATA_URI } from '../utils/freshPlaceholders';

export interface RecentRoomEntry {
  roomId: string;
  title: string;
  coverUrl: string;
  hostName: string;
  memberCount: number;
  visitedAt: number;
}

export const MAX_RECENT_ROOMS = 10;
export const RECENT_ROOMS_STORAGE_KEY = 'chatzo_recent_rooms_v2';
export const LEGACY_RECENT_ROOMS_STORAGE_KEY = 'chatzo_recent_rooms_24h';
export const RECENT_ROOMS_UPDATED_EVENT = 'chatzo-recent-rooms-updated';

function getUserStorageKey(userId?: string): string {
  const cleanId = (userId || '').trim();
  if (cleanId && !cleanId.startsWith('u-') && cleanId !== 'guest') {
    return `${RECENT_ROOMS_STORAGE_KEY}_${cleanId}`;
  }
  return RECENT_ROOMS_STORAGE_KEY;
}

function getEffectiveFirestoreUid(userId?: string): string | null {
  const authUid = auth.currentUser?.uid || '';
  if (authUid && !authUid.startsWith('u-')) return authUid;
  const cleanId = (userId || '').trim();
  if (cleanId && !cleanId.startsWith('u-') && cleanId !== 'guest' && cleanId !== 'host-id') {
    return cleanId;
  }
  return null;
}

function sanitizeRoomDocId(roomId: string): string {
  return encodeURIComponent(roomId).replace(/\./g, '%2E').slice(0, 120);
}

function isValidRoomId(roomId: unknown): roomId is string {
  if (typeof roomId !== 'string') return false;
  const trimmed = roomId.trim();
  return Boolean(trimmed && !trimmed.startsWith('room-') && trimmed !== 'official-office');
}

function normalizeEntry(raw: any): RecentRoomEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const roomId = typeof raw.roomId === 'string' ? raw.roomId.trim() : '';
  if (!isValidRoomId(roomId)) return null;

  const visitedAtRaw = Number(raw.visitedAt ?? raw.enteredAt ?? 0);
  const visitedAt = Number.isFinite(visitedAtRaw) && visitedAtRaw > 0 ? visitedAtRaw : 0;

  return {
    roomId,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : 'Chatzo Room',
    coverUrl: typeof raw.coverUrl === 'string' ? raw.coverUrl.trim() : '',
    hostName: typeof raw.hostName === 'string' && raw.hostName.trim() ? raw.hostName.trim() : 'Host',
    memberCount: Math.max(0, Math.round(Number(raw.memberCount ?? 0) || 0)),
    visitedAt,
  };
}

/**
 * Deduplicates by roomId (keeping newest visitedAt), sorts newest first,
 * and keeps strictly the latest 10 entries. No 24h expiration filter.
 */
export function normalizeAndDedupeRecentRooms(rawList: unknown[]): RecentRoomEntry[] {
  const byRoomId = new Map<string, RecentRoomEntry>();

  for (const item of rawList) {
    const entry = normalizeEntry(item);
    if (!entry) continue;
    const prev = byRoomId.get(entry.roomId);
    if (!prev || entry.visitedAt >= prev.visitedAt) {
      byRoomId.set(entry.roomId, {
        roomId: entry.roomId,
        title:
          entry.title !== 'Chatzo Room' ? entry.title : prev?.title || entry.title,
        coverUrl: entry.coverUrl || prev?.coverUrl || '',
        hostName:
          entry.hostName !== 'Host' ? entry.hostName : prev?.hostName || entry.hostName,
        memberCount: entry.memberCount || prev?.memberCount || 0,
        visitedAt: entry.visitedAt,
      });
    }
  }

  return Array.from(byRoomId.values())
    .sort((a, b) => b.visitedAt - a.visitedAt)
    .slice(0, MAX_RECENT_ROOMS);
}

function safeParseArray(json: string | null): unknown[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function readLocalRecentRooms(userId?: string): RecentRoomEntry[] {
  try {
    const userKey = getUserStorageKey(userId);
    const userItems = userKey !== RECENT_ROOMS_STORAGE_KEY ? safeParseArray(localStorage.getItem(userKey)) : [];
    const globalItems = safeParseArray(localStorage.getItem(RECENT_ROOMS_STORAGE_KEY));
    const legacyItems = safeParseArray(localStorage.getItem(LEGACY_RECENT_ROOMS_STORAGE_KEY));
    const merged = normalizeAndDedupeRecentRooms([...userItems, ...globalItems, ...legacyItems]);
    return merged;
  } catch {
    return [];
  }
}

function writeLocalRecentRooms(entries: unknown[], userId?: string): RecentRoomEntry[] {
  const normalized = normalizeAndDedupeRecentRooms(entries);
  try {
    const serialized = JSON.stringify(normalized);
    localStorage.setItem(RECENT_ROOMS_STORAGE_KEY, serialized);
    const userKey = getUserStorageKey(userId);
    if (userKey !== RECENT_ROOMS_STORAGE_KEY) {
      localStorage.setItem(userKey, serialized);
    }
    // Remove legacy 24h key once migrated so no stale schema remains
    localStorage.removeItem(LEGACY_RECENT_ROOMS_STORAGE_KEY);
  } catch {
    // Ignore storage quota errors
  }
  return normalized;
}

function buildEntryFromRoom(room: Room): RecentRoomEntry {
  const seatedCount = Array.isArray(room.seats)
    ? room.seats.filter((s) => s && s.user !== null).length
    : 0;
  const memberCount = Math.max(0, Number(room.onlineCount ?? 0), seatedCount);
  const coverUrl = String(
    room.coverImage || room.wallpaper || room.avatar || room.host?.avatar || ''
  ).trim();
  const hostName = String(room.host?.name || room.host?.username || 'Host').trim() || 'Host';

  return {
    roomId: room.id,
    title: String(room.title || `${hostName}'s Room`).trim(),
    coverUrl,
    hostName,
    memberCount,
    visitedAt: Date.now(),
  };
}

/**
 * Records/upserts a visited room into localStorage (immediately) and
 * Firestore `users/{uid}/recentRooms/{roomId}` (when logged in).
 * Deduplicates by roomId, sorts newest first, keeps latest 10.
 */
export async function recordRecentRoomVisit(
  room: Room,
  user?: { id?: string } | null
): Promise<RecentRoomEntry[]> {
  if (!room || !isValidRoomId(room.id)) {
    return readLocalRecentRooms(user?.id);
  }

  const entry = buildEntryFromRoom(room);
  const currentLocal = readLocalRecentRooms(user?.id);
  const updated = writeLocalRecentRooms([entry, ...currentLocal], user?.id);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(RECENT_ROOMS_UPDATED_EVENT, { detail: updated })
    );
  }

  const uid = getEffectiveFirestoreUid(user?.id);
  if (uid) {
    try {
      const ref = doc(db, 'users', uid, 'recentRooms', sanitizeRoomDocId(entry.roomId));
      await setDoc(ref, entry, { merge: true });
    } catch (err) {
      console.warn('Recent room Firestore upsert skipped:', err);
    }
  }

  return updated;
}

/**
 * Loads the user's last 10 visited chatrooms with NO 24h expiration filter.
 * Combines Firestore `users/{uid}/recentRooms` (if logged in) and localStorage fallback.
 */
export async function fetchRecentRooms(userId?: string): Promise<RecentRoomEntry[]> {
  const localEntries = readLocalRecentRooms(userId);
  const uid = getEffectiveFirestoreUid(userId);
  if (!uid) {
    return localEntries;
  }

  try {
    const q = query(
      collection(db, 'users', uid, 'recentRooms'),
      orderBy('visitedAt', 'desc'),
      limit(MAX_RECENT_ROOMS)
    );
    const snap = await getDocs(q);
    const remoteEntries: unknown[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      remoteEntries.push({
        ...data,
        roomId: data.roomId || docSnap.id,
      });
    });

    const merged = writeLocalRecentRooms([...remoteEntries, ...localEntries], userId);
    return merged;
  } catch (err) {
    console.warn('Recent rooms Firestore load fallback to local:', err);
    return localEntries;
  }
}

/**
 * Clears all saved recent room history (Firestore subcollection + localStorage).
 */
export async function clearRecentRoomsHistory(userId?: string): Promise<void> {
  try {
    localStorage.removeItem(RECENT_ROOMS_STORAGE_KEY);
    localStorage.removeItem(LEGACY_RECENT_ROOMS_STORAGE_KEY);
    const userKey = getUserStorageKey(userId);
    if (userKey !== RECENT_ROOMS_STORAGE_KEY) {
      localStorage.removeItem(userKey);
    }
  } catch {
    // Ignore storage errors
  }

  const uid = getEffectiveFirestoreUid(userId);
  if (uid) {
    try {
      const snap = await getDocs(
        query(collection(db, 'users', uid, 'recentRooms'), limit(50))
      );
      await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
    } catch (err) {
      console.warn('Recent rooms Firestore clear skipped:', err);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(RECENT_ROOMS_UPDATED_EVENT, { detail: [] }));
  }
}

/**
 * Builds a minimal clickable Room snapshot when a recently visited room is not
 * currently present in the live AppContext rooms list.
 */
export function buildFallbackRoomFromRecent(entry: RecentRoomEntry): Room {
  const hostUser: User = {
    id: `host_${entry.roomId}`,
    uniqueId: '',
    name: entry.hostName || 'Host',
    username: (entry.hostName || 'host').toLowerCase().replace(/\s+/g, '_'),
    avatar: entry.coverUrl || DEFAULT_AVATAR_DATA_URI,
    gender: 'male',
    age: 22,
    isProfileCompleted: true,
    followersCount: 0,
    followingCount: 0,
    friendsCount: 0,
    coins: 0,
    diamonds: 0,
    earningsBalance: 0,
    level: 1,
    vipTier: 'none',
    exp: 0,
    nextLevelExp: 100,
    charisma: 0,
    contribution: 0,
    bio: 'Live on Chatzo',
    state: 'India',
    badges: [],
    tags: ['Party'],
    tag: 'Party',
    isHost: true,
  } as unknown as User;

  return {
    id: entry.roomId,
    title: entry.title || 'Chatzo Room',
    category: 'Party',
    host: hostUser,
    onlineCount: Math.max(0, entry.memberCount || 0),
    level: 1,
    roomLevel: 1,
    seatCapacity: 10,
    seats: [],
    coverImage: entry.coverUrl || undefined,
    avatar: entry.coverUrl || undefined,
  };
}
