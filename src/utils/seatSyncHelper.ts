import { CHATZO_OFFICIAL_ROOM_ID, CHATZO_OFFICIAL_SEAT_COUNT } from '../config/officialChatroom';
import { calculateRoomLevelProgress, clampRoomLevel, getSafeRoomPoints } from '../config/roomLevels';
import type { Room, Seat, User } from '../types';
import { DEFAULT_AVATAR_DATA_URI } from './freshPlaceholders';
import { getSeatCapacityForRoomLevel } from './vipHelper';

export interface ActiveZegoRemotePeer {
  streamId: string;
  zegoUserId: string;
  userName?: string;
}

export interface ExplicitSeatVacateRecord {
  userId?: string;
  uniqueId?: string;
  seatIndex?: number | null;
  atMs: number;
}

export interface LastKnownSeatRecord {
  seatIndex: number;
  seat: Seat;
  updatedAt: number;
}

const VALID_SEAT_CAPACITIES = [8, 10, 16, 20] as const;

export function sanitizeIdToken(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  const trimmed = String(value).trim();
  if (!trimmed || trimmed === 'anonymous' || trimmed === 'null' || trimmed === 'undefined') {
    return '';
  }
  return trimmed;
}

/**
 * Extracts occupant identity from ANY seat representation (`seat.user.id`, `seat.uid`, `seat.userId`).
 * Guarantees an occupied seat is recognized even when nested `user` metadata is delayed/partial.
 */
export function resolveSeatIdentity(seat: any): {
  occupantId: string;
  uniqueId: string;
  allKeys: string[];
} {
  if (!seat || typeof seat !== 'object') {
    return { occupantId: '', uniqueId: '', allKeys: [] };
  }

  const nestedUser = seat.user && typeof seat.user === 'object' ? seat.user : null;
  const uidFromUser = sanitizeIdToken(nestedUser?.id);
  const uidFromFlat = sanitizeIdToken(seat.uid);
  const userIdFromFlat = sanitizeIdToken(seat.userId);
  const uniqueFromUser = sanitizeIdToken(nestedUser?.uniqueId);
  const uniqueFromFlat = sanitizeIdToken(seat.uniqueId);

  const occupantId = uidFromUser || uidFromFlat || userIdFromFlat || uniqueFromUser || uniqueFromFlat;
  const uniqueId =
    uniqueFromUser ||
    uniqueFromFlat ||
    (/^\d{6,10}$/.test(userIdFromFlat) ? userIdFromFlat : '');

  const keySet = new Set<string>();
  [uidFromUser, uidFromFlat, userIdFromFlat, uniqueFromUser, uniqueFromFlat].forEach((k) => {
    if (k) keySet.add(k);
  });

  return {
    occupantId,
    uniqueId,
    allKeys: Array.from(keySet),
  };
}

/**
 * Checks whether a seat belongs to a given user via uid, userId, or 8-digit uniqueId.
 */
export function isSeatMatchingUser(
  seat: any,
  userId?: string | null,
  uniqueId?: string | null
): boolean {
  const { allKeys } = resolveSeatIdentity(seat);
  if (allKeys.length === 0) return false;
  const cleanUid = sanitizeIdToken(userId);
  const cleanUnique = sanitizeIdToken(uniqueId);
  return (
    (Boolean(cleanUid) && allKeys.includes(cleanUid)) ||
    (Boolean(cleanUnique) && allKeys.includes(cleanUnique))
  );
}

/**
 * Computes consistent seat capacity (`8`, `10`, `16`, or `20`) based on room level and room type,
 * while guaranteeing no occupied seat index is ever clipped out during snapshot refreshes.
 */
