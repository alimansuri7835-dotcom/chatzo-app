import {
  ref,
  onValue,
  get,
  set,
  update,
  push,
  remove,
  runTransaction,
  query,
  orderByChild,
  limitToLast,
  onDisconnect,
  serverTimestamp,
} from 'firebase/database';
import { rtdb } from '../lib/firebase';
import { RoomChatMessage } from '../types';

let rtdbDisabledForSession = false;
let rtdbConnectedForSession = false;
let rtdbConnListenerInitialized = false;
const rtdbConnSubscribers = new Set<(connected: boolean) => void>();

function ensureRtdbConnectionMonitor(): void {
  if (rtdbConnListenerInitialized || !rtdb || rtdbDisabledForSession) return;
  rtdbConnListenerInitialized = true;
  try {
    const connRef = ref(rtdb, '.info/connected');
    onValue(
      connRef,
      (snap) => {
        const connected = snap.val() === true;
        rtdbConnectedForSession = connected;
        rtdbConnSubscribers.forEach((cb) => {
          try {
            cb(connected);
          } catch {}
        });
      },
      () => {
        rtdbConnectedForSession = false;
        rtdbConnSubscribers.forEach((cb) => {
          try {
            cb(false);
          } catch {}
        });
      }
    );
  } catch {
    rtdbConnectedForSession = false;
  }
}

export function isRtdbAvailable(): boolean {
  return Boolean(rtdb) && !rtdbDisabledForSession;
}

export function isRtdbConnectedNow(): boolean {
  ensureRtdbConnectionMonitor();
  return isRtdbAvailable() && rtdbConnectedForSession;
}

export function subscribeToRtdbConnectionState(
  onChange: (connected: boolean) => void
): () => void {
  if (!isRtdbAvailable()) {
    onChange(false);
    return () => {};
  }
  ensureRtdbConnectionMonitor();
  rtdbConnSubscribers.add(onChange);
  onChange(rtdbConnectedForSession);
  return () => {
    rtdbConnSubscribers.delete(onChange);
  };
}

export function markRtdbUnavailable(): void {
  rtdbDisabledForSession = true;
  rtdbConnectedForSession = false;
}

function stripUndefinedForRtdb<T>(value: T): T {
  if (value === undefined || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => (item === undefined ? null : stripUndefinedForRtdb(item))) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = stripUndefinedForRtdb(v);
    }
  }
  return out as T;
}

export interface RtdbMicStatus {
  userId: string;
  seatIndex: number;
  isMuted: boolean;
  updatedAt: number;
}

/**
 * Subscribe to live room seats in Firebase Realtime Database (`rooms/{roomId}/seats`).
 */
export function subscribeToRtdbRoomSeats(
  roomId: string,
  onSeats: (seats: any[]) => void,
  onError?: () => void
): () => void {
  if (!isRtdbAvailable() || !rtdb || !roomId) {
    return () => {};
  }

  const seatsRef = ref(rtdb, `rooms/${roomId}/seats`);
  const unsub = onValue(
    seatsRef,
    (snapshot) => {
      if (!snapshot.exists()) return;
      const val = snapshot.val();
      if (Array.isArray(val)) {
        onSeats(val);
      } else if (val && typeof val === 'object') {
        const list = Object.keys(val)
          .sort((a, b) => Number(a) - Number(b))
          .map((key) => val[key]);
        onSeats(list);
      }
    },
    () => {
      markRtdbUnavailable();
      if (onError) onError();
    }
  );

  return unsub;
}

/**
 * Subscribe to live mic status map in Firebase Realtime Database (`rooms/{roomId}/micStatus`).
 */
export function subscribeToRtdbMicStatus(
  roomId: string,
  onMicMap: (micMap: Record<string, RtdbMicStatus>) => void,
  onError?: () => void
): () => void {
  if (!isRtdbAvailable() || !rtdb || !roomId) {
    return () => {};
  }

  const micRef = ref(rtdb, `rooms/${roomId}/micStatus`);
  const unsub = onValue(
    micRef,
    (snapshot) => {
      const val = snapshot.val();
      onMicMap(val && typeof val === 'object' ? val : {});
    },
    () => {
      markRtdbUnavailable();
      if (onError) onError();
    }
  );

  return unsub;
}

/**
 * Subscribe to live room chat messages in Firebase Realtime Database (`rooms/{roomId}/messages`).
 */
