import { Room, RoomAdminMember, Seat, User } from '../types';
import {
  CHATZO_LOGO_URL,
  DEFAULT_AVATAR_DATA_URI,
} from '../utils/freshPlaceholders';
import {
  DEFAULT_ROOM_BACKGROUND,
  DEFAULT_ROOM_BACKGROUND_URL,
} from '../data/roomBackgroundsData';
import { getRoomNextLevelExp } from './roomLevels';

export const CHATZO_OFFICIAL_ROOM_ID = 'chatzo_official_room';
export const CHATZO_OFFICIAL_MAIN_ADMIN_ID = '78350001';
export const CHATZO_OFFICIAL_MAIN_ADMIN_EMAIL = 'alimansuri7835@gmail.com';
export const CHATZO_OFFICIAL_SEAT_COUNT = 20;
export const CHATZO_OFFICIAL_ROOM_LEVEL = 0;
export const CHATZO_OFFICIAL_AVATAR = CHATZO_LOGO_URL;
export const CHATZO_OFFICIAL_WALLPAPER = DEFAULT_ROOM_BACKGROUND_URL;

export function isChatzoOfficialChatroom(room?: Partial<Room> | null): boolean {
  if (!room) return false;
  return room.id === CHATZO_OFFICIAL_ROOM_ID || Boolean(room.isOfficialChatroom);
}

export function isMainOfficialRoomAdmin(user?: Partial<User> | null): boolean {
  if (!user) return false;
  const uid = String(user.uniqueId || '').trim();
  const email = String(user.email || '').toLowerCase().trim();
  return uid === CHATZO_OFFICIAL_MAIN_ADMIN_ID || email === CHATZO_OFFICIAL_MAIN_ADMIN_EMAIL;
}

export function extractRoomAdminEntryIds(entry: unknown): string[] {
  if (!entry) return [];
  if (typeof entry === 'string') {
    const trimmed = entry.trim();
    return trimmed ? [trimmed] : [];
  }
  const obj = entry as Partial<RoomAdminMember> & { id?: string; uid?: string };
  const ids = [obj.userId, obj.id, obj.uid, obj.uniqueId]
    .map((v) => (v !== undefined && v !== null ? String(v).trim() : ''))
    .filter(Boolean);
  return Array.from(new Set(ids));
}

export function findMatchingRoomAdminEntry(
  room?: Partial<Room> | null,
  user?: Partial<User> | null
): RoomAdminMember | null {
  if (!user || (!user.id && !user.uniqueId)) return null;
  const userId = String(user.id || '').trim();
  const userUid = String(user.uniqueId || '').trim();
  const admins: unknown[] = Array.isArray(room?.roomAdmins) ? room.roomAdmins : [];

  for (const rawEntry of admins) {
    if (!rawEntry) continue;
    if (typeof rawEntry === 'string') {
      const val = rawEntry.trim();
      if ((userId && val === userId) || (userUid && val === userUid)) {
        return {
          userId: userId || val,
          uniqueId: userUid,
          name: user.name || 'Admin',
          avatar: user.avatar || '',
          roleTitle: 'Room Admin',
          addedAt: Date.now(),
          permissions: {
            canPlayMusic: true,
            canKick: true,
            canRemoveFromSeat: true,
            canTakeToSeat: true,
            canMuteMic: true,
          },
        };
      }
      continue;
    }
    const entry = rawEntry as RoomAdminMember & { id?: string; uid?: string };
    const entryIds = [entry.userId, entry.id, entry.uid]
      .map((v) => (v !== undefined && v !== null ? String(v).trim() : ''))
      .filter(Boolean);
    const entryUniqueId = entry.uniqueId ? String(entry.uniqueId).trim() : '';

    if (
      (userId && entryIds.includes(userId)) ||
      (userUid && (entryUniqueId === userUid || entryIds.includes(userUid)))
    ) {
      return entry;
    }
  }
  return null;
}

export function isRoomAdminMemberMatch(
  room?: Partial<Room> | null,
  user?: Partial<User> | null,
  extraAdminIds: string[] = []
): boolean {
  if (!user || (!user.id && !user.uniqueId)) return false;
  if (findMatchingRoomAdminEntry(room, user)) return true;

  const userId = String(user.id || '').trim();
  const userUid = String(user.uniqueId || '').trim();
  const normalizedExtra = extraAdminIds.map((id) => String(id || '').trim()).filter(Boolean);
  return (
    (Boolean(userId) && normalizedExtra.includes(userId)) ||
    (Boolean(userUid) && normalizedExtra.includes(userUid))
  );
}

export function canRoomAdminPlayMusic(
  room?: Partial<Room> | null,
  user?: Partial<User> | null
): boolean {
  const entry = findMatchingRoomAdminEntry(room, user);
  if (!entry) return true;
  return entry.permissions?.canPlayMusic !== false;
}

export function isAppointedOfficialRoomAdmin(
  room?: Partial<Room> | null,
  user?: Partial<User> | null,
  extraAdminIds: string[] = []
): boolean {
  return isRoomAdminMemberMatch(room, user, extraAdminIds);
}