export function resolveConsistentSeatCapacity(params: {
  roomId?: string;
  roomPoints?: number;
  roomLevel?: number;
  storedSeatCapacity?: number;
  isOfficialChatroom?: boolean;
  isOfficialOffice?: boolean;
  highestOccupiedSeatIndex?: number;
}): number {
  const {
    roomId,
    roomPoints,
    roomLevel,
    storedSeatCapacity,
    isOfficialChatroom,
    isOfficialOffice,
    highestOccupiedSeatIndex = -1,
  } = params;

  if (roomId === CHATZO_OFFICIAL_ROOM_ID || isOfficialChatroom) {
    return CHATZO_OFFICIAL_SEAT_COUNT;
  }
  if (isOfficialOffice) {
    return Math.max(10, highestOccupiedSeatIndex >= 10 ? 16 : 10);
  }

  const effectiveLevel =
    typeof roomPoints === 'number' && roomPoints > 0
      ? calculateRoomLevelProgress(roomPoints).currentLevel
      : clampRoomLevel(Number(roomLevel ?? 0));

  const levelCap = getSeatCapacityForRoomLevel(effectiveLevel);
  const validStoredCap = VALID_SEAT_CAPACITIES.includes(Number(storedSeatCapacity) as any)
    ? Number(storedSeatCapacity)
    : levelCap;

  const baseCap = Math.max(levelCap, validStoredCap);
  if (highestOccupiedSeatIndex < baseCap) {
    return baseCap;
  }

  // Upgrade to the smallest valid tier that keeps the occupied seat visible
  for (const tier of VALID_SEAT_CAPACITIES) {
    if (highestOccupiedSeatIndex < tier) {
      return tier;
    }
  }
  return 20;
}

/**
 * Resolves the highest occupied seat index from a seat array.
 */
export function getHighestOccupiedSeatIndex(seats?: any[] | null): number {
  if (!Array.isArray(seats)) return -1;
  let maxIdx = -1;
  seats.forEach((s, arrIdx) => {
    const idx = typeof s?.index === 'number' && s.index >= 0 ? s.index : arrIdx;
    if (resolveSeatIdentity(s).occupantId && idx > maxIdx) {
      maxIdx = idx;
    }
  });
  return maxIdx;
}

/**
 * Updates the in-memory profile cache with non-empty fields from a user/seat snapshot.
 */
export function cacheProfileEntry(
  cache: Map<string, Partial<User>>,
  profile: Partial<User> | null | undefined,
  extraKeys: string[] = []
): void {
  if (!profile || typeof profile !== 'object') return;
  const keys = new Set<string>();
  const id = sanitizeIdToken(profile.id);
  const uniqueId = sanitizeIdToken(profile.uniqueId);
  if (id) keys.add(id);
  if (uniqueId) keys.add(uniqueId);
  extraKeys.forEach((k) => {
    const clean = sanitizeIdToken(k);
    if (clean) keys.add(clean);
  });
  if (keys.size === 0) return;

  // Find any existing merged base
  let existing: Partial<User> = {};
  for (const k of keys) {
    const found = cache.get(k);
    if (found) {
      existing = { ...existing, ...found };
    }
  }

  const merged: Partial<User> = {
    ...existing,
    ...(id ? { id } : {}),
    ...(uniqueId ? { uniqueId } : {}),
    ...(profile.name && profile.name !== 'Chatzo User' && profile.name !== 'Speaker'
      ? { name: profile.name }
      : existing.name
      ? { name: existing.name }
      : profile.name
      ? { name: profile.name }
      : {}),
    ...(profile.username ? { username: profile.username } : {}),
    ...(profile.avatar && profile.avatar !== DEFAULT_AVATAR_DATA_URI
      ? { avatar: profile.avatar }
      : existing.avatar
      ? { avatar: existing.avatar }
      : profile.avatar
      ? { avatar: profile.avatar }
      : {}),
    ...(profile.avatarFrame || profile.activeAvatarFrame
      ? {
          avatarFrame: profile.avatarFrame || profile.activeAvatarFrame,
          activeAvatarFrame: profile.activeAvatarFrame || profile.avatarFrame,
        }
      : {}),
    ...(profile.equippedBadge ? { equippedBadge: profile.equippedBadge } : {}),
    ...(Array.isArray(profile.wornMedals) && profile.wornMedals.length > 0
      ? { wornMedals: profile.wornMedals }
      : {}),
    ...(typeof profile.vipLevel === 'number' && profile.vipLevel > 0
      ? { vipLevel: profile.vipLevel }
      : existing.vipLevel !== undefined
      ? { vipLevel: existing.vipLevel }
      : typeof profile.vipLevel === 'number'
      ? { vipLevel: profile.vipLevel }
      : {}),
    ...(profile.vipTier && profile.vipTier !== 'none'
      ? { vipTier: profile.vipTier }
      : existing.vipTier
      ? { vipTier: existing.vipTier }
      : {}),
    ...(profile.role ? { role: profile.role } : {}),
    ...(profile.officialTitle ? { officialTitle: profile.officialTitle } : {}),
    ...(typeof profile.isAdmin === 'boolean' ? { isAdmin: profile.isAdmin } : {}),
    ...(typeof profile.isOfficialAdmin === 'boolean'
      ? { isOfficialAdmin: profile.isOfficialAdmin }
      : {}),
    ...(profile.email ? { email: profile.email } : {}),
    ...(profile.gender ? { gender: profile.gender } : {}),
  };

  for (const k of keys) {
    cache.set(k, merged);
  }
}

