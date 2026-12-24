export type AuthMethod = 'password' | 'otp' | 'google' | 'facebook';

export type VipTier = 'none' | 'VIP' | 'SVIP';

export type VipSubscriptionTier = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface VipSubscriptionInfo {
  tier: VipSubscriptionTier;
  status: 'active' | 'expired' | 'trial';
  startDate?: string;
  expiresAt?: string;
  autoRenew?: boolean;
  renewsAt?: string;
}

export type OfficialUserRole =
  | 'superadmin'
  | 'staff_mod'
  | 'agency_owner'
  | 'official_host'
  | 'host'
  | 'official'
  | 'user';

export type UserRoleType =
  | OfficialUserRole
  | 'admin'
  | 'chatzo_official_admin';

export interface AdminRolePermissions {
  canBypassRoomLock: boolean;
  canForceMute: boolean;
  canBanUser: boolean;
  canReviewAvatars: boolean;
  canAdjustCoins: boolean;
}

export interface User {
  id: string;
  username: string;
  name: string;
  email?: string;
  emailLower?: string;
  createdAt?: any;
  followedRoomIds?: string[];
  joinedRoomIds?: string[];
  blockedUserIds?: string[];
  relationships?: {
    cp?: RelationshipItem | null;
    homies?: RelationshipItem[];
    brothers?: RelationshipItem[];
    sisters?: RelationshipItem[];
    bestu?: RelationshipItem[];
  };
  avatar: string;
  vipTier: VipTier;
  vipSubscription?: VipSubscriptionInfo;
  isAdmin?: boolean;
  role?: UserRoleType;
  isOfficialVerified?: boolean;
  permissions?: AdminRolePermissions;
  assignedBy?: string;
  updatedAt?: any;
  isOnline?: boolean;
  lastSeen?: any;
  lastSeenMs?: number;
  activeRoomId?: string | null;
  activeRoomTitle?: string | null;
  officialTitle?: string;
  isOfficialAdmin?: boolean;
  level: number; // CHATZO LEVEL (account progression)
  chatzoLevel?: number; // Alias for Chatzo Level (guaranteed separate)
  vipLevel?: number; // CHATZO VIP LEVEL (increases ONLY via recharge/purchase)
  tournamentPoints?: number; // TOURNAMENT POINTS (belongs ONLY to current tournament)
  tournamentRank?: number; // TOURNAMENT PLAYER RANK (ranked purely by tournament points)
  rocketLevel?: number; // ROCKET EVENT LEVEL (strictly for Rocket Future system, independent from VIP & Chatzo level)
  rocketPoints?: number; // ROCKET EVENT POINTS / STARS
  rocketRank?: number; // ROCKET KING LEADERBOARD RANK
  cpPartnerId?: string;
  cpPartnerName?: string;
  cpPartnerAvatar?: string;
  cpLevel?: number; // CP LEVEL (strictly for Couple system, completely independent)
  cpPoints?: number;
  cpDays?: number;
  cpFrame?: string;
  cpEffect?: string;
  teamId?: string;
  teamRole?: TeamRole;
  teamPoints?: number;
  teamRank?: number;
  joinRequestStatus?: JoinRequestStatus;
  exp?: number;
  nextLevelExp?: number;
  coins: number;
  diamonds: number;
  earningsBalance: number;
  followersCount: number;
  followingCount: number;
  friendsCount: number;
  charisma: number;
  contribution: number;
  dailyCoinDate?: string; // Local date key 'YYYY-MM-DD' for 12:00 AM to 12:00 AM (24h) cycle
  dailyCoinsReceived?: number; // Coins received today (resets to 0 at 12:00 AM)
  dailyCoinsSent?: number; // Coins sent today (resets to 0 at 12:00 AM)
  totalCoinsSpent?: number;
  totalExp?: number;
  vipTitle?: string;
  vipBadgeUrl?: string;
  totalVipSpendInr?: number;
  totalRechargeInr?: number;
  isRechargeAgency?: boolean;
  agencyStatus?: 'active' | 'suspended';
  agencyCode?: string;
  agencyName?: string;
  agencyDiamondBalance?: number;
  agencyInrBalance?: number;
  totalRechargeDiamonds?: number;
  vipRechargeExp?: number;
  economyResetV1?: boolean;
  hasClaimedFirstRecharge?: boolean;
  activeAvatarFrame?: string;
  activeEntryEffect?: string;
  backpackItems?: BackpackInventoryItem[];
  bio: string;
  gender: 'male' | 'female' | 'other';
  state: string;
  guild?: string;
  isHost?: boolean;
  avatarFrame?: string;
  wornMedals?: string[];
  entranceEffect?: string;
  chatBubble?: string;
  soundWave?: string;
  coupleEntrance?: string;
  profileDecoration?: string;
  uniqueId?: string;
  namePlate?: string;
  customEntranceSoundUrl?: string;
  customEntranceSoundName?: string;
  customEntranceSoundSize?: string;
  customArrivalAnimation?: CinematicArrivalAnimationId;
  isCustomEntranceSoundEnabled?: boolean;
  birthday?: string;
  zodiac?: string;
  tag?: string;
  tags?: string[];
  age?: number;
  dob?: string;
  isProfileCompleted?: boolean;
  badges: string[];
  equippedBadge?: string;
  unlockedFrames?: string[];
  unlockedBadges?: string[];
  unlockedItems?: string[];
  customFrames?: CustomAvatarFrameDef[];
  giftWall?: GiftWallEntry[];
  medalWall?: MedalWallEntry[];
  statusPhotos?: string[];
  // Referral & 10% Recharge Commission System
  referredBy?: string;
  referredByUniqueId?: string;
  referredByName?: string;
  referredByRole?: 'host' | 'official';
  referredAt?: any;
  referredAtMs?: number;
  totalReferralEarnings?: number;
  totalTeamRecharge?: number;
  commissionBalance?: number;
  // Host / Official Payout Details (UPI / Bank)
  payoutMethod?: 'upi' | 'bank';
  upiId?: string;
  accountHolderName?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  payoutUpdatedAt?: any;
  payoutUpdatedAtMs?: number;
}

export interface MedalWallEntry {
  id: string;
  name: string;
  icon: string;
  imageUrl?: string;
  source?: string;
  bg?: string;
  ring?: string;
  receivedAt: number;
  expiresAt?: number | null;
}

export interface GiftWallSendRecord {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  count: number;
  sentAt: number;
}

export interface GiftWallEntry {
  id: string;
  giftId?: string;
  name: string;
  icon: string;
  count: number;
  videoUrl?: string;
  imageUrl?: string;
  coinPrice?: number;
  isCpOnly?: boolean;
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
  sentAt?: number;
  firstSenderId?: string;
  firstSenderName?: string;
  firstSenderAvatar?: string;
  firstSentAt?: number;
  lightUpSenderId?: string;
  lightUpSenderName?: string;
  lightUpSenderAvatar?: string;
  lightUpSentAt?: number;
  records?: GiftWallSendRecord[];
}

