export interface PresenceLike {
  isOnline?: boolean;
  lastSeenMs?: number | null;
  lastSeen?: any;
  updatedAt?: any;
  lastLoginAt?: any;
  createdAt?: any;
  activeRoomId?: string | null;
  activeRoomTitle?: string | null;
}

export interface UserPresenceInfo {
  isOnline: boolean;
  label: string;
  compactLabel: string;
  relativeOfflineLabel: string;
  lastSeenMs: number | null;
  activeRoomId?: string | null;
  activeRoomTitle?: string | null;
}

// Heartbeat runs every 120s while tab is visible; treat stale > 3 min as offline
export const ONLINE_HEARTBEAT_INTERVAL_MS = 120 * 1000;
export const ONLINE_STALE_THRESHOLD_MS = 180 * 1000;

// In-room live presence heartbeat (10s) & short ghost-expiry threshold (28s)
export const ROOM_PRESENCE_HEARTBEAT_MS = 10 * 1000;
export const ROOM_PRESENCE_STALE_THRESHOLD_MS = 28 * 1000;

function parseTimestampField(raw: any): number | null {
  if (!raw) return null;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return raw;
  }
  if (typeof raw?.toMillis === 'function') {
    const ms = raw.toMillis();
    if (Number.isFinite(ms) && ms > 0) return ms;
  }
  if (typeof raw?.seconds === 'number') {
    const ms = raw.seconds * 1000 + Math.floor((raw.nanoseconds || 0) / 1e6);
    if (Number.isFinite(ms) && ms > 0) return ms;
  }
  if (raw instanceof Date) {
    const ms = raw.getTime();
    if (Number.isFinite(ms) && ms > 0) return ms;
  }
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

/**
 * Extracts epoch milliseconds from numeric `lastSeenMs` or Firestore Timestamp / Date / ISO `lastSeen`.
 * When both are present, returns the most recent valid timestamp.
 */
export function extractLastSeenMs(userLike?: PresenceLike | null): number | null {
  if (!userLike) return null;

  const candidates: number[] = [];

  if (
    typeof userLike.lastSeenMs === 'number' &&
    Number.isFinite(userLike.lastSeenMs) &&
    userLike.lastSeenMs > 0
  ) {
    candidates.push(userLike.lastSeenMs);
  }

  const parsedLastSeen = parseTimestampField(userLike.lastSeen);
  if (parsedLastSeen) candidates.push(parsedLastSeen);

  const parsedUpdatedAt = parseTimestampField(userLike.updatedAt);
  if (parsedUpdatedAt) candidates.push(parsedUpdatedAt);

  const parsedLastLogin = parseTimestampField(userLike.lastLoginAt);
  if (parsedLastLogin) candidates.push(parsedLastLogin);

  const parsedCreatedAt = parseTimestampField(userLike.createdAt);
  if (parsedCreatedAt) candidates.push(parsedCreatedAt);

  if (candidates.length === 0) return null;
  return Math.max(...candidates);
}

/**
 * Extracts most recent activity timestamp for a chatroom member document.
 */
export function extractRoomMemberLastSeenMs(memberLike: any): number | null {
  if (!memberLike || typeof memberLike !== 'object') return null;
  const candidates: number[] = [];

  const numericFields = [
    memberLike.lastSeenMs,
    memberLike.lastActiveMs,
    memberLike.joinedTimeMs,
  ];
  for (const val of numericFields) {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      candidates.push(val);
    }
  }

  const tsFields = [
    memberLike.lastSeen,
    memberLike.lastActive,
    memberLike.updatedAt,
    memberLike.joinedAt,
  ];
  for (const raw of tsFields) {
    const parsed = parseTimestampField(raw);
    if (parsed) candidates.push(parsed);
  }

  if (candidates.length === 0) return null;
  return Math.max(...candidates);
}

/**
 * Determines whether a room member should be treated as live right now.
 * - If RTDB live connection monitoring is active for the room, honors instant onDisconnect() removal
 *   (with a brief 6s grace window for freshly joining clients).
 * - Otherwise (fallback safety), expires members whose `lastSeen` is older than 28s.
 */
export function isRoomMemberPresenceActive(params: {
  uid: string;
  memberDoc: any;
  rtdbMember?: { online?: boolean; lastSeenMs?: number } | null;
  isRtdbLive?: boolean;
  selfUid?: string | null;
  nowMs?: number;
  staleThresholdMs?: number;
}): boolean {
  const {
    uid,
    memberDoc,
    rtdbMember,
    isRtdbLive = false,
    selfUid,
    nowMs = Date.now(),
    staleThresholdMs = ROOM_PRESENCE_STALE_THRESHOLD_MS,
  } = params;

  if (!uid) return false;
  if (selfUid && uid === selfUid) return true;
  if (memberDoc?.isOnline === false) return false;

  const memberLastSeenMs = extractRoomMemberLastSeenMs(memberDoc);
  const rtdbLastSeenMs =
    rtdbMember && typeof rtdbMember.lastSeenMs === 'number' ? rtdbMember.lastSeenMs : 0;
  const effectiveLastSeenMs = Math.max(memberLastSeenMs || 0, rtdbLastSeenMs || 0);

  if (isRtdbLive) {
    if (rtdbMember && rtdbMember.online !== false) {
      // Connected via RTDB: still check it isn't an ancient orphaned node if timestamp exists
      if (effectiveLastSeenMs > 0 && nowMs - effectiveLastSeenMs > staleThresholdMs * 3) {
        return false;
      }
      return true;
    }
    // Missing from RTDB while RTDB is live -> allow only short 6s join/sync grace
    const joinedAtMs =
      typeof memberDoc?.joinedTimeMs === 'number' ? memberDoc.joinedTimeMs : effectiveLastSeenMs;
    if (joinedAtMs > 0 && nowMs - joinedAtMs <= 6000) {
      return true;
    }
    return false;
  }

  // Fallback safety when RTDB is not live: require heartbeat within 25-30s threshold
  if (!effectiveLastSeenMs) return false;
  return nowMs - effectiveLastSeenMs <= staleThresholdMs;
}