export function lookupCachedProfile(
  cache: Map<string, Partial<User>>,
  keys: string[]
): Partial<User> | null {
  for (const k of keys) {
    const clean = sanitizeIdToken(k);
    if (!clean) continue;
    const hit = cache.get(clean);
    if (hit) return hit;
  }
  return null;
}

export function createEmptySeatSlot(index: number, isLocked = false): Seat {
  return {
    index,
    user: null,
    uid: null,
    userId: null,
    name: null,
    avatar: null,
    avatarFrame: null,
    badge: null,
    isMuted: false,
    isSpeaking: false,
    occupiedAt: null,
    isLocked,
    charisma: 0,
    charismaContributors: [],
  };
}

/**
 * Hydrates a single seat slot safely.
 * NEVER drops an occupied seat if `user.name`, `user.avatar`, `vipLevel`, or nested `user` is missing.
 */
export function hydrateSeatSlot(params: {
  rawSeat: any;
  seatIndex: number;
  prevSeat?: Seat | null;
  profileCache: Map<string, Partial<User>>;
  serializeUser?: (u: User) => any;
  sanitizeContributors?: (raw: any) => any[];
}): Seat {
  const { rawSeat, seatIndex, prevSeat, profileCache, serializeUser, sanitizeContributors } = params;
  const identity = resolveSeatIdentity(rawSeat);

  if (!identity.occupantId) {
    return createEmptySeatSlot(seatIndex, Boolean(rawSeat?.isLocked || rawSeat?.locked));
  }

  const cached = lookupCachedProfile(profileCache, identity.allKeys);
  const prevSameUser =
    prevSeat && isSeatMatchingUser(prevSeat, identity.occupantId, identity.uniqueId)
      ? prevSeat.user
      : null;

  const baseUser = rawSeat?.user && typeof rawSeat.user === 'object' ? rawSeat.user : {};

  const resolvedUniqueId =
    sanitizeIdToken(baseUser.uniqueId) ||
    sanitizeIdToken(rawSeat?.uniqueId) ||
    identity.uniqueId ||
    sanitizeIdToken(cached?.uniqueId) ||
    sanitizeIdToken(prevSameUser?.uniqueId) ||
    '';

  const resolvedId =
    sanitizeIdToken(baseUser.id) ||
    sanitizeIdToken(rawSeat?.uid) ||
    sanitizeIdToken(cached?.id) ||
    sanitizeIdToken(prevSameUser?.id) ||
    identity.occupantId;

  const fallbackDisplayName =
    sanitizeIdToken(baseUser.name) ||
    sanitizeIdToken(rawSeat?.name) ||
    sanitizeIdToken(cached?.name) ||
    sanitizeIdToken(prevSameUser?.name) ||
    (resolvedUniqueId ? `ID ${resolvedUniqueId}` : 'Chatzo User');

  const resolvedAvatar =
    baseUser.avatar ||
    rawSeat?.avatar ||
    cached?.avatar ||
    prevSameUser?.avatar ||
    '';

  const resolvedFrame =
    baseUser.avatarFrame ||
    baseUser.activeAvatarFrame ||
    rawSeat?.avatarFrame ||
    cached?.avatarFrame ||
    cached?.activeAvatarFrame ||
    prevSameUser?.avatarFrame ||
    '';

  const resolvedBadge =
    baseUser.equippedBadge ||
    rawSeat?.badge ||
    cached?.equippedBadge ||
    prevSameUser?.equippedBadge ||
    '';

  const resolvedVipLevel = Math.max(
    0,
    Math.floor(
      Number(
        baseUser.vipLevel ??
          rawSeat?.vipLevel ??
          cached?.vipLevel ??
          prevSameUser?.vipLevel ??
          0
      ) || 0
    )
  );

  const hydratedRawUser: User = {
    ...(cached || {}),
    ...(prevSameUser || {}),
    ...baseUser,
    id: resolvedId,
    uniqueId: resolvedUniqueId,
    name: fallbackDisplayName,
    username:
      baseUser.username ||
      rawSeat?.username ||
      cached?.username ||
      prevSameUser?.username ||
      fallbackDisplayName,
    avatar: resolvedAvatar,
    avatarFrame: resolvedFrame,
    activeAvatarFrame: resolvedFrame,
    equippedBadge: resolvedBadge,
    vipLevel: resolvedVipLevel,
    vipTier:
      baseUser.vipTier ||
      rawSeat?.vipTier ||
      cached?.vipTier ||
      prevSameUser?.vipTier ||
      (resolvedVipLevel >= 10 ? 'SVIP' : resolvedVipLevel >= 1 ? 'VIP' : 'none'),
    level: Number(baseUser.level ?? rawSeat?.level ?? cached?.level ?? resolvedVipLevel ?? 1),
    badges: Array.isArray(baseUser.badges)
      ? baseUser.badges
      : Array.isArray(cached?.badges)
      ? cached.badges
      : [],
    wornMedals: Array.isArray(baseUser.wornMedals)
      ? baseUser.wornMedals
      : Array.isArray(cached?.wornMedals)
      ? cached.wornMedals
      : [],
  } as User;

  const finalUser: User = serializeUser
    ? ({
        ...hydratedRawUser,
        ...(serializeUser(hydratedRawUser) || {}),
        id: resolvedId,
        uniqueId: resolvedUniqueId,
        name: fallbackDisplayName,
        avatar: resolvedAvatar,
        vipLevel: resolvedVipLevel,
      } as User)
    : hydratedRawUser;

  cacheProfileEntry(profileCache, finalUser, identity.allKeys);

  const rawContributors = sanitizeContributors
    ? sanitizeContributors(rawSeat?.charismaContributors)
    : Array.isArray(rawSeat?.charismaContributors)
    ? rawSeat.charismaContributors
    : [];

  return {
    index: seatIndex,
    user: finalUser,
    uid: finalUser.id,
    userId: finalUser.uniqueId || finalUser.id,
    name: finalUser.name,
    avatar: finalUser.avatar || null,
    avatarFrame: finalUser.avatarFrame || finalUser.activeAvatarFrame || null,
    badge: finalUser.equippedBadge || null,
    isMuted: Boolean(rawSeat?.isMuted),
    isSpeaking: Boolean(rawSeat?.isSpeaking && !rawSeat?.isMuted),
    occupiedAt:
      typeof rawSeat?.occupiedAt === 'number'
        ? rawSeat.occupiedAt
        : prevSameUser && typeof prevSeat?.occupiedAt === 'number'
        ? prevSeat.occupiedAt
        : Date.now(),
    isLocked: Boolean(rawSeat?.isLocked || rawSeat?.locked),
    charisma: Number(rawSeat?.charisma ?? (prevSameUser ? prevSeat?.charisma : 0) ?? 0),
    charismaContributors:
      rawContributors.length > 0
        ? rawContributors
        : prevSameUser && Array.isArray(prevSeat?.charismaContributors)
        ? prevSeat.charismaContributors
        : [],
    ...(rawSeat?.role ? { role: rawSeat.role } : prevSeat?.role ? { role: prevSeat.role } : {}),
    ...(rawSeat?.adminTitle
      ? { adminTitle: rawSeat.adminTitle }
      : prevSeat?.adminTitle
      ? { adminTitle: prevSeat.adminTitle }
      : {}),
  };
}