export function subscribeToRtdbRoomMessages(
  roomId: string,
  onMessages: (messages: RoomChatMessage[]) => void,
  onError?: () => void
): () => void {
  if (!isRtdbAvailable() || !rtdb || !roomId) {
    return () => {};
  }

  const msgsQuery = query(
    ref(rtdb, `rooms/${roomId}/messages`),
    orderByChild('createdTimeMs'),
    limitToLast(30)
  );

  const unsub = onValue(
    msgsQuery,
    (snapshot) => {
      const msgs: RoomChatMessage[] = [];
      snapshot.forEach((childSnap) => {
        const d = childSnap.val();
        if (!d) return;
        msgs.push({
          id: childSnap.key || `rtdb-${Date.now()}`,
          userId: d.userId,
          userName: d.userName,
          userAvatar: d.userAvatar,
          avatarFrame: d.avatarFrame,
          equippedBadge: d.equippedBadge,
          vipTier: d.vipTier || 'none',
          vipLevel: typeof d.vipLevel === 'number' ? d.vipLevel : 0,
          uniqueId: d.uniqueId,
          type: d.type || 'chat',
          text: d.text || '',
          timestamp: d.timestamp || 'Now',
          emojiDetails: d.emojiDetails,
        });
      });
      onMessages(msgs);
    },
    () => {
      markRtdbUnavailable();
      if (onError) onError();
    }
  );

  return unsub;
}

/**
 * Seed or sync initial seat structure in RTDB without touching Firestore.
 */
export async function syncRtdbSeatsSnapshot(roomId: string, seats: any[]): Promise<boolean> {
  if (!isRtdbAvailable() || !rtdb || !roomId) return false;
  try {
    await set(ref(rtdb, `rooms/${roomId}/seats`), stripUndefinedForRtdb(seats));
    return true;
  } catch {
    markRtdbUnavailable();
    return false;
  }
}

/**
 * Claim or switch a seat atomically in Realtime Database + register onDisconnect mic cleanup.
 */
export async function claimOrSwitchRtdbSeat(params: {
  roomId: string;
  userId: string;
  targetSeatIndex: number;
  serializedUser: any;
  capacity: number;
  fallbackSeats?: any[];
}): Promise<boolean> {
  const { roomId, userId, targetSeatIndex, serializedUser, capacity, fallbackSeats } = params;
  if (!isRtdbAvailable() || !rtdb || !roomId || !userId) return false;

  const seatsRef = ref(rtdb, `rooms/${roomId}/seats`);
  try {
    const result = await runTransaction(seatsRef, (currentVal) => {
      let rawSeats: any[] = Array.isArray(currentVal)
        ? [...currentVal]
        : currentVal && typeof currentVal === 'object'
        ? Object.keys(currentVal)
            .sort((a, b) => Number(a) - Number(b))
            .map((k) => currentVal[k])
        : Array.isArray(fallbackSeats)
        ? [...fallbackSeats]
        : [];

      while (rawSeats.length < capacity) {
        rawSeats.push({
          index: rawSeats.length,
          user: null,
          isMuted: false,
          isLocked: false,
          charisma: 0,
          charismaContributors: [],
        });
      }

      const targetSlot = rawSeats[targetSeatIndex];
      if (targetSlot?.user && targetSlot.user.id !== userId) {
        return; // Abort transaction: seat occupied
      }
      if (targetSlot?.isLocked) {
        return; // Abort transaction: seat locked
      }

      const previousSeat = rawSeats.find((s) => s?.user && s.user.id === userId);
      const carriedCharisma = previousSeat ? Number(previousSeat.charisma || 0) : 0;
      const carriedContributors = Array.isArray(previousSeat?.charismaContributors)
        ? previousSeat.charismaContributors
        : [];

      return rawSeats.map((s, idx) => {
        if (idx === targetSeatIndex) {
          return stripUndefinedForRtdb({
            index: idx,
            user: serializedUser,
            isMuted: false,
            isLocked: false,
            charisma: carriedCharisma || Number(s?.charisma || 0),
            charismaContributors:
              carriedContributors.length > 0
                ? carriedContributors
                : Array.isArray(s?.charismaContributors)
                ? s.charismaContributors
                : [],
          });
        }
        if (s?.user && s.user.id === userId) {
          return {
            index: idx,
            user: null,
            isMuted: false,
            isLocked: Boolean(s.isLocked),
            charisma: 0,
            charismaContributors: [],
          };
        }
        return stripUndefinedForRtdb({
          index: idx,
          user: s?.user || null,
          isMuted: Boolean(s?.isMuted),
          isLocked: Boolean(s?.isLocked),
          charisma: Number(s?.charisma || 0),
          charismaContributors: Array.isArray(s?.charismaContributors) ? s.charismaContributors : [],
        });
      });
    });

    if (!result.committed) {
      return false;
    }

    const micRef = ref(rtdb, `rooms/${roomId}/micStatus/${userId}`);
    await set(micRef, {
      userId,
      seatIndex: targetSeatIndex,
      isMuted: false,
      updatedAt: Date.now(),
    });
    try {
      onDisconnect(micRef).remove();
    } catch {}
    return true;
  } catch {
    markRtdbUnavailable();
    return false;
  }
}