export function buildDefaultChatzoOfficialHost(hostOverride?: Partial<User> | null): User {
  const useOverride = Boolean(hostOverride && isMainOfficialRoomAdmin(hostOverride));
  return {
    id: useOverride && hostOverride?.id ? hostOverride.id : `master-${CHATZO_OFFICIAL_MAIN_ADMIN_ID}`,
    uniqueId: CHATZO_OFFICIAL_MAIN_ADMIN_ID,
    name: useOverride && hostOverride?.name ? hostOverride.name : 'Chatzo Official Host',
    username: useOverride && hostOverride?.username ? hostOverride.username : 'chatzo_official',
    email: CHATZO_OFFICIAL_MAIN_ADMIN_EMAIL,
    avatar:
      useOverride && hostOverride?.avatar
        ? hostOverride.avatar
        : DEFAULT_AVATAR_DATA_URI,
    gender: (useOverride && hostOverride?.gender) || 'male',
    birthday: (useOverride && hostOverride?.birthday) || '',
    dob: (useOverride && hostOverride?.dob) || '',
    age: (useOverride && hostOverride?.age) || 24,
    zodiac: (useOverride && hostOverride?.zodiac) || 'Leo',
    isProfileCompleted: true,
    role: 'superadmin',
    isAdmin: true,
    isOfficialAdmin: true,
    isOfficialVerified: true,
    followersCount: Number(hostOverride?.followersCount || 0),
    followingCount: Number(hostOverride?.followingCount || 0),
    friendsCount: Number(hostOverride?.friendsCount || 0),
    coins: 0,
    diamonds: 0,
    earningsBalance: 0,
    level: Number(hostOverride?.level ?? 0),
    chatzoLevel: Number(hostOverride?.chatzoLevel ?? hostOverride?.level ?? 0),
    vipLevel: Number(hostOverride?.vipLevel ?? 0),
    vipTier: hostOverride?.vipTier || 'none',
    avatarFrame: hostOverride?.avatarFrame || hostOverride?.activeAvatarFrame || '',
    activeAvatarFrame: hostOverride?.activeAvatarFrame || hostOverride?.avatarFrame || '',
    exp: 0,
    nextLevelExp: 100,
    charisma: Number(hostOverride?.charisma || 0),
    contribution: Number(hostOverride?.contribution || 0),
    totalVipSpendInr: 0,
    totalRechargeInr: 0,
    bio: 'Official Main Admin • ID 78350001',
    state: 'India',
    badges: ['👑 Chatzo Official', '🛡️ Main Admin'],
    wornMedals: Array.isArray(hostOverride?.wornMedals) ? hostOverride.wornMedals : [],
    unlockedFrames: [],
    unlockedBadges: [],
    unlockedItems: [],
    tags: ['Official', 'Party'],
    tag: 'Official',
    isHost: true,
  };
}

export function buildEmptyOfficialSeats(count: number = CHATZO_OFFICIAL_SEAT_COUNT): Seat[] {
  return Array.from({ length: count }, (_, idx) => ({
    index: idx,
    user: null,
    isMuted: false,
    isLocked: false,
    charisma: 0,
    charismaContributors: [],
  }));
}

export function buildDefaultChatzoOfficialRoom(hostOverride?: Partial<User> | null): Room {
  const host = buildDefaultChatzoOfficialHost(hostOverride);
  return {
    id: CHATZO_OFFICIAL_ROOM_ID,
    title: '👑 Chatzo Official Chatroom',
    description: 'Official 20-Seat Global Party Chatroom • Main Admin ID: 78350001',
    notice:
      '👑 Welcome to Chatzo Official Global Party Chatroom (20 Seats)! Main Admin ID: 78350001 — Only admins appointed by 78350001 can manage room controls.',
    category: 'Party',
    tag: '👑 Chatzo Official',
    tags: ['Official', 'Party', '20 Seats'],
    avatar: CHATZO_OFFICIAL_AVATAR,
    wallpaper: CHATZO_OFFICIAL_WALLPAPER,
    backgroundTemplate: DEFAULT_ROOM_BACKGROUND.id,
    bgTheme: DEFAULT_ROOM_BACKGROUND.effectType,
    theme: DEFAULT_ROOM_BACKGROUND.name,
    host,
    seats: buildEmptyOfficialSeats(CHATZO_OFFICIAL_SEAT_COUNT),
    onlineCount: 0,
    level: CHATZO_OFFICIAL_ROOM_LEVEL,
    roomLevel: CHATZO_OFFICIAL_ROOM_LEVEL,
    exp: 0,
    roomPoints: 0,
    nextLevelExp: getRoomNextLevelExp(CHATZO_OFFICIAL_ROOM_LEVEL),
    seatCapacity: CHATZO_OFFICIAL_SEAT_COUNT,
    isOfficialChatroom: true,
    isOfficialOffice: false,
    isPinnedTop: true,
    isVipOnly: false,
    isCharismaVisible: true,
    lockMode: 'public',
    seatMode: 'free',
    adminOnlyMusic: true,
    roomAdmins: [],
  };
}