export type BagFlowItemType =
  | 'gift'
  | 'entry'
  | 'frame'
  | 'bonus'
  | 'chest-bonus'
  | 'lucky-gift'
  | 'received-gift'
  | 'medal';

export interface BackpackInventoryItem {
  id: string;
  itemId: string;
  name: string;
  category: BagCategory | string;
  icon: string;
  obtainedAt: number;
  expiresAt: number | null;
  status: 'active' | 'expired';
  source?: string;
  bagType?: BagFlowItemType;
  quantity?: number;
  giftId?: string;
  coinPrice?: number;
  diamondAmount?: number;
  thumbnailUrl?: string;
  imageUrl?: string;
  videoUrl?: string;
  animationUrl?: string;
  svgaUrl?: string;
  isSendable?: boolean;
  senderName?: string;
  note?: string;
}

export interface CustomAvatarFrameDef {
  id: string;
  name: string;
  description?: string;
  imageUrl: string;
  isGif?: boolean;
  effectType?: 'none' | 'pulse' | 'spin' | 'neon' | 'sparkle' | 'rgb-glow';
  glowColor?: string;
  scale?: number;
  offsetX?: number;
  offsetY?: number;
  frameLayerPlacement?: 'front' | 'behind';
  cutoutCenter?: boolean;
  removeBlackBg?: boolean;
  blendMode?: 'screen' | 'normal' | 'lighten';
  createdAt: number;
}

export type CinematicArrivalAnimationId =
  | 'dragon-chariot'
  | 'cyber-jet'
  | 'aurora-supercar'
  | 'golden-phoenix'
  | 'galaxy-vortex'
  | 'celestial-portal'
  | 'default';

export type BagCategory =
  | 'avatar-frame'
  | 'medal-wear'
  | 'entrance-effect'
  | 'chat-bubble'
  | 'sound-wave'
  | 'couple-entrance'
  | 'profile-decoration'
  | 'unique-id'
  | 'name-plate';

export interface BagItem {
  id: string;
  name: string;
  category: BagCategory;
  rarity: 'SVIP' | 'Mythic' | 'Legend' | 'Epic' | 'Rare';
  icon: string;
  previewImage?: string;
  description: string;
  expiresIn?: string;
  expiresAt?: number | null;
  status?: 'active' | 'expired';
  equipped?: boolean;
  accentColor: string;
  tag?: string;
  vanityId?: string;
  effectTheme?: string;
  price?: number;
  distributionMethod?: 'shop' | 'event' | 'recharge' | 'gift_bonus';
  bonusTargetRequirement?: string;
  isCustomUploadedIcon?: boolean;
  customIconUrl?: string;
  frameDesignStyle?: string;
  particleEffect?: string;
  frameScale?: number;
  frameOffsetX?: number;
  frameOffsetY?: number;
  frameLayerPlacement?: 'front' | 'behind';
  removeBlackBg?: boolean;
  blendMode?: 'screen' | 'normal' | 'lighten';
  cutoutCenter?: boolean;
  isAnimated?: boolean;
  isGif?: boolean;
  mediaType?: 'png' | 'gif' | 'webp';
  frameType?: 'animated' | 'static' | 'vip' | 'event';
  videoUrl?: string;
  animationUrl?: string;
}

export type TeamRole = 'Owner' | 'Admin' | 'Member';
export type JoinPermission = 'Request to Join' | 'Auto-Accept' | 'Invite Only';
export type JoinRequestStatus = 'none' | 'pending' | 'accepted' | 'rejected';

export interface TournamentMember {
  userId: string;
  username: string;
  name: string;
  avatar: string;
  chatzoLevel: number;
  vipLevel: number;
  vipTier: VipTier;
  tournamentPoints: number;
  contributedPoints?: number;
  tournamentRank: number;
  teamRole: TeamRole;
  state: string;
  joinedAt: string;
}

export interface TournamentJoinRequest {
  id: string;
  teamId: string;
  userId: string;
  userUniqueId?: string;
  userName: string;
  userAvatar: string;
  chatzoLevel: number;
  vipLevel: number;
  tournamentPoints: number;
  state: string;
  createdAt: string;
  createdAtMs?: number;
  status: 'pending' | 'accepted' | 'rejected';
}