/**
 * Merges incoming Firestore/realtime seat snapshots safely by `seatIndex`.
 *
 * Protections guaranteed:
 * 1. Never hides a seated user because of missing/slow `name`, `avatar`, `vipLevel`, or partial updates.
 * 2. Preserves an occupied seat if the occupant still has an active ZegoCloud audio stream
 *    (publishing locally or playing remotely) AND no explicit leave/kick/remove occurred.
 * 3. Recovers an active ZegoCloud speaker onto their last known seat slot if a momentary
 *    Firestore snapshot dropped their seat entry without an explicit vacate event.
 * 4. Keeps the array length pinned to the consistent seat capacity (`8 / 10 / 16 / 20`).
 */
export function mergeSeatsSafely(params: {
  incomingRawSeats: any[] | Record<string, any> | null | undefined;
  previousSeats: Seat[] | null | undefined;
  capacity: number;
  activeZegoStreamKeys: Set<string>;
  activeRemotePeers?: ActiveZegoRemotePeer[];
  explicitlyVacated: Map<string, ExplicitSeatVacateRecord>;
  lastKnownSeatByUser: Map<string, LastKnownSeatRecord>;
  profileCache: Map<string, Partial<User>>;
  selfGuard?: {
    userId: string;
    uniqueId?: string;
    seatIndex: number | null;
    isPublishingOrMicActive: boolean;
    withinSwitchGraceWindow: boolean;
    selfUser: User;
  };
  serializeUser?: (u: User) => any;
  sanitizeContributors?: (raw: any) => any[];
}): Seat[] {
  const {
    incomingRawSeats,
    previousSeats,
    capacity,
    activeZegoStreamKeys,
    activeRemotePeers = [],
    explicitlyVacated,
    lastKnownSeatByUser,
    profileCache,
    selfGuard,
    serializeUser,
    sanitizeContributors,
  } = params;

  const now = Date.now();
  const VACATE_HONOR_WINDOW_MS = 12_000;

  // Prune expired explicit vacate markers
  explicitlyVacated.forEach((rec, key) => {
    if (now - rec.atMs > VACATE_HONOR_WINDOW_MS) {
      explicitlyVacated.delete(key);
    }
  });

  const isExplicitlyVacated = (keys: string[], seatIdx?: number): boolean => {
    for (const k of keys) {
      const rec = explicitlyVacated.get(k);
      if (rec && now - rec.atMs <= VACATE_HONOR_WINDOW_MS) {
        return true;
      }
    }
    if (typeof seatIdx === 'number') {
      const slotRec = explicitlyVacated.get(`seat:${seatIdx}`);
      if (slotRec && now - slotRec.atMs <= VACATE_HONOR_WINDOW_MS) {
        return true;
      }
    }
    return false;
  };

  const hasActiveStreamForKeys = (keys: string[]): boolean => {
    for (const k of keys) {
      if (k && activeZegoStreamKeys.has(k)) return true;
    }
    return false;
  };

  // Index previous seats by `seatIndex`
  const prevByIndex = new Map<number, Seat>();
  (previousSeats || []).forEach((s, idx) => {
    const slotIdx = typeof s?.index === 'number' && s.index >= 0 ? s.index : idx;
    prevByIndex.set(slotIdx, s);
  });

  // Index incoming seats by `seatIndex` (supports both array and sparse map payloads)
  const incomingByIndex = new Map<number, any>();
  const incomingIsPartialMap =
    Boolean(incomingRawSeats) && !Array.isArray(incomingRawSeats) && typeof incomingRawSeats === 'object';

  if (Array.isArray(incomingRawSeats)) {
    incomingRawSeats.forEach((s, idx) => {
      if (!s || typeof s !== 'object') return;
      const slotIdx = typeof s.index === 'number' && s.index >= 0 ? s.index : idx;
      incomingByIndex.set(slotIdx, s);
    });
  } else if (incomingIsPartialMap) {
    Object.entries(incomingRawSeats as Record<string, any>).forEach(([k, s]) => {
      if (!s || typeof s !== 'object') return;
      const numericKey = Number(k);
      const slotIdx =
        typeof s.index === 'number' && s.index >= 0
          ? s.index
          : Number.isInteger(numericKey) && numericKey >= 0
          ? numericKey
          : -1;
      if (slotIdx >= 0) {
        incomingByIndex.set(slotIdx, s);
      }
    });
  }

  // Track which user keys are explicitly placed on ANY seat in the incoming snapshot
  const incomingOccupiedKeys = new Set<string>();
  incomingByIndex.forEach((rawSlot) => {
    const idInfo = resolveSeatIdentity(rawSlot);
    idInfo.allKeys.forEach((k) => incomingOccupiedKeys.add(k));
  });

  // Compute safe target array length (never smaller than capacity or highest occupied index + 1)
  let maxSeatIndex = Math.max(0, capacity - 1);
  incomingByIndex.forEach((slot, idx) => {
    if (resolveSeatIdentity(slot).occupantId && idx > maxSeatIndex) {
      maxSeatIndex = idx;
    }
  });
  const totalSlots = Math.max(capacity, maxSeatIndex + 1);

  const merged: Seat[] = [];

  for (let idx = 0; idx < totalSlots; idx++) {
    const hasIncomingEntry = incomingByIndex.has(idx);
    const rawSlot = incomingByIndex.get(idx);
    const prevSlot = prevByIndex.get(idx) || null;

    if (hasIncomingEntry) {
      const incomingId = resolveSeatIdentity(rawSlot);
      if (incomingId.occupantId) {
        const hydrated = hydrateSeatSlot({
          rawSeat: rawSlot,
          seatIndex: idx,
          prevSeat: prevSlot,
          profileCache,
          serializeUser,
          sanitizeContributors,
        });
        // Occupant is confirmed present in Firestore — clear stale vacate markers for them
        incomingId.allKeys.forEach((k) => explicitlyVacated.delete(k));
        explicitlyVacated.delete(`seat:${idx}`);
        merged.push(hydrated);
        continue;
      }

      // Incoming slot is EMPTY at `idx`. Check if previous occupant should be preserved
      // (active ZegoCloud audio stream OR self within switch/publish grace) without explicit vacate.
      if (prevSlot) {
        const prevId = resolveSeatIdentity(prevSlot);
        const movedElsewhereInIncoming = prevId.allKeys.some((k) => incomingOccupiedKeys.has(k));
        const vacated = isExplicitlyVacated(prevId.allKeys, idx);
        const isSelfPrev = Boolean(
          selfGuard &&
            isSeatMatchingUser(prevSlot, selfGuard.userId, selfGuard.uniqueId)
        );
        const shouldProtectSelf = Boolean(
          isSelfPrev &&
            selfGuard &&
            !vacated &&
            !movedElsewhereInIncoming &&
            (selfGuard.withinSwitchGraceWindow || selfGuard.isPublishingOrMicActive)
        );
        const shouldProtectActiveSpeaker = Boolean(
          !vacated &&
            !movedElsewhereInIncoming &&
            prevId.occupantId &&
            hasActiveStreamForKeys(prevId.allKeys)
        );

        if (shouldProtectSelf || shouldProtectActiveSpeaker) {
          merged.push({
            ...prevSlot,
            index: idx,
            isLocked: Boolean(rawSlot?.isLocked ?? prevSlot.isLocked),
          });
          continue;
        }
      }

      merged.push(createEmptySeatSlot(idx, Boolean(rawSlot?.isLocked || rawSlot?.locked)));
    } else if (prevSlot) {
      // Partial snapshot did not include this seatIndex -> preserve previous slot safely
      merged.push({
        ...prevSlot,
        index: idx,
      });
    } else {
      merged.push(createEmptySeatSlot(idx, false));
    }
  }

  // Record all currently occupied seats into `lastKnownSeatByUser`
  const mergedOccupiedKeys = new Set<string>();
  merged.forEach((slot) => {
    const idInfo = resolveSeatIdentity(slot);
    if (!idInfo.occupantId) return;
    idInfo.allKeys.forEach((k) => {
      mergedOccupiedKeys.add(k);
      lastKnownSeatByUser.set(k, {
        seatIndex: slot.index,
        seat: slot,
        updatedAt: now,
      });
    });
  });

  // RECOVERY PASS 1: Local user is actively publishing ZegoCloud voice or in seat-switch grace,
  // was NOT explicitly vacated/kicked, yet is missing from `merged`.
  if (
    selfGuard &&
    selfGuard.seatIndex !== null &&
    selfGuard.seatIndex >= 0 &&
    selfGuard.seatIndex < merged.length &&
    (selfGuard.isPublishingOrMicActive || selfGuard.withinSwitchGraceWindow)
  ) {
    const selfKeys = [sanitizeIdToken(selfGuard.userId), sanitizeIdToken(selfGuard.uniqueId)].filter(
      Boolean
    );
    const alreadySeated = selfKeys.some((k) => mergedOccupiedKeys.has(k));
    const vacated = isExplicitlyVacated(selfKeys, selfGuard.seatIndex);
    if (!alreadySeated && !vacated) {
      const targetSlot = merged[selfGuard.seatIndex];
      if (!resolveSeatIdentity(targetSlot).occupantId) {
        const restoredSelf = hydrateSeatSlot({
          rawSeat: {
            index: selfGuard.seatIndex,
            user: selfGuard.selfUser,
            uid: selfGuard.userId,
            userId: selfGuard.uniqueId || selfGuard.userId,
            isMuted: !selfGuard.isPublishingOrMicActive,
            isLocked: Boolean(targetSlot?.isLocked),
          },
          seatIndex: selfGuard.seatIndex,
          prevSeat: prevByIndex.get(selfGuard.seatIndex) || null,
          profileCache,
          serializeUser,
          sanitizeContributors,
        });
        merged[selfGuard.seatIndex] = restoredSelf;
        selfKeys.forEach((k) => mergedOccupiedKeys.add(k));
      }
    }
  }

  // RECOVERY PASS 2: Remote users with active ZegoCloud audio streams who were previously seated
  // (or have an active stream without an explicit leave/kick) must NEVER vanish from the UI!
  const candidateStreamPeers: Array<{ keys: string[]; zegoUserId: string; userName?: string }> = [];
  const seenPeerKey = new Set<string>();

  activeRemotePeers.forEach((peer) => {
    const zUid = sanitizeIdToken(peer.zegoUserId);
    if (!zUid || seenPeerKey.has(zUid)) return;
    seenPeerKey.add(zUid);
    const cached = profileCache.get(zUid);
    const keys = Array.from(
      new Set([zUid, sanitizeIdToken(cached?.id), sanitizeIdToken(cached?.uniqueId)].filter(Boolean))
    );
    candidateStreamPeers.push({ keys, zegoUserId: zUid, userName: peer.userName });
  });

  // Also check any raw activeZegoStreamKeys that match a previously seated user
  activeZegoStreamKeys.forEach((rawKey) => {
    const clean = sanitizeIdToken(rawKey);
    if (!clean || seenPeerKey.has(clean)) return;
    if (selfGuard && (clean === selfGuard.userId || clean === selfGuard.uniqueId)) return;
    if (lastKnownSeatByUser.has(clean)) {
      seenPeerKey.add(clean);
      const rec = lastKnownSeatByUser.get(clean)!;
      const recIds = resolveSeatIdentity(rec.seat);
      candidateStreamPeers.push({
        keys: Array.from(new Set([clean, ...recIds.allKeys])),
        zegoUserId: clean,
        userName: rec.seat.user?.name || rec.seat.name || undefined,
      });
    }
  });

  for (const peer of candidateStreamPeers) {
    const alreadyVisible = peer.keys.some((k) => mergedOccupiedKeys.has(k));
    if (alreadyVisible) continue;
    if (isExplicitlyVacated(peer.keys)) continue;

    // Prefer last known seat index if still unoccupied
    let lastKnown: LastKnownSeatRecord | undefined;
    for (const k of peer.keys) {
      const hit = lastKnownSeatByUser.get(k);
      if (hit && (!lastKnown || hit.updatedAt > lastKnown.updatedAt)) {
        lastKnown = hit;
      }
    }

    let recoverIndex = -1;
    if (
      lastKnown &&
      lastKnown.seatIndex >= 0 &&
      lastKnown.seatIndex < merged.length &&
      !resolveSeatIdentity(merged[lastKnown.seatIndex]).occupantId
    ) {
      recoverIndex = lastKnown.seatIndex;
    } else if (lastKnown) {
      // Last seat was taken by someone else -> find first open unlocked seat so active speaker stays visible
      recoverIndex = merged.findIndex(
        (s) => !resolveSeatIdentity(s).occupantId && !s.isLocked
      );
    }

    if (recoverIndex !== -1) {
      const cached = lookupCachedProfile(profileCache, peer.keys);
      const restored = hydrateSeatSlot({
        rawSeat: {
          ...(lastKnown?.seat || {}),
          index: recoverIndex,
          uid: cached?.id || lastKnown?.seat?.uid || peer.zegoUserId,
          userId: cached?.uniqueId || lastKnown?.seat?.userId || peer.zegoUserId,
          name: cached?.name || lastKnown?.seat?.name || peer.userName || `ID ${peer.zegoUserId}`,
          isMuted: false,
          isLocked: Boolean(merged[recoverIndex]?.isLocked),
        },
        seatIndex: recoverIndex,
        prevSeat: lastKnown?.seat || null,
        profileCache,
        serializeUser,
        sanitizeContributors,
      });
      merged[recoverIndex] = restored;
      peer.keys.forEach((k) => mergedOccupiedKeys.add(k));
    }
  }

  return merged;
}

/**
 * Helper to look up a room's effective seat count for rendering (always 8 / 10 / 16 / 20).
 */
export function getRoomRenderSeatCount(room: Room | null | undefined, currentRoomLevel: number): number {
  if (!room) return 8;
  const highestOccupied = getHighestOccupiedSeatIndex(room.seats);
  return resolveConsistentSeatCapacity({
    roomId: room.id,
    roomPoints: getSafeRoomPoints(room),
    roomLevel: currentRoomLevel,
    storedSeatCapacity: Number(room.seatCapacity || 0),
    isOfficialChatroom: Boolean(room.isOfficialChatroom),
    isOfficialOffice: Boolean(room.isOfficialOffice),
    highestOccupiedSeatIndex: highestOccupied,
  });
}
