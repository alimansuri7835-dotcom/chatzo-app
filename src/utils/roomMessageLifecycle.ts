import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { RoomChatMessage } from '../types';

export const LATEST_ENTRY_MSG_DOC_ID = '__latest_room_entry__';
export const MAX_VISIBLE_ROOM_MESSAGES = 20;
export const ROOM_CLOSE_MESSAGE_TTL_MS = 60 * 60 * 1000; // 1 hour

export type TimestampedRoomMessage = RoomChatMessage & {
  createdTimeMs?: number;
  clientCreatedTimeMs?: number;
  isLatestEntryNotice?: boolean;
};

const pruneCooldownByRoom = new Map<string, number>();
const pruneInFlightRooms = new Set<string>();
const purgeInFlightRooms = new Set<string>();
const postCloseTimersByRoom = new Map<string, ReturnType<typeof setTimeout>>();

export function isRoomEntryNoticeMessage(msg: {
  id?: string;
  type?: string;
  text?: string;
  isLatestEntryNotice?: boolean;
}): boolean {
  if (!msg) return false;
  if (msg.id === LATEST_ENTRY_MSG_DOC_ID || msg.isLatestEntryNotice) return true;
  if (msg.type !== 'action') return false;
  const lower = (msg.text || '').toLowerCase();
  return (
    lower.includes('entered the room') ||
    lower.includes('joined the room') ||
    lower.includes('arrived with')
  );
}

export function isRoomLeaveNoticeMessage(msg: {
  type?: string;
  text?: string;
}): boolean {
  if (!msg || msg.type !== 'action') return false;
  return (msg.text || '').toLowerCase().includes('left the room');
}

export function isRoomSeatChangeNoticeMessage(msg: {
  type?: string;
  text?: string;
}): boolean {
  if (!msg || msg.type !== 'action') return false;
  const lower = (msg.text || '').toLowerCase();
  return (
    lower.includes('took seat') ||
    lower.includes('switched to seat') ||
    lower.includes('changed seat') ||
    lower.includes('left seat')
  );
}

/**
 * Filters a room's message stream so that:
 * 1. Cleared messages (before roomChatClearedAtMs) are excluded.
 * 2. Leave-room & seat-change notices are excluded.
 * 3. Real-time "entered the room" notices remain visible for users currently in the room.
 * 4. Strictly the most recent 20 messages are returned.
 */
export function filterAndCapRoomMessages(
  rawMessages: TimestampedRoomMessage[],
  clearedAtMs: number = 0
): TimestampedRoomMessage[] {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) return [];

  // 1. Exclude cleared, leave-room, and seat-change notices
  const baseEligible = rawMessages.filter((m) => {
    if (isRoomLeaveNoticeMessage(m) || isRoomSeatChangeNoticeMessage(m)) {
      return false;
    }
    if (clearedAtMs > 0) {
      const effectiveMs = Math.max(
        Number(m.createdTimeMs || 0),
        Number(m.clientCreatedTimeMs || 0)
      );
      if (effectiveMs > 0 && effectiveMs < clearedAtMs) {
        return false;
      }
    }
    return true;
  });

  // 2. Keep only the most recent 20 messages
  if (baseEligible.length <= MAX_VISIBLE_ROOM_MESSAGES) {
    return baseEligible;
  }
  return baseEligible.slice(-MAX_VISIBLE_ROOM_MESSAGES);
}

/**
 * Checks whether a raw Firestore message snapshot contains legacy leave/seat-change docs
 * or more than 20 docs so pruning should run.
 */
export function needsRoomMessagePruning(rawMessages: TimestampedRoomMessage[]): boolean {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) return false;
  if (rawMessages.length > MAX_VISIBLE_ROOM_MESSAGES) return true;
  for (const m of rawMessages) {
    if (isRoomLeaveNoticeMessage(m) || isRoomSeatChangeNoticeMessage(m)) {
      return true;
    }
  }
  return false;
}

/**
 * Publishes a real-time room entry message with a unique document ID so every active
 * user currently in the room sees "[DP] Name entered the room" immediately without
 * overwriting previous live entrants.
 */
export async function publishRoomEntryMessage(
  roomId: string,
  entryDocId: string,
  payload: {
    userId: string;
    uniqueId: string;
    userName: string;
    userAvatar: string;
    avatarFrame: string;
    equippedBadge: string;
    vipTier: string;
    vipLevel: number;
    createdTimeMs?: number;
  }
): Promise<void> {
  if (!roomId || !payload.userId) return;
  const nowMs = payload.createdTimeMs ?? Date.now();
  const docId =
    entryDocId && entryDocId.trim()
      ? entryDocId.trim()
      : `entry-${payload.userId}-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'rooms', roomId, 'messages', docId), {
    userId: payload.userId,
    uniqueId: payload.uniqueId || '',
    userName: payload.userName || 'Chatzo User',
    userAvatar: payload.userAvatar || '',
    avatarFrame: payload.avatarFrame || '',
    equippedBadge: payload.equippedBadge || '',
    vipTier: payload.vipTier || 'none',
    vipLevel: payload.vipLevel ?? 0,
    type: 'action',
    isLatestEntryNotice: true,
    text: `${payload.userName || 'Chatzo User'} entered the room`,
    createdTimeMs: nowMs,
    createdAt: serverTimestamp(),
    timestamp: new Date(nowMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });
}

/**
 * Legacy helper retained for compatibility — publishes a real-time entry message.
 */
export async function upsertLatestRoomEntryMessage(
  roomId: string,
  payload: {
    userId: string;
    uniqueId: string;
    userName: string;
    userAvatar: string;
    avatarFrame: string;
    equippedBadge: string;
    vipTier: string;
    vipLevel: number;
    createdTimeMs?: number;
  }
): Promise<void> {
  const nowMs = payload.createdTimeMs ?? Date.now();
  const docId = `entry-${payload.userId}-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
  await publishRoomEntryMessage(roomId, docId, payload);
}

