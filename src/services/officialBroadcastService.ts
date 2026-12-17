import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { CHATZO_LOGO_URL } from '../utils/freshPlaceholders';
import { pruneRoomMessagesToLimit } from '../utils/roomMessageLifecycle';

export const OFFICIAL_BROADCAST_COLLECTION = 'official_broadcasts';
export const OFFICIAL_BROADCAST_ADMIN_ID = '78350001';
export const OFFICIAL_BROADCAST_ADMIN_EMAIL = 'alimansuri7835@gmail.com';

export type OfficialBroadcastCategory = 'event' | 'update' | 'offer' | 'notice';
export type OfficialBroadcastTarget = 'all' | 'inbox_only' | 'rooms_only';

export interface OfficialBroadcast {
  id: string;
  adminUid: string;
  adminUniqueId: string;
  adminName: string;
  title: string;
  message: string;
  category: OfficialBroadcastCategory;
  targetScope: OfficialBroadcastTarget;
  roomsDeliveredCount: number;
  createdAtMs: number;
}

export const BROADCAST_CATEGORY_META: Record<
  OfficialBroadcastCategory,
  { label: string; emoji: string; badgeClass: string }
> = {
  event: {
    label: 'Official Event',
    emoji: '🎉',
    badgeClass: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200',
  },
  update: {
    label: 'App Update',
    emoji: '🚀',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  offer: {
    label: 'Reward / Offer',
    emoji: '💎',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  notice: {
    label: 'Official Notice',
    emoji: '📢',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  },
};

export function isOfficialBroadcastAdmin(
  user: { uniqueId?: string; email?: string } | null | undefined
): boolean {
  if (!user) return false;
  const authEmail = (auth.currentUser?.email || user.email || '').trim().toLowerCase();
  return (
    String(user.uniqueId || '').trim() === OFFICIAL_BROADCAST_ADMIN_ID ||
    authEmail === OFFICIAL_BROADCAST_ADMIN_EMAIL
  );
}

export function formatBroadcastTimestamp(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return 'Just now';
  try {
    const d = new Date(ms);
    const now = new Date();
    const isSameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    if (isSameDay) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString([], {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}

const LAST_READ_LS_PREFIX = 'chatzo_official_broadcast_read_ms_';

export function getLocalLastReadOfficialBroadcastMs(uid?: string): number {
  if (!uid) return 0;
  try {
    const raw = localStorage.getItem(`${LAST_READ_LS_PREFIX}${uid}`);
    const parsed = Number(raw || 0);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function persistLastReadOfficialBroadcastMs(uid: string, latestMs: number): void {
  if (!uid || !Number.isFinite(latestMs) || latestMs <= 0) return;
  try {
    localStorage.setItem(`${LAST_READ_LS_PREFIX}${uid}`, String(latestMs));
  } catch {}
  setDoc(
    doc(db, 'users', uid),
    {
      lastReadOfficialBroadcastMs: latestMs,
    },
    { merge: true }
  ).catch(() => {});
}

/**
 * Dispatches an Official Chatzo Global Broadcast strictly from Master Admin ID 78350001.
 * - Writes one authoritative document to `official_broadcasts/{id}` so EVERY Chatzo user
 *   immediately receives it in their Official Inbox & Alerts (zero fan-out write explosion).
 * - When targeting live chatrooms (`all` or `rooms_only`), also delivers the announcement
 *   directly into every active room's chat feed (`rooms/{roomId}/messages`).
 */
export async function sendOfficialGlobalBroadcast(params: {
  adminUser: { id: string; uniqueId?: string; email?: string; name?: string };
  title: string;
  message: string;
  category: OfficialBroadcastCategory;
  targetScope: OfficialBroadcastTarget;
}): Promise<OfficialBroadcast> {
  if (!isOfficialBroadcastAdmin(params.adminUser)) {
    throw new Error('Only Official Admin ID 78350001 can send global broadcasts.');
  }

  const authUid = auth.currentUser?.uid || params.adminUser.id;
  if (!authUid) {
    throw new Error('Admin login session required to send an official broadcast.');
  }

  const cleanTitle = params.title.trim().slice(0, 80);
  const cleanMessage = params.message.trim().slice(0, 500);
  if (cleanTitle.length < 2) {
    throw new Error('Please enter a short announcement title (at least 2 characters).');
  }
  if (cleanMessage.length < 3) {
    throw new Error('Please enter the announcement message (at least 3 characters).');
  }

  const nowMs = Date.now();
  const catMeta = BROADCAST_CATEGORY_META[params.category] || BROADCAST_CATEGORY_META.notice;
  const shouldDeliverToRooms =
    params.targetScope === 'all' || params.targetScope === 'rooms_only';

  let roomsDeliveredCount = 0;

  if (shouldDeliverToRooms) {
    try {
      const roomsSnap = await getDocs(query(collection(db, 'rooms'), limit(60)));
      const timeLabel = new Date(nowMs).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      const roomBroadcastText = `${catMeta.emoji} [CHATZO OFFICIAL • ${cleanTitle}] ${cleanMessage}`;

      const results = await Promise.allSettled(
        roomsSnap.docs.map(async (roomDoc) => {
          const rData = roomDoc.data();
          if (rData?.isClosed === true) return false;
          await addDoc(collection(db, 'rooms', roomDoc.id, 'messages'), {
            userId: authUid,
            uniqueId: OFFICIAL_BROADCAST_ADMIN_ID,
            userName: 'Chatzo Official',
            userAvatar: CHATZO_LOGO_URL,
            avatarFrame: '',
            equippedBadge: 'OFFICIAL',
            vipTier: 'SVIP',
            vipLevel: 50,
            type: 'system',
            isOfficialBroadcast: true,
            text: roomBroadcastText,
            createdTimeMs: nowMs,
            timestamp: timeLabel,
            createdAt: serverTimestamp(),
          });
          pruneRoomMessagesToLimit(roomDoc.id).catch(() => {});
          return true;
        })
      );

      roomsDeliveredCount = results.filter(
        (r) => r.status === 'fulfilled' && r.value === true
      ).length;
    } catch (err) {
      console.warn('Global chatroom delivery notice:', err);
    }
  }

  const broadcastId = `ob_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
  const docRef = doc(db, OFFICIAL_BROADCAST_COLLECTION, broadcastId);

  const payload = {
    adminUid: authUid,
    adminUniqueId: OFFICIAL_BROADCAST_ADMIN_ID,
    adminName: 'Chatzo Official',
    title: cleanTitle,
    message: cleanMessage,
    category: params.category,
    targetScope: params.targetScope,
    roomsDeliveredCount,
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  };

  await setDoc(docRef, payload);

  return {
    id: broadcastId,
    adminUid: authUid,
    adminUniqueId: OFFICIAL_BROADCAST_ADMIN_ID,
    adminName: 'Chatzo Official',
    title: cleanTitle,
    message: cleanMessage,
    category: params.category,
    targetScope: params.targetScope,
    roomsDeliveredCount,
    createdAtMs: nowMs,
  };
}

export function subscribeToOfficialBroadcasts(
  onUpdate: (items: OfficialBroadcast[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(
    collection(db, OFFICIAL_BROADCAST_COLLECTION),
    orderBy('createdAtMs', 'desc'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: OfficialBroadcast[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, any>;
        const cat = String(data.category || 'notice') as OfficialBroadcastCategory;
        const scope = String(data.targetScope || 'all') as OfficialBroadcastTarget;
        return {
          id: d.id,
          adminUid: String(data.adminUid || ''),
          adminUniqueId: String(data.adminUniqueId || OFFICIAL_BROADCAST_ADMIN_ID),
          adminName: String(data.adminName || 'Chatzo Official'),
          title: String(data.title || 'Official Announcement'),
          message: String(data.message || ''),
          category: ['event', 'update', 'offer', 'notice'].includes(cat) ? cat : 'notice',
          targetScope: ['all', 'inbox_only', 'rooms_only'].includes(scope) ? scope : 'all',
          roomsDeliveredCount: Math.max(0, Number(data.roomsDeliveredCount || 0)),
          createdAtMs: Number(data.createdAtMs || 0),
        };
      });
      onUpdate(list);
    },
    (err) => {
      console.warn('Official broadcasts subscription error:', err);
      onError?.(err);
    }
  );
}

export async function deleteOfficialBroadcastByAdmin(
  broadcastId: string,
  adminUser: { uniqueId?: string; email?: string }
): Promise<void> {
  if (!isOfficialBroadcastAdmin(adminUser)) {
    throw new Error('Only Official Admin ID 78350001 can delete official broadcasts.');
  }
  await deleteDoc(doc(db, OFFICIAL_BROADCAST_COLLECTION, broadcastId));
}