export interface TournamentTeam {
  id: string;
  name: string;
  logo: string;
  description: string;
  state: string;
  ownerId: string;
  ownerName: string;
  adminIds: string[];
  members: TournamentMember[];
  membersCount: number;
  totalTournamentPoints: number;
  totalPoints?: number;
  memberContributions?: Record<string, number>;
  teamRank: number;
  previousRank?: number;
  joinPermission: JoinPermission;
  status?: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface TournamentTeamRequest {
  id: string;
  teamName: string;
  teamNameLower?: string;
  teamAvatar: string;
  state: string;
  ownerUid: string;
  ownerId: string;
  ownerName: string;
  ownerAvatar?: string;
  ownerChatzoLevel?: number;
  ownerVipLevel?: number;
  ownerTournamentPoints?: number;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  approvedTeamId?: string;
  reviewedByAdminId?: string;
  reviewedAtMs?: number;
  createdAt: string;
  createdAtMs: number;
}

export interface TournamentPlayerRanking {
  rank: number;
  userId: string;
  username: string;
  name: string;
  avatar: string;
  state: string;
  teamName?: string;
  teamId?: string;
  tournamentPoints: number;
  rankChange: number | string; // e.g. +2, -1, 0, 'new'
  chatzoLevel: number;
  vipLevel: number;
  vipTier: VipTier;
}

export interface TournamentWinner {
  season: string;
  title: string;
  date: string;
  championTeam: {
    name: string;
    logo: string;
    state: string;
    points: number;
    ownerName: string;
  };
  runnerUpTeam: {
    name: string;
    logo: string;
    state: string;
    points: number;
  };
  mvpPlayer: {
    name: string;
    avatar: string;
    points: number;
    state: string;
  };
}

export type VipTierName = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'crown';

export interface VipLeaderboardEntry {
  id: string;
  userId: string;
  name: string;
  username: string;
  avatar: string;
  state: string;
  teamName?: string;
  teamId?: string;
  vipLevel: number;
  vipTier: VipTierName;
  chatzoLevel: number;
  totalVipSpendInr: number;
  diamondsGifted: number;
  totalGiftsCount: number;
  prestigeScore: number;
  rank: number;
  previousRank: number;
  rankChange: 'up' | 'down' | 'same' | 'new';
  topGiftSent: {
    name: string;
    icon: string;
    count: number;
  };
  eliteTitle: string;
  streakDays: number;
  recentActivity: string;
}

export interface SeatCharismaContributor {
  userId: string;
  uniqueId?: string;
  name: string;
  avatar: string;
  vipTier?: VipTier;
  vipLevel?: number;
  amount: number;
  giftCount?: number;
  lastGiftName?: string;
  lastGiftIcon?: string;
  updatedAt: number;
}

export interface Seat {
  index: number;
  user: User | null;
  uid?: string | null;
  userId?: string | null;
  name?: string | null;
  avatar?: string | null;
  avatarFrame?: string | null;
  badge?: string | null;
  isLocked: boolean;
  isMuted: boolean;
  isSpeaking?: boolean;
  occupiedAt?: number | null;
  charisma?: number;
  charismaContributors?: SeatCharismaContributor[];
  role?: 'chatzo_official_admin' | 'admin' | 'moderator' | 'user';
  adminTitle?: string;
}

export type RoomCategory =
  | 'Party'
  | 'Recent'
  | 'PickMe'
  | 'Game'
  | 'Live'
  | 'Event'
  | 'Events'
  | 'Follow'
  | 'Recommend'
  | 'Befriend'
  | 'Chat'
  | 'Social'
  | 'Nearby';

export interface RoomLevelTask {
  id: string;
  title: string;
  description: string;
  expReward: number;
  current: number;
  target: number;
  completed: boolean;
  claimed: boolean;
  category: 'chat' | 'seat' | 'gift' | 'time' | 'share' | 'follow';
  actionLabel: string;
}

export interface PinnedRoomMessage {
  id: string;
  text: string;
  author: string;
  authorAvatar?: string;
  pinnedAt: string;
}

export interface MutedRoomUser {
  userId: string;
  userName: string;
  userAvatar?: string;
  mutedAt: string;
  duration?: string;
  isMicMuted?: boolean;
  isChatMuted?: boolean;
}

export type RoomLockMode = 'public' | 'password' | 'followers' | 'private';

export interface RoomAdminPermission {
  canPlayMusic: boolean;
  canKick: boolean;
  canRemoveFromSeat: boolean;
  canTakeToSeat: boolean;
  canMuteMic?: boolean;
}

export interface RoomAdminMember {
  userId: string;
  uniqueId?: string;
  name: string;
  avatar: string;
  roleTitle?: string;
  vipTier?: string;
  addedAt: number;
  permissions: RoomAdminPermission;
}

export interface Room {
  id: string;
  title: string;
  description?: string;
  category: RoomCategory;
  host: User;
  onlineCount: number;
  level?: number;
  roomLevel?: number;
  exp?: number;
  roomPoints?: number;
  nextLevelExp?: number;
  roomLevelResetV1?: boolean;
  dailyRoomStats?: RoomDailyCycleStats;
  followersCount?: number;
  isFollowed?: boolean;
  seatCapacity: 8 | 10 | 15 | 16 | 20 | number;
  seats: Seat[];
  notice?: string;
  tag?: string;
  tags?: string[];
  bgTheme?: string;
  isVipOnly?: boolean;
  wallpaper?: string;
  backgroundTemplate?: 'neon-cyber' | 'royal-gold' | 'velvet-purple' | 'disco-club' | 'starry-night' | 'cosmic-saturn' | string;
  micLockedForAll?: boolean;
  isCharismaVisible?: boolean;
  tasks?: RoomLevelTask[];
  isOfficialOffice?: boolean;
  isOfficialChatroom?: boolean;
  isPinnedTop?: boolean;
  officeAdminCount?: number;
  pinnedMessage?: PinnedRoomMessage | null;
  mutedUsers?: MutedRoomUser[];
  theme?: string;
  themeAccent?: string;
  avatar?: string;
  coverImage?: string;
  lockMode?: RoomLockMode;
  lockPassword?: string;
  seatMode?: 'free' | 'request';
  autoMuteOnSeat?: boolean;
  roomAdmins?: RoomAdminMember[];
  adminOnlyMusic?: boolean;
  chestState?: RoomChestState;
  joinedMembers?: User[];
  /** Custom Party Card Box Theme chosen inside Room Settings ('auto' or theme preset ID) */
  cardThemeId?: string;
  /** Real-time flag synced to Firestore when PickMe is active in this chatroom */
  isPickMeActive?: boolean;
  /** Real-time PickMe round state (selections, matches, status) synced to Firestore */
  activePickMeRound?: PickMeRound | null;
  /** Real-time active Fun Game synced to Firestore (ludo, sheep_fight, pool_game, fruit_cut) */
  activeFunGame?: 'ludo' | 'sheep_fight' | 'pool_game' | 'fruit_cut' | null;
  activeFunGameLabel?: string | null;
  /** Real-time activity timestamp for automatic live ranking on Home */
  lastActivityAtMs?: number;
  /** Active seat invitation synced to Firestore room */
  seatInvite?: {
    inviter: User;
    seatIndex: number;
    invitedUser: User;
    createdAt: number;
  } | null;
}

export interface RoomDailyGiftContributor {
  userId: string;
  uniqueId: string;
  name: string;
  avatar: string;
  vipLevel: number;
  diamondsGifted: number;
  lastGiftAtMs: number;
}

export interface RoomDailyCycleStats {
  dateKey: string;
  dailyGiftDiamonds: number;
  contributors: RoomDailyGiftContributor[];
  uniqueJoinUserIds: string[];
  combinedActiveMinutes: number;
  hostDailyGiftDiamonds: number;
  chestsOpenedToday: number;
  completedTaskIds: string[];
  updatedAtMs: number;
}

export interface ChestContributor {
  userId: string;
  name: string;
  avatar: string;
  totalCoins: number;
}

export interface ChestTierWinnerRecord {
  rank: 1 | 2 | 3;
  userId: string;
  name: string;
  avatar: string;
  totalCoins: number;
  bonusGiftId: string;
  bonusGiftName: string;
  bonusGiftIcon: string;
  bonusDiamonds: number;
}

export interface RoomChestState {
  cycleId: string;
  cycleDateKey?: string;
  cycleStartedAt: number;
  cycleExpiresAt: number;
  roundNumber?: number;
  cycleGiftedDiamonds?: number;
  progressCoins: number;
  contributors: ChestContributor[];
  openedTiers: number[];
  openedAtByTier: Record<string, number>;
  countdownEndsAtByTier?: Record<string, number>;
  claimedByTier: Record<string, string[]>;
  winnersByTier: Record<string, ChestTierWinnerRecord[]>;
  updatedAt: number;
}

export interface GlobalChestBroadcast {
  id: string;
  roomId: string;
  roomTitle: string;
  roomAvatar?: string;
  tier: 1 | 2 | 3;
  tierName: string;
  targetCoins: number;
  cycleId: string;
  openedAt: number;
  expiresAt: number;
  topSenders?: {
    rank: number;
    name: string;
    avatar: string;
    bonusGiftName: string;
    bonusGiftIcon: string;
  }[];
}

export interface ChestOpenHistoryEntry {
  id: string;
  roomId: string;
  roomTitle: string;
  roomAvatar?: string;
  hostName?: string;
  tier: 1 | 2 | 3;
  tierName: string;
  targetCoins: number;
  openedAt: number;
  cycleId: string;
  topSenderName?: string;
  topSenderAvatar?: string;
}

export type EmojiMode = 'seat' | 'chat' | 'both';

export interface ActiveSeatEmoji {
  id: string;
  seatIndex: number;
  targetSeatIndex?: number;
  targetSeatIndices?: number[];
  direction?: 'center' | 'left' | 'right' | 'both' | 'travel';
  animationStyle?: 'floating' | 'travel' | 'kiss';
  emoji: AnimatedEmojiItem;
  senderName: string;
  senderAvatar: string;
  createdAt: number;
}

export interface AnimatedEmojiItem {
  id: string;
  name: string;
  category: 'popular' | 'love' | 'funny' | 'party' | 'vip' | 'reactions';
  emojiChar: string;
  imageUrl?: string;
  animationType:
    | 'laugh'
    | 'kiss'
    | 'party'
    | 'fire'
    | 'cry'
    | 'heart'
    | 'cool'
    | 'mindblown'
    | 'shock'
    | 'blush'
    | 'money'
    | 'dance'
    | 'thumbsup'
    | 'rose'
    | 'sleep'
    | 'devil';
  soundType?: 'laugh' | 'kiss' | 'party' | 'pop' | 'sparkle' | 'cheer' | 'chime';
  tag?: string;
  isVipOnly?: boolean;
  requiredVipLevel?: number;
  interactionType?: 'left' | 'right' | 'both';
  direction?: 'left' | 'right' | 'both';
}

export interface RoomChatMessage {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  avatarFrame?: string;
  equippedBadge?: string;
  wornMedals?: string[];
  chatBubble?: string;
  tournamentTeamName?: string;
  tournamentTeamRank?: number;
  vipTier: VipTier;
  vipLevel?: number;
  uniqueId?: string;
  userRole?: UserRoleType;
  text?: string;
  type: 'chat' | 'system' | 'gift' | 'action' | 'emoji';
  emojiDetails?: AnimatedEmojiItem;
  giftDetails?: {
    giftId?: string;
    giftName: string;
    giftIcon: string;
    thumbnailUrl?: string;
    videoUrl?: string;
    animationUrl?: string;
    svgaUrl?: string;
    assetType?: string;
    combo: number;
    coinValue?: number;
    toUser: string;
    receiverId?: string;
    receiverSeatNumber?: number;
  };
  timestamp: string;
}

export type GiftCategoryType =
  | 'Lucky'
  | 'Activity'
  | 'Classic'
  | 'Interaction'
  | 'Intimate'
  | 'Bag'
  | 'Popular'
  | 'Love'
  | 'Romantic'
  | 'Luxury'
  | 'VIP'
  | 'SVIP'
  | 'Festival'
  | 'Event'
  | 'Special'
  | 'Limited'
  | 'New'
  | 'Animated FX'
  | string;

export type GiftEffectType =
  | 'NORMAL'
  | 'LARGE'
  | 'FULL SCREEN'
  | 'ROOM BROADCAST'
  | 'GLOBAL/BROAD EFFECT'
  | 'Static Image'
  | 'GIF Animation'
  | 'WebP Animation'
  | 'SVGA Animation'
  | 'VAP Alpha Animation'
  | 'PAG Animation'
  | 'JSON Lottie Animation'
  | 'MOV Alpha Video Animation'
  | 'MP4 Full-Screen Animation'
  | 'MP4 + Sound'
  | 'SVGA + Sound'
  | 'VAP + Sound'
  | 'PAG + Sound'
  | 'JSON + Sound'
  | 'MOV + Sound'
  | 'GIF + Sound'
  | 'WebP + Sound'
  | 'Image + Sound'
  | string;

export type GiftOverlayEffectType =
  | 'None'
  | 'Glow'
  | 'Sparkle'
  | 'Light Burst'
  | 'Heart Burst'
  | 'Fireworks'
  | 'Confetti'
  | 'Smoke'
  | 'Golden Particles'
  | 'Magic Ring'
  | 'Energy Wave'
  | 'Custom Effect';

export type GiftEffectPosition = 'center' | 'top' | 'bottom' | 'around' | 'in_front' | 'behind';
export type GiftEffectEntry = 'burst' | 'fade_in' | 'zoom_in' | 'drop_in' | 'instant';
export type GiftEffectExit = 'fade_out' | 'shrink_out' | 'explode' | 'instant';
export type GiftEffectBlendMode = 'normal' | 'screen' | 'lighten' | 'color-dodge' | 'overlay';

export interface GiftEffectSettings {
  effectType: GiftOverlayEffectType;
  customAssetUrl?: string; // PNG, WebP, GIF, Lottie JSON, WebM with transparency, MP4, SVGA
  customAssetType?: 'image' | 'gif' | 'video' | 'lottie' | 'svga' | 'webp';
  sizePercent: number; // 50 to 200, default 100
  position: GiftEffectPosition;
  entryAnimation: GiftEffectEntry;
  exitAnimation: GiftEffectExit;
  duration: number; // in seconds, e.g. 3
  delay: number; // in seconds, e.g. 0.5
  opacity: number; // 0 to 100 (%)
  blendMode: GiftEffectBlendMode;
  loop: boolean;
}

export const DEFAULT_HELICOPTER_EFFECT: GiftEffectSettings = {
  effectType: 'Light Burst',
  sizePercent: 100,
  position: 'center',
  entryAnimation: 'burst',
  exitAnimation: 'fade_out',
  duration: 3,
  delay: 0.5,
  opacity: 100,
  blendMode: 'screen',
  loop: false,
};

export interface GiftItem {
  id: string;
  name: string;
  category: GiftCategoryType;
  categories?: string[];
  coinPrice: number;
  diamondPrice?: number;
  icon: string;
  animationType: string;
  soundEffect?: string;
  isAnimated?: boolean;
  badge?: string;
  description?: string;
  previewColor?: string;
  isNew?: boolean;
  bagCount?: number;
  isBagGift?: boolean;
  // Lucky Gift mechanics
  isLuckyGift?: boolean;
  luckyMaxMultiplier?: number;
  // Managed Gift additions
  thumbnailUrl?: string;
  animationUrl?: string;
  videoUrl?: string;
  svgaUrl?: string;
  vapUrl?: string;
  pagUrl?: string;
  jsonUrl?: string;
  movUrl?: string;
  webpUrl?: string;
  soundUrl?: string;
  price?: number;
  currency?: 'Diamonds';
  effectType?: GiftEffectType;
  fullScreenEffect?: boolean;
  roomBroadcast?: boolean;
  globalBroadcast?: boolean;
  animationScope?: 'global' | 'room';
  showSenderReceiverName?: boolean;
  soundEnabled?: boolean;
  vibrationEnabled?: boolean;
  loopEnabled?: boolean;
  animationDuration?: number;
  effectPriority?: number;
  vipOnly?: boolean;
  svipOnly?: boolean;
  cpOnly?: boolean;
  eventGift?: boolean;
  limitedGift?: boolean;
  removeBlackBg?: boolean;
  transparentBg?: boolean;
  blendMode?: 'normal' | 'screen' | 'lighten' | 'color-dodge' | string;
  videoScale?: number;
  edgeFade?: number;
  fadeInDuration?: number;
  startDate?: string;
  endDate?: string;
  active?: boolean;
  deleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
  // Dynamic Admin Controlled Gift fields
  imageUrl?: string;
  gifUrl?: string;
  audioUrl?: string;
  assetType?: 'svga' | 'vap' | 'video' | 'pag' | 'json' | 'webp' | 'mov' | 'gif' | 'image' | 'audio' | string;
  position?: 'room_overlay' | 'full_screen' | 'center' | 'receiver_area' | 'custom' | string;
  customPositionX?: number;
  customPositionY?: number;
  duration?: number;
  volume?: number;
  loop?: boolean;
  useMp4Audio?: boolean;
  isActive?: boolean;
  sortOrder?: number;
  effectSettings?: GiftEffectSettings;
  senderReceiverConfig?: SenderReceiverOverlayConfig;
  // Master Admin Console (78350001) Gifts Section Configuration
  displayMode?: 'full_screen' | 'half_screen';
  broadcastScope?: 'room_only' | 'global' | 'global_and_room';
  bannerStyle?: 'royal_gold' | 'cp_neon' | 'vip_crown';
  comboWindowMs?: number;
  durationMode?: 'auto' | '3' | '5' | '8' | '10';
  fadeOutDuration?: 0.4 | 0.6 | 1.0 | number;
  showOnGiftWall?: boolean;
  giftWallMinCoins?: number;
  frameStyle?: 'royal_gold' | 'neon_cyber' | 'romantic_rose' | 'crystal_glass' | 'minimal' | 'none';
  stageOverlayEnabled?: boolean;
  autoCleanup?: boolean;
  // URL-only Gift Add Studio fields
  mediaType?: 'mp4' | 'webm' | 'gif' | 'webp' | 'png';
  iconUrl?: string;
  animUrl?: string;
  durationMs?: number;
  fadeEnabled?: boolean;
  fadeTop?: number;
  fadeBottom?: number;
  fadeLeft?: number;
  fadeRight?: number;
  lumaThreshold?: number;
  lumaSoftness?: number;
  aiPromptNote?: string;
  diamonds?: number;
  showInGlobalChatroom?: boolean;
}

export type SenderReceiverOverlayStyle =
  | 'romantic_heart'
  | 'luxury_crown'
  | 'default_neon'
  | 'minimal_premium';

export type SenderReceiverOverlayPosition =
  | 'top_center'
  | 'top_left'
  | 'top_right'
  | 'center'
  | 'bottom';

export type SenderReceiverOverlaySize = 'small' | 'medium' | 'large' | 'xlarge';

export interface SenderReceiverOverlayConfig {
  enabled: boolean;
  style: SenderReceiverOverlayStyle;
  showSenderDp: boolean;
  showReceiverDp: boolean;
  showConnector: boolean;
  showSenderName: boolean;
  showReceiverName: boolean;
  showGiftName: boolean;
  showSenderBadge: boolean;
  showReceiverBadge: boolean;
  showCustomMessage?: boolean;
  customMessage?: string;
  position: SenderReceiverOverlayPosition;
  size: SenderReceiverOverlaySize;
  duration: number; // in seconds
  customTextFormat?: string; // e.g. "{sender_name} sent {gift_name} to {receiver_name}"
  textColor?: string;
  backgroundStyle?: 'glass' | 'neon' | 'royal_gold' | 'minimal';
  entryAnimation?: 'slide_down' | 'zoom_in' | 'fade_in' | 'bounce';
  exitAnimation?: 'fade_out' | 'slide_up' | 'zoom_out';
}

export const DEFAULT_SENDER_RECEIVER_CONFIG: SenderReceiverOverlayConfig = {
  enabled: true,
  style: 'romantic_heart',
  showSenderDp: true,
  showReceiverDp: true,
  showConnector: true,
  showSenderName: true,
  showReceiverName: true,
  showGiftName: true,
  showSenderBadge: true,
  showReceiverBadge: true,
  showCustomMessage: false,
  position: 'top_center',
  size: 'medium',
  duration: 8,
  customTextFormat: '{sender_name} sent {gift_name} to {receiver_name}',
  backgroundStyle: 'neon',
  entryAnimation: 'slide_down',
  exitAnimation: 'fade_out',
};

export interface GiftAsset {
  id: string;
  giftId?: string;
  name: string;
  type: 'image' | 'gif' | 'video' | 'audio' | string;
  url: string;
  size?: number;
  uploadedAt: string;
  uploadedBy?: string;
}

export interface ManagedGift extends GiftItem {
  active: boolean;
  price: number;
}

export interface GiftCategoryDef {
  id: string;
  name: string;
  icon?: string;
  active: boolean;
  createdAt?: string;
}

export interface ActiveGiftAnimation {
  id: string;
  senderId?: string;
  senderUniqueId?: string;
  senderName: string;
  senderAvatar: string;
  senderLevel?: number;
  senderVipTier?: VipTier;
  senderFrame?: string;
  receiverId?: string;
  receiverUniqueId?: string;
  receiverName: string;
  receiverAvatar?: string;
  receiverLevel?: number;
  receiverVipTier?: VipTier;
  receiverFrame?: string;
  isAllSeats?: boolean;
  gift: GiftItem;
  combo: number;
  comboPulseKey?: number;
  isFullScreen?: boolean;
  showSenderReceiverName?: boolean;
  senderReceiverConfig?: SenderReceiverOverlayConfig;
}

export interface LuckyWinEvent {
  id: string;
  giftName: string;
  giftIcon: string;
  multiplier: number;
  rewardCoins: number;
  senderName: string;
  senderAvatar: string;
  receiverName: string;
  timestamp?: number;
}

export type GiftRarity = 'Mythic' | 'Legendary' | 'Epic' | 'Rare' | 'Common';

export interface ReceivedGift {
  id: string;
  giftId: string;
  name: string;
  icon: string;
  category?: 'Popular' | 'Luxury' | 'Romantic' | 'VIP' | 'Special' | 'Animated FX';
  rarity?: GiftRarity;
  coinPrice: number;
  count: number;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderVipTier?: VipTier;
  receivedAt: string;
  roomName?: string;
  badge?: string;
  animationType?: GiftItem['animationType'];
}

export interface GiftTransaction {
  id: string;
  giftId: string;
  giftName: string;
  giftIcon?: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  receiverId: string;
  receiverName: string;
  receiverAvatar?: string;
  roomId: string;
  roomTitle?: string;
  coins?: number;
  diamonds: number;
  combo: number;
  effectType?: string;
  category?: string;
  timestamp: string;
}

export interface GiftPopularityStat {
  giftId: string;
  giftName: string;
  icon: string;
  thumbnailUrl?: string;
  category: string;
  price: number;
  sendCount: number;
  totalDiamonds: number;
  uniqueSenders: number;
  uniqueReceivers: number;
  lastSentAt?: string;
  effectType?: string;
  active?: boolean;
}

export interface SongTrack {
  id: string;
  title: string;
  artist: string;
  duration: number; // in seconds
  cover: string;
  category: string;
  audioUrl: string;
}

export interface TournamentStateTeam {
  id: string;
  name: string;
  state: string;
  rank: number;
  points: number;
  membersCount: number;
  topHost?: string;
  topPlayers: {
    name: string;
    avatar: string;
    contribution: number;
    vipTier: VipTier;
  }[];
}

export interface DirectMessage {
  id: string;
  senderId: string;
  senderName?: string;
  senderAvatar?: string;
  receiverId?: string;
  text: string;
  imageUrl?: string;
  timestamp: string;
  createdAtMs?: number;
  isRead: boolean;
  seen?: boolean;
  seenAt?: number;
  status?: 'sent' | 'delivered' | 'seen' | 'read';
}

export type PrivateMessage = DirectMessage;

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  type: 'system' | 'gift' | 'tournament' | 'follow' | 'room_invite';
  isRead?: boolean;
  roomId?: string;
  roomTitle?: string;
  roomCategory?: string;
  roomCover?: string;
  hostId?: string;
  hostName?: string;
  hostAvatar?: string;
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
}

