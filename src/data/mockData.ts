import { User, Room, RoomLevelTask, GiftItem, SongTrack, TournamentStateTeam, Conversation, WalletTransaction, DEFAULT_HELICOPTER_EFFECT } from '../types';
import { CHATZO_LOGO_URL, DEFAULT_AVATAR_DATA_URI, makePosterSvgDataUri } from '../utils/freshPlaceholders';

export const createDefaultRoomTasks = (roomId: string): RoomLevelTask[] => [
  {
    id: `${roomId}-task-seat`,
    title: 'Mic Up & Take Seat',
    description: 'Occupy any mic seat in the room to boost stage activity',
    expReward: 120000,
    current: 1,
    target: 1,
    completed: true,
    claimed: false,
    category: 'seat',
    actionLabel: 'Take Seat',
  },
  {
    id: `${roomId}-task-chat`,
    title: 'Party Conversation',
    description: 'Send 3 chat messages or cheers in the party room',
    expReward: 150000,
    current: 0,
    target: 3,
    completed: false,
    claimed: false,
    category: 'chat',
    actionLabel: 'Say Hello',
  },
  {
    id: `${roomId}-task-follow`,
    title: 'Follow this Chatroom',
    description: 'Follow the room to never miss live party audio sessions',
    expReward: 150000,
    current: 0,
    target: 1,
    completed: false,
    claimed: false,
    category: 'follow',
    actionLabel: 'Follow Room',
  },
  {
    id: `${roomId}-task-gift`,
    title: 'Party Gifting Support',
    description: 'Send any gift or coin burst to light up the stage',
    expReward: 200000,
    current: 0,
    target: 1,
    completed: false,
    claimed: false,
    category: 'gift',
    actionLabel: 'Send Gift',
  },
  {
    id: `${roomId}-task-share`,
    title: 'Invite Friends to Room',
    description: 'Share party invite link to bring more listeners in',
    expReward: 100000,
    current: 0,
    target: 1,
    completed: false,
    claimed: false,
    category: 'share',
    actionLabel: 'Share Link',
  },
];

export const currentUser: User = {
  id: 'u-me',
  username: 'Aaryan_VIP',
  name: 'Aaryan Sharma',
  email: 'alimansuri7835@gmail.com',
  avatar: DEFAULT_AVATAR_DATA_URI,
  vipTier: 'SVIP',
  vipSubscription: {
    tier: 'platinum',
    status: 'active',
    startDate: '2026-01-01',
    expiresAt: '2026-12-31',
    autoRenew: true,
  },
  isAdmin: true,
  role: 'superadmin',
  isOfficialVerified: true,
  permissions: {
    canBypassRoomLock: true,
    canForceMute: true,
    canBanUser: true,
    canReviewAvatars: true,
    canAdjustCoins: true,
  },
  level: 0,
  chatzoLevel: 0,
  vipLevel: 0,
  totalCoinsSpent: 0,
  totalExp: 0,
  vipTitle: 'Member',
  tournamentPoints: 0,
  tournamentRank: 1,
  rocketLevel: 1, // Rocket Event Level (strictly separate from VIP)
  rocketPoints: 0, // Rocket Stars/Points
  rocketRank: 4, // Rocket King Rank
  cpLevel: 0, // CP Level (strictly separate, starts at 0 until real couple is set)
  cpPoints: 0,
  cpDays: 0,
  teamId: 'team-gujarat-elite',
  teamRole: 'Owner',
  teamPoints: 0,
  teamRank: 1,
  joinRequestStatus: 'accepted',
  exp: 0,
  nextLevelExp: 100,
  coins: 0,
  diamonds: 0,
  earningsBalance: 0,
  followersCount: 0,
  followingCount: 0,
  friendsCount: 0,
  charisma: 0,
  contribution: 0,
  totalVipSpendInr: 0,
  totalRechargeInr: 0,
  bio: 'Voice artist & DJ Host 🎧 ✨ Living the Chatzo nightlife | Gujarat Elite Team 👑',
  gender: 'male',
  age: 26,
  birthday: '01/01/2000',
  zodiac: 'Capricorn',
  tag: 'Music',
  tags: ['Music', 'DJ Host', 'Voice Artist', 'Party'],
  state: 'Gujarat',
  guild: 'Neon Syndicate',
  isHost: true,
  avatarFrame: 'frame-cosmic',
  wornMedals: [],
  entranceEffect: undefined,
  chatBubble: 'bubble-cyber-neon',
  soundWave: 'wave-rgb-pulse',
  coupleEntrance: undefined,
  profileDecoration: 'prof-cyber-skyline',
  uniqueId: '78350001',
  namePlate: 'np-3d-gold',
  customArrivalAnimation: undefined,
  isCustomEntranceSoundEnabled: false,
  badges: [],
  giftWall: [],
  medalWall: [],
};