/**
 * Leave current mic seat in Realtime Database and clear mic status.
 */
export async function leaveRtdbSeat(
  roomId: string,
  userId: string,
  seatIndex: number | null
): Promise<boolean> {
  if (!isRtdbAvailable() || !rtdb || !roomId || !userId) return false;

  const seatsRef = ref(rtdb, `rooms/${roomId}/seats`);
  try {
    await runTransaction(seatsRef, (currentVal) => {
      if (!currentVal) return currentVal;
      const rawSeats: any[] = Array.isArray(currentVal)
        ? [...currentVal]
        : Object.keys(currentVal)
            .sort((a, b) => Number(a) - Number(b))
            .map((k) => currentVal[k]);

      return rawSeats.map((s, idx) => {
        if (idx === seatIndex || (s?.user && s.user.id === userId)) {
          return {
            index: idx,
            user: null,
            isMuted: false,
            isLocked: Boolean(s?.isLocked),
            charisma: 0,
            charismaContributors: [],
          };
        }
        return s;
      });
    });

    await remove(ref(rtdb, `rooms/${roomId}/micStatus/${userId}`)).catch(() => {});
    return true;
  } catch {
    markRtdbUnavailable();
    return false;
  }
}

/**
 * Update mic mute state in Realtime Database (`micStatus` and seat `isMuted`).
 */
export async function updateRtdbMicStatus(
  roomId: string,
  userId: string,
  seatIndex: number,
  isMuted: boolean
): Promise<boolean> {
  if (!isRtdbAvailable() || !rtdb || !roomId || !userId) return false;
  try {
    const updates: Record<string, any> = {};
    updates[`rooms/${roomId}/micStatus/${userId}`] = {
      userId,
      seatIndex,
      isMuted,
      updatedAt: Date.now(),
    };
    updates[`rooms/${roomId}/seats/${seatIndex}/isMuted`] = isMuted;
    await update(ref(rtdb), updates);
    return true;
  } catch {
    markRtdbUnavailable();
    return false;
  }
}

/**
 * Push a live chat message into Realtime Database (`rooms/{roomId}/messages`).
 */
export async function pushRtdbRoomMessage(
  roomId: string,
  payload: Record<string, any>
): Promise<boolean> {
  if (!isRtdbAvailable() || !rtdb || !roomId) return false;
  try {
    const cleanPayload = stripUndefinedForRtdb({
      ...payload,
      createdAt: payload.createdTimeMs || Date.now(),
    });
    await push(ref(rtdb, `rooms/${roomId}/messages`), cleanPayload);
    return true;
  } catch {
    markRtdbUnavailable();
    return false;
  }
}

/**
 * Clear live room chat messages in Realtime Database.
 */
export async function clearRtdbRoomMessages(roomId: string): Promise<boolean> {
  if (!isRtdbAvailable() || !rtdb || !roomId) return false;
  try {
    await remove(ref(rtdb, `rooms/${roomId}/messages`));
    return true;
  } catch {
    markRtdbUnavailable();
    return false;
  }
}

export interface RtdbRoomMemberPresence {
  uid: string;
  uniqueId?: string;
  name?: string;
  avatar?: string;
  online: boolean;
  seatIndex?: number | null;
  lastSeenMs: number;
  lastSeen?: any;
}

export interface RtdbSeatHolderPresence {
  uid: string;
  uniqueId?: string;
  seatIndex: number;
  lastSeenMs: number;
  lastSeen?: any;
}