export interface Conversation {
  id: string;
  participant: User;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  updatedAtMs?: number;
  isFriend?: boolean;
  isRequest?: boolean;
  isChatroom?: boolean;
  chatroomName?: string;
  chatroomCategory?: string;
  lastMessageType?: string;
  lastRoomInviteId?: string;
  lastRoomInviteTitle?: string;
  lastRoomInviteCategory?: string;
  lastRoomInviteCover?: string;
  lastRoomInviteHostId?: string;
  lastRoomInviteHostName?: string;
  lastRoomInviteHostAvatar?: string;
  messages: DirectMessage[];
}

export interface WalletTransaction {
  id: string;
  type: 'recharge' | 'gift_sent' | 'gift_received' | 'host_commission' | 'withdrawal' | 'tournament_reward';
  amount: number;
  currency: 'coins' | 'diamonds' | 'inr';
  date: string;
  title: string;
  status: 'completed' | 'pending' | 'failed';
  paymentMethod?: string;
  utrNumber?: string;
  orderId?: string;
  receiverUpiId?: string;
  inrAmount?: number;
  giftTxId?: string;
  roomId?: string;
  roomHostId?: string;
  giftAmount?: number;
  receiverDiamonds?: number;
  hostDiamonds?: number;
}

export interface UpiRechargeOrder {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  coins: number;
  inrAmount: number;
  receiverUpiId: string;
  receiverName: string;
  upiUri: string;
  utrNumber?: string;
  orderId?: string;
  status: 'pending' | 'verifying' | 'completed' | 'failed';
  paymentApp?: 'PhonePe' | 'Google Pay' | 'Paytm' | 'BHIM / Any UPI' | 'Manual UPI' | 'Mock UPI Gateway' | string;
  createdAt: string;
  completedAt?: string;
  verifiedAt?: string;
  vipSpendAdded?: number;
  oldVipLevel?: number;
  newVipLevel?: number;
}