/**
 * Throttled background pruner: deletes legacy leave/seat-change docs
 * and automatically removes any messages older than the most recent 20 from Firestore.
 */
export async function pruneRoomMessagesToLimit(
  roomId: string,
  options?: { force?: boolean }
): Promise<void> {
  if (!roomId) return;
  const now = Date.now();
  const lastRun = pruneCooldownByRoom.get(roomId) || 0;
  if (!options?.force && now - lastRun < 2500) return;
  if (pruneInFlightRooms.has(roomId)) return;

  pruneInFlightRooms.add(roomId);
  pruneCooldownByRoom.set(roomId, now);

  try {
    const messagesCol = collection(db, 'rooms', roomId, 'messages');
    const snap = await getDocs(query(messagesCol, orderBy('createdAt', 'desc'), limit(120)));
    if (snap.empty) return;

    const toDeleteRefs: ReturnType<typeof doc>[] = [];
    const keptRefs: Array<{ id: string; ref: ReturnType<typeof doc> }> = [];

    snap.docs.forEach((docSnap) => {
      const d = docSnap.data();
      const msgShape = {
        id: docSnap.id,
        type: d.type,
        text: d.text,
        isLatestEntryNotice: d.isLatestEntryNotice,
      };

      if (isRoomLeaveNoticeMessage(msgShape) || isRoomSeatChangeNoticeMessage(msgShape)) {
        toDeleteRefs.push(docSnap.ref);
        return;
      }

      keptRefs.push({ id: docSnap.id, ref: docSnap.ref });
    });

    // Any valid messages beyond the 20 most recent are automatically removed
    if (keptRefs.length > MAX_VISIBLE_ROOM_MESSAGES) {
      const overflow = keptRefs.slice(MAX_VISIBLE_ROOM_MESSAGES);
      overflow.forEach((item) => toDeleteRefs.push(item.ref));
    }

    if (toDeleteRefs.length === 0) return;

    // Delete in safe batches of 400
    for (let i = 0; i < toDeleteRefs.length; i += 400) {
      const batch = writeBatch(db);
      toDeleteRefs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }
  } catch (err) {
    console.warn('Room message prune note:', err);
  } finally {
    pruneInFlightRooms.delete(roomId);
  }
}

/**
 * Deletes ALL messages in a closed chatroom once 1 hour has elapsed since close,
 * and stamps chatClearedAt + clears closedAtMs so clients never see stale messages.
 */
export async function purgeAllRoomMessagesAfterClose(
  roomId: string,
  clearedAtMs: number = Date.now()
): Promise<boolean> {
  if (!roomId || purgeInFlightRooms.has(roomId)) return false;
  purgeInFlightRooms.add(roomId);

  try {
    const messagesCol = collection(db, 'rooms', roomId, 'messages');
    let remaining = true;
    let safetyLoops = 0;
    while (remaining && safetyLoops < 20) {
      safetyLoops++;
      const snap = await getDocs(query(messagesCol, limit(400)));
      if (snap.empty) {
        remaining = false;
        break;
      }
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      if (snap.size < 400) {
        remaining = false;
      }
    }

    await setDoc(
      doc(db, 'rooms', roomId),
      {
        chatClearedAt: clearedAtMs,
        closedAtMs: null,
        lastAutoCleanedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch (err) {
    console.warn('Post-close room message cleanup note:', err);
    return false;
  } finally {
    purgeInFlightRooms.delete(roomId);
  }
}

export function cancelPostCloseRoomCleanup(roomId: string): void {
  if (!roomId) return;
  const existing = postCloseTimersByRoom.get(roomId);
  if (existing) {
    clearTimeout(existing);
    postCloseTimersByRoom.delete(roomId);
  }
}

/**
 * Schedules an automatic 1-hour cleanup timer after a room closes.
 * Before deleting, re-checks Firestore to ensure the room is still closed and empty.
 */
export function schedulePostCloseRoomCleanup(roomId: string, closedAtMs: number): void {
  if (!roomId || !closedAtMs || typeof window === 'undefined') return;
  cancelPostCloseRoomCleanup(roomId);

  const elapsed = Date.now() - closedAtMs;
  const delayMs = Math.max(0, ROOM_CLOSE_MESSAGE_TTL_MS - elapsed);

  const timer = setTimeout(async () => {
    postCloseTimersByRoom.delete(roomId);
    try {
      const snap = await getDoc(doc(db, 'rooms', roomId));
      if (!snap.exists()) return;
      const data = snap.data();
      const docClosedAt = Number(data?.closedAtMs || 0);
      const docOnline = Number(data?.onlineCount || 0);
      if (
        docClosedAt > 0 &&
        docOnline <= 0 &&
        Date.now() - docClosedAt >= ROOM_CLOSE_MESSAGE_TTL_MS - 1000
      ) {
        await purgeAllRoomMessagesAfterClose(roomId, Date.now());
      }
    } catch {
      // Non-blocking background check
    }
  }, delayMs);

  postCloseTimersByRoom.set(roomId, timer);
}