export interface RtdbRoomPresenceSnapshot {
  isLive: boolean;
  members: Record<string, RtdbRoomMemberPresence>;
  seatHolders: Record<string, RtdbSeatHolderPresence>;
}

/**
 * Registers RTDB `onDisconnect()` hooks for:
 *  1) Live user presence (`presence/{uid}`) -> sets `isOnline: false`, `activeRoomId: null`
 *  2) Active room participant (`room_presence/{roomId}/members/{uid}`) -> removes entry on disconnect
 *  3) Active mic seat occupancy (`room_presence/{roomId}/seatHolders/{uid}`, `rooms/{roomId}/micStatus/{uid}`,
 *     and `rooms_live/{roomId}/seats/{seatIndex}`) -> removes entry on disconnect
 */
export async function registerRtdbRoomMemberPresence(params: {
  roomId: string;
  userId: string;
  uniqueId?: string;
  name?: string;
  avatar?: string;
  seatIndex?: number | null;
}): Promise<boolean> {
  const { roomId, userId, uniqueId, name, avatar, seatIndex = null } = params;
  if (!isRtdbAvailable() || !rtdb || !roomId || !userId || userId.startsWith('u-')) {
    return false;
  }
  ensureRtdbConnectionMonitor();
  const nowMs = Date.now();

  const userPresenceRef = ref(rtdb, `presence/${userId}`);
  const roomMemberRef = ref(rtdb, `room_presence/${roomId}/members/${userId}`);
  const seatHolderRef = ref(rtdb, `room_presence/${roomId}/seatHolders/${userId}`);
  const micRef = ref(rtdb, `rooms/${roomId}/micStatus/${userId}`);

  try {
    await onDisconnect(userPresenceRef)
      .set({
        isOnline: false,
        lastSeenMs: serverTimestamp(),
        lastSeen: serverTimestamp(),
        activeRoomId: null,
        activeRoomTitle: null,
      })
      .catch(() => {});

    await onDisconnect(roomMemberRef)
      .remove()
      .catch(() => {});

    await set(
      roomMemberRef,
      stripUndefinedForRtdb({
        uid: userId,
        uniqueId: uniqueId || '',
        name: name || 'Chatzo User',
        avatar: typeof avatar === 'string' && avatar.length <= 24000 ? avatar : '',
        online: true,
        seatIndex: typeof seatIndex === 'number' && seatIndex >= 0 ? seatIndex : null,
        lastSeenMs: nowMs,
        lastSeen: serverTimestamp(),
      })
    );

    if (typeof seatIndex === 'number' && seatIndex >= 0) {
      const legacySeatRef = ref(rtdb, `rooms_live/${roomId}/seats/${seatIndex}`);
      await onDisconnect(seatHolderRef).remove().catch(() => {});
      await onDisconnect(micRef).remove().catch(() => {});
      await onDisconnect(legacySeatRef).remove().catch(() => {});
      await set(
        seatHolderRef,
        stripUndefinedForRtdb({
          uid: userId,
          uniqueId: uniqueId || '',
          seatIndex,
          lastSeenMs: nowMs,
          lastSeen: serverTimestamp(),
        })
      );
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Updates lightweight heartbeat timestamp inside RTDB room presence while user is inside room.
 */
export async function updateRtdbRoomMemberHeartbeat(params: {
  roomId: string;
  userId: string;
  seatIndex?: number | null;
}): Promise<boolean> {
  const { roomId, userId, seatIndex } = params;
  if (!isRtdbAvailable() || !rtdb || !roomId || !userId || userId.startsWith('u-')) {
    return false;
  }
  const nowMs = Date.now();
  try {
    const updates: Record<string, any> = {};
    updates[`room_presence/${roomId}/members/${userId}/online`] = true;
    updates[`room_presence/${roomId}/members/${userId}/lastSeenMs`] = nowMs;
    updates[`room_presence/${roomId}/members/${userId}/lastSeen`] = serverTimestamp();
    if (seatIndex !== undefined) {
      updates[`room_presence/${roomId}/members/${userId}/seatIndex`] =
        typeof seatIndex === 'number' && seatIndex >= 0 ? seatIndex : null;
    }
    if (typeof seatIndex === 'number' && seatIndex >= 0) {
      updates[`room_presence/${roomId}/seatHolders/${userId}/seatIndex`] = seatIndex;
      updates[`room_presence/${roomId}/seatHolders/${userId}/lastSeenMs`] = nowMs;
      updates[`room_presence/${roomId}/seatHolders/${userId}/lastSeen`] = serverTimestamp();
    }
    await update(ref(rtdb), updates);
    return true;
  } catch {
    return false;
  }
}

/**
 * Registers RTDB `onDisconnect()` seat cleanup as soon as a user takes or switches a mic seat.
 */
export async function registerRtdbSeatOccupancy(params: {
  roomId: string;
  userId: string;
  uniqueId?: string;
  seatIndex: number;
  prevSeatIndex?: number | null;
  isMuted?: boolean;
}): Promise<boolean> {
  const { roomId, userId, uniqueId, seatIndex, prevSeatIndex = null, isMuted = false } = params;
  if (!isRtdbAvailable() || !rtdb || !roomId || !userId || seatIndex < 0 || userId.startsWith('u-')) {
    return false;
  }
  ensureRtdbConnectionMonitor();
  const nowMs = Date.now();

  try {
    if (typeof prevSeatIndex === 'number' && prevSeatIndex >= 0 && prevSeatIndex !== seatIndex) {
      const prevLegacySeatRef = ref(rtdb, `rooms_live/${roomId}/seats/${prevSeatIndex}`);
      await onDisconnect(prevLegacySeatRef).cancel().catch(() => {});
      await remove(prevLegacySeatRef).catch(() => {});
    }

    const seatHolderRef = ref(rtdb, `room_presence/${roomId}/seatHolders/${userId}`);
    const micRef = ref(rtdb, `rooms/${roomId}/micStatus/${userId}`);
    const legacySeatRef = ref(rtdb, `rooms_live/${roomId}/seats/${seatIndex}`);

    await onDisconnect(seatHolderRef).remove().catch(() => {});
    await onDisconnect(micRef).remove().catch(() => {});
    await onDisconnect(legacySeatRef).remove().catch(() => {});

    const updates: Record<string, any> = {};
    updates[`room_presence/${roomId}/seatHolders/${userId}`] = stripUndefinedForRtdb({
      uid: userId,
      uniqueId: uniqueId || '',
      seatIndex,
      lastSeenMs: nowMs,
      lastSeen: serverTimestamp(),
    });
    updates[`room_presence/${roomId}/members/${userId}/seatIndex`] = seatIndex;
    updates[`room_presence/${roomId}/members/${userId}/online`] = true;
    updates[`room_presence/${roomId}/members/${userId}/lastSeenMs`] = nowMs;
    updates[`room_presence/${roomId}/members/${userId}/lastSeen`] = serverTimestamp();
    updates[`rooms/${roomId}/micStatus/${userId}`] = {
      userId,
      seatIndex,
      isMuted: Boolean(isMuted),
      updatedAt: nowMs,
    };
    updates[`rooms_live/${roomId}/seats/${seatIndex}`] = {
      uid: userId,
      uniqueId: uniqueId || '',
      seatIndex,
      updatedAt: nowMs,
    };
    await update(ref(rtdb), updates);
    return true;
  } catch {
    return false;
  }
}

/**
 * Clears mic seat occupancy in RTDB and cancels seat `onDisconnect()` hooks when leaving seat intentionally.
 */
export async function clearRtdbSeatOccupancy(params: {
  roomId: string;
  userId: string;
  seatIndex?: number | null;
}): Promise<boolean> {
  const { roomId, userId, seatIndex = null } = params;
  if (!isRtdbAvailable() || !rtdb || !roomId || !userId) return false;
  try {
    const seatHolderRef = ref(rtdb, `room_presence/${roomId}/seatHolders/${userId}`);
    const micRef = ref(rtdb, `rooms/${roomId}/micStatus/${userId}`);

    await onDisconnect(seatHolderRef).cancel().catch(() => {});
    await onDisconnect(micRef).cancel().catch(() => {});

    const updates: Record<string, any> = {};
    updates[`room_presence/${roomId}/seatHolders/${userId}`] = null;
    updates[`rooms/${roomId}/micStatus/${userId}`] = null;
    updates[`room_presence/${roomId}/members/${userId}/seatIndex`] = null;

    if (typeof seatIndex === 'number' && seatIndex >= 0) {
      const legacySeatRef = ref(rtdb, `rooms_live/${roomId}/seats/${seatIndex}`);
      await onDisconnect(legacySeatRef).cancel().catch(() => {});
      updates[`rooms_live/${roomId}/seats/${seatIndex}`] = null;
    }

    await update(ref(rtdb), updates);
    return true;
  } catch {
    return false;
  }
}

/**
 * Clears active room participant + seat occupancy in RTDB immediately on Leave / Force-Close / Inactive.
 */
export async function clearRtdbRoomMemberPresence(params: {
  roomId: string;
  userId: string;
  seatIndex?: number | null;
  markOffline?: boolean;
}): Promise<boolean> {
  const { roomId, userId, seatIndex = null, markOffline = false } = params;
  if (!isRtdbAvailable() || !rtdb || !roomId || !userId) return false;
  const nowMs = Date.now();
  try {
    const roomMemberRef = ref(rtdb, `room_presence/${roomId}/members/${userId}`);
    const seatHolderRef = ref(rtdb, `room_presence/${roomId}/seatHolders/${userId}`);
    const micRef = ref(rtdb, `rooms/${roomId}/micStatus/${userId}`);

    await onDisconnect(roomMemberRef).cancel().catch(() => {});
    await onDisconnect(seatHolderRef).cancel().catch(() => {});
    await onDisconnect(micRef).cancel().catch(() => {});

    const updates: Record<string, any> = {};
    updates[`room_presence/${roomId}/members/${userId}`] = null;
    updates[`room_presence/${roomId}/seatHolders/${userId}`] = null;
    updates[`rooms/${roomId}/micStatus/${userId}`] = null;
    updates[`presence/${userId}`] = {
      isOnline: !markOffline,
      lastSeenMs: nowMs,
      lastSeen: serverTimestamp(),
      activeRoomId: null,
      activeRoomTitle: null,
    };

    if (typeof seatIndex === 'number' && seatIndex >= 0) {
      const legacySeatRef = ref(rtdb, `rooms_live/${roomId}/seats/${seatIndex}`);
      await onDisconnect(legacySeatRef).cancel().catch(() => {});
      updates[`rooms_live/${roomId}/seats/${seatIndex}`] = null;
    }

    await update(ref(rtdb), updates);
    return true;
  } catch {
    return false;
  }
}

/**
 * Subscribes to live RTDB room participants and seat holders (`room_presence/{roomId}`).
 */
export function subscribeToRtdbRoomPresence(
  roomId: string,
  onPresence: (snapshot: RtdbRoomPresenceSnapshot) => void
): () => void {
  if (!isRtdbAvailable() || !rtdb || !roomId) {
    onPresence({ isLive: false, members: {}, seatHolders: {} });
    return () => {};
  }
  ensureRtdbConnectionMonitor();

  let latestVal: any = null;
  let hasSnapshot = false;
  let connActive = rtdbConnectedForSession;

  const emit = () => {
    const membersRaw =
      latestVal && typeof latestVal.members === 'object' ? latestVal.members : {};
    const seatHoldersRaw =
      latestVal && typeof latestVal.seatHolders === 'object' ? latestVal.seatHolders : {};
    onPresence({
      isLive: Boolean(connActive && hasSnapshot),
      members: membersRaw,
      seatHolders: seatHoldersRaw,
    });
  };

  const unsubConn = subscribeToRtdbConnectionState((connected) => {
    connActive = connected;
    emit();
  });

  const roomPresenceRef = ref(rtdb, `room_presence/${roomId}`);
  const unsubPresence = onValue(
    roomPresenceRef,
    (snapshot) => {
      hasSnapshot = true;
      latestVal = snapshot.exists() ? snapshot.val() : {};
      emit();
    },
    () => {
      hasSnapshot = false;
      emit();
    }
  );

  return () => {
    unsubConn();
    unsubPresence();
  };
}

/**
 * One-shot read of live RTDB presence for a room (used when reconciling room list counts).
 */
export async function fetchRtdbRoomPresenceSnapshot(
  roomId: string
): Promise<RtdbRoomPresenceSnapshot | null> {
  if (!isRtdbAvailable() || !rtdb || !roomId || !isRtdbConnectedNow()) {
    return null;
  }
  try {
    const snap = await get(ref(rtdb, `room_presence/${roomId}`));
    const val = snap.exists() ? snap.val() : {};
    return {
      isLive: true,
      members: val && typeof val.members === 'object' ? val.members : {},
      seatHolders: val && typeof val.seatHolders === 'object' ? val.seatHolders : {},
    };
  } catch {
    return null;
  }
}