export type AppPortalMode = 'user' | 'admin';

export type MainNavigationTab = 'home' | 'party' | 'create' | 'inbox' | 'profile';

export type ActiveScreen =
  | 'home'
  | 'party'
  | 'room'
  | 'party-room'
  | 'profile'
  | 'profile-detail'
  | 'wallet'
  | 'vip'
  | 'relationships'
  | 'inbox'
  | 'tournament'
  | 'gift-gallery'
  | 'settings'
  | 'bag'
  | 'store'
  | 'referral-team'
  | 'admin-gift-management';

export interface LevelUpEvent {
  oldLevel: number;
  newLevel: number;
  currentExp: number;
  maxExp: number;
  unlockedPerks: string[];
  rewardCoins: number;
  rewardDiamonds: number;
  reason: 'gifting' | 'activity' | 'task';
  timestamp: number;
}

export type MissionType =
  | 'attend_room'
  | 'send_gift'
  | 'chat_messages'
  | 'stay_active'
  | 'follow_creator'
  | 'share_room';

export interface DailyMission {
  id: MissionType;
  title: string;
  description: string;
  current: number;
  target: number;
  progress?: number;
  rewardCoins: number;
  rewardDiamonds: number;
  rewardExp: number;
  completed: boolean;
  claimed: boolean;
  actionText?: string;
  category: 'social' | 'party' | 'gifting';
}

