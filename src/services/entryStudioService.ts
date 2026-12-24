import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { User } from '../types';
import { clampEdgeFadePct } from './giftAddStudioService';

export type EntryCategory = 'entry' | 'couple_entrance';
export type EntryMediaType = 'mp4' | 'gif' | 'webp' | 'png';
export type EntryGrantFilterType = 'event_participants' | 'all_active_users' | 'vip_min_level';

export interface EntryStudioItem {
  id: string;
  title: string;
  type: 'entry';
  category: EntryCategory;
  mediaType: EntryMediaType;
  url: string;
  durationMs: number;
  price: number;
  isActive: boolean;
  fadeEnabled: boolean;
  fadeTop: number;
  fadeBottom: number;
  fadeLeft: number;
  fadeRight: number;
  createdBy: string;
  createdAt?: any;
}

export interface CreateEntryStudioInput {
  title: string;
  category: EntryCategory;
  mediaType: EntryMediaType;
  url: string;
  durationMs: number;
  price: number;
  fadeEnabled?: boolean;
  fadeTop?: number;
  fadeBottom?: number;
  fadeLeft?: number;
  fadeRight?: number;
}

export interface QueuedEntryPlayback {
  queueId: string;
  roomId: string;
  entry: EntryStudioItem;
  user: Pick<User, 'id' | 'uniqueId' | 'name' | 'avatar' | 'vipLevel'>;
  enqueuedAtMs: number;
}

export interface LookedUpUserForGrant {
  docId: string;
  uniqueId: string;
  name: string;
  avatar: string;
  vipLevel: number;
}

export interface ActiveEventOption {
  id: string;
  title: string;
  source: 'events' | 'live_events';
}

export interface EntryGrantLogItem {
  id: string;
  kind: 'direct' | 'event';
  entryId: string;
  targetLabel: string;
  expiresAtMs: number | null;
  equipped?: boolean;
  createdAtMs: number;
}

const ENTRIES_COLLECTION = 'entries';
const EVENT_ENTRY_GRANTS_COLLECTION = 'eventEntryGrants';
const ENTRY_GRANT_LOGS_COLLECTION = 'entryGrantLogs';

export const ENTRY_EDGE_FADE_STYLE = {
  maskImage: 'linear-gradient(to right, transparent, black 12%, black 88%, transparent)',
  WebkitMaskImage: 'linear-gradient(to right, transparent, black 12%, black 88%, transparent)',
} as const;