export const sampleUsers: User[] = [];

export const getRoomDp = (room?: Room | null): string => {
  if (!room) return CHATZO_LOGO_URL;
  if (room.id === 'chatzo_official_room' || room.isOfficialChatroom) {
    return room.avatar && !room.avatar.startsWith('data:image/svg+xml') ? room.avatar : CHATZO_LOGO_URL;
  }
  if (room.avatar) return room.avatar;
  if (room.coverImage) return room.coverImage;
  if (room.wallpaper) return room.wallpaper;
  if (room.isOfficialOffice) return CHATZO_LOGO_URL;
  return CHATZO_LOGO_URL;
};

export const initialRooms: Room[] = [];

export const REMOVED_NORMAL_GIFT_IDS = new Set<string>([
  'gift-chatzo-special-crystal-love-globe-4k',
]);

// All bundled gifts removed per user request
export const CHATZO_SPECIAL_GIFT_IDS: string[] = [];
export const CHATZO_SPECIAL_GIFTS: GiftItem[] = [];
export const FEATURED_VIDEO_GIFTS: GiftItem[] = [];
export const CHART_GIFTS: GiftItem[] = [];
export const mockGifts: GiftItem[] = [];

export const mockTracks: SongTrack[] = [
  {
    id: 'track-1',
    title: 'Midnight Euphoria (Club VIP)',
    artist: 'DJ Chatzo & Neon Wave',
    duration: 372,
    cover: makePosterSvgDataUri('Midnight Euphoria', '#6366F1', '#EC4899', '#06B6D4'),
    category: 'EDM Party',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
  },
  {
    id: 'track-2',
    title: 'Velvet Nights (Acoustic Lounge)',
    artist: 'Kabir & Zara',
    duration: 423,
    cover: makePosterSvgDataUri('Velvet Nights', '#8B5CF6', '#6366F1', '#FDE68A'),
    category: 'Lo-Fi Chill',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
  },
  {
    id: 'track-3',
    title: 'Gujarat Beats - Dhamaal Mix',
    artist: 'Surat Syndicate',
    duration: 345,
    cover: makePosterSvgDataUri('Gujarat Beats', '#F59E0B', '#EC4899', '#FEF3C7'),
    category: 'Desi Pop',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
  },
  {
    id: 'track-4',
    title: 'Cosmic Dreamscape',
    artist: 'Astral Echoes',
    duration: 302,
    cover: makePosterSvgDataUri('Cosmic Dream', '#06B6D4', '#3B82F6', '#8B5CF6'),
    category: 'Ambient',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
  },
  {
    id: 'track-5',
    title: 'Neon Cyber Groove',
    artist: 'Electro Pulse & Chatzo',
    duration: 360,
    cover: makePosterSvgDataUri('Neon Cyber', '#10B981', '#6366F1', '#06B6D4'),
    category: 'Synthwave',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3',
  },
];

export const mockTournamentTeams: TournamentStateTeam[] = [];

export const mockConversations: Conversation[] = [];

export const mockTransactions: WalletTransaction[] = [];

export const diamondPackages = [
  {
    id: 'dp-79',
    inr: 79,
    originalInr: 83.16,
    discountInr: 4.16,
    diamonds: 15000,
    tag: '-INR 4.16',
    discountLabel: '-INR 4.16',
    tier: 1,
  },
  {
    id: 'dp-158',
    inr: 158,
    originalInr: 166.32,
    discountInr: 8.32,
    diamonds: 30000,
    tag: '-INR 8.32',
    discountLabel: '-INR 8.32',
    tier: 2,
  },
  {
    id: 'dp-394',
    inr: 394,
    originalInr: 414.74,
    discountInr: 20.74,
    diamonds: 75000,
    tag: '-INR 20.74',
    discountLabel: '-INR 20.74',
    tier: 3,
  },
  {
    id: 'dp-789',
    inr: 789,
    originalInr: 830.53,
    discountInr: 41.53,
    diamonds: 150000,
    tag: '-INR 41.53',
    discountLabel: '-INR 41.53',
    tier: 4,
  },
  {
    id: 'dp-1577',
    inr: 1577,
    originalInr: 1660,
    discountInr: 83,
    diamonds: 300000,
    tag: '-INR 83',
    discountLabel: '-INR 83',
    tier: 5,
  },
  {
    id: 'dp-3154',
    inr: 3154,
    originalInr: 3320,
    discountInr: 166,
    diamonds: 600000,
    tag: '-INR 166',
    discountLabel: '-INR 166',
    tier: 6,
  },
];

export const mockUsers = sampleUsers;