export interface DailyStreakDay {
  day: number;
  coins: number;
  diamonds: number;
  claimed: boolean;
  isToday: boolean;
}

export type ReportReasonCategory =
  | 'inappropriate_language'
  | 'harassment_bullying'
  | 'mic_abuse'
  | 'spam_scam'
  | 'sexual_content'
  | 'hate_speech'
  | 'underage_safety'
  | 'other';

export interface ReportReasonOption {
  id: ReportReasonCategory;
  label: string;
  description: string;
  icon: string;
}

export interface UserReportRecord {
  id: string;
  reportedUserId: string;
  reportedUserName: string;
  reportedUserAvatar: string;
  reportedByUserId: string;
  roomId?: string;
  roomTitle?: string;
  category: ReportReasonCategory;
  reasonTitle: string;
  details?: string;
  alsoBlocked: boolean;
  timestamp: string;
  status: 'submitted' | 'under_review' | 'action_taken';
}

// PICK ME (LOVE BEATS / CP MATCHMAKING) TYPES
export type PickMeStage = 'mutual_liking' | 'reveal_results' | 'hand_holding' | 'round_complete';

export type HandHoldingTier = 0 | 1500 | 4500 | 15000;

export interface HandHoldingTierConfig {
  tier: HandHoldingTier;
  title: string;
  badgeLabel: string;
  themeColor: string;
  accentColor: string;
  bgGradient: string;
  gemIcon: string;
  description: string;
  sceneImage: string;
}