export function isValidHttpsUrl(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed.startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function subscribeToEntries(
  onUpdate: (entries: EntryStudioItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(collection(db, ENTRIES_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: EntryStudioItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() || {};
        const url = typeof data.url === 'string' ? data.url.trim() : '';
        if (!url.startsWith('https://')) return;
        const category: EntryCategory =
          data.category === 'couple_entrance' ? 'couple_entrance' : 'entry';
        const rawMedia = String(data.mediaType || 'mp4').toLowerCase();
        const mediaType: EntryMediaType =
          rawMedia === 'gif' || rawMedia === 'webp' || rawMedia === 'png'
            ? rawMedia
            : 'mp4';
        items.push({
          id: docSnap.id,
          title: typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'Untitled Entry',
          type: 'entry',
          category,
          mediaType,
          url,
          durationMs:
            Number.isFinite(Number(data.durationMs)) && Number(data.durationMs) > 0
              ? Math.round(Number(data.durationMs))
              : 4000,
          price:
            Number.isFinite(Number(data.price)) && Number(data.price) >= 0
              ? Math.round(Number(data.price))
              : 0,
          isActive: data.isActive !== false,
          fadeEnabled: typeof data.fadeEnabled === 'boolean' ? data.fadeEnabled : true,
          fadeTop: clampEdgeFadePct(data.fadeTop, 12),
          fadeBottom: clampEdgeFadePct(data.fadeBottom, 12),
          fadeLeft: clampEdgeFadePct(data.fadeLeft, 12),
          fadeRight: clampEdgeFadePct(data.fadeRight, 12),
          createdBy: typeof data.createdBy === 'string' ? data.createdBy : '78350001',
          createdAt: data.createdAt,
        });
      });
      onUpdate(items);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function createEntryDoc(input: CreateEntryStudioInput): Promise<string> {
  const title = input.title.trim();
  const url = input.url.trim();
  if (!title) {
    throw new Error('Title is required.');
  }
  if (!isValidHttpsUrl(url)) {
    throw new Error('URL must be a valid direct https:// link.');
  }
  const durationMs =
    Number.isFinite(input.durationMs) && input.durationMs > 0
      ? Math.round(input.durationMs)
      : 4000;
  const price =
    Number.isFinite(input.price) && input.price >= 0 ? Math.round(input.price) : 0;

  const ref = await addDoc(collection(db, ENTRIES_COLLECTION), {
    title,
    type: 'entry',
    category: input.category,
    mediaType: input.mediaType,
    url,
    durationMs,
    price,
    fadeEnabled: typeof input.fadeEnabled === 'boolean' ? input.fadeEnabled : true,
    fadeTop: clampEdgeFadePct(input.fadeTop, 12),
    fadeBottom: clampEdgeFadePct(input.fadeBottom, 12),
    fadeLeft: clampEdgeFadePct(input.fadeLeft, 12),
    fadeRight: clampEdgeFadePct(input.fadeRight, 12),
    isActive: true,
    createdBy: '78350001',
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateEntryFadeDoc(
  entryId: string,
  fade: {
    fadeEnabled: boolean;
    fadeTop: number;
    fadeBottom: number;
    fadeLeft: number;
    fadeRight: number;
  }
): Promise<void> {
  await updateDoc(doc(db, ENTRIES_COLLECTION, entryId), {
    fadeEnabled: Boolean(fade.fadeEnabled),
    fadeTop: clampEdgeFadePct(fade.fadeTop, 12),
    fadeBottom: clampEdgeFadePct(fade.fadeBottom, 12),
    fadeLeft: clampEdgeFadePct(fade.fadeLeft, 12),
    fadeRight: clampEdgeFadePct(fade.fadeRight, 12),
  });
}

export async function toggleEntryActive(entryId: string, isActive: boolean): Promise<void> {
  await updateDoc(doc(db, ENTRIES_COLLECTION, entryId), {
    isActive: Boolean(isActive),
  });
}

export async function deleteEntryDoc(entryId: string): Promise<void> {
  await deleteDoc(doc(db, ENTRIES_COLLECTION, entryId));
}

export function resolveActiveEntryForUser(
  user: Partial<User> | null | undefined,
  entries: EntryStudioItem[]
): EntryStudioItem | null {
  if (!user || !entries.length) return null;
  const activeEntries = entries.filter((item) => item.isActive && isValidHttpsUrl(item.url));
  if (!activeEntries.length) return null;

  const rawActiveEntry = (user as any)?.activeEntry;
  const activeEntryCandidates: string[] = [];
  if (typeof rawActiveEntry === 'string' && rawActiveEntry.trim()) {
    activeEntryCandidates.push(rawActiveEntry.trim());
  } else if (rawActiveEntry && typeof rawActiveEntry === 'object') {
    if (typeof rawActiveEntry.entryId === 'string') activeEntryCandidates.push(rawActiveEntry.entryId.trim());
    if (typeof rawActiveEntry.url === 'string') activeEntryCandidates.push(rawActiveEntry.url.trim());
  }

  const candidates = [
    ...activeEntryCandidates,
    user.activeEntryEffect,
    user.entranceEffect,
  ]
    .map((val) => (typeof val === 'string' ? val.trim() : ''))
    .filter(Boolean);

  for (const candidate of candidates) {
    const byId = activeEntries.find((item) => item.id === candidate);
    if (byId) return byId;
    const byUrl = activeEntries.find((item) => item.url === candidate);
    if (byUrl) return byUrl;
  }
  return null;
}

/**
 * Live lookup of a user document from Firestore `users` by 8-digit uniqueId OR Firebase UID (`id`/doc ID).
 */
export async function lookupUserForEntryGrant(
  rawQuery: string
): Promise<LookedUpUserForGrant | null> {
  const target = rawQuery.trim();
  if (!target) return null;

  // 1. Try direct document lookup by UID first
  try {
    const directSnap = await getDoc(doc(db, 'users', target));
    if (directSnap.exists()) {
      const d = directSnap.data() || {};
      return {
        docId: directSnap.id,
        uniqueId: String(d.uniqueId || directSnap.id),
        name: String(d.name || d.username || 'Chatzo User'),
        avatar: String(d.avatar || ''),
        vipLevel: Number(d.vipLevel || 0),
      };
    }
  } catch {
    // Fall through to query lookups
  }

  // 2. Match `uniqueId`
  const byUniqueSnap = await getDocs(
    query(collection(db, 'users'), where('uniqueId', '==', target), limit(1))
  );
  if (!byUniqueSnap.empty) {
    const s = byUniqueSnap.docs[0];
    const d = s.data() || {};
    return {
      docId: s.id,
      uniqueId: String(d.uniqueId || s.id),
      name: String(d.name || d.username || 'Chatzo User'),
      avatar: String(d.avatar || ''),
      vipLevel: Number(d.vipLevel || 0),
    };
  }

  // 3. Match `id` field
  const byIdFieldSnap = await getDocs(
    query(collection(db, 'users'), where('id', '==', target), limit(1))
  );
  if (!byIdFieldSnap.empty) {
    const s = byIdFieldSnap.docs[0];
    const d = s.data() || {};
    return {
      docId: s.id,
      uniqueId: String(d.uniqueId || s.id),
      name: String(d.name || d.username || 'Chatzo User'),
      avatar: String(d.avatar || ''),
      vipLevel: Number(d.vipLevel || 0),
    };
  }

  return null;
}

/**
 * Grant a saved Entry Studio entry directly to a specific user via Firestore batch.
 */
export async function grantEntryToSpecificUser(params: {
  entry: EntryStudioItem;
  targetUser: LookedUpUserForGrant;
  validityDays: number;
  autoEquip: boolean;
}): Promise<{ expiresAt: number }> {
  const { entry, targetUser, validityDays, autoEquip } = params;
  const safeDays =
    Number.isFinite(validityDays) && validityDays > 0 ? Math.round(validityDays) : 30;
  const expiresAt = Date.now() + safeDays * 24 * 60 * 60 * 1000;

  const batch = writeBatch(db);
  const userEntryRef = doc(db, 'users', targetUser.docId, 'entries', entry.id);

  batch.set(
    userEntryRef,
    {
      entryId: entry.id,
      title: entry.title,
      url: entry.url,
      mediaType: entry.mediaType,
      durationMs: entry.durationMs,
      grantedBy: '78350001',
      source: 'admin_direct',
      expiresAt,
      equipped: Boolean(autoEquip),
      grantedAt: serverTimestamp(),
    },
    { merge: true }
  );

  if (autoEquip) {
    const userRef = doc(db, 'users', targetUser.docId);
    batch.update(userRef, {
      activeEntry: entry.id,
      activeEntryEffect: entry.id,
      entranceEffect: entry.id,
      updatedAt: serverTimestamp(),
    });
  }

  const logRef = doc(collection(db, ENTRY_GRANT_LOGS_COLLECTION));
  batch.set(logRef, {
    entryId: entry.id,
    title: entry.title,
    targetUserDocId: targetUser.docId,
    targetUniqueId: targetUser.uniqueId,
    targetName: targetUser.name,
    expiresAt,
    equipped: Boolean(autoEquip),
    source: 'admin_direct',
    grantedBy: '78350001',
    createdAt: serverTimestamp(),
  });

  await batch.commit();
  return { expiresAt };
}

/**
 * Fetch active events from both `events` and `live_events` collections for the Event / Batch tab.
 */
export async function fetchActiveEventsForEntryGrant(): Promise<ActiveEventOption[]> {
  const results: ActiveEventOption[] = [];
  const seen = new Set<string>();

  for (const colName of ['events', 'live_events'] as const) {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(50)));
      snap.forEach((docSnap) => {
        if (seen.has(docSnap.id)) return;
        const d = docSnap.data() || {};
        if (d.isActive === false || d.active === false || d.status === 'ended') return;
        seen.add(docSnap.id);
        results.push({
          id: docSnap.id,
          title: String(d.title || d.name || docSnap.id),
          source: colName,
        });
      });
    } catch {
      // Skip if collection unavailable
    }
  }

  return results;
}

/**
 * Save a deterministic event/batch grant rule in `eventEntryGrants/${entryId}_${eventId}`.
 */
export async function createEventEntryGrant(params: {
  entry: EntryStudioItem;
  eventId: string;
  eventTitle: string;
  filterType: EntryGrantFilterType;
  minVipLevel?: number;
  validityDays: number;
}): Promise<{ grantId: string; expiresAt: number }> {
  const { entry, eventId, eventTitle, filterType, minVipLevel, validityDays } = params;
  const safeDays =
    Number.isFinite(validityDays) && validityDays > 0 ? Math.round(validityDays) : 30;
  const expiresAt = Date.now() + safeDays * 24 * 60 * 60 * 1000;
  const cleanEventId = eventId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const grantId = `${entry.id}_${cleanEventId}`;

  await setDoc(
    doc(db, EVENT_ENTRY_GRANTS_COLLECTION, grantId),
    {
      entryId: entry.id,
      title: entry.title,
      url: entry.url,
      mediaType: entry.mediaType,
      durationMs: entry.durationMs,
      eventId,
      eventTitle,
      filterType,
      minVipLevel:
        filterType === 'vip_min_level'
          ? Math.max(0, Math.round(Number(minVipLevel || 1)))
          : 0,
      expiresAt,
      grantedBy: '78350001',
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );

  return { grantId, expiresAt };
}

function toMillis(val: any): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val?.toMillis === 'function') return val.toMillis();
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  return 0;
}

/**
 * Live Granted Logs subscription combining direct user grants and event/batch rules for an entry.
 */
export function subscribeToEntryGrantLogs(
  entryId: string,
  onUpdate: (logs: EntryGrantLogItem[]) => void
): () => void {
  let directLogs: EntryGrantLogItem[] = [];
  let eventLogs: EntryGrantLogItem[] = [];

  const emit = () => {
    const merged = [...directLogs, ...eventLogs].sort(
      (a, b) => b.createdAtMs - a.createdAtMs
    );
    onUpdate(merged);
  };

  const unsubDirect = onSnapshot(
    query(
      collection(db, ENTRY_GRANT_LOGS_COLLECTION),
      where('entryId', '==', entryId),
      limit(30)
    ),
    (snap) => {
      directLogs = snap.docs.map((docSnap) => {
        const d = docSnap.data() || {};
        return {
          id: `direct-${docSnap.id}`,
          kind: 'direct',
          entryId: String(d.entryId || entryId),
          targetLabel: `${d.targetName || 'User'} (ID: ${d.targetUniqueId || d.targetUserDocId || '-'})`,
          expiresAtMs: Number(d.expiresAt || 0) || null,
          equipped: Boolean(d.equipped),
          createdAtMs: toMillis(d.createdAt),
        };
      });
      emit();
    },
    () => {}
  );

  const unsubEvent = onSnapshot(
    query(
      collection(db, EVENT_ENTRY_GRANTS_COLLECTION),
      where('entryId', '==', entryId),
      limit(30)
    ),
    (snap) => {
      eventLogs = snap.docs.map((docSnap) => {
        const d = docSnap.data() || {};
        const filterDesc =
          d.filterType === 'all_active_users'
            ? 'All Active Users'
            : d.filterType === 'vip_min_level'
            ? `VIP >= ${d.minVipLevel || 1}`
            : `Event: ${d.eventTitle || d.eventId || 'Event'}`;
        return {
          id: `event-${docSnap.id}`,
          kind: 'event',
          entryId: String(d.entryId || entryId),
          targetLabel: filterDesc,
          expiresAtMs: Number(d.expiresAt || 0) || null,
          createdAtMs: toMillis(d.createdAt),
        };
      });
      emit();
    },
    () => {}
  );

  return () => {
    unsubDirect();
    unsubEvent();
  };
}

/**
 * Auto-applies / claims eligible unexpired `eventEntryGrants` into `users/{userDocId}/entries/{entryId}`
 * when a matching user opens Backpack or joins an event room (idempotent via deterministic doc ID).
 */
export async function claimEligibleEventEntryGrantsForUser(
  user: Partial<User> | null | undefined,
  roomOrEventId?: string
): Promise<number> {
  if (!user?.id || user.id.startsWith('u-')) return 0;
  try {
    const snap = await getDocs(query(collection(db, EVENT_ENTRY_GRANTS_COLLECTION), limit(40)));
    if (snap.empty) return 0;
    const now = Date.now();
    const userVip = Number(user.vipLevel || 0);
    let claimedCount = 0;

    for (const grantSnap of snap.docs) {
      const g = grantSnap.data() || {};
      const entryId = String(g.entryId || '').trim();
      const url = String(g.url || '').trim();
      const expiresAt = Number(g.expiresAt || 0);
      if (!entryId || !url.startsWith('https://')) continue;
      if (expiresAt > 0 && expiresAt < now) continue;

      let eligible = false;
      if (g.filterType === 'all_active_users') {
        eligible = true;
      } else if (g.filterType === 'vip_min_level') {
        eligible = userVip >= Number(g.minVipLevel || 1);
      } else if (g.filterType === 'event_participants') {
        if (roomOrEventId && g.eventId === roomOrEventId) {
          eligible = true;
        } else if (g.eventId) {
          try {
            const pSnap = await getDoc(
              doc(db, 'live_events', String(g.eventId), 'participants', user.id)
            );
            eligible = pSnap.exists();
          } catch {
            eligible = false;
          }
        }
      }

      if (!eligible) continue;

      const userEntryRef = doc(db, 'users', user.id, 'entries', entryId);
      const existing = await getDoc(userEntryRef);
      if (existing.exists()) continue;

      await setDoc(userEntryRef, {
        entryId,
        title: String(g.title || 'Event Entry'),
        url,
        mediaType: String(g.mediaType || 'mp4'),
        durationMs: Number(g.durationMs || 4000),
        grantedBy: '78350001',
        source: `event:${g.eventId || 'batch'}`,
        expiresAt: expiresAt || null,
        equipped: false,
        grantedAt: serverTimestamp(),
      });
      claimedCount += 1;
    }

    return claimedCount;
  } catch {
    return 0;
  }
}