/**
 * Determines whether a user is currently online based on explicit `isOnline` flag + freshness threshold.
 */
export function isUserCurrentlyOnline(
  userLike?: PresenceLike | null,
  nowMs: number = Date.now()
): boolean {
  if (!userLike || userLike.isOnline !== true) return false;
  const lastSeenMs = extractLastSeenMs(userLike);
  if (!lastSeenMs) return true;
  return nowMs - lastSeenMs <= ONLINE_STALE_THRESHOLD_MS;
}

function formatClockTime(date: Date): string {
  return date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Formats offline status with elapsed time in front of 'Offline' (e.g. "Offline 1m ago", "Offline 1h ago").
 */
export function formatRelativeOfflineTime(
  userLike?: PresenceLike | null,
  nowMs: number = Date.now()
): string {
  if (isUserCurrentlyOnline(userLike, nowMs)) {
    return 'Online';
  }

  const lastSeenMs = extractLastSeenMs(userLike);
  if (!lastSeenMs) {
    return 'Offline 1h ago';
  }

  const diffMs = Math.max(0, nowMs - lastSeenMs);
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) {
    return 'Offline 1m ago';
  }

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `Offline ${diffMin}m ago`;
  }

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return `Offline ${diffHr}h ago`;
  }

  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) {
    return `Offline ${diffDays}d ago`;
  }

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffDays < 30) {
    return `Offline ${diffWeeks}w ago`;
  }

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) {
    return `Offline ${diffMonths}mo ago`;
  }

  const diffYears = Math.floor(diffMonths / 12);
  return `Offline ${diffYears}y ago`;
}

/**
 * Formats full human-readable Last Seen text including exact offline clock time.
 * Examples:
 * - "Online"
 * - "Last seen today at 3:42 PM"
 * - "Last seen yesterday at 11:15 PM"
 * - "Last seen 2 Dec at 4:10 PM"
 */
export function formatLastSeenText(
  userLike?: PresenceLike | null,
  nowMs: number = Date.now()
): string {
  if (isUserCurrentlyOnline(userLike, nowMs)) {
    return 'Online';
  }

  const lastSeenMs = extractLastSeenMs(userLike);
  if (!lastSeenMs) {
    return 'Offline';
  }

  const offlineDate = new Date(lastSeenMs);
  const nowDate = new Date(nowMs);
  const timeStr = formatClockTime(offlineDate);

  if (isSameCalendarDay(offlineDate, nowDate)) {
    return `Last seen today at ${timeStr}`;
  }

  const yesterday = new Date(nowDate);
  yesterday.setDate(nowDate.getDate() - 1);
  if (isSameCalendarDay(offlineDate, yesterday)) {
    return `Last seen yesterday at ${timeStr}`;
  }

  const dateStr = offlineDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
  return `Last seen ${dateStr} at ${timeStr}`;
}

/**
 * Compact version for tight UI rows (chat list, search cards, social list).
 * Examples: "Online", "Last seen 3:42 PM", "Last seen Yesterday, 11:15 PM", "Last seen 2 Dec, 4:10 PM"
 */
export function formatCompactLastSeenText(
  userLike?: PresenceLike | null,
  nowMs: number = Date.now()
): string {
  if (isUserCurrentlyOnline(userLike, nowMs)) {
    return 'Online';
  }

  const lastSeenMs = extractLastSeenMs(userLike);
  if (!lastSeenMs) {
    return 'Offline';
  }

  const offlineDate = new Date(lastSeenMs);
  const nowDate = new Date(nowMs);
  const timeStr = formatClockTime(offlineDate);

  if (isSameCalendarDay(offlineDate, nowDate)) {
    return `Last seen ${timeStr}`;
  }

  const yesterday = new Date(nowDate);
  yesterday.setDate(nowDate.getDate() - 1);
  if (isSameCalendarDay(offlineDate, yesterday)) {
    return `Last seen Yesterday, ${timeStr}`;
  }

  const dateStr = offlineDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
  return `Last seen ${dateStr}, ${timeStr}`;
}

export function getUserPresence(
  userLike?: PresenceLike | null,
  nowMs: number = Date.now()
): UserPresenceInfo {
  const isOnline = isUserCurrentlyOnline(userLike, nowMs);
  const lastSeenMs = extractLastSeenMs(userLike);
  const activeRoomId =
    isOnline && typeof userLike?.activeRoomId === 'string' && userLike.activeRoomId.trim()
      ? userLike.activeRoomId.trim()
      : null;
  const activeRoomTitle =
    isOnline &&
    activeRoomId &&
    typeof userLike?.activeRoomTitle === 'string' &&
    userLike.activeRoomTitle.trim()
      ? userLike.activeRoomTitle.trim()
      : null;

  return {
    isOnline,
    label: formatLastSeenText(userLike, nowMs),
    compactLabel: formatCompactLastSeenText(userLike, nowMs),
    relativeOfflineLabel: formatRelativeOfflineTime(userLike, nowMs),
    lastSeenMs,
    activeRoomId,
    activeRoomTitle,
  };
}