export interface PickMeParticipant {
  id: string;
  name: string;
  avatar: string;
  gender: 'male' | 'female' | 'other';
  seatIndex: number;
  chosenUserId?: string;
  receivedLovePoints: number;
  isReady: boolean;
}

export interface PickMeCouple {
  id: string;
  partner1: { id: string; name: string; avatar: string; gender?: string };
  partner2: { id: string; name: string; avatar: string; gender?: string };
  couplePoints: number; // +10 per diamond
  coupleDiamonds: number;
  tier: HandHoldingTier;
  confessionMessage?: string;
  matchedAt: string;
}

export interface PickMeSessionState {
  id: string;
  roomId: string;
  roomTitle: string;
  stage: PickMeStage;
  roundNumber: number;
  countdown: number;
  participants: PickMeParticipant[];
  couples: PickMeCouple[];
  activeCoupleId?: string;
  totalLoveBeats: number;
  targetLoveBeats: number;
  isOpen: boolean;
}

export type RelationshipCategory = 'cp' | 'homie' | 'brother' | 'sister' | 'bestu';

export interface RelationshipItem {
  id: string;
  partnerId?: string;
  uniqueId?: string;
  name: string;
  avatar: string;
  category: RelationshipCategory;
  level: number;
  cpLevel?: number;
  intimacy: number;
  totalCp?: number;
  nextLevelCp?: number | null;
  dailyIntimacy?: number;
  dailyGiftingXp?: number;
  dailySittingXp?: number;
  intimacyDayKey?: string;
  lastSittingTimestampMs?: number;
  completedTaskIds?: string[];
  cardId?: string;
  acceptedAtMs?: number;
  partnerName?: string;
  partnerAvatar?: string;
  title?: string;
  sinceDate?: string;
}

export interface RelationshipRequest {
  id: string;
  senderId: string;
  senderUniqueId?: string;
  senderName: string;
  senderAvatar: string;
  receiverId?: string;
  receiverName?: string;
  receiverAvatar?: string;
  category: RelationshipCategory;
  relationshipType?: RelationshipCategory;
  cardId?: string;
  cardName?: string;
  cpPoints?: number;
  coinCost?: number;
  requestedAt: string;
  createdAtMs?: number;
  acceptedAtMs?: number;
  status: 'pending' | 'accepted' | 'declined';
}

export interface GlobalRelationshipCelebrationEvent {
  id: string;
  relationshipType: RelationshipCategory;
  cardId: string;
  cardName: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  receiverId: string;
  receiverName: string;
  receiverAvatar: string;
  cpPointsAdded: number;
  totalCp: number;
  cpLevel: number;
  nextLevelCp: number | null;
  timestamp: number;
}

// ROCKET LAUNCHER TYPES (5 PREMIUM TIERS)
export type RocketTier = 1 | 2 | 3 | 4 | 5;

export interface RocketTierConfig {
  tier: RocketTier;
  name: string;
  subtitle: string;
  coinCost: number; // T1: 50,000, T2: 150,000, T3: 300,000, T4: 500,000, T5: 1,000,000
  diamondPool: number;
  diamondsPerUser: number;
  durationSeconds: number; // 5s for T1-T2, 10s for T3-T4, 12s for T5
  themeColor: string;
  accentColor: string;
  glowColor: string;
  bgGradient: string;
  rocketIcon: string;
  description: string;
  badge: string;
  effectType: 'standard_cinematic' | 'plasma_azure' | 'cosmic_shockwave' | 'diamond_starlight' | 'supernova_hyperdrive';
}

export interface RocketLaunchEvent {
  id: string;
  launcherId: string;
  launcherName: string;
  launcherAvatar: string;
  launcherVipTier?: VipTier;
  roomId: string;
  roomTitle: string;
  tier: RocketTier;
  tierName: string;
  coinCost: number;
  diamondPool: number;
  diamondsPerUser: number;
  durationSeconds: number;
  status: 'countdown' | 'launching' | 'orbit' | 'raining' | 'completed';
  timestamp: number;
  claimedUserIds: string[];
}

export interface RocketGlobalLeaderboardEntry {
  rank: number;
  userId: string;
  userName: string;
  userAvatar: string;
  roomId: string;
  roomName: string;
  rocketTier: RocketTier;
  rocketTierName: string;
  launchesCount: number;
  totalCoinsSpent: number;
  lastLaunchTime: number;
  isRecentLauncher?: boolean;
}

export interface RocketGlobalNotification {
  id: string;
  gifterName: string;
  gifterAvatar: string;
  gifterId: string;
  roomId: string;
  roomName: string;
  rocketTier: RocketTier;
  rocketTierName: string;
  coinValue: number;
  timestamp: number;
}

// ROCKET FUTURE & ROCKET KING EVENT TYPES
export interface RocketContributionTier {
  id: string;
  name: string;
  icon: string;
  coinCost: number;
  pointsAdded: number;
  effectName: string;
  badge: string;
  isPopular?: boolean;
}

export interface RocketKingPlayer {
  rank: number;
  userId: string;
  username: string;
  name: string;
  avatar: string;
  countryFlag: string;
  countryName: string;
  rocketPoints: number;
  rocketLevel: number;
  vipTier: VipTier;
  rankChange?: number | string;
}

export interface RocketRecord {
  id: string;
  roundName: string;
  eventRound?: string;
  date: string;
  userRocketLevel: number;
  rocketLevel?: number;
  userPoints: number;
  rocketPoints?: number;
  userRank: number;
  rank?: number;
  rewardCoins: number;
  rewardTitle?: string;
  claimed?: boolean;
  top1Winner: { name: string; avatar: string; points: number };
  top2Winner: { name: string; avatar: string; points: number };
  top3Winner: { name: string; avatar: string; points: number };
  topWinnerName?: string;
}

export interface RocketLevelConfig {
  level: number;
  minPoints: number;
  maxPoints: number;
  title: string;
  perk: string;
  rewardCoins: number;
  coinsReward?: number;
  badgeReward?: string;
}

export interface RocketBroadcastEvent {
  id: string;
  launcherName: string;
  launcherAvatar: string;
  rocketLevel: number;
  pointsAdded: number;
  tierName: string;
  timestamp: number;
}

// CP (COUPLE) SYSTEM TYPES
export type CpStoreCategory =
  | 'frames'
  | 'effects'
  | 'hearts'
  | 'entry'
  | 'entries'
  | 'chat'
  | 'bubbles'
  | 'profile'
  | 'decorations';

export interface CpStoreItem {
  id: string;
  name: string;
  category: CpStoreCategory;
  price: number;
  requiredCpLevel: number;
  icon: string;
  previewColor: string;
  description: string;
  tag?: string;
  isEquipped?: boolean;
  isOwned?: boolean;
}

export interface CpAchievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  completed?: boolean;
  progress: number;
  maxProgress: number;
  rewardIntimacy: number;
}

export interface CpChatroomEvent {
  id: string;
  partner1: { id: string; name: string; avatar: string };
  partner2: { id: string; name: string; avatar: string };
  cpLevel: number;
  intimacy: number;
  effectTheme: string;
  message?: string;
  timestamp: number;
}

// LUCKY BAG (LUCKY RED PACKET) SYSTEM TYPES
export interface LuckyBagClaim {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  vipTier?: VipTier;
  amount: number;
  isBestLuck?: boolean;
  claimedAt: number;
}

export interface LuckyBagEvent {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderVipTier?: VipTier;
  roomId: string;
  roomTitle: string;
  totalCoins: number;
  remainingCoins: number;
  totalPackets: number;
  remainingPackets: number;
  message: string;
  distributionType: 'random' | 'equal';
  createdAt: number;
  expiresAt: number;
  claims: LuckyBagClaim[];
}

export interface LuckyBagGrabNotice {
  id: string;
  userName: string;
  userAvatar: string;
  vipTier?: VipTier;
  amount: number;
  senderName: string;
  roomTitle?: string;
  timestamp: number;
}

// ━━━━━━━━━━━━━━━━━━━━ CHATZO OFFICIAL AI STUDIO TYPES ━━━━━━━━━━━━━━━━━━━━
export type OfficialContentType =
  | 'gift'
  | 'frame'
  | 'entry'
  | 'vip_effect'
  | 'svip_effect'
  | 'event_animation'
  | 'tournament_frame';

export type OfficialContentStatus =
  | 'draft'
  | 'generating'
  | 'generated'
  | 'approved'
  | 'published'
  | 'unpublished'
  | 'failed';

export interface ChatzoOfficialContent {
  id: string;
  type: OfficialContentType;
  name: string;
  description: string;
  category: string;
  coinPrice: number;
  vipRequirement: string;
  referenceImageUrl: string;
  videoUrl: string;
  thumbnailUrl: string;
  prompt: string;
  duration: number; // in seconds (e.g. 5)
  status: OfficialContentStatus;
  isPublished: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  sortOrder: number;
  generationProgress?: number; // 0 to 100 for live animation progress
  aiProvider?: string; // e.g. "Higgsfield AI", "Kling AI", "Chatzo Neural Engine"
}

// ==========================================
// CHATZO PICKME FEATURE TYPES
// ==========================================
export type PickMeRoundStatus = 'idle' | 'active' | 'selection_locked' | 'announcing' | 'completed';

export type PickMeHeartTier = 'blue' | 'premium_blue' | 'purple' | 'luxury_pink';

export interface PickMeSelection {
  userId: string;
  userName: string;
  userAvatar: string;
  userGender?: 'male' | 'female' | 'other';
  targetUserId: string;
  targetUserName: string;
  note?: string;
  timestamp: number;
}

export interface PickMeMatch {
  id: string;
  user1: User;
  user2: User;
  giftValue: number;
  tier: PickMeHeartTier;
  timestamp: number;
}

export interface PickMeRound {
  id: string;
  roomId: string;
  hostId: string;
  status: PickMeRoundStatus;
  startTime: number;
  endTime?: number;
  selections: Record<string, PickMeSelection>; // key: userId
  matches: PickMeMatch[];
  activeMatchAnnouncement?: PickMeMatch | null;
  matchHistory?: PickMeMatch[];
  matchedUserIds?: string[];
}

export interface PickMeSettings {
  enabled: boolean;
  genderRuleEnabled: boolean;
  roundDurationSeconds: number;
  minUsersRequired: number;
  minRoomLevel: number;
  tierThresholds: {
    blue: number; // up to 10k
    premiumBlue: number; // 10k to 50k
    purple: number; // 50k to 100k
    luxuryPink: number; // 100k+
  };
  animationDurationSeconds: number;
  giftingEffectsEnabled: boolean;
}

// ==========================================
// HOST & OFFICIAL REFERRAL + 10% COMMISSION TYPES
// ==========================================
export type ReferralEligibleRole = 'host' | 'official';

export interface ReferralCommissionRecord {
  id: string;
  inviterId: string;
  inviterUniqueId: string;
  inviterName: string;
  inviterRole: ReferralEligibleRole;
  inviterRoleLabel?: string;
  buyerId: string;
  buyerUniqueId: string;
  buyerName: string;
  buyerAvatar?: string;
  rechargedCoins: number;
  amountInr?: number;
  commissionCoins: number;
  commissionRate: number;
  currency?: 'coins' | 'diamonds';
  orderId: string;
  paymentMethod?: string;
  joinedAt?: any;
  joinedAtMs?: number;
  status: 'credited' | 'settled';
  createdAtMs: number;
  createdAt?: any;
}

export interface TeamMemberRecord {
  id: string;
  hostId: string;
  inviterId: string;
  hostUniqueId: string;
  hostName?: string;
  hostRole?: ReferralEligibleRole;
  memberId: string;
  memberUniqueId: string;
  memberName: string;
  memberAvatar: string;
  joinedAt?: any;
  joinedAtMs: number;
  status: 'active' | 'inactive';
  totalRechargeCoins: number;
  totalCommissionCoins: number;
  rechargeCount: number;
  lastRechargeAtMs?: number;
  isOnline?: boolean;
}

export interface TeamJoinInvite {
  id: string;
  inviterUid: string;
  inviterUniqueId: string;
  inviterName: string;
  inviterAvatar?: string;
  inviterRole: ReferralEligibleRole;
  targetUid: string;
  targetUniqueId: string;
  targetName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAtMs: number;
  createdAt?: any;
  respondedAtMs?: number;
}

export interface PayoutHistoryRecord {
  id: string;
  hostId: string;
  hostUniqueId: string;
  hostName: string;
  hostRole: ReferralEligibleRole;
  amountCoins: number;
  amountInr?: number;
  payoutMethod: 'upi' | 'bank';
  upiId?: string;
  accountHolderName?: string;
  bankName?: string;
  accountNumberMasked?: string;
  ifscCode?: string;
  referenceNote?: string;
  settledByUid: string;
  settledByUniqueId: string;
  status: 'settled';
  createdAtMs: number;
  createdAt?: any;
}




