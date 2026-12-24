import React, { createContext, useContext, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import confetti from 'canvas-confetti';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  addDoc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  increment,
  query,
  orderBy,
  where,
  limit,
  getDoc,
  getDocs,
  writeBatch,
  runTransaction,
} from 'firebase/firestore';
import {
  ref as rtdbRef,
  set as rtdbSet,
  onDisconnect as rtdbOnDisconnect,
  serverTimestamp as rtdbServerTimestamp,
} from 'firebase/database';
import {
  auth,
  db,
  rtdb,
  FIRESTORE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  FIREBASE_API_KEY,
  FIREBASE_RTDB_URL,
} from '../lib/firebase';
import { DEFAULT_AVATAR_DATA_URI, makePosterSvgDataUri } from '../utils/freshPlaceholders';
import {
  DEFAULT_ROOM_BACKGROUND,
  DEFAULT_ROOM_BACKGROUND_URL,
  getRoomBackgroundById,
  isCustomPhotoWallpaper,
  isOfficialOnlyBackground,
} from '../data/roomBackgroundsData';
import { recordGiftActivityToLiveEvents } from '../services/liveEventCampaignService';
import {
  EntryStudioItem,
  QueuedEntryPlayback,
  claimEligibleEventEntryGrantsForUser,
  resolveActiveEntryForUser,
  subscribeToEntries,
} from '../services/entryStudioService';
import { publishGlobalGiftFeedEvent } from '../services/globalGiftFeedService';
import { recordRecentRoomVisit } from '../services/recentRoomsService';
import {
  applyAtomicDiamondAction,
  runExclusiveWalletAction,
} from '../utils/chatzoWalletSync';
import {
  User,
  Room,
  ActiveScreen,
  MainNavigationTab,
  GiftItem,
  GiftWallEntry,
  ActiveGiftAnimation,
  SongTrack,
  Conversation,
  WalletTransaction,
  RoomChatMessage,
  AnimatedEmojiItem,
  ActiveSeatEmoji,
  EmojiMode,
  RoomCategory,
  Seat,
  SeatCharismaContributor,
  RoomChestState,
  GlobalChestBroadcast,
  ChestOpenHistoryEntry,
  ChestTierWinnerRecord,
  AppNotification,
  LevelUpEvent,
  DailyMission,
  DailyStreakDay,
  MissionType,
  ReportReasonCategory,
  UserReportRecord,
  RocketTier,
  RocketLaunchEvent,
  RocketGlobalLeaderboardEntry,
  RocketGlobalNotification,
  RocketKingPlayer,
  RocketRecord,
  CpStoreItem,
  CpChatroomEvent,
  TournamentTeam,
  TournamentTeamRequest,
  TournamentPlayerRanking,
  TournamentJoinRequest,
  TournamentMember,
  VipLeaderboardEntry,
  LuckyBagEvent,
  LuckyBagClaim,
  LuckyBagGrabNotice,
  ManagedGift,
  GiftCategoryDef,
  BackpackInventoryItem,
  VipSubscriptionTier,
  PinnedRoomMessage,
  MutedRoomUser,
  PickMeRound,
  PickMeSelection,
  PickMeHeartTier,
  PickMeMatch,
  PickMeSettings,
  AppPortalMode,
  DirectMessage,
  TeamJoinInvite,
  GlobalRelationshipCelebrationEvent,
} from '../types';
import {
  GLOBAL_RELATIONSHIP_CELEBRATION_DOC_ID,
  creditPartnerGiftDailyIntimacy,
} from '../services/relationshipGiftingService';
import {
  subscribeToGifts,
  subscribeToGiftCategories,
  createGiftInFirestore,
  updateGiftInFirestore,
  deleteGiftInFirestore,
  duplicateGiftInFirestore,
  createGiftCategoryInFirestore,
  updateGiftCategoryInFirestore,
  deleteGiftCategoryInFirestore,
  clearAllGiftsInFirestore,
  ensureInitialGiftCatalogPurged,
  ensureFeaturedVideoGiftsSeeded,
  mergeBundledGiftsWithFirestore,
  DEFAULT_GIFT_CATEGORIES,
  normalizeGiftData,
} from '../services/giftService';
import {
  initialRooms,
  createDefaultRoomTasks,
  mockTracks,
  mockTransactions,
  diamondPackages,
  mockGifts,
  REMOVED_NORMAL_GIFT_IDS,
} from '../data/mockData';
import { soundEngine } from '../utils/soundEffects';
import { isLuxuryGift, isComboRainGift, isCouplePair } from '../utils/giftTypes';
import { CP_GIFTS } from '../data/cpStoreData';
import {
  ROOM_CLOSE_MESSAGE_TTL_MS,
  TimestampedRoomMessage,
  cancelPostCloseRoomCleanup,
  filterAndCapRoomMessages,
  needsRoomMessagePruning,
  pruneRoomMessagesToLimit,
  publishRoomEntryMessage,
  purgeAllRoomMessagesAfterClose,
  schedulePostCloseRoomCleanup,
  upsertLatestRoomEntryMessage,
} from '../utils/roomMessageLifecycle';
import { mergeGiftWallEntry, isGiftWallEligible, isGlobalTopBroadcastGift } from '../utils/giftWallConfig';
import {
  CHEST_BOX_TIERS,
  ChestBoxTierNumber,
  CHEST_BROADCAST_TTL_MS,
  createInitialChestState,
  normalizeChestState,
  rollChestVisitorDiamonds,
  getBoxProgress,
  getISTDateKey,
} from '../utils/chestBoxConfig';
import { VipEntranceEvent } from '../components/room/VipEntranceOverlay';
import { getBagItemById } from '../data/bagItems';
import { decrementBagInventoryItem, upsertBagInventoryItem } from '../utils/bagFlowHelper';
import { getVipTierFromLevel } from '../components/common/VipBadge';
import { calculateVipLevelFromSpend, getVipLevelConfig } from '../data/vipLevelData';
import { VipLevelUpData } from '../components/common/VipLevelUpCelebrationModal';
import {
  loginWithGoogle,
  logoutUser,
  syncUserProfileInFirestore,
  getSessionCachedUser,
  clearSessionUserCache,
  saveRecentLoginAccount,
  generateUniqueNumericId,
  updateUserProfileInFirestore,
  subscribeToUserProfile,
  listenToAuthState,
  subscribeToLiveRooms,
  runOneTimeFakeIdsAndRoomsCleanup,
  ensureChatzoOfficialRoomInFirestore,
  repairDuplicateNimiIdTo78350005,
  isFakeUserId,
  isFakeUserRecord,
} from '../services/userService';
import {
  OfficialBroadcast,
  getLocalLastReadOfficialBroadcastMs,
  persistLastReadOfficialBroadcastMs,
  subscribeToOfficialBroadcasts,
} from '../services/officialBroadcastService';
import {
  captureReferralCodeFromUrl,
  getPendingReferralCode,
  hasDismissedFirstLoginRefPrompt,
  isReferralEligibleUser,
  subscribeToPendingTeamInvites,
} from '../services/referralCommissionService';
import {
  isRtdbAvailable,
  isRtdbConnectedNow,
  subscribeToRtdbConnectionState,
  registerRtdbRoomMemberPresence,
  updateRtdbRoomMemberHeartbeat,
  registerRtdbSeatOccupancy,
  clearRtdbSeatOccupancy,
  clearRtdbRoomMemberPresence,
  fetchRtdbRoomPresenceSnapshot,
  syncRtdbSeatsSnapshot,
  claimOrSwitchRtdbSeat,
  leaveRtdbSeat,
  pushRtdbRoomMessage,
} from '../services/rtdbRoomService';
import {
  ROOM_PRESENCE_HEARTBEAT_MS,
  ROOM_PRESENCE_STALE_THRESHOLD_MS,
  extractRoomMemberLastSeenMs,
  isRoomMemberPresenceActive,
} from '../utils/presenceHelper';
import { voiceAudioMixer, PeerVoiceState } from '../utils/voiceAudioMixer';
import { clearVoiceLevels } from '../utils/voiceLevelStore';
import { useZegoVoice, MicPermissionStatus } from '../hooks/useZegoVoice';
import {
  calculateVipProgress,
  getUserVipRechargeExp,
  hasKickShield,
  resolveEffectiveVipFrame,
  getSeatCapacityForRoomLevel,
  getTodayDateKey,
  getEffectiveDailyCoinStats,
} from '../utils/vipHelper';
import {
  resolveValidUserAvatarFrame,
  resolveValidUserEntryEffect,
  evaluateUserInventoryExpiry,
} from '../utils/inventoryHelper';
import { resolveOfficialEntryEffect } from '../config/officialRoleFrames';
import { getVaultEntryById } from '../config/adminFrameVault';
import {
  CHATZO_OFFICIAL_ROOM_ID,
  CHATZO_OFFICIAL_MAIN_ADMIN_ID,
  CHATZO_OFFICIAL_SEAT_COUNT,
  CHATZO_OFFICIAL_ROOM_LEVEL,
  buildDefaultChatzoOfficialRoom,
  isChatzoOfficialChatroom,
  isMainOfficialRoomAdmin,
  extractRoomAdminEntryIds,
  isRoomAdminMemberMatch,
} from '../config/officialChatroom';
import {
  MAX_ROOM_LEVEL,
  calculateRoomLevelProgress,
  clampRoomLevel,
  getRoomLevelConfig,
  getRoomNextLevelExp,
  getSafeRoomPoints,
} from '../config/roomLevels';
import {
  mutateRoomProgressAndDailyStats,
  normalizeRoomDailyStats,
  recordRoomChestOpened,
  recordRoomUniqueJoin,
} from '../services/roomLevelService';
import {
  calculateGiftDiamondSplit,
  executeAtomicGiftDistribution,
  generateGiftTransactionId,
} from '../services/giftDistributionService';
import {
  AllIndiaTournamentSeasonConfig,
  DEFAULT_ALL_INDIA_TOURNAMENT_SEASON,
  awardTournamentPointsForChatroomGift,
  calculateTournamentPointsFromDiamonds,
  creditTournamentTeamPointsAtomic,
  ensureLiveAllIndiaTournamentConfig,
  setAllIndiaTournamentLiveState,
  subscribeAllIndiaTournamentConfig,
} from '../services/tournamentGiftPointsService';
import {
  ActiveZegoRemotePeer,
  ExplicitSeatVacateRecord,
  LastKnownSeatRecord,
  cacheProfileEntry,
  getHighestOccupiedSeatIndex,
  isSeatMatchingUser,
  mergeSeatsSafely,
  resolveConsistentSeatCapacity,
  resolveSeatIdentity,
  sanitizeIdToken,
} from '../utils/seatSyncHelper';
import {
  ensureSingleUserVipResetV1,
  runGlobalEconomyResetV1,
} from '../services/economyResetService';

// Cap huge inline base64 data URIs inside repeated room/message documents so Firestore stays fast and well under 1MB
const MAX_COMPACT_AVATAR_LEN = 18000;
const sanitizeCompactAvatar = (avatar?: string, maxLen: number = MAX_COMPACT_AVATAR_LEN): string => {
  if (!avatar || typeof avatar !== 'string') return '';
  if (avatar.startsWith('data:image/') && avatar.length > maxLen) {
    return '';
  }
  return avatar;
};

export const serializeUserForSeat = (u: User | null | undefined) => {
  if (!u) return null;
  const realVipExp = getUserVipRechargeExp(u);
  const vipProg = calculateVipProgress(realVipExp);
  const resolvedVipLevel = vipProg.currentLevel;
  const validFrame =
    resolveValidUserAvatarFrame(u) ||
    resolveEffectiveVipFrame(u.avatarFrame, resolvedVipLevel) ||
    '';
  const validEntry = resolveValidUserEntryEffect(u) || '';
  const dailyStats = getEffectiveDailyCoinStats(u);
  const isSuper =
    u.role === 'superadmin' ||
    (typeof u.email === 'string' && u.email.toLowerCase().trim() === 'alimansuri7835@gmail.com') ||
    String(u.uniqueId || '').trim() === '78350001';
  return sanitizeFirestoreObject({
    id: u.id || 'anonymous',
    uniqueId: u.uniqueId || (isSuper ? '78350001' : ''),
    email: u.email || '',
    name: u.name || 'Chatzo User',
    username: u.username || u.name || 'chatzo_user',
    avatar: u.avatar && u.avatar.startsWith('data:image/') && u.avatar.length > 48000 ? '' : u.avatar || '',
    vipTier: resolvedVipLevel >= 10 ? 'SVIP' : resolvedVipLevel >= 1 ? 'VIP' : 'none',
    vipLevel: resolvedVipLevel,
    vipTitle: vipProg.currentTitle,
    totalRechargeDiamonds: realVipExp,
    vipRechargeExp: realVipExp,
    totalRechargeInr: Number(u.totalRechargeInr || 0),
    totalCoinsSpent: Number(u.totalCoinsSpent || 0),
    totalExp: realVipExp,
    economyResetV1: Boolean(u.economyResetV1),
    dailyCoinDate: dailyStats.dailyCoinDate,
    dailyCoinsReceived: dailyStats.dailyCoinsReceived,
    dailyCoinsSent: dailyStats.dailyCoinsSent,
    level: resolvedVipLevel,
    chatzoLevel: resolvedVipLevel,
    avatarFrame: validFrame,
    activeAvatarFrame: validFrame,
    activeEntryEffect: validEntry,
    entranceEffect: validEntry,
    hasClaimedFirstRecharge: Boolean(u.hasClaimedFirstRecharge),
    backpackItems: Array.isArray(u.backpackItems) ? sanitizeFirestoreObject(u.backpackItems) : [],
    equippedBadge: u.equippedBadge || '',
    wornMedals: Array.isArray(u.wornMedals) ? sanitizeFirestoreObject(u.wornMedals) : [],
    isAdmin: Boolean(u.isAdmin || isSuper),
    isOfficialAdmin: Boolean(u.isOfficialAdmin || isSuper),
    role: isSuper ? 'superadmin' : u.role || 'user',
    diamonds: Number(u.diamonds || 0),
    charisma: Number(u.charisma || 0),
    cpPartnerId: u.cpPartnerId || '',
    cpPartnerName: u.cpPartnerName || '',
    cpPartnerAvatar: sanitizeCompactAvatar(u.cpPartnerAvatar),
    gender: u.gender || 'other',
  });
};

export const buildFirestoreSeatSlot = (
  index: number,
  seatUser: User | Record<string, any> | null | undefined,
  opts?: {
    isMuted?: boolean;
    isLocked?: boolean;
    isSpeaking?: boolean;
    occupiedAt?: number | null;
    charisma?: number;
    charismaContributors?: any[];
  }
) => {
  const cleanUser = seatUser ? serializeUserForSeat(seatUser as User) : null;
  if (!cleanUser) {
    return sanitizeFirestoreObject({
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
      isLocked: Boolean(opts?.isLocked),
      charisma: 0,
      charismaContributors: [],
    });
  }
  const cleanBadge =
    cleanUser.equippedBadge ||
    (Array.isArray(cleanUser.wornMedals) && cleanUser.wornMedals[0]) ||
    '';
  return sanitizeFirestoreObject({
    index,
    user: cleanUser,
    uid: cleanUser.id || null,
    userId: cleanUser.uniqueId || '',
    name: cleanUser.name || 'Chatzo User',
    avatar: cleanUser.avatar || '',
    avatarFrame: cleanUser.avatarFrame || cleanUser.activeAvatarFrame || '',
    badge: cleanBadge,
    isMuted: Boolean(opts?.isMuted),
    isSpeaking: Boolean(opts?.isSpeaking && !opts?.isMuted),
    occupiedAt:
      typeof opts?.occupiedAt === 'number' && opts.occupiedAt > 0
        ? opts.occupiedAt
        : Date.now(),
    isLocked: Boolean(opts?.isLocked),
    charisma: Number(opts?.charisma || 0),
    charismaContributors: sanitizeCharismaContributors(opts?.charismaContributors),
  });
};

export const syncRoomSeatDocs = (
  roomId: string,
  slots: Array<ReturnType<typeof buildFirestoreSeatSlot>>
) => {
  if (!roomId || !Array.isArray(slots) || slots.length === 0) return;
  try {
    const batch = writeBatch(db);
    slots.forEach((slot) => {
      if (typeof slot?.index !== 'number' || slot.index < 0) return;
      const seatDocRef = doc(db, 'rooms', roomId, 'seats', String(slot.index));
      batch.set(
        seatDocRef,
        sanitizeFirestoreObject({
          ...slot,
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      );
    });
    batch.commit().catch(() => {});
  } catch {
    // Non-blocking mirror sync
  }
};

export const sanitizeCharismaContributors = (raw: any): SeatCharismaContributor[] => {
  if (!Array.isArray(raw)) return [];
  const map = new Map<string, SeatCharismaContributor>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const uid = String(item.userId || item.id || '').trim();
    const amount = Number(item.amount || 0);
    if (!uid || amount <= 0) continue;
    const existing = map.get(uid);
    if (existing) {
      existing.amount += amount;
      existing.giftCount = (existing.giftCount || 1) + (Number(item.giftCount) || 1);
      if ((Number(item.updatedAt) || 0) >= existing.updatedAt) {
        existing.name = item.name || existing.name;
        existing.avatar = item.avatar || existing.avatar;
        existing.uniqueId = item.uniqueId || existing.uniqueId;
        existing.vipTier = item.vipTier || existing.vipTier;
        existing.vipLevel = Number(item.vipLevel ?? existing.vipLevel ?? 0);
        existing.lastGiftName = item.lastGiftName || existing.lastGiftName;
        existing.lastGiftIcon = item.lastGiftIcon || existing.lastGiftIcon;
        existing.updatedAt = Number(item.updatedAt) || existing.updatedAt;
      }
    } else {
      map.set(uid, {
        userId: uid,
        uniqueId: item.uniqueId ? String(item.uniqueId) : '',
        name: item.name ? String(item.name) : 'Chatzo User',
        avatar: item.avatar ? String(item.avatar) : '',
        vipTier: item.vipTier || 'none',
        vipLevel: Number(item.vipLevel || 0),
        amount,
        giftCount: Math.max(1, Number(item.giftCount || 1)),
        lastGiftName: item.lastGiftName ? String(item.lastGiftName) : 'Gift',
        lastGiftIcon: item.lastGiftIcon ? String(item.lastGiftIcon) : '🎁',
        updatedAt: Number(item.updatedAt || Date.now()),
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
};

export function sanitizeFirestoreObject<T>(obj: T): T {
  if (obj === undefined) return null as any;
  if (obj === null) return null as any;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeFirestoreObject(item)) as any;
  }
  if (
    (obj as any)?._methodName ||
    (obj as any)?.toMillis ||
    obj instanceof Date
  ) {
    return obj;
  }
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj as Record<string, any>)) {
    if (value !== undefined) {
      result[key] = sanitizeFirestoreObject(value);
    }
  }
  return result as T;
}

interface AppContextType {
  user: User;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  authError: string | null;
  logout: () => Promise<void>;
  updateUser: (fields: Partial<User>) => Promise<void>;
  updateVipSubscription: (tier: VipSubscriptionTier) => void;
  loginWithGoogleProvider: (hintEmail?: string) => Promise<{ success: boolean; error?: string }>;

  portalMode: AppPortalMode;
  setPortalMode: (mode: AppPortalMode) => void;
  togglePortalMode: () => void;
  isModeGuideOpen: boolean;
  setIsModeGuideOpen: (open: boolean) => void;

  currentScreen: ActiveScreen;
  mainTab: MainNavigationTab;
  setCurrentScreen: (screen: ActiveScreen) => void;
  setMainTab: (tab: MainNavigationTab) => void;
  navigateBack: () => void;
  isBottomNavVisible: boolean;

  rooms: Room[];
  activeRoom: Room | null;
  setActiveRoom: React.Dispatch<React.SetStateAction<Room | null>>;
  isRoomMinimized: boolean;
  setIsRoomMinimized: React.Dispatch<React.SetStateAction<boolean>>;
  minimizeRoom: () => void;
  expandRoom: () => void;
  enterRoom: (room: Room, bypassLock?: boolean) => Promise<void>;
  leaveRoom: () => void;
  mySeatIndex: number | null;
  takeSeat: (seatIndex: number) => Promise<void>;
  switchSeat: (targetSeatIndex: number, swapWithOccupant?: boolean) => Promise<void>;
  leaveSeat: () => Promise<void>;
  isMicOn: boolean;
  isLocalStreamPublishing: boolean;
  isSpeakerOn: boolean;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  activeRemotePeers: ActiveZegoRemotePeer[];
  peerLatencies: Record<string, number>;
  remoteVoiceStates: Record<string, PeerVoiceState>;
  localSoundLevel: PeerVoiceState;
  isVoicePlaybackBlocked: boolean;
  markSeatExplicitlyVacated: (userId?: string, uniqueId?: string, seatIndex?: number | null) => void;
  unlockAllRoomAudio: () => Promise<void>;
  micPermissionStatus: MicPermissionStatus;
  micPermissionError: string | null;
  clearMicPermissionError: () => void;
  toggleMic: () => Promise<void>;
  toggleSpeaker: () => void;
  roomMessages: RoomChatMessage[];
  sendRoomMessage: (text: string, type?: 'chat' | 'action' | 'system' | 'emoji', emojiDetails?: any) => Promise<void>;
  sendOfficialAdminMessage: (adminUser: User, text: string) => void;
  sendRoomAnimatedEmoji: (emoji: AnimatedEmojiItem, optionalText?: string) => void;
  emojiMode: EmojiMode;
  setEmojiMode: (mode: EmojiMode) => void;
  activeSeatEmojis: ActiveSeatEmoji[];
  triggerSeatEmoji: (emoji: AnimatedEmojiItem, seatIndex?: number, ...args: any[]) => void;
  dismissSeatEmoji: (id: string) => void;
  activeFloatingEmoji: any;
  dismissFloatingEmoji: () => void;
  sendGift: (toUserId: string, gift: GiftItem, combo?: number, ...args: any[]) => void;
  previewGift: (gift: GiftItem, ...args: any[]) => void;
  dismissGiftAnimation: () => void;
  activeGiftAnimation: ActiveGiftAnimation | null;
  liveGifts: ManagedGift[];
  giftCategories: GiftCategoryDef[];
  activeGlobalGiftBroadcast: any;
  triggerGlobalGiftBroadcast: (announcement: any) => void;
  dismissGlobalGiftBroadcast: () => void;
  activeGlobalChestBroadcast: GlobalChestBroadcast | null;
  chestOpenHistory24h: ChestOpenHistoryEntry[];
  dismissGlobalChestBroadcast: () => void;
  activeGlobalRelationshipCelebration: GlobalRelationshipCelebrationEvent | null;
  triggerGlobalRelationshipCelebration: (event: GlobalRelationshipCelebrationEvent) => void;
  dismissGlobalRelationshipCelebration: () => void;
  claimRoomChestDiamonds: (roomId: string, tier: ChestBoxTierNumber) => Promise<number>;
  enterRoomFromChestBroadcast: (broadcast: GlobalChestBroadcast) => Promise<void>;
  resetRoomChestCycle: (roomId: string) => Promise<void>;
  activeVipEntrance: VipEntranceEvent | null;
  activeVipAnnouncement: VipEntranceEvent | null;
  activeQueuedEntry: QueuedEntryPlayback | null;
  triggerVipEntrance: (user: User, room: Room) => void;
  dismissVipEntrance: () => void;
  dismissVipAnnouncement: () => void;
  advanceEntryQueue: (queueId?: string) => void;
  createGift: (giftData: Partial<ManagedGift>) => Promise<any>;
  addMultipleGifts: (giftsData: Partial<ManagedGift>[]) => Promise<any>;
  restorePresetGifts: () => Promise<number>;
  updateGiftNameSetting: (giftId: string, showNames: boolean) => Promise<boolean>;
  updateAllGiftNameSettings: (showNames: boolean) => Promise<boolean>;
  updateGift: (giftId: string, updates: Partial<ManagedGift>) => Promise<any>;
  deleteGift: (giftId: string, permanent?: boolean) => Promise<any>;
  clearAllGiftsFromSendGifting: () => Promise<void>;
  duplicateGift: (sourceGift: ManagedGift) => Promise<any>;
  toggleGiftActive: (giftId: string, currentActive: boolean) => Promise<any>;
  createGiftCategory: (name: string, icon?: string) => Promise<any>;
  updateGiftCategory: (id: string, updates: Partial<GiftCategoryDef>) => Promise<any>;
  deleteGiftCategory: (id: string) => Promise<any>;
  triggerFullScreenGiftOverlay: (animation: ActiveGiftAnimation) => void;
  setRoomSeatCapacity: (capacity: 8 | 10 | 16 | 20) => void;
  setRoomBackgroundTemplate: (template: Room['backgroundTemplate']) => void;
  updateChatroomName: (roomId: string, newName: string) => Promise<boolean>;
  toggleSeatLock: (seatIndex: number) => void;
  toggleSeatMute: (seatIndex: number) => void;
  kickFromSeat: (seatIndex: number) => void;
  clearRoomChat: () => void;
  setRoomTheme: (themeId: string, wallpaperUrl?: string) => void;
  pinRoomMessage: (text: string, authorName?: string, authorAvatar?: string) => void;
  unpinRoomMessage: () => void;
  muteRoomUser: (userId: string, userName: string, options?: any) => void;
  unmuteRoomUser: (userId: string) => void;
  banUserFromRoom: (targetUser: User, durationMinutes?: number) => Promise<void>;
  isCharismaCounterOn: boolean;
  setRoomCharismaCounterMode: (enabled: boolean) => Promise<void>;
  resetRoomCharismaCounter: (seatIndex?: number) => Promise<void>;

  followedRoomIds: string[];
  followRoom: (roomId: string) => void;
  unfollowRoom: (roomId: string) => void;
  isRoomFollowed: (roomId: string) => boolean;
  roomFollowers: Record<string, User[]>;
  roomAdmins: Record<string, string[]>;
  assignRoomAdmin: (roomId: string, targetUserId: string) => void;
  removeRoomAdmin: (roomId: string, targetUserId: string) => void;
  isUserRoomAdmin: (roomId: string, userId: string) => boolean;
  takeFirstAvailableSeat: () => void;
  addRoomExp: (roomId: string, expAmount: number) => void;
  claimRoomTask: (roomId: string, taskId: string) => void;
  updateRoomTaskProgress: (category: any, amount?: number) => void;
  isRoomDetailOpen: boolean;
  setIsRoomDetailOpen: (open: boolean) => void;
  isAvatarCustomizationOpen: boolean;
  setIsAvatarCustomizationOpen: (open: boolean) => void;

  activeRocketEvent: RocketLaunchEvent | null;
  launchRocket: (tier: RocketTier, ...args: any[]) => boolean;
  claimRocketDiamonds: (eventId?: string) => void;
  dismissRocketEvent: () => void;
  isRocketModalOpen: boolean;
  setIsRocketModalOpen: (open: boolean) => void;
  globalRocketLeaderboard: RocketGlobalLeaderboardEntry[];
  globalRocketNotifications: RocketGlobalNotification[];
  dismissGlobalRocketNotification: (id: string) => void;
  isRocketStoryboardOpen: boolean;
  setIsRocketStoryboardOpen: (open: boolean) => void;
  rocketGiftingCoins: number;
  addRocketGiftingCoins: (coins: number) => void;
  topRocketSender: any;
  activeRocketTier: RocketTier;
  nextRocketTierTarget: number;

  isRocketFutureOpen: boolean;
  setIsRocketFutureOpen: (open: boolean) => void;
  rocketFuelPercent: number;
  setRocketFuelPercent: React.Dispatch<React.SetStateAction<number>>;
  addRocketFuel: (percent: number) => void;
  rocketPoints: number;
  rocketLevel: number;
  rocketRank: number;
  roomRocketPoints: number;
  rocketLeaderboard: RocketKingPlayer[];
  rocketRecords: RocketRecord[];
  rocketBroadcast: any;
  dismissRocketBroadcast: () => void;
  sendRocketContribution: (points: number, cost: number, tierName: string) => boolean;

  cpLevel: number;
  cpPoints: number;
  cpDays: number;
  cpPartnerName: string;
  cpPartnerAvatar: string;
  equippedCpFrame: string;
  equippedCpEffect: string;
  ownedCpItemIds: string[];
  activeCpAnimation: CpChatroomEvent | null;
  dismissCpAnimation: () => void;
  triggerCpEffect: (customMessage?: string) => void;
  sendCpGift: (giftId: string, coinCost: number, intimacyBoost: number, cpPointsAdded: number) => boolean;
  buyCpStoreItem: (item: CpStoreItem) => boolean;
  equipCpItem: (item: CpStoreItem) => void;
  isCpProfileOpen: boolean;
  setIsCpProfileOpen: (open: boolean) => void;
  isCpStoreOpen: boolean;
  setIsCpStoreOpen: (open: boolean) => void;
  isCpGiftModalOpen: boolean;
  setIsCpGiftModalOpen: (open: boolean) => void;

  isPickMeMode: boolean;
  togglePickMeMode: () => void;
  setPickMeMode: (mode: boolean) => void;
  activePickMeRound: PickMeRound | null;
  pickMeSettings: PickMeSettings;
  updatePickMeSettings: (settings: Partial<PickMeSettings>) => void;
  startPickMeRound: () => void;
  sendPickMeSelection: (targetUser: User, note?: string) => void;
  acceptPickMe: (senderUser: User) => void;
  rejectPickMe: (senderUser: User) => void;
  cancelPickMeSelection: (targetUserId: string) => void;
  announcePickMe: (simulatedTier?: PickMeHeartTier) => void;
  endPickMeRound: () => void;
  newPickMeRound: () => void;
  pendingPickReceived: any;
  dismissPendingPickReceived: () => void;
  activeMatchAnnouncement: PickMeMatch | null;
  dismissMatchAnnouncement: () => void;

  tracks: SongTrack[];
  currentTrack: SongTrack;
  currentTrackIndex: number;
  isMusicPlaying: boolean;
  musicProgress: number;
  musicCurrentTime: number;
  musicDuration: number;
  musicVolume: number;
  musicError: string | null;
  isMusicPlayerOpen: boolean;
  setIsMusicPlayerOpen: (open: boolean) => void;
  isMusicMinimized: boolean;
  setIsMusicMinimized: (minimized: boolean) => void;
  playTrack: (track?: SongTrack) => void;
  pauseTrack: () => void;
  toggleMusic: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekMusic: (percentageOrSeconds: number, isSeconds?: boolean) => void;
  seekDelta: (deltaSeconds: number) => void;
  setMusicVolume: (volume: number) => void;
  addTrack: (track: any, autoPlay?: boolean) => void;
  addAllTracks: (tracksToAdd: any[], autoPlay?: boolean) => void;
  removeTrack: (trackId: string) => void;
  clearAllTracks: () => void;

  viewingUser: User | null;
  openUserProfile: (user: User) => void;
  followingIds: string[];
  friendIds: string[];
  blockedUserIds: string[];
  roomBlockedUserIds: string[];
  followUser: (userId: string, targetUserObj?: Partial<User>) => Promise<void>;
  unfollowUser: (userId: string) => Promise<void>;
  addFriend: (userId: string) => void;
  blockUser: (userId: string, isRoomOnly?: boolean) => void;
  unblockUser: (userId: string) => void;
  reportUser: (userId: string, reason: string, category?: ReportReasonCategory, details?: string, alsoBlock?: boolean) => void;
  userReports: UserReportRecord[];

  walletTransactions: WalletTransaction[];
  addCoins: (amount: number, method: string, inrAmount?: number) => void;
  buyDiamonds: (pkg: typeof diamondPackages[0], method?: string) => void;
  withdrawEarnings: (amount: number, method: string) => boolean;

  vipLevelUpData: VipLevelUpData | null;
  dismissVipLevelUp: () => void;
  isVipPrivilegeCenterOpen: boolean;
  setIsVipPrivilegeCenterOpen: (open: boolean) => void;
  openVipPrivilegeCenter: () => void;
  rechargeCustomVipAmount: (inrAmount: number) => void;
  setUserVipLevelDirect: (level: number) => void;

  conversations: Conversation[];
  setConversations: React.Dispatch<React.SetStateAction<Conversation[]>>;
  activeConversation: Conversation | null;
  openConversation: (conversation: Conversation) => void;
  closeConversation: () => void;
  sendDirectMessage: (convId: string, text: string, imageUrl?: string) => Promise<void>;
  sendPrivateMessage: (text: string, imageUrl?: string) => Promise<void>;
  startDirectChatWithUser: (targetUser: User) => void;
  enterUserChatroom: (targetUser: User, preferredRoomId?: string) => Promise<void>;
  markNotificationAsRead: (notifId?: string) => Promise<void>;
  simulateIncomingChatroomMessage: (targetConvId?: string) => void;
  notifications: AppNotification[];
  officialBroadcasts: OfficialBroadcast[];
  unreadOfficialBroadcastCount: number;
  activeOfficialBanner: OfficialBroadcast | null;
  dismissOfficialBanner: () => void;
  markOfficialBroadcastsAsRead: () => void;
  totalUnreadCount: number;

  followersOfUserIds: string[];
  unseenFollowerIds: string[];
  unseenFollowersCount: number;
  markFollowersAsSeen: () => Promise<void>;
  isUserFollowingMe: (userId: string) => boolean;
  isFollowingUser: (userId: string) => boolean;
  isMutualFollow: (userId: string) => boolean;
  toggleFollowBack: (userId: string) => void;

  isCreateRoomOpen: boolean;
  setIsCreateRoomOpen: (open: boolean) => void;
  pendingLockedRoom: Room | null;
  setPendingLockedRoom: (room: Room | null) => void;
  createPartyRoom: (
    title: string,
    category: RoomCategory,
    template: Room['backgroundTemplate'],
    tag: string,
    seatCapacity?: 8 | 10 | 16 | 20,
    notice?: string
  ) => Promise<void>;

  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  isInstallApkOpen: boolean;
  setIsInstallApkOpen: (open: boolean) => void;
  isProfileOnboardingOpen: boolean;
  setIsProfileOnboardingOpen: (open: boolean) => void;
  isVoiceTestOpen: boolean;
  setIsVoiceTestOpen: (open: boolean) => void;

  pendingTeamInvites: TeamJoinInvite[];
  isJoinTeamModalOpen: boolean;
  joinTeamModalInitialRef: string | null;
  isFirstLoginRefPrompt: boolean;
  openJoinTeamModal: (options?: { initialRef?: string | null; isFirstLoginPrompt?: boolean }) => void;
  closeJoinTeamModal: () => void;

  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
  toast: { message: string; type: 'success' | 'info' | 'error' } | null;

  levelUpEvent: LevelUpEvent | null;
  dismissLevelUpEvent: () => void;
  levelUpToast: any;
  dismissLevelUpToast: () => void;
  addExp: (amount: number, reason: 'gifting' | 'activity' | 'task') => void;

  dailyMissions: DailyMission[];
  dailyStreak: DailyStreakDay[];
  isDailyMissionsOpen: boolean;
  setIsDailyMissionsOpen: (open: boolean) => void;
  claimMissionReward: (missionId: MissionType) => void;
  claimDailyStreakReward: (day: number) => void;
  claimRetentionChest: () => void;
  isRetentionChestClaimed: boolean;
  unclaimedMissionsCount: number;
  completedMissionsCount: number;
  updateMissionProgress: (id: MissionType, amount?: number) => void;

  isSeatCharismaVisible: boolean;
  toggleSeatCharismaVisible: () => void;
  resetRoomSeatCharisma: () => void;

  spendCoins: (amount: number, reason: string) => boolean;
  awardGameWin: (amount: number, gameTitle: string) => void;

  tournamentSeason: AllIndiaTournamentSeasonConfig;
  updateTournamentLiveConfig: (
    updates: Partial<AllIndiaTournamentSeasonConfig> & { restartCountdown?: boolean }
  ) => Promise<void>;
  tournamentTeams: TournamentTeam[];
  tournamentTeamRequests: TournamentTeamRequest[];
  tournamentPlayerRankings: TournamentPlayerRanking[];
  tournamentJoinRequests: TournamentJoinRequest[];
  createTournamentTeam: (teamData: any) => any;
  submitTournamentTeamRequest: (data: {
    teamName: string;
    teamAvatar: string;
    state: string;
  }) => { success: boolean; error?: string; requestId?: string };
  approveTournamentTeamRequest: (requestId: string) => Promise<{ success: boolean; error?: string; teamId?: string }>;
  rejectTournamentTeamRequest: (requestId: string, rejectionReason?: string) => Promise<{ success: boolean; error?: string }>;
  sendTournamentJoinRequest: (teamId: string) => any;
  cancelTournamentJoinRequest: (teamId: string) => void;
  acceptJoinRequest: (requestId: string) => void;
  rejectJoinRequest: (requestId: string) => void;
  promoteToAdmin: (teamId: string, memberUserId: string) => void;
  demoteAdmin: (teamId: string, memberUserId: string) => void;
  removeTeamMember: (teamId: string, memberUserId: string) => void;
  transferTeamOwnership: (teamId: string, newOwnerUserId: string, leaveAfterTransfer?: boolean) => void;
  leaveTeam: (teamId: string) => void;
  updateTeamSettings: (teamId: string, updates: Partial<TournamentTeam>) => void;
  sendTournamentContribution: (points: number, giftTitle?: string) => void;
  setUserTestLevel: (level: number) => void;

  vipLeaderboard: VipLeaderboardEntry[];
  saluteVipUser: (vipUserId: string) => void;
  boostUserVipStats: (inrRecharge: number, diamondsGifted: number) => void;

  activeLuckyBagEvent: LuckyBagEvent | null;
  latestLuckyBagGrab: LuckyBagGrabNotice | null;
  setLatestLuckyBagGrab: (notice: LuckyBagGrabNotice | null) => void;
  isLuckyBagModalOpen: boolean;
  setIsLuckyBagModalOpen: (open: boolean) => void;
  luckyBagModalMode: 'send' | 'claim';
  setLuckyBagModalMode: (mode: 'send' | 'claim') => void;
  openSendLuckyBagModal: () => void;
  openClaimLuckyBagModal: (event?: LuckyBagEvent) => void;
  sendLuckyBag: (coins: number, packets: number, message?: string, type?: 'random' | 'equal') => boolean;
  grabLuckyBagCoins: (bagId?: string) => number;
  dismissLuckyBagEvent: () => void;
}

const UNAUTHENTICATED_USER: User = {
  id: '',
  username: 'guest',
  name: 'Guest',
  email: undefined,
  emailLower: undefined,
  avatar: '',
  vipTier: 'none',
  isAdmin: false,
  role: 'user',
  isOfficialVerified: false,
  isOfficialAdmin: false,
  level: 0,
  chatzoLevel: 0,
  vipLevel: 0,
  totalCoinsSpent: 0,
  totalExp: 0,
  coins: 0,
  diamonds: 0,
  earningsBalance: 0,
  followersCount: 0,
  followingCount: 0,
  friendsCount: 0,
  charisma: 0,
  contribution: 0,
  bio: '',
  gender: 'other',
  state: 'India',
  badges: [],
  medalWall: [],
  uniqueId: '',
  isProfileCompleted: false,
  followedRoomIds: [],
  blockedUserIds: [],
  backpackItems: [],
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User>(UNAUTHENTICATED_USER);
  const userRef = useRef<User>(user);
  userRef.current = user;
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isInstallApkOpen, setIsInstallApkOpen] = useState<boolean>(false);
  const [isProfileOnboardingOpen, setIsProfileOnboardingOpen] = useState<boolean>(false);
  const [isVoiceTestOpen, setIsVoiceTestOpen] = useState<boolean>(false);
  const [pendingTeamInvites, setPendingTeamInvites] = useState<TeamJoinInvite[]>([]);
  const [isJoinTeamModalOpen, setIsJoinTeamModalOpen] = useState<boolean>(false);
  const [joinTeamModalInitialRef, setJoinTeamModalInitialRef] = useState<string | null>(null);
  const [isFirstLoginRefPrompt, setIsFirstLoginRefPrompt] = useState<boolean>(false);
  const autoPromptedRefUidRef = useRef<string | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const loadedAuthUidRef = useRef<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'info') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2800);
  };

  const [roomFollowers, setRoomFollowers] = useState<Record<string, User[]>>({});
  const [roomAdmins, setRoomAdmins] = useState<Record<string, string[]>>({});
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [followersOfUserIds, setFollowersOfUserIds] = useState<string[]>([]);
  const [unseenFollowerDocIds, setUnseenFollowerDocIds] = useState<string[]>([]);
  const locallySeenFollowerTimestampsRef = useRef<Map<string, number>>(new Map());
  const [friendIds, setFriendIds] = useState<string[]>([]);
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>([]);
  const [roomBlockedUserIds, setRoomBlockedUserIds] = useState<string[]>([]);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [officialBroadcasts, setOfficialBroadcasts] = useState<OfficialBroadcast[]>([]);
  const [lastReadOfficialMs, setLastReadOfficialMs] = useState<number>(0);
  const [activeOfficialBanner, setActiveOfficialBanner] = useState<OfficialBroadcast | null>(null);
  const sessionStartedAtRef = useRef<number>(Date.now());
  const seenOfficialBannerIdsRef = useRef<Set<string>>(new Set());
  const [rooms, setRooms] = useState<Room[]>(initialRooms);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);

  const [activeRoom, setActiveRoom] = useState<Room | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);
  const [mySeatIndex, setMySeatIndex] = useState<number | null>(null);
  // Persistent mute preference across seat switches — NEVER reset on seat change
  const myMicMutedRef = useRef<boolean>(false);
  const lastSeatSwitchAtRef = useRef<number>(0);
  const [roomMessages, setRoomMessages] = useState<RoomChatMessage[]>([]);
  const [roomSessionNonce, setRoomSessionNonce] = useState<number>(0);
  const roomEnteredAtMsRef = useRef<number>(0);
  const roomSelfEntryDocIdRef = useRef<string>('');
  const roomSelfEntryMsgRef = useRef<TimestampedRoomMessage | null>(null);

  // Seat sync & ZegoCloud active-stream recovery registries
  const seatProfileCacheRef = useRef<Map<string, Partial<User>>>(new Map());
  const lastKnownSeatByUserRef = useRef<Map<string, LastKnownSeatRecord>>(new Map());
  const explicitlyVacatedRef = useRef<Map<string, ExplicitSeatVacateRecord>>(new Map());
  const lastSelfSeatHealAtRef = useRef<number>(0);

  const mySeatIndexLiveRef = useRef<number | null>(null);
  mySeatIndexLiveRef.current = mySeatIndex;
  const latestUserLiveRef = useRef<User>(user);
  latestUserLiveRef.current = user;

  const markSeatExplicitlyVacated = useCallback(
    (targetUserId?: string, targetUniqueId?: string, seatIdx?: number | null) => {
      const now = Date.now();
      const rec: ExplicitSeatVacateRecord = {
        userId: sanitizeIdToken(targetUserId),
        uniqueId: sanitizeIdToken(targetUniqueId),
        seatIndex: typeof seatIdx === 'number' ? seatIdx : null,
        atMs: now,
      };
      if (rec.userId) {
        explicitlyVacatedRef.current.set(rec.userId, rec);
        lastKnownSeatByUserRef.current.delete(rec.userId);
      }
      if (rec.uniqueId) {
        explicitlyVacatedRef.current.set(rec.uniqueId, rec);
        lastKnownSeatByUserRef.current.delete(rec.uniqueId);
      }
      if (typeof seatIdx === 'number' && seatIdx >= 0) {
        explicitlyVacatedRef.current.set(`seat:${seatIdx}`, rec);
      }
    },
    []
  );

  // ZegoCloud Express Multi-Speaker & Listener Live Voice Room Engine
  const {
    isMicOn,
    isLocalStreamPublishing,
    isSpeakerOn,
    localStream,
    remoteStreams,
    activeRemotePeers,
    peerLatencies,
    remoteVoiceStates,
    localSoundLevel,
    isPlaybackBlocked: isVoicePlaybackBlocked,
    micPermissionStatus,
    micPermissionError,
    clearMicPermissionError,
    enableMicOnSeat,
    disableMicOnSeat,
    setSpeakerEnabled,
    setPeerMuted: setZegoPeerMuted,
    removePeer: removeZegoPeer,
    unlockAllRoomAudio,
    broadcastSignal,
    cleanupAllConnections,
  } = useZegoVoice({
    roomId: activeRoom?.id,
    userId: user.id,
    userUniqueId: user.uniqueId,
    userName: user.name,
    mySeatIndex,
    seats: activeRoom?.seats,
    onForceMutedByAdmin: () => {
      myMicMutedRef.current = true;
      showToast('🔇 Your microphone was muted by the Host/Admin', 'info');
    },
    onKickedFromSeatByAdmin: () => {
      myMicMutedRef.current = false;
      markSeatExplicitlyVacated(
        latestUserLiveRef.current?.id,
        latestUserLiveRef.current?.uniqueId,
        mySeatIndexLiveRef.current
      );
      setMySeatIndex(null);
      showToast('🪑 You were removed from the voice seat', 'info');
    },
  });

  const isMicOnLiveRef = useRef<boolean>(false);
  isMicOnLiveRef.current = isMicOn;
  const isLocalStreamPublishingRef = useRef<boolean>(false);
  isLocalStreamPublishingRef.current = isLocalStreamPublishing;
  const activeRemotePeersRef = useRef<ActiveZegoRemotePeer[]>([]);
  activeRemotePeersRef.current = activeRemotePeers;
  const remoteStreamsLiveRef = useRef<Record<string, MediaStream>>({});
  remoteStreamsLiveRef.current = remoteStreams;

  // Helper to collect ALL active ZegoCloud stream identifiers (remote playing + local publishing)
  const buildActiveZegoStreamKeys = useCallback((): Set<string> => {
    const keys = new Set<string>();
    Object.keys(remoteStreamsLiveRef.current || {}).forEach((k) => {
      const clean = sanitizeIdToken(k);
      if (clean) keys.add(clean);
    });
    (activeRemotePeersRef.current || []).forEach((peer) => {
      const zUid = sanitizeIdToken(peer.zegoUserId);
      if (zUid) {
        keys.add(zUid);
        const cached = seatProfileCacheRef.current.get(zUid);
        if (cached?.id) keys.add(sanitizeIdToken(cached.id));
        if (cached?.uniqueId) keys.add(sanitizeIdToken(cached.uniqueId));
      }
    });
    if (isLocalStreamPublishingRef.current || isMicOnLiveRef.current) {
      const selfUid = sanitizeIdToken(latestUserLiveRef.current?.id);
      const selfUnique = sanitizeIdToken(latestUserLiveRef.current?.uniqueId);
      if (selfUid) keys.add(selfUid);
      if (selfUnique) keys.add(selfUnique);
    }
    return keys;
  }, []);

  // Keep user's room presence alive even when the chatroom is minimized (prevents false ghost eviction while talking!)
  useEffect(() => {
    const roomId = activeRoom?.id;
    const uid = user?.id;
    if (!roomId || !uid || uid.startsWith('u-')) return;

    const refreshPresence = () => {
      if (activeRoomIdRef.current !== roomId) return;
      const u = latestUserLiveRef.current;
      if (!u?.id) return;
      const now = Date.now();
      const serialized = serializeUserForSeat(u);
      setDoc(
        doc(db, 'rooms', roomId, 'members', u.id),
        sanitizeFirestoreObject({
          ...serialized,
          uid: u.id,
          id: u.id,
          userId: u.uniqueId || '',
          uniqueId: u.uniqueId || '',
          frame: serialized?.avatarFrame || '',
          lastActive: serverTimestamp(),
          lastActiveMs: now,
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      ).catch(() => {});

      // Track real-time Joined Rooms history on users/{uid}.joinedRoomIds
      const existingJoined = Array.isArray(u.joinedRoomIds) ? u.joinedRoomIds : [];
      if (!existingJoined.includes(roomId)) {
        const nextJoined = [roomId, ...existingJoined].slice(0, 100);
        setUser((prev) => ({ ...prev, joinedRoomIds: nextJoined }));
        updateUserProfileInFirestore(u.id, { joinedRoomIds: nextJoined }).catch(() => {});
      }
    };

    const intervalId = window.setInterval(refreshPresence, 15000);
    return () => window.clearInterval(intervalId);
  }, [activeRoom?.id, user?.id]);

  // ZegoCloud Active Stream -> Seat Recovery: if a remote audio stream starts/continues playing
  // for a speaker who was momentarily dropped from a Firestore snapshot, keep them visible on their seat.
  useEffect(() => {
    const roomId = activeRoomIdRef.current;
    if (!roomId) return;
    if (activeRemotePeers.length === 0 && !isLocalStreamPublishing) return;

    const activeKeys = buildActiveZegoStreamKeys();
    setActiveRoom((prev) => {
      if (!prev || prev.id !== roomId) return prev;
      const capacity = resolveConsistentSeatCapacity({
        roomId: prev.id,
        roomPoints: getSafeRoomPoints(prev),
        roomLevel: Number(prev.roomLevel ?? prev.level ?? 0),
        storedSeatCapacity: Number(prev.seatCapacity || 0),
        isOfficialChatroom: Boolean(prev.isOfficialChatroom),
        isOfficialOffice: Boolean(prev.isOfficialOffice),
        highestOccupiedSeatIndex: getHighestOccupiedSeatIndex(prev.seats),
      });
      const recoveredSeats = mergeSeatsSafely({
        incomingRawSeats: prev.seats || [],
        previousSeats: prev.seats || [],
        capacity,
        activeZegoStreamKeys: activeKeys,
        activeRemotePeers: activeRemotePeersRef.current,
        explicitlyVacated: explicitlyVacatedRef.current,
        lastKnownSeatByUser: lastKnownSeatByUserRef.current,
        profileCache: seatProfileCacheRef.current,
        selfGuard: {
          userId: latestUserLiveRef.current.id,
          uniqueId: latestUserLiveRef.current.uniqueId,
          seatIndex: mySeatIndexLiveRef.current,
          isPublishingOrMicActive: isLocalStreamPublishingRef.current || isMicOnLiveRef.current,
          withinSwitchGraceWindow: Date.now() - lastSeatSwitchAtRef.current < 2500,
          selfUser: latestUserLiveRef.current,
        },
        serializeUser: serializeUserForSeat,
        sanitizeContributors: sanitizeCharismaContributors,
      });

      const changed =
        recoveredSeats.length !== (prev.seats || []).length ||
        recoveredSeats.some((s, idx) => {
          const oldSeat = prev.seats?.[idx];
          return (
            resolveSeatIdentity(s).occupantId !== resolveSeatIdentity(oldSeat).occupantId
          );
        });

      return changed ? { ...prev, seatCapacity: capacity, seats: recoveredSeats } : prev;
    });
  }, [activeRemotePeers, isLocalStreamPublishing, buildActiveZegoStreamKeys]);

  // Firebase Auth and User Profile Listener (Strictly real verified Google/Gmail accounts only)
  useEffect(() => {
    const unsubscribeAuth = listenToAuthState(async (fbUser) => {
      if (fbUser) {
        const cleanEmail = (fbUser.email || '').trim().toLowerCase();
        if (!cleanEmail || !cleanEmail.includes('@')) {
          await logoutUser().catch(() => {});
          loadedAuthUidRef.current = null;
          setUser(UNAUTHENTICATED_USER);
          setIsAuthenticated(false);
          setIsAuthModalOpen(true);
          setAuthError('Only a verified Google / Gmail account can sign in.');
          setIsAuthLoading(false);
          return;
        }

        // Skip redundant Firestore profile fetches if this authenticated user is already cached in app state
        if (loadedAuthUidRef.current === fbUser.uid) {
          const cached = getSessionCachedUser(fbUser.uid);
          if (cached) {
            setUser(cached);
            setIsAuthenticated(true);
            setIsAuthModalOpen(false);
            setIsAuthLoading(false);
            return;
          }
        }

        setIsAuthLoading(true);
        setAuthError(null);
        try {
          const syncedUser = await syncUserProfileInFirestore(fbUser);
          loadedAuthUidRef.current = fbUser.uid;
          saveRecentLoginAccount(syncedUser);
          setUser(syncedUser);
          if (Array.isArray(syncedUser.followedRoomIds)) {
            setFollowedRoomIds(syncedUser.followedRoomIds);
          }
          if (Array.isArray(syncedUser.blockedUserIds)) {
            setBlockedUserIds(syncedUser.blockedUserIds);
          }
          setIsAuthenticated(true);
          setIsAuthModalOpen(false);
          runOneTimeFakeIdsAndRoomsCleanup(syncedUser.id, cleanEmail).catch(() => {});
          repairDuplicateNimiIdTo78350005()
            .then((res) => {
              if (res?.migrated && res.migratedUid === syncedUser.id && res.newUniqueId) {
                setUser((prev) =>
                  prev.id === syncedUser.id ? { ...prev, uniqueId: res.newUniqueId! } : prev
                );
              }
            })
            .catch(() => {});

          if (!syncedUser.isProfileCompleted) {
            setIsProfileOnboardingOpen(true);
          } else {
            setIsProfileOnboardingOpen(false);
          }
        } catch (err: any) {
          console.warn('Error syncing verified Google profile:', err);
          setAuthError(
            err?.message ||
              'Failed to load your Google profile. Please check your connection and try again.'
          );
          loadedAuthUidRef.current = null;
          setUser(UNAUTHENTICATED_USER);
          setIsAuthenticated(false);
          setIsAuthModalOpen(true);
        } finally {
          setIsAuthLoading(false);
        }
      } else {
        loadedAuthUidRef.current = null;
        clearSessionUserCache();
        try {
          localStorage.removeItem('chatzo_current_user');
          localStorage.removeItem('chatzo_last_login_user');
        } catch {}
        setUser(UNAUTHENTICATED_USER);
        setFollowedRoomIds([]);
        setBlockedUserIds([]);
        setIsProfileOnboardingOpen(false);
        setIsAuthenticated(false);
        setIsAuthModalOpen(true);
        setIsAuthLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
    };
  }, []);

  const openJoinTeamModal = (options?: {
    initialRef?: string | null;
    isFirstLoginPrompt?: boolean;
  }) => {
    setJoinTeamModalInitialRef(options?.initialRef ?? getPendingReferralCode());
    setIsFirstLoginRefPrompt(Boolean(options?.isFirstLoginPrompt));
    setIsJoinTeamModalOpen(true);
  };

  const closeJoinTeamModal = () => {
    setIsJoinTeamModalOpen(false);
    setIsFirstLoginRefPrompt(false);
    setJoinTeamModalInitialRef(null);
  };

  // Capture ?ref=XXXXXXXX on initial visit so referral invite survives Google Sign-In
  useEffect(() => {
    captureReferralCodeFromUrl();
  }, []);

  // Live pending direct Team Join Invites sent by Hosts / Officials
  useEffect(() => {
    if (!isAuthenticated || !user?.id || user.referredBy) {
      setPendingTeamInvites([]);
      return;
    }
    return subscribeToPendingTeamInvites(user.id, setPendingTeamInvites);
  }, [isAuthenticated, user?.id, user?.referredBy]);

  // Trigger URL ?ref= confirmation or one-time post-login Host/Official Invite ID prompt
  useEffect(() => {
    if (!isAuthenticated || isAuthLoading || !user?.id || isProfileOnboardingOpen) return;
    if (user.referredBy) {
      if (isFirstLoginRefPrompt) {
        setIsJoinTeamModalOpen(false);
        setIsFirstLoginRefPrompt(false);
      }
      return;
    }

    const pendingUrlRef = captureReferralCodeFromUrl() || getPendingReferralCode();
    if (pendingUrlRef && pendingUrlRef !== String(user.uniqueId || '').trim()) {
      setJoinTeamModalInitialRef(pendingUrlRef);
      setIsFirstLoginRefPrompt(false);
      setIsJoinTeamModalOpen(true);
      autoPromptedRefUidRef.current = user.id;
      return;
    }

    if (
      autoPromptedRefUidRef.current !== user.id &&
      !isReferralEligibleUser(user) &&
      user.role !== 'superadmin' &&
      !hasDismissedFirstLoginRefPrompt(user.id)
    ) {
      autoPromptedRefUidRef.current = user.id;
      setJoinTeamModalInitialRef(null);
      setIsFirstLoginRefPrompt(true);
      setIsJoinTeamModalOpen(true);
    }
  }, [
    isAuthenticated,
    isAuthLoading,
    isProfileOnboardingOpen,
    user?.id,
    user?.uniqueId,
    user?.referredBy,
    user?.role,
    isFirstLoginRefPrompt,
  ]);

  // Single Dedicated Real-time Profile / Followers / Following / Friends / Notifications / Transactions Listeners for active user.id
  useEffect(() => {
    if (!user?.id || !isAuthenticated) return;

    // Run idempotent one-time economy reset across all existing users (VIP -> 0, diamonds preserved) & rooms (level -> 0)
    runGlobalEconomyResetV1().catch(() => {});

    const unsubCanonicalProfile = subscribeToUserProfile(user.id, (data) => {
      if (!data) return;
      const rawData = data as Partial<User> & Record<string, any>;
      // One-time VIP level reset to 0 while STRICTLY preserving every existing user's diamonds balance
      if (rawData.economyResetV1 !== true) {
        ensureSingleUserVipResetV1(user.id, rawData);
        rawData.vipLevel = 0;
        rawData.level = 0;
        rawData.chatzoLevel = 0;
        rawData.vipTitle = 'Member';
        rawData.vipTier = 'none';
        rawData.vipBadgeUrl = '';
        rawData.totalRechargeDiamonds = 0;
        rawData.vipRechargeExp = 0;
        rawData.totalRechargeInr = 0;
        rawData.totalVipSpendInr = 0;
        rawData.totalExp = 0;
        rawData.exp = 0;
        rawData.nextLevelExp = 15000;
        rawData.economyResetV1 = true;
      }
      if (Array.isArray(rawData.followedRoomIds)) {
        setFollowedRoomIds(rawData.followedRoomIds);
      }
      if (Array.isArray(rawData.blockedUserIds)) {
        setBlockedUserIds(rawData.blockedUserIds);
      }
      setUser((prev) => {
        if (prev.id !== user.id) return prev;
        const candidate = { ...prev, ...rawData, id: user.id } as User;
        const realVipExp = getUserVipRechargeExp(candidate);
        const vipProg = calculateVipProgress(realVipExp);
        const resolvedVipTier: User['vipTier'] =
          vipProg.currentLevel >= 10 ? 'SVIP' : vipProg.currentLevel >= 1 ? 'VIP' : 'none';
        const expiryResult = evaluateUserInventoryExpiry(candidate);
        const nextUser: User = {
          ...candidate,
          totalRechargeDiamonds: realVipExp,
          vipRechargeExp: realVipExp,
          totalExp: realVipExp,
          vipLevel: vipProg.currentLevel,
          level: vipProg.currentLevel,
          chatzoLevel: vipProg.currentLevel,
          vipTitle: vipProg.currentTitle,
          vipTier: resolvedVipTier,
          vipBadgeUrl: vipProg.currentLevel > 0 ? `vip-badge-${vipProg.currentLevel}` : '',
          activeAvatarFrame: expiryResult.validAvatarFrame,
          avatarFrame:
            expiryResult.validAvatarFrame ||
            resolveEffectiveVipFrame(candidate.avatarFrame, vipProg.currentLevel),
          activeEntryEffect: expiryResult.validEntryEffect,
          entranceEffect: expiryResult.validEntryEffect,
          backpackItems: expiryResult.updatedBackpackItems,
        };
        return nextUser;
      });
    });

    const followersRef = query(collection(db, 'users', user.id, 'followers'), limit(150));
    const unsubFollowers = onSnapshot(
      followersRef,
      (snapshot) => {
        const ids: string[] = [];
        const unseenIds: string[] = [];
        snapshot.forEach((docSnap) => {
          ids.push(docSnap.id);
          const d = docSnap.data();
          const followedAtMs =
            typeof d?.followedAtMs === 'number'
              ? d.followedAtMs
              : typeof d?.followedAt?.toMillis === 'function'
              ? d.followedAt.toMillis()
              : 0;
          const seenAtMs = locallySeenFollowerTimestampsRef.current.get(docSnap.id) || 0;
          if (d?.isSeen === false && (followedAtMs === 0 ? seenAtMs === 0 : followedAtMs > seenAtMs)) {
            unseenIds.push(docSnap.id);
          }
        });
        setFollowersOfUserIds(ids);
        setUnseenFollowerDocIds(unseenIds);
        setUser((prev) => (prev.followersCount === ids.length ? prev : { ...prev, followersCount: ids.length }));
      },
      (err) => console.warn('Followers snapshot error:', err)
    );

    const followingRef = query(collection(db, 'users', user.id, 'following'), limit(150));
    const unsubFollowing = onSnapshot(
      followingRef,
      (snapshot) => {
        const ids: string[] = [];
        snapshot.forEach((docSnap) => ids.push(docSnap.id));
        setFollowingIds(ids);
        setUser((prev) => (prev.followingCount === ids.length ? prev : { ...prev, followingCount: ids.length }));
      },
      (err) => console.warn('Following snapshot error:', err)
    );

    const friendsRef = query(collection(db, 'users', user.id, 'friends'), limit(150));
    const unsubFriends = onSnapshot(
      friendsRef,
      (snapshot) => {
        const fIds: string[] = [];
        snapshot.forEach((docSnap) => fIds.push(docSnap.id));
        setFriendIds(fIds);
        setUser((prev) => (prev.friendsCount === fIds.length ? prev : { ...prev, friendsCount: fIds.length }));
      },
      (err) => console.warn('Friends snapshot error:', err)
    );

    const notifsRef = collection(db, 'users', user.id, 'notifications');
    const notifsQuery = query(notifsRef, orderBy('createdAt', 'desc'), limit(50));
    const unsubNotifs = onSnapshot(
      notifsQuery,
      (snapshot) => {
        const notifList: AppNotification[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          notifList.push({
            id: docSnap.id,
            title: d.title || 'Notification',
            message: d.message || '',
            timestamp: d.timestamp || 'Just now',
            type: d.type || 'system',
            isRead: Boolean(d.isRead || d.read || locallyReadNotifIdsRef.current.has(docSnap.id)),
            roomId: d.roomId,
            roomTitle: d.roomTitle,
            roomCategory: d.roomCategory,
            roomCover: d.roomCover,
            hostId: d.hostId,
            hostName: d.hostName,
            hostAvatar: d.hostAvatar,
            senderId: d.senderId,
            senderName: d.senderName,
            senderAvatar: d.senderAvatar,
          });
        });
        setNotifications(notifList);
      },
      (err) => console.warn('Notifications snapshot error:', err)
    );

    const txRef = collection(db, 'users', user.id, 'transactions');
    const txQuery = query(txRef, orderBy('createdAt', 'desc'), limit(50));
    const unsubTx = onSnapshot(
      txQuery,
      (snapshot) => {
        const txList: WalletTransaction[] = [];
        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          txList.push({
            id: docSnap.id,
            amount: Number(d.amount ?? d.diamondsCredited ?? d.coinsCredited ?? 0),
            currency: d.currency || (d.creditTarget === 'diamonds' ? 'diamonds' : 'coins'),
            type: d.type || 'recharge',
            date: d.date || 'Just now',
            title: d.title || 'Transaction',
            status: d.status || 'completed',
            paymentMethod: d.paymentMethod,
            giftTxId: d.giftTxId,
            roomId: d.roomId,
            roomHostId: d.roomHostId,
            giftAmount: d.giftAmount !== undefined ? Number(d.giftAmount) : undefined,
            receiverDiamonds:
              d.receiverDiamonds !== undefined ? Number(d.receiverDiamonds) : undefined,
            hostDiamonds: d.hostDiamonds !== undefined ? Number(d.hostDiamonds) : undefined,
          });
        });
        setWalletTransactions(txList);
      },
      (err) => console.warn('Transactions snapshot error:', err)
    );

    return () => {
      unsubCanonicalProfile();
      unsubFollowers();
      unsubFollowing();
      unsubFriends();
      unsubNotifs();
      unsubTx();
    };
  }, [user?.id, isAuthenticated]);

  // Global Real-Time Official Chatzo Broadcast Listener (Events, Updates, Offers, Notices from ID 78350001)
  useEffect(() => {
    if (!isAuthenticated || !user?.id || user.id.startsWith('u-')) {
      setOfficialBroadcasts([]);
      setActiveOfficialBanner(null);
      return;
    }

    const uid = user.id;
    const localMs = getLocalLastReadOfficialBroadcastMs(uid);
    const remoteMs = Number((user as any)?.lastReadOfficialBroadcastMs || 0);
    setLastReadOfficialMs(Math.max(localMs, remoteMs));

    const unsubBroadcasts = subscribeToOfficialBroadcasts((items) => {
      setOfficialBroadcasts(items);
      const newest = items[0];
      if (
        newest &&
        newest.createdAtMs >= sessionStartedAtRef.current - 4000 &&
        !seenOfficialBannerIdsRef.current.has(newest.id)
      ) {
        seenOfficialBannerIdsRef.current.add(newest.id);
        setActiveOfficialBanner(newest);
      }
    });

    return () => {
      unsubBroadcasts();
    };
  }, [isAuthenticated, user?.id]);

  // Auto-dismiss live Official Broadcast banner after 8.5 seconds
  useEffect(() => {
    if (!activeOfficialBanner) return;
    const timer = setTimeout(() => {
      setActiveOfficialBanner((curr) =>
        curr?.id === activeOfficialBanner.id ? null : curr
      );
    }, 8500);
    return () => clearTimeout(timer);
  }, [activeOfficialBanner]);

  // Keep latest active room & seat metadata in refs so presence, unload cleanup & resume stay in sync
  const activeRoomMetaRef = useRef<{ id: string; title: string } | null>(null);
  const activeSeatIndexForPresenceRef = useRef<number | null>(null);
  const isRoomMinimizedRef = useRef<boolean>(false);
  const cachedAuthIdTokenRef = useRef<string>('');
  const suspendedRoomInfoRef = useRef<{
    roomId: string;
    roomTitle: string;
    isMinimized: boolean;
    seatIndex: number | null;
  } | null>(null);

  useEffect(() => {
    activeRoomMetaRef.current = activeRoom?.id
      ? { id: activeRoom.id, title: activeRoom.title || 'Live Chatroom' }
      : null;
  }, [activeRoom?.id, activeRoom?.title]);

  useEffect(() => {
    activeSeatIndexForPresenceRef.current =
      typeof mySeatIndex === 'number' && mySeatIndex >= 0 ? mySeatIndex : null;
  }, [mySeatIndex]);

  // Cache Firebase Auth ID token so keepalive REST cleanup works synchronously on pagehide/beforeunload
  useEffect(() => {
    if (!isAuthenticated || !user?.id || user.id.startsWith('u-')) {
      cachedAuthIdTokenRef.current = '';
      return;
    }
    let cancelled = false;
    const refreshIdToken = () => {
      auth.currentUser
        ?.getIdToken()
        .then((tok) => {
          if (!cancelled && tok) cachedAuthIdTokenRef.current = tok;
        })
        .catch(() => {});
    };
    refreshIdToken();
    const tokenTimer = window.setInterval(refreshIdToken, 40 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(tokenTimer);
    };
  }, [isAuthenticated, user?.id]);

  // Real-time User Presence Tracking via RTDB (onDisconnect) + Firestore + Lifecycle Hooks
  useEffect(() => {
    if (!user?.id || !isAuthenticated || user.id.startsWith('u-')) return;

    const uid = user.id;
    let disposed = false;
    let lastCleanupSentAt = 0;

    const armRtdbDisconnectHooks = () => {
      const roomMeta = activeRoomMetaRef.current;
      const seatIdx = activeSeatIndexForPresenceRef.current;
      if (rtdb && isRtdbAvailable()) {
        const userPresenceRef = rtdbRef(rtdb, `presence/${uid}`);
        rtdbOnDisconnect(userPresenceRef)
          .set({
            isOnline: false,
            lastSeenMs: rtdbServerTimestamp(),
            lastSeen: rtdbServerTimestamp(),
            activeRoomId: null,
            activeRoomTitle: null,
          })
          .catch(() => {});
        if (roomMeta?.id) {
          registerRtdbRoomMemberPresence({
            roomId: roomMeta.id,
            userId: uid,
            uniqueId: latestUserLiveRef.current?.uniqueId,
            name: latestUserLiveRef.current?.name,
            avatar: latestUserLiveRef.current?.avatar,
            seatIndex: seatIdx,
          }).catch(() => {});
        }
      }
    };

    const writePresence = (online: boolean) => {
      if (disposed && online) return;
      const nowMs = Date.now();
      const roomMeta = activeRoomMetaRef.current;
      const hasActiveRoomSession = Boolean(roomMeta?.id);
      const effectiveOnline = online;
      const activeRoomIdVal = online && hasActiveRoomSession ? roomMeta?.id || null : null;
      const activeRoomTitleVal = online && hasActiveRoomSession ? roomMeta?.title || null : null;

      if (rtdb && isRtdbAvailable()) {
        const userPresenceRef = rtdbRef(rtdb, `presence/${uid}`);
        try {
          rtdbOnDisconnect(userPresenceRef)
            .set({
              isOnline: false,
              lastSeenMs: rtdbServerTimestamp(),
              lastSeen: rtdbServerTimestamp(),
              activeRoomId: null,
              activeRoomTitle: null,
            })
            .catch(() => {});
          rtdbSet(userPresenceRef, {
            isOnline: effectiveOnline,
            lastSeenMs: nowMs,
            lastSeen: rtdbServerTimestamp(),
            activeRoomId: activeRoomIdVal,
            activeRoomTitle: activeRoomTitleVal,
          }).catch(() => {});
        } catch {}
      }

      setDoc(
        doc(db, 'users', uid),
        {
          isOnline: effectiveOnline,
          lastSeenMs: nowMs,
          lastSeen: serverTimestamp(),
          activeRoomId: activeRoomIdVal,
          activeRoomTitle: activeRoomTitleVal,
        },
        { merge: true }
      ).catch(() => {});
    };

    // Best-effort cleanup when app closes, swipes from Recent Apps, or becomes inactive
    const performBestEffortDisconnectCleanup = (reason: 'unload' | 'background') => {
      const nowMs = Date.now();
      if (nowMs - lastCleanupSentAt < 600) return;
      lastCleanupSentAt = nowMs;

      const roomMeta = activeRoomMetaRef.current;
      const roomId = roomMeta?.id || '';
      const seatIdx = activeSeatIndexForPresenceRef.current;
      const uUniqueId = latestUserLiveRef.current?.uniqueId || '';

      if (roomId && reason === 'background') {
        suspendedRoomInfoRef.current = {
          roomId,
          roomTitle: roomMeta?.title || 'Live Chatroom',
          isMinimized: isRoomMinimizedRef.current,
          seatIndex: seatIdx,
        };
      }

      // Clear local session restore key so a force-killed app doesn't reopen as a ghost session
      try {
        window.localStorage.removeItem('chatzo_active_room_session_v1');
      } catch {}

      writePresence(false);

      if (!roomId) return;

      // 1. Immediate RTDB cleanup (member + seat + micStatus)
      clearRtdbRoomMemberPresence({
        roomId,
        userId: uid,
        seatIndex: seatIdx,
        markOffline: true,
      }).catch(() => {});

      // 2. Keepalive REST cleanup so OS process kill / tab close still finishes deleting member & marking offline
      if (typeof fetch === 'function') {
        const idToken = cachedAuthIdTokenRef.current;
        const authHeaders: Record<string, string> = idToken
          ? { Authorization: `Bearer ${idToken}` }
          : {};

        if (FIREBASE_RTDB_URL) {
          const authQuery = idToken ? `?auth=${encodeURIComponent(idToken)}` : '';
          fetch(
            `${FIREBASE_RTDB_URL}/room_presence/${encodeURIComponent(roomId)}/members/${encodeURIComponent(uid)}.json${authQuery}`,
            { method: 'DELETE', keepalive: true }
          ).catch(() => {});
          fetch(
            `${FIREBASE_RTDB_URL}/room_presence/${encodeURIComponent(roomId)}/seatHolders/${encodeURIComponent(uid)}.json${authQuery}`,
            { method: 'DELETE', keepalive: true }
          ).catch(() => {});
          fetch(
            `${FIREBASE_RTDB_URL}/presence/${encodeURIComponent(uid)}.json${authQuery}`,
            {
              method: 'PUT',
              keepalive: true,
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                isOnline: false,
                lastSeenMs: nowMs,
                activeRoomId: null,
                activeRoomTitle: null,
              }),
            }
          ).catch(() => {});
        }

        const fsBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          FIRESTORE_PROJECT_ID
        )}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents`;
        const apiKeyParam = FIREBASE_API_KEY
          ? `key=${encodeURIComponent(FIREBASE_API_KEY)}`
          : '';
        const memberRestUrl = `${fsBase}/rooms/${encodeURIComponent(
          roomId
        )}/members/${encodeURIComponent(uid)}${apiKeyParam ? `?${apiKeyParam}` : ''}`;

        fetch(memberRestUrl, {
          method: 'DELETE',
          keepalive: true,
          headers: authHeaders,
        }).catch(() => {});

        const userPatchUrl = `${fsBase}/users/${encodeURIComponent(
          uid
        )}?updateMask.fieldPaths=isOnline&updateMask.fieldPaths=lastSeenMs&updateMask.fieldPaths=activeRoomId&updateMask.fieldPaths=activeRoomTitle${
          apiKeyParam ? `&${apiKeyParam}` : ''
        }`;
        fetch(userPatchUrl, {
          method: 'PATCH',
          keepalive: true,
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders,
          },
          body: JSON.stringify({
            fields: {
              isOnline: { booleanValue: false },
              lastSeenMs: { integerValue: String(nowMs) },
              activeRoomId: { nullValue: null },
              activeRoomTitle: { nullValue: null },
            },
          }),
        }).catch(() => {});
      }

      // 3. Firestore SDK cleanup: delete room member doc + vacate user's seat + decrement onlineCount
      deleteDoc(doc(db, 'rooms', roomId, 'members', uid)).catch(() => {});
      if (seatIdx !== null) {
        syncRoomSeatDocs(roomId, [buildFirestoreSeatSlot(seatIdx, null, { isLocked: false })]);
      }

      const roomDocRef = doc(db, 'rooms', roomId);
      runTransaction(db, async (tx) => {
        const snap = await tx.get(roomDocRef);
        if (!snap.exists()) return;
        const data = snap.data();
        const rawSeats: any[] = Array.isArray(data.seats) ? [...data.seats] : [];
        let seatChanged = false;
        const nextSeats = rawSeats.map((s, idx) => {
          if (isSeatMatchingUser(s, uid, uUniqueId)) {
            seatChanged = true;
            return buildFirestoreSeatSlot(idx, null, {
              isLocked: Boolean(s?.isLocked || s?.locked),
            });
          }
          return s;
        });
        const nextOnline = Math.max(0, (Number(data.onlineCount) || 1) - 1);
        tx.update(
          roomDocRef,
          sanitizeFirestoreObject({
            ...(seatChanged ? { seats: nextSeats } : {}),
            onlineCount: nextOnline,
            ...(nextOnline === 0 ? { closedAtMs: nowMs } : {}),
            updatedAt: serverTimestamp(),
          })
        );
      }).catch(() => {});
    };

    // Restore live presence if the app merely resumed from brief backgrounding without being killed
    const restorePresenceOnActive = () => {
      if (disposed) return;
      writePresence(true);
      armRtdbDisconnectHooks();

      const roomMeta = activeRoomMetaRef.current;
      const roomId = roomMeta?.id;
      const u = latestUserLiveRef.current;
      if (!roomId || !u?.id) return;

      const resumeNowMs = Date.now();
      const restoredSeatIdx = activeSeatIndexForPresenceRef.current;
      suspendedRoomInfoRef.current = null;

      try {
        window.localStorage.setItem(
          'chatzo_active_room_session_v1',
          JSON.stringify({
            userId: u.id,
            roomId,
            roomTitle: roomMeta?.title || 'Live Chatroom',
            isMinimized: Boolean(isRoomMinimizedRef.current),
            updatedAt: resumeNowMs,
          })
        );
      } catch {}

      const serialized = serializeUserForSeat(u);
      setDoc(
        doc(db, 'rooms', roomId, 'members', u.id),
        sanitizeFirestoreObject({
          ...serialized,
          uid: u.id,
          id: u.id,
          userId: u.uniqueId || '',
          uniqueId: u.uniqueId || '',
          frame: serialized?.avatarFrame || '',
          lastSeen: serverTimestamp(),
          lastSeenMs: resumeNowMs,
          lastActive: serverTimestamp(),
          lastActiveMs: resumeNowMs,
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      ).catch(() => {});

      registerRtdbRoomMemberPresence({
        roomId,
        userId: u.id,
        uniqueId: u.uniqueId,
        name: u.name,
        avatar: u.avatar,
        seatIndex: restoredSeatIdx,
      }).catch(() => {});

      // Restore seat in Firestore if user still holds that seat locally and slot is open
      if (restoredSeatIdx !== null) {
        const roomDocRef = doc(db, 'rooms', roomId);
        runTransaction(db, async (tx) => {
          const snap = await tx.get(roomDocRef);
          if (!snap.exists()) return;
          const data = snap.data();
          const curSeats: any[] = Array.isArray(data.seats) ? [...data.seats] : [];
          if (restoredSeatIdx >= curSeats.length) return;
          const slot = curSeats[restoredSeatIdx];
          if (slot?.isLocked) return;
          const occupant = resolveSeatIdentity(slot).occupantId;
          if (occupant && occupant !== u.id && occupant !== u.uniqueId) return;
          curSeats[restoredSeatIdx] = buildFirestoreSeatSlot(restoredSeatIdx, serialized, {
            isMuted: Boolean(myMicMutedRef.current),
            isSpeaking: false,
            occupiedAt: resumeNowMs,
            isLocked: false,
          });
          tx.update(
            roomDocRef,
            sanitizeFirestoreObject({
              seats: curSeats,
              onlineCount: Math.max(1, Number(data.onlineCount || 0)),
              closedAtMs: null,
              lastPresenceHeartbeatMs: resumeNowMs,
              updatedAt: serverTimestamp(),
            })
          );
        }).catch(() => {});
      }
    };

    const isAppVisible =
      typeof document === 'undefined' ? true : document.visibilityState !== 'hidden';
    writePresence(isAppVisible);
    armRtdbDisconnectHooks();

    const unsubRtdbConn = subscribeToRtdbConnectionState((connected) => {
      if (connected && !disposed) {
        armRtdbDisconnectHooks();
      }
    });

    const heartbeatTimer = window.setInterval(() => {
      if (
        typeof document === 'undefined' ||
        document.visibilityState === 'visible' ||
        Boolean(activeRoomMetaRef.current?.id)
      ) {
        writePresence(true);
      }
    }, 120 * 1000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        restorePresenceOnActive();
      }
    };

    const handlePageHide = () => {
      performBestEffortDisconnectCleanup('unload');
    };

    const handleBeforeUnload = () => {
      performBestEffortDisconnectCleanup('unload');
    };

    const handlePageShow = () => {
      restorePresenceOnActive();
    };

    const handleBrowserOffline = () => {
      writePresence(false);
    };

    const handleBrowserOnline = () => {
      restorePresenceOnActive();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('unload', handleBeforeUnload);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('offline', handleBrowserOffline);
    window.addEventListener('online', handleBrowserOnline);

    const capHandles: Array<{ remove: () => Promise<void> }> = [];
    if (Capacitor.isNativePlatform()) {
      CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          restorePresenceOnActive();
        } else {
          performBestEffortDisconnectCleanup('background');
        }
      })
        .then((h) => capHandles.push(h))
        .catch(() => {});

      CapacitorApp.addListener('pause', () => {
        performBestEffortDisconnectCleanup('background');
      })
        .then((h) => capHandles.push(h))
        .catch(() => {});

      CapacitorApp.addListener('resume', () => {
        restorePresenceOnActive();
      })
        .then((h) => capHandles.push(h))
        .catch(() => {});

      try {
        const capAppAny = CapacitorApp as any;
        if (typeof capAppAny.addListener === 'function') {
          Promise.resolve(
            capAppAny.addListener('destroy', () => {
              performBestEffortDisconnectCleanup('unload');
            })
          )
            .then((h: any) => {
              if (h && typeof h.remove === 'function') capHandles.push(h);
            })
            .catch(() => {});
        }
      } catch {}
    }

    return () => {
      disposed = true;
      unsubRtdbConn();
      window.clearInterval(heartbeatTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('unload', handleBeforeUnload);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('offline', handleBrowserOffline);
      window.removeEventListener('online', handleBrowserOnline);
      capHandles.forEach((h) => h.remove().catch(() => {}));
      writePresence(false);
    };
  }, [user?.id, isAuthenticated]);

  // Immediately update RTDB & Firestore presence and register onDisconnect hooks when entering/leaving a room
  useEffect(() => {
    if (!user?.id || !isAuthenticated || user.id.startsWith('u-')) return;
    const nowMs = Date.now();
    const isVisible =
      typeof document === 'undefined' ? true : document.visibilityState !== 'hidden';
    const hasRoom = Boolean(activeRoom?.id);
    const effectiveOnline = hasRoom || isVisible;
    const nextRoomId = hasRoom ? activeRoom!.id : null;
    const nextRoomTitle = hasRoom ? activeRoom!.title || 'Live Chatroom' : null;

    if (rtdb && isRtdbAvailable()) {
      const userPresenceRef = rtdbRef(rtdb, `presence/${user.id}`);
      rtdbOnDisconnect(userPresenceRef)
        .set({
          isOnline: false,
          lastSeenMs: rtdbServerTimestamp(),
          lastSeen: rtdbServerTimestamp(),
          activeRoomId: null,
          activeRoomTitle: null,
        })
        .catch(() => {});
      rtdbSet(userPresenceRef, {
        isOnline: effectiveOnline,
        lastSeenMs: nowMs,
        lastSeen: rtdbServerTimestamp(),
        activeRoomId: nextRoomId,
        activeRoomTitle: nextRoomTitle,
      }).catch(() => {});
    }

    if (hasRoom && activeRoom?.id) {
      registerRtdbRoomMemberPresence({
        roomId: activeRoom.id,
        userId: user.id,
        uniqueId: user.uniqueId,
        name: user.name,
        avatar: user.avatar,
        seatIndex: typeof mySeatIndex === 'number' && mySeatIndex >= 0 ? mySeatIndex : null,
      }).catch(() => {});
    }

    setDoc(
      doc(db, 'users', user.id),
      {
        isOnline: effectiveOnline,
        lastSeenMs: nowMs,
        lastSeen: serverTimestamp(),
        activeRoomId: nextRoomId,
        activeRoomTitle: nextRoomTitle,
      },
      { merge: true }
    ).catch(() => {});

    if (!hasRoom || !activeRoom?.id) return;

    // Lightweight 10s heartbeat while actively inside a room (keeps RTDB & Firestore lastSeen fresh)
    const activeRoomHeartbeatId = activeRoom.id;
    const roomHeartbeatTimer = window.setInterval(() => {
      const hbNow = Date.now();
      const curSeat = activeSeatIndexForPresenceRef.current;
      updateRtdbRoomMemberHeartbeat({
        roomId: activeRoomHeartbeatId,
        userId: user.id,
        seatIndex: curSeat,
      }).catch(() => {});
      setDoc(
        doc(db, 'rooms', activeRoomHeartbeatId, 'members', user.id),
        {
          lastSeen: serverTimestamp(),
          lastSeenMs: hbNow,
          lastActive: serverTimestamp(),
          lastActiveMs: hbNow,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(() => {});
    }, ROOM_PRESENCE_HEARTBEAT_MS);

    return () => {
      window.clearInterval(roomHeartbeatTimer);
    };
  }, [user?.id, isAuthenticated, activeRoom?.id, activeRoom?.title]);

  // In-memory cache of partner user profiles so Inbox SMS updates render with 0ms delay
  const partnerProfileCacheRef = useRef<Map<string, User>>(new Map());
  // Refs to prevent read-state race conditions & stale snapshot flashes on unread badges
  const activeConversationIdRef = useRef<string | null>(null);
  const locallyReadChatAtRef = useRef<Map<string, number>>(new Map());
  const locallyReadNotifIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    activeConversationIdRef.current = activeConversation?.id || null;
  }, [activeConversation?.id]);

  useEffect(() => {
    locallyReadChatAtRef.current.clear();
    locallyReadNotifIdsRef.current.clear();
  }, [user?.id]);

  // Real-time Cloud Firestore Conversations Listener (INSTANT FAST INBOX CHATS)
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;

    const chatsRef = collection(db, 'direct_chats');
    const q = query(chatsRef, where('participants', 'array-contains', user.id), limit(30));

    const unsubscribeChats = onSnapshot(
      q,
      (snapshot) => {
        const convList: Conversation[] = [];
        const uncachedIds: string[] = [];

        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data();
          const otherUserId = (data.participants || []).find((pId: string) => pId !== user.id);
          if (!otherUserId) return;

          const cachedPartner = partnerProfileCacheRef.current.get(otherUserId);
          if (!cachedPartner) {
            uncachedIds.push(otherUserId);
          }

          const partnerUser: User = cachedPartner
            ? {
                ...cachedPartner,
                name: data.participantNames?.[otherUserId] || cachedPartner.name,
                avatar: data.participantAvatars?.[otherUserId] || cachedPartner.avatar,
              }
            : ({
                id: otherUserId,
                name: data.participantNames?.[otherUserId] || 'Chatzo User',
                username: `user_${otherUserId.slice(0, 5)}`,
                avatar:
                  data.participantAvatars?.[otherUserId] ||
                  DEFAULT_AVATAR_DATA_URI,
                uniqueId: data.participantUniqueIds?.[otherUserId] || '100000',
                level: 1,
                coins: 0,
                diamonds: 0,
                earningsBalance: 0,
                followersCount: 0,
                followingCount: 0,
                friendsCount: 0,
                vipTier: 'none',
                charisma: 0,
                contribution: 0,
                bio: '',
                gender: 'other',
                state: 'India',
                badges: [],
              } as User);

          const updatedAtMs =
            Number(data.updatedAtMs) ||
            (data.updatedAt?.toMillis ? data.updatedAt.toMillis() : 0) ||
            0;

          const isFromOther = Boolean(data.lastSenderId && data.lastSenderId !== user.id);
          const readByMs = Number(data.readBy?.[user.id] || 0);
          const localReadMs = locallyReadChatAtRef.current.get(docSnap.id) || 0;
          const isCurrentlyOpen = activeConversationIdRef.current === docSnap.id;
          const isMarkedRead =
            Boolean(data.isRead) ||
            (updatedAtMs > 0 && (readByMs >= updatedAtMs || localReadMs >= updatedAtMs)) ||
            (updatedAtMs === 0 && (readByMs > 0 || localReadMs > 0)) ||
            isCurrentlyOpen;
          const isUnread = Boolean(isFromOther && !isMarkedRead);

          if (isFromOther && isCurrentlyOpen && (!data.isRead || readByMs < updatedAtMs)) {
            const readMs = Math.max(Date.now(), updatedAtMs + 1);
            locallyReadChatAtRef.current.set(docSnap.id, readMs);
            setDoc(
              doc(db, 'direct_chats', docSnap.id),
              { isRead: true, readBy: { [user.id]: readMs } },
              { merge: true }
            ).catch(() => {});
          }

          convList.push({
            id: docSnap.id,
            participant: partnerUser,
            lastMessage: data.lastMessage || 'Message',
            lastMessageTime: data.timestamp || 'Just now',
            unreadCount: isUnread ? 1 : 0,
            updatedAtMs,
            lastMessageType: data.lastMessageType,
            lastRoomInviteId: data.lastRoomInviteId,
            lastRoomInviteTitle: data.lastRoomInviteTitle,
            lastRoomInviteCategory: data.lastRoomInviteCategory,
            lastRoomInviteCover: data.lastRoomInviteCover,
            lastRoomInviteHostId: data.lastRoomInviteHostId,
            lastRoomInviteHostName: data.lastRoomInviteHostName,
            lastRoomInviteHostAvatar: data.lastRoomInviteHostAvatar,
            messages: [],
          });
        });

        // Sort newest SMS first immediately
        convList.sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
        setConversations(convList);

        // Background non-blocking profile enrichment for uncached users
        if (uncachedIds.length > 0) {
          Promise.all(
            uncachedIds.map(async (uid) => {
              try {
                const uDoc = await getDoc(doc(db, 'users', uid));
                if (uDoc.exists()) {
                  const fullUser = { ...(uDoc.data() as User), id: uDoc.id };
                  partnerProfileCacheRef.current.set(uid, fullUser);
                }
              } catch {}
            })
          ).then(() => {
            setConversations((prev) =>
              prev.map((c) => {
                const enriched = partnerProfileCacheRef.current.get(c.participant.id);
                return enriched ? { ...c, participant: { ...enriched, ...c.participant, uniqueId: enriched.uniqueId || c.participant.uniqueId, vipTier: enriched.vipTier || c.participant.vipTier, level: enriched.level || c.participant.level } } : c;
              })
            );
          });
        }
      },
      (err) => {
        console.warn('Inbox listener note:', err);
      }
    );

    return () => unsubscribeChats();
  }, [user?.id]);

  // Real-time Live Rooms Discovery (gated on authenticated user to avoid idle pre-login reads)
  // Also ensures the 20-seat Chatzo Official Chatroom (Main Admin: 78350001) exists in Firestore.
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;
    runOneTimeFakeIdsAndRoomsCleanup(user.id, user.email).catch(() => {});
    ensureChatzoOfficialRoomInFirestore(user).catch(() => {});

    const lastReconciledRoomAt = new Map<string, number>();
    const STALE_ROOM_HEARTBEAT_MS = ROOM_PRESENCE_STALE_THRESHOLD_MS; // 28s
    const STALE_MEMBER_TTL_MS = ROOM_PRESENCE_STALE_THRESHOLD_MS; // 28s

    const reconcileStaleRoomDoc = async (docItem: any) => {
      if (!docItem?.id || activeRoomIdRef.current === docItem.id) return;
      const nowRec = Date.now();
      const prevCheck = lastReconciledRoomAt.get(docItem.id) || 0;
      if (nowRec - prevCheck < 15_000) return;
      lastReconciledRoomAt.set(docItem.id, nowRec);

      try {
        const [memberSnap, rtdbSnap] = await Promise.all([
          getDocs(query(collection(db, 'rooms', docItem.id, 'members'), limit(50))),
          fetchRtdbRoomPresenceSnapshot(docItem.id),
        ]);

        const isRtdbLive = Boolean(rtdbSnap?.isLive && isRtdbConnectedNow());
        const activeMemberIds = new Set<string>();
        const staleMemberIds: string[] = [];

        memberSnap.forEach((mDoc) => {
          const uid = mDoc.id;
          const md = mDoc.data({ serverTimestamps: 'estimate' }) as any;
          const isActive = isRoomMemberPresenceActive({
            uid,
            memberDoc: md,
            rtdbMember: rtdbSnap?.members?.[uid] || null,
            isRtdbLive,
            selfUid: user?.id,
            nowMs: nowRec,
            staleThresholdMs: STALE_MEMBER_TTL_MS,
          });
          if (isActive) {
            activeMemberIds.add(uid);
          } else {
            staleMemberIds.push(uid);
          }
        });

        // Also count any active RTDB member even if Firestore member write lagged
        if (isRtdbLive && rtdbSnap?.members) {
          Object.entries(rtdbSnap.members).forEach(([uid, m]) => {
            if (m && m.online !== false) activeMemberIds.add(uid);
          });
        }

        // Purge expired ghost member documents
        if (staleMemberIds.length > 0) {
          staleMemberIds.forEach((staleUid) => {
            deleteDoc(doc(db, 'rooms', docItem.id, 'members', staleUid)).catch(() => {});
          });
        }

        const liveMemberCount = activeMemberIds.size;
        const docOnline = Math.max(0, Number(docItem?.onlineCount ?? 0));
        const rawSeats: any[] = Array.isArray(docItem?.seats) ? docItem.seats : [];
        let hasGhostSeatToVacate = false;
        const cleanedSlotsForMirror: Array<ReturnType<typeof buildFirestoreSeatSlot>> = [];

        const nextSeats = rawSeats.map((s, idx) => {
          const identity = resolveSeatIdentity(s);
          if (!identity.occupantId) {
            return s;
          }
          const occupantActiveInMembers = identity.allKeys.some((k) => activeMemberIds.has(k));
          const occupantActiveInRtdbSeats = Boolean(
            isRtdbLive &&
              rtdbSnap?.seatHolders &&
              identity.allKeys.some((k) => Boolean(rtdbSnap.seatHolders[k]))
          );
          if (occupantActiveInMembers || occupantActiveInRtdbSeats) {
            return s;
          }
          // Seated occupant has NO active member doc and NO RTDB connection -> ghost seat!
          hasGhostSeatToVacate = true;
          const cleared = buildFirestoreSeatSlot(idx, null, {
            isLocked: Boolean(s?.isLocked || s?.locked),
          });
          cleanedSlotsForMirror.push(cleared);
          return cleared;
        });

        if (liveMemberCount !== docOnline || hasGhostSeatToVacate) {
          await setDoc(
            doc(db, 'rooms', docItem.id),
            sanitizeFirestoreObject({
              ...(hasGhostSeatToVacate ? { seats: nextSeats } : {}),
              onlineCount: liveMemberCount,
              ...(liveMemberCount === 0 ? { closedAtMs: nowRec } : {}),
            }),
            { merge: true }
          ).catch(() => {});
          if (cleanedSlotsForMirror.length > 0) {
            syncRoomSeatDocs(docItem.id, cleanedSlotsForMirror);
          }
        }
      } catch {}
    };

    let latestLiveDocsSnapshot: any[] = [];
    const periodicStaleSweepTimer = window.setInterval(() => {
      if (!latestLiveDocsSnapshot || latestLiveDocsSnapshot.length === 0) return;
      const nowSweepMs = Date.now();
      latestLiveDocsSnapshot.forEach((docItem: any) => {
        const docOnline = Math.max(0, Number(docItem?.onlineCount ?? 0));
        const seatedNow = Array.isArray(docItem?.seats)
          ? docItem.seats.filter((s: any) => s && (s.user || s.uid)).length
          : 0;
        if (docOnline === 0 && seatedNow === 0) return;
        const lastBeatMs = Number(
          docItem?.lastPresenceHeartbeatMs ||
            extractRoomMemberLastSeenMs(docItem) ||
            (typeof docItem?.updatedAt?.toMillis === 'function'
              ? docItem.updatedAt.toMillis()
              : 0) ||
            0
        );
        if (!lastBeatMs || nowSweepMs - lastBeatMs > STALE_ROOM_HEARTBEAT_MS) {
          reconcileStaleRoomDoc(docItem);
        }
      });
    }, 12_000);

    const unsubscribeRooms = subscribeToLiveRooms((liveDocs) => {
      if (!liveDocs) return;
      latestLiveDocsSnapshot = liveDocs;
      const nowCheckMs = Date.now();
      liveDocs.forEach((docItem: any) => {
        const docClosedAt = Number(docItem?.closedAtMs || 0);
        const docOnline = Math.max(0, Number(docItem?.onlineCount ?? 0));
        if (docClosedAt > 0 && docOnline <= 0) {
          if (nowCheckMs - docClosedAt >= ROOM_CLOSE_MESSAGE_TTL_MS) {
            purgeAllRoomMessagesAfterClose(docItem.id, nowCheckMs).catch(() => {});
          } else {
            schedulePostCloseRoomCleanup(docItem.id, docClosedAt);
          }
        }

        // Reconcile any room showing onlineCount > 0 or occupied seats whose heartbeat is stale (> 28s)
        const seatedNow = Array.isArray(docItem?.seats)
          ? docItem.seats.filter((s: any) => s && (s.user || s.uid)).length
          : 0;
        const lastBeatMs = Number(
          docItem?.lastPresenceHeartbeatMs ||
            extractRoomMemberLastSeenMs(docItem) ||
            (typeof docItem?.updatedAt?.toMillis === 'function'
              ? docItem.updatedAt.toMillis()
              : 0) ||
            0
        );
        const isHeartbeatStale = !lastBeatMs || nowCheckMs - lastBeatMs > STALE_ROOM_HEARTBEAT_MS;
        if (
          (docOnline > 0 || seatedNow > 0) &&
          isHeartbeatStale &&
          activeRoomIdRef.current !== docItem.id
        ) {
          reconcileStaleRoomDoc(docItem);
        }
      });
      const mapped: Room[] = liveDocs.map((docItem: any) => {
        const isOfficialChatroomDoc =
          docItem.id === CHATZO_OFFICIAL_ROOM_ID || Boolean(docItem.isOfficialChatroom);
        const rawHost = docItem.host || {};
        const fallbackHost: User = {
          id: docItem.hostUid || rawHost.id || 'host-id',
          uniqueId: isOfficialChatroomDoc
            ? '78350001'
            : docItem.hostCustomId || rawHost.uniqueId || '783501',
          name: docItem.hostName || rawHost.name || 'Live Host',
          username: docItem.hostUsername || rawHost.username || 'live_host',
          avatar:
            docItem.hostAvatar ||
            rawHost.avatar ||
            DEFAULT_AVATAR_DATA_URI,
          gender: rawHost.gender || 'male',
          birthday: rawHost.birthday || '',
          dob: rawHost.dob || '',
          age: rawHost.age || 22,
          zodiac: rawHost.zodiac || 'Aries',
          isProfileCompleted: true,
          role: isOfficialChatroomDoc ? 'superadmin' : rawHost.role || 'user',
          isAdmin: isOfficialChatroomDoc ? true : Boolean(rawHost.isAdmin),
          isOfficialAdmin: isOfficialChatroomDoc ? true : Boolean(rawHost.isOfficialAdmin),
          isOfficialVerified: isOfficialChatroomDoc ? true : Boolean(rawHost.isOfficialVerified),
          followersCount: Number(rawHost.followersCount || 0),
          followingCount: Number(rawHost.followingCount || 0),
          friendsCount: Number(rawHost.friendsCount || 0),
          coins: 0,
          diamonds: 0,
          earningsBalance: 0,
          level: Number(rawHost.level || 0),
          chatzoLevel: Number(rawHost.chatzoLevel || rawHost.level || 0),
          vipLevel: Number(rawHost.vipLevel || 0),
          vipTier: rawHost.vipTier || 'none',
          avatarFrame: rawHost.avatarFrame || rawHost.activeAvatarFrame || '',
          activeAvatarFrame: rawHost.activeAvatarFrame || rawHost.avatarFrame || '',
          exp: 0,
          nextLevelExp: 20000,
          charisma: Number(rawHost.charisma || 0),
          contribution: Number(rawHost.contribution || 0),
          totalVipSpendInr: 0,
          totalRechargeInr: 0,
          bio: rawHost.bio || 'Live on Chatzo',
          state: rawHost.state || 'India',
          badges: Array.isArray(rawHost.badges) ? rawHost.badges : [],
          wornMedals: Array.isArray(rawHost.wornMedals) ? rawHost.wornMedals : [],
          medalWall: Array.isArray(rawHost.medalWall) ? rawHost.medalWall : [],
          unlockedFrames: [],
          unlockedBadges: [],
          unlockedItems: [],
          tags: ['Party'],
          tag: 'Party',
          isHost: true,
        };

        const rawPoints = getSafeRoomPoints(docItem);
        const roomProgress = calculateRoomLevelProgress(rawPoints);
        const storedRoomLevel = clampRoomLevel(Number(docItem.level ?? docItem.roomLevel ?? 0) || 0);
        const roomLevel = Math.max(storedRoomLevel, roomProgress.currentLevel);
        const roomExp = rawPoints;
        const roomNextLevelExp = roomProgress.nextLevelPoints;
        const computedCapacity = isOfficialChatroomDoc
          ? CHATZO_OFFICIAL_SEAT_COUNT
          : Boolean(docItem.isOfficialOffice)
          ? 10
          : getSeatCapacityForRoomLevel(roomLevel);

        const rawSeats = Array.isArray(docItem.seats)
          ? docItem.seats.map((s: any, idx: number) => ({
              index: idx,
              user: s.user || (s.uid ? {
                id: s.uid,
                uniqueId: s.uniqueId || '100000',
                name: s.name || 'Speaker',
                username: s.username || 'speaker',
                avatar: s.avatar || fallbackHost.avatar,
                level: 0,
              } : null),
              isMuted: Boolean(s.isMuted),
              isLocked: Boolean(s.isLocked || s.locked),
              charisma: Number(s.charisma || 0),
              charismaContributors: sanitizeCharismaContributors(s.charismaContributors),
            }))
          : Array.from({ length: computedCapacity }, (_, i) => ({
              index: i,
              user: null,
              isMuted: false,
              isLocked: false,
              charisma: 0,
              charismaContributors: [],
            }));

        while (rawSeats.length < computedCapacity) {
          rawSeats.push({
            index: rawSeats.length,
            user: null,
            isMuted: false,
            isLocked: false,
          });
        }

        return {
          id: docItem.id,
          title:
            String(docItem.title || docItem.name || docItem.roomName || '').trim() ||
            `${fallbackHost.name}'s Party Room`,
          description: docItem.description || 'Welcome to my party chatroom on Chatzo!',
          notice: docItem.notice || docItem.description || '',
          category: (docItem.category as RoomCategory) || 'Party',
          tag: docItem.tag || (isOfficialChatroomDoc ? '👑 Chatzo Official' : 'Party'),
          avatar: docItem.avatar || fallbackHost.avatar,
          wallpaper: isCustomPhotoWallpaper(docItem.wallpaper)
            ? docItem.wallpaper
            : isOfficialChatroomDoc
            ? DEFAULT_ROOM_BACKGROUND_URL
            : undefined,
          theme: docItem.theme,
          host: fallbackHost,
          seats: rawSeats,
          onlineCount: Math.max(0, Number(docItem.onlineCount ?? 0)),
          level: roomLevel,
          roomLevel,
          exp: roomExp,
          roomPoints: roomExp,
          nextLevelExp: roomNextLevelExp,
          roomLevelResetV1: true,
          dailyRoomStats: normalizeRoomDailyStats(docItem.dailyRoomStats),
          seatCapacity: computedCapacity,
          isOfficialChatroom: isOfficialChatroomDoc,
          isOfficialOffice: isOfficialChatroomDoc ? false : Boolean(docItem.isOfficialOffice),
          isPinnedTop: isOfficialChatroomDoc ? true : Boolean(docItem.isPinnedTop),
          isVipOnly: Boolean(docItem.isVipOnly),
          bgTheme: docItem.bgTheme || 'purple',
          backgroundTemplate: docItem.backgroundTemplate || docItem.bgTheme || 'purple',
          tags: docItem.tags || ['Party', 'Music'],
          isLocked: Boolean(docItem.isLocked),
          lockMode: docItem.lockMode || 'public',
          lockPassword: docItem.lockPassword,
          seatMode: docItem.seatMode || 'free',
          autoMuteOnSeat: Boolean(docItem.autoMuteOnSeat),
          adminOnlyMusic:
            docItem.adminOnlyMusic !== undefined ? Boolean(docItem.adminOnlyMusic) : true,
          roomAdmins: Array.isArray(docItem.roomAdmins) ? docItem.roomAdmins : [],
          cardThemeId: typeof docItem.cardThemeId === 'string' ? docItem.cardThemeId : undefined,
          isPickMeActive: Boolean(docItem.isPickMeActive),
          activePickMeRound:
            docItem.isPickMeActive && docItem.activePickMeRound && typeof docItem.activePickMeRound === 'object'
              ? (docItem.activePickMeRound as PickMeRound)
              : null,
          activeFunGame: docItem.activeFunGame || null,
          activeFunGameLabel: docItem.activeFunGameLabel || null,
          lastActivityAtMs: Number(
            docItem.lastActivityAtMs ||
              (typeof docItem.updatedAt?.toMillis === 'function' ? docItem.updatedAt.toMillis() : 0) ||
              0
          ),
          chestState: docItem.chestState ? normalizeChestState(docItem.chestState) : undefined,
          joinedMembers: Array.isArray(docItem.joinedMembers)
            ? docItem.joinedMembers
                .filter((m: any) => m && m.id && !String(m.id).startsWith('u-'))
                .map(
                  (m: any) =>
                    ({
                      ...m,
                      id: String(m.id),
                      uniqueId: String(m.uniqueId || m.userId || ''),
                      name: String(m.name || 'Chatzo User'),
                      username: String(m.username || `user_${String(m.id).slice(0, 5)}`),
                      avatar: m.avatar || DEFAULT_AVATAR_DATA_URI,
                      level: Number(m.level || 1),
                      vipLevel: Number(m.vipLevel || 0),
                      vipTier: m.vipTier || 'none',
                    } as User)
                )
            : [],
        } as Room;
      });

      // Strictly enforce at most 1 personal room per user (never deduplicate Chatzo Official Chatroom)
      const uniqueHostRooms: Room[] = [];
      const seenHosts = new Set<string>();
      for (const r of mapped) {
        if (isChatzoOfficialChatroom(r)) {
          uniqueHostRooms.push(r);
          continue;
        }
        const hostId = r.host?.id || r.id;
        if (!seenHosts.has(hostId)) {
          seenHosts.add(hostId);
          uniqueHostRooms.push(r);
        }
      }

      if (!uniqueHostRooms.some((r) => isChatzoOfficialChatroom(r))) {
        uniqueHostRooms.unshift(
          buildDefaultChatzoOfficialRoom(isMainOfficialRoomAdmin(user) ? user : null)
        );
      }

      uniqueHostRooms.sort((a, b) => {
        const aOfficial = isChatzoOfficialChatroom(a);
        const bOfficial = isChatzoOfficialChatroom(b);
        if (aOfficial && !bOfficial) return -1;
        if (!aOfficial && bOfficial) return 1;
        if (a.isPinnedTop && !b.isPinnedTop) return -1;
        if (!a.isPinnedTop && b.isPinnedTop) return 1;
        return (b.onlineCount || 0) - (a.onlineCount || 0);
      });

      setRooms(uniqueHostRooms);
      setRoomFollowers((prevFollowers) => {
        const nextFollowers = { ...prevFollowers };
        for (const r of uniqueHostRooms) {
          if (Array.isArray(r.joinedMembers) && r.joinedMembers.length > 0) {
            const mergedMap = new Map<string, User>();
            for (const existingMember of nextFollowers[r.id] || []) {
              if (existingMember?.id) mergedMap.set(existingMember.id, existingMember);
            }
            for (const docMember of r.joinedMembers) {
              if (docMember?.id) mergedMap.set(docMember.id, docMember);
            }
            nextFollowers[r.id] = Array.from(mergedMap.values());
          }
        }
        return nextFollowers;
      });
    });

    return () => {
      window.clearInterval(periodicStaleSweepTimer);
      if (unsubscribeRooms) unsubscribeRooms();
    };
  }, [isAuthenticated, user?.id, user?.uniqueId]);

  // Real-time gift event deduplication, catalog hydration, and smooth full-screen animation queue
  const seenGiftEventIdsRef = useRef<Set<string>>(new Set());
  const giftAnimationQueueRef = useRef<ActiveGiftAnimation[]>([]);
  const activeGiftAnimationRef = useRef<ActiveGiftAnimation | null>(null);
  const activeGiftAnimationUpdatedAtRef = useRef<number>(0);
  const giftAnimationTimerRef = useRef<number | null>(null);
  const liveGiftsRef = useRef<ManagedGift[]>([]);

  const hydrateGiftForOverlay = (rawGift: any): GiftItem => {
    if (!rawGift) return rawGift;
    const gId = String(rawGift.id || '').trim();
    const catalogMatch =
      (gId && liveGiftsRef.current.find((g) => g.id === gId)) ||
      (gId && CP_GIFTS.find((g) => g.id === gId)) ||
      (gId && mockGifts.find((g) => g.id === gId));
    if (!catalogMatch) return rawGift as GiftItem;
    return {
      ...catalogMatch,
      ...rawGift,
      videoUrl: rawGift.videoUrl || (catalogMatch as any).videoUrl || '',
      animationUrl: rawGift.animationUrl || (catalogMatch as any).animationUrl || '',
      svgaUrl: rawGift.svgaUrl || (catalogMatch as any).svgaUrl || '',
      vapUrl: rawGift.vapUrl || (catalogMatch as any).vapUrl || '',
      pagUrl: rawGift.pagUrl || (catalogMatch as any).pagUrl || '',
      jsonUrl: rawGift.jsonUrl || (catalogMatch as any).jsonUrl || '',
      movUrl: rawGift.movUrl || (catalogMatch as any).movUrl || '',
      gifUrl: rawGift.gifUrl || (catalogMatch as any).gifUrl || '',
      webpUrl: rawGift.webpUrl || (catalogMatch as any).webpUrl || '',
      audioUrl: rawGift.audioUrl || (catalogMatch as any).audioUrl || '',
      soundUrl: rawGift.soundUrl || (catalogMatch as any).soundUrl || '',
      thumbnailUrl: rawGift.thumbnailUrl || (catalogMatch as any).thumbnailUrl || '',
      imageUrl: rawGift.imageUrl || (catalogMatch as any).imageUrl || '',
      assetType: rawGift.assetType || (catalogMatch as any).assetType || 'image',
      fullScreenEffect: Boolean(rawGift.fullScreenEffect ?? (catalogMatch as any).fullScreenEffect),
      stageOverlayEnabled: Boolean(
        rawGift.stageOverlayEnabled ?? (catalogMatch as any).stageOverlayEnabled
      ),
      displayMode:
        rawGift.displayMode ||
        (catalogMatch as any).displayMode ||
        (Boolean(rawGift.fullScreenEffect ?? (catalogMatch as any).fullScreenEffect)
          ? 'full_screen'
          : 'half_screen'),
      broadcastScope:
        rawGift.broadcastScope ||
        (catalogMatch as any).broadcastScope ||
        (Boolean(rawGift.globalBroadcast ?? (catalogMatch as any).globalBroadcast)
          ? 'global'
          : 'room_only'),
      durationMode: rawGift.durationMode || (catalogMatch as any).durationMode || 'auto',
      fadeInDuration: Number(
        rawGift.fadeInDuration ?? (catalogMatch as any).fadeInDuration ?? 300
      ),
      fadeOutDuration: Number(
        rawGift.fadeOutDuration ?? (catalogMatch as any).fadeOutDuration ?? 0.6
      ),
      animationDuration: Number(
        rawGift.animationDuration ?? (catalogMatch as any).animationDuration ?? (rawGift.duration ?? (catalogMatch as any).duration ?? 5)
      ),
      duration: Number(
        rawGift.duration ?? (catalogMatch as any).duration ?? rawGift.animationDuration ?? (catalogMatch as any).animationDuration ?? 5
      ),
      videoScale: Number(rawGift.videoScale ?? (catalogMatch as any).videoScale ?? 100),
      edgeFade: Number(rawGift.edgeFade ?? (catalogMatch as any).edgeFade ?? 50),
      cpOnly: Boolean(rawGift.cpOnly ?? (catalogMatch as any).cpOnly),
      removeBlackBg:
        typeof rawGift.removeBlackBg === 'boolean'
          ? rawGift.removeBlackBg
          : typeof (catalogMatch as any).removeBlackBg === 'boolean'
          ? (catalogMatch as any).removeBlackBg
          : undefined,
      transparentBg: Boolean(rawGift.transparentBg ?? (catalogMatch as any).transparentBg ?? true),
      blendMode: rawGift.blendMode || (catalogMatch as any).blendMode || 'normal',
      showSenderReceiverName:
        rawGift.showSenderReceiverName !== undefined
          ? Boolean(rawGift.showSenderReceiverName)
          : (catalogMatch as any).showSenderReceiverName !== undefined
          ? Boolean((catalogMatch as any).showSenderReceiverName)
          : true,
      senderReceiverConfig:
        rawGift.senderReceiverConfig || (catalogMatch as any).senderReceiverConfig,
      frameStyle: rawGift.frameStyle || (catalogMatch as any).frameStyle,
      autoCleanup:
        rawGift.autoCleanup !== undefined
          ? Boolean(rawGift.autoCleanup)
          : (catalogMatch as any).autoCleanup !== undefined
          ? Boolean((catalogMatch as any).autoCleanup)
          : true,
      showOnGiftWall:
        typeof rawGift.showOnGiftWall === 'boolean'
          ? rawGift.showOnGiftWall
          : (catalogMatch as any).showOnGiftWall,
      giftWallMinCoins: Number(
        rawGift.giftWallMinCoins ?? (catalogMatch as any).giftWallMinCoins ?? 0
      ),
      mediaType: rawGift.mediaType || (catalogMatch as any).mediaType,
      icon: rawGift.icon || (catalogMatch as any).icon || '',
      iconUrl: rawGift.iconUrl || (catalogMatch as any).iconUrl || '',
      animUrl:
        (rawGift as any).animUrl ||
        (catalogMatch as any).animUrl ||
        rawGift.animationUrl ||
        (catalogMatch as any).animationUrl ||
        '',
      diamonds: Number(
        (rawGift as any).diamonds ??
          (catalogMatch as any).diamonds ??
          rawGift.diamondPrice ??
          (catalogMatch as any).diamondPrice ??
          0
      ) || undefined,
      showInGlobalChatroom:
        typeof (rawGift as any).showInGlobalChatroom === 'boolean'
          ? (rawGift as any).showInGlobalChatroom
          : (catalogMatch as any).showInGlobalChatroom,
      durationMs: Number(rawGift.durationMs ?? (catalogMatch as any).durationMs ?? 0) || undefined,
      fadeEnabled:
        typeof rawGift.fadeEnabled === 'boolean'
          ? rawGift.fadeEnabled
          : (catalogMatch as any).fadeEnabled,
      fadeTop: rawGift.fadeTop ?? (catalogMatch as any).fadeTop,
      fadeBottom: rawGift.fadeBottom ?? (catalogMatch as any).fadeBottom,
      fadeLeft: rawGift.fadeLeft ?? (catalogMatch as any).fadeLeft,
      fadeRight: rawGift.fadeRight ?? (catalogMatch as any).fadeRight,
      lumaThreshold:
        (rawGift as any).lumaThreshold ?? (catalogMatch as any).lumaThreshold,
      lumaSoftness:
        (rawGift as any).lumaSoftness ?? (catalogMatch as any).lumaSoftness,
      bannerStyle: rawGift.bannerStyle || (catalogMatch as any).bannerStyle,
      comboWindowMs:
        Number(rawGift.comboWindowMs ?? (catalogMatch as any).comboWindowMs ?? 4000) || 4000,
      price: rawGift.price ?? (catalogMatch as any).price,
      createdBy: rawGift.createdBy || (catalogMatch as any).createdBy,
    } as GiftItem;
  };

  const scheduleActiveGiftTimer = (nextAnim: ActiveGiftAnimation) => {
    if (giftAnimationTimerRef.current) {
      window.clearTimeout(giftAnimationTimerRef.current);
      giftAnimationTimerRef.current = null;
    }
    const g = nextAnim.gift as any;
    const hasVideo = Boolean(
      g?.videoUrl ||
        g?.svgaUrl ||
        (g?.animationUrl &&
          (String(g.animationUrl).toLowerCase().includes('.mp4') ||
            String(g.animationUrl).toLowerCase().includes('.webm') ||
            String(g.animationUrl).toLowerCase().includes('.svga')))
    );
    const studioDurMs = Number(g?.durationMs || 0);
    const explicitAnimDur =
      studioDurMs > 0 ? studioDurMs / 1000 : Number(g?.animationDuration || 0);
    const rawDur = explicitAnimDur > 0 ? explicitAnimDur : Number(g?.duration || 0);
    const fadeOutSec = Math.max(0.2, Math.min(3.0, Number(g?.fadeOutDuration || 0.6)));
    const fadeOutExtraMs = Math.round(fadeOutSec * 1000) + 250;
    const targetSec = rawDur > 0 ? Math.min(hasVideo ? 24 : 15, rawDur) : hasVideo ? 16 : 3.5;
    const durationMs = Math.round(targetSec * 1000) + fadeOutExtraMs;
    giftAnimationTimerRef.current = window.setTimeout(() => {
      if (activeGiftAnimationRef.current?.id === nextAnim.id) {
        playNextQueuedGiftAnimation();
      }
    }, durationMs);
  };

  const playNextQueuedGiftAnimation = () => {
    if (giftAnimationTimerRef.current) {
      window.clearTimeout(giftAnimationTimerRef.current);
      giftAnimationTimerRef.current = null;
    }
    const nextAnim = giftAnimationQueueRef.current.shift() || null;
    activeGiftAnimationRef.current = nextAnim;
    activeGiftAnimationUpdatedAtRef.current = nextAnim ? Date.now() : 0;
    setActiveGiftAnimation(nextAnim);
    if (nextAnim) {
      scheduleActiveGiftTimer(nextAnim);
    }
  };

  const enqueueGiftAnimation = (anim: ActiveGiftAnimation) => {
    if (!anim || !anim.gift) return;
    const nowMs = Date.now();
    const active = activeGiftAnimationRef.current;
    const comboWindowMs = Math.max(
      1000,
      Math.min(15000, Number(anim.gift.comboWindowMs || 4000))
    );

    // Stack x1, x2, x5... if same sender -> receiver -> gift fires within comboWindowMs
    if (
      active &&
      active.senderId === anim.senderId &&
      active.receiverId === anim.receiverId &&
      active.gift?.id === anim.gift.id &&
      nowMs - activeGiftAnimationUpdatedAtRef.current <= comboWindowMs
    ) {
      const stacked: ActiveGiftAnimation = {
        ...active,
        combo: Math.max(1, Number(active.combo || 1)) + Math.max(1, Number(anim.combo || 1)),
        comboPulseKey: (active.comboPulseKey || 0) + 1,
      };
      activeGiftAnimationRef.current = stacked;
      activeGiftAnimationUpdatedAtRef.current = nowMs;
      setActiveGiftAnimation(stacked);
      scheduleActiveGiftTimer(stacked);
      return;
    }

    if (!active) {
      giftAnimationQueueRef.current.unshift(anim);
      playNextQueuedGiftAnimation();
    } else {
      // Cap queue size so rapid spam doesn't build an endless backlog
      if (giftAnimationQueueRef.current.length >= 6) {
        giftAnimationQueueRef.current.shift();
      }
      giftAnimationQueueRef.current.push(anim);
    }
  };

  // REAL-TIME ACTIVE ROOM LISTENERS (AUTHORITATIVE CLOUD FIRESTORE FOR SEATS, ENTRANCES, GIFTS & LIVE CHAT)
  // ZegoCloud Express Live Voice Engine is managed in `useZegoVoice`.
  useEffect(() => {
    if (!activeRoom?.id) return;
    const currentRoomId = activeRoom.id;
    const sessionEnteredAtMs = roomEnteredAtMsRef.current || Date.now();
    const selfEntryDocId = roomSelfEntryDocIdRef.current || '';
    let roomChatClearedAtMs = 0;
    let latestRawMessages: TimestampedRoomMessage[] = [];
    let hasReceivedInitialRoomSnap = false;
    let hasProcessedInitialMessagesSnap = false;
    const preExistingMessageIds = new Set<string>();
    let lastSeenEntranceId = '';
    let lastSeenExitId = '';
    let hasInitialGiftEventsSnap = false;

    const handleIncomingRoomGiftEvent = (giftEvt: any) => {
      if (!giftEvt || !giftEvt.id || typeof window === 'undefined') return;
      const eventId = String(giftEvt.id);
      if (seenGiftEventIdsRef.current.has(eventId)) return;
      seenGiftEventIdsRef.current.add(eventId);
      if (seenGiftEventIdsRef.current.size > 120) {
        const firstKey = seenGiftEventIdsRef.current.values().next().value;
        if (firstKey) seenGiftEventIdsRef.current.delete(firstKey);
      }

      const hydratedGift = hydrateGiftForOverlay(giftEvt.gift);
      const remoteCombo = Math.max(1, Number(giftEvt.combo || 1));

      // Dispatch seat-to-seat gift flight for remote room members
      if (giftEvt.senderId !== user.id) {
        window.dispatchEvent(
          new CustomEvent('chatzo-seat-gift-flight', {
            detail: {
              ...giftEvt,
              gift: hydratedGift,
              combo: remoteCombo,
            },
          })
        );

        if (
          hydratedGift &&
          (isLuxuryGift(hydratedGift, remoteCombo) || isComboRainGift(hydratedGift, remoteCombo))
        ) {
          enqueueGiftAnimation({
            id: `gift-anim-remote-${eventId}`,
            gift: hydratedGift,
            senderId: giftEvt.senderId || '',
            senderUniqueId: giftEvt.senderUniqueId || '',
            senderName: giftEvt.senderName || 'Member',
            senderAvatar: giftEvt.senderAvatar || '',
            senderFrame: giftEvt.senderFrame || '',
            receiverId: giftEvt.receiverId || '',
            receiverUniqueId: giftEvt.receiverUniqueId || '',
            receiverName: giftEvt.receiverName || 'Member',
            receiverAvatar: giftEvt.receiverAvatar || '',
            receiverFrame: giftEvt.receiverFrame || '',
            combo: remoteCombo,
            isFullScreen: true,
            showSenderReceiverName: Boolean(
              hydratedGift.showSenderReceiverName ||
                hydratedGift.cpOnly ||
                isGlobalTopBroadcastGift(hydratedGift)
            ),
          });
        }
      }
    };

    const applyFilteredMessages = () => {
      const filtered = filterAndCapRoomMessages(latestRawMessages, roomChatClearedAtMs);
      setRoomMessages(filtered);
    };

    const normalizeSeatArray = (rawList: any[], targetCapacity: number) => {
      const mapped = rawList.map((s: any, idx: number) => {
        const hasFlatUid = Boolean(s?.uid && typeof s.uid === 'string');
        const baseUser = s?.user && typeof s.user === 'object' ? s.user : null;
        const rawUser = baseUser
          ? {
              ...baseUser,
              id: baseUser.id || s.uid || 'anonymous',
              uniqueId: baseUser.uniqueId || s.userId || s.uniqueId || '',
              name: baseUser.name || s.name || 'Chatzo User',
              avatar: baseUser.avatar || s.avatar || '',
              avatarFrame: baseUser.avatarFrame || baseUser.activeAvatarFrame || s.avatarFrame || '',
              equippedBadge: baseUser.equippedBadge || s.badge || '',
            }
          : hasFlatUid
          ? {
              id: s.uid,
              uniqueId: s.userId || s.uniqueId || '',
              name: s.name || 'Chatzo User',
              username: s.username || s.name || 'speaker',
              avatar: s.avatar || '',
              avatarFrame: s.avatarFrame || '',
              equippedBadge: s.badge || '',
              level: Number(s.level || 1),
              vipTier: s.vipTier || 'none',
              badges: Array.isArray(s.badges) ? s.badges : [],
            }
          : null;
        const serializedUser = rawUser
          ? (serializeUserForSeat(rawUser as User) as unknown as User)
          : null;
        return {
          index: idx,
          user: serializedUser,
          uid: serializedUser?.id ?? null,
          userId: serializedUser?.uniqueId ?? null,
          name: serializedUser?.name ?? null,
          avatar: serializedUser?.avatar ?? null,
          avatarFrame:
            serializedUser?.avatarFrame || serializedUser?.activeAvatarFrame || null,
          badge: serializedUser?.equippedBadge || null,
          isMuted: serializedUser ? Boolean(s?.isMuted) : false,
          isSpeaking: serializedUser ? Boolean(s?.isSpeaking && !s?.isMuted) : false,
          occupiedAt:
            serializedUser && typeof s?.occupiedAt === 'number' ? s.occupiedAt : null,
          isLocked: Boolean(s?.isLocked || s?.locked),
          charisma: Number(s?.charisma || 0),
          charismaContributors: sanitizeCharismaContributors(s?.charismaContributors),
        };
      });

      while (mapped.length < targetCapacity) {
        mapped.push({
          index: mapped.length,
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
          isLocked: false,
          charisma: 0,
          charismaContributors: [],
        });
      }
      return mapped;
    };

    // 1. Live Room Document Listener (Firestore: Seats, Mic Status, Entrances, Chat Clear, Gifts)
    const roomDocRef = doc(db, 'rooms', currentRoomId);
    const unsubscribeRoom = onSnapshot(
      roomDocRef,
      (docSnap) => {
        if (activeRoomIdRef.current !== currentRoomId) return;
        if (docSnap.exists()) {
          const data = docSnap.data();

          // Real-time kick/ban enforcement
          const myBanExpiry = Number(data?.bannedUsers?.[user.id] || 0);
          if (myBanExpiry > Date.now() && data?.host?.id !== user.id) {
            const minsLeft = Math.max(1, Math.ceil((myBanExpiry - Date.now()) / 60000));
            showToast(`🚫 You were removed from this room (${minsLeft} min cooldown)`, 'error');
            leaveRoom();
            return;
          }

          // Instant chat clear sync across all connected users + 1h post-close auto-clean guard
          const docClearedAt = Number(data.chatClearedAt || 0);
          if (docClearedAt > roomChatClearedAtMs) {
            roomChatClearedAtMs = docClearedAt;
            applyFilteredMessages();
          }
          const docClosedAtMs = Number(data.closedAtMs || 0);
          if (docClosedAtMs > 0 && Date.now() - docClosedAtMs >= ROOM_CLOSE_MESSAGE_TTL_MS) {
            const purgeThreshold = Date.now() - 500;
            if (purgeThreshold > roomChatClearedAtMs) {
              roomChatClearedAtMs = purgeThreshold;
              applyFilteredMessages();
            }
          }

          const isOfficialChatroomDoc =
            currentRoomId === CHATZO_OFFICIAL_ROOM_ID || Boolean(data.isOfficialChatroom);
          const livePoints = getSafeRoomPoints(data);
          const liveProgress = calculateRoomLevelProgress(livePoints);
          const storedLiveLevel = clampRoomLevel(Number(data.level ?? data.roomLevel ?? 0) || 0);
          const liveLevel = Math.max(storedLiveLevel, liveProgress.currentLevel);
          const liveExp = livePoints;
          const liveNextLevelExp = liveProgress.nextLevelPoints;
          const liveDailyStats = normalizeRoomDailyStats(data.dailyRoomStats);
          const liveCapacity = resolveConsistentSeatCapacity({
            roomId: currentRoomId,
            roomPoints: livePoints,
            roomLevel: liveLevel,
            storedSeatCapacity: Number(data.seatCapacity || 0),
            isOfficialChatroom: isOfficialChatroomDoc,
            isOfficialOffice: Boolean(data.isOfficialOffice),
            highestOccupiedSeatIndex: getHighestOccupiedSeatIndex(
              Array.isArray(data.seats) ? data.seats : []
            ),
          });

          if (Array.isArray(data.roomAdmins)) {
            const adminIds = Array.from(
              new Set(data.roomAdmins.flatMap((a: any) => extractRoomAdminEntryIds(a)))
            );
            setRoomAdmins((prevAdmins) => ({
              ...prevAdmins,
              [currentRoomId]: adminIds,
            }));
          }

          // Cache host & current user profiles for instant seat fallback hydration
          if (data.host && typeof data.host === 'object') {
            cacheProfileEntry(seatProfileCacheRef.current, data.host);
          }
          cacheProfileEntry(seatProfileCacheRef.current, latestUserLiveRef.current);

          // Honor explicit room exit events immediately before merging seats so departed users clear cleanly
          const incomingExit = data.lastExit;
          if (
            hasReceivedInitialRoomSnap &&
            incomingExit &&
            incomingExit.id &&
            incomingExit.id !== lastSeenExitId &&
            incomingExit.user?.id &&
            incomingExit.user.id !== user.id
          ) {
            markSeatExplicitlyVacated(incomingExit.user.id, incomingExit.user.uniqueId);
          }

          const hasIncomingSeats = Boolean(
            data.seats && (Array.isArray(data.seats) || typeof data.seats === 'object')
          );
          const activeZegoKeys = buildActiveZegoStreamKeys();
          const withinSwitchGrace = Date.now() - lastSeatSwitchAtRef.current <= 2500;
          const isSelfActivelyStreaming =
            isLocalStreamPublishingRef.current || isMicOnLiveRef.current;

          let mergedSeatsSnapshot: Seat[] | null = null;

          if (typeof data.isPickMeActive === 'boolean') {
            setIsPickMeMode(data.isPickMeActive);
            if (data.isPickMeActive) {
              const incomingRawRound =
                data.activePickMeRound && typeof data.activePickMeRound === 'object'
                  ? (data.activePickMeRound as PickMeRound)
                  : null;
              if (incomingRawRound && incomingRawRound.id) {
                const normalizedRound: PickMeRound = {
                  ...incomingRawRound,
                  roomId: incomingRawRound.roomId || currentRoomId,
                  hostId: incomingRawRound.hostId || data.host?.id || '',
                  status: incomingRawRound.status || 'active',
                  startTime: Number(incomingRawRound.startTime) || Date.now(),
                  selections:
                    incomingRawRound.selections && typeof incomingRawRound.selections === 'object'
                      ? incomingRawRound.selections
                      : {},
                  matches: Array.isArray(incomingRawRound.matches) ? incomingRawRound.matches : [],
                  matchedUserIds: Array.isArray(incomingRawRound.matchedUserIds)
                    ? incomingRawRound.matchedUserIds
                    : [],
                };
                setActivePickMeRound(normalizedRound);
                const incomingMatch = normalizedRound.activeMatchAnnouncement || null;
                if (
                  incomingMatch?.id &&
                  incomingMatch.id !== lastShownPickMeMatchIdRef.current
                ) {
                  lastShownPickMeMatchIdRef.current = incomingMatch.id;
                  setActiveMatchAnnouncement(incomingMatch);
                }
              } else {
                // Legacy/incomplete activation: auto-bootstrap active round so users can pick immediately
                setActivePickMeRound((prevRound) =>
                  prevRound && prevRound.roomId === currentRoomId && prevRound.status === 'active'
                    ? prevRound
                    : {
                        id: `round-${currentRoomId}`,
                        roomId: currentRoomId,
                        hostId: data.host?.id || '',
                        status: 'active',
                        startTime: Date.now(),
                        selections: {},
                        matches: [],
                        matchedUserIds: [],
                        activeMatchAnnouncement: null,
                      }
                );
              }
            } else {
              setActivePickMeRound(null);
              setActiveMatchAnnouncement(null);
              lastShownPickMeMatchIdRef.current = null;
            }
          }

          setActiveRoom((prev) => {
            if (!prev || prev.id !== currentRoomId || activeRoomIdRef.current !== currentRoomId) return prev;
            const safeHost =
              data.host && data.host.id
                ? ({ ...prev.host, ...data.host } as User)
                : prev.host;

            const safeCapacity = resolveConsistentSeatCapacity({
              roomId: currentRoomId,
              roomPoints: livePoints,
              roomLevel: liveLevel,
              storedSeatCapacity: Math.max(Number(data.seatCapacity || 0), liveCapacity),
              isOfficialChatroom: isOfficialChatroomDoc,
              isOfficialOffice: isOfficialChatroomDoc
                ? false
                : Boolean(data.isOfficialOffice || prev.isOfficialOffice),
              highestOccupiedSeatIndex: Math.max(
                getHighestOccupiedSeatIndex(Array.isArray(data.seats) ? data.seats : []),
                getHighestOccupiedSeatIndex(prev.seats)
              ),
            });

            const nextSeats = hasIncomingSeats
              ? mergeSeatsSafely({
                  incomingRawSeats: data.seats,
                  previousSeats: prev.seats || [],
                  capacity: safeCapacity,
                  activeZegoStreamKeys: activeZegoKeys,
                  activeRemotePeers: activeRemotePeersRef.current,
                  explicitlyVacated: explicitlyVacatedRef.current,
                  lastKnownSeatByUser: lastKnownSeatByUserRef.current,
                  profileCache: seatProfileCacheRef.current,
                  selfGuard: {
                    userId: latestUserLiveRef.current.id,
                    uniqueId: latestUserLiveRef.current.uniqueId,
                    seatIndex: mySeatIndexLiveRef.current,
                    isPublishingOrMicActive: isSelfActivelyStreaming,
                    withinSwitchGraceWindow: withinSwitchGrace,
                    selfUser: latestUserLiveRef.current,
                  },
                  serializeUser: serializeUserForSeat,
                  sanitizeContributors: sanitizeCharismaContributors,
                })
              : normalizeSeatArray(prev.seats || [], safeCapacity);

            mergedSeatsSnapshot = nextSeats;

            const monotonicPoints = Math.max(getSafeRoomPoints(prev), liveExp);
            const monotonicProgress = calculateRoomLevelProgress(monotonicPoints);
            const monotonicLevel = Math.max(
              clampRoomLevel(Number(prev.level ?? prev.roomLevel ?? 0) || 0),
              liveLevel,
              monotonicProgress.currentLevel
            );

            return {
              ...prev,
              title: String(data.title || data.name || data.roomName || '').trim() || prev.title,
              host: safeHost,
              seats: nextSeats,
              level: monotonicLevel,
              roomLevel: monotonicLevel,
              exp: monotonicPoints,
              roomPoints: monotonicPoints,
              nextLevelExp: monotonicProgress.nextLevelPoints,
              roomLevelResetV1: true,
              dailyRoomStats: liveDailyStats,
              seatCapacity: safeCapacity,
              onlineCount: typeof data.onlineCount === 'number' ? data.onlineCount : prev.onlineCount,
              theme: data.theme || data.bgTheme || prev.theme,
              wallpaper: data.wallpaper !== undefined ? data.wallpaper : prev.wallpaper,
              backgroundTemplate: data.backgroundTemplate || prev.backgroundTemplate,
              pinnedMessage: data.pinnedMessage !== undefined ? data.pinnedMessage : prev.pinnedMessage,
              mutedUsers: Array.isArray(data.mutedUsers) ? data.mutedUsers : (prev.mutedUsers || []),
              roomAdmins: Array.isArray(data.roomAdmins) ? data.roomAdmins : (prev.roomAdmins || []),
              adminOnlyMusic:
                data.adminOnlyMusic !== undefined
                  ? Boolean(data.adminOnlyMusic)
                  : prev.adminOnlyMusic,
              seatMode: data.seatMode || prev.seatMode,
              autoMuteOnSeat:
                data.autoMuteOnSeat !== undefined
                  ? Boolean(data.autoMuteOnSeat)
                  : prev.autoMuteOnSeat,
              lockMode: data.lockMode || prev.lockMode,
              lockPassword:
                data.lockPassword !== undefined ? data.lockPassword : prev.lockPassword,
              isOfficialChatroom: isOfficialChatroomDoc,
              isOfficialOffice: isOfficialChatroomDoc ? false : Boolean(data.isOfficialOffice || prev.isOfficialOffice),
              isPinnedTop: isOfficialChatroomDoc ? true : Boolean(data.isPinnedTop || prev.isPinnedTop),
              isCharismaVisible:
                data.isCharismaVisible !== undefined
                  ? Boolean(data.isCharismaVisible)
                  : prev.isCharismaVisible ?? true,
              cardThemeId:
                data.cardThemeId !== undefined ? data.cardThemeId : prev.cardThemeId,
              isPickMeActive:
                typeof data.isPickMeActive === 'boolean'
                  ? data.isPickMeActive
                  : prev.isPickMeActive,
              activePickMeRound:
                data.isPickMeActive === false
                  ? null
                  : data.activePickMeRound && typeof data.activePickMeRound === 'object'
                  ? (data.activePickMeRound as PickMeRound)
                  : prev.activePickMeRound,
              activeFunGame:
                data.activeFunGame !== undefined ? data.activeFunGame : prev.activeFunGame,
              activeFunGameLabel:
                data.activeFunGameLabel !== undefined
                  ? data.activeFunGameLabel
                  : prev.activeFunGameLabel,
              lastActivityAtMs: Number(
                data.lastActivityAtMs ||
                  (typeof data.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : 0) ||
                  prev.lastActivityAtMs ||
                  0
              ),
              chestState: data.chestState ? normalizeChestState(data.chestState) : prev.chestState,
              joinedMembers: Array.isArray(data.joinedMembers)
                ? data.joinedMembers
                    .filter((m: any) => m && m.id && !String(m.id).startsWith('u-'))
                    .map(
                      (m: any) =>
                        ({
                          ...m,
                          id: String(m.id),
                          uniqueId: String(m.uniqueId || m.userId || ''),
                          name: String(m.name || 'Chatzo User'),
                          username: String(m.username || `user_${String(m.id).slice(0, 5)}`),
                          avatar: m.avatar || DEFAULT_AVATAR_DATA_URI,
                          level: Number(m.level || 1),
                          vipLevel: Number(m.vipLevel || 0),
                          vipTier: m.vipTier || 'none',
                        } as User)
                    )
                : prev.joinedMembers || [],
            };
          });

          const incomingLiveTitle = String(data.title || data.name || data.roomName || '').trim();
          setRooms((prevRooms) =>
            prevRooms.map((r) =>
              r.id === currentRoomId
                ? {
                    ...r,
                    title: incomingLiveTitle || r.title,
                    level: liveLevel,
                    roomLevel: liveLevel,
                    exp: liveExp,
                    roomPoints: liveExp,
                    nextLevelExp: liveNextLevelExp,
                    seatCapacity: Math.max(Number(r.seatCapacity || 0), liveCapacity),
                  }
                : r
            )
          );

          if (Array.isArray(data.joinedMembers)) {
            const syncedJoined = data.joinedMembers
              .filter((m: any) => m && m.id && !String(m.id).startsWith('u-'))
              .map(
                (m: any) =>
                  ({
                    ...m,
                    id: String(m.id),
                    uniqueId: String(m.uniqueId || m.userId || ''),
                    name: String(m.name || 'Chatzo User'),
                    username: String(m.username || `user_${String(m.id).slice(0, 5)}`),
                    avatar: m.avatar || DEFAULT_AVATAR_DATA_URI,
                    level: Number(m.level || 1),
                    vipLevel: Number(m.vipLevel || 0),
                    vipTier: m.vipTier || 'none',
                  } as User)
              );
            setRoomFollowers((prevFollowers) => ({
              ...prevFollowers,
              [currentRoomId]: syncedJoined,
            }));
          }

          if (hasIncomingSeats && !withinSwitchGrace) {
            const rawDocSeats = Array.isArray(data.seats) ? data.seats : [];
            const rawMyIdx = rawDocSeats.findIndex((s: any) =>
              isSeatMatchingUser(s, user.id, user.uniqueId)
            );
            const mergedMyIdx = mergedSeatsSnapshot
              ? (mergedSeatsSnapshot as Seat[]).findIndex((s: any) =>
                  isSeatMatchingUser(s, user.id, user.uniqueId)
                )
              : rawMyIdx;

            const selfVacatedRec =
              explicitlyVacatedRef.current.get(user.id) ||
              (user.uniqueId ? explicitlyVacatedRef.current.get(user.uniqueId) : undefined);
            const wasExplicitlyVacated = Boolean(
              selfVacatedRec && Date.now() - selfVacatedRec.atMs <= 12_000
            );

            if (mergedMyIdx !== -1) {
              setMySeatIndex(mergedMyIdx);
              if (rawMyIdx !== -1) {
                myMicMutedRef.current = Boolean(rawDocSeats[rawMyIdx]?.isMuted);
              } else if (
                isSelfActivelyStreaming &&
                !wasExplicitlyVacated &&
                Date.now() - lastSelfSeatHealAtRef.current > 4000
              ) {
                // Self is actively publishing ZegoCloud voice without explicit leave/kick,
                // yet Firestore momentarily dropped self's slot -> self-heal slot atomically if still open!
                lastSelfSeatHealAtRef.current = Date.now();
                const healSlotIdx = mergedMyIdx;
                const healUserPayload = serializeUserForSeat(latestUserLiveRef.current);
                runTransaction(db, async (tx) => {
                  const snap = await tx.get(roomDocRef);
                  if (!snap.exists()) return;
                  const sData = snap.data();
                  const curSeats: any[] = Array.isArray(sData.seats) ? [...sData.seats] : [];
                  const alreadyInDoc = curSeats.some((s) =>
                    isSeatMatchingUser(s, user.id, user.uniqueId)
                  );
                  if (alreadyInDoc) return;
                  while (curSeats.length <= healSlotIdx) {
                    curSeats.push(buildFirestoreSeatSlot(curSeats.length, null));
                  }
                  const target = curSeats[healSlotIdx];
                  if (resolveSeatIdentity(target).occupantId || target?.isLocked) return;
                  curSeats[healSlotIdx] = buildFirestoreSeatSlot(healSlotIdx, healUserPayload, {
                    isMuted: Boolean(myMicMutedRef.current),
                    isSpeaking: false,
                    occupiedAt: Date.now(),
                    isLocked: false,
                    charisma: Number(target?.charisma || 0),
                    charismaContributors: target?.charismaContributors,
                  });
                  tx.update(
                    roomDocRef,
                    sanitizeFirestoreObject({
                      seats: curSeats,
                      updatedAt: serverTimestamp(),
                    })
                  );
                }).catch(() => {});
              }
            } else if (!isSelfActivelyStreaming || wasExplicitlyVacated) {
              setMySeatIndex(null);
            }
          }

          // Broadcast real-time room entrance to EVERY user in the room (VIP overlay + live entry banner)
          const remoteEntrance = data.lastEntrance;
          if (remoteEntrance && remoteEntrance.id && remoteEntrance.user?.id) {
            if (!hasReceivedInitialRoomSnap) {
              // Record existing entrance ID on initial snapshot so stale previous entrances don't replay
              lastSeenEntranceId = remoteEntrance.id;
            } else if (remoteEntrance.id !== lastSeenEntranceId) {
              lastSeenEntranceId = remoteEntrance.id;
              if (remoteEntrance.user.id !== user.id) {
                const enteringUser = remoteEntrance.user as User;
                triggerVipEntrance(enteringUser, {
                  id: currentRoomId,
                  title: data.title || 'Party Room',
                } as Room);
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(
                    new CustomEvent('chatzo-room-entry-notice', {
                      detail: {
                        id: remoteEntrance.id,
                        roomId: currentRoomId,
                        user: enteringUser,
                        timestamp: Date.now(),
                      },
                    })
                  );
                }
              }
            }
          }
          // Broadcast real-time room exit to EVERY user in the room
          const remoteExit = data.lastExit;
          if (remoteExit && remoteExit.id && remoteExit.user?.id) {
            if (!hasReceivedInitialRoomSnap) {
              lastSeenExitId = remoteExit.id;
            } else if (remoteExit.id !== lastSeenExitId) {
              lastSeenExitId = remoteExit.id;
              if (remoteExit.user.id !== user.id && typeof window !== 'undefined') {
                window.dispatchEvent(
                  new CustomEvent('chatzo-room-exit-notice', {
                    detail: {
                      id: remoteExit.id,
                      roomId: currentRoomId,
                      user: remoteExit.user as User,
                      timestamp: Date.now(),
                    },
                  })
                );
              }
            }
          }

          // Fallback room-doc gift trigger (clock-skew free: only fires for updates after initial room snapshot)
          if (data.lastGiftFlight && data.lastGiftFlight.id) {
            if (!hasReceivedInitialRoomSnap) {
              seenGiftEventIdsRef.current.add(String(data.lastGiftFlight.id));
            } else {
              handleIncomingRoomGiftEvent(data.lastGiftFlight);
            }
          }

          hasReceivedInitialRoomSnap = true;
        }
      },
      (error) => {
        console.warn('Live room onSnapshot error:', error);
      }
    );

    // 2. Real-Time Firestore In-Room Chat Stream ordered by serverTimestamp `createdAt`
    // New entrants ALWAYS get a clean message feed (zero past messages, even on 1-second exit/re-enter),
    // while active users currently in the room receive all real-time chat, emojis, gifts, and entrant notices.
    const messagesRef = collection(db, 'rooms', currentRoomId, 'messages');
    const qMessages = query(messagesRef, orderBy('createdAt', 'desc'), limit(30));

    const unsubscribeMessages = onSnapshot(
      qMessages,
      (snapshot) => {
        if (activeRoomIdRef.current !== currentRoomId) return;

        // On the very first snapshot of this join session, mark EVERY pre-existing message doc
        // (except this user's own current entry notice) as ignored so zero past messages ever appear.
        if (!hasProcessedInitialMessagesSnap) {
          hasProcessedInitialMessagesSnap = true;
          snapshot.docs.forEach((docSnap) => {
            if (selfEntryDocId && docSnap.id === selfEntryDocId) return;
            preExistingMessageIds.add(docSnap.id);
          });
        }

        const msgs: TimestampedRoomMessage[] = [];
        const rawAllForPrune: TimestampedRoomMessage[] = [];

        snapshot.forEach((docSnap) => {
          const d = docSnap.data({ serverTimestamps: 'estimate' });
          const resolvedTimeMs =
            typeof d.createdAt?.toMillis === 'function'
              ? d.createdAt.toMillis()
              : typeof d.createdTimeMs === 'number'
              ? d.createdTimeMs
              : Date.now();
          const clientMs = typeof d.createdTimeMs === 'number' ? d.createdTimeMs : undefined;

          const parsedMsg: TimestampedRoomMessage = {
            id: docSnap.id,
            userId: d.userId,
            userName: d.userName,
            userAvatar: d.userAvatar,
            avatarFrame: d.avatarFrame,
            equippedBadge: d.equippedBadge,
            wornMedals: Array.isArray(d.wornMedals) ? d.wornMedals : undefined,
            chatBubble: typeof d.chatBubble === 'string' && d.chatBubble.trim() ? d.chatBubble.trim() : undefined,
            tournamentTeamName: typeof d.tournamentTeamName === 'string' && d.tournamentTeamName.trim() ? d.tournamentTeamName.trim() : undefined,
            tournamentTeamRank: typeof d.tournamentTeamRank === 'number' && d.tournamentTeamRank > 0 ? d.tournamentTeamRank : undefined,
            vipTier: d.vipTier || 'none',
            vipLevel: typeof d.vipLevel === 'number' ? d.vipLevel : 0,
            uniqueId: d.uniqueId,
            userRole: d.userRole,
            type: d.type || 'chat',
            text: d.text || '',
            timestamp: d.timestamp || 'Now',
            emojiDetails: d.emojiDetails,
            giftDetails: d.giftDetails,
            createdTimeMs: resolvedTimeMs,
            clientCreatedTimeMs: clientMs,
            isLatestEntryNotice: Boolean(d.isLatestEntryNotice),
          };
          rawAllForPrune.push(parsedMsg);

          // Skip all messages that existed before this user entered the room
          if (preExistingMessageIds.has(docSnap.id)) {
            return;
          }
          const isSelfCurrentEntry = Boolean(selfEntryDocId && docSnap.id === selfEntryDocId);
          if (
            !isSelfCurrentEntry &&
            typeof clientMs === 'number' &&
            clientMs > 0 &&
            clientMs < sessionEnteredAtMs - 1000
          ) {
            return;
          }

          msgs.push(parsedMsg);
        });

        msgs.reverse();

        // Keep this user's own "[DP] Name entered the room" visible with 0ms flicker while Firestore commits it
        const selfOpt = roomSelfEntryMsgRef.current;
        if (
          selfOpt &&
          selfEntryDocId &&
          selfOpt.id === selfEntryDocId &&
          !msgs.some((m) => m.id === selfEntryDocId) &&
          (roomChatClearedAtMs === 0 || sessionEnteredAtMs >= roomChatClearedAtMs)
        ) {
          msgs.unshift(selfOpt);
        }

        latestRawMessages = msgs;
        applyFilteredMessages();

        // Automatically prune legacy leave/seat-change notices and messages beyond the latest 20
        if (needsRoomMessagePruning(rawAllForPrune)) {
          pruneRoomMessagesToLimit(currentRoomId).catch(() => {});
        }
      },
      (error) => {
        console.warn('Live messages onSnapshot error:', error);
      }
    );

    // 3. Dedicated Real-Time Gift Events Stream (zero clock-skew, never overwritten by rapid combos)
    const giftEventsRef = collection(db, 'rooms', currentRoomId, 'gift_events');
    const qGiftEvents = query(giftEventsRef, orderBy('createdAt', 'desc'), limit(20));
    const unsubscribeGiftEvents = onSnapshot(
      qGiftEvents,
      (snapshot) => {
        if (activeRoomIdRef.current !== currentRoomId) return;
        if (!hasInitialGiftEventsSnap) {
          hasInitialGiftEventsSnap = true;
          snapshot.docs.forEach((docSnap) => {
            const d = docSnap.data();
            if (d?.id) seenGiftEventIdsRef.current.add(String(d.id));
            seenGiftEventIdsRef.current.add(docSnap.id);
          });
          return;
        }
        snapshot.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const d = change.doc.data({ serverTimestamps: 'estimate' });
          if (!d) return;
          handleIncomingRoomGiftEvent({
            ...d,
            id: d.id || change.doc.id,
          });
        });
      },
      (error) => {
        console.warn('Live gift_events onSnapshot error:', error);
      }
    );

    return () => {
      unsubscribeRoom();
      unsubscribeMessages();
      unsubscribeGiftEvents();
      preExistingMessageIds.clear();
      latestRawMessages = [];
      seenGiftEventIdsRef.current.clear();
    };
  }, [activeRoom?.id, user.id, roomSessionNonce]);

  // Auto-compress oversized base64 profile avatars (>24KB) once to a crisp 160x160 JPEG (~6-10KB)
  // so user avatars display cleanly on seats, chat, and headers without bloating Firestore room docs.
  const compressedAvatarUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      !isAuthenticated ||
      !user?.id ||
      typeof user.avatar !== 'string' ||
      !user.avatar.startsWith('data:image/') ||
      user.avatar.length <= 24000
    ) {
      return;
    }
    const avatarKey = `${user.id}:${user.avatar.length}`;
    if (compressedAvatarUidRef.current === avatarKey) return;
    compressedAvatarUidRef.current = avatarKey;

    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      try {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minDim = Math.min(img.naturalWidth || size, img.naturalHeight || size);
        const sx = Math.max(0, Math.floor(((img.naturalWidth || size) - minDim) / 2));
        const sy = Math.max(0, Math.floor(((img.naturalHeight || size) - minDim) / 2));
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        const compactDataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (!compactDataUrl || compactDataUrl.length >= user.avatar.length) return;

        setUser((prev) => (prev.id === user.id ? { ...prev, avatar: compactDataUrl } : prev));
        setDoc(
          doc(db, 'users', user.id),
          { avatar: compactDataUrl, updatedAt: serverTimestamp() },
          { merge: true }
        ).catch(() => {});
        const roomId = activeRoomIdRef.current;
        if (roomId) {
          setDoc(
            doc(db, 'rooms', roomId, 'members', user.id),
            { avatar: compactDataUrl, updatedAt: serverTimestamp() },
            { merge: true }
          ).catch(() => {});
        }
      } catch {
        // Ignore canvas compression failure on restricted images
      }
    };
    img.src = user.avatar;
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user?.id, user?.avatar]);

  const [currentScreen, setCurrentScreenState] = useState<ActiveScreen>('home');
  const [mainTab, setMainTabState] = useState<MainNavigationTab>('home');
  const [screenHistory, setScreenHistory] = useState<ActiveScreen[]>(['home']);
  const [portalMode, setPortalModeState] = useState<AppPortalMode>('user');
  const [isModeGuideOpen, setIsModeGuideOpen] = useState<boolean>(false);
  const [followedRoomIds, setFollowedRoomIds] = useState<string[]>([]);
  const [isRoomDetailOpen, setIsRoomDetailOpen] = useState<boolean>(false);
  const [isAvatarCustomizationOpen, setIsAvatarCustomizationOpen] = useState<boolean>(false);
  const [emojiMode, setEmojiMode] = useState<EmojiMode>('seat');
  const [activeSeatEmojis, setActiveSeatEmojis] = useState<ActiveSeatEmoji[]>([]);
  const [activeFloatingEmoji, setActiveFloatingEmoji] = useState<any>(null);
  const [activeGiftAnimation, setActiveGiftAnimation] = useState<ActiveGiftAnimation | null>(null);
  const [activeRocketEvent, setActiveRocketEvent] = useState<RocketLaunchEvent | null>(null);
  const [isRocketModalOpen, setIsRocketModalOpen] = useState<boolean>(false);

  const [vipLevelUpData, setVipLevelUpData] = useState<VipLevelUpData | null>(null);
  const [isVipPrivilegeCenterOpen, setIsVipPrivilegeCenterOpen] = useState<boolean>(false);

  const dismissVipLevelUp = () => setVipLevelUpData(null);
  const openVipPrivilegeCenter = () => {
    soundEngine.playClick();
    setIsVipPrivilegeCenterOpen(true);
  };

  const [isRocketFutureOpen, setIsRocketFutureOpen] = useState<boolean>(false);
  const [rocketGiftingCoins, setRocketGiftingCoins] = useState<number>(65000);
  const activeRocketTier: RocketTier = useMemo(() => {
    if (rocketGiftingCoins < 200000) return 1;
    if (rocketGiftingCoins < 500000) return 2;
    if (rocketGiftingCoins < 1000000) return 3;
    if (rocketGiftingCoins < 2500000) return 4;
    return 5;
  }, [rocketGiftingCoins]);

  const nextRocketTierTarget = useMemo(() => {
    if (rocketGiftingCoins < 200000) return 200000;
    if (rocketGiftingCoins < 500000) return 500000;
    if (rocketGiftingCoins < 1000000) return 1000000;
    if (rocketGiftingCoins < 2500000) return 2500000;
    return 5000000;
  }, [rocketGiftingCoins]);

  const [rocketFuelPercent, setRocketFuelPercent] = useState<number>(33);
  const [topRocketSender, setTopRocketSender] = useState<any>({
    id: user.id || 'u-me',
    name: user.name || 'Ali',
    avatar: user.avatar,
    vipTier: user.vipTier || 'SVIP',
    coinsContributed: 65000,
  });

  const addRocketGiftingCoins = (coins: number) => setRocketGiftingCoins((prev) => prev + coins);
  const addRocketFuel = (percent: number) => setRocketFuelPercent((prev) => Math.min(100, Math.max(0, prev + percent)));

  const [activeLuckyBagEvent, setActiveLuckyBagEvent] = useState<LuckyBagEvent | null>(null);
  const [latestLuckyBagGrab, setLatestLuckyBagGrab] = useState<LuckyBagGrabNotice | null>(null);
  const [isLuckyBagModalOpen, setIsLuckyBagModalOpen] = useState<boolean>(false);
  const [luckyBagModalMode, setLuckyBagModalMode] = useState<'send' | 'claim'>('claim');
  const [rocketPoints, setRocketPoints] = useState<number>(7500);
  const [rocketLevel, setRocketLevel] = useState<number>(4);
  const [rocketRank, setRocketRank] = useState<number>(4);
  const [roomRocketPoints, setRoomRocketPoints] = useState<number>(18500);
  const [rocketLeaderboard, setRocketLeaderboard] = useState<RocketKingPlayer[]>([]);
  const [rocketRecords, setRocketRecords] = useState<RocketRecord[]>([]);
  const [rocketBroadcast, setRocketBroadcast] = useState<any>(null);
  const [globalRocketLeaderboard, setGlobalRocketLeaderboard] = useState<RocketGlobalLeaderboardEntry[]>([]);
  const [globalRocketNotifications, setGlobalRocketNotifications] = useState<RocketGlobalNotification[]>([]);
  const [isRocketStoryboardOpen, setIsRocketStoryboardOpen] = useState<boolean>(false);

  const dismissGlobalRocketNotification = (id: string) => {
    setGlobalRocketNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const [cpLevel, setCpLevel] = useState<number>(0);
  const [cpPoints, setCpPoints] = useState<number>(0);
  const [cpDays, setCpDays] = useState<number>(0);
  const [cpPartnerName, setCpPartnerName] = useState<string>('');
  const [cpPartnerAvatar, setCpPartnerAvatar] = useState<string>('');
  const [equippedCpFrame, setEquippedCpFrame] = useState<string>('');
  const [equippedCpEffect, setEquippedCpEffect] = useState<string>('');
  const [ownedCpItemIds, setOwnedCpItemIds] = useState<string[]>([]);
  const [activeCpAnimation, setActiveCpAnimation] = useState<CpChatroomEvent | null>(null);
  const [isCpProfileOpen, setIsCpProfileOpen] = useState<boolean>(false);
  const [isCpStoreOpen, setIsCpStoreOpen] = useState<boolean>(false);
  const [isCpGiftModalOpen, setIsCpGiftModalOpen] = useState<boolean>(false);

  // Sync CP state strictly from the real logged-in user's Firestore profile (never fake defaults)
  useEffect(() => {
    const realPartnerId = String(user?.cpPartnerId || '').trim();
    if (realPartnerId && !realPartnerId.startsWith('u-') && !realPartnerId.startsWith('cand-')) {
      setCpPartnerName(user.cpPartnerName || '');
      setCpPartnerAvatar(user.cpPartnerAvatar || '');
      setCpLevel(Math.max(1, Number(user.cpLevel || 1)));
      setCpPoints(Math.max(0, Number(user.cpPoints || 0)));
      setCpDays(Math.max(1, Number((user as any).cpDays || 1)));
    } else {
      setCpPartnerName('');
      setCpPartnerAvatar('');
      setCpLevel(0);
      setCpPoints(0);
      setCpDays(0);
    }
  }, [user?.cpPartnerId, user?.cpPartnerName, user?.cpPartnerAvatar, user?.cpLevel, user?.cpPoints]);

  const [isPickMeMode, setIsPickMeMode] = useState<boolean>(false);
  const [pickMeSettings, setPickMeSettings] = useState<PickMeSettings>({
    enabled: true,
    genderRuleEnabled: true,
    roundDurationSeconds: 150,
    minUsersRequired: 2,
    minRoomLevel: 1,
    tierThresholds: { blue: 10000, premiumBlue: 50000, purple: 100000, luxuryPink: 100000 },
    animationDurationSeconds: 6,
    giftingEffectsEnabled: true,
  });
  const [activePickMeRound, setActivePickMeRound] = useState<PickMeRound | null>(null);
  const [pendingPickReceived, setPendingPickReceived] = useState<any>(null);
  const [activeMatchAnnouncement, setActiveMatchAnnouncement] = useState<PickMeMatch | null>(null);
  const lastShownPickMeMatchIdRef = useRef<string | null>(null);

  const [liveGifts, setLiveGifts] = useState<ManagedGift[]>([]);
  useEffect(() => {
    liveGiftsRef.current = liveGifts;
  }, [liveGifts]);
  const [giftCategories, setGiftCategories] = useState<GiftCategoryDef[]>(DEFAULT_GIFT_CATEGORIES);
  const [activeGlobalGiftBroadcast, setActiveGlobalGiftBroadcast] = useState<any>(null);
  const [activeGlobalChestBroadcast, setActiveGlobalChestBroadcast] =
    useState<GlobalChestBroadcast | null>(null);
  const [activeGlobalRelationshipCelebration, setActiveGlobalRelationshipCelebration] =
    useState<GlobalRelationshipCelebrationEvent | null>(null);
  const [chestOpenHistory24h, setChestOpenHistory24h] = useState<ChestOpenHistoryEntry[]>([]);
  const globalBroadcastTimerRef = useRef<number | null>(null);
  const relCelebrationTimerRef = useRef<number | null>(null);
  const lastSeenGlobalBroadcastIdRef = useRef<string>('');
  const lastSeenRelCelebrationIdRef = useRef<string>('');
  const dismissedChestBroadcastIdsRef = useRef<Set<string>>(new Set());

  const dismissGlobalRelationshipCelebration = useCallback(() => {
    if (relCelebrationTimerRef.current) {
      window.clearTimeout(relCelebrationTimerRef.current);
      relCelebrationTimerRef.current = null;
    }
    setActiveGlobalRelationshipCelebration(null);
  }, []);

  const triggerGlobalRelationshipCelebration = useCallback(
    (event: GlobalRelationshipCelebrationEvent) => {
      if (!event?.id) return;
      lastSeenRelCelebrationIdRef.current = event.id;
      setActiveGlobalRelationshipCelebration(event);
      if (relCelebrationTimerRef.current) {
        window.clearTimeout(relCelebrationTimerRef.current);
      }
      relCelebrationTimerRef.current = window.setTimeout(() => {
        setActiveGlobalRelationshipCelebration(null);
        relCelebrationTimerRef.current = null;
      }, 10200);
    },
    []
  );
  const senderComboAccumulatorRef = useRef<{
    key: string;
    combo: number;
    updatedAt: number;
  }>({ key: '', combo: 0, updatedAt: 0 });

  const [isRoomMinimized, setIsRoomMinimized] = useState<boolean>(false);
  isRoomMinimizedRef.current = isRoomMinimized;
  const isInActiveChatroomViewRef = useRef<boolean>(false);
  isInActiveChatroomViewRef.current = Boolean(
    activeRoom?.id &&
      !isRoomMinimized &&
      (currentScreen === 'room' || currentScreen === 'party-room')
  );

  const globalBroadcastQueueRef = useRef<
    Array<{ kind: 'gift'; data: any } | { kind: 'chest'; data: GlobalChestBroadcast }>
  >([]);
  const activeGlobalBannerMetaRef = useRef<{
    kind: 'gift' | 'chest';
    id: string;
    roomId: string;
    comboKey?: string;
    data?: any;
  } | null>(null);

  const buildGiftComboMatchKey = (a: any): string => {
    if (!a) return '';
    const rId = String(a.roomId || '').trim();
    const sName = String(a.senderId || a.senderName || '').trim().toLowerCase();
    const recName = String(a.receiverId || a.receiverName || '').trim().toLowerCase();
    const gId = String(a.gift?.id || a.gift?.name || '').trim().toLowerCase();
    return `${rId}::${sName}::${recName}::${gId}`;
  };

  const scheduleGlobalBannerDismiss = (durationMs: number, expectedId: string) => {
    if (globalBroadcastTimerRef.current) {
      window.clearTimeout(globalBroadcastTimerRef.current);
      globalBroadcastTimerRef.current = null;
    }
    globalBroadcastTimerRef.current = window.setTimeout(() => {
      if (activeGlobalBannerMetaRef.current?.id !== expectedId) return;
      activeGlobalBannerMetaRef.current = null;
      setActiveGlobalGiftBroadcast(null);
      setActiveGlobalChestBroadcast(null);
      window.setTimeout(() => {
        advanceGlobalBroadcastQueue();
      }, 360);
    }, durationMs);
  };

  const advanceGlobalBroadcastQueue = () => {
    if (!isInActiveChatroomViewRef.current) {
      globalBroadcastQueueRef.current = [];
      return;
    }
    if (activeGlobalBannerMetaRef.current) return;

    const currentSourceRoomId = activeRoomIdRef.current;
    while (globalBroadcastQueueRef.current.length > 0) {
      const nextItem = globalBroadcastQueueRef.current.shift()!;
      const itemRoomId = String(nextItem.data?.roomId || '').trim();
      if (
        currentSourceRoomId &&
        itemRoomId &&
        currentSourceRoomId === itemRoomId
      ) {
        continue;
      }

      if (nextItem.kind === 'gift') {
        const announcement = nextItem.data;
        const comboKey = buildGiftComboMatchKey(announcement);
        activeGlobalBannerMetaRef.current = {
          kind: 'gift',
          id: announcement.id,
          roomId: itemRoomId,
          comboKey,
          data: announcement,
        };
        setActiveGlobalChestBroadcast(null);
        setActiveGlobalGiftBroadcast(announcement);
        // Gifting Banner Duration: 6 seconds
        scheduleGlobalBannerDismiss(6000, announcement.id);
        return;
      } else {
        const chestData = nextItem.data;
        activeGlobalBannerMetaRef.current = {
          kind: 'chest',
          id: chestData.id,
          roomId: itemRoomId,
          data: chestData,
        };
        setActiveGlobalGiftBroadcast(null);
        setActiveGlobalChestBroadcast(chestData);
        // Room Chest Banner Duration: 8 seconds
        scheduleGlobalBannerDismiss(8000, chestData.id);
        return;
      }
    }
  };

  const showGlobalGiftBannerLocally = (announcement: any) => {
    if (!announcement || !announcement.id || !announcement.gift) return;
    lastSeenGlobalBroadcastIdRef.current = announcement.id;

    // Strictly do NOT show or queue the global gifting flying banner if the user is outside the chatroom
    if (!isInActiveChatroomViewRef.current) {
      return;
    }

    // Source Room Suppression: Do NOT show or queue the global gift banner inside the gifting room itself
    const itemRoomId = String(announcement.roomId || '').trim();
    if (activeRoomIdRef.current && itemRoomId && activeRoomIdRef.current === itemRoomId) {
      return;
    }

    // Hydrate the gift from the live catalog so all chatrooms always get real-time SVGA/MP4/WebM/VAP/PAG/JSON animation URLs
    const hydratedGift = hydrateGiftForOverlay(announcement.gift);
    const enrichedAnnouncement = {
      ...announcement,
      gift: {
        ...hydratedGift,
        ...announcement.gift,
        svgaUrl: announcement.gift.svgaUrl || hydratedGift.svgaUrl || '',
        vapUrl: announcement.gift.vapUrl || (hydratedGift as any).vapUrl || '',
        pagUrl: announcement.gift.pagUrl || (hydratedGift as any).pagUrl || '',
        jsonUrl: announcement.gift.jsonUrl || (hydratedGift as any).jsonUrl || '',
        movUrl: announcement.gift.movUrl || (hydratedGift as any).movUrl || '',
        videoUrl: announcement.gift.videoUrl || hydratedGift.videoUrl || '',
        animationUrl: announcement.gift.animationUrl || hydratedGift.animationUrl || '',
        thumbnailUrl: announcement.gift.thumbnailUrl || hydratedGift.thumbnailUrl || '',
        imageUrl: announcement.gift.imageUrl || hydratedGift.imageUrl || '',
        assetType: announcement.gift.assetType || (hydratedGift as any).assetType || '',
        removeBlackBg:
          typeof announcement.gift.removeBlackBg === 'boolean'
            ? announcement.gift.removeBlackBg
            : Boolean((hydratedGift as any).removeBlackBg),
        transparentBg:
          typeof announcement.gift.transparentBg === 'boolean'
            ? announcement.gift.transparentBg
            : (hydratedGift as any).transparentBg !== false,
        blendMode: announcement.gift.blendMode || (hydratedGift as any).blendMode || 'normal',
        screenBlend:
          typeof announcement.gift.screenBlend === 'boolean'
            ? announcement.gift.screenBlend
            : Boolean((hydratedGift as any).screenBlend),
        color: announcement.gift.color || (hydratedGift as any).color || '',
      },
    };
    announcement = enrichedAnnouncement;

    const incomingComboKey = buildGiftComboMatchKey(announcement);
    const activeMeta = activeGlobalBannerMetaRef.current;

    // If the currently flying banner is the same sender -> receiver -> gift in the same room, update combo in-place and reset the 6s timer!
    if (
      activeMeta &&
      activeMeta.kind === 'gift' &&
      incomingComboKey &&
      activeMeta.comboKey === incomingComboKey
    ) {
      const prevData = activeMeta.data || {};
      const prevCombo = Math.max(1, Number(prevData.combo || 1));
      const incomingCombo = Math.max(1, Number(announcement.combo || 1));
      const nextCombo =
        announcement.isAccumulatedCombo && incomingCombo > prevCombo
          ? incomingCombo
          : prevData.id === announcement.id
          ? incomingCombo
          : prevCombo + incomingCombo;

      const updatedAnnouncement = {
        ...prevData,
        ...announcement,
        id: activeMeta.id,
        combo: nextCombo,
        comboPulseKey: Date.now(),
      };
      activeMeta.data = updatedAnnouncement;
      setActiveGlobalGiftBroadcast(updatedAnnouncement);
      // Reset the 6-second auto-dismiss timer on combo increment
      scheduleGlobalBannerDismiss(6000, activeMeta.id);
      return;
    }

    // Check if a matching gift item is already waiting in the sequential queue
    const existingQueueIdx = globalBroadcastQueueRef.current.findIndex(
      (q) => q.kind === 'gift' && buildGiftComboMatchKey(q.data) === incomingComboKey
    );
    if (existingQueueIdx >= 0) {
      const existingItem = globalBroadcastQueueRef.current[existingQueueIdx];
      const prevCombo = Math.max(1, Number(existingItem.data?.combo || 1));
      const incomingCombo = Math.max(1, Number(announcement.combo || 1));
      const nextCombo =
        announcement.isAccumulatedCombo && incomingCombo > prevCombo
          ? incomingCombo
          : prevCombo + incomingCombo;
      globalBroadcastQueueRef.current[existingQueueIdx] = {
        kind: 'gift',
        data: {
          ...existingItem.data,
          ...announcement,
          combo: nextCombo,
          comboPulseKey: Date.now(),
        },
      };
      return;
    }

    globalBroadcastQueueRef.current.push({
      kind: 'gift',
      data: {
        ...announcement,
        combo: Math.max(1, Number(announcement.combo || 1)),
        comboPulseKey: Date.now(),
      },
    });
    advanceGlobalBroadcastQueue();
  };

  const enqueueGlobalChestBannerLocally = (chestData: GlobalChestBroadcast) => {
    if (!chestData || !chestData.id || !chestData.roomId) return;
    if (!isInActiveChatroomViewRef.current) return;
    if (dismissedChestBroadcastIdsRef.current.has(chestData.id)) return;

    // Source Room Suppression for Chest: Do NOT show the top flying chest banner inside the source room itself
    const itemRoomId = String(chestData.roomId || '').trim();
    if (activeRoomIdRef.current && itemRoomId && activeRoomIdRef.current === itemRoomId) {
      return;
    }

    if (
      activeGlobalBannerMetaRef.current?.kind === 'chest' &&
      activeGlobalBannerMetaRef.current.id === chestData.id
    ) {
      return;
    }
    if (
      globalBroadcastQueueRef.current.some(
        (q) => q.kind === 'chest' && q.data.id === chestData.id
      )
    ) {
      return;
    }

    globalBroadcastQueueRef.current.push({
      kind: 'chest',
      data: chestData,
    });
    advanceGlobalBroadcastQueue();
  };

  // Immediately clear any flying banners or gift overlays whenever the user leaves or minimizes the chatroom
  useEffect(() => {
    const isInActiveChatroom = Boolean(
      activeRoom?.id &&
        !isRoomMinimized &&
        (currentScreen === 'room' || currentScreen === 'party-room')
    );
    isInActiveChatroomViewRef.current = isInActiveChatroom;

    if (!isInActiveChatroom) {
      globalBroadcastQueueRef.current = [];
      if (globalBroadcastTimerRef.current) {
        window.clearTimeout(globalBroadcastTimerRef.current);
        globalBroadcastTimerRef.current = null;
      }
      activeGlobalBannerMetaRef.current = null;
      setActiveGlobalGiftBroadcast(null);
      setActiveGlobalChestBroadcast(null);

      giftAnimationQueueRef.current = [];
      if (giftAnimationTimerRef.current) {
        window.clearTimeout(giftAnimationTimerRef.current);
        giftAnimationTimerRef.current = null;
      }
      activeGiftAnimationRef.current = null;
      setActiveGiftAnimation(null);
      return;
    }

    const currentRoomId = activeRoom?.id || '';
    if (!currentRoomId) return;
    globalBroadcastQueueRef.current = globalBroadcastQueueRef.current.filter(
      (item) => String(item.data?.roomId || '').trim() !== currentRoomId
    );
    if (
      activeGlobalBannerMetaRef.current &&
      activeGlobalBannerMetaRef.current.roomId === currentRoomId
    ) {
      if (globalBroadcastTimerRef.current) {
        window.clearTimeout(globalBroadcastTimerRef.current);
        globalBroadcastTimerRef.current = null;
      }
      activeGlobalBannerMetaRef.current = null;
      setActiveGlobalGiftBroadcast(null);
      setActiveGlobalChestBroadcast(null);
      advanceGlobalBroadcastQueue();
    }
  }, [activeRoom?.id, isRoomMinimized, currentScreen]);

  // Real-time Global Top Gifting Notification listener across all rooms & screens
  useEffect(() => {
    if (!isAuthenticated) return;
    const broadcastRef = doc(db, 'system_counters', 'global_gift_broadcast');
    const unsub = onSnapshot(
      broadcastRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as any;
        if (!data || !data.id || !data.gift) return;
        const ts = typeof data.timestamp === 'number' ? data.timestamp : 0;
        if (Date.now() - ts > 12000) return;
        if (lastSeenGlobalBroadcastIdRef.current === data.id) return;
        showGlobalGiftBannerLocally(data);
      },
      (err) => {
        console.warn('Global gift broadcast listener note:', err);
      }
    );
    return () => {
      unsub();
      if (globalBroadcastTimerRef.current) {
        window.clearTimeout(globalBroadcastTimerRef.current);
      }
    };
  }, [isAuthenticated]);

  // Real-time Global Relationship Card Acceptance Full-Screen Celebration across ALL active global chatrooms
  useEffect(() => {
    if (!isAuthenticated) return;
    const relCelebRef = doc(db, 'system_counters', GLOBAL_RELATIONSHIP_CELEBRATION_DOC_ID);
    const unsubRelCeleb = onSnapshot(
      relCelebRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as GlobalRelationshipCelebrationEvent;
        if (!data || !data.id || !data.senderName || !data.receiverName) return;
        const ts = typeof data.timestamp === 'number' ? data.timestamp : 0;
        if (ts > 0 && Date.now() - ts > 20000) return;
        if (lastSeenRelCelebrationIdRef.current === data.id) return;

        lastSeenRelCelebrationIdRef.current = data.id;
        setActiveGlobalRelationshipCelebration(data);

        if (relCelebrationTimerRef.current) {
          window.clearTimeout(relCelebrationTimerRef.current);
        }
        relCelebrationTimerRef.current = window.setTimeout(() => {
          setActiveGlobalRelationshipCelebration(null);
          relCelebrationTimerRef.current = null;
        }, 5200);
      },
      (err) => {
        console.warn('Global relationship celebration listener note:', err);
      }
    );

    return () => {
      unsubRelCeleb();
      if (relCelebrationTimerRef.current) {
        window.clearTimeout(relCelebrationTimerRef.current);
        relCelebrationTimerRef.current = null;
      }
    };
  }, [isAuthenticated]);

  // Real-time Global Chest Box Opened Notification listener across ALL chatrooms & screens
  useEffect(() => {
    if (!isAuthenticated) return;
    const chestBroadcastRef = doc(db, 'system_counters', 'global_chest_broadcast');
    const unsubChest = onSnapshot(
      chestBroadcastRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as GlobalChestBroadcast;
        if (!data || !data.id || !data.roomId) return;
        const expiresAt = Number(data.expiresAt || 0);
        const openedAt = Number(data.openedAt || 0);
        if (
          (expiresAt > 0 && Date.now() > expiresAt) ||
          (openedAt > 0 && Date.now() - openedAt > 15000)
        ) {
          return;
        }
        if (dismissedChestBroadcastIdsRef.current.has(data.id)) return;
        enqueueGlobalChestBannerLocally(data);
      },
      (err) => {
        console.warn('Global chest broadcast listener note:', err);
      }
    );

    const chestHistoryRef = doc(db, 'system_counters', 'chest_leaderboard_24h');
    const unsubChestHistory = onSnapshot(
      chestHistoryRef,
      (snap) => {
        if (!snap.exists()) {
          setChestOpenHistory24h([]);
          return;
        }
        const raw = snap.data() as any;
        const cutoff = Date.now() - 24 * 60 * 60 * 1000;
        const list: ChestOpenHistoryEntry[] = Array.isArray(raw?.entries)
          ? raw.entries
              .filter(
                (e: any) =>
                  e &&
                  typeof e.roomId === 'string' &&
                  (e.tier === 1 || e.tier === 2 || e.tier === 3) &&
                  Number(e.openedAt || 0) >= cutoff
              )
              .sort((a: ChestOpenHistoryEntry, b: ChestOpenHistoryEntry) => Number(b.openedAt) - Number(a.openedAt))
          : [];
        setChestOpenHistory24h(list);
      },
      (err) => {
        console.warn('24h chest leaderboard listener note:', err);
      }
    );

    return () => {
      unsubChest();
      unsubChestHistory();
    };
  }, [isAuthenticated]);

  const dismissGlobalChestBroadcast = () => {
    if (activeGlobalBannerMetaRef.current?.kind === 'chest') {
      dismissedChestBroadcastIdsRef.current.add(activeGlobalBannerMetaRef.current.id);
      if (globalBroadcastTimerRef.current) {
        window.clearTimeout(globalBroadcastTimerRef.current);
        globalBroadcastTimerRef.current = null;
      }
      activeGlobalBannerMetaRef.current = null;
    }
    setActiveGlobalChestBroadcast((prev) => {
      if (prev?.id) {
        dismissedChestBroadcastIdsRef.current.add(prev.id);
      }
      return null;
    });
    window.setTimeout(() => {
      advanceGlobalBroadcastQueue();
    }, 320);
  };

  // Sync gifts from Firestore (runs one-time reset check then seeds featured video gifts if needed)
  useEffect(() => {
    if (!isAuthenticated) return;
    let isCancelled = false;
    let unsubGifts: (() => void) | undefined;

    ensureInitialGiftCatalogPurged()
      .then(() => ensureFeaturedVideoGiftsSeeded())
      .catch(() => {})
      .finally(() => {
        if (isCancelled) return;
        unsubGifts = subscribeToGifts((firestoreGifts) => {
          const explicitlyCleared =
            typeof window !== 'undefined' &&
            window.localStorage.getItem('chatzo_gifts_explicitly_cleared') === '1';
          const filteredFirestoreGifts = (firestoreGifts || []).filter(
            (g) => g && g.id && !REMOVED_NORMAL_GIFT_IDS.has(g.id)
          );
          const merged = mergeBundledGiftsWithFirestore(
            filteredFirestoreGifts,
            explicitlyCleared
          );
          setLiveGifts(merged);
        });
      });

    const unsubCats = subscribeToGiftCategories((cats) => {
      if (cats && cats.length > 0) {
        setGiftCategories(cats);
      }
    });

    return () => {
      isCancelled = true;
      if (unsubGifts) unsubGifts();
      unsubCats();
    };
  }, [isAuthenticated]);

  const [activeVipEntrance, setActiveVipEntrance] = useState<VipEntranceEvent | null>(null);
  const [activeVipAnnouncement, setActiveVipAnnouncement] = useState<VipEntranceEvent | null>(null);
  const vipEntranceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Entry Studio FIFO playback queue (non-overlapping voice-room entrances)
  const studioEntriesRef = useRef<EntryStudioItem[]>([]);
  const [entryQueue, setEntryQueue] = useState<QueuedEntryPlayback[]>([]);
  const activeQueuedEntry = entryQueue[0] || null;

  useEffect(() => {
    const unsub = subscribeToEntries(
      (items) => {
        studioEntriesRef.current = items;
      },
      () => {}
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const currentId = activeRoom?.id;
    if (!currentId) {
      setEntryQueue([]);
      return;
    }
    setEntryQueue((prev) =>
      prev.some((item) => item.roomId !== currentId)
        ? prev.filter((item) => item.roomId === currentId)
        : prev
    );
    claimEligibleEventEntryGrantsForUser(user, currentId).catch(() => {});
  }, [activeRoom?.id]);

  const advanceEntryQueue = useCallback((queueId?: string) => {
    setEntryQueue((prev) => {
      if (!prev.length) return prev;
      if (queueId && prev[0].queueId !== queueId) return prev;
      return prev.slice(1);
    });
  }, []);

  const dismissVipEntrance = () => {
    if (vipEntranceTimerRef.current) {
      clearTimeout(vipEntranceTimerRef.current);
      vipEntranceTimerRef.current = null;
    }
    setActiveVipEntrance(null);
  };
  const dismissVipAnnouncement = () => setActiveVipAnnouncement(null);
  const triggerVipEntrance = (enteringUser?: User, targetRoom?: Room) => {
    const targetUser = enteringUser || user;
    const roomObj = targetRoom || activeRoom;
    if (!targetUser || !roomObj) return;

    // Check Entry Studio active Firestore entries first and enqueue into FIFO queue
    const matchedStudioEntry = resolveActiveEntryForUser(
      targetUser,
      studioEntriesRef.current
    );
    if (matchedStudioEntry) {
      const queueItem: QueuedEntryPlayback = {
        queueId: `studio-entry-${targetUser.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        roomId: roomObj.id,
        entry: matchedStudioEntry,
        user: {
          id: targetUser.id,
          uniqueId: targetUser.uniqueId,
          name: targetUser.name,
          avatar: targetUser.avatar,
          vipLevel: targetUser.vipLevel,
        },
        enqueuedAtMs: Date.now(),
      };
      setEntryQueue((prev) => [...prev, queueItem]);
      return;
    }

    // Evaluate inventory expiry when entering a room (10-Day Cyber Car Entry / Frame)
    const expiryCheck = evaluateUserInventoryExpiry(targetUser);
    if (expiryCheck.hasExpiredChanges && targetUser.id && !targetUser.id.startsWith('u-')) {
      setDoc(
        doc(db, 'users', targetUser.id),
        sanitizeFirestoreObject({
          activeAvatarFrame: expiryCheck.validAvatarFrame || '',
          activeEntryEffect: expiryCheck.validEntryEffect || '',
          entranceEffect: expiryCheck.validEntryEffect || '',
          backpackItems: expiryCheck.updatedBackpackItems,
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      ).catch(() => {});
      if (targetUser.id === user.id) {
        setUser((prev) => ({
          ...prev,
          activeAvatarFrame: expiryCheck.validAvatarFrame,
          activeEntryEffect: expiryCheck.validEntryEffect,
          entranceEffect: expiryCheck.validEntryEffect,
          backpackItems: expiryCheck.updatedBackpackItems,
        }));
      }
    }

    const validEntryEffect = resolveValidUserEntryEffect(targetUser);
    const officialEntry = resolveOfficialEntryEffect(targetUser);
    const vaultEntry = validEntryEffect ? getVaultEntryById(validEntryEffect) : null;
    const hasVipEntryPrivilege =
      (targetUser.vipLevel ?? 0) >= 1 ||
      Boolean(validEntryEffect) ||
      Boolean(officialEntry) ||
      Boolean(vaultEntry);
    if (!hasVipEntryPrivilege) return;

    const tierMap: Record<string, any> = {
      SVIP: 'crown',
      VIP: 'gold',
      none: 'gold',
    };
    const resolvedTier =
      officialEntry || vaultEntry || validEntryEffect === 'cyber_car_entry'
        ? 'crown'
        : tierMap[targetUser.vipTier || 'gold'] || 'gold';

    const matchedBagEntry = validEntryEffect
      ? getBagItemById(validEntryEffect)
      : undefined;
    const resolvedEntryVideoUrl =
      officialEntry?.videoUrl ||
      vaultEntry?.videoUrl ||
      matchedBagEntry?.videoUrl ||
      '';
    if (!resolvedEntryVideoUrl) return;

    const entryId = `entry-${targetUser.id}-${Date.now()}`;
    const resolvedMaxDurationSec = 15;
    const entryTimeoutMs = 18000;

    if (vipEntranceTimerRef.current) {
      clearTimeout(vipEntranceTimerRef.current);
    }

    setActiveVipEntrance({
      id: entryId,
      user: {
        ...targetUser,
        activeAvatarFrame: expiryCheck.validAvatarFrame || targetUser.avatarFrame,
        avatarFrame: expiryCheck.validAvatarFrame || targetUser.avatarFrame,
        activeEntryEffect: officialEntry?.id || vaultEntry?.id || validEntryEffect,
        entranceEffect: officialEntry?.id || vaultEntry?.id || validEntryEffect,
      },
      tier: resolvedTier,
      roomId: roomObj.id,
      roomTitle: roomObj.title || 'Party Room',
      timestamp: Date.now(),
      videoUrl: resolvedEntryVideoUrl,
      maxDurationSec: resolvedMaxDurationSec,
      entryLabel: officialEntry?.subtitle || vaultEntry?.subtitle,
    });

    vipEntranceTimerRef.current = setTimeout(() => {
      setActiveVipEntrance((curr) => (curr?.id === entryId ? null : curr));
      vipEntranceTimerRef.current = null;
    }, entryTimeoutMs);
  };

  const defaultEmptyTrack: SongTrack = {
    id: 'empty',
    title: 'No Track Playing',
    artist: 'Add songs',
    duration: 180,
    cover: makePosterSvgDataUri('No Track', '#6366F1', '#8B5CF6', '#EC4899'),
    category: 'Party Music',
    audioUrl: '',
  };

  const [tracks, setTracks] = useState<SongTrack[]>([]);
  const [currentTrackIndex, setCurrentTrackIndex] = useState<number>(0);
  const [tournamentSeason, setTournamentSeason] = useState<AllIndiaTournamentSeasonConfig>(
    DEFAULT_ALL_INDIA_TOURNAMENT_SEASON
  );
  const [tournamentTeams, setTournamentTeams] = useState<TournamentTeam[]>([]);
  const [tournamentTeamRequests, setTournamentTeamRequests] = useState<TournamentTeamRequest[]>([]);
  const [liveTournamentUsers, setLiveTournamentUsers] = useState<User[]>([]);
  const [tournamentJoinRequests, setTournamentJoinRequests] = useState<TournamentJoinRequest[]>([]);
  const tournamentTeamsRef = useRef<TournamentTeam[]>([]);
  const tournamentSeasonRef = useRef<AllIndiaTournamentSeasonConfig>(
    DEFAULT_ALL_INDIA_TOURNAMENT_SEASON
  );
  useEffect(() => {
    tournamentTeamsRef.current = tournamentTeams;
  }, [tournamentTeams]);
  useEffect(() => {
    tournamentSeasonRef.current = tournamentSeason;
  }, [tournamentSeason]);
  const [vipLeaderboard, setVipLeaderboard] = useState<VipLeaderboardEntry[]>([]);
  const [isMusicPlaying, setIsMusicPlaying] = useState<boolean>(false);
  const [musicProgress, setMusicProgress] = useState<number>(0);
  const [musicCurrentTime, setMusicCurrentTime] = useState<number>(0);
  const [musicDuration, setMusicDuration] = useState<number>(180);
  const [musicVolume, setMusicVolumeState] = useState<number>(0.8);
  const [musicError, setMusicError] = useState<string | null>(null);
  const [isMusicPlayerOpen, setIsMusicPlayerOpenState] = useState<boolean>(false);
  const [isMusicMinimized, setIsMusicMinimized] = useState<boolean>(false);

  const setIsMusicPlayerOpen = (open: boolean) => {
    setIsMusicPlayerOpenState(open);
    if (open) {
      setIsMusicMinimized(false);
    }
  };

  const [viewingUser, setViewingUser] = useState<User | null>(null);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>(mockTransactions);
  const [userReports, setUserReports] = useState<UserReportRecord[]>([]);
  const [isCreateRoomOpen, setIsCreateRoomOpen] = useState<boolean>(false);
  const [pendingLockedRoom, setPendingLockedRoom] = useState<Room | null>(null);

  const [levelUpEvent, setLevelUpEvent] = useState<LevelUpEvent | null>(null);
  const [levelUpToast, setLevelUpToast] = useState<any>(null);

  const [dailyMissions, setDailyMissions] = useState<DailyMission[]>([]);
  const [dailyStreak, setDailyStreak] = useState<DailyStreakDay[]>([]);
  const [isDailyMissionsOpen, setIsDailyMissionsOpen] = useState<boolean>(false);
  const [isRetentionChestClaimed, setIsRetentionChestClaimed] = useState<boolean>(false);

  const unclaimedMissionsCount = useMemo(
    () => dailyMissions.filter((m) => (m.progress ?? 0) >= m.target && !m.claimed).length,
    [dailyMissions]
  );
  const completedMissionsCount = useMemo(
    () => dailyMissions.filter((m) => m.claimed).length,
    [dailyMissions]
  );

  const updateMissionProgress = () => {};
  const claimMissionReward = () => {};
  const claimDailyStreakReward = () => {};
  const claimRetentionChest = () => {};
  const dismissLevelUpEvent = () => setLevelUpEvent(null);
  const dismissLevelUpToast = () => setLevelUpToast(null);

  const addExp = (amount: number) => {
    setUser((prev) => ({ ...prev, exp: (prev.exp ?? 0) + amount }));
  };

  const lastBackPressTimeRef = useRef<number>(0);
  const isHandlingPopStateRef = useRef<boolean>(false);
  const isRestoringRoomSessionRef = useRef<boolean>(false);
  const hasAttemptedRoomSessionRestoreRef = useRef<string>('');
  const ACTIVE_ROOM_SESSION_STORAGE_KEY = 'chatzo_active_room_session_v1';

  const saveActiveRoomSessionToStorage = (
    roomId: string,
    roomTitle: string,
    minimized: boolean
  ) => {
    if (typeof window === 'undefined' || !user?.id || !roomId) return;
    try {
      window.localStorage.setItem(
        ACTIVE_ROOM_SESSION_STORAGE_KEY,
        JSON.stringify({
          userId: user.id,
          roomId,
          roomTitle: roomTitle || 'Live Chatroom',
          isMinimized: Boolean(minimized),
          updatedAt: Date.now(),
        })
      );
    } catch {}
  };

  const clearActiveRoomSessionFromStorage = () => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(ACTIVE_ROOM_SESSION_STORAGE_KEY);
    } catch {}
  };

  const setCurrentScreen = (screen: ActiveScreen) => {
    setScreenHistory((prev) => [...prev, screen]);
    if (screen === 'room' || screen === 'party-room') {
      setIsRoomMinimized(false);
      if (activeRoom?.id) {
        saveActiveRoomSessionToStorage(activeRoom.id, activeRoom.title, false);
      }
    } else if (activeRoom) {
      setIsRoomMinimized(true);
      saveActiveRoomSessionToStorage(activeRoom.id, activeRoom.title, true);
    }
    setCurrentScreenState(screen);
  };

  const setPortalMode = (mode: AppPortalMode) => setPortalModeState(mode);
  const togglePortalMode = () => setPortalMode(portalMode === 'user' ? 'admin' : 'user');

  const setMainTab = (tab: MainNavigationTab) => {
    setMainTabState(tab);
    if (activeRoom) {
      setIsRoomMinimized(true);
      saveActiveRoomSessionToStorage(activeRoom.id, activeRoom.title, true);
    }
    if (tab === 'home') setCurrentScreen('home');
    else if (tab === 'party') setCurrentScreen('party');
    else if (tab === 'inbox') setCurrentScreen('inbox');
    else if (tab === 'profile') {
      setViewingUser(user);
      setCurrentScreen('profile');
    }
  };

  const minimizeRoom = () => {
    if (!activeRoom) return;
    soundEngine.playClick();
    setIsRoomMinimized(true);
    saveActiveRoomSessionToStorage(activeRoom.id, activeRoom.title, true);
    setIsMusicPlayerOpenState(false);
    setIsRoomDetailOpen(false);
    setMainTabState('home');
    setCurrentScreenState('home');
  };

  const expandRoom = () => {
    if (!activeRoom) return;
    soundEngine.playClick();
    voiceAudioMixer.initAudioSession();
    setSpeakerEnabled(isSpeakerOn);
    unlockAllRoomAudio().catch(() => {});
    setIsRoomMinimized(false);
    saveActiveRoomSessionToStorage(activeRoom.id, activeRoom.title, false);
    setCurrentScreenState('room');
  };

  const navigateBack = () => {
    if (activeConversation && currentScreen === 'inbox') {
      setActiveConversation(null);
      return;
    }
    if (activeRoom && !isRoomMinimized && (currentScreen === 'room' || currentScreen === 'party-room')) {
      minimizeRoom();
      return;
    }
    if (screenHistory.length > 1) {
      const nextHistory = [...screenHistory];
      nextHistory.pop();
      const target = nextHistory[nextHistory.length - 1] || 'home';
      setScreenHistory(nextHistory);
      if (target === 'room' || target === 'party-room') {
        if (activeRoom) {
          setIsRoomMinimized(false);
          setCurrentScreenState('room');
        } else {
          setMainTabState('home');
          setCurrentScreenState('home');
        }
      } else {
        if (activeRoom) setIsRoomMinimized(true);
        if (target === 'home') setMainTabState('home');
        else if (target === 'inbox') setMainTabState('inbox');
        else if (target === 'profile') setMainTabState('profile');
        setCurrentScreenState(target);
      }
    } else {
      setMainTabState('home');
      setCurrentScreenState('home');
    }
  };

  // Sync browser history entry on screen/modal state changes so Android edge-swipe back triggers popstate instead of closing the WebView
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isHandlingPopStateRef.current) {
      isHandlingPopStateRef.current = false;
      return;
    }
    try {
      window.history.pushState(
        {
          chatzoNav: true,
          screen: currentScreen,
          mainTab,
          isRoomMinimized,
          hasActiveRoom: Boolean(activeRoom?.id),
        },
        ''
      );
    } catch {}
  }, [
    currentScreen,
    mainTab,
    isRoomMinimized,
    activeRoom?.id,
    Boolean(activeConversation),
    isCreateRoomOpen,
    isRocketModalOpen,
    isLuckyBagModalOpen,
    isDailyMissionsOpen,
    isVipPrivilegeCenterOpen,
    isInstallApkOpen,
    isProfileOnboardingOpen,
    isJoinTeamModalOpen,
    isVoiceTestOpen,
    isMusicPlayerOpen,
  ]);

  const handleStepByStepBackRef = useRef<() => void>(() => {});
  handleStepByStepBackRef.current = () => {
    // Priority 1: Close any open modal, gift drawer, music drawer, user profile popup, mini-game overlay, or coin recharge dialog first
    if (typeof window !== 'undefined') {
      const closeModalEvent = new CustomEvent('chatzo-close-top-modal', { cancelable: true });
      const notCancelled = window.dispatchEvent(closeModalEvent);
      if (!notCancelled) {
        return;
      }
    }

    if (vipLevelUpData) {
      setVipLevelUpData(null);
      return;
    }
    if (levelUpEvent) {
      setLevelUpEvent(null);
      return;
    }
    if (isVoiceTestOpen) {
      setIsVoiceTestOpen(false);
      return;
    }
    if (isProfileOnboardingOpen) {
      setIsProfileOnboardingOpen(false);
      return;
    }
    if (isJoinTeamModalOpen) {
      closeJoinTeamModal();
      return;
    }
    if (isInstallApkOpen) {
      setIsInstallApkOpen(false);
      return;
    }
    if (isVipPrivilegeCenterOpen) {
      setIsVipPrivilegeCenterOpen(false);
      return;
    }
    if (isDailyMissionsOpen) {
      setIsDailyMissionsOpen(false);
      return;
    }
    if (isRocketModalOpen) {
      setIsRocketModalOpen(false);
      return;
    }
    if (isLuckyBagModalOpen) {
      setIsLuckyBagModalOpen(false);
      return;
    }
    if (isCreateRoomOpen) {
      setIsCreateRoomOpen(false);
      return;
    }
    if (isModeGuideOpen) {
      setIsModeGuideOpen(false);
      return;
    }
    if (isMusicPlayerOpen) {
      setIsMusicPlayerOpenState(false);
      return;
    }
    if (isRoomDetailOpen) {
      setIsRoomDetailOpen(false);
      return;
    }

    // Priority 2: Expanded Active Chatroom -> Minimize to Home screen with floating Room Pill active (do NOT exit)
    if (activeRoom && !isRoomMinimized && (currentScreen === 'room' || currentScreen === 'party-room')) {
      minimizeRoom();
      showToast('Room minimized — voice continues in background 🎙️', 'info');
      return;
    }

    // Priority 3: Secondary Tabs / Sub-Screens -> Switch back to main Home tab
    if (activeConversation) {
      setActiveConversation(null);
      return;
    }
    if (portalMode === 'admin') {
      setPortalModeState('user');
      setMainTabState('home');
      setCurrentScreenState('home');
      return;
    }
    if (currentScreen !== 'home' || mainTab !== 'home') {
      if (activeRoom) {
        setIsRoomMinimized(true);
      }
      setMainTabState('home');
      setCurrentScreenState('home');
      return;
    }

    // Priority 4: Home Screen Double-Back Exit within 2 seconds
    const now = Date.now();
    if (now - lastBackPressTimeRef.current < 2000) {
      try {
        if (Capacitor.isNativePlatform()) {
          CapacitorApp.exitApp();
        }
      } catch {}
    } else {
      lastBackPressTimeRef.current = now;
      showToast('Press back again to exit', 'info');
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Seed initial history guard so first swipe-back triggers popstate cleanly
    try {
      window.history.pushState({ chatzoNav: true, initial: true }, '');
    } catch {}

    let lastBackHandledAt = 0;
    const triggerDebouncedBack = () => {
      const now = Date.now();
      if (now - lastBackHandledAt < 180) return;
      lastBackHandledAt = now;
      handleStepByStepBackRef.current();
    };

    const onPopState = () => {
      isHandlingPopStateRef.current = true;
      triggerDebouncedBack();
      try {
        window.history.pushState({ chatzoNav: true, restored: Date.now() }, '');
      } catch {}
    };

    window.addEventListener('popstate', onPopState);

    let capListenerHandle: { remove: () => Promise<void> } | null = null;
    try {
      if (Capacitor.isNativePlatform()) {
        CapacitorApp.addListener('backButton', () => {
          triggerDebouncedBack();
        })
          .then((handle) => {
            capListenerHandle = handle;
          })
          .catch(() => {});
      }
    } catch {}

    return () => {
      window.removeEventListener('popstate', onPopState);
      if (capListenerHandle) {
        capListenerHandle.remove().catch(() => {});
      }
    };
  }, []);

  const isBottomNavVisible =
    (!activeRoom || isRoomMinimized || (currentScreen !== 'room' && currentScreen !== 'party-room')) &&
    !isCreateRoomOpen &&
    (currentScreen === 'home' || currentScreen === 'party' || currentScreen === 'profile' || (currentScreen === 'inbox' && !activeConversation));

  // ENTER ROOM: Ensures the room document is 100% active in Cloud Firestore
  const enterRoom = async (room: Room, bypassLock: boolean = false): Promise<void> => {
    if (!room) return;
    soundEngine.playClick();

    if (!bypassLock) {
      const isRoomLocked = Boolean(
        (room as any).isLocked ||
        room.lockMode === 'password' ||
        room.lockMode === 'private' ||
        room.lockMode === 'followers' ||
        Boolean(room.lockPassword)
      );
      const hostId = room.host?.id || (room as any).hostUid;
      const isHost = hostId === user?.id;
      const isAdmin =
        isRoomAdminMemberMatch(room, user, roomAdmins[room.id] || []) ||
        (Array.isArray(room.roomAdmins) && room.roomAdmins.some((a: any) => typeof a === 'string' ? a === user?.id : a?.id === user?.id || a?.uniqueId === user?.uniqueId));
      const isHostOrAdmin = isHost || isAdmin;

      if (isRoomLocked && !isHostOrAdmin) {
        setPendingLockedRoom(room);
        return;
      }
    }

    // Unlock Web Audio & HTML5 audio playback synchronously inside user click gesture
    voiceAudioMixer.initAudioSession();
    setSpeakerEnabled(isSpeakerOn);
    unlockAllRoomAudio().catch(() => {});

    // If user is already connected to this exact room in minimized mode, expand immediately without reconnecting WebRTC
    if (activeRoom && activeRoom.id === room.id) {
      void recordRecentRoomVisit(activeRoom, user);
      setIsRoomMinimized(false);
      setCurrentScreenState('room');
      return;
    }

    setIsRoomMinimized(false);

    const safeInitialHost: User =
      room.host && room.host.id
        ? ({
            id: room.host.id,
            uniqueId:
              room.host.uniqueId ||
              generateUniqueNumericId(room.host.id, room.host.email),
            name: room.host.name || 'Chatzo Host',
            username: room.host.username || `user_${room.host.id.slice(0, 6)}`,
            avatar:
              room.host.avatar ||
              DEFAULT_AVATAR_DATA_URI,
            gender: room.host.gender || 'male',
            birthday: room.host.birthday || '',
            dob: room.host.dob || '',
            age: room.host.age || 22,
            zodiac: room.host.zodiac || 'Aries',
            isProfileCompleted: true,
            role: room.host.role || 'user',
            isAdmin: Boolean(room.host.isAdmin),
            isOfficialAdmin: Boolean(room.host.isOfficialAdmin),
            isOfficialVerified: Boolean(room.host.isOfficialVerified),
            followersCount: Number(room.host.followersCount || 0),
            followingCount: Number(room.host.followingCount || 0),
            friendsCount: Number(room.host.friendsCount || 0),
            coins: Number(room.host.coins || 0),
            diamonds: Number(room.host.diamonds || 0),
            earningsBalance: Number(room.host.earningsBalance || 0),
            level: Number(room.host.level || 1),
            chatzoLevel: Number(room.host.chatzoLevel || room.host.level || 1),
            vipLevel: Number(room.host.vipLevel || 0),
            vipTier: room.host.vipTier || 'none',
            avatarFrame: room.host.avatarFrame || room.host.activeAvatarFrame || '',
            activeAvatarFrame: room.host.activeAvatarFrame || room.host.avatarFrame || '',
            exp: Number(room.host.exp || 0),
            nextLevelExp: Number(room.host.nextLevelExp || 100),
            charisma: Number(room.host.charisma || 0),
            contribution: Number(room.host.contribution || 0),
            totalVipSpendInr: Number(room.host.totalVipSpendInr || 0),
            totalRechargeInr: Number(room.host.totalRechargeInr || 0),
            bio: room.host.bio || 'Live on Chatzo',
            state: room.host.state || 'India',
            badges: Array.isArray(room.host.badges) ? room.host.badges : [],
            wornMedals: Array.isArray(room.host.wornMedals) ? room.host.wornMedals : [],
            unlockedFrames: [],
            unlockedBadges: [],
            unlockedItems: [],
            tags: ['Party'],
            tag: 'Party',
            isHost: true,
          } as User)
        : user;

    const isOfficialChatroomRoom = isChatzoOfficialChatroom(room);
    const initialRoomLvl = Math.max(
      clampRoomLevel(Number(room.level ?? room.roomLevel ?? 0)),
      calculateRoomLevelProgress(getSafeRoomPoints(room)).currentLevel
    );
    const initialCap = isOfficialChatroomRoom
      ? CHATZO_OFFICIAL_SEAT_COUNT
      : room.isOfficialOffice
      ? 10
      : getSeatCapacityForRoomLevel(initialRoomLvl);

    const defaultSeats = Array.isArray(room.seats) && room.seats.length > 0
      ? room.seats
      : Array.from({ length: initialCap }, (_, i) => ({
          index: i,
          user: null,
          isMuted: false,
          isLocked: false,
        }));

    const isRestoringSession = isRestoringRoomSessionRef.current;
    isRestoringRoomSessionRef.current = false;

    const isStaleSelfSeat = (s: any) =>
      !isRestoringSession &&
      Boolean(
        s &&
          ((user?.id && (s?.user?.id === user.id || s?.uid === user.id)) ||
            (Boolean(user?.uniqueId) &&
              (s?.user?.uniqueId === user.uniqueId || s?.uniqueId === user.uniqueId)))
      );

    const cleanInitialSeats = defaultSeats.map((s: any, idx: number) => {
      const rawSeatUser = isStaleSelfSeat(s)
        ? null
        : s?.user ||
          (s?.uid
            ? {
                id: s.uid,
                uniqueId: s.uniqueId || '783501',
                name: s.name || 'Speaker',
                username: s.username || 'speaker',
                avatar: s.avatar || safeInitialHost.avatar || '',
                level: Number(s.level || 1),
                vipTier: s.vipTier || 'none',
                badges: Array.isArray(s.badges) ? s.badges : [],
              }
            : null);
      return {
        index: idx,
        user: rawSeatUser ? serializeUserForSeat(rawSeatUser as User) : null,
        isMuted: rawSeatUser ? Boolean(s?.isMuted) : false,
        isLocked: Boolean(s?.isLocked || s?.locked),
        charisma: rawSeatUser ? Number(s?.charisma || 0) : 0,
        charismaContributors: rawSeatUser ? sanitizeCharismaContributors(s?.charismaContributors) : [],
      };
    });

    while (cleanInitialSeats.length < initialCap) {
      cleanInitialSeats.push({
        index: cleanInitialSeats.length,
        user: null,
        isMuted: false,
        isLocked: false,
        charisma: 0,
        charismaContributors: [],
      });
    }

    const safeInitialRoom: Room = {
      ...room,
      id: room.id || `user_room_${safeInitialHost.id}`,
      title: room.title || `${safeInitialHost.name}'s Party Room`,
      host: safeInitialHost,
      seats: cleanInitialSeats as unknown as Seat[],
      level: initialRoomLvl,
      seatCapacity: initialCap,
      onlineCount: Math.max(1, Number(room.onlineCount) || 1),
      isCharismaVisible: room.isCharismaVisible !== undefined ? Boolean(room.isCharismaVisible) : true,
    };

    // Reset per-room seat recovery registries when entering a different room
    lastKnownSeatByUserRef.current.clear();
    explicitlyVacatedRef.current.clear();
    cacheProfileEntry(seatProfileCacheRef.current, safeInitialHost);
    cacheProfileEntry(seatProfileCacheRef.current, user);

    // Upsert this room into the user's last 10 recently visited rooms (no 24h expiry)
    void recordRecentRoomVisit(safeInitialRoom, user);

    const entryNowMs = Date.now();
    const entranceEventId = `entry-${user.id}-${entryNowMs}-${Math.random().toString(36).slice(2, 6)}`;
    const compactSelfAvatar = sanitizeCompactAvatar(user.avatar);
    const selfEntryOptimisticMsg: TimestampedRoomMessage = {
      id: entranceEventId,
      userId: user.id,
      uniqueId: user.uniqueId || '',
      userName: user.name || 'Chatzo User',
      userAvatar: compactSelfAvatar,
      avatarFrame: resolveEffectiveVipFrame(user.avatarFrame, user.vipLevel ?? 0) || '',
      equippedBadge: user.equippedBadge || '',
      vipTier: user.vipTier || 'none',
      vipLevel: user.vipLevel ?? 0,
      type: 'action',
      isLatestEntryNotice: true,
      text: `${user.name || 'Chatzo User'} entered the room`,
      timestamp: new Date(entryNowMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      createdTimeMs: entryNowMs,
      clientCreatedTimeMs: entryNowMs,
    };

    // Start a brand-new clean message session for this room entry (never show past messages)
    roomEnteredAtMsRef.current = entryNowMs;
    roomSelfEntryDocIdRef.current = entranceEventId;
    roomSelfEntryMsgRef.current = selfEntryOptimisticMsg;
    setRoomMessages([selfEntryOptimisticMsg]);
    setRoomSessionNonce((n) => n + 1);

    activeRoomIdRef.current = safeInitialRoom.id;
    setMySeatIndex(null);
    setActiveRoom(safeInitialRoom);
    setCurrentScreen('room');
    saveActiveRoomSessionToStorage(safeInitialRoom.id, safeInitialRoom.title, false);
    triggerVipEntrance(user, safeInitialRoom);

    // Immediately record roomId in user.joinedRoomIds so user profiles & Joined Rooms list reflect it right away
    if (user?.id && !user.id.startsWith('u-')) {
      const existingJoinedIds = Array.isArray(user.joinedRoomIds) ? user.joinedRoomIds : [];
      if (!existingJoinedIds.includes(safeInitialRoom.id)) {
        const nextJoinedIds = [safeInitialRoom.id, ...existingJoinedIds].slice(0, 100);
        setUser((prev) => ({ ...prev, joinedRoomIds: nextJoinedIds }));
        updateUserProfileInFirestore(user.id, { joinedRoomIds: nextJoinedIds }).catch(() => {});
      }
    }

    const entranceUserPayload = sanitizeFirestoreObject({
      ...serializeUserForSeat(user),
      id: user.id,
      uniqueId: user.uniqueId || '783501',
      name: user.name || 'Chatzo User',
      username: user.username || 'user',
      avatar: sanitizeCompactAvatar(user.avatar, 48000),
      level: user.level || 1,
      vipLevel: user.vipLevel || 0,
      vipTier: user.vipTier || 'none',
      avatarFrame: user.avatarFrame || '',
      activeAvatarFrame: user.activeAvatarFrame || user.avatarFrame || '',
      activeEntryEffect: user.activeEntryEffect || user.entranceEffect || '',
      entranceEffect: user.entranceEffect || user.activeEntryEffect || '',
      equippedBadge: user.equippedBadge || '',
    });

    // Immediately add current user to roomFollowers for this room so Joined Members UI updates with 0ms latency
    if (user?.id && !user.id.startsWith('u-')) {
      setRoomFollowers((prevFollowers) => {
        const existingList = prevFollowers[safeInitialRoom.id] || [];
        const withoutSelf = existingList.filter((u) => u.id !== user.id);
        return {
          ...prevFollowers,
          [safeInitialRoom.id]: [user, ...withoutSelf],
        };
      });
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('chatzo-room-entry-notice', {
          detail: {
            id: entranceEventId,
            roomId: safeInitialRoom.id,
            user: entranceUserPayload,
            timestamp: entryNowMs,
          },
        })
      );
    }

    // Record live member presence in rooms/{roomId}/members/{user.id} + RTDB onDisconnect() hook
    myMicMutedRef.current = false;
    if (user?.id) {
      registerRtdbRoomMemberPresence({
        roomId: safeInitialRoom.id,
        userId: user.id,
        uniqueId: user.uniqueId,
        name: user.name,
        avatar: compactSelfAvatar,
        seatIndex: null,
      }).catch(() => {});

      setDoc(
        doc(db, 'rooms', safeInitialRoom.id, 'members', user.id),
        sanitizeFirestoreObject({
          ...entranceUserPayload,
          uid: user.id,
          id: user.id,
          userId: user.uniqueId || '',
          uniqueId: user.uniqueId || '',
          frame: entranceUserPayload.avatarFrame || '',
          joinedTimeMs: entryNowMs,
          lastSeen: serverTimestamp(),
          lastSeenMs: entryNowMs,
          lastActive: serverTimestamp(),
          lastActiveMs: entryNowMs,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      ).catch(() => {});
    }

    // Cancel any pending 1-hour post-close cleanup timer because the room is now being entered
    cancelPostCloseRoomCleanup(safeInitialRoom.id);

    try {
      const roomDocRef = doc(db, 'rooms', safeInitialRoom.id);
      const snap = await getDoc(roomDocRef);
      if (activeRoomIdRef.current !== safeInitialRoom.id) return;

      if (snap.exists()) {
        const data = snap.data();

        // Check active kick/ban cooldown before entering
        const banExpiry = Number(data?.bannedUsers?.[user.id] || 0);
        if (banExpiry > Date.now() && data?.host?.id !== user.id && data?.hostUid !== user.id) {
          const minsLeft = Math.max(1, Math.ceil((banExpiry - Date.now()) / 60000));
          showToast(`🚫 You are temporarily removed from this room (${minsLeft} min left)`, 'error');
          clearActiveRoomSessionFromStorage();
          activeRoomIdRef.current = null;
          setActiveRoom(null);
          setCurrentScreenState('home');
          return;
        }

        // If the chatroom was closed for 1 hour or longer, clean ALL previous messages before posting the new entry notice
        const prevClosedAtMs = Number(data?.closedAtMs || 0);
        const docUpdatedAtMs =
          typeof data?.updatedAt?.toMillis === 'function' ? data.updatedAt.toMillis() : 0;
        const isClosedForAnHour =
          (prevClosedAtMs > 0 && entryNowMs - prevClosedAtMs >= ROOM_CLOSE_MESSAGE_TTL_MS) ||
          (Number(data?.onlineCount || 0) <= 0 &&
            docUpdatedAtMs > 0 &&
            entryNowMs - docUpdatedAtMs >= ROOM_CLOSE_MESSAGE_TTL_MS);
        if (isClosedForAnHour) {
          setRoomMessages([]);
          await purgeAllRoomMessagesAfterClose(safeInitialRoom.id, Math.max(0, entryNowMs - 500));
          if (activeRoomIdRef.current !== safeInitialRoom.id) return;
        }

        const isOfficialChatroomDoc =
          isOfficialChatroomRoom || Boolean(data.isOfficialChatroom);
        const docRoomLvl = Math.max(
          clampRoomLevel(Number(data.level ?? data.roomLevel ?? initialRoomLvl)),
          calculateRoomLevelProgress(getSafeRoomPoints(data)).currentLevel
        );
        const maxLevelCap = isOfficialChatroomDoc
          ? CHATZO_OFFICIAL_SEAT_COUNT
          : Boolean(data.isOfficialOffice || room.isOfficialOffice)
          ? 10
          : getSeatCapacityForRoomLevel(docRoomLvl);
        const storedCap = Number(data.seatCapacity);
        const docCap = isOfficialChatroomDoc
          ? CHATZO_OFFICIAL_SEAT_COUNT
          : Boolean(data.isOfficialOffice || room.isOfficialOffice)
          ? 10
          : Math.max(
              maxLevelCap,
              [8, 10, 16, 20].includes(storedCap) ? storedCap : maxLevelCap,
              Array.isArray(data.seats) ? data.seats.length : 0
            );

        let hadStaleSelfSeatInDoc = false;
        const existingSeats = Array.isArray(data.seats) && data.seats.length > 0
          ? data.seats.map((s: any, idx: number) => {
              if (isStaleSelfSeat(s)) {
                hadStaleSelfSeatInDoc = true;
              }
              const rawSeatUser = isStaleSelfSeat(s)
                ? null
                : s?.user ||
                  (s?.uid
                    ? {
                        id: s.uid,
                        uniqueId: s.uniqueId || '783501',
                        name: s.name || 'Speaker',
                        username: s.username || 'speaker',
                        avatar: s.avatar || safeInitialHost.avatar || '',
                        level: Number(s.level || 1),
                        vipTier: s.vipTier || 'none',
                        badges: Array.isArray(s.badges) ? s.badges : [],
                      }
                    : null);
              return {
                index: idx,
                user: rawSeatUser ? serializeUserForSeat(rawSeatUser as User) : null,
                isMuted: rawSeatUser ? Boolean(s?.isMuted) : false,
                isLocked: Boolean(s?.isLocked || s?.locked),
                charisma: rawSeatUser ? Number(s?.charisma || 0) : 0,
                charismaContributors: rawSeatUser
                  ? sanitizeCharismaContributors(s?.charismaContributors)
                  : [],
              };
            })
          : cleanInitialSeats;

        while (existingSeats.length < docCap) {
          existingSeats.push({
            index: existingSeats.length,
            user: null,
            isMuted: false,
            isLocked: false,
            charisma: 0,
            charismaContributors: [],
          });
        }

        const docHeartbeatMs =
          Number(data.lastPresenceHeartbeatMs || 0) || docUpdatedAtMs;
        const isDocPresenceStale =
          docHeartbeatMs > 0 && entryNowMs - docHeartbeatMs > ROOM_PRESENCE_STALE_THRESHOLD_MS;
        const currentOnline = isDocPresenceStale
          ? 1
          : Math.max(1, (Number(data.onlineCount) || 0) + 1);
        const docCharismaVisible =
          data.isCharismaVisible !== undefined ? Boolean(data.isCharismaVisible) : true;

        const resolvedHost =
          data.host && data.host.id
            ? ({ ...safeInitialHost, ...data.host } as User)
            : safeInitialHost;

        if (activeRoomIdRef.current !== safeInitialRoom.id) return;

        const docPoints = Math.max(getSafeRoomPoints(data), getSafeRoomPoints(safeInitialRoom));
        const docProgress = calculateRoomLevelProgress(docPoints);
        const storedDocLevel = clampRoomLevel(
          Number(
            data.level ??
              data.roomLevel ??
              safeInitialRoom.level ??
              safeInitialRoom.roomLevel ??
              0
          ) || 0
        );
        const computedDocLevel = Math.max(storedDocLevel, docProgress.currentLevel);

        const existingJoinedMembersRaw = Array.isArray(data.joinedMembers)
          ? data.joinedMembers.filter((m: any) => m && m.id && !String(m.id).startsWith('u-'))
          : [];
        const compactSelfMember = sanitizeFirestoreObject({
          id: user.id,
          uniqueId: user.uniqueId || '',
          name: user.name || 'Chatzo User',
          username: user.username || `user_${user.id.slice(0, 5)}`,
          avatar: sanitizeCompactAvatar(user.avatar, 24000),
          level: Number(user.level || 1),
          vipLevel: Number(user.vipLevel || 0),
          vipTier: user.vipTier || 'none',
        });
        const mergedJoinedMembers =
          user?.id && !user.id.startsWith('u-')
            ? [
                compactSelfMember,
                ...existingJoinedMembersRaw.filter((m: any) => m.id !== user.id),
              ].slice(0, 150)
            : existingJoinedMembersRaw.slice(0, 150);

        setActiveRoom({
          ...safeInitialRoom,
          title: String(data.title || data.name || data.roomName || '').trim() || safeInitialRoom.title,
          level: computedDocLevel,
          roomLevel: computedDocLevel,
          exp: docPoints,
          roomPoints: docPoints,
          nextLevelExp: docProgress.nextLevelPoints,
          roomLevelResetV1: true,
          dailyRoomStats: normalizeRoomDailyStats(data.dailyRoomStats),
          seatCapacity: docCap,
          seats: existingSeats as unknown as Seat[],
          onlineCount: currentOnline,
          host: resolvedHost,
          theme: data.theme || data.bgTheme || safeInitialRoom.theme,
          wallpaper: data.wallpaper !== undefined ? data.wallpaper : safeInitialRoom.wallpaper,
          backgroundTemplate: data.backgroundTemplate || safeInitialRoom.backgroundTemplate,
          pinnedMessage: data.pinnedMessage !== undefined ? data.pinnedMessage : safeInitialRoom.pinnedMessage,
          mutedUsers: Array.isArray(data.mutedUsers) ? data.mutedUsers : [],
          roomAdmins: Array.isArray(data.roomAdmins) ? data.roomAdmins : (safeInitialRoom.roomAdmins || []),
          adminOnlyMusic:
            data.adminOnlyMusic !== undefined
              ? Boolean(data.adminOnlyMusic)
              : safeInitialRoom.adminOnlyMusic,
          seatMode: data.seatMode || safeInitialRoom.seatMode,
          autoMuteOnSeat:
            data.autoMuteOnSeat !== undefined
              ? Boolean(data.autoMuteOnSeat)
              : safeInitialRoom.autoMuteOnSeat,
          isOfficialChatroom: isOfficialChatroomDoc,
          isOfficialOffice: isOfficialChatroomDoc ? false : Boolean(data.isOfficialOffice || safeInitialRoom.isOfficialOffice),
          isPinnedTop: isOfficialChatroomDoc ? true : Boolean(data.isPinnedTop || safeInitialRoom.isPinnedTop),
          isCharismaVisible: docCharismaVisible,
          lockMode: data.lockMode || 'open',
          lockPassword: data.lockPassword,
          cardThemeId:
            data.cardThemeId !== undefined ? data.cardThemeId : safeInitialRoom.cardThemeId,
          isPickMeActive:
            typeof data.isPickMeActive === 'boolean'
              ? data.isPickMeActive
              : Boolean(safeInitialRoom.isPickMeActive),
          activePickMeRound:
            data.isPickMeActive && data.activePickMeRound && typeof data.activePickMeRound === 'object'
              ? (data.activePickMeRound as PickMeRound)
              : null,
          activeFunGame:
            data.activeFunGame !== undefined
              ? data.activeFunGame
              : safeInitialRoom.activeFunGame || null,
          activeFunGameLabel:
            data.activeFunGameLabel !== undefined
              ? data.activeFunGameLabel
              : safeInitialRoom.activeFunGameLabel || null,
          lastActivityAtMs: entryNowMs,
          joinedMembers: mergedJoinedMembers as unknown as User[],
        });

        const entryPickMeActive =
          typeof data.isPickMeActive === 'boolean'
            ? data.isPickMeActive
            : Boolean(safeInitialRoom.isPickMeActive);
        setIsPickMeMode(entryPickMeActive);
        if (entryPickMeActive) {
          const entryRawRound =
            data.activePickMeRound && typeof data.activePickMeRound === 'object'
              ? (data.activePickMeRound as PickMeRound)
              : null;
          if (entryRawRound && entryRawRound.id) {
            setActivePickMeRound({
              ...entryRawRound,
              roomId: entryRawRound.roomId || safeInitialRoom.id,
              hostId: entryRawRound.hostId || data.host?.id || safeInitialRoom.host?.id || '',
              status: entryRawRound.status || 'active',
              startTime: Number(entryRawRound.startTime) || Date.now(),
              selections:
                entryRawRound.selections && typeof entryRawRound.selections === 'object'
                  ? entryRawRound.selections
                  : {},
              matches: Array.isArray(entryRawRound.matches) ? entryRawRound.matches : [],
              matchedUserIds: Array.isArray(entryRawRound.matchedUserIds)
                ? entryRawRound.matchedUserIds
                : [],
            });
            lastShownPickMeMatchIdRef.current = entryRawRound.activeMatchAnnouncement?.id || null;
          } else {
            setActivePickMeRound({
              id: `round-${safeInitialRoom.id}`,
              roomId: safeInitialRoom.id,
              hostId: data.host?.id || safeInitialRoom.host?.id || '',
              status: 'active',
              startTime: Date.now(),
              selections: {},
              matches: [],
              matchedUserIds: [],
              activeMatchAnnouncement: null,
            });
            lastShownPickMeMatchIdRef.current = null;
          }
        } else {
          setActivePickMeRound(null);
          setActiveMatchAnnouncement(null);
          lastShownPickMeMatchIdRef.current = null;
        }

        setRoomFollowers((prevFollowers) => ({
          ...prevFollowers,
          [safeInitialRoom.id]: mergedJoinedMembers as unknown as User[],
        }));

        if (Array.isArray(data.roomAdmins)) {
          const initialAdminIds = Array.from(
            new Set(data.roomAdmins.flatMap((a: any) => extractRoomAdminEntryIds(a)))
          );
          setRoomAdmins((prevAdmins) => ({
            ...prevAdmins,
            [safeInitialRoom.id]: initialAdminIds,
          }));
        }

        const restoredSeatIdx = existingSeats.findIndex((s: any) =>
          isSeatMatchingUser(s, user.id, user.uniqueId)
        );
        setMySeatIndex(restoredSeatIdx !== -1 ? restoredSeatIdx : null);

        // CRITICAL: A visiting user (!isEnteringHost) must NOT overwrite other users' seats in Firestore,
        // unless cleaning up a stale leftover seat from this entering user's own previous session.
        const entranceBroadcast = sanitizeFirestoreObject({
          id: entranceEventId,
          user: entranceUserPayload,
          timestamp: entryNowMs,
        });

        // Auto-compact legacy bloated base64 host avatars (>24KB) stored in older room docs
        // so the room document shrinks from ~300KB down to ~15KB for fast mobile sync.
        const legacyHostBlobs =
          (typeof data.hostAvatar === 'string' && data.hostAvatar.length > 24000) ||
          (typeof data.avatar === 'string' && data.avatar.length > 24000) ||
          (typeof data.host?.avatar === 'string' && data.host.avatar.length > 24000);
        const isCurrentUserHost =
          resolvedHost.id === user.id ||
          (Boolean(user.uniqueId) && String(resolvedHost.uniqueId || '') === String(user.uniqueId));
        const compactHostAvatar =
          isCurrentUserHost && typeof user.avatar === 'string' && user.avatar.length <= 24000
            ? user.avatar
            : sanitizeCompactAvatar(resolvedHost.avatar, 24000);
        const compactHostPatch =
          legacyHostBlobs && (isCurrentUserHost || compactHostAvatar !== '')
            ? {
                host: { ...serializeUserForSeat(resolvedHost), avatar: compactHostAvatar },
                hostAvatar: compactHostAvatar,
                avatar: compactHostAvatar,
              }
            : {};

        setDoc(
          roomDocRef,
          sanitizeFirestoreObject({
            ...(hadStaleSelfSeatInDoc ? { seats: existingSeats } : {}),
            ...compactHostPatch,
            joinedMembers: mergedJoinedMembers,
            onlineCount: currentOnline,
            closedAtMs: null,
            lastEntrance: entranceBroadcast,
            isLive: true,
            isRealUserRoom: true,
            lastActivityAtMs: entryNowMs,
            lastPresenceHeartbeatMs: entryNowMs,
            updatedAt: serverTimestamp(),
          }),
          { merge: true }
        ).catch(() => {});

        // Record unique 24h room join for Room Tasks (deduplicated by userId)
        if (user?.id && !user.id.startsWith('u-')) {
          recordRoomUniqueJoin(safeInitialRoom.id, user.id).catch(() => {});
        }

        // Broadcast real-time "[DP] Name entered the room" message to all active users in the room
        publishRoomEntryMessage(safeInitialRoom.id, entranceEventId, {
          userId: user.id,
          uniqueId: user.uniqueId || '',
          userName: user.name || 'Chatzo User',
          userAvatar: compactSelfAvatar,
          avatarFrame: resolveEffectiveVipFrame(user.avatarFrame, user.vipLevel ?? 0) || '',
          equippedBadge: user.equippedBadge || '',
          vipTier: user.vipTier || 'none',
          vipLevel: user.vipLevel ?? 0,
          createdTimeMs: entryNowMs,
        })
          .then(() => pruneRoomMessagesToLimit(safeInitialRoom.id, { force: true }))
          .catch(() => {});
      } else {
        // Document does not exist in Firestore yet -> auto-create and persist with isLive & isRealUserRoom = true!
        const compactSelfMember = sanitizeFirestoreObject({
          id: user.id,
          uniqueId: user.uniqueId || '',
          name: user.name || 'Chatzo User',
          username: user.username || `user_${user.id.slice(0, 5)}`,
          avatar: sanitizeCompactAvatar(user.avatar, 24000),
          level: Number(user.level || 1),
          vipLevel: Number(user.vipLevel || 0),
          vipTier: user.vipTier || 'none',
        });
        const initialDocData = {
          id: safeInitialRoom.id,
          title: safeInitialRoom.title,
          description: (room as any).description || 'Welcome to my party chatroom on Chatzo!',
          notice: (room as any).notice || (room as any).description || 'Welcome to my party chatroom on Chatzo!',
          category: room.category || 'Party',
          tag: room.tag || 'Party',
          host: serializeUserForSeat(safeInitialHost),
          hostUid: safeInitialHost.id,
          hostCustomId: safeInitialHost.uniqueId || '783501',
          hostName: safeInitialHost.name,
          hostUsername: safeInitialHost.username || safeInitialHost.name || 'chatzo_host',
          hostAvatar: sanitizeCompactAvatar(safeInitialHost.avatar, 48000),
          avatar: sanitizeCompactAvatar(safeInitialHost.avatar, 48000),
          seats: cleanInitialSeats,
          joinedMembers: user?.id && !user.id.startsWith('u-') ? [compactSelfMember] : [],
          level: initialRoomLvl,
          roomLevel: initialRoomLvl,
          exp: getSafeRoomPoints(room),
          roomPoints: getSafeRoomPoints(room),
          nextLevelExp: calculateRoomLevelProgress(getSafeRoomPoints(room)).nextLevelPoints,
          roomLevelResetV1: true,
          dailyRoomStats: normalizeRoomDailyStats(room.dailyRoomStats),
          seatCapacity: initialCap,
          onlineCount: 1,
          lastEntrance: {
            id: entranceEventId,
            user: entranceUserPayload,
            timestamp: entryNowMs,
          },
          isLive: true,
          isRealUserRoom: true,
          isOfficialChatroom: isOfficialChatroomRoom,
          isOfficialOffice: isOfficialChatroomRoom ? false : Boolean(room.isOfficialOffice),
          isPinnedTop: isOfficialChatroomRoom ? true : Boolean(room.isPinnedTop),
          isVipOnly: Boolean(room.isVipOnly),
          isCharismaVisible: true,
          roomAdmins: Array.isArray(room.roomAdmins) ? room.roomAdmins : [],
          backgroundTemplate: (room as any).backgroundTemplate || (room as any).bgTheme || room.theme || 'purple',
          bgTheme: (room as any).bgTheme || room.theme || 'purple',
          tags: (room as any).tags || [room.tag || 'Party'],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await setDoc(roomDocRef, sanitizeFirestoreObject(initialDocData), { merge: true });
        if (activeRoomIdRef.current !== safeInitialRoom.id) return;

        setActiveRoom({
          ...safeInitialRoom,
          joinedMembers:
            user?.id && !user.id.startsWith('u-')
              ? ([compactSelfMember] as unknown as User[])
              : [],
        });

        const myIdx = cleanInitialSeats.findIndex((s: any) => s.user?.id === user.id);
        setMySeatIndex(myIdx !== -1 ? myIdx : null);

        publishRoomEntryMessage(safeInitialRoom.id, entranceEventId, {
          userId: user.id,
          uniqueId: user.uniqueId || '',
          userName: user.name || 'Chatzo User',
          userAvatar: compactSelfAvatar,
          avatarFrame: resolveEffectiveVipFrame(user.avatarFrame, user.vipLevel ?? 0) || '',
          equippedBadge: user.equippedBadge || '',
          vipTier: user.vipTier || 'none',
          vipLevel: user.vipLevel ?? 0,
          createdTimeMs: entryNowMs,
        })
          .then(() => pruneRoomMessagesToLimit(safeInitialRoom.id, { force: true }))
          .catch(() => {});
      }
    } catch (e) {
      console.warn('Room initialization error:', e);
    }
  };

  // Automatically restore active chatroom session if the mobile OS reloaded the WebView while screen was off or in Recent Apps
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isAuthenticated || !user?.id || user.id.startsWith('u-')) return;
    if (activeRoomIdRef.current || activeRoom?.id) return;
    if (rooms.length === 0) return;
    if (hasAttemptedRoomSessionRestoreRef.current === user.id) return;

    try {
      const raw = window.localStorage.getItem(ACTIVE_ROOM_SESSION_STORAGE_KEY);
      if (!raw) {
        hasAttemptedRoomSessionRestoreRef.current = user.id;
        return;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.userId !== user.id || !parsed.roomId) {
        hasAttemptedRoomSessionRestoreRef.current = user.id;
        return;
      }
      const targetRoom = rooms.find((r) => r.id === parsed.roomId);
      if (!targetRoom) return;

      hasAttemptedRoomSessionRestoreRef.current = user.id;
      isRestoringRoomSessionRef.current = true;
      const shouldMinimize = Boolean(parsed.isMinimized);
      enterRoom(targetRoom).then(() => {
        if (shouldMinimize) {
          setIsRoomMinimized(true);
          saveActiveRoomSessionToStorage(targetRoom.id, targetRoom.title, true);
          setMainTabState('home');
          setCurrentScreenState('home');
        }
      });
    } catch {}
  }, [isAuthenticated, user?.id, rooms, activeRoom?.id]);

  const leaveRoom = () => {
    const leavingRoomId = activeRoom?.id || activeRoomIdRef.current;
    const prevSeatIndex = mySeatIndex;
    clearActiveRoomSessionFromStorage();

    const isSeatOccupiedByCurrentUser = (s: any) =>
      Boolean(
        s &&
          ((user?.id && (s?.user?.id === user.id || s?.uid === user.id)) ||
            (Boolean(user?.uniqueId) &&
              (s?.user?.uniqueId === user.uniqueId || s?.uniqueId === user.uniqueId)))
      );

    if (leavingRoomId) {
      broadcastSignal({ type: 'leave', targetId: 'all' }, leavingRoomId).catch(() => {});
    }
    markSeatExplicitlyVacated(user?.id, user?.uniqueId, prevSeatIndex);
    lastKnownSeatByUserRef.current.clear();
    activeRoomIdRef.current = null;
    myMicMutedRef.current = false;
    cleanupAllConnections();
    clearVoiceLevels();
    giftAnimationQueueRef.current = [];
    if (giftAnimationTimerRef.current) {
      window.clearTimeout(giftAnimationTimerRef.current);
      giftAnimationTimerRef.current = null;
    }
    activeGiftAnimationRef.current = null;
    setActiveGiftAnimation(null);
    seenGiftEventIdsRef.current.clear();
    setIsMusicPlayerOpenState(false);
    setIsMusicMinimized(false);
    setIsRoomDetailOpen(false);
    setIsRoomMinimized(false);
    setActiveRoom(null);
    setMySeatIndex(null);
    roomEnteredAtMsRef.current = 0;
    roomSelfEntryDocIdRef.current = '';
    roomSelfEntryMsgRef.current = null;
    setRoomMessages([]);
    setRoomSessionNonce((n) => n + 1);
    setMainTabState('home');
    setScreenHistory(['home']);
    setCurrentScreenState('home');

    if (leavingRoomId) {
      // Immediately update local rooms state so Home cards & re-entering the room never show stale user on seat
      setRooms((prev) =>
        prev.map((r) =>
          r.id === leavingRoomId
            ? {
                ...r,
                seats: (r.seats || []).map((s, idx) =>
                  isSeatOccupiedByCurrentUser(s)
                    ? (buildFirestoreSeatSlot(idx, null, { isLocked: Boolean(s?.isLocked) }) as unknown as Seat)
                    : s
                ),
                onlineCount: Math.max(0, (r.onlineCount || 1) - 1),
              }
            : r
        )
      );

      const leavingUserSnapshot = user?.id ? serializeUserForSeat(user) : null;
      const exitNowMs = Date.now();
      const exitEventId = `exit-${user?.id || 'user'}-${exitNowMs}`;

      const roomRef = doc(db, 'rooms', leavingRoomId);

      if (prevSeatIndex !== null) {
        syncRoomSeatDocs(leavingRoomId, [
          buildFirestoreSeatSlot(prevSeatIndex, null, { isLocked: false }),
        ]);
      }

      if (user?.id) {
        clearRtdbRoomMemberPresence({
          roomId: leavingRoomId,
          userId: user.id,
          seatIndex: prevSeatIndex,
          markOffline: false,
        }).catch(() => {});

        deleteDoc(doc(db, 'rooms', leavingRoomId, 'members', user.id))
          .then(async () => {
            // Reconcile exact remaining active members so onlineCount hits 0 immediately when room empties
            const remMembers = await getDocs(
              query(collection(db, 'rooms', leavingRoomId, 'members'), limit(50))
            );
            let activeRemaining = 0;
            const nowRem = Date.now();
            remMembers.forEach((mDoc) => {
              const md = mDoc.data({ serverTimestamps: 'estimate' }) as any;
              const mLastActive = extractRoomMemberLastSeenMs(md) || 0;
              if (mLastActive > 0 && nowRem - mLastActive <= ROOM_PRESENCE_STALE_THRESHOLD_MS) {
                activeRemaining += 1;
              } else {
                deleteDoc(doc(db, 'rooms', leavingRoomId, 'members', mDoc.id)).catch(() => {});
              }
            });
            await setDoc(
              roomRef,
              {
                onlineCount: activeRemaining,
                ...(activeRemaining === 0 ? { closedAtMs: exitNowMs } : {}),
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
            if (activeRemaining === 0) {
              schedulePostCloseRoomCleanup(leavingRoomId, exitNowMs);
            }
          })
          .catch(() => {});
      }

      if (prevSeatIndex !== null && rtdb && isRtdbAvailable()) {
        try {
          rtdbSet(rtdbRef(rtdb, `rooms_live/${leavingRoomId}/seats/${prevSeatIndex}`), null).catch(
            () => {}
          );
        } catch {}
      }

      let roomBecameClosed = false;
      const vacatedSeatIndices: number[] = [];
      runTransaction(db, async (transaction) => {
        const snap = await transaction.get(roomRef);
        if (!snap.exists()) return;
        const data = snap.data();
        const rawSeats: any[] = Array.isArray(data.seats) ? [...data.seats] : [];
        const updatedSeats = rawSeats.map((s, idx) => {
          if (isSeatOccupiedByCurrentUser(s)) {
            vacatedSeatIndices.push(idx);
            return buildFirestoreSeatSlot(idx, null, {
              isLocked: Boolean(s?.isLocked || s?.locked),
            });
          }
          return buildFirestoreSeatSlot(idx, s?.user || (s?.uid ? s : null), {
            isMuted: Boolean(s?.isMuted),
            isSpeaking: Boolean(s?.isSpeaking),
            occupiedAt: typeof s?.occupiedAt === 'number' ? s.occupiedAt : null,
            isLocked: Boolean(s?.isLocked || s?.locked),
            charisma: Number(s?.charisma || 0),
            charismaContributors: s?.charismaContributors,
          });
        });
        const nextOnline = Math.max(0, (Number(data.onlineCount) || 1) - 1);
        roomBecameClosed = nextOnline <= 0;
        const isLeavingMusicController = Boolean(
          user?.id && data?.musicState?.activeControllerUid === user.id
        );
        transaction.update(
          roomRef,
          sanitizeFirestoreObject({
            seats: updatedSeats,
            onlineCount: nextOnline,
            ...(isLeavingMusicController
              ? {
                  musicStartedAtServer: null,
                  musicState: {
                    currentTrackId: null,
                    currentTrackUrl: null,
                    trackId: null,
                    audioUrl: null,
                    title: 'No Song Selected',
                    artist: 'Tap ADD to add your song',
                    duration: 0,
                    isPlaying: false,
                    startedAt: 0,
                    startedAtServerTime: 0,
                    pausedAt: exitNowMs,
                    playbackPositionSec: 0,
                    volume:
                      typeof data?.musicState?.volume === 'number'
                        ? data.musicState.volume
                        : 0.7,
                    updatedByUid: user!.id,
                    updatedBy: user!.id,
                    activeControllerUid: null,
                    activeControllerName: null,
                    activeControllerRole: null,
                    isLocalStream: false,
                    changeNonce: exitNowMs,
                    isLooping:
                      data?.musicState?.isLooping !== undefined
                        ? Boolean(data.musicState.isLooping)
                        : true,
                    isShuffle: Boolean(data?.musicState?.isShuffle),
                    playlist: [],
                  },
                }
              : {}),
            ...(roomBecameClosed ? { closedAtMs: exitNowMs } : {}),
            ...(leavingUserSnapshot
              ? {
                  lastExit: {
                    id: exitEventId,
                    user: leavingUserSnapshot,
                    timestamp: exitNowMs,
                  },
                }
              : {}),
            updatedAt: serverTimestamp(),
          })
        );
      })
        .then(() => {
          if (vacatedSeatIndices.length > 0) {
            syncRoomSeatDocs(
              leavingRoomId,
              vacatedSeatIndices.map((idx) => buildFirestoreSeatSlot(idx, null))
            );
          }
          if (roomBecameClosed) {
            schedulePostCloseRoomCleanup(leavingRoomId, exitNowMs);
          }
        })
        .catch(() => {});
    }
  };

  // REAL-TIME SEAT SWITCH (OPTIMISTIC UI + CLOUD FIRESTORE SYNC + AUTOMATIC MIC ACTIVATION)
  const switchSeat = async (targetSeatIndex: number, _swapWithOccupant?: boolean): Promise<void> => {
    if (!activeRoom || !user?.id) return;

    const isSuper =
      user.role === 'superadmin' ||
      (typeof user.email === 'string' && user.email.toLowerCase().trim() === 'alimansuri7835@gmail.com') ||
      String(user.uniqueId || '').trim() === '78350001';
    const isHostOrAdmin =
      isSuper ||
      activeRoom.host?.id === user.id ||
      (Boolean(user.uniqueId) && activeRoom.host?.uniqueId === user.uniqueId) ||
      Boolean(user.isAdmin) ||
      isRoomAdminMemberMatch(activeRoom, user, roomAdmins[activeRoom.id] || []);

    const roomLvl = clampRoomLevel(Number(activeRoom.level ?? 0));
    const levelSeatCap = activeRoom.isOfficialChatroom
      ? CHATZO_OFFICIAL_SEAT_COUNT
      : activeRoom.isOfficialOffice
      ? 10
      : getSeatCapacityForRoomLevel(roomLvl);
    const capacity = Math.max(
      levelSeatCap,
      Number(activeRoom.seatCapacity) || 8,
      (activeRoom.seats || []).length,
      targetSeatIndex + 1
    );

    const cleanUser = serializeUserForSeat(user);
    const localSlot = activeRoom.seats?.[targetSeatIndex];
    if (localSlot?.user && localSlot.user.id !== user.id && !_swapWithOccupant) {
      showToast('Seat is already occupied by another user', 'error');
      return;
    }
    if (localSlot?.isLocked && !isHostOrAdmin) {
      showToast('This seat is locked', 'error');
      return;
    }

    // 1. Build padded seats array up to `capacity` (supports NO.1 to NO.20 seamlessly)
    const paddedLocalSeats: any[] = Array.isArray(activeRoom.seats) ? [...activeRoom.seats] : [];
    while (paddedLocalSeats.length < capacity) {
      paddedLocalSeats.push({
        index: paddedLocalSeats.length,
        user: null,
        isMuted: false,
        isLocked: false,
        charisma: 0,
        charismaContributors: [],
      });
    }

    const previousLocalIdx = paddedLocalSeats.findIndex((s) => s?.user && s.user.id === user.id);
    const previousLocalSeat = previousLocalIdx !== -1 ? paddedLocalSeats[previousLocalIdx] : null;
    const wasAlreadySeated =
      previousLocalIdx !== -1 || (mySeatIndex !== null && mySeatIndex !== undefined);

    // Check if user is force-muted by room host/admin
    const isForceMutedByAdmin = Boolean(
      activeRoom.host?.id !== user.id &&
        (activeRoom.mutedUsers || []).some(
          (m) => m.userId === user.id && m.isMicMuted !== false
        )
    );

    // CRITICAL: Preserve exact mic mute state when switching seats!
    // Never auto-unmute a muted speaker when moving from Seat A -> Seat B.
    const preservedIsMuted = isForceMutedByAdmin
      ? true
      : wasAlreadySeated
      ? Boolean(myMicMutedRef.current || previousLocalSeat?.isMuted || !isMicOn)
      : Boolean(activeRoom.autoMuteOnSeat);

    myMicMutedRef.current = preservedIsMuted;

    const occupiedNowMs = Date.now();
    const swappedOccupant =
      _swapWithOccupant && localSlot?.user && localSlot.user.id !== user.id
        ? serializeUserForSeat(localSlot.user)
        : null;

    const optimisticSeats = paddedLocalSeats.map((s, idx) => {
      if (idx === targetSeatIndex) {
        return buildFirestoreSeatSlot(idx, (cleanUser as unknown as User) || user, {
          isMuted: preservedIsMuted,
          isSpeaking: false,
          occupiedAt: occupiedNowMs,
          isLocked: Boolean(s?.isLocked),
          charisma: previousLocalSeat
            ? Number(previousLocalSeat.charisma || 0)
            : Number(s?.charisma || 0),
          charismaContributors:
            previousLocalSeat &&
            sanitizeCharismaContributors(previousLocalSeat.charismaContributors).length > 0
              ? sanitizeCharismaContributors(previousLocalSeat.charismaContributors)
              : sanitizeCharismaContributors(s?.charismaContributors),
        });
      }
      if (s?.user && s.user.id === user.id) {
        return buildFirestoreSeatSlot(idx, swappedOccupant, {
          isMuted: swappedOccupant ? Boolean(localSlot?.isMuted) : false,
          isSpeaking: false,
          occupiedAt: swappedOccupant ? occupiedNowMs : null,
          isLocked: Boolean(s?.isLocked),
          charisma: 0,
          charismaContributors: [],
        });
      }
      return buildFirestoreSeatSlot(idx, s?.user || (s?.uid ? s : null), {
        isMuted: Boolean(s?.isMuted),
        isSpeaking: Boolean(s?.isSpeaking),
        occupiedAt: typeof s?.occupiedAt === 'number' ? s.occupiedAt : null,
        isLocked: Boolean(s?.isLocked),
        charisma: Number(s?.charisma || 0),
        charismaContributors: s?.charismaContributors,
      });
    });

    // 2. Immediately assign seat locally (0ms latency so user's avatar & ID appear on the seat right away)
    explicitlyVacatedRef.current.delete(user.id);
    if (user.uniqueId) explicitlyVacatedRef.current.delete(user.uniqueId);
    explicitlyVacatedRef.current.delete(`seat:${targetSeatIndex}`);
    cacheProfileEntry(seatProfileCacheRef.current, user);
    lastSeatSwitchAtRef.current = Date.now();
    setMySeatIndex(targetSeatIndex);
    setActiveRoom((prev) =>
      prev
        ? {
            ...prev,
            seatCapacity: Math.max(prev.seatCapacity || 8, capacity),
            seats: optimisticSeats as unknown as Seat[],
          }
        : null
    );
    soundEngine.playClick();
    showToast(
      preservedIsMuted
        ? `Moved to Seat NO.${targetSeatIndex + 1} (Mic Muted 🔇)`
        : `You took Seat NO.${targetSeatIndex + 1}! 🎙️`,
      'success'
    );

    // 3. Respect preserved mute state: ONLY enable microphone track if NOT muted!
    // If muted, explicitly enforce audioTrack.enabled = false without touching mic permission.
    let micActivationPromise: Promise<MediaStream | null> = Promise.resolve(null);
    if (preservedIsMuted) {
      disableMicOnSeat(false);
    } else {
      micActivationPromise = enableMicOnSeat(targetSeatIndex).catch(() => null);
    }

    try {
      const targetRoomId = activeRoom.id;
      const roomRef = doc(db, 'rooms', targetRoomId);
      const changedSlotsForMirror: Array<ReturnType<typeof buildFirestoreSeatSlot>> = [];

      registerRtdbSeatOccupancy({
        roomId: targetRoomId,
        userId: user.id,
        uniqueId: user.uniqueId,
        seatIndex: targetSeatIndex,
        prevSeatIndex: previousLocalIdx !== -1 ? previousLocalIdx : mySeatIndex,
        isMuted: preservedIsMuted,
      }).catch(() => {});

      await runTransaction(db, async (transaction) => {
        const roomSnap = await transaction.get(roomRef);
        if (!roomSnap.exists()) {
          changedSlotsForMirror.push(optimisticSeats[targetSeatIndex]);
          transaction.set(
            roomRef,
            sanitizeFirestoreObject({
              id: targetRoomId,
              title: activeRoom.title || 'Chatzo Voice Room',
              host: serializeUserForSeat(activeRoom.host || user),
              hostUid: activeRoom.host?.id || user.id,
              level: roomLvl,
              seatCapacity: capacity,
              seats: optimisticSeats,
              isLive: true,
              isRealUserRoom: true,
              updatedAt: serverTimestamp(),
            }),
            { merge: true }
          );
          return;
        }

        const data = roomSnap.data();
        const docCapacity = Math.max(Number(data.seatCapacity) || 8, capacity, targetSeatIndex + 1);
        const rawSeats: any[] = Array.isArray(data.seats) ? [...data.seats] : [];

        while (rawSeats.length < docCapacity) {
          rawSeats.push(buildFirestoreSeatSlot(rawSeats.length, null));
        }

        const targetSlot = rawSeats[targetSeatIndex];
        if (targetSlot?.user && targetSlot.user.id !== user.id && !_swapWithOccupant) {
          throw new Error('Seat is already occupied by another user');
        }

        if (targetSlot?.isLocked && !isHostOrAdmin) {
          throw new Error('This seat is locked');
        }

        const previousUserSeat = rawSeats.find((s) => s?.user && s.user.id === user.id);
        const carriedCharisma = previousUserSeat ? Number(previousUserSeat.charisma || 0) : 0;
        const carriedContributors = previousUserSeat
          ? sanitizeCharismaContributors(previousUserSeat.charismaContributors)
          : [];
        const docSwappedOccupant =
          _swapWithOccupant && targetSlot?.user && targetSlot.user.id !== user.id
            ? serializeUserForSeat(targetSlot.user)
            : null;

        // Carry over authoritative mute state if already seated in Firestore too
        const effectiveTxMuted = isForceMutedByAdmin
          ? true
          : previousUserSeat
          ? Boolean(myMicMutedRef.current || previousUserSeat.isMuted)
          : preservedIsMuted;

        changedSlotsForMirror.length = 0;
        const updatedSeats = rawSeats.map((s, idx) => {
          if (idx === targetSeatIndex) {
            const nextOccupied = buildFirestoreSeatSlot(idx, cleanUser, {
              isMuted: effectiveTxMuted,
              isSpeaking: false,
              occupiedAt: occupiedNowMs,
              isLocked: Boolean(s?.isLocked),
              charisma: carriedCharisma || Number(s?.charisma || 0),
              charismaContributors:
                carriedContributors.length > 0
                  ? carriedContributors
                  : sanitizeCharismaContributors(s?.charismaContributors),
            });
            changedSlotsForMirror.push(nextOccupied);
            return nextOccupied;
          }
          if (s?.user && s.user.id === user.id) {
            const vacated = buildFirestoreSeatSlot(idx, docSwappedOccupant, {
              isMuted: docSwappedOccupant ? Boolean(targetSlot?.isMuted) : false,
              isSpeaking: false,
              occupiedAt: docSwappedOccupant ? occupiedNowMs : null,
              isLocked: Boolean(s?.isLocked),
              charisma: 0,
              charismaContributors: [],
            });
            changedSlotsForMirror.push(vacated);
            return vacated;
          }
          return buildFirestoreSeatSlot(idx, s?.user || (s?.uid ? s : null), {
            isMuted: Boolean(s?.isMuted),
            isSpeaking: Boolean(s?.isSpeaking),
            occupiedAt: typeof s?.occupiedAt === 'number' ? s.occupiedAt : null,
            isLocked: Boolean(s?.isLocked),
            charisma: Number(s?.charisma || 0),
            charismaContributors: s?.charismaContributors,
          });
        });

        transaction.update(
          roomRef,
          sanitizeFirestoreObject({
            seatCapacity: docCapacity,
            seats: updatedSeats,
            updatedAt: serverTimestamp(),
          })
        );
      }).catch(async (txErr: any) => {
        if (
          txErr?.message === 'Seat is already occupied by another user' ||
          txErr?.message === 'This seat is locked'
        ) {
          throw txErr;
        }
        // Fallback: fetch latest server seats first so we NEVER overwrite another seated user
        let mergedSeats = optimisticSeats;
        try {
          const freshSnap = await getDoc(roomRef);
          if (freshSnap.exists() && Array.isArray(freshSnap.data()?.seats)) {
            const freshRaw: any[] = [...freshSnap.data().seats];
            const freshCap = Math.max(
              Number(freshSnap.data()?.seatCapacity) || 8,
              capacity,
              targetSeatIndex + 1
            );
            while (freshRaw.length < freshCap) {
              freshRaw.push(buildFirestoreSeatSlot(freshRaw.length, null));
            }
            const freshTarget = freshRaw[targetSeatIndex];
            if (freshTarget?.user && freshTarget.user.id !== user.id && !_swapWithOccupant) {
              throw new Error('Seat is already occupied by another user');
            }
            mergedSeats = freshRaw.map((s, idx) => {
              if (idx === targetSeatIndex) {
                return buildFirestoreSeatSlot(idx, cleanUser, {
                  isMuted: preservedIsMuted,
                  isSpeaking: false,
                  occupiedAt: occupiedNowMs,
                  isLocked: Boolean(s?.isLocked),
                  charisma: Number(s?.charisma || 0),
                  charismaContributors: s?.charismaContributors,
                });
              }
              if (s?.user && s.user.id === user.id) {
                return buildFirestoreSeatSlot(idx, null, {
                  isLocked: Boolean(s?.isLocked),
                });
              }
              return buildFirestoreSeatSlot(idx, s?.user || (s?.uid ? s : null), {
                isMuted: Boolean(s?.isMuted),
                isSpeaking: Boolean(s?.isSpeaking),
                occupiedAt: typeof s?.occupiedAt === 'number' ? s.occupiedAt : null,
                isLocked: Boolean(s?.isLocked),
                charisma: Number(s?.charisma || 0),
                charismaContributors: s?.charismaContributors,
              });
            });
          }
        } catch (mergeErr: any) {
          if (mergeErr?.message === 'Seat is already occupied by another user') {
            throw mergeErr;
          }
        }
        await setDoc(
          roomRef,
          sanitizeFirestoreObject({
            seatCapacity: Math.max(capacity, mergedSeats.length),
            seats: mergedSeats,
            updatedAt: serverTimestamp(),
          }),
          { merge: true }
        );
      });

      // Mirror changed seat docs to rooms/{roomId}/seats/{seatIndex}
      if (changedSlotsForMirror.length > 0) {
        syncRoomSeatDocs(targetRoomId, changedSlotsForMirror);
      } else {
        const fallbackSlots = [optimisticSeats[targetSeatIndex]];
        if (previousLocalIdx !== -1 && previousLocalIdx !== targetSeatIndex) {
          fallbackSlots.push(optimisticSeats[previousLocalIdx]);
        }
        syncRoomSeatDocs(targetRoomId, fallbackSlots);
      }

      if (!preservedIsMuted) {
        const micStream = await micActivationPromise;
        if (!micStream) {
          // Hardware mic unavailable/denied -> keep user seated on targetSeatIndex with muted indicator
          myMicMutedRef.current = true;
          setActiveRoom((prev) =>
            prev
              ? {
                  ...prev,
                  seats: prev.seats.map((s, idx) =>
                    idx === targetSeatIndex ? { ...s, isMuted: true } : s
                  ),
                }
              : null
          );
          runTransaction(db, async (transaction) => {
            const snap = await transaction.get(roomRef);
            if (!snap.exists()) return;
            const rawSeats: any[] = Array.isArray(snap.data().seats) ? [...snap.data().seats] : [];
            const nextSeats = rawSeats.map((s, idx) =>
              idx === targetSeatIndex && s?.user?.id === user.id
                ? buildFirestoreSeatSlot(idx, s.user, {
                    isMuted: true,
                    isSpeaking: false,
                    occupiedAt: typeof s?.occupiedAt === 'number' ? s.occupiedAt : occupiedNowMs,
                    isLocked: Boolean(s?.isLocked),
                    charisma: Number(s?.charisma || 0),
                    charismaContributors: s?.charismaContributors,
                  })
                : s
            );
            transaction.update(
              roomRef,
              sanitizeFirestoreObject({
                seats: nextSeats,
                updatedAt: serverTimestamp(),
              })
            );
          }).catch(() => {});
          syncRoomSeatDocs(targetRoomId, [
            buildFirestoreSeatSlot(targetSeatIndex, cleanUser, {
              isMuted: true,
              isSpeaking: false,
              occupiedAt: occupiedNowMs,
            }),
          ]);
          showToast('Seat claimed! Tap Mic to allow microphone access.', 'info');
        }
      }
    } catch (err: any) {
      showToast(err?.message || 'Seat could not be taken', 'error');
    }
  };

  const takeSeat = async (seatIndex: number) => switchSeat(seatIndex);

  const leaveSeat = async (): Promise<void> => {
    if (!activeRoom || !user?.id) return;

    // Stop local microphone track and transition peer connections to receive-only
    myMicMutedRef.current = false;
    disableMicOnSeat(true);

    const prevSeatIndex = mySeatIndex;
    markSeatExplicitlyVacated(user.id, user.uniqueId, prevSeatIndex);
    setMySeatIndex(null);
    setActiveRoom((prev) =>
      prev
        ? {
            ...prev,
            seats: (prev.seats || []).map((s, idx) =>
              idx === prevSeatIndex || isSeatMatchingUser(s, user.id, user.uniqueId)
                ? (buildFirestoreSeatSlot(idx, null, { isLocked: Boolean(s?.isLocked) }) as unknown as Seat)
                : s
            ),
          }
        : null
    );
    soundEngine.playClick();
    showToast('Left the microphone seat', 'info');

    clearRtdbSeatOccupancy({
      roomId: activeRoom.id,
      userId: user.id,
      seatIndex: prevSeatIndex,
    }).catch(() => {});

    try {
      const roomRef = doc(db, 'rooms', activeRoom.id);
      const vacatedSlots: Array<ReturnType<typeof buildFirestoreSeatSlot>> = [];
      await runTransaction(db, async (transaction) => {
        const roomSnap = await transaction.get(roomRef);
        if (!roomSnap.exists()) return;
        const data = roomSnap.data();
        const rawSeats: any[] = Array.isArray(data.seats) ? [...data.seats] : [];

        vacatedSlots.length = 0;
        const updatedSeats = rawSeats.map((s, idx) => {
          if (idx === prevSeatIndex || (s?.user && s.user.id === user.id)) {
            const emptySlot = buildFirestoreSeatSlot(idx, null, {
              isLocked: Boolean(s?.isLocked),
            });
            vacatedSlots.push(emptySlot);
            return emptySlot;
          }
          return buildFirestoreSeatSlot(idx, s?.user || (s?.uid ? s : null), {
            isMuted: Boolean(s?.isMuted),
            isSpeaking: Boolean(s?.isSpeaking),
            occupiedAt: typeof s?.occupiedAt === 'number' ? s.occupiedAt : null,
            isLocked: Boolean(s?.isLocked),
            charisma: Number(s?.charisma || 0),
            charismaContributors: s?.charismaContributors,
          });
        });

        transaction.update(
          roomRef,
          sanitizeFirestoreObject({
            seats: updatedSeats,
            updatedAt: serverTimestamp(),
          })
        );
      });

      if (vacatedSlots.length > 0) {
        syncRoomSeatDocs(activeRoom.id, vacatedSlots);
      } else if (prevSeatIndex !== null) {
        syncRoomSeatDocs(activeRoom.id, [buildFirestoreSeatSlot(prevSeatIndex, null)]);
      }
    } catch {
      // Ignore transient leave-seat errors as optimistic state is already applied
    }
  };

  // WEBRTC FULL-DUPLEX LIVE VOICE TOGGLE (MIC STATUS VIA RTDB + FIRESTORE FALLBACK)
  const toggleMic = async (): Promise<void> => {
    soundEngine.playClick();

    const foundSeatIdx = activeRoom?.seats?.findIndex((s) => s?.user?.id === user.id) ?? -1;
    let targetSeatIdx =
      mySeatIndex !== null && mySeatIndex !== undefined
        ? mySeatIndex
        : foundSeatIdx >= 0
        ? foundSeatIdx
        : null;

    if (targetSeatIdx === null && activeRoom) {
      const openSeat = activeRoom.seats?.find((s) => !s.user && !s.isLocked);
      if (openSeat) {
        await switchSeat(openSeat.index);
        targetSeatIdx = openSeat.index;
      } else {
        showToast('Take a mic seat first to speak!', 'info');
        return;
      }
    }

    if (targetSeatIdx === null) {
      showToast('Take a mic seat first to speak!', 'info');
      return;
    }

    const persistMicMuteState = async (muted: boolean) => {
      myMicMutedRef.current = muted;
      if (!activeRoom || targetSeatIdx === null) return;
      setActiveRoom((prev) =>
        prev
          ? {
              ...prev,
              seats: prev.seats.map((s, idx) =>
                idx === targetSeatIdx || s.user?.id === user.id
                  ? { ...s, isMuted: muted, isSpeaking: muted ? false : s.isSpeaking }
                  : s
              ),
            }
          : null
      );

      const roomRef = doc(db, 'rooms', activeRoom.id);
      let updatedMySlot: ReturnType<typeof buildFirestoreSeatSlot> | null = null;
      runTransaction(db, async (transaction) => {
        const snap = await transaction.get(roomRef);
        if (!snap.exists()) return;
        const rawSeats: any[] = Array.isArray(snap.data().seats) ? [...snap.data().seats] : [];
        const updatedSeats = rawSeats.map((s, idx) => {
          const isMySlot = idx === targetSeatIdx || s?.user?.id === user.id;
          const slot = buildFirestoreSeatSlot(idx, s?.user || (s?.uid ? s : null), {
            isMuted: isMySlot ? muted : Boolean(s?.isMuted),
            isSpeaking: isMySlot ? false : Boolean(s?.isSpeaking),
            occupiedAt: typeof s?.occupiedAt === 'number' ? s.occupiedAt : null,
            isLocked: Boolean(s?.isLocked),
            charisma: Number(s?.charisma || 0),
            charismaContributors: s?.charismaContributors,
          });
          if (isMySlot) {
            updatedMySlot = slot;
          }
          return slot;
        });
        transaction.update(roomRef, {
          seats: updatedSeats,
          updatedAt: serverTimestamp(),
        });
      })
        .then(() => {
          if (updatedMySlot) {
            syncRoomSeatDocs(activeRoom.id, [updatedMySlot]);
          }
        })
        .catch(console.warn);
    };

    if (!isMicOn) {
      if (activeRoom && activeRoom.host?.id !== user.id) {
        const activeMute = (activeRoom.mutedUsers || []).find(
          (m) => m.userId === user.id && m.isMicMuted !== false
        );
        if (activeMute) {
          showToast('🔇 You are mic-muted by the room host/admin.', 'error');
          return;
        }
      }

      try {
        const enabled = await enableMicOnSeat(targetSeatIdx);
        if (!enabled) {
          await persistMicMuteState(true);
          showToast('Microphone permission required for voice audio!', 'error');
          return;
        }
        await persistMicMuteState(false);
        showToast('Microphone ON! Live voice active 🎙️', 'success');
      } catch (err) {
        console.warn('[toggleMic] Failed to enable mic:', err);
        await persistMicMuteState(true);
        showToast('Please allow Microphone permission in browser/app settings', 'error');
      }
    } else {
      disableMicOnSeat(false);
      showToast('Microphone muted', 'info');
      await persistMicMuteState(true);
    }
  };

  const toggleSpeaker = () => {
    const nextSpeakerState = !isSpeakerOn;
    setSpeakerEnabled(nextSpeakerState);
    showToast(nextSpeakerState ? 'Speaker active 🔊' : 'Speaker muted 🔇', 'info');
  };

  // REAL-TIME ROOM MESSAGE SENDER (RTDB-FIRST WITH FIRESTORE FALLBACK)
  const sendRoomMessage = async (
    text: string,
    type: 'chat' | 'action' | 'system' | 'emoji' = 'chat',
    emojiDetails?: any
  ): Promise<void> => {
    if (!text.trim() || !activeRoom || !user?.id) return;
    const cleanText = text.trim();

    const resolveCurrentUserTournamentMeta = () => {
      const ranked = [...(tournamentTeams || [])]
        .filter((t) => t && t.status !== 'pending' && t.status !== 'rejected')
        .sort((a, b) => {
          const ptsDiff = Number(b.totalTournamentPoints || 0) - Number(a.totalTournamentPoints || 0);
          if (ptsDiff !== 0) return ptsDiff;
          return (a.teamRank || 9999) - (b.teamRank || 9999);
        });
      const teamIdx = ranked.findIndex(
        (t) =>
          (user.teamId && t.id === user.teamId) ||
          t.ownerId === user.id ||
          (Array.isArray(t.members) && t.members.some((m) => m.userId === user.id))
      );
      if (teamIdx >= 0) {
        return {
          tournamentTeamName: ranked[teamIdx].name,
          tournamentTeamRank: teamIdx + 1,
        };
      }
      return {};
    };
    const senderTournamentMeta = resolveCurrentUserTournamentMeta();
    const senderWornMedals = Array.isArray(user.wornMedals) ? user.wornMedals.slice(0, 3) : [];
    const senderChatBubble =
      typeof user.chatBubble === 'string' && user.chatBubble.trim() ? user.chatBubble.trim() : '';

    const nowMs = Date.now();
    const newMsgPayload: Record<string, any> = {
      userId: user.id,
      uniqueId: user.uniqueId || '',
      userName: user.name,
      userAvatar: sanitizeCompactAvatar(user.avatar),
      avatarFrame: resolveEffectiveVipFrame(user.avatarFrame, user.vipLevel ?? 0) || '',
      equippedBadge: user.equippedBadge || '',
      ...(senderWornMedals.length > 0 ? { wornMedals: senderWornMedals } : {}),
      ...(senderChatBubble ? { chatBubble: senderChatBubble } : {}),
      ...senderTournamentMeta,
      vipTier: user.vipTier || 'none',
      vipLevel: user.vipLevel ?? 0,
      userRole: user.role || 'user',
      type: type,
      text: cleanText,
      createdTimeMs: nowMs,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    if (emojiDetails) {
      newMsgPayload.emojiDetails = emojiDetails;
    }

    soundEngine.playClick();

    // Instant 0ms optimistic render so chat feels ultra-fast while Firestore syncs in <300ms
    const optimisticId = `opt-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
    const optimisticMsg: RoomChatMessage = {
      id: optimisticId,
      userId: user.id,
      uniqueId: user.uniqueId || '',
      userName: user.name,
      userAvatar: sanitizeCompactAvatar(user.avatar),
      avatarFrame: resolveEffectiveVipFrame(user.avatarFrame, user.vipLevel ?? 0) || '',
      equippedBadge: user.equippedBadge || '',
      ...(senderWornMedals.length > 0 ? { wornMedals: senderWornMedals } : {}),
      ...(senderChatBubble ? { chatBubble: senderChatBubble } : {}),
      ...senderTournamentMeta,
      vipTier: user.vipTier || 'none',
      vipLevel: user.vipLevel ?? 0,
      userRole: user.role || 'user',
      type,
      text: cleanText,
      timestamp: newMsgPayload.timestamp,
      ...(emojiDetails ? { emojiDetails } : {}),
    };
    setRoomMessages((prev) => {
      const next = [...prev, optimisticMsg];
      return next.length > 20 ? next.slice(next.length - 20) : next;
    });

    try {
      await addDoc(collection(db, 'rooms', activeRoom.id, 'messages'), {
        ...newMsgPayload,
        createdAt: serverTimestamp(),
      });
      pruneRoomMessagesToLimit(activeRoom.id).catch(() => {});
    } catch (err) {
      console.error('Error sending room message:', err);
    }
  };

  const sendOfficialAdminMessage = async (adminUser: User, text: string) => {
    if (!activeRoom?.id) return;
    const nowMs = Date.now();
    const adminPayload = {
      userId: adminUser.id || 'admin-system',
      userName: adminUser.name || 'Chatzo Official Admin',
      userAvatar: adminUser.avatar || '',
      vipTier: 'SVIP',
      userRole: adminUser.role || 'superadmin',
      type: 'chat',
      text: text,
      createdTimeMs: nowMs,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    try {
      const pushedRtdb = isRtdbAvailable()
        ? await pushRtdbRoomMessage(activeRoom.id, adminPayload)
        : false;
      if (!pushedRtdb) {
        await addDoc(collection(db, 'rooms', activeRoom.id, 'messages'), {
          ...adminPayload,
          createdAt: serverTimestamp(),
        });
        pruneRoomMessagesToLimit(activeRoom.id).catch(() => {});
      }
    } catch (err) {
      console.error('Error sending official admin message:', err);
    }
  };

  const sendRoomAnimatedEmoji = async (emoji: AnimatedEmojiItem, optionalText?: string) => {
    if (!activeRoom || !user?.id) return;
    const nowMs = Date.now();
    const compactAvatar = sanitizeCompactAvatar(user.avatar);
    const tsText = new Date(nowMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const rankedTeamsForEmoji = [...(tournamentTeams || [])]
      .filter((t) => t && t.status !== 'pending' && t.status !== 'rejected')
      .sort((a, b) => {
        const ptsDiff = Number(b.totalTournamentPoints || 0) - Number(a.totalTournamentPoints || 0);
        if (ptsDiff !== 0) return ptsDiff;
        return (a.teamRank || 9999) - (b.teamRank || 9999);
      });
    const emojiTeamIdx = rankedTeamsForEmoji.findIndex(
      (t) =>
        (user.teamId && t.id === user.teamId) ||
        t.ownerId === user.id ||
        (Array.isArray(t.members) && t.members.some((m) => m.userId === user.id))
    );
    const emojiTournamentMeta =
      emojiTeamIdx >= 0
        ? {
            tournamentTeamName: rankedTeamsForEmoji[emojiTeamIdx].name,
            tournamentTeamRank: emojiTeamIdx + 1,
          }
        : {};
    const emojiWornMedals = Array.isArray(user.wornMedals) ? user.wornMedals.slice(0, 3) : [];
    const emojiChatBubble =
      typeof user.chatBubble === 'string' && user.chatBubble.trim() ? user.chatBubble.trim() : '';

    const emojiPayload = sanitizeFirestoreObject({
      userId: user.id,
      uniqueId: user.uniqueId || '',
      userName: user.name,
      userAvatar: compactAvatar,
      avatarFrame: resolveEffectiveVipFrame(user.avatarFrame, user.vipLevel ?? 0) || '',
      equippedBadge: user.equippedBadge || '',
      ...(emojiWornMedals.length > 0 ? { wornMedals: emojiWornMedals } : {}),
      ...(emojiChatBubble ? { chatBubble: emojiChatBubble } : {}),
      ...emojiTournamentMeta,
      vipTier: user.vipTier || 'none',
      vipLevel: user.vipLevel ?? 0,
      userRole: user.role || 'user',
      type: 'emoji',
      text: optionalText ? `${emoji.name}: ${optionalText}` : emoji.name,
      emojiDetails: emoji,
      createdTimeMs: nowMs,
      timestamp: tsText,
    });

    // Instant 0ms optimistic render for sender while Firestore syncs to all room users in real time
    const optimisticEmojiMsg: RoomChatMessage = {
      id: `opt-emoji-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      userId: user.id,
      uniqueId: user.uniqueId || '',
      userName: user.name,
      userAvatar: compactAvatar,
      avatarFrame: resolveEffectiveVipFrame(user.avatarFrame, user.vipLevel ?? 0) || '',
      equippedBadge: user.equippedBadge || '',
      ...(emojiWornMedals.length > 0 ? { wornMedals: emojiWornMedals } : {}),
      ...(emojiChatBubble ? { chatBubble: emojiChatBubble } : {}),
      ...emojiTournamentMeta,
      vipTier: user.vipTier || 'none',
      vipLevel: user.vipLevel ?? 0,
      userRole: user.role || 'user',
      type: 'emoji',
      text: emojiPayload.text,
      emojiDetails: emoji,
      timestamp: tsText,
    };
    setRoomMessages((prev) => {
      const next = [...prev, optimisticEmojiMsg];
      return next.length > 20 ? next.slice(next.length - 20) : next;
    });

    try {
      await addDoc(collection(db, 'rooms', activeRoom.id, 'messages'), {
        ...emojiPayload,
        createdAt: serverTimestamp(),
      });
      pruneRoomMessagesToLimit(activeRoom.id).catch(() => {});
    } catch (err) {
      console.error('Error sending animated emoji:', err);
    }
  };

  const seatEmojiTimerRef = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const dismissFloatingEmoji = () => setActiveFloatingEmoji(null);
  const dismissSeatEmoji = (id?: string) => {
    if (!id) {
      setActiveSeatEmojis([]);
      return;
    }
    setActiveSeatEmojis((prev) => prev.filter((item) => item.id !== id));
  };
  const triggerSeatEmoji = (
    emoji: AnimatedEmojiItem,
    seatIndex?: number,
    direction: 'center' | 'left' | 'right' | 'both' | 'travel' = 'center',
    _optionalText?: string,
    animationStyle: 'floating' | 'travel' | 'kiss' = 'floating'
  ) => {
    const foundSeatIdx = activeRoom?.seats?.findIndex((s) => s?.user?.id === user?.id);
    const resolvedSeatIndex =
      seatIndex !== undefined && seatIndex !== null
        ? seatIndex
        : mySeatIndex !== null && mySeatIndex !== undefined
        ? mySeatIndex
        : foundSeatIdx !== undefined && foundSeatIdx >= 0
        ? foundSeatIdx
        : 4;

    if (seatEmojiTimerRef.current[resolvedSeatIndex]) {
      clearTimeout(seatEmojiTimerRef.current[resolvedSeatIndex]);
    }

    const eventId = `seat-emoji-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newSeatEmoji: ActiveSeatEmoji = {
      id: eventId,
      seatIndex: resolvedSeatIndex,
      direction,
      animationStyle,
      emoji,
      senderName: user?.name || 'User',
      senderAvatar: user?.avatar || '',
      createdAt: Date.now(),
    };

    setActiveSeatEmojis((prev) => [
      ...prev.filter((item) => item.seatIndex !== resolvedSeatIndex),
      newSeatEmoji,
    ]);

    seatEmojiTimerRef.current[resolvedSeatIndex] = setTimeout(() => {
      setActiveSeatEmojis((prev) => prev.filter((item) => item.id !== eventId));
      delete seatEmojiTimerRef.current[resolvedSeatIndex];
    }, 5000);
  };

  const recordVipSpendInFirestore = (
    coinsSpent: number,
    deltas?: { coinDelta?: number; diamondDelta?: number },
    rethrowOnError: boolean = false
  ): Promise<void> => {
    const cleanSpend = Math.max(0, Math.floor(coinsSpent || 0));
    if (cleanSpend <= 0) return Promise.resolve();

    // VIP Level increases ONLY from real-money payment recharges (never from gifting or coin spending).
    // Only record contribution / totalCoinsSpent and optional wallet balance deltas here.
    const activeUser = userRef.current;
    if (activeUser?.id && !activeUser.id.startsWith('u-')) {
      const userDocRef = doc(db, 'users', activeUser.id);
      const updatePayload: Record<string, any> = {
        totalCoinsSpent: increment(cleanSpend),
        contribution: increment(cleanSpend),
        updatedAt: serverTimestamp(),
      };
      if (deltas?.coinDelta && deltas.coinDelta !== 0) {
        updatePayload.coins = increment(deltas.coinDelta);
      }
      if (deltas?.diamondDelta && deltas.diamondDelta !== 0) {
        updatePayload.diamonds = increment(deltas.diamondDelta);
      }

      const writePromise = setDoc(userDocRef, updatePayload, { merge: true });
      return rethrowOnError ? writePromise : writePromise.catch(() => {});
    }
    return Promise.resolve();
  };

  const sendGift = (
    toUserId: string,
    gift: GiftItem,
    combo: number = 1,
    explicitReceiverSeatIdx?: number,
    bagOptions?: { fromBag?: boolean; bagItemId?: string }
  ) => {
    const isFromBag = Boolean(bagOptions?.fromBag && bagOptions?.bagItemId);
    const bagItemId = bagOptions?.bagItemId;
    const unitGiftValue = gift.coinPrice || gift.diamondPrice || 100;
    const diamondCost = isFromBag ? 0 : unitGiftValue * combo;
    const coinCost = isFromBag ? 0 : diamondCost;
    const giftAmount = Math.max(0, Math.floor(unitGiftValue * combo));
    const todayKey = getTodayDateKey();

    // Resolve Room Host unconditionally (whether host is online, in room, or offline)
    const rawHostId = String((activeRoom as any)?.hostUid || activeRoom?.host?.id || '').trim();
    const rawHostUniqueId = String(
      activeRoom?.host?.uniqueId ||
        (activeRoom?.id === CHATZO_OFFICIAL_ROOM_ID ? CHATZO_OFFICIAL_MAIN_ADMIN_ID : '')
    ).trim();
    const rawHostName = String(activeRoom?.host?.name || 'Room Host').trim();
    const resolvedRoomHostCandidate =
      rawHostId && !rawHostId.startsWith('u-') && !rawHostId.startsWith('master-') && rawHostId !== 'host-id'
        ? rawHostId
        : rawHostUniqueId;

    const { receiverDiamonds, hostDiamonds } = isFromBag
      ? { receiverDiamonds: 0, hostDiamonds: 0 }
      : calculateGiftDiamondSplit(
          giftAmount,
          activeRoom?.id ? resolvedRoomHostCandidate : ''
        );
    const receiverReturnDiamonds = receiverDiamonds;

    // Resolve Sender Seat Index matching PartyRoom's effectiveMySeatIndex priority
    const foundSenderSeatIdx = activeRoom?.seats?.findIndex(
      (s) => s?.user?.id === user.id || (user.uniqueId && s?.user?.uniqueId === user.uniqueId)
    );
    const resolvedSenderSeatIndex =
      mySeatIndex !== null && mySeatIndex !== undefined && mySeatIndex >= 0
        ? mySeatIndex
        : foundSenderSeatIdx !== undefined && foundSenderSeatIdx >= 0
        ? foundSenderSeatIdx
        : 0;

    // Resolve Receiver Seat Index (STRICTLY seated mic users only)
    const foundReceiverSeatIdx = activeRoom?.seats?.findIndex(
      (s) =>
        Boolean(s?.user?.id) &&
        (s.user!.id === toUserId || (Boolean(s.user!.uniqueId) && s.user!.uniqueId === toUserId))
    );
    const isSelfCurrentlySeated =
      (toUserId === user.id || (Boolean(user.uniqueId) && toUserId === user.uniqueId)) &&
      ((mySeatIndex !== null && mySeatIndex !== undefined && mySeatIndex >= 0) ||
        (foundSenderSeatIdx !== undefined && foundSenderSeatIdx >= 0));
    const isExplicitSeatOccupiedByTarget =
      typeof explicitReceiverSeatIdx === 'number' &&
      explicitReceiverSeatIdx >= 0 &&
      Boolean(activeRoom?.seats?.[explicitReceiverSeatIdx]?.user?.id) &&
      (activeRoom!.seats[explicitReceiverSeatIdx].user!.id === toUserId ||
        (Boolean(activeRoom!.seats[explicitReceiverSeatIdx].user!.uniqueId) &&
          activeRoom!.seats[explicitReceiverSeatIdx].user!.uniqueId === toUserId));

    const isTargetSeated =
      !activeRoom?.id ||
      (foundReceiverSeatIdx !== undefined && foundReceiverSeatIdx >= 0) ||
      isExplicitSeatOccupiedByTarget ||
      isSelfCurrentlySeated;

    if (!isTargetSeated) {
      showToast('🎁 Gift sirf mic seat par baithe user ko hi send ho sakta hai!', 'error');
      return;
    }

    const resolvedReceiverSeatIndex = isExplicitSeatOccupiedByTarget
      ? (explicitReceiverSeatIdx as number)
      : foundReceiverSeatIdx !== undefined && foundReceiverSeatIdx >= 0
      ? foundReceiverSeatIdx
      : isSelfCurrentlySeated
      ? resolvedSenderSeatIndex
      : 0;

    const seatMatch =
      activeRoom?.seats?.[resolvedReceiverSeatIndex]?.user ||
      activeRoom?.seats?.find((s) => s?.user?.id === toUserId || s?.user?.uniqueId === toUserId)?.user ||
      (isSelfCurrentlySeated ? user : undefined);
    const resolvedReceiverUid = seatMatch?.id || toUserId;
    const isSelfGift =
      resolvedReceiverUid === user.id ||
      (Boolean(user.uniqueId) && toUserId === user.uniqueId);
    const isSenderRoomHost =
      Boolean(activeRoom?.id) &&
      ((Boolean(rawHostId) && rawHostId === user.id) ||
        (Boolean(user.uniqueId) && Boolean(rawHostUniqueId) && rawHostUniqueId === user.uniqueId));

    // Strict Couple-to-Couple guard for exclusive CP gifts
    if (gift.cpOnly) {
      const targetCheckObj = seatMatch || { id: resolvedReceiverUid };
      if (isSelfGift || !isCouplePair(user, targetCheckObj)) {
        showToast('💕 Yeh CP Gift sirf Couple-to-Couple (CP Partner) ko hi send ho sakta hai!', 'error');
        return;
      }
    }

    const currUser = userRef.current;
    const availCoins = Math.max(0, Number(currUser.coins) || 0);
    const availDiamonds = Math.max(0, Number(currUser.diamonds) || 0);

    if (isFromBag && bagItemId) {
      const ownedBagEntry = (currUser.backpackItems || []).find((b) => b.id === bagItemId);
      const ownedQty = Math.max(0, Number(ownedBagEntry?.quantity || 0));
      if (!ownedBagEntry || ownedQty < combo) {
        showToast(
          `Bag me sirf ${ownedQty}x ${gift.name} available hai!`,
          'error'
        );
        return;
      }
    } else if (availDiamonds < diamondCost) {
      showToast(
        `Insufficient Diamonds! Need ${diamondCost.toLocaleString()} 💎.`,
        'error'
      );
      return;
    }

    const coinSpend = 0;
    const diamondSpend = diamondCost;
    const senderCoinDelta = 0;
    // Credit +20% Gift Diamonds if self-gifting, and +10% Room Host Diamonds if sender is the Room Host
    const senderDiamondDelta = isFromBag
      ? 0
      : -diamondSpend + (isSelfGift ? receiverDiamonds : 0) + (isSenderRoomHost ? hostDiamonds : 0);

    const prevSenderBackpack = Array.isArray(currUser.backpackItems)
      ? currUser.backpackItems
      : [];
    const isLuckyGiftFlag =
      Boolean((gift as any).isLuckyGift) ||
      String((gift as any).category || '').toLowerCase() === 'lucky' ||
      (Array.isArray((gift as any).categories) &&
        (gift as any).categories.some((c: any) => String(c).toLowerCase() === 'lucky'));

    let nextLocalBackpack: BackpackInventoryItem[] | null = null;
    if (isFromBag && bagItemId) {
      nextLocalBackpack = decrementBagInventoryItem(prevSenderBackpack, bagItemId, combo);
    } else if (isSelfGift) {
      nextLocalBackpack = upsertBagInventoryItem(
        prevSenderBackpack,
        {
          id: isLuckyGiftFlag ? `lucky-gift-${gift.id}` : `received-gift-${gift.id}`,
          itemId: gift.id,
          giftId: gift.id,
          name: gift.name,
          category: isLuckyGiftFlag ? 'lucky-gift' : 'received-gift',
          bagType: isLuckyGiftFlag ? 'lucky-gift' : 'received-gift',
          icon: gift.icon || '🎁',
          ...((gift as any).thumbnailUrl ? { thumbnailUrl: (gift as any).thumbnailUrl } : {}),
          ...((gift as any).imageUrl ? { imageUrl: (gift as any).imageUrl } : {}),
          ...((gift as any).videoUrl ? { videoUrl: (gift as any).videoUrl } : {}),
          ...((gift as any).animationUrl ? { animationUrl: (gift as any).animationUrl } : {}),
          ...((gift as any).svgaUrl ? { svgaUrl: (gift as any).svgaUrl } : {}),
          coinPrice: unitGiftValue,
          quantity: Math.max(1, Math.floor(combo)),
          isSendable: isLuckyGiftFlag,
          obtainedAt: Date.now(),
          expiresAt: null,
          status: 'active',
          source: isLuckyGiftFlag
            ? `Lucky Gift • ${currUser.name || 'Self'}`
            : `Received • ${currUser.name || 'Self'}`,
          senderName: currUser.name || 'Self',
        },
        { stackQuantity: true }
      );
    }

    const giftEligibleForWall = isGiftWallEligible(gift, combo);
    const selfUpdatedGiftWall =
      isSelfGift && giftEligibleForWall
        ? mergeGiftWallEntry(currUser.giftWall, gift, combo, {
            id: currUser.id,
            name: currUser.name || 'Chatzo User',
            avatar: currUser.avatar || '',
          })
        : null;

    // Gifting updates balances, contribution, charisma & chatroom level — NEVER user VIP level.
    const giftActionKey = `gift:${resolvedReceiverUid}:${gift.id}:${combo}`;
    const giftTxId = generateGiftTransactionId();
    const receiverName = isSelfGift
      ? `${user.name} (Self)`
      : seatMatch?.name ||
        (activeRoom?.host?.id === resolvedReceiverUid ? activeRoom.host.name : 'Room Member');
    const receiverAvatar =
      seatMatch?.avatar ||
      (activeRoom?.host?.id === resolvedReceiverUid ? activeRoom.host.avatar : user.avatar);

    const localTournamentPtsDelta =
      activeRoom?.id && giftAmount > 0 && tournamentSeasonRef.current.isLive
        ? calculateTournamentPointsFromDiamonds(
            giftAmount,
            tournamentSeasonRef.current.diamondsPerPoint
          )
        : 0;

    const atomicGiftRes = applyAtomicDiamondAction({
      actionKey: giftActionKey,
      delta: senderDiamondDelta,
      reason: `Gift: ${gift.name} x${combo}`,
      cooldownMs: 160,
      getCurrentBalance: () => Math.max(0, Number(userRef.current.diamonds) || 0),
      onInsufficientBalance: () => {
        showToast(
          `Insufficient Diamonds! Need ${diamondCost.toLocaleString()} 💎.`,
          'error'
        );
      },
      applyLocalBalance: (nextDiamondsVal) => {
        const latestUser = userRef.current;
        const nextCoinsSpentSync = (latestUser.totalCoinsSpent || 0) + coinCost;
        const nextTournamentPointsSync =
          Math.max(0, Number(latestUser.tournamentPoints || 0)) + localTournamentPtsDelta;
        userRef.current = {
          ...latestUser,
          coins: Math.max(0, (latestUser.coins || 0) + senderCoinDelta),
          diamonds: nextDiamondsVal,
          totalCoinsSpent: nextCoinsSpentSync,
          contribution: (latestUser.contribution || 0) + coinCost,
          tournamentPoints: nextTournamentPointsSync,
          charisma: isSelfGift ? (latestUser.charisma || 0) + coinCost : latestUser.charisma,
          ...(selfUpdatedGiftWall ? { giftWall: selfUpdatedGiftWall } : {}),
          ...(nextLocalBackpack ? { backpackItems: nextLocalBackpack } : {}),
        };

        setUser((prev) => {
          const prevDailyStats = getEffectiveDailyCoinStats(prev, todayKey);
          const nextDailySent = prevDailyStats.dailyCoinsSent + coinCost;
          const nextDailyReceived = isSelfGift
            ? prevDailyStats.dailyCoinsReceived + coinCost
            : prevDailyStats.dailyCoinsReceived;
          const nextCoins = Math.max(0, (prev.coins || 0) + senderCoinDelta);
          const nextDiamonds = Math.max(0, (prev.diamonds || 0) + senderDiamondDelta);
          const nextUser = {
            ...prev,
            coins: nextCoins,
            diamonds: nextDiamonds,
            totalCoinsSpent: (prev.totalCoinsSpent || 0) + coinCost,
            dailyCoinDate: todayKey,
            dailyCoinsSent: nextDailySent,
            dailyCoinsReceived: nextDailyReceived,
            contribution: (prev.contribution || 0) + coinCost,
            tournamentPoints:
              Math.max(0, Number(prev.tournamentPoints || 0)) + localTournamentPtsDelta,
            charisma: isSelfGift ? (prev.charisma || 0) + coinCost : prev.charisma,
            ...(selfUpdatedGiftWall ? { giftWall: selfUpdatedGiftWall } : {}),
            ...(nextLocalBackpack ? { backpackItems: nextLocalBackpack } : {}),
          };
          try {
            localStorage.setItem('chatzo_current_user', JSON.stringify(nextUser));
          } catch {}
          return nextUser;
        });
      },
      rollbackLocalBalance: (_prevBal, appliedDelta) => {
        const latestUser = userRef.current;
        userRef.current = {
          ...latestUser,
          diamonds: Math.max(0, (Number(latestUser.diamonds) || 0) - appliedDelta),
          totalCoinsSpent: Math.max(0, (latestUser.totalCoinsSpent || 0) - coinCost),
          contribution: Math.max(0, (latestUser.contribution || 0) - coinCost),
          tournamentPoints: Math.max(
            0,
            Number(latestUser.tournamentPoints || 0) - localTournamentPtsDelta
          ),
          charisma: isSelfGift
            ? Math.max(0, (latestUser.charisma || 0) - coinCost)
            : latestUser.charisma,
          ...(nextLocalBackpack ? { backpackItems: prevSenderBackpack } : {}),
        };
        setUser((prev) => {
          const restored = {
            ...prev,
            diamonds: Math.max(0, (Number(prev.diamonds) || 0) - appliedDelta),
            totalCoinsSpent: Math.max(0, (prev.totalCoinsSpent || 0) - coinCost),
            contribution: Math.max(0, (prev.contribution || 0) - coinCost),
            tournamentPoints: Math.max(
              0,
              Number(prev.tournamentPoints || 0) - localTournamentPtsDelta
            ),
            charisma: isSelfGift
              ? Math.max(0, (prev.charisma || 0) - coinCost)
              : prev.charisma,
            ...(nextLocalBackpack ? { backpackItems: prevSenderBackpack } : {}),
          };
          try {
            localStorage.setItem('chatzo_current_user', JSON.stringify(restored));
          } catch {}
          return restored;
        });
      },
      onRemoteFailure: () => {
        showToast('Gift sync failed — your diamonds were safely restored.', 'error');
      },
      persistRemote: async () => {
        const execRes = await runExclusiveWalletAction(
          `remote:${giftActionKey}:${giftTxId}`,
          async () => {
            const distRes = await executeAtomicGiftDistribution({
              giftTxId,
              roomId: activeRoom?.id || '',
              roomTitle: activeRoom?.title || 'Live Chatroom',
              roomHostId: activeRoom?.id ? rawHostId : '',
              roomHostUniqueId: activeRoom?.id ? rawHostUniqueId : '',
              roomHostName: activeRoom?.id ? rawHostName : '',
              sender: {
                id: user.id,
                uniqueId: user.uniqueId || '',
                name: user.name || 'Chatzo User',
                avatar: user.avatar || '',
                coins: availCoins,
                diamonds: availDiamonds,
              },
              receiver: {
                id: resolvedReceiverUid,
                uniqueId: seatMatch?.uniqueId || (toUserId !== resolvedReceiverUid ? toUserId : ''),
                name: receiverName,
                avatar: receiverAvatar || '',
              },
              gift: {
                id: gift.id,
                name: gift.name,
                icon: gift.icon || '🎁',
                category: (gift as any).category || 'Popular',
                categories: Array.isArray((gift as any).categories) ? (gift as any).categories : [],
                isLuckyGift: isLuckyGiftFlag,
                effectType: (gift as any).effectType || 'NORMAL',
                coinPrice: gift.coinPrice || 100,
                diamondPrice: (gift as any).diamondPrice || 0,
                videoUrl: (gift as any).videoUrl || '',
                animationUrl: (gift as any).animationUrl || '',
                svgaUrl: (gift as any).svgaUrl || '',
                thumbnailUrl: (gift as any).thumbnailUrl || '',
                imageUrl: (gift as any).imageUrl || '',
                iconUrl: (gift as any).iconUrl || '',
                showOnGiftWall: (gift as any).showOnGiftWall !== false,
                price: Number((gift as any).price ?? (gift as any).diamondPrice ?? (gift as any).coinPrice ?? 0),
                cpOnly: Boolean(gift.cpOnly),
              },
              combo,
              giftAmount,
              coinSpend,
              diamondSpend,
              todayKey,
              isGiftWallEligible: giftEligibleForWall,
              includeVipContributionStats: !isFromBag && coinCost > 0,
              fromBag: isFromBag,
              bagItemId,
              mergeGiftWallFn: mergeGiftWallEntry,
              sanitizeObjectFn: sanitizeFirestoreObject,
            });
            if (distRes?.committed && activeRoom?.id && giftAmount > 0) {
              awardTournamentPointsForChatroomGift({
                roomId: activeRoom.id,
                senderId: user.id,
                receiverId: resolvedReceiverUid,
                diamondAmount: giftAmount,
                senderTeamIdHint: user.teamId,
                receiverTeamIdHint: (seatMatch as any)?.teamId,
                knownTeams: tournamentTeamsRef.current,
              }).catch((tpErr) => {
                console.warn('[sendGift] Tournament points award failed:', tpErr);
              });
            }
          },
          { cooldownMs: 0 }
        );
        if (execRes.error) {
          throw execRes.error;
        }
      },
    });

    if (!atomicGiftRes.ok) {
      return;
    }

    if (activeRoom?.id) {
      const targetGiftRoomId = activeRoom.id;
      const officialRoomFlag = isChatzoOfficialChatroom(activeRoom);
      const officeRoomFlag = Boolean(activeRoom.isOfficialOffice);
      mutateRoomProgressAndDailyStats(targetGiftRoomId, {
        giftEvent: {
          diamonds: coinCost,
          sender: {
            userId: user.id,
            uniqueId: user.uniqueId || '',
            name: user.name || 'Chatzo User',
            avatar: user.avatar || '',
            vipLevel: user.vipLevel ?? 0,
          },
          isHostSender: isSenderRoomHost,
        },
        isOfficialChatroom: officialRoomFlag,
        isOfficialOffice: officeRoomFlag,
      })
        .then((res) => {
          if (!res) return;
          setActiveRoom((prev) =>
            prev && prev.id === targetGiftRoomId
              ? {
                  ...prev,
                  roomPoints: Math.max(getSafeRoomPoints(prev), res.roomPoints),
                  exp: Math.max(getSafeRoomPoints(prev), res.roomPoints),
                  level: Math.max(Number(prev.level || 0), res.roomLevel),
                  roomLevel: Math.max(Number(prev.roomLevel || 0), res.roomLevel),
                  nextLevelExp: calculateRoomLevelProgress(Math.max(getSafeRoomPoints(prev), res.roomPoints)).nextLevelPoints,
                  dailyRoomStats: res.dailyRoomStats,
                }
              : prev
          );
          if (res.leveledUp) {
            const tierName = getRoomLevelConfig(res.roomLevel).name;
            if (res.seatsUnlocked) {
              showToast(
                `🎉 Chatroom reached Lvl ${res.roomLevel} (${tierName})! Unlocked ${res.seatCapacity} Mic Seats!`,
                'success'
              );
            } else {
              showToast(`🎉 Chatroom leveled up to Lvl ${res.roomLevel} (${tierName})!`, 'success');
            }
          }
          if (res.newlyCompletedTasks.length > 0) {
            const taskNames = res.newlyCompletedTasks.map((t) => t.shortLabel).join(', ');
            showToast(
              `✅ Room Task Completed: ${taskNames} (+${res.pointsAdded.toLocaleString('en-IN')} XP)!`,
              'success'
            );
          }
        })
        .catch(() => {});
    }

    const flightPayload = {
      id: `flight-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      giftTxId,
      gift,
      combo,
      giftAmount,
      senderId: user.id,
      senderName: user.name,
      senderAvatar: user.avatar,
      senderSeatIndex: resolvedSenderSeatIndex,
      receiverId: resolvedReceiverUid,
      receiverName,
      receiverAvatar,
      receiverSeatIndex: resolvedReceiverSeatIndex,
      roomHostId: activeRoom?.id ? resolvedRoomHostCandidate : '',
      receiverDiamonds,
      hostDiamonds,
      receiverReturnDiamonds,
      timestamp: Date.now(),
    };

    // Dispatch DP-to-DP Seat Gift Flight animation from Sender's Seat to Receiver's DP
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('chatzo-seat-gift-flight', {
          detail: flightPayload,
        })
      );
    }

    // Optimistically update seat charisma, receiver's +20% Gift Diamonds, and room host's +10% Room Host Diamonds
    if (activeRoom?.id) {
      const targetRoomId = activeRoom.id;
      setActiveRoom((prev) => {
        if (!prev || prev.id !== targetRoomId) return prev;
        const isCounterActive = prev.isCharismaVisible !== false;
        const currentSeats = Array.isArray(prev.seats) ? [...prev.seats] : [];

        const updatedSeats = currentSeats.map((s, idx) => {
          const isReceiverSeat =
            idx === resolvedReceiverSeatIndex ||
            s.user?.id === resolvedReceiverUid ||
            s.user?.id === toUserId ||
            (Boolean(toUserId) && s.user?.uniqueId === toUserId);
          const isSenderSeat =
            idx === resolvedSenderSeatIndex ||
            s.user?.id === user.id ||
            (Boolean(user.uniqueId) && s.user?.uniqueId === user.uniqueId);
          const isHostSeat =
            Boolean(resolvedRoomHostCandidate) &&
            ((Boolean(rawHostId) && s.user?.id === rawHostId) ||
              (Boolean(rawHostUniqueId) && s.user?.uniqueId === rawHostUniqueId));

          if (!isReceiverSeat && !isSenderSeat && !isHostSeat) return s;

          let nextSeatUser = s.user ? { ...s.user } : isReceiverSeat && seatMatch ? { ...seatMatch } : null;
          const nextCharisma = isReceiverSeat && isCounterActive
            ? (Number(s.charisma) || 0) + coinCost
            : Number(s.charisma || 0);

          const existingContributors = sanitizeCharismaContributors(s.charismaContributors);
          let nextContributors = existingContributors;
          if (isReceiverSeat && isCounterActive) {
            const senderEntry: SeatCharismaContributor = {
              userId: user.id,
              uniqueId: user.uniqueId || '',
              name: user.name || 'Chatzo User',
              avatar: user.avatar || '',
              vipTier: user.vipTier || 'none',
              vipLevel: user.vipLevel ?? 0,
              amount: coinCost,
              giftCount: combo,
              lastGiftName: gift.name || 'Gift',
              lastGiftIcon: gift.icon || '🎁',
              updatedAt: Date.now(),
            };
            nextContributors = sanitizeCharismaContributors([...existingContributors, senderEntry]);
          }

          if (nextSeatUser) {
            const seatDailyStats = getEffectiveDailyCoinStats(nextSeatUser, todayKey);
            const currentSeatCoins = Number(nextSeatUser.coins) || 0;
            const currentSeatDiamonds = Number(nextSeatUser.diamonds) || 0;
            const updatedSeatCoins = isSenderSeat
              ? Math.max(0, currentSeatCoins + senderCoinDelta)
              : currentSeatCoins;
            let seatDiamondDelta = 0;
            if (isSenderSeat) seatDiamondDelta -= diamondSpend;
            if (isReceiverSeat) seatDiamondDelta += receiverDiamonds;
            if (isHostSeat) seatDiamondDelta += hostDiamonds;
            const updatedSeatDiamonds = Math.max(0, currentSeatDiamonds + seatDiamondDelta);
            nextSeatUser = {
              ...nextSeatUser,
              coins: updatedSeatCoins,
              diamonds: updatedSeatDiamonds,
              dailyCoinDate: todayKey,
              dailyCoinsReceived: isReceiverSeat
                ? seatDailyStats.dailyCoinsReceived + coinCost
                : seatDailyStats.dailyCoinsReceived,
              dailyCoinsSent: isSenderSeat
                ? seatDailyStats.dailyCoinsSent + coinCost
                : seatDailyStats.dailyCoinsSent,
              charisma: isReceiverSeat ? nextCharisma : nextSeatUser.charisma,
              ...(isReceiverSeat && giftEligibleForWall
                ? {
                    giftWall: mergeGiftWallEntry(nextSeatUser.giftWall, gift, combo, {
                      id: user.id,
                      name: user.name || 'Chatzo User',
                      avatar: user.avatar || '',
                    }),
                  }
                : {}),
            };
          }

          return {
            ...s,
            user: nextSeatUser,
            charisma: nextCharisma,
            charismaContributors: nextContributors,
          };
        });

        return {
          ...prev,
          seats: updatedSeats,
        };
      });

      // Automatically update real-time Gifting Leaderboard, Couple Journey & Room Party event scores
      void recordGiftActivityToLiveEvents({
        sender: {
          uid: user.id,
          uniqueId: user.uniqueId || '78350001',
          name: user.name || 'Chatzo User',
          avatar: user.avatar || '',
          vipLevel: Number(user.vipLevel || 0),
          level: Number(user.chatzoLevel || user.level || 1),
          avatarFrame: user.activeAvatarFrame || user.avatarFrame || '',
        },
        receiver: {
          uid: resolvedReceiverUid || '',
          uniqueId: '78351000',
          name: receiverName || 'Receiver',
          avatar: receiverAvatar || '',
        },
        giftId: gift.id,
        giftCoinsValue: coinCost,
        roomId: activeRoom?.id || '',
        roomTitle: activeRoom?.title || 'Chatzo Room',
      });

      // Build complete gift broadcast payload (preserving ALL animated media URLs: MP4/SVGA/VAP/PAG/JSON/MOV)
      const broadcastGiftPayload = sanitizeFirestoreObject({
        id: flightPayload.id,
        giftTxId,
        giftAmount,
        roomHostId: resolvedRoomHostCandidate,
        receiverDiamonds,
        hostDiamonds,
        gift: {
          id: gift.id,
          name: gift.name,
          icon: gift.icon || '',
          iconUrl: (gift as any).iconUrl || '',
          animUrl: (gift as any).animUrl || gift.animationUrl || '',
          mediaType: (gift as any).mediaType || '',
          category: (gift as any).category || '',
          thumbnailUrl: (gift as any).thumbnailUrl || '',
          imageUrl: (gift as any).imageUrl || '',
          animationUrl: (gift as any).animationUrl || '',
          videoUrl: (gift as any).videoUrl || '',
          svgaUrl: (gift as any).svgaUrl || '',
          vapUrl: (gift as any).vapUrl || '',
          pagUrl: (gift as any).pagUrl || '',
          jsonUrl: (gift as any).jsonUrl || '',
          movUrl: (gift as any).movUrl || '',
          gifUrl: (gift as any).gifUrl || '',
          webpUrl: (gift as any).webpUrl || '',
          audioUrl: (gift as any).audioUrl || '',
          soundUrl: (gift as any).soundUrl || '',
          soundEnabled: (gift as any).soundEnabled !== false,
          assetType: (gift as any).assetType || 'image',
          animationType: (gift as any).animationType || '',
          soundEffect: (gift as any).soundEffect || '',
          coinPrice: gift.coinPrice || 100,
          diamondPrice: (gift as any).diamondPrice || 0,
          diamonds: Number(
            (gift as any).diamonds ??
              (gift as any).diamondPrice ??
              ((gift as any).mediaType ? gift.price : 0) ??
              0
          ),
          price: Number(gift.price || 0),
          bannerStyle: gift.bannerStyle || 'royal_gold',
          comboWindowMs: Number(gift.comboWindowMs || 4000),
          durationMs: Number((gift as any).durationMs || 0),
          ...(typeof (gift as any).fadeEnabled === 'boolean' ? { fadeEnabled: (gift as any).fadeEnabled } : {}),
          ...(typeof (gift as any).fadeTop === 'number' ? { fadeTop: (gift as any).fadeTop } : {}),
          ...(typeof (gift as any).fadeBottom === 'number' ? { fadeBottom: (gift as any).fadeBottom } : {}),
          ...(typeof (gift as any).fadeLeft === 'number' ? { fadeLeft: (gift as any).fadeLeft } : {}),
          ...(typeof (gift as any).fadeRight === 'number' ? { fadeRight: (gift as any).fadeRight } : {}),
          ...(typeof (gift as any).removeBlackBg === 'boolean'
            ? { removeBlackBg: (gift as any).removeBlackBg }
            : {}),
          ...(typeof (gift as any).lumaThreshold === 'number'
            ? { lumaThreshold: (gift as any).lumaThreshold }
            : {}),
          ...(typeof (gift as any).lumaSoftness === 'number'
            ? { lumaSoftness: (gift as any).lumaSoftness }
            : {}),
          ...(typeof (gift as any).showInGlobalChatroom === 'boolean'
            ? { showInGlobalChatroom: (gift as any).showInGlobalChatroom }
            : {}),
          duration: gift.duration || 4.8,
          animationDuration: Number((gift as any).animationDuration || 0),
          durationMode: (gift as any).durationMode || 'auto',
          fadeOutDuration: Number((gift as any).fadeOutDuration || 0.6),
          displayMode:
            (gift as any).displayMode ||
            ((gift as any).fullScreenEffect === false ? 'half_screen' : 'full_screen'),
          broadcastScope:
            (gift as any).broadcastScope ||
            ((gift as any).globalBroadcast === false ? 'room_only' : 'global'),
          globalBroadcast:
            typeof (gift as any).globalBroadcast === 'boolean'
              ? (gift as any).globalBroadcast
              : isGlobalTopBroadcastGift(gift),
          showOnGiftWall:
            typeof (gift as any).showOnGiftWall === 'boolean'
              ? (gift as any).showOnGiftWall
              : true,
          giftWallMinCoins: Number((gift as any).giftWallMinCoins || 0),
          loop: Boolean((gift as any).loop),
          loopEnabled: Boolean((gift as any).loopEnabled),
          fullScreenEffect:
            (gift as any).displayMode === 'half_screen'
              ? false
              : Boolean(gift.fullScreenEffect ?? isLuxuryGift(gift, combo)),
          cpOnly: Boolean(gift.cpOnly),
          showSenderReceiverName: Boolean(
            gift.showSenderReceiverName || gift.cpOnly || isGlobalTopBroadcastGift(gift)
          ),
          useMp4Audio: gift.useMp4Audio !== false,
          volume: gift.volume ?? 95,
          transparentBg: (gift as any).transparentBg ?? true,
          removeBlackBg: (gift as any).removeBlackBg ?? false,
          blendMode: (gift as any).blendMode || 'normal',
          ...((gift as any).effectSettings ? { effectSettings: (gift as any).effectSettings } : {}),
        },
        combo,
        senderId: user.id,
        senderName: user.name,
        senderAvatar: user.avatar || '',
        senderSeatIndex: resolvedSenderSeatIndex,
        receiverId: resolvedReceiverUid,
        receiverName,
        receiverAvatar: receiverAvatar || '',
        receiverSeatIndex: resolvedReceiverSeatIndex,
        receiverReturnDiamonds,
        timestamp: flightPayload.timestamp,
      });

      // Mark seen locally so sender doesn't double-play when their own Firestore event reflects back
      seenGiftEventIdsRef.current.add(flightPayload.id);

      // 1. Broadcast to dedicated `rooms/{roomId}/gift_events` subcollection so EVERY room user receives full-screen gifts immediately
      addDoc(collection(db, 'rooms', targetRoomId, 'gift_events'), {
        ...broadcastGiftPayload,
        createdAt: serverTimestamp(),
      })
        .then((evtDocRef) => {
          // Auto-clean ephemeral gift event after 45s to keep subcollection lightweight
          window.setTimeout(() => {
            deleteDoc(evtDocRef).catch(() => {});
          }, 45000);
        })
        .catch(() => {});

      // 2. Write a live `type: 'gift'` message to `rooms/{roomId}/messages` so everyone sees WHICH gift was sent!
      const nowGiftMsgMs = Date.now();
      const rankedTeamsForGift = [...(tournamentTeams || [])]
        .filter((t) => t && t.status !== 'pending' && t.status !== 'rejected')
        .sort((a, b) => {
          const ptsDiff = Number(b.totalTournamentPoints || 0) - Number(a.totalTournamentPoints || 0);
          if (ptsDiff !== 0) return ptsDiff;
          return (a.teamRank || 9999) - (b.teamRank || 9999);
        });
      const giftTeamIdx = rankedTeamsForGift.findIndex(
        (t) =>
          (user.teamId && t.id === user.teamId) ||
          t.ownerId === user.id ||
          (Array.isArray(t.members) && t.members.some((m) => m.userId === user.id))
      );
      const giftTournamentMeta =
        giftTeamIdx >= 0
          ? {
              tournamentTeamName: rankedTeamsForGift[giftTeamIdx].name,
              tournamentTeamRank: giftTeamIdx + 1,
            }
          : {};
      const giftWornMedals = Array.isArray(user.wornMedals) ? user.wornMedals.slice(0, 3) : [];
      const giftChatBubble =
        typeof user.chatBubble === 'string' && user.chatBubble.trim() ? user.chatBubble.trim() : '';
      const receiverSeatNumber = Math.max(1, resolvedReceiverSeatIndex + 1);

      addDoc(collection(db, 'rooms', targetRoomId, 'messages'), {
        userId: user.id,
        uniqueId: user.uniqueId || '',
        userName: user.name || 'Chatzo User',
        userAvatar: user.avatar || '',
        avatarFrame: user.avatarFrame || '',
        equippedBadge: user.equippedBadge || '',
        ...(giftWornMedals.length > 0 ? { wornMedals: giftWornMedals } : {}),
        ...(giftChatBubble ? { chatBubble: giftChatBubble } : {}),
        ...giftTournamentMeta,
        vipTier: user.vipTier || 'none',
        vipLevel: user.vipLevel ?? 0,
        userRole: user.role || 'user',
        type: 'gift',
        text: `Sent No.${receiverSeatNumber} ${receiverName} ${gift.name} x${combo}`,
        giftDetails: sanitizeFirestoreObject({
          giftId: gift.id,
          giftName: gift.name,
          giftIcon: gift.icon || '🎁',
          thumbnailUrl: (gift as any).thumbnailUrl || (gift as any).imageUrl || '',
          videoUrl: (gift as any).videoUrl || '',
          animationUrl: (gift as any).animationUrl || '',
          svgaUrl: (gift as any).svgaUrl || '',
          assetType: (gift as any).assetType || '',
          combo,
          coinValue: coinCost,
          toUser: receiverName,
          receiverId: resolvedReceiverUid,
          receiverSeatNumber,
        }),
        createdTimeMs: nowGiftMsgMs,
        createdAt: serverTimestamp(),
        timestamp: new Date(nowGiftMsgMs).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      })
        .then(() => {
          pruneRoomMessagesToLimit(targetRoomId).catch(() => {});
        })
        .catch(() => {});

      // 3. Safely update ONLY receiver seat charisma & `lastGiftFlight` inside a Firestore transaction
      // (NEVER overwrites occupied seats from a stale local closure — prevents accidental seat stepdowns!)
      const roomDocRefForGift = doc(db, 'rooms', targetRoomId);
      runTransaction(db, async (tx) => {
        const roomSnap = await tx.get(roomDocRefForGift);
        if (!roomSnap.exists()) return;
        const rData = roomSnap.data();
        const isCounterActive = rData.isCharismaVisible !== false;
        const liveSeats: any[] = Array.isArray(rData.seats) ? [...rData.seats] : [];
        let seatCharismaChanged = false;

        const nextLiveSeats = liveSeats.map((s, idx) => {
          const seatUid = s?.user?.id || s?.uid || null;
          const isTargetReceiverSeat =
            (resolvedReceiverSeatIndex !== null && idx === resolvedReceiverSeatIndex) ||
            (Boolean(seatUid) && seatUid === resolvedReceiverUid);
          if (!isTargetReceiverSeat || !isCounterActive) return s;

          seatCharismaChanged = true;
          const nextCharisma = Number(s?.charisma || 0) + coinCost;
          const existingContributors = sanitizeCharismaContributors(s?.charismaContributors);
          const senderEntry: SeatCharismaContributor = {
            userId: user.id,
            uniqueId: user.uniqueId || '',
            name: user.name || 'Chatzo User',
            avatar: user.avatar || '',
            vipTier: user.vipTier || 'none',
            vipLevel: user.vipLevel ?? 0,
            amount: coinCost,
            giftCount: combo,
            lastGiftName: gift.name || 'Gift',
            lastGiftIcon: gift.icon || '🎁',
            updatedAt: Date.now(),
          };
          const nextContributors = sanitizeCharismaContributors([
            ...existingContributors,
            senderEntry,
          ]);
          return {
            ...s,
            charisma: nextCharisma,
            charismaContributors: nextContributors,
          };
        });

        tx.update(roomDocRefForGift, {
          ...(seatCharismaChanged ? { seats: nextLiveSeats } : {}),
          lastGiftFlight: broadcastGiftPayload,
          updatedAt: serverTimestamp(),
        });
      }).catch(() => {});
    }

    if (isLuxuryGift(gift, combo) || isComboRainGift(gift, combo)) {
      const animId = `gift-anim-${flightPayload.id}`;
      enqueueGiftAnimation({
        id: animId,
        gift: {
          ...gift,
          iconUrl: (gift as any).iconUrl || '',
          animUrl: (gift as any).animUrl || gift.animationUrl || '',
          mediaType: (gift as any).mediaType,
          name: gift.name,
          diamonds: Number(
            (gift as any).diamonds ??
              gift.diamondPrice ??
              ((gift as any).mediaType ? gift.price : 0) ??
              0
          ),
        },
        senderId: user.id,
        senderUniqueId: user.uniqueId || '',
        senderName: user.name,
        senderAvatar: user.avatar,
        senderFrame: user.avatarFrame || (user as any).activeAvatarFrame || '',
        receiverId: resolvedReceiverUid,
        receiverUniqueId: seatMatch?.uniqueId || '',
        receiverName,
        receiverAvatar,
        receiverFrame: seatMatch?.avatarFrame || (seatMatch as any)?.activeAvatarFrame || '',
        combo,
        isFullScreen: Boolean(gift.fullScreenEffect || isLuxuryGift(gift, combo)),
        showSenderReceiverName: Boolean(
          gift.showSenderReceiverName || gift.cpOnly || isGlobalTopBroadcastGift(gift)
        ),
      });
    }

    // Update Chatroom 3-Tier Treasure Chest Box (35,000 / 300,000 / 500,000) progress, Top-3 Bonus Gifts & Global Broadcast
    if (activeRoom?.id && coinCost > 0) {
      processRoomChestContribution(
        activeRoom.id,
        activeRoom.title || 'Chatzo Live',
        activeRoom.avatar || activeRoom.coverImage || '',
        {
          id: user.id,
          name: user.name || 'Chatzo User',
          avatar: user.avatar || '',
        },
        coinCost
      );
    }

    // Publish lightweight globalGiftFeed record for cross-room Global Chatroom Flying Gift Ticker
    const wantsGlobalFeed =
      gift.broadcastScope === 'global_and_room' || gift.broadcastScope === 'global';
    if (wantsGlobalFeed) {
      const nowFeedTs = Date.now();
      const feedIconRaw = String(
        (gift as any).iconUrl || (gift as any).thumbnailUrl || (gift as any).imageUrl || ''
      ).trim();
      publishGlobalGiftFeedEvent({
        giftId: gift.id,
        giftName: gift.name,
        iconUrl: feedIconRaw.startsWith('https://') ? feedIconRaw : '',
        price: Number((gift as any).price ?? gift.diamondPrice ?? gift.coinPrice ?? 0),
        senderId: user.id,
        senderName: user.name || 'Member',
        senderAvatar: user.avatar || '',
        receiverId: resolvedReceiverUid,
        receiverName,
        receiverAvatar: receiverAvatar || '',
        roomId: activeRoom?.id || '',
        roomName: activeRoom?.title || 'Chatzo Live',
        comboCount: Math.max(1, Number(combo || 1)),
        bannerStyle: gift.bannerStyle || 'royal_gold',
      }).catch(() => {});
      void nowFeedTs;
    }

    // Broadcast Top Gifting Global Notification across ALL OTHER chatrooms only when not explicitly scoped to room_only
    const isExplicitRoomOnly =
      gift.broadcastScope === 'room_only' || gift.animationScope === 'room';
    if (!isExplicitRoomOnly && (isGlobalTopBroadcastGift(gift) || isLuxuryGift(gift, combo))) {
      const nowTs = Date.now();
      const comboTrackKey = `${activeRoom?.id || ''}::${user.id}::${receiverName}::${gift.id}`;
      const prevTrack = senderComboAccumulatorRef.current;
      const accumulatedCombo =
        prevTrack.key === comboTrackKey && nowTs - prevTrack.updatedAt <= 7000
          ? prevTrack.combo + Math.max(1, combo)
          : Math.max(1, combo);
      senderComboAccumulatorRef.current = {
        key: comboTrackKey,
        combo: accumulatedCombo,
        updatedAt: nowTs,
      };

      triggerGlobalGiftBroadcast({
        id: `global-gift-${nowTs}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: user.id,
        senderName: user.name || 'Member',
        senderAvatar: user.avatar || '',
        senderVipLevel: user.vipLevel || 0,
        receiverId: resolvedReceiverUid,
        receiverName,
        receiverAvatar: receiverAvatar || '',
        gift: {
          id: gift.id,
          name: gift.name,
          icon: gift.icon || '🎁',
          color: (gift as any).color || '',
          coinPrice: gift.coinPrice || (gift.diamondPrice ? gift.diamondPrice * 10 : 0),
          cpOnly: Boolean(gift.cpOnly),
          thumbnailUrl: (gift as any).thumbnailUrl || (gift as any).imageUrl || '',
          imageUrl: (gift as any).imageUrl || (gift as any).thumbnailUrl || '',
          svgaUrl: (gift as any).svgaUrl || '',
          vapUrl: (gift as any).vapUrl || '',
          pagUrl: (gift as any).pagUrl || '',
          jsonUrl: (gift as any).jsonUrl || '',
          movUrl: (gift as any).movUrl || '',
          videoUrl: (gift as any).videoUrl || '',
          animationUrl: (gift as any).animationUrl || '',
          assetType: (gift as any).assetType || '',
          removeBlackBg: Boolean((gift as any).removeBlackBg),
          transparentBg: (gift as any).transparentBg !== false,
          blendMode: (gift as any).blendMode || 'normal',
          screenBlend: Boolean((gift as any).screenBlend),
        },
        combo: accumulatedCombo,
        isAccumulatedCombo: true,
        roomId: activeRoom?.id || '',
        roomTitle: activeRoom?.title || 'Chatzo Live',
        showSenderReceiverName: true,
        timestamp: nowTs,
      });
    }

    // Automatically credit Daily Intimacy & shared Total CP when gifting an active relationship partner
    if (!isSelfGift && resolvedReceiverUid && giftAmount > 0) {
      creditPartnerGiftDailyIntimacy({
        sender: user,
        receiverId: resolvedReceiverUid,
        giftCoinValue: giftAmount,
      }).catch(() => {});
    }
  };

  const processRoomChestContribution = async (
    roomId: string,
    roomTitle: string,
    roomAvatar: string,
    sender: { id: string; name: string; avatar: string },
    addedCoins: number
  ) => {
    if (!roomId || addedCoins <= 0) return;
    try {
      const roomRef = doc(db, 'rooms', roomId);
      const newlyOpenedResults: Array<{
        tier: ChestBoxTierNumber;
        tierName: string;
        targetCoins: number;
        cycleId: string;
        winners: ChestTierWinnerRecord[];
      }> = [];

      const updatedChestState = await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        const data = snap.exists() ? (snap.data() as any) : {};
        const now = Date.now();
        const current = normalizeChestState(data.chestState, now);

        let nextGifted = (current.cycleGiftedDiamonds || current.progressCoins || 0) + addedCoins;
        let nextRound = current.roundNumber || 1;
        let nextOpenedTiers = [...current.openedTiers];

        // Once all 3 boxes are completed/opened in a cycle, automatically advance to next round and restart from Box #1
        if (nextOpenedTiers.includes(1) && nextOpenedTiers.includes(2) && nextOpenedTiers.includes(3)) {
          nextRound += 1;
          nextGifted = addedCoins;
          nextOpenedTiers = [];
        }

        const t1 = getBoxProgress(1, nextGifted);
        const t2 = getBoxProgress(2, nextGifted);
        const t3 = getBoxProgress(3, nextGifted);

        const nextContributors = [...current.contributors];
        const existingIdx = nextContributors.findIndex((c) => c.userId === sender.id);
        if (existingIdx >= 0) {
          nextContributors[existingIdx] = {
            ...nextContributors[existingIdx],
            name: sender.name || nextContributors[existingIdx].name,
            avatar: sender.avatar || nextContributors[existingIdx].avatar,
            totalCoins: Number(nextContributors[existingIdx].totalCoins || 0) + addedCoins,
          };
        } else {
          nextContributors.push({
            userId: sender.id,
            name: sender.name || 'Chatzo User',
            avatar: sender.avatar || '',
            totalCoins: addedCoins,
          });
        }
        nextContributors.sort((a, b) => Number(b.totalCoins || 0) - Number(a.totalCoins || 0));
        const trimmedContributors = nextContributors.slice(0, 15);

        const nextOpenedAtByTier = { ...current.openedAtByTier };
        const nextCountdownEndsAtByTier = { ...current.countdownEndsAtByTier };
        const nextClaimedByTier = { ...current.claimedByTier };
        const nextWinnersByTier = { ...current.winnersByTier };

        const checkAndOpen = (tier: ChestBoxTierNumber, isCompleted: boolean, targetCoins: number, tierName: string) => {
          if (isCompleted && !nextOpenedTiers.includes(tier)) {
            nextOpenedTiers.push(tier);
            nextOpenedAtByTier[String(tier)] = now;
            nextCountdownEndsAtByTier[String(tier)] = now + 120_000; // 2-minute countdown before benefit unlock
            if (!Array.isArray(nextClaimedByTier[String(tier)])) {
              nextClaimedByTier[String(tier)] = [];
            }

            const top3 = trimmedContributors.slice(0, 3);
            const cfg = CHEST_BOX_TIERS.find((c) => c.tier === tier) || CHEST_BOX_TIERS[0];
            const tierWinners: ChestTierWinnerRecord[] = top3.map((contrib, idx) => {
              const rank = (idx + 1) as 1 | 2 | 3;
              const bonusDef = cfg.topBonuses[idx];
              return {
                rank,
                userId: contrib.userId,
                name: contrib.name,
                avatar: contrib.avatar,
                totalCoins: contrib.totalCoins,
                bonusGiftId: bonusDef.giftId,
                bonusGiftName: bonusDef.giftName,
                bonusGiftIcon: bonusDef.giftIcon,
                bonusDiamonds: bonusDef.bonusDiamonds,
              };
            });
            nextWinnersByTier[String(tier)] = tierWinners;

            newlyOpenedResults.push({
              tier,
              tierName,
              targetCoins,
              cycleId: current.cycleId,
              winners: tierWinners,
            });
          }
        };

        checkAndOpen(1, t1.isCompleted, 35000, '1st Chest Box');
        checkAndOpen(2, t2.isCompleted, 300000, '2nd Chest Box');
        checkAndOpen(3, t3.isCompleted, 500000, '3rd Royal Chest Box');

        const nextState: RoomChestState = {
          cycleId: current.cycleId,
          cycleDateKey: current.cycleDateKey || getISTDateKey(now),
          cycleStartedAt: current.cycleStartedAt,
          cycleExpiresAt: current.cycleExpiresAt,
          roundNumber: nextRound,
          cycleGiftedDiamonds: nextGifted,
          progressCoins: nextGifted,
          contributors: trimmedContributors,
          openedTiers: nextOpenedTiers,
          openedAtByTier: nextOpenedAtByTier,
          countdownEndsAtByTier: nextCountdownEndsAtByTier,
          claimedByTier: nextClaimedByTier,
          winnersByTier: nextWinnersByTier,
          updatedAt: now,
        };

        tx.set(
          roomRef,
          {
            chestState: sanitizeFirestoreObject(nextState),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        return nextState;
      });

      // Optimistically reflect updated chestState in activeRoom and global rooms list
      setActiveRoom((prev) =>
        prev && prev.id === roomId ? { ...prev, chestState: updatedChestState } : prev
      );
      setRooms((prev) =>
        prev.map((r) => (r.id === roomId ? { ...r, chestState: updatedChestState } : r))
      );

      // Process newly unlocked Chest Boxes: Award Room Level Points + Top 1–3 Bonus Gifts + Broadcast Globally
      if (newlyOpenedResults.length > 0) {
        recordRoomChestOpened(roomId, newlyOpenedResults.length)
          .then((res) => {
            if (!res) return;
            setActiveRoom((prev) =>
              prev && prev.id === roomId
                ? {
                    ...prev,
                    roomPoints: Math.max(getSafeRoomPoints(prev), res.roomPoints),
                    exp: Math.max(getSafeRoomPoints(prev), res.roomPoints),
                    level: Math.max(Number(prev.level || 0), res.roomLevel),
                    roomLevel: Math.max(Number(prev.roomLevel || 0), res.roomLevel),
                    nextLevelExp: calculateRoomLevelProgress(Math.max(getSafeRoomPoints(prev), res.roomPoints)).nextLevelPoints,
                    dailyRoomStats: res.dailyRoomStats,
                  }
                : prev
            );
            if (res.newlyCompletedTasks.length > 0 && res.pointsAdded > 0) {
              showToast(
                `✅ Chest Task Completed! +${res.pointsAdded.toLocaleString('en-IN')} Room XP added!`,
                'success'
              );
            }
            if (res.leveledUp) {
              const tierName = getRoomLevelConfig(res.roomLevel).name;
              showToast(
                res.seatsUnlocked
                  ? `🎉 Chatroom reached Lvl ${res.roomLevel} (${tierName}) & unlocked ${res.seatCapacity} Mic Seats!`
                  : `🎉 Chatroom leveled up to Lvl ${res.roomLevel} (${tierName})!`,
                'success'
              );
            }
          })
          .catch(() => {});
      }

      for (const opened of newlyOpenedResults) {
        soundEngine.playGiftFanfare();
        try {
          confetti({ particleCount: 90, spread: 80, origin: { y: 0.4 } });
        } catch {}

        // 1. Award Top 1–3 Senders their Bonus Gift + Bonus Diamonds (and push both to user's Bag!)
        for (const winner of opened.winners) {
          if (!winner.userId || winner.userId.startsWith('u-')) continue;
          const bonusGiftItem = mockGifts.find((g) => g.id === winner.bonusGiftId);
          const chestAwardNow = Date.now();
          const chestGiftBagEntry: BackpackInventoryItem = {
            id: `chest-gift-${winner.bonusGiftId}`,
            itemId: winner.bonusGiftId,
            giftId: winner.bonusGiftId,
            name: winner.bonusGiftName,
            category: 'chest-bonus',
            bagType: 'chest-bonus',
            icon: winner.bonusGiftIcon || bonusGiftItem?.icon || '🎁',
            ...(bonusGiftItem?.thumbnailUrl ? { thumbnailUrl: bonusGiftItem.thumbnailUrl } : {}),
            ...(bonusGiftItem?.imageUrl ? { imageUrl: bonusGiftItem.imageUrl } : {}),
            ...(bonusGiftItem?.videoUrl ? { videoUrl: bonusGiftItem.videoUrl } : {}),
            ...(bonusGiftItem?.animationUrl ? { animationUrl: bonusGiftItem.animationUrl } : {}),
            coinPrice: Number(bonusGiftItem?.coinPrice || winner.bonusDiamonds || 1000),
            quantity: 1,
            isSendable: true,
            obtainedAt: chestAwardNow,
            expiresAt: null,
            status: 'active',
            source: `Chest Box #${opened.tier} Top #${winner.rank}`,
            senderName: `${opened.tierName} Bonus`,
          };
          const chestDiamondBagEntry: BackpackInventoryItem = {
            id: `chest-top-bonus-${opened.tier}-${opened.cycleId}-${winner.rank}-${chestAwardNow}`,
            itemId: `chest-top-bonus-${opened.tier}`,
            name: `Chest Box #${opened.tier} Top #${winner.rank} Bonus`,
            category: 'chest-bonus',
            bagType: 'chest-bonus',
            icon: '🧰',
            diamondAmount: winner.bonusDiamonds,
            coinPrice: winner.bonusDiamonds,
            quantity: 1,
            isSendable: false,
            obtainedAt: chestAwardNow,
            expiresAt: null,
            status: 'active',
            source: `${opened.tierName} Bonus`,
            senderName: `${opened.tierName}`,
          };

          const winnerDocRef = doc(db, 'users', winner.userId);
          getDoc(winnerDocRef)
            .then((snap) => {
              const existing = snap.exists() ? (snap.data() as Partial<User>) : null;
              const updatedWall = bonusGiftItem
                ? mergeGiftWallEntry(existing?.giftWall, bonusGiftItem, 1, {
                    id: `chest-box-${opened.tier}`,
                    name: `${opened.tierName} Bonus`,
                    avatar: roomAvatar || '',
                  })
                : existing?.giftWall;
              let nextBag = upsertBagInventoryItem(existing?.backpackItems, chestGiftBagEntry, {
                stackQuantity: true,
              });
              if (winner.bonusDiamonds > 0) {
                nextBag = upsertBagInventoryItem(nextBag, chestDiamondBagEntry, {
                  stackQuantity: false,
                });
              }
              return setDoc(
                winnerDocRef,
                {
                  diamonds: increment(winner.bonusDiamonds),
                  backpackItems: sanitizeFirestoreObject(nextBag),
                  ...(updatedWall ? { giftWall: sanitizeFirestoreObject(updatedWall) } : {}),
                  updatedAt: serverTimestamp(),
                },
                { merge: true }
              );
            })
            .catch(() => {});

          if (winner.userId === user.id) {
            setUser((prev) => {
              let nextBag = upsertBagInventoryItem(prev.backpackItems, chestGiftBagEntry, {
                stackQuantity: true,
              });
              if (winner.bonusDiamonds > 0) {
                nextBag = upsertBagInventoryItem(nextBag, chestDiamondBagEntry, {
                  stackQuantity: false,
                });
              }
              return {
                ...prev,
                diamonds: (prev.diamonds || 0) + winner.bonusDiamonds,
                backpackItems: nextBag,
              };
            });
            showToast(
              `🏆 Top #${winner.rank} Chest Bonus! Won ${winner.bonusGiftIcon} ${winner.bonusGiftName} + ${winner.bonusDiamonds.toLocaleString()} Diamonds (Added to Bag)!`,
              'success'
            );
          }
        }

        // 2. Publish Global Chest Box Open Notification across ALL chatrooms
        const nowMs = Date.now();
        const globalBroadcastPayload: GlobalChestBroadcast = {
          id: `global-chest-${roomId}-t${opened.tier}-${nowMs}`,
          roomId,
          roomTitle,
          roomAvatar,
          tier: opened.tier,
          tierName: opened.tierName,
          targetCoins: opened.targetCoins,
          cycleId: opened.cycleId,
          openedAt: nowMs,
          expiresAt: nowMs + CHEST_BROADCAST_TTL_MS,
          topSenders: opened.winners.map((w) => ({
            rank: w.rank,
            name: w.name,
            avatar: w.avatar,
            bonusGiftName: w.bonusGiftName,
            bonusGiftIcon: w.bonusGiftIcon,
          })),
        };
        enqueueGlobalChestBannerLocally(globalBroadcastPayload);
        setDoc(
          doc(db, 'system_counters', 'global_chest_broadcast'),
          sanitizeFirestoreObject(globalBroadcastPayload),
          { merge: true }
        ).catch(() => {});

        // 2b. Record opened chest in rolling 24h Treasure Chest Leaderboard history
        const matchedRoomMeta = rooms.find((r) => r.id === roomId);
        const newHistoryEntry: ChestOpenHistoryEntry = {
          id: `chest-24h-${roomId}-${opened.cycleId}-t${opened.tier}-${nowMs}`,
          roomId,
          roomTitle,
          roomAvatar: roomAvatar || matchedRoomMeta?.avatar || '',
          hostName: matchedRoomMeta?.host?.name || activeRoom?.host?.name || '',
          tier: opened.tier,
          tierName: opened.tierName,
          targetCoins: opened.targetCoins,
          openedAt: nowMs,
          cycleId: opened.cycleId,
          topSenderName: opened.winners[0]?.name || sender.name || 'Chatzo User',
          topSenderAvatar: opened.winners[0]?.avatar || sender.avatar || '',
        };
        setChestOpenHistory24h((prev) => {
          const cutoff = Date.now() - 24 * 60 * 60 * 1000;
          const filtered = prev.filter(
            (e) =>
              Number(e.openedAt || 0) >= cutoff &&
              !(e.roomId === roomId && e.cycleId === opened.cycleId && e.tier === opened.tier)
          );
          return [newHistoryEntry, ...filtered].slice(0, 100);
        });
        const historyDocRef = doc(db, 'system_counters', 'chest_leaderboard_24h');
        runTransaction(db, async (tx) => {
          const hSnap = await tx.get(historyDocRef);
          const cutoff = Date.now() - 24 * 60 * 60 * 1000;
          const existingEntries: ChestOpenHistoryEntry[] =
            hSnap.exists() && Array.isArray((hSnap.data() as any)?.entries)
              ? (hSnap.data() as any).entries
              : [];
          const pruned = existingEntries.filter(
            (e: any) =>
              e &&
              Number(e.openedAt || 0) >= cutoff &&
              !(e.roomId === roomId && e.cycleId === opened.cycleId && e.tier === opened.tier)
          );
          const nextEntries = [newHistoryEntry, ...pruned].slice(0, 100);
          tx.set(
            historyDocRef,
            {
              entries: sanitizeFirestoreObject(nextEntries),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }).catch(() => {});

        // 3. Post celebration message inside room live chat
        const winnerSummary = opened.winners
          .map((w) => `#${w.rank} ${w.name} (${w.bonusGiftIcon} ${w.bonusGiftName} +${w.bonusDiamonds}💎)`)
          .join(' • ');
        addDoc(collection(db, 'rooms', roomId, 'messages'), {
          userId: 'system-chest',
          userName: 'Treasure Chest',
          userAvatar: '',
          text: `🧰 ${opened.tierName} (${opened.targetCoins.toLocaleString()} 💎 Diamonds) OPENED! Top 3 Bonus: ${
            winnerSummary || 'Unlocked!'
          } — Tap Chest Box to claim FREE Diamonds 💎!`,
          isSystem: true,
          createdTimeMs: Date.now(),
          createdAt: serverTimestamp(),
        })
          .then(() => pruneRoomMessagesToLimit(roomId))
          .catch(() => {});
      }
    } catch (err) {
      console.warn('Room chest progress update note:', err);
    }
  };

  const claimRoomChestDiamonds = async (
    roomId: string,
    tier: ChestBoxTierNumber
  ): Promise<number> => {
    if (!roomId || !user?.id) return 0;
    try {
      const roomRef = doc(db, 'rooms', roomId);
      let awardedDiamonds = 0;

      const updatedState = await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return null;
        const data = snap.data() as any;
        const current = normalizeChestState(data.chestState);

        if (!current.openedTiers.includes(tier)) {
          return null;
        }

        const openedAt = current.openedAtByTier[String(tier)] || 0;
        const countdownEndsAt = current.countdownEndsAtByTier?.[String(tier)] || (openedAt + 120_000);
        if (Date.now() < countdownEndsAt) {
          throw new Error('countdown_active');
        }

        const key = String(tier);
        const claimed = Array.isArray(current.claimedByTier[key])
          ? [...current.claimedByTier[key]]
          : [];
        if (claimed.includes(user.id)) {
          return null;
        }

        awardedDiamonds = rollChestVisitorDiamonds(tier);
        claimed.push(user.id);

        const nextState: RoomChestState = {
          ...current,
          claimedByTier: {
            ...current.claimedByTier,
            [key]: claimed.slice(-200),
          },
          updatedAt: Date.now(),
        };

        tx.set(
          roomRef,
          {
            chestState: sanitizeFirestoreObject(nextState),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );

        // Write immutable audit log record to audit_logs collection
        const auditLogId = `audit-chest-claim-${roomId}-t${tier}-${user.id}-${Date.now()}`;
        const auditLogRef = doc(db, 'audit_logs', auditLogId);
        tx.set(auditLogRef, {
          id: auditLogId,
          action: 'chest_box_benefit_claim',
          roomId,
          userId: user.id,
          boxTier: tier,
          openedAt,
          claimedAt: Date.now(),
          timestamp: serverTimestamp(),
        });

        return nextState;
      });

      if (!updatedState || awardedDiamonds <= 0) {
        showToast('Aap is Chest Box ke Diamonds already claim kar chuke hain!', 'info');
        return 0;
      }

      // Credit bonus Diamonds locally & in Firestore + record Chest Bonus in user's Bag
      const chestClaimNow = Date.now();
      const chestClaimBagEntry: BackpackInventoryItem = {
        id: `chest-claim-${roomId}-t${tier}-${chestClaimNow}`,
        itemId: `chest-claim-t${tier}`,
        name: `Chest Box #${tier} Bonus`,
        category: 'chest-bonus',
        bagType: 'chest-bonus',
        icon: '🧰',
        diamondAmount: awardedDiamonds,
        coinPrice: awardedDiamonds,
        quantity: 1,
        isSendable: false,
        obtainedAt: chestClaimNow,
        expiresAt: null,
        status: 'active',
        source: `Chest Box #${tier} Claim`,
        senderName: `Chest Box #${tier}`,
      };
      setUser((prev) => {
        const nextBag = upsertBagInventoryItem(prev.backpackItems, chestClaimBagEntry, {
          stackQuantity: false,
        });
        userRef.current = {
          ...userRef.current,
          diamonds: (prev.diamonds || 0) + awardedDiamonds,
          backpackItems: nextBag,
        };
        return {
          ...prev,
          diamonds: (prev.diamonds || 0) + awardedDiamonds,
          backpackItems: nextBag,
        };
      });
      if (!user.id.startsWith('u-')) {
        const userDocRef = doc(db, 'users', user.id);
        getDoc(userDocRef)
          .then((uSnap) => {
            const existingBag = uSnap.exists()
              ? ((uSnap.data() as Partial<User>).backpackItems as BackpackInventoryItem[] | undefined)
              : userRef.current.backpackItems;
            const nextBag = upsertBagInventoryItem(existingBag, chestClaimBagEntry, {
              stackQuantity: false,
            });
            return setDoc(
              userDocRef,
              {
                diamonds: increment(awardedDiamonds),
                backpackItems: sanitizeFirestoreObject(nextBag),
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          })
          .catch(() => {});
      }

      setActiveRoom((prev) =>
        prev && prev.id === roomId ? { ...prev, chestState: updatedState } : prev
      );

      soundEngine.playGiftFanfare();
      try {
        confetti({ particleCount: 70, spread: 65, origin: { y: 0.5 } });
      } catch {}

      showToast(
        `💎 Chest Box #${tier} Claimed! Aapko +${awardedDiamonds.toLocaleString()} Bonus Diamonds mile!`,
        'success'
      );

      addDoc(collection(db, 'rooms', roomId, 'messages'), {
        userId: 'system-chest',
        userName: 'Treasure Chest',
        userAvatar: '',
        text: `💎 ${user.name} entered & claimed +${awardedDiamonds.toLocaleString()} Free Diamonds from Chest Box #${tier}!`,
        isSystem: true,
        createdTimeMs: Date.now(),
        createdAt: serverTimestamp(),
      })
        .then(() => pruneRoomMessagesToLimit(roomId))
        .catch(() => {});

      return awardedDiamonds;
    } catch (err: any) {
      if (err?.message === 'countdown_active') {
        showToast('Please wait for the 2-minute countdown timer to complete before claiming this chest box benefit!', 'error');
      } else {
        console.warn('Claim chest diamonds error:', err);
      }
      return 0;
    }
  };

  const enterRoomFromChestBroadcast = async (broadcast: GlobalChestBroadcast): Promise<void> => {
    if (!broadcast?.roomId) return;
    dismissGlobalChestBroadcast();

    // If currently in another active room, exit cleanly before switching
    if (activeRoom && activeRoom.id !== broadcast.roomId) {
      leaveRoom();
    }

    // Find room locally or fetch live room doc from Firestore
    let targetRoom = rooms.find((r) => r.id === broadcast.roomId) || null;
    if (!targetRoom) {
      try {
        const roomSnap = await getDoc(doc(db, 'rooms', broadcast.roomId));
        if (roomSnap.exists()) {
          const d = roomSnap.data() as any;
          targetRoom = {
            id: roomSnap.id,
            title: d.title || broadcast.roomTitle || 'Chatzo Live',
            category: d.category || 'Party',
            host: d.host || {
              id: d.hostId || 'host',
              name: d.hostName || 'Host',
              username: 'host',
              avatar: d.avatar || '',
              coins: 0,
              diamonds: 0,
              level: 1,
              badges: [],
            },
            onlineCount: Number(d.onlineCount || 1),
            seatCapacity: Number(d.seatCapacity || 10),
            seats: Array.isArray(d.seats) ? d.seats : [],
            chestState: d.chestState ? normalizeChestState(d.chestState) : undefined,
          } as Room;
        }
      } catch (err) {
        console.warn('Fetch room for chest broadcast note:', err);
      }
    }

    if (targetRoom) {
      await enterRoom(targetRoom);
      // Automatically claim Free Diamonds from the opened Chest Box upon entering!
      window.setTimeout(() => {
        claimRoomChestDiamonds(broadcast.roomId, broadcast.tier);
      }, 450);
    } else {
      showToast('Chatroom abhi active nahi hai.', 'error');
    }
  };

  const resetRoomChestCycle = async (roomId: string): Promise<void> => {
    if (!roomId) return;
    const fresh = createInitialChestState();
    setActiveRoom((prev) => (prev && prev.id === roomId ? { ...prev, chestState: fresh } : prev));
    setRooms((prev) => prev.map((r) => (r.id === roomId ? { ...r, chestState: fresh } : r)));
    await setDoc(
      doc(db, 'rooms', roomId),
      {
        chestState: sanitizeFirestoreObject(fresh),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});
    showToast('🧰 New Chest Box Cycle started! (35K / 300K / 500K)', 'success');
  };

  const previewGift = () => {};
  const dismissGiftAnimation = () => playNextQueuedGiftAnimation();
  const triggerGlobalGiftBroadcast = (announcement: any) => {
    if (!announcement) return;
    const payload = {
      ...announcement,
      id: announcement.id || `global-gift-${Date.now()}`,
      showSenderReceiverName: announcement.showSenderReceiverName !== false,
      timestamp: typeof announcement.timestamp === 'number' ? announcement.timestamp : Date.now(),
    };
    lastSeenGlobalBroadcastIdRef.current = payload.id;
    showGlobalGiftBannerLocally(payload);
    setDoc(
      doc(db, 'system_counters', 'global_gift_broadcast'),
      sanitizeFirestoreObject(payload),
      { merge: true }
    ).catch((err) => {
      console.warn('Global gift broadcast publish note:', err);
    });
  };
  const dismissGlobalGiftBroadcast = () => {
    if (globalBroadcastTimerRef.current) {
      window.clearTimeout(globalBroadcastTimerRef.current);
      globalBroadcastTimerRef.current = null;
    }
    if (activeGlobalBannerMetaRef.current?.kind === 'gift') {
      activeGlobalBannerMetaRef.current = null;
    }
    setActiveGlobalGiftBroadcast(null);
    window.setTimeout(() => {
      advanceGlobalBroadcastQueue();
    }, 320);
  };

  const createGift = async (giftData: Partial<ManagedGift>) => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('chatzo_gifts_explicitly_cleared');
    }
    const res = await createGiftInFirestore(giftData, user);
    if (res.success && res.gift) {
      setLiveGifts((prev) => [res.gift!, ...prev.filter((g) => g.id !== res.gift!.id)]);
    }
    return res;
  };
  const updateGift = async (giftId: string, updates: Partial<ManagedGift>) => {
    const res = await updateGiftInFirestore(giftId, updates, user);
    if (res.success && res.gift) {
      setLiveGifts((prev) => prev.map((g) => (g.id === giftId ? { ...g, ...res.gift } : g)));
    }
    return res;
  };
  const deleteGift = async (giftId: string, permanent?: boolean) => {
    const res = await deleteGiftInFirestore(giftId, permanent);
    if (res.success) {
      setLiveGifts((prev) => prev.filter((g) => g.id !== giftId));
    }
    return res;
  };
  const clearAllGiftsFromSendGifting = async () => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('chatzo_gifts_explicitly_cleared', '1');
    }
    await clearAllGiftsInFirestore();
    setLiveGifts([]);
  };
  const duplicateGift = async (gift: ManagedGift) => duplicateGiftInFirestore(gift, user);
  const toggleGiftActive = async (giftId: string, active: boolean) => updateGift(giftId, { active, isActive: active });
  const updateGiftNameSetting = async () => true;
  const updateAllGiftNameSettings = async () => true;
  const addMultipleGifts = async (giftsToAdd: any[]) => {
    let added = 0;
    for (const g of giftsToAdd) {
      const res = await createGift(g);
      if (res?.success) added++;
    }
    return { success: true, count: added };
  };
  const restorePresetGifts = async () => 0;
  const createGiftCategory = async (name: string, icon?: string) => createGiftCategoryInFirestore(name, icon);
  const updateGiftCategory = async (id: string, updates: Partial<GiftCategoryDef>) => updateGiftCategoryInFirestore(id, updates);
  const deleteGiftCategory = async (id: string) => deleteGiftCategoryInFirestore(id);
  const triggerFullScreenGiftOverlay = () => {};

  const launchRocket = () => true;
  const claimRocketDiamonds = () => {};
  const dismissRocketEvent = () => setActiveRocketEvent(null);
  const dismissRocketBroadcast = () => setRocketBroadcast(null);
  const sendRocketContribution = () => true;

  const dismissCpAnimation = () => setActiveCpAnimation(null);
  const triggerCpEffect = () => {};
  const sendCpGift = (giftId: string, coinCost: number, intimacyBoost: number, cpPointsAdded: number) => {
    const partnerUid = String(user.cpPartnerId || '').trim();
    if (!partnerUid || partnerUid === user.id) {
      showToast('💕 Yeh CP Gift sirf apne active Couple (CP) partner ko hi send hoga!', 'error');
      return false;
    }

    const currUser = userRef.current;
    const availCoins = Math.max(0, Number(currUser.coins) || 0);
    const availDiamonds = Math.max(0, Number(currUser.diamonds) || 0);
    const diamondCost = Math.max(1, Math.floor(coinCost));

    if (availDiamonds < diamondCost) {
      showToast(
        `Insufficient Diamonds! Need ${diamondCost.toLocaleString()} 💎.`,
        'error'
      );
      return false;
    }

    const coinSpend = 0;
    const diamondSpend = diamondCost;

    const catalogCpGift =
      mockGifts.find((g) => g.id === giftId) ||
      (() => {
        const cpEntry = CP_GIFTS.find((c) => c.id === giftId);
        if (!cpEntry) return null;
        return {
          id: cpEntry.id,
          name: cpEntry.name,
          category: 'CP Gifting' as const,
          coinPrice: cpEntry.coinCost,
          diamondPrice: Math.max(1, Math.floor(cpEntry.coinCost / 10)),
          icon: cpEntry.icon,
          animationType: 'cp-video-love',
          videoUrl: cpEntry.videoUrl,
          animationUrl: cpEntry.videoUrl,
          assetType: cpEntry.videoUrl ? 'mp4' : 'image',
          isAnimated: Boolean(cpEntry.videoUrl),
          fullScreenEffect: Boolean(cpEntry.videoUrl),
          cpOnly: true,
          showSenderReceiverName: true,
          duration: 12,
          soundEnabled: true,
          useMp4Audio: true,
        } as GiftItem;
      })();

    const cpRawHostId = String((activeRoom as any)?.hostUid || activeRoom?.host?.id || '').trim();
    const cpRawHostUniqueId = String(
      activeRoom?.host?.uniqueId ||
        (activeRoom?.id === CHATZO_OFFICIAL_ROOM_ID ? CHATZO_OFFICIAL_MAIN_ADMIN_ID : '')
    ).trim();
    const cpRawHostName = String(activeRoom?.host?.name || 'Room Host').trim();
    const cpResolvedHostCandidate =
      cpRawHostId &&
      !cpRawHostId.startsWith('u-') &&
      !cpRawHostId.startsWith('master-') &&
      cpRawHostId !== 'host-id'
        ? cpRawHostId
        : cpRawHostUniqueId;

    const { hostDiamonds } = calculateGiftDiamondSplit(
      coinCost,
      activeRoom?.id ? cpResolvedHostCandidate : ''
    );
    const isSenderRoomHost =
      Boolean(activeRoom?.id) &&
      ((Boolean(cpRawHostId) && cpRawHostId === user.id) ||
        (Boolean(user.uniqueId) && Boolean(cpRawHostUniqueId) && cpRawHostUniqueId === user.uniqueId));

    const nextCoins = Math.max(0, availCoins - coinSpend);
    const nextDiamonds = Math.max(
      0,
      availDiamonds - diamondSpend + (isSenderRoomHost ? hostDiamonds : 0)
    );
    const partnerDisplayName = currUser.cpPartnerName || cpPartnerName || 'CP Partner';
    const partnerDisplayAvatar = currUser.cpPartnerAvatar || cpPartnerAvatar || '';
    const todayKey = getTodayDateKey();

    const localCpTournamentDelta =
      activeRoom?.id && coinCost > 0 && tournamentSeasonRef.current.isLive
        ? calculateTournamentPointsFromDiamonds(
            coinCost,
            tournamentSeasonRef.current.diamondsPerPoint
          )
        : 0;

    userRef.current = {
      ...currUser,
      coins: nextCoins,
      diamonds: nextDiamonds,
      cpPoints: (currUser.cpPoints || 0) + cpPointsAdded,
      tournamentPoints: Math.max(0, Number(currUser.tournamentPoints || 0)) + localCpTournamentDelta,
    };

    setUser((prev) => ({
      ...prev,
      coins: Math.max(0, (prev.coins || 0) - coinSpend),
      diamonds: Math.max(
        0,
        (prev.diamonds || 0) - diamondSpend + (isSenderRoomHost ? hostDiamonds : 0)
      ),
      cpPoints: (prev.cpPoints || 0) + cpPointsAdded,
      tournamentPoints: Math.max(0, Number(prev.tournamentPoints || 0)) + localCpTournamentDelta,
    }));
    recordVipSpendInFirestore(coinCost);

    // Atomically deduct sender, credit +20% Diamonds to CP Partner, unconditionally credit +10% Diamonds to Room Host (if inside a room),
    // save `giftTransactions/{giftTxId}`, and write wallet history entries.
    if (catalogCpGift) {
      executeAtomicGiftDistribution({
        giftTxId: generateGiftTransactionId(),
        roomId: activeRoom?.id || '',
        roomTitle: activeRoom?.title || 'CP Space',
        roomHostId: activeRoom?.id ? cpRawHostId : '',
        roomHostUniqueId: activeRoom?.id ? cpRawHostUniqueId : '',
        roomHostName: activeRoom?.id ? cpRawHostName : '',
        sender: {
          id: user.id,
          uniqueId: user.uniqueId || '',
          name: user.name || 'Chatzo User',
          avatar: user.avatar || '',
          coins: availCoins,
          diamonds: availDiamonds,
        },
        receiver: {
          id: partnerUid,
          name: partnerDisplayName,
          avatar: partnerDisplayAvatar,
        },
        gift: {
          id: catalogCpGift.id,
          name: catalogCpGift.name,
          icon: catalogCpGift.icon || '💕',
          category: catalogCpGift.category || 'CP Gifting',
          coinPrice: catalogCpGift.coinPrice || coinCost,
          diamondPrice: catalogCpGift.diamondPrice || diamondCost,
        },
        combo: 1,
        giftAmount: coinCost,
        coinSpend,
        diamondSpend,
        todayKey,
        cpPointsAdded,
        isGiftWallEligible: true,
        mergeGiftWallFn: mergeGiftWallEntry,
        sanitizeObjectFn: sanitizeFirestoreObject,
      })
        .then((distRes) => {
          if (distRes?.committed && activeRoom?.id && coinCost > 0) {
            awardTournamentPointsForChatroomGift({
              roomId: activeRoom.id,
              senderId: user.id,
              receiverId: partnerUid,
              diamondAmount: coinCost,
              senderTeamIdHint: user.teamId,
              knownTeams: tournamentTeamsRef.current,
            }).catch((tpErr) => {
              console.warn('[sendCpGift] Tournament points award failed:', tpErr);
            });
          }
        })
        .catch((err) => {
          console.warn('[sendCpGift] Atomic diamond distribution failed:', err);
        });
    }

    // Play full-screen couple video display sequentially through the shared gift animation queue
    if (catalogCpGift && isLuxuryGift(catalogCpGift, 1)) {
      const animId = `cp-gift-anim-${Date.now()}`;
      enqueueGiftAnimation({
        id: animId,
        gift: catalogCpGift,
        senderId: user.id,
        senderName: user.name,
        senderAvatar: user.avatar,
        receiverId: partnerUid,
        receiverName: partnerDisplayName,
        receiverAvatar: partnerDisplayAvatar,
        combo: 1,
        isFullScreen: true,
        showSenderReceiverName: true,
      });
    }

    // Broadcast CP Top Gifting Notification globally across all chatrooms
    if (catalogCpGift && isGlobalTopBroadcastGift(catalogCpGift)) {
      triggerGlobalGiftBroadcast({
        id: `global-cp-gift-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderName: user.name || 'Member',
        senderAvatar: user.avatar || '',
        receiverName: partnerDisplayName,
        receiverAvatar: partnerDisplayAvatar,
        gift: {
          id: catalogCpGift.id,
          name: catalogCpGift.name,
          icon: catalogCpGift.icon || '💕',
          color: (catalogCpGift as any).color || '',
          coinPrice: catalogCpGift.coinPrice || coinCost,
          cpOnly: true,
          thumbnailUrl: (catalogCpGift as any).thumbnailUrl || (catalogCpGift as any).imageUrl || '',
          imageUrl: (catalogCpGift as any).imageUrl || (catalogCpGift as any).thumbnailUrl || '',
          svgaUrl: (catalogCpGift as any).svgaUrl || '',
          videoUrl: (catalogCpGift as any).videoUrl || '',
          animationUrl: (catalogCpGift as any).animationUrl || '',
          screenBlend: Boolean((catalogCpGift as any).screenBlend),
        },
        combo: 1,
        roomId: activeRoom?.id || '',
        roomTitle: activeRoom?.title || 'CP Space',
        showSenderReceiverName: true,
        timestamp: Date.now(),
      });
    }

    showToast(`💕 Sent ${catalogCpGift?.name || 'CP Gift'} to ${partnerDisplayName}!`, 'success');
    return true;
  };
  const buyCpStoreItem = () => true;
  const equipCpItem = () => {};

  const setRoomSeatCapacity = async (capacity: 8 | 10 | 16 | 20): Promise<void> => {
    if (!activeRoom?.id) return;
    const roomId = activeRoom.id;
    const currentSeats = Array.isArray(activeRoom.seats) ? [...activeRoom.seats] : [];
    const nextSeats = [...currentSeats];

    while (nextSeats.length < capacity) {
      nextSeats.push({
        index: nextSeats.length,
        user: null,
        isMuted: false,
        isLocked: false,
        charisma: 0,
        charismaContributors: [],
      });
    }

    const serialized = nextSeats.map((s, idx) => ({
      index: idx,
      user: serializeUserForSeat(s.user),
      isMuted: Boolean(s.isMuted),
      isLocked: Boolean(s.isLocked),
      charisma: Number(s.charisma || 0),
      charismaContributors: sanitizeCharismaContributors(s.charismaContributors),
    }));

    setActiveRoom((prev) =>
      prev && prev.id === roomId
        ? { ...prev, seatCapacity: capacity, seats: nextSeats as unknown as Seat[] }
        : prev
    );

    try {
      await setDoc(
        doc(db, 'rooms', roomId),
        {
          seatCapacity: capacity,
          seats: serialized,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast(`🪑 Room seat layout updated to ${capacity} Seats!`, 'success');
    } catch (e) {
      console.warn('Error updating seat capacity:', e);
    }
  };

  const setRoomBackgroundTemplate = async (template: Room['backgroundTemplate']): Promise<void> => {
    if (!activeRoom?.id) return;
    const roomId = activeRoom.id;
    const matchedBg = getRoomBackgroundById(template);
    setActiveRoom((prev) =>
      prev && prev.id === roomId
        ? {
            ...prev,
            backgroundTemplate: template,
            ...(matchedBg
              ? {
                  wallpaper: matchedBg.thumbnail,
                  theme: matchedBg.name,
                  bgTheme: matchedBg.effectType,
                }
              : {}),
          }
        : prev
    );
    try {
      await setDoc(
        doc(db, 'rooms', roomId),
        {
          backgroundTemplate: template || DEFAULT_ROOM_BACKGROUND.id,
          ...(matchedBg
            ? {
                wallpaper: matchedBg.thumbnail,
                theme: matchedBg.name,
                bgTheme: matchedBg.effectType,
              }
            : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (e) {
      console.warn('Error updating background template:', e);
    }
  };

  const updateChatroomName = async (targetRoomId: string, rawNewName: string): Promise<boolean> => {
    const roomId = String(targetRoomId || activeRoom?.id || '').trim();
    const cleanName = String(rawNewName || '').trim();
    if (!roomId) {
      showToast('No active chatroom found.', 'error');
      return false;
    }
    if (!cleanName) {
      showToast('Room name cannot be empty.', 'error');
      return false;
    }

    const targetRoom =
      (activeRoom && activeRoom.id === roomId ? activeRoom : null) ||
      rooms.find((r) => r.id === roomId) ||
      null;

    const myUserId = String(user?.id || '').trim();
    const myUniqueId = String(user?.uniqueId || '').trim();
    const isSuperAdminUser =
      myUniqueId === CHATZO_OFFICIAL_MAIN_ADMIN_ID ||
      isMainOfficialRoomAdmin(user) ||
      Boolean(user?.isAdmin || user?.role === 'superadmin' || user?.role === 'chatzo_official_admin');

    const isHostUser = Boolean(
      targetRoom &&
        ((myUserId &&
          (targetRoom.host?.id === myUserId ||
            (targetRoom as any).hostUid === myUserId ||
            roomId === `user_room_${myUserId}`)) ||
          (myUniqueId &&
            (String(targetRoom.host?.uniqueId || '').trim() === myUniqueId ||
              String((targetRoom as any).hostCustomId || '').trim() === myUniqueId)))
    );

    const isRoomAdminUser = Boolean(
      isUserRoomAdmin(roomId, myUserId) ||
        (myUniqueId && isUserRoomAdmin(roomId, myUniqueId)) ||
        isRoomAdminMemberMatch(targetRoom, user, roomAdmins[roomId] || [])
    );

    if (!isSuperAdminUser && !isHostUser && !isRoomAdminUser) {
      showToast('Only the Room Host, Room Admins, or Super Admin can change the room name.', 'error');
      return false;
    }

    const previousTitle = targetRoom?.title || '';

    setActiveRoom((prev) =>
      prev && prev.id === roomId
        ? ({
            ...prev,
            title: cleanName,
            name: cleanName,
            roomName: cleanName,
          } as Room)
        : prev
    );
    setRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? ({
              ...r,
              title: cleanName,
              name: cleanName,
              roomName: cleanName,
            } as Room)
          : r
      )
    );

    try {
      await setDoc(
        doc(db, 'rooms', roomId),
        {
          title: cleanName,
          name: cleanName,
          roomName: cleanName,
          updatedAt: serverTimestamp(),
          lastActivityAtMs: Date.now(),
        },
        { merge: true }
      );
      showToast('Chatroom name updated!', 'success');
      return true;
    } catch (err: any) {
      console.error('Failed to update chatroom name:', err);
      if (previousTitle) {
        setActiveRoom((prev) =>
          prev && prev.id === roomId ? { ...prev, title: previousTitle } : prev
        );
        setRooms((prev) =>
          prev.map((r) => (r.id === roomId ? { ...r, title: previousTitle } : r))
        );
      }
      showToast(
        err?.code === 'permission-denied'
          ? 'Permission denied: Unable to update chatroom name.'
          : 'Network error while saving room name. Please try again.',
        'error'
      );
      return false;
    }
  };

  // Helper: Resolve role ('owner' | 'admin' | 'visitor') for any user in activeRoom
  const resolveRoomUserRole = (
    targetUserId?: string,
    targetUniqueId?: string
  ): 'owner' | 'admin' | 'visitor' => {
    if (!activeRoom || (!targetUserId && !targetUniqueId)) return 'visitor';
    const cleanTargetId = String(targetUserId || '').trim();
    const cleanTargetUid = String(targetUniqueId || '').trim();
    if (
      cleanTargetUid === CHATZO_OFFICIAL_MAIN_ADMIN_ID ||
      (cleanTargetId === user.id && isMainOfficialRoomAdmin(user))
    ) {
      return 'owner';
    }
    const isOfficial = isChatzoOfficialChatroom(activeRoom);
    if (
      !isOfficial &&
      ((Boolean(cleanTargetId) &&
        (activeRoom.host?.id === cleanTargetId ||
          (activeRoom as any).hostUid === cleanTargetId ||
          activeRoom.id === `user_room_${cleanTargetId}`)) ||
        (Boolean(cleanTargetUid) &&
          (String(activeRoom.host?.uniqueId || '').trim() === cleanTargetUid ||
            String((activeRoom as any).hostCustomId || '').trim() === cleanTargetUid)))
    ) {
      return 'owner';
    }
    const inRoomAdminsDoc = Boolean(
      activeRoom.roomAdmins?.some((a) => {
        const entryIds = extractRoomAdminEntryIds(a);
        return (
          (Boolean(cleanTargetId) && entryIds.includes(cleanTargetId)) ||
          (Boolean(cleanTargetUid) && entryIds.includes(cleanTargetUid))
        );
      })
    );
    const localList = activeRoom.id ? roomAdmins[activeRoom.id] || [] : [];
    const inLocalAdmins = Boolean(
      (Boolean(cleanTargetId) && localList.includes(cleanTargetId)) ||
        (Boolean(cleanTargetUid) && localList.includes(cleanTargetUid))
    );
    if (inRoomAdminsDoc || inLocalAdmins) {
      return 'admin';
    }
    return 'visitor';
  };

  const toggleSeatLock = async (seatIndex: number) => {
    if (!activeRoom?.id) return;
    const viewerRole = resolveRoomUserRole(user.id, user.uniqueId);
    if (viewerRole === 'visitor') {
      showToast('🔒 Only Room Owner or Admins can lock/unlock seats.', 'error');
      return;
    }

    const roomLvl = clampRoomLevel(Number(activeRoom.level ?? 0));
    const levelSeatCap = activeRoom.isOfficialChatroom
      ? CHATZO_OFFICIAL_SEAT_COUNT
      : activeRoom.isOfficialOffice
      ? 10
      : getSeatCapacityForRoomLevel(roomLvl);
    const requiredLen = Math.max(
      levelSeatCap,
      Number(activeRoom.seatCapacity) || 8,
      (activeRoom.seats || []).length,
      seatIndex + 1
    );
    const currentSeats = Array.isArray(activeRoom.seats) ? [...activeRoom.seats] : [];
    while (currentSeats.length < requiredLen) {
      currentSeats.push({
        index: currentSeats.length,
        user: null,
        isMuted: false,
        isLocked: false,
        charisma: 0,
        charismaContributors: [],
      });
    }

    const targetSeat = currentSeats[seatIndex];
    if (viewerRole === 'admin' && targetSeat?.user) {
      showToast('🛡️ Admins can only lock or unlock empty seats.', 'error');
      return;
    }

    const nextLockedState = !targetSeat?.isLocked;
    const updatedSeats = currentSeats.map((s, idx) => {
      if (idx === seatIndex) {
        return { ...s, isLocked: nextLockedState };
      }
      return s;
    });

    setActiveRoom((prev) => (prev ? { ...prev, seats: updatedSeats } : null));

    try {
      const roomRef = doc(db, 'rooms', activeRoom.id);
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const data = snap.data();
        const rawSeats: any[] = Array.isArray(data.seats) ? [...data.seats] : [];
        const txCap = Math.max(requiredLen, rawSeats.length, seatIndex + 1);
        while (rawSeats.length < txCap) {
          rawSeats.push(buildFirestoreSeatSlot(rawSeats.length, null));
        }
        const txNextSeats = rawSeats.map((s, idx) =>
          buildFirestoreSeatSlot(idx, s?.user || (s?.uid ? s : null), {
            isMuted: Boolean(s?.isMuted),
            isSpeaking: Boolean(s?.isSpeaking),
            occupiedAt: typeof s?.occupiedAt === 'number' ? s.occupiedAt : null,
            isLocked: idx === seatIndex ? nextLockedState : Boolean(s?.isLocked || s?.locked),
            charisma: Number(s?.charisma || 0),
            charismaContributors: s?.charismaContributors,
          })
        );
        tx.update(
          roomRef,
          sanitizeFirestoreObject({
            seats: txNextSeats,
            updatedAt: serverTimestamp(),
          })
        );
      });
    } catch {
      // Ignore transient lock errors
    }
  };

  const toggleSeatMute = async (seatIndex: number) => {
    if (!activeRoom?.id) return;
    const viewerRole = resolveRoomUserRole(user.id, user.uniqueId);
    if (viewerRole === 'visitor') {
      showToast('🔇 Only Room Owner or Admins can mute other users.', 'error');
      return;
    }

    const roomLvl = clampRoomLevel(Number(activeRoom.level ?? 0));
    const levelSeatCap = activeRoom.isOfficialChatroom
      ? CHATZO_OFFICIAL_SEAT_COUNT
      : activeRoom.isOfficialOffice
      ? 10
      : getSeatCapacityForRoomLevel(roomLvl);
    const requiredLen = Math.max(
      levelSeatCap,
      Number(activeRoom.seatCapacity) || 8,
      (activeRoom.seats || []).length,
      seatIndex + 1
    );
    const currentSeats = Array.isArray(activeRoom.seats) ? [...activeRoom.seats] : [];
    while (currentSeats.length < requiredLen) {
      currentSeats.push({
        index: currentSeats.length,
        user: null,
        isMuted: false,
        isLocked: false,
        charisma: 0,
        charismaContributors: [],
      });
    }
    const targetSeat = currentSeats[seatIndex];
    const targetOccupant = targetSeat?.user;

    if (targetOccupant && targetOccupant.id !== user.id) {
      const targetRole = resolveRoomUserRole(targetOccupant.id, targetOccupant.uniqueId);
      if (viewerRole === 'admin' && (targetRole === 'owner' || targetRole === 'admin')) {
        showToast('🛡️ Admins cannot mute the Room Owner or other Admins!', 'error');
        return;
      }
    }

    const nextMutedState = !targetSeat?.isMuted;

    const updatedSeats = currentSeats.map((s, idx) => {
      if (idx === seatIndex) {
        return { ...s, isMuted: nextMutedState };
      }
      return s;
    });

    // Track admin-enforced mic mute in activeRoom.mutedUsers so Visitor cannot self-unmute when muted by Owner/Admin
    const existingMuted = Array.isArray(activeRoom.mutedUsers) ? activeRoom.mutedUsers : [];
    let nextMutedUsers = existingMuted;
    if (targetOccupant?.id && targetOccupant.id !== user.id) {
      if (nextMutedState) {
        const entry: MutedRoomUser = {
          userId: targetOccupant.id,
          userName: targetOccupant.name || 'User',
          userAvatar: targetOccupant.avatar || '',
          mutedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          duration: 'Session',
          isMicMuted: true,
          isChatMuted: false,
        };
        nextMutedUsers = [...existingMuted.filter((m) => m.userId !== targetOccupant.id), entry];
      } else {
        nextMutedUsers = existingMuted.filter((m) => m.userId !== targetOccupant.id);
      }
    }

    // Enforce immediate local/remote audio mute state
    if (targetSeat?.user?.id) {
      setZegoPeerMuted(targetSeat.user.id, nextMutedState);
      if (targetSeat.user.id === user.id && nextMutedState) {
        disableMicOnSeat(false);
      } else if (targetSeat.user.id !== user.id) {
        broadcastSignal({
          type: 'seat-mute',
          targetId: targetSeat.user.id,
          seatIndex,
          isMuted: nextMutedState,
        }).catch(() => {});
      }
    }

    setActiveRoom((prev) =>
      prev ? { ...prev, seats: updatedSeats, mutedUsers: nextMutedUsers } : null
    );

    try {
      const roomRef = doc(db, 'rooms', activeRoom.id);
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const data = snap.data();
        const rawSeats: any[] = Array.isArray(data.seats) ? [...data.seats] : [];
        const txCap = Math.max(requiredLen, rawSeats.length, seatIndex + 1);
        while (rawSeats.length < txCap) {
          rawSeats.push(buildFirestoreSeatSlot(rawSeats.length, null));
        }
        const txNextSeats = rawSeats.map((s, idx) =>
          buildFirestoreSeatSlot(idx, s?.user || (s?.uid ? s : null), {
            isMuted: idx === seatIndex ? nextMutedState : Boolean(s?.isMuted),
            isSpeaking: idx === seatIndex && nextMutedState ? false : Boolean(s?.isSpeaking),
            occupiedAt: typeof s?.occupiedAt === 'number' ? s.occupiedAt : null,
            isLocked: Boolean(s?.isLocked || s?.locked),
            charisma: Number(s?.charisma || 0),
            charismaContributors: s?.charismaContributors,
          })
        );
        tx.update(
          roomRef,
          sanitizeFirestoreObject({
            seats: txNextSeats,
            mutedUsers: nextMutedUsers,
            updatedAt: serverTimestamp(),
          })
        );
      });
      if (targetOccupant) {
        showToast(
          nextMutedState
            ? `🔇 Muted ${targetOccupant.name} on Seat NO.${seatIndex + 1}`
            : `🔊 Unmuted ${targetOccupant.name} on Seat NO.${seatIndex + 1}`,
          'info'
        );
      }
    } catch {
      // Ignore transient mute errors
    }
  };

  const kickFromSeat = async (seatIndex: number) => {
    if (!activeRoom?.id) return;
    const viewerRole = resolveRoomUserRole(user.id, user.uniqueId);
    if (viewerRole === 'visitor') {
      showToast('🪑 Only Room Owner or Admins can remove users from seats.', 'error');
      return;
    }

    const roomLvl = clampRoomLevel(Number(activeRoom.level ?? 0));
    const levelSeatCap = activeRoom.isOfficialChatroom
      ? CHATZO_OFFICIAL_SEAT_COUNT
      : activeRoom.isOfficialOffice
      ? 10
      : getSeatCapacityForRoomLevel(roomLvl);
    const requiredLen = Math.max(
      levelSeatCap,
      Number(activeRoom.seatCapacity) || 8,
      (activeRoom.seats || []).length,
      seatIndex + 1
    );
    const currentSeats = Array.isArray(activeRoom.seats) ? [...activeRoom.seats] : [];
    while (currentSeats.length < requiredLen) {
      currentSeats.push({
        index: currentSeats.length,
        user: null,
        isMuted: false,
        isLocked: false,
        charisma: 0,
        charismaContributors: [],
      });
    }
    const kickedUser = currentSeats[seatIndex]?.user;

    if (kickedUser && kickedUser.id !== user.id) {
      const targetRole = resolveRoomUserRole(kickedUser.id, kickedUser.uniqueId);
      if (viewerRole === 'admin' && (targetRole === 'owner' || targetRole === 'admin')) {
        showToast('🛡️ Admins cannot remove the Room Owner or other Admins from a seat!', 'error');
        return;
      }

      const shieldCheck = hasKickShield(
        user.vipLevel ?? 0,
        kickedUser.vipLevel ?? 0,
        viewerRole === 'owner',
        user.uniqueId
      );
      if (shieldCheck.isProtected) {
        showToast(shieldCheck.reason || 'This VIP user is protected by Kick Shield!', 'error');
        return;
      }
    }

    markSeatExplicitlyVacated(kickedUser?.id, kickedUser?.uniqueId, seatIndex);

    const updatedSeats = currentSeats.map((s, idx) => {
      if (idx === seatIndex) {
        return {
          ...s,
          user: null,
          uid: null,
          userId: null,
          name: null,
          avatar: null,
          isMuted: false,
          isSpeaking: false,
          charisma: 0,
          charismaContributors: [],
        };
      }
      return s;
    });

    if (kickedUser?.id) {
      if (kickedUser.id === user.id) {
        setMySeatIndex(null);
        disableMicOnSeat(true);
      } else {
        removeZegoPeer(kickedUser.id);
        if (kickedUser.uniqueId) removeZegoPeer(kickedUser.uniqueId);
        broadcastSignal({
          type: 'seat-kick',
          targetId: kickedUser.id,
          seatIndex,
        }).catch(() => {});
      }
    }

    setActiveRoom((prev) => (prev ? { ...prev, seats: updatedSeats } : null));

    try {
      const roomRef = doc(db, 'rooms', activeRoom.id);
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const data = snap.data();
        const rawSeats: any[] = Array.isArray(data.seats) ? [...data.seats] : [];
        const txCap = Math.max(requiredLen, rawSeats.length, seatIndex + 1);
        while (rawSeats.length < txCap) {
          rawSeats.push(buildFirestoreSeatSlot(rawSeats.length, null));
        }
        const txNextSeats = rawSeats.map((s, idx) => {
          if (idx === seatIndex) {
            return buildFirestoreSeatSlot(idx, null, {
              isLocked: Boolean(s?.isLocked || s?.locked),
            });
          }
          return buildFirestoreSeatSlot(idx, s?.user || (s?.uid ? s : null), {
            isMuted: Boolean(s?.isMuted),
            isSpeaking: Boolean(s?.isSpeaking),
            occupiedAt: typeof s?.occupiedAt === 'number' ? s.occupiedAt : null,
            isLocked: Boolean(s?.isLocked || s?.locked),
            charisma: Number(s?.charisma || 0),
            charismaContributors: s?.charismaContributors,
          });
        });
        tx.update(
          roomRef,
          sanitizeFirestoreObject({
            seats: txNextSeats,
            updatedAt: serverTimestamp(),
          })
        );
      });
      syncRoomSeatDocs(activeRoom.id, [
        buildFirestoreSeatSlot(seatIndex, null, {
          isLocked: Boolean(currentSeats[seatIndex]?.isLocked),
        }),
      ]);
      if (kickedUser) {
        showToast(`🪑 Removed ${kickedUser.name} from Seat NO.${seatIndex + 1}`, 'info');
      }
    } catch {
      // Ignore transient kick errors
    }
  };

  const clearRoomChat = async (): Promise<void> => {
    const roomId = activeRoom?.id;
    setRoomMessages([]);
    if (!roomId) return;
    try {
      const clearedAtMs = Date.now();
      // Stamp chatClearedAt immediately so ALL connected room users see a clean chat in real time
      await setDoc(
        doc(db, 'rooms', roomId),
        {
          chatClearedAt: clearedAtMs,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      // Delete ALL old message documents in Firestore in safe batches of 400 (limit is 500 per batch)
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
      showToast('🧹 Room chat history cleared for everyone!', 'info');
    } catch (e) {
      console.warn('Error clearing room chat:', e);
      showToast('Could not clear some old messages. Try again.', 'error');
    }
  };

  const setRoomTheme = async (themeId: string, wallpaperUrl?: string): Promise<void> => {
    if (!activeRoom?.id) return;
    if (
      (isOfficialOnlyBackground(themeId) || isOfficialOnlyBackground(wallpaperUrl)) &&
      !(isChatzoOfficialChatroom(activeRoom) && isMainOfficialRoomAdmin(user))
    ) {
      showToast('Yeh background sirf Chatzo Official Chatroom (ID: 78350001) ke liye hai!', 'error');
      return;
    }
    const roomId = activeRoom.id;
    setActiveRoom((prev) =>
      prev && prev.id === roomId
        ? {
            ...prev,
            theme: themeId,
            bgTheme: themeId,
            wallpaper: wallpaperUrl !== undefined ? wallpaperUrl : prev.wallpaper,
          }
        : prev
    );
    try {
      await setDoc(
        doc(db, 'rooms', roomId),
        {
          theme: themeId,
          bgTheme: themeId,
          ...(wallpaperUrl !== undefined ? { wallpaper: wallpaperUrl } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      soundEngine.playSuccess();
      showToast('🎨 Room theme updated for everyone!', 'success');
    } catch (e) {
      console.warn('Error setting room theme:', e);
    }
  };

  const pinRoomMessage = async (
    text: string,
    authorName?: string,
    authorAvatar?: string
  ): Promise<void> => {
    if (!activeRoom?.id || !text.trim()) return;
    const roomId = activeRoom.id;
    const pinned: PinnedRoomMessage = {
      id: `pin_${Date.now()}`,
      text: text.trim(),
      author: authorName || user.name || 'Host',
      authorAvatar: authorAvatar || user.avatar || '',
      pinnedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setActiveRoom((prev) => (prev && prev.id === roomId ? { ...prev, pinnedMessage: pinned } : prev));
    try {
      await setDoc(
        doc(db, 'rooms', roomId),
        {
          pinnedMessage: pinned,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      soundEngine.playSuccess();
      showToast('📌 Announcement pinned to top of room!', 'success');
    } catch (e) {
      console.warn('Error pinning room message:', e);
    }
  };

  const unpinRoomMessage = async (): Promise<void> => {
    if (!activeRoom?.id) return;
    const roomId = activeRoom.id;
    setActiveRoom((prev) => (prev && prev.id === roomId ? { ...prev, pinnedMessage: null } : prev));
    try {
      await setDoc(
        doc(db, 'rooms', roomId),
        {
          pinnedMessage: null,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast('Announcement unpinned', 'info');
    } catch (e) {
      console.warn('Error unpinning room message:', e);
    }
  };

  const muteRoomUser = async (
    targetUserId: string,
    targetUserName: string,
    options?: {
      isMicMuted?: boolean;
      isChatMuted?: boolean;
      duration?: string;
      userAvatar?: string;
    }
  ): Promise<void> => {
    if (!activeRoom?.id || !targetUserId) return;
    const viewerRole = resolveRoomUserRole(user.id, user.uniqueId);
    if (viewerRole === 'visitor') {
      showToast('🔇 Only Room Owner or Admins can mute users.', 'error');
      return;
    }
    const targetRole = resolveRoomUserRole(targetUserId);
    if (viewerRole === 'admin' && (targetRole === 'owner' || targetRole === 'admin')) {
      showToast('🛡️ Admins cannot mute the Room Owner or other Admins!', 'error');
      return;
    }

    const roomId = activeRoom.id;
    const isMicMuted = options?.isMicMuted !== false;
    const isChatMuted = options?.isChatMuted !== false;

    const entry: MutedRoomUser = {
      userId: targetUserId,
      userName: targetUserName || 'User',
      userAvatar: options?.userAvatar || '',
      mutedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      duration: options?.duration || '10m',
      isMicMuted,
      isChatMuted,
    };

    const existingMuted = Array.isArray(activeRoom.mutedUsers) ? activeRoom.mutedUsers : [];
    const nextMutedList = [...existingMuted.filter((m) => m.userId !== targetUserId), entry];

    const currentSeats = Array.isArray(activeRoom.seats) ? [...activeRoom.seats] : [];
    const targetSeatIdx = currentSeats.findIndex((s) => s?.user?.id === targetUserId);
    const updatedSeats =
      isMicMuted && targetSeatIdx !== -1
        ? currentSeats.map((s, idx) => (idx === targetSeatIdx ? { ...s, isMuted: true } : s))
        : currentSeats;

    if (isMicMuted) {
      setZegoPeerMuted(targetUserId, true);
      if (targetUserId === user.id) {
        disableMicOnSeat(false);
      } else {
        broadcastSignal({
          type: 'seat-mute',
          targetId: targetUserId,
          seatIndex: targetSeatIdx,
          isMuted: true,
        }).catch(() => {});
      }
    }

    const serializedSeats = updatedSeats.map((s) => ({
      index: s.index,
      user: serializeUserForSeat(s.user),
      isMuted: Boolean(s.isMuted),
      isLocked: Boolean(s.isLocked),
      charisma: Number(s.charisma || 0),
      charismaContributors: sanitizeCharismaContributors(s.charismaContributors),
    }));

    setActiveRoom((prev) =>
      prev && prev.id === roomId
        ? { ...prev, mutedUsers: nextMutedList, seats: updatedSeats }
        : prev
    );

    try {
      await setDoc(
        doc(db, 'rooms', roomId),
        {
          mutedUsers: nextMutedList,
          seats: serializedSeats,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast(`🔇 ${targetUserName} muted (${entry.duration})`, 'info');
    } catch (e) {
      console.warn('Error muting room user:', e);
    }
  };

  const unmuteRoomUser = async (targetUserId: string): Promise<void> => {
    if (!activeRoom?.id || !targetUserId) return;
    const viewerRole = resolveRoomUserRole(user.id, user.uniqueId);
    if (viewerRole === 'visitor') {
      showToast('🔊 Only Room Owner or Admins can unmute users.', 'error');
      return;
    }

    const roomId = activeRoom.id;
    const existingMuted = Array.isArray(activeRoom.mutedUsers) ? activeRoom.mutedUsers : [];
    const nextMutedList = existingMuted.filter((m) => m.userId !== targetUserId);

    const currentSeats = Array.isArray(activeRoom.seats) ? [...activeRoom.seats] : [];
    const targetSeatIdx = currentSeats.findIndex((s) => s?.user?.id === targetUserId);
    const updatedSeats =
      targetSeatIdx !== -1
        ? currentSeats.map((s, idx) => (idx === targetSeatIdx ? { ...s, isMuted: false } : s))
        : currentSeats;

    setZegoPeerMuted(targetUserId, false);
    if (targetUserId !== user.id) {
      broadcastSignal({
        type: 'seat-mute',
        targetId: targetUserId,
        seatIndex: targetSeatIdx,
        isMuted: false,
      }).catch(() => {});
    }

    const serializedSeats = updatedSeats.map((s) => ({
      index: s.index,
      user: serializeUserForSeat(s.user),
      isMuted: Boolean(s.isMuted),
      isLocked: Boolean(s.isLocked),
      charisma: Number(s.charisma || 0),
      charismaContributors: sanitizeCharismaContributors(s.charismaContributors),
    }));

    setActiveRoom((prev) =>
      prev && prev.id === roomId
        ? { ...prev, mutedUsers: nextMutedList, seats: updatedSeats }
        : prev
    );

    try {
      await setDoc(
        doc(db, 'rooms', roomId),
        {
          mutedUsers: nextMutedList,
          seats: serializedSeats,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast('🔊 User unmuted', 'success');
    } catch (e) {
      console.warn('Error unmuting room user:', e);
    }
  };

  const banUserFromRoom = async (targetUser: User, durationMinutes: number = 10): Promise<void> => {
    if (!activeRoom?.id || !targetUser?.id) return;
    const viewerRole = resolveRoomUserRole(user.id, user.uniqueId);
    if (viewerRole === 'visitor') {
      showToast('🚫 Only Room Owner or Admins can kick/ban users from the room.', 'error');
      return;
    }
    const targetRole = resolveRoomUserRole(targetUser.id, targetUser.uniqueId);
    if (viewerRole === 'admin' && (targetRole === 'owner' || targetRole === 'admin')) {
      showToast('🛡️ Admins cannot kick or ban the Room Owner or other Admins!', 'error');
      return;
    }

    const roomId = activeRoom.id;
    const shieldCheck = hasKickShield(
      user.vipLevel ?? 0,
      targetUser.vipLevel ?? 0,
      viewerRole === 'owner',
      user.uniqueId
    );
    if (shieldCheck.isProtected) {
      showToast(shieldCheck.reason || 'This VIP user is protected by Kick Shield!', 'error');
      return;
    }

    const currentSeats = Array.isArray(activeRoom.seats) ? [...activeRoom.seats] : [];
    const seatIdx = currentSeats.findIndex((s) => s?.user?.id === targetUser.id);
    if (seatIdx !== -1) {
      await kickFromSeat(seatIdx);
    }

    const banExpiresAtMs = Date.now() + Math.max(1, Number(durationMinutes) || 10) * 60000;
    try {
      await setDoc(
        doc(db, 'rooms', roomId),
        {
          bannedUsers: {
            [targetUser.id]: banExpiresAtMs,
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await deleteDoc(doc(db, 'rooms', roomId, 'members', targetUser.id)).catch(() => {});
    } catch (e) {
      console.warn('Error banning user from room:', e);
    }
  };

  const isCharismaCounterOn = activeRoom?.isCharismaVisible !== false;

  const setRoomCharismaCounterMode = async (enabled: boolean): Promise<void> => {
    if (!activeRoom?.id) return;
    const roomId = activeRoom.id;
    setActiveRoom((prev) => (prev && prev.id === roomId ? { ...prev, isCharismaVisible: enabled } : prev));
    try {
      await setDoc(
        doc(db, 'rooms', roomId),
        {
          isCharismaVisible: enabled,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast(
        enabled ? '✨ Charisma Counter ON!' : '⏸️ Charisma Counter OFF!',
        enabled ? 'success' : 'info'
      );
    } catch (e) {
      console.warn('Error updating charisma counter mode:', e);
    }
  };

  const resetRoomCharismaCounter = async (seatIndex?: number): Promise<void> => {
    if (!activeRoom?.id) return;
    const roomId = activeRoom.id;
    const currentSeats = Array.isArray(activeRoom.seats) ? [...activeRoom.seats] : [];
    const updatedSeats = currentSeats.map((s, idx) => {
      if (seatIndex === undefined || idx === seatIndex) {
        return {
          ...s,
          charisma: 0,
          charismaContributors: [],
          user: s.user ? { ...s.user, charisma: 0 } : null,
        };
      }
      return s;
    });

    const serializedSeats = updatedSeats.map((s) => ({
      index: s.index,
      user: s.user ? serializeUserForSeat(s.user) : null,
      isMuted: Boolean(s.isMuted),
      isLocked: Boolean(s.isLocked),
      charisma: Number(s.charisma || 0),
      charismaContributors: sanitizeCharismaContributors(s.charismaContributors),
    }));

    setActiveRoom((prev) => (prev && prev.id === roomId ? { ...prev, seats: updatedSeats } : prev));

    try {
      await setDoc(
        doc(db, 'rooms', roomId),
        {
          seats: serializedSeats,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast(
        seatIndex !== undefined
          ? `🔄 Seat #${seatIndex + 1} Charisma Reset to 0!`
          : '🔄 All Seats Charisma Counter Reset to 0!',
        'success'
      );
    } catch (e) {
      console.warn('Error resetting charisma counter:', e);
    }
  };

  const followRoom = (roomId: string) => {
    if (!roomId) return;
    setFollowedRoomIds((prev) => {
      const next = prev.includes(roomId) ? prev : [...prev, roomId];
      if (user?.id && !user.id.startsWith('u-')) {
        const currentJoined = Array.isArray(user.joinedRoomIds) ? user.joinedRoomIds : [];
        const nextJoined = currentJoined.includes(roomId)
          ? currentJoined
          : [roomId, ...currentJoined].slice(0, 100);
        setUser((prevUser) => ({
          ...prevUser,
          followedRoomIds: next,
          joinedRoomIds: nextJoined,
        }));
        updateUserProfileInFirestore(user.id, {
          followedRoomIds: next,
          joinedRoomIds: nextJoined,
        }).catch(() => {});
      }
      return next;
    });
    if (user && user.id && !user.id.startsWith('u-')) {
      const compactSelfMember = sanitizeFirestoreObject({
        id: user.id,
        uniqueId: user.uniqueId || '',
        name: user.name || 'Chatzo User',
        username: user.username || `user_${user.id.slice(0, 5)}`,
        avatar: sanitizeCompactAvatar(user.avatar, 24000),
        level: Number(user.level || 1),
        vipLevel: Number(user.vipLevel || 0),
        vipTier: user.vipTier || 'none',
      });

      setRoomFollowers((prev) => {
        const existing = prev[roomId] || [];
        const nextList = [user, ...existing.filter((u) => u.id !== user.id)];
        return { ...prev, [roomId]: nextList };
      });

      setActiveRoom((prev) => {
        if (!prev || prev.id !== roomId) return prev;
        const existingJoined = Array.isArray(prev.joinedMembers) ? prev.joinedMembers : [];
        return {
          ...prev,
          joinedMembers: [user, ...existingJoined.filter((u) => u.id !== user.id)],
        };
      });

      setRooms((prevRooms) =>
        prevRooms.map((r) => {
          if (r.id !== roomId) return r;
          const existingJoined = Array.isArray(r.joinedMembers) ? r.joinedMembers : [];
          return {
            ...r,
            joinedMembers: [user, ...existingJoined.filter((u) => u.id !== user.id)],
          };
        })
      );

      // Persist joined member in Firestore rooms/{roomId}.joinedMembers so all users see joined members in real time
      const roomDocRef = doc(db, 'rooms', roomId);
      runTransaction(db, async (tx) => {
        const rSnap = await tx.get(roomDocRef);
        if (!rSnap.exists()) return;
        const rData = rSnap.data();
        const existingList = Array.isArray(rData?.joinedMembers)
          ? rData.joinedMembers.filter((m: any) => m && m.id && m.id !== user.id)
          : [];
        const updatedList = [compactSelfMember, ...existingList].slice(0, 150);
        tx.update(roomDocRef, {
          joinedMembers: updatedList,
          updatedAt: serverTimestamp(),
        });
      }).catch(() => {});
    }
  };

  const unfollowRoom = (roomId: string) => {
    if (!roomId) return;
    setFollowedRoomIds((prev) => {
      const next = prev.filter((id) => id !== roomId);
      if (user?.id && !user.id.startsWith('u-')) {
        setUser((prevUser) => ({
          ...prevUser,
          followedRoomIds: next,
        }));
        updateUserProfileInFirestore(user.id, { followedRoomIds: next }).catch(() => {});
      }
      return next;
    });
    if (user && user.id && !user.id.startsWith('u-')) {
      setRoomFollowers((prev) => {
        const existing = prev[roomId] || [];
        return { ...prev, [roomId]: existing.filter((u) => u.id !== user.id) };
      });
      setActiveRoom((prev) => {
        if (!prev || prev.id !== roomId) return prev;
        const existingJoined = Array.isArray(prev.joinedMembers) ? prev.joinedMembers : [];
        return {
          ...prev,
          joinedMembers: existingJoined.filter((u) => u.id !== user.id),
        };
      });
      setRooms((prevRooms) =>
        prevRooms.map((r) => {
          if (r.id !== roomId) return r;
          const existingJoined = Array.isArray(r.joinedMembers) ? r.joinedMembers : [];
          return {
            ...r,
            joinedMembers: existingJoined.filter((u) => u.id !== user.id),
          };
        })
      );
      setRoomAdmins((prev) => {
        const existingAdmins = prev[roomId] || [];
        return { ...prev, [roomId]: existingAdmins.filter((id) => id !== user.id) };
      });

      const roomDocRef = doc(db, 'rooms', roomId);
      runTransaction(db, async (tx) => {
        const rSnap = await tx.get(roomDocRef);
        if (!rSnap.exists()) return;
        const rData = rSnap.data();
        const existingList = Array.isArray(rData?.joinedMembers)
          ? rData.joinedMembers.filter((m: any) => m && m.id && m.id !== user.id)
          : [];
        tx.update(roomDocRef, {
          joinedMembers: existingList,
          updatedAt: serverTimestamp(),
        });
      }).catch(() => {});
    }
  };

  const isRoomFollowed = (roomId: string) => followedRoomIds.includes(roomId);

  const assignRoomAdmin = (roomId: string, targetUserId: string) => {
    if (roomId === CHATZO_OFFICIAL_ROOM_ID && !isMainOfficialRoomAdmin(user)) {
      showToast('Sirf Main Admin (ID: 78350001) Chatzo Official Room me admin bana sakta hai!', 'error');
      return;
    }
    setRoomAdmins((prev) => {
      const existing = prev[roomId] || [];
      if (!existing.includes(targetUserId)) {
        return { ...prev, [roomId]: [...existing, targetUserId] };
      }
      return prev;
    });
  };

  const removeRoomAdmin = (roomId: string, targetUserId: string) => {
    if (roomId === CHATZO_OFFICIAL_ROOM_ID && !isMainOfficialRoomAdmin(user)) {
      showToast('Sirf Main Admin (ID: 78350001) Chatzo Official Room se admin hata sakta hai!', 'error');
      return;
    }
    setRoomAdmins((prev) => {
      const existing = prev[roomId] || [];
      return { ...prev, [roomId]: existing.filter((id) => id !== targetUserId) };
    });
  };

  const isUserRoomAdmin = (roomId: string, userId: string) => {
    const admins = roomAdmins[roomId] || [];
    return admins.includes(userId);
  };

  const takeFirstAvailableSeat = () => {
    if (!activeRoom) return;
    const seats = activeRoom.seats || [];
    const firstEmptyIndex = seats.findIndex((s) => !s.user && !s.isLocked);
    if (firstEmptyIndex !== -1) {
      switchSeat(firstEmptyIndex);
    } else {
      showToast('All available seats are occupied or locked!', 'info');
    }
  };
  // Strictly task-only room XP: direct non-task room XP injection is disabled.
  const addRoomExp = (_roomId: string, _expAmount: number) => {};
  const claimRoomTask = () => {};
  const updateRoomTaskProgress = () => {};

  const buildCompactPickMeUser = (u: Partial<User>, fallbackId: string, fallbackName: string, fallbackAvatar: string, fallbackGender?: 'male' | 'female' | 'other'): User => {
    const safeAvatar =
      typeof (u.avatar || fallbackAvatar) === 'string' && String(u.avatar || fallbackAvatar).length <= 2048
        ? String(u.avatar || fallbackAvatar)
        : '';
    return {
      id: String(u.id || fallbackId),
      uniqueId: String(u.uniqueId || u.id || fallbackId),
      name: String(u.name || fallbackName || 'Chatzo User').slice(0, 60),
      avatar: safeAvatar,
      gender: (u.gender || fallbackGender || 'other') as 'male' | 'female' | 'other',
      diamonds: 0,
      coins: 0,
      level: Number(u.level || u.chatzoLevel || 1),
      chatzoLevel: Number(u.chatzoLevel || u.level || 1),
      vipTier: u.vipTier || 'none',
      vipLevel: Number(u.vipLevel || 0),
      avatarFrame: u.avatarFrame || 'none',
      equippedBadge: u.equippedBadge || 'none',
    } as User;
  };

  const syncPickMeModeToFirestore = (nextMode: boolean, nextRound?: PickMeRound | null) => {
    setIsPickMeMode(nextMode);
    if (nextRound !== undefined) {
      setActivePickMeRound(nextRound);
    }
    const targetRoomId = activeRoomIdRef.current || activeRoom?.id;
    if (!targetRoomId) return;
    const nowMs = Date.now();
    const safeRoundPayload =
      nextRound === undefined
        ? undefined
        : nextRound
        ? sanitizeFirestoreObject(nextRound)
        : null;
    setActiveRoom((prev) =>
      prev && prev.id === targetRoomId
        ? {
            ...prev,
            isPickMeActive: nextMode,
            ...(nextRound !== undefined ? { activePickMeRound: nextRound } : {}),
            lastActivityAtMs: nowMs,
          }
        : prev
    );
    setRooms((prev) =>
      prev.map((r) =>
        r.id === targetRoomId
          ? {
              ...r,
              isPickMeActive: nextMode,
              ...(nextRound !== undefined ? { activePickMeRound: nextRound } : {}),
              lastActivityAtMs: nowMs,
            }
          : r
      )
    );
    const firestorePayload: Record<string, any> = {
      isPickMeActive: nextMode,
      lastActivityAtMs: nowMs,
      updatedAt: serverTimestamp(),
    };
    if (safeRoundPayload !== undefined) {
      firestorePayload.activePickMeRound = safeRoundPayload;
    }
    setDoc(doc(db, 'rooms', targetRoomId), firestorePayload, { merge: true }).catch(console.warn);
  };

  const startPickMeRound = () => {
    const targetRoomId = activeRoomIdRef.current || activeRoom?.id || 'room-default';
    const freshRound: PickMeRound = {
      id: `round-${Date.now()}`,
      roomId: targetRoomId,
      hostId: activeRoom?.host?.id || user.id,
      status: 'active',
      startTime: Date.now(),
      selections: {},
      matches: [],
      matchedUserIds: [],
      activeMatchAnnouncement: null,
    };
    lastShownPickMeMatchIdRef.current = null;
    setActiveMatchAnnouncement(null);
    syncPickMeModeToFirestore(true, freshRound);
    soundEngine.playSuccess();
    sendRoomMessage('💘 [PickMe] Couple PickMe round has started! Choose your opposite-gender partner now! ✨');
    showToast('💘 PickMe Round Started! Choose your opposite-gender partner.', 'success');
  };

  const togglePickMeMode = () => {
    if (!isPickMeMode) {
      startPickMeRound();
    } else {
      endPickMeRound();
    }
  };
  const setPickMeMode = (m: boolean) => {
    if (m) {
      if (activePickMeRound && activePickMeRound.status === 'active') {
        syncPickMeModeToFirestore(true, activePickMeRound);
      } else {
        startPickMeRound();
      }
    } else {
      syncPickMeModeToFirestore(false, null);
      setActiveMatchAnnouncement(null);
      lastShownPickMeMatchIdRef.current = null;
    }
  };
  const updatePickMeSettings = () => {};
  const acceptPickMe = () => {};
  const rejectPickMe = () => {};

  const sendPickMeSelection = (targetUser: User, note?: string) => {
    const targetRoomId = activeRoomIdRef.current || activeRoom?.id;
    const isRoundEnabled = Boolean(
      isPickMeMode ||
        activeRoom?.isPickMeActive ||
        activePickMeRound?.status === 'active' ||
        activeRoom?.activePickMeRound?.status === 'active'
    );
    if (!isRoundEnabled) {
      showToast('PickMe round is not currently active!', 'error');
      return;
    }
    const nowMs = Date.now();
    const safeUserAvatar =
      typeof user.avatar === 'string' && user.avatar.length <= 2048 ? user.avatar : '';
    const selectionObj: PickMeSelection = {
      userId: user.id,
      userName: (user.name || 'Chatzo User').slice(0, 60),
      userAvatar: safeUserAvatar,
      userGender: user.gender || 'other',
      targetUserId: targetUser.id,
      targetUserName: (targetUser.name || 'Chatzo User').slice(0, 60),
      ...(note ? { note: String(note).slice(0, 50) } : {}),
      timestamp: nowMs,
    };

    const baseRound: PickMeRound =
      activePickMeRound && activePickMeRound.status === 'active'
        ? activePickMeRound
        : {
            id: activeRoom?.activePickMeRound?.id || `round-${targetRoomId || nowMs}`,
            roomId: targetRoomId || 'room-default',
            hostId: activeRoom?.host?.id || user.id,
            status: 'active',
            startTime: activeRoom?.activePickMeRound?.startTime || nowMs,
            selections: activeRoom?.activePickMeRound?.selections || {},
            matches: activeRoom?.activePickMeRound?.matches || [],
            matchedUserIds: activeRoom?.activePickMeRound?.matchedUserIds || [],
            activeMatchAnnouncement: activeRoom?.activePickMeRound?.activeMatchAnnouncement || null,
          };

    const optimisticRound: PickMeRound = {
      ...baseRound,
      status: 'active',
      selections: {
        ...(baseRound.selections || {}),
        [user.id]: selectionObj,
      },
    };

    setIsPickMeMode(true);
    setActivePickMeRound(optimisticRound);
    soundEngine.playClick();
    showToast(`💘 Pick sent to ${targetUser.name}!`, 'success');

    if (targetRoomId) {
      const roomRef = doc(db, 'rooms', targetRoomId);
      runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        const data = snap.exists() ? (snap.data() as any) : {};
        if (data.isPickMeActive === false && data.activePickMeRound?.status !== 'active') {
          return;
        }
        const rawRound =
          data.activePickMeRound && typeof data.activePickMeRound === 'object'
            ? (data.activePickMeRound as PickMeRound)
            : null;
        const nextRound: PickMeRound = {
          id: rawRound?.id || baseRound.id,
          roomId: targetRoomId,
          hostId: rawRound?.hostId || data.host?.id || activeRoom?.host?.id || user.id,
          status: 'active',
          startTime: Number(rawRound?.startTime) || baseRound.startTime || nowMs,
          selections: {
            ...(rawRound?.selections && typeof rawRound.selections === 'object'
              ? rawRound.selections
              : {}),
            [user.id]: selectionObj,
          },
          matches: Array.isArray(rawRound?.matches) ? rawRound.matches : [],
          matchedUserIds: Array.isArray(rawRound?.matchedUserIds) ? rawRound.matchedUserIds : [],
          activeMatchAnnouncement: rawRound?.activeMatchAnnouncement || null,
        };
        tx.set(
          roomRef,
          {
            isPickMeActive: true,
            activePickMeRound: sanitizeFirestoreObject(nextRound),
            lastActivityAtMs: nowMs,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }).catch((err) => {
        console.warn('[PickMe] Failed to sync pick selection:', err);
      });
    }
  };

  const cancelPickMeSelection = (_targetUserId: string) => {
    const targetRoomId = activeRoomIdRef.current || activeRoom?.id;
    const isRoundEnabled = Boolean(
      isPickMeMode ||
        activeRoom?.isPickMeActive ||
        activePickMeRound?.status === 'active'
    );
    if (!isRoundEnabled) return;
    const currentUserId = user.id;
    const nextSelections = { ...(activePickMeRound?.selections || {}) };
    delete nextSelections[currentUserId];
    setActivePickMeRound((prev) => (prev ? { ...prev, selections: nextSelections } : null));
    soundEngine.playClick();
    showToast('Pick cancelled for this round.', 'info');

    if (targetRoomId) {
      const roomRef = doc(db, 'rooms', targetRoomId);
      runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const data = snap.data() as any;
        const rawRound =
          data.activePickMeRound && typeof data.activePickMeRound === 'object'
            ? (data.activePickMeRound as PickMeRound)
            : null;
        if (!rawRound) return;
        const updatedSelections = { ...(rawRound.selections || {}) };
        delete updatedSelections[currentUserId];
        tx.set(
          roomRef,
          {
            activePickMeRound: sanitizeFirestoreObject({
              ...rawRound,
              selections: updatedSelections,
            }),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }).catch((err) => {
        console.warn('[PickMe] Failed to cancel pick selection:', err);
      });
    }
  };

  const announcePickMe = (simulatedTier?: PickMeHeartTier) => {
    const targetRoomId = activeRoomIdRef.current || activeRoom?.id;
    const seated = (activeRoom?.seats || [])
      .map((s) => s.user)
      .filter((u): u is User => u !== null && u !== undefined);

    const selections =
      activePickMeRound?.selections || activeRoom?.activePickMeRound?.selections || {};
    const matchesList: PickMeMatch[] = [];
    const matchedIds: string[] = [];

    for (const [u1Id, sel1] of Object.entries(selections)) {
      const u2Id = sel1.targetUserId;
      const sel2 = selections[u2Id];
      if (sel2 && sel2.targetUserId === u1Id && !matchedIds.includes(u1Id) && !matchedIds.includes(u2Id)) {
        const found1 = seated.find((u) => u.id === u1Id) || {};
        const found2 = seated.find((u) => u.id === u2Id) || {};
        const u1 = buildCompactPickMeUser(found1, u1Id, sel1.userName, sel1.userAvatar, sel1.userGender);
        const u2 = buildCompactPickMeUser(found2, u2Id, sel2.userName, sel2.userAvatar, sel2.userGender);
        const giftVal = simulatedTier === 'luxury_pink' ? 35000 : simulatedTier === 'purple' ? 12000 : 3500;
        const tier: PickMeHeartTier =
          simulatedTier || (giftVal >= 25000 ? 'purple' : giftVal >= 5000 ? 'premium_blue' : 'blue');
        matchesList.push({
          id: `match-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          user1: u1,
          user2: u2,
          giftValue: giftVal,
          tier,
          timestamp: Date.now(),
        });
        matchedIds.push(u1.id, u2.id);
      }
    }

    const firstMatch = matchesList[0] || null;
    if (firstMatch) {
      lastShownPickMeMatchIdRef.current = firstMatch.id;
      setActiveMatchAnnouncement(firstMatch);
    }

    const updatedRound: PickMeRound = {
      id: activePickMeRound?.id || `round-${targetRoomId || Date.now()}`,
      roomId: targetRoomId || 'room-default',
      hostId: activePickMeRound?.hostId || activeRoom?.host?.id || user.id,
      status: 'announcing',
      startTime: activePickMeRound?.startTime || Date.now(),
      selections,
      matches: matchesList,
      matchedUserIds: matchedIds,
      activeMatchAnnouncement: firstMatch,
    };

    syncPickMeModeToFirestore(true, updatedRound);

    soundEngine.playGiftFanfare();
    if (firstMatch) {
      sendRoomMessage(`🎉💘 [PickMe Announcement] Mutual Match! ${firstMatch.user1.name} & ${firstMatch.user2.name} matched with ${firstMatch.giftValue.toLocaleString()} diamond energy! 💖✨`);
      showToast('💘 PickMe Mutual Matches Announced!', 'success');
    } else {
      showToast('No mutual matches found yet — wait for users to pick each other!', 'info');
    }
  };

  const endPickMeRound = () => {
    lastShownPickMeMatchIdRef.current = null;
    setActiveMatchAnnouncement(null);
    syncPickMeModeToFirestore(false, null);
    soundEngine.playClick();
    showToast('PickMe round ended and closed.', 'info');
  };

  const newPickMeRound = () => {
    startPickMeRound();
  };
  const dismissPendingPickReceived = () => setPendingPickReceived(null);
  const dismissMatchAnnouncement = () => setActiveMatchAnnouncement(null);

  const spendCoins = (amount: number, reason: string = 'Diamond Spend') => {
    const cleanAmount = Math.max(0, Math.floor(Number(amount) || 0));
    if (cleanAmount <= 0) return true;

    const actionKey = `spend:${reason}:${cleanAmount}`;
    const result = applyAtomicDiamondAction({
      actionKey,
      delta: -cleanAmount,
      reason,
      cooldownMs: 110,
      getCurrentBalance: () => Math.max(0, Number(userRef.current.diamonds) || 0),
      applyLocalBalance: (nextDiamondsVal) => {
        const curr = userRef.current;
        const nextSpent = (curr.totalCoinsSpent || 0) + cleanAmount;

        // Diamond spending NEVER increases user VIP level (VIP increases only from real-money recharge).
        userRef.current = {
          ...curr,
          diamonds: nextDiamondsVal,
          totalCoinsSpent: nextSpent,
        };

        setUser((prev) => {
          const pDiamonds = Math.max(0, Number(prev.diamonds) || 0);
          const nextUser = {
            ...prev,
            diamonds: Math.max(0, pDiamonds - cleanAmount),
            totalCoinsSpent: (prev.totalCoinsSpent || 0) + cleanAmount,
          };
          try {
            localStorage.setItem('chatzo_current_user', JSON.stringify(nextUser));
          } catch {}
          return nextUser;
        });
      },
      rollbackLocalBalance: (_prevBal, appliedDelta) => {
        const curr = userRef.current;
        userRef.current = {
          ...curr,
          diamonds: Math.max(0, (Number(curr.diamonds) || 0) - appliedDelta),
          totalCoinsSpent: Math.max(0, (curr.totalCoinsSpent || 0) - cleanAmount),
        };
        setUser((prev) => {
          const nextUser = {
            ...prev,
            diamonds: Math.max(0, (Number(prev.diamonds) || 0) - appliedDelta),
            totalCoinsSpent: Math.max(0, (prev.totalCoinsSpent || 0) - cleanAmount),
          };
          try {
            localStorage.setItem('chatzo_current_user', JSON.stringify(nextUser));
          } catch {}
          return nextUser;
        });
      },
      onRemoteFailure: () => {
        showToast('Wallet sync failed — diamonds restored cleanly.', 'error');
      },
      persistRemote: () =>
        recordVipSpendInFirestore(
          cleanAmount,
          { diamondDelta: -cleanAmount },
          true
        ),
    });

    return result.ok;
  };
  const awardGameWin = (amount: number, sourceTitle: string = 'Mini-Game Win') => {
    const cleanWin = Math.max(0, Math.floor(Number(amount) || 0));
    if (cleanWin <= 0) return;

    const curr = userRef.current;
    const targetUid = auth.currentUser?.uid || curr.id;

    const atomicWin = applyAtomicDiamondAction({
      actionKey: `win:${sourceTitle}:${Date.now()}:${Math.random().toString(36).slice(2, 5)}`,
      delta: cleanWin,
      reason: sourceTitle,
      cooldownMs: 0,
      getCurrentBalance: () => Math.max(0, Number(userRef.current.diamonds) || 0),
      applyLocalBalance: (nextRefDiamonds) => {
        const latest = userRef.current;
        userRef.current = {
          ...latest,
          diamonds: nextRefDiamonds,
        };
        setUser((prev) => {
          const nextDiamonds = Math.max(0, Number(prev.diamonds) || 0) + cleanWin;
          const nextUser = { ...prev, diamonds: nextDiamonds };
          try {
            localStorage.setItem('chatzo_current_user', JSON.stringify(nextUser));
          } catch {}
          return nextUser;
        });
      },
      rollbackLocalBalance: (_prevBal, appliedDelta) => {
        const latest = userRef.current;
        userRef.current = {
          ...latest,
          diamonds: Math.max(0, (Number(latest.diamonds) || 0) - appliedDelta),
        };
        setUser((prev) => {
          const nextUser = {
            ...prev,
            diamonds: Math.max(0, (Number(prev.diamonds) || 0) - appliedDelta),
          };
          try {
            localStorage.setItem('chatzo_current_user', JSON.stringify(nextUser));
          } catch {}
          return nextUser;
        });
      },
      persistRemote: async () => {
        if (targetUid && !targetUid.startsWith('u-')) {
          await setDoc(
            doc(db, 'users', targetUid),
            {
              diamonds: increment(cleanWin),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
      },
    });

    if (!atomicWin.ok) return;

    const txRecord: WalletTransaction = {
      id: `tx-win-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      amount: cleanWin,
      currency: 'diamonds',
      type: 'tournament_reward',
      date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
      title: sourceTitle,
      status: 'completed',
    };

    setWalletTransactions((prev) => [txRecord, ...prev.slice(0, 49)]);

    if (targetUid && !targetUid.startsWith('u-')) {
      addDoc(
        collection(db, 'users', targetUid, 'transactions'),
        sanitizeFirestoreObject({
          ...txRecord,
          createdAt: serverTimestamp(),
        })
      ).catch(() => {});
    }
  };

  // ============================================================================
  // REAL HTML5 ROOM MUSIC PLAYER ENGINE (PLAY, ADD, ADD ALL, REMOVE, CLICK-SEEK)
  // ============================================================================
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const tracksRef = useRef<SongTrack[]>(tracks);
  const currentTrackIndexRef = useRef<number>(currentTrackIndex);
  const isMusicPlayingRef = useRef<boolean>(isMusicPlaying);
  const musicVolumeRef = useRef<number>(musicVolume);
  const lastSeekTimestampRef = useRef<number>(0);
  const pendingSeekSecondsRef = useRef<number | null>(null);

  useEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);

  useEffect(() => {
    currentTrackIndexRef.current = currentTrackIndex;
  }, [currentTrackIndex]);

  useEffect(() => {
    isMusicPlayingRef.current = isMusicPlaying;
  }, [isMusicPlaying]);

  useEffect(() => {
    musicVolumeRef.current = musicVolume;
  }, [musicVolume]);

  // Initialize persistent HTMLAudioElement for room music playback
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const audio = new Audio();
    audio.preload = 'auto';
    audio.muted = false;
    audio.volume = musicVolumeRef.current > 0 ? musicVolumeRef.current : 0.8;
    musicAudioRef.current = audio;

    const applyPendingSeekAndResume = () => {
      if (pendingSeekSecondsRef.current !== null && audio.readyState >= 1) {
        const dur =
          audio.duration && !isNaN(audio.duration) && isFinite(audio.duration)
            ? audio.duration
            : tracksRef.current[currentTrackIndexRef.current]?.duration || 180;
        const clampedTarget = Math.max(0, Math.min(Math.max(0, dur - 0.25), pendingSeekSecondsRef.current));
        pendingSeekSecondsRef.current = null;
        try {
          audio.currentTime = clampedTarget;
        } catch {}
      }
      if (isMusicPlayingRef.current) {
        audio.muted = false;
        audio.volume = musicVolumeRef.current > 0 ? musicVolumeRef.current : 0.8;
        if (audio.paused) {
          audio.play().catch(() => {});
        }
      }
    };

    const handleLoadedMetadata = () => {
      if (audio.duration && !isNaN(audio.duration) && isFinite(audio.duration) && audio.duration > 0) {
        setMusicDuration(Math.round(audio.duration));
      } else if (audio.seekable && audio.seekable.length > 0) {
        const seekEnd = audio.seekable.end(audio.seekable.length - 1);
        if (seekEnd && !isNaN(seekEnd) && isFinite(seekEnd) && seekEnd > 0) {
          setMusicDuration(Math.round(seekEnd));
        }
      }
      applyPendingSeekAndResume();
    };

    const handleCanPlay = () => {
      applyPendingSeekAndResume();
    };

    const handleSeeked = () => {
      if (isMusicPlayingRef.current) {
        audio.muted = false;
        audio.volume = musicVolumeRef.current > 0 ? musicVolumeRef.current : 0.8;
        if (audio.paused) {
          audio.play().catch(() => {});
        }
      }
    };

    const handleTimeUpdate = () => {
      // Do not overwrite seek position while browser is completing a seek
      if (audio.seeking || Date.now() - lastSeekTimestampRef.current < 400) {
        return;
      }
      const cur = audio.currentTime || 0;
      const activeTrack = tracksRef.current[currentTrackIndexRef.current];
      const dur =
        audio.duration && !isNaN(audio.duration) && isFinite(audio.duration)
          ? audio.duration
          : activeTrack?.duration || 180;
      setMusicCurrentTime(cur);
      setMusicDuration(dur);
      setMusicProgress(dur > 0 ? Math.min(100, (cur / dur) * 100) : 0);
    };

    const handleEnded = () => {
      const list = tracksRef.current;
      if (list.length > 0) {
        const nextIdx = (currentTrackIndexRef.current + 1) % list.length;
        const nextSong = list[nextIdx];
        setCurrentTrackIndex(nextIdx);
        currentTrackIndexRef.current = nextIdx;
        setMusicCurrentTime(0);
        setMusicProgress(0);
        setMusicDuration(nextSong.duration || 180);
        if (nextSong.audioUrl) {
          audio.src = nextSong.audioUrl;
          audio.currentTime = 0;
          audio.muted = false;
          audio.volume = musicVolumeRef.current > 0 ? musicVolumeRef.current : 0.8;
          audio.play().catch(() => {});
        }
      } else {
        setIsMusicPlaying(false);
        isMusicPlayingRef.current = false;
        setMusicCurrentTime(0);
        setMusicProgress(0);
      }
    };

    const handleError = () => {
      setMusicError(null);
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('durationchange', handleLoadedMetadata);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('seeked', handleSeeked);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    // Load initial track URL if available
    const initialSong = tracksRef.current[0];
    if (initialSong?.audioUrl) {
      audio.src = initialSong.audioUrl;
      setMusicDuration(initialSong.duration || 180);
    }

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('durationchange', handleLoadedMetadata);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('seeked', handleSeeked);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.pause();
      audio.src = '';
    };
  }, []);

  // Fallback timer progression when playing so seek & progress bar work smoothly even while stream buffers
  useEffect(() => {
    if (!isMusicPlaying || tracks.length === 0) return;

    const timer = window.setInterval(() => {
      const audio = musicAudioRef.current;
      const activeTrack = tracksRef.current[currentTrackIndexRef.current];
      if (!activeTrack) return;

      // Keep audio unmuted and playing if user has music playing enabled
      if (audio) {
        audio.muted = false;
        if (musicVolumeRef.current > 0) {
          audio.volume = musicVolumeRef.current;
        }
        if (audio.paused && !audio.seeking && audio.readyState >= 2) {
          audio.play().catch(() => {});
        }
      }

      // If real HTMLAudioElement is actively advancing timeupdate, let it drive; otherwise advance fallback clock
      if (audio && !audio.paused && !audio.seeking && audio.readyState >= 2 && audio.currentTime > 0) {
        return;
      }

      setMusicCurrentTime((prevTime) => {
        const dur = musicDuration || activeTrack.duration || 180;
        const nextTime = prevTime + 0.5;
        if (nextTime >= dur) {
          const list = tracksRef.current;
          if (list.length > 0) {
            const nextIdx = (currentTrackIndexRef.current + 1) % list.length;
            setCurrentTrackIndex(nextIdx);
            currentTrackIndexRef.current = nextIdx;
          }
          setMusicProgress(0);
          return 0;
        }
        setMusicProgress(dur > 0 ? Math.min(100, (nextTime / dur) * 100) : 0);
        return nextTime;
      });
    }, 500);

    return () => clearInterval(timer);
  }, [isMusicPlaying, tracks.length, musicDuration]);

  const playTrack = (track?: SongTrack) => {
    setMusicError(null);
    setIsMusicMinimized(true);
    const list = tracksRef.current;
    if (list.length === 0 && !track) {
      showToast('🎵 Playlist is empty! Please add music first.', 'info');
      return;
    }

    let targetTrack = track;
    let targetIndex = currentTrackIndexRef.current;

    if (targetTrack) {
      const foundIdx = list.findIndex((t) => t.id === targetTrack!.id);
      if (foundIdx !== -1) {
        targetIndex = foundIdx;
      } else {
        targetIndex = 0;
      }
    } else {
      targetIndex = Math.min(Math.max(0, targetIndex), list.length - 1);
      targetTrack = list[targetIndex];
    }

    if (!targetTrack) return;

    const isSwitchingTrack =
      targetIndex !== currentTrackIndexRef.current ||
      (musicAudioRef.current &&
        targetTrack.audioUrl &&
        musicAudioRef.current.src !== targetTrack.audioUrl);

    setCurrentTrackIndex(targetIndex);
    currentTrackIndexRef.current = targetIndex;
    setMusicDuration(targetTrack.duration || 180);

    const activeVol = musicVolumeRef.current > 0 ? musicVolumeRef.current : 0.8;
    if (musicVolumeRef.current === 0) {
      musicVolumeRef.current = 0.8;
      setMusicVolumeState(0.8);
    }

    const audio = musicAudioRef.current;
    if (audio && targetTrack.audioUrl) {
      if (isSwitchingTrack) {
        pendingSeekSecondsRef.current = null;
        audio.src = targetTrack.audioUrl;
        audio.currentTime = 0;
        setMusicCurrentTime(0);
        setMusicProgress(0);
      }
      audio.muted = false;
      audio.volume = activeVol;
      audio.play().catch(() => {});
    } else if (isSwitchingTrack) {
      setMusicCurrentTime(0);
      setMusicProgress(0);
    }

    setIsMusicPlaying(true);
    isMusicPlayingRef.current = true;
  };

  const pauseTrack = () => {
    if (musicAudioRef.current) {
      musicAudioRef.current.pause();
    }
    setIsMusicPlaying(false);
    isMusicPlayingRef.current = false;
  };

  const toggleMusic = () => {
    if (tracksRef.current.length === 0) {
      showToast('🎵 No songs in playlist! Add music to play.', 'info');
      return;
    }
    setIsMusicMinimized(true);
    if (isMusicPlayingRef.current) {
      pauseTrack();
      showToast('🔇 Music Paused (Off)', 'info');
    } else {
      playTrack(tracksRef.current[currentTrackIndexRef.current] || tracksRef.current[0]);
      showToast('🎵 Music Playing (On)', 'success');
    }
  };

  const nextTrack = () => {
    const list = tracksRef.current;
    if (list.length === 0) return;
    const nextIdx = (currentTrackIndexRef.current + 1) % list.length;
    playTrack(list[nextIdx]);
  };

  const prevTrack = () => {
    const list = tracksRef.current;
    if (list.length === 0) return;
    const prevIdx = (currentTrackIndexRef.current - 1 + list.length) % list.length;
    playTrack(list[prevIdx]);
  };

  /**
   * Seeks directly to the clicked/dragged position and immediately plays from there without losing audio.
   */
  const seekMusic = (percentageOrSeconds: number, isSeconds: boolean = false) => {
    const list = tracksRef.current;
    const activeTrack = list[currentTrackIndexRef.current];
    if (!activeTrack) return;

    lastSeekTimestampRef.current = Date.now();
    setIsMusicMinimized(true);

    const audio = musicAudioRef.current;
    const hasValidAudioDur =
      Boolean(audio && audio.duration && !isNaN(audio.duration) && isFinite(audio.duration) && audio.duration > 0);
    const activeDur = hasValidAudioDur
      ? audio!.duration
      : musicDuration || activeTrack.duration || 180;

    const rawSeconds = isSeconds
      ? percentageOrSeconds
      : (percentageOrSeconds / 100) * activeDur;

    // Clamp slightly below full duration so seeking near the end doesn't immediately trigger 'ended' silence
    const maxSafeSec = Math.max(0, activeDur - 0.5);
    const targetSeconds = Math.max(0, Math.min(maxSafeSec, rawSeconds));
    const targetPercent = activeDur > 0 ? Math.min(100, Math.max(0, (targetSeconds / activeDur) * 100)) : 0;

    setMusicCurrentTime(targetSeconds);
    setMusicProgress(targetPercent);

    // Ensure volume is audible when user seeks
    const activeVol = musicVolumeRef.current > 0 ? musicVolumeRef.current : 0.8;
    if (musicVolumeRef.current === 0) {
      musicVolumeRef.current = 0.8;
      setMusicVolumeState(0.8);
    }

    setIsMusicPlaying(true);
    isMusicPlayingRef.current = true;

    if (audio) {
      audio.muted = false;
      audio.volume = activeVol;

      if (!audio.src && activeTrack.audioUrl) {
        audio.src = activeTrack.audioUrl;
      }

      if (audio.readyState >= 1) {
        pendingSeekSecondsRef.current = null;
        try {
          audio.currentTime = targetSeconds;
        } catch {}
        audio.play().catch(() => {});
      } else {
        // Metadata not loaded yet: store target and play so handleLoadedMetadata / handleCanPlay applies it
        pendingSeekSecondsRef.current = targetSeconds;
        audio.play().catch(() => {});
      }
    }
  };

  const seekDelta = (deltaSeconds: number) => {
    const list = tracksRef.current;
    const activeTrack = list[currentTrackIndexRef.current];
    if (!activeTrack) return;
    const audio = musicAudioRef.current;
    const activeDur =
      audio && audio.duration && !isNaN(audio.duration) && isFinite(audio.duration)
        ? audio.duration
        : musicDuration || activeTrack.duration || 180;
    const currentSec =
      audio && !isNaN(audio.currentTime) && audio.currentTime > 0
        ? audio.currentTime
        : musicCurrentTime;
    const nextSec = Math.max(0, Math.min(activeDur - 0.5, currentSec + deltaSeconds));
    seekMusic(nextSec, true);
  };

  const setMusicVolume = (vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    musicVolumeRef.current = clamped;
    setMusicVolumeState(clamped);
    if (musicAudioRef.current) {
      musicAudioRef.current.muted = clamped === 0;
      musicAudioRef.current.volume = clamped;
    }
  };

  const addTrack = (trackData: any, autoPlay: boolean = true) => {
    setIsMusicMinimized(true);
    const newTrack: SongTrack = {
      id: trackData.id || `track-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: trackData.title || 'Untitled Song',
      artist: trackData.artist || 'Chatzo Artist',
      duration: Number(trackData.duration) || 180,
      cover:
        trackData.cover ||
        makePosterSvgDataUri(trackData.title || 'Party Track', '#6366F1', '#EC4899', '#06B6D4'),
      category: trackData.category || 'Party Music',
      audioUrl:
        trackData.audioUrl || 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    };

    const nextTracks = [...tracksRef.current, newTrack];
    tracksRef.current = nextTracks;
    setTracks(nextTracks);

    if (autoPlay) {
      const newIdx = nextTracks.length - 1;
      setCurrentTrackIndex(newIdx);
      currentTrackIndexRef.current = newIdx;
      setMusicDuration(newTrack.duration);
      setMusicCurrentTime(0);
      setMusicProgress(0);

      const activeVol = musicVolumeRef.current > 0 ? musicVolumeRef.current : 0.8;
      if (musicAudioRef.current && newTrack.audioUrl) {
        pendingSeekSecondsRef.current = null;
        musicAudioRef.current.src = newTrack.audioUrl;
        musicAudioRef.current.currentTime = 0;
        musicAudioRef.current.muted = false;
        musicAudioRef.current.volume = activeVol;
        musicAudioRef.current.play().catch(() => {});
      }
      setIsMusicPlaying(true);
      isMusicPlayingRef.current = true;
      showToast(
        `🎵 "${newTrack.title}" added & playing! Total songs: ${nextTracks.length}`,
        'success'
      );
    } else {
      showToast(
        `🎵 "${newTrack.title}" added! Total songs: ${nextTracks.length}`,
        'success'
      );
    }
  };

  const addAllTracks = (tracksToAdd: any[], autoPlay: boolean = true) => {
    if (!Array.isArray(tracksToAdd) || tracksToAdd.length === 0) return;
    setIsMusicMinimized(true);

    const createdTracks: SongTrack[] = tracksToAdd.map((trackData, idx) => ({
      id: trackData.id || `track-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      title: trackData.title || `Party Song #${idx + 1}`,
      artist: trackData.artist || 'Chatzo DJ',
      duration: Number(trackData.duration) || 210,
      cover:
        trackData.cover ||
        makePosterSvgDataUri(trackData.title || 'Party Mix', '#8B5CF6', '#06B6D4', '#EC4899'),
      category: trackData.category || 'Party Mix',
      audioUrl:
        trackData.audioUrl || 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    }));

    const startIdx = tracksRef.current.length;
    const nextTracks = [...tracksRef.current, ...createdTracks];
    tracksRef.current = nextTracks;
    setTracks(nextTracks);

    if (autoPlay && createdTracks.length > 0) {
      const firstAdded = createdTracks[0];
      setCurrentTrackIndex(startIdx);
      currentTrackIndexRef.current = startIdx;
      setMusicDuration(firstAdded.duration);
      setMusicCurrentTime(0);
      setMusicProgress(0);

      const activeVol = musicVolumeRef.current > 0 ? musicVolumeRef.current : 0.8;
      if (musicAudioRef.current && firstAdded.audioUrl) {
        pendingSeekSecondsRef.current = null;
        musicAudioRef.current.src = firstAdded.audioUrl;
        musicAudioRef.current.currentTime = 0;
        musicAudioRef.current.muted = false;
        musicAudioRef.current.volume = activeVol;
        musicAudioRef.current.play().catch(() => {});
      }
      setIsMusicPlaying(true);
      isMusicPlayingRef.current = true;
    }

    showToast(
      `🎵 Added ${createdTracks.length} songs! Playing now (Total: ${nextTracks.length} songs)`,
      'success'
    );
  };

  const removeTrack = (trackId: string) => {
    const prevList = tracksRef.current;
    const removedIdx = prevList.findIndex((t) => t.id === trackId);
    if (removedIdx === -1) return;

    const removedSong = prevList[removedIdx];
    const nextList = prevList.filter((t) => t.id !== trackId);
    tracksRef.current = nextList;
    setTracks(nextList);

    if (nextList.length === 0) {
      if (musicAudioRef.current) {
        musicAudioRef.current.pause();
        musicAudioRef.current.src = '';
      }
      setIsMusicPlaying(false);
      isMusicPlayingRef.current = false;
      setCurrentTrackIndex(0);
      currentTrackIndexRef.current = 0;
      setMusicCurrentTime(0);
      setMusicProgress(0);
      showToast(`🗑️ Removed "${removedSong.title}" (0 songs left)`, 'info');
      return;
    }

    if (removedIdx === currentTrackIndexRef.current) {
      const nextIdx = removedIdx % nextList.length;
      const nextSong = nextList[nextIdx];
      setCurrentTrackIndex(nextIdx);
      currentTrackIndexRef.current = nextIdx;
      setMusicDuration(nextSong.duration || 180);
      setMusicCurrentTime(0);
      setMusicProgress(0);

      if (isMusicPlayingRef.current && musicAudioRef.current && nextSong.audioUrl) {
        musicAudioRef.current.src = nextSong.audioUrl;
        musicAudioRef.current.currentTime = 0;
        musicAudioRef.current.play().catch(() => {});
      }
    } else if (removedIdx < currentTrackIndexRef.current) {
      const adjustedIdx = Math.max(0, currentTrackIndexRef.current - 1);
      setCurrentTrackIndex(adjustedIdx);
      currentTrackIndexRef.current = adjustedIdx;
    }

    showToast(
      `🗑️ Removed "${removedSong.title}" (${nextList.length} songs in playlist)`,
      'info'
    );
  };

  const clearAllTracks = () => {
    tracksRef.current = [];
    setTracks([]);
    if (musicAudioRef.current) {
      musicAudioRef.current.pause();
      musicAudioRef.current.src = '';
    }
    setIsMusicPlaying(false);
    isMusicPlayingRef.current = false;
    setCurrentTrackIndex(0);
    currentTrackIndexRef.current = 0;
    setMusicCurrentTime(0);
    setMusicProgress(0);
    showToast('🗑️ All music removed from playlist (0 songs)', 'info');
  };

  const openUserProfile = (targetUser: User) => {
    setViewingUser(targetUser);
    setCurrentScreen('profile');
  };

  const isFollowerNotif = (n: AppNotification) =>
    n.type === 'follow' || (n.type as string) === 'social';

  const unseenFollowerIds = useMemo(() => {
    const idSet = new Set<string>(unseenFollowerDocIds);
    notifications.forEach((n) => {
      if (
        !n.isRead &&
        isFollowerNotif(n) &&
        n.senderId &&
        followersOfUserIds.includes(n.senderId) &&
        !locallySeenFollowerTimestampsRef.current.has(n.senderId)
      ) {
        idSet.add(n.senderId);
      }
    });
    return Array.from(idSet);
  }, [unseenFollowerDocIds, notifications, followersOfUserIds]);

  const unseenFollowersCount = unseenFollowerIds.length;

  const markFollowersAsSeen = async (): Promise<void> => {
    if (!user?.id) return;
    const nowMs = Date.now();
    const toMark = Array.from(new Set(unseenFollowerIds));

    toMark.forEach((fid) => {
      locallySeenFollowerTimestampsRef.current.set(fid, nowMs);
    });
    setUnseenFollowerDocIds([]);

    const unreadFollowerNotifs = notifications.filter(
      (n) => !n.isRead && isFollowerNotif(n)
    );
    if (unreadFollowerNotifs.length > 0) {
      unreadFollowerNotifs.forEach((n) => locallyReadNotifIdsRef.current.add(n.id));
      setNotifications((prev) =>
        prev.map((n) => (isFollowerNotif(n) ? { ...n, isRead: true } : n))
      );
      unreadFollowerNotifs.forEach((n) => {
        setDoc(
          doc(db, 'users', user.id, 'notifications', n.id),
          { isRead: true, read: true },
          { merge: true }
        ).catch(() => {});
      });
    }

    toMark.forEach((fid) => {
      setDoc(
        doc(db, 'users', user.id, 'followers', fid),
        { isSeen: true, seenAt: serverTimestamp(), seenAtMs: nowMs },
        { merge: true }
      ).catch(() => {});
    });
  };

  const isFollowingUser = (targetUserId: string) => followingIds.includes(targetUserId);
  const isUserFollowingMe = (targetUserId: string) => followersOfUserIds.includes(targetUserId);
  const isMutualFollow = (targetUserId: string) => isFollowingUser(targetUserId) && isUserFollowingMe(targetUserId);
  const toggleFollowBack = (targetUserId: string) => {
    if (!targetUserId) return;
    if (followingIds.includes(targetUserId)) {
      unfollowUser(targetUserId);
    } else {
      followUser(targetUserId);
    }
  };

  const followUser = async (targetUserId: string, targetUserObj?: Partial<User>): Promise<void> => {
    if (!user.id || !targetUserId || user.id === targetUserId) return;
    if (followingIds.includes(targetUserId)) return;

    // Resolve known profile info for targetUserId so Following & Friends subcollections have rich metadata
    const findKnownUser = (): Partial<User> => {
      if (targetUserObj && targetUserObj.name) return targetUserObj;
      if (viewingUser && viewingUser.id === targetUserId) return viewingUser;
      if (activeRoom?.host?.id === targetUserId) return activeRoom.host;
      const seatedMatch = activeRoom?.seats?.find((s) => s.user?.id === targetUserId)?.user;
      if (seatedMatch) return seatedMatch;
      for (const r of rooms) {
        if (r.host?.id === targetUserId) return r.host;
        const sm = r.seats?.find((s) => s.user?.id === targetUserId)?.user;
        if (sm) return sm;
      }
      return {};
    };

    const resolvedTarget = findKnownUser();
    const targetName = resolvedTarget.name || 'Chatzo User';
    const targetUsername = resolvedTarget.username || `user_${targetUserId.slice(0, 6)}`;
    const targetAvatar =
      resolvedTarget.avatar ||
      DEFAULT_AVATAR_DATA_URI;
    const targetUniqueId = resolvedTarget.uniqueId || targetUserId.replace(/\D/g, '').slice(0, 8) || '78350100';
    const targetLevel = resolvedTarget.level || 1;
    const targetVipTier = resolvedTarget.vipTier || 'none';

    const isTargetAlreadyFollowingMe = followersOfUserIds.includes(targetUserId);

    setFollowingIds((prev) => (prev.includes(targetUserId) ? prev : [...prev, targetUserId]));
    setUser((prev) => ({
      ...prev,
      followingCount: (prev.followingCount || 0) + 1,
      friendsCount: isTargetAlreadyFollowingMe ? (prev.friendsCount || 0) + 1 : prev.friendsCount,
    }));

    if (viewingUser && viewingUser.id === targetUserId) {
      setViewingUser((prev) =>
        prev
          ? {
              ...prev,
              followersCount: (prev.followersCount || 0) + 1,
              friendsCount: isTargetAlreadyFollowingMe ? (prev.friendsCount || 0) + 1 : prev.friendsCount,
            }
          : prev
      );
    }

    try {
      await setDoc(doc(db, 'users', user.id, 'following', targetUserId), {
        userId: targetUserId,
        name: targetName,
        username: targetUsername,
        avatar: targetAvatar,
        uniqueId: targetUniqueId,
        level: targetLevel,
        vipTier: targetVipTier,
        followedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'users', targetUserId, 'followers', user.id), {
        userId: user.id,
        name: user.name,
        username: user.username,
        avatar: user.avatar,
        uniqueId: user.uniqueId || '78350001',
        level: user.level || 1,
        vipTier: user.vipTier || 'none',
        followedAt: serverTimestamp(),
        followedAtMs: Date.now(),
        isSeen: false,
      });

      await updateDoc(doc(db, 'users', user.id), {
        followingCount: increment(1),
      }).catch(() => {});

      await updateDoc(doc(db, 'users', targetUserId), {
        followersCount: increment(1),
      }).catch(async () => {
        // If targetUser doc doesn't exist in Firestore yet (e.g. room/sample user), seed basic public fields
        await setDoc(
          doc(db, 'users', targetUserId),
          {
            id: targetUserId,
            name: targetName,
            username: targetUsername,
            avatar: targetAvatar,
            uniqueId: targetUniqueId,
            level: targetLevel,
            vipTier: targetVipTier,
            followersCount: 1,
            followingCount: resolvedTarget.followingCount || 0,
            friendsCount: isTargetAlreadyFollowingMe ? 1 : 0,
          },
          { merge: true }
        ).catch(() => {});
      });

      // Check if target is already following current user in Firestore or local state -> Mutual Friends!
      let mutual = isTargetAlreadyFollowingMe;
      if (!mutual) {
        const followerDoc = await getDoc(doc(db, 'users', user.id, 'followers', targetUserId)).catch(() => null);
        if (followerDoc && followerDoc.exists()) {
          mutual = true;
        }
      }

      if (mutual) {
        setFriendIds((prev) => (prev.includes(targetUserId) ? prev : [...prev, targetUserId]));
        await setDoc(doc(db, 'users', user.id, 'friends', targetUserId), {
          userId: targetUserId,
          name: targetName,
          username: targetUsername,
          avatar: targetAvatar,
          uniqueId: targetUniqueId,
          level: targetLevel,
          vipTier: targetVipTier,
          addedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'users', targetUserId, 'friends', user.id), {
          userId: user.id,
          name: user.name,
          username: user.username,
          avatar: user.avatar,
          uniqueId: user.uniqueId || '78350001',
          level: user.level || 1,
          vipTier: user.vipTier || 'none',
          addedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', user.id), { friendsCount: increment(1) }).catch(() => {});
        await updateDoc(doc(db, 'users', targetUserId), { friendsCount: increment(1) }).catch(() => {});
      }

      await addDoc(collection(db, 'users', targetUserId, 'notifications'), {
        title: mutual ? 'New Mutual Friend! 🤝' : 'New Follower! 🌟',
        message: mutual
          ? `You and ${user.name} (@${user.username}) are now Friends!`
          : `${user.name} (@${user.username}) started following you!`,
        senderId: user.id,
        senderName: user.name,
        senderAvatar: user.avatar,
        type: 'social',
        isRead: false,
        createdAt: serverTimestamp(),
        timestamp: 'Just now',
      });

      soundEngine.playSuccess();
      showToast(
        mutual ? `You and ${targetName} are now Friends! 🤝` : `Following ${targetName}!`,
        'success'
      );
    } catch (err) {
      console.error('Firestore Follow Error:', err);
    }
  };

  const unfollowUser = async (targetUserId: string): Promise<void> => {
    if (!user.id || !targetUserId) return;
    const wasFriend = friendIds.includes(targetUserId);

    setFollowingIds((prev) => prev.filter((id) => id !== targetUserId));
    setFriendIds((prev) => prev.filter((id) => id !== targetUserId));
    setUser((prev) => ({
      ...prev,
      followingCount: Math.max(0, (prev.followingCount || 1) - 1),
      friendsCount: wasFriend ? Math.max(0, (prev.friendsCount || 1) - 1) : prev.friendsCount,
    }));

    if (viewingUser && viewingUser.id === targetUserId) {
      setViewingUser((prev) =>
        prev
          ? {
              ...prev,
              followersCount: Math.max(0, (prev.followersCount || 1) - 1),
              friendsCount: wasFriend ? Math.max(0, (prev.friendsCount || 1) - 1) : prev.friendsCount,
            }
          : prev
      );
    }

    try {
      await deleteDoc(doc(db, 'users', user.id, 'following', targetUserId));
      await deleteDoc(doc(db, 'users', targetUserId, 'followers', user.id));
      await deleteDoc(doc(db, 'users', user.id, 'friends', targetUserId)).catch(() => {});
      await deleteDoc(doc(db, 'users', targetUserId, 'friends', user.id)).catch(() => {});

      await updateDoc(doc(db, 'users', user.id), {
        followingCount: increment(-1),
        ...(wasFriend ? { friendsCount: increment(-1) } : {}),
      }).catch(() => {});
      await updateDoc(doc(db, 'users', targetUserId), {
        followersCount: increment(-1),
        ...(wasFriend ? { friendsCount: increment(-1) } : {}),
      }).catch(() => {});

      showToast('Unfollowed user', 'info');
    } catch (err) {
      console.error('Firestore Unfollow Error:', err);
    }
  };

  const addFriend = (userId: string) => {
    if (!userId) return;
    setFriendIds((prev) => (prev.includes(userId) ? prev : [...prev, userId]));
    if (user?.id && !user.id.startsWith('u-')) {
      setDoc(
        doc(db, 'users', user.id, 'friends', userId),
        { id: userId, createdAt: serverTimestamp() },
        { merge: true }
      ).catch(() => {});
    }
  };
  const blockUser = (userId: string) => {
    if (!userId) return;
    setBlockedUserIds((prev) => {
      const next = prev.includes(userId) ? prev : [...prev, userId];
      if (user?.id) {
        updateUserProfileInFirestore(user.id, { blockedUserIds: next }).catch(() => {});
      }
      return next;
    });
  };
  const unblockUser = (userId: string) => {
    setBlockedUserIds((prev) => {
      const next = prev.filter((id) => id !== userId);
      if (user?.id) {
        updateUserProfileInFirestore(user.id, { blockedUserIds: next }).catch(() => {});
      }
      return next;
    });
  };
  const reportUser = (
    targetUserId: string,
    reason: string,
    category: ReportReasonCategory = 'harassment_bullying',
    details?: string,
    alsoBlock?: boolean
  ) => {
    if (!targetUserId) return;
    const reportRecord: UserReportRecord = {
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      reportedByUserId: user.id,
      reportedUserId: targetUserId,
      reportedUserName: viewingUser?.id === targetUserId ? viewingUser.name : 'User',
      reportedUserAvatar: viewingUser?.id === targetUserId ? viewingUser.avatar : '',
      roomId: activeRoom?.id,
      roomTitle: activeRoom?.title,
      category,
      reasonTitle: reason,
      details,
      alsoBlocked: Boolean(alsoBlock),
      timestamp: new Date().toISOString(),
      status: 'submitted',
    };
    setUserReports((prev) => [reportRecord, ...prev]);

    addDoc(
      collection(db, 'reports'),
      sanitizeFirestoreObject({
        ...reportRecord,
        createdAt: serverTimestamp(),
      })
    ).catch(() => {});

    if (alsoBlock) {
      setBlockedUserIds((prev) => {
        const next = prev.includes(targetUserId) ? prev : [...prev, targetUserId];
        if (user?.id) {
          updateUserProfileInFirestore(user.id, { blockedUserIds: next }).catch(() => {});
        }
        return next;
      });
    }
    showToast('🛡️ Report submitted to Chatzo Safety Team. Thank you!', 'success');
  };

  const addCoins = (_amount: number) => {
    // Free / test client-side currency minting is disabled.
    // Diamonds & VIP progress increase ONLY via verified real-money recharge (or gifting for diamonds).
    showToast('💳 Please use Wallet Recharge with real payment to add Diamonds & level up VIP.', 'info');
  };

  const buyDiamonds = (pkg: any) => {
    const diamondsToAdd = Number(pkg.diamonds) || 0;
    const inrSpent = Math.max(0, Number(pkg.inr) || 0);
    if (inrSpent <= 0 || diamondsToAdd <= 0) return;
    const nowMs = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const oneWeekExpiresAt = nowMs + sevenDaysMs;

    setUser((u) => {
      const nextDiamonds = (u.diamonds || 0) + diamondsToAdd;
      const prevVipExp = getUserVipRechargeExp(u);
      const nextVipExp = prevVipExp + diamondsToAdd;
      const vipProg = calculateVipProgress(nextVipExp);
      const nextVipTier: User['vipTier'] =
        vipProg.currentLevel >= 10 ? 'SVIP' : vipProg.currentLevel >= 1 ? 'VIP' : 'none';
      const nextRechargeInr = (u.totalRechargeInr || 0) + inrSpent;
      const isFirstRecharge = !u.hasClaimedFirstRecharge;
      const existingBackpack = Array.isArray(u.backpackItems) ? u.backpackItems : [];

      let nextBackpackItems = existingBackpack;
      let nextEntryEffect = u.activeEntryEffect || u.entranceEffect;
      let nextAvatarFrame = u.activeAvatarFrame || u.avatarFrame;

      if (isFirstRecharge) {
        const filtered = existingBackpack.filter(
          (i) => i.itemId !== 'cyber_car_entry' && i.itemId !== 'frame-first-recharge'
        );
        nextBackpackItems = [
          ...filtered,
          {
            id: `bp_first_recharge_frame_${nowMs}`,
            itemId: 'frame-first-recharge',
            name: 'First Recharge Royal Frame (7 Days)',
            category: 'avatar-frame' as const,
            icon: '👑',
            obtainedAt: nowMs,
            expiresAt: oneWeekExpiresAt,
            status: 'active' as const,
            source: 'first_recharge_79' as const,
          },
          {
            id: `bp_cyber_car_${nowMs}`,
            itemId: 'cyber_car_entry',
            name: 'Royal Throne King Entry (7 Days)',
            category: 'entrance-effect' as const,
            icon: '🦁',
            obtainedAt: nowMs,
            expiresAt: oneWeekExpiresAt,
            status: 'active' as const,
            source: 'first_recharge_79' as const,
          },
        ];
        nextEntryEffect = 'cyber_car_entry';
        nextAvatarFrame = 'frame-first-recharge';
      }

      const nextUser: User = {
        ...u,
        diamonds: nextDiamonds,
        totalRechargeDiamonds: nextVipExp,
        vipRechargeExp: nextVipExp,
        totalExp: nextVipExp,
        exp: nextVipExp,
        totalRechargeInr: nextRechargeInr,
        totalVipSpendInr: nextRechargeInr,
        vipLevel: vipProg.currentLevel,
        level: vipProg.currentLevel,
        chatzoLevel: vipProg.currentLevel,
        vipTitle: vipProg.currentTitle,
        vipTier: nextVipTier,
        vipBadgeUrl: vipProg.currentLevel > 0 ? `vip-badge-${vipProg.currentLevel}` : '',
        economyResetV1: true,
        hasClaimedFirstRecharge: true,
        activeAvatarFrame: nextAvatarFrame,
        avatarFrame: resolveEffectiveVipFrame(nextAvatarFrame, vipProg.currentLevel),
        activeEntryEffect: nextEntryEffect,
        entranceEffect: nextEntryEffect,
        backpackItems: nextBackpackItems,
      };
      try {
        localStorage.setItem('chatzo_current_user', JSON.stringify(nextUser));
      } catch {}
      if (u.id) {
        updateUserProfileInFirestore(u.id, {
          diamonds: nextDiamonds,
          totalRechargeDiamonds: nextVipExp,
          vipRechargeExp: nextVipExp,
          totalExp: nextVipExp,
          exp: nextVipExp,
          totalRechargeInr: nextRechargeInr,
          totalVipSpendInr: nextRechargeInr,
          vipLevel: vipProg.currentLevel,
          level: vipProg.currentLevel,
          chatzoLevel: vipProg.currentLevel,
          vipTitle: vipProg.currentTitle,
          vipTier: nextVipTier,
          vipBadgeUrl: vipProg.currentLevel > 0 ? `vip-badge-${vipProg.currentLevel}` : '',
          economyResetV1: true,
          hasClaimedFirstRecharge: true,
          activeAvatarFrame: nextAvatarFrame,
          avatarFrame: resolveEffectiveVipFrame(nextAvatarFrame, vipProg.currentLevel),
          activeEntryEffect: nextEntryEffect,
          entranceEffect: nextEntryEffect,
          backpackItems: nextBackpackItems,
        }).catch(console.warn);
      }
      return nextUser;
    });

    const txRecord: WalletTransaction = {
      id: `tx-d-${Date.now()}`,
      amount: diamondsToAdd,
      currency: 'diamonds',
      type: 'recharge',
      date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
      title: `Diamond Recharge (INR ${inrSpent})`,
      status: 'completed',
      paymentMethod: 'UPI',
    };

    setWalletTransactions((prev) => [txRecord, ...prev]);

    if (user?.id && !user.id.startsWith('u-')) {
      addDoc(
        collection(db, 'users', user.id, 'transactions'),
        sanitizeFirestoreObject({
          ...txRecord,
          createdAt: serverTimestamp(),
        })
      ).catch(() => {});
    }

    soundEngine.playLevelUp();
    showToast(`Recharge successful! +${diamondsToAdd.toLocaleString()} Diamonds & 1st Recharge Entry unlocked 🐆✨`, 'success');
  };
  const rechargeCustomVipAmount = () => {};
  const setUserVipLevelDirect = () => {};
  const withdrawEarnings = () => true;

  const openConversation = (conversation: Conversation) => {
    const readMs = Math.max(Date.now(), (conversation.updatedAtMs || 0) + 1);
    activeConversationIdRef.current = conversation.id;
    if (conversation.id) {
      locallyReadChatAtRef.current.set(conversation.id, readMs);
    }

    // Immediately mark conversation as read locally so blue box turns grey & notification clears
    setConversations((prev) =>
      prev.map((c) => (c.id === conversation.id ? { ...c, unreadCount: 0 } : c))
    );
    setActiveConversation({ ...conversation, unreadCount: 0 });
    setCurrentScreenState('inbox');
    setMainTabState('inbox');
    setScreenHistory((prev) => [...prev, 'inbox']);

    // Persist read state to Firestore in background (isRead + per-user readBy timestamp)
    if (conversation.id && user?.id) {
      setDoc(
        doc(db, 'direct_chats', conversation.id),
        {
          isRead: true,
          readBy: { [user.id]: readMs },
        },
        { merge: true }
      ).catch(() => {});

      // Also clear any unread notifications sent by this chat partner (e.g. room invites / DMs)
      const partnerId = conversation.participant?.id;
      if (partnerId) {
        const partnerNotifs = notifications.filter(
          (n) => !n.isRead && (n.senderId === partnerId || n.hostId === partnerId)
        );
        if (partnerNotifs.length > 0) {
          partnerNotifs.forEach((n) => locallyReadNotifIdsRef.current.add(n.id));
          setNotifications((prev) =>
            prev.map((n) =>
              partnerNotifs.some((pn) => pn.id === n.id) ? { ...n, isRead: true } : n
            )
          );
          partnerNotifs.forEach((n) => {
            setDoc(
              doc(db, 'users', user.id, 'notifications', n.id),
              { isRead: true, read: true },
              { merge: true }
            ).catch(() => {});
          });
        }
      }
    }
  };

  const closeConversation = () => {
    activeConversationIdRef.current = null;
    setActiveConversation(null);
  };

  const markNotificationAsRead = async (notifId?: string): Promise<void> => {
    if (!user?.id) return;
    if (notifId) {
      locallyReadNotifIdsRef.current.add(notifId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
      );
      setDoc(
        doc(db, 'users', user.id, 'notifications', notifId),
        { isRead: true, read: true },
        { merge: true }
      ).catch(() => {});
    } else {
      const unreadList = notifications.filter((n) => !n.isRead);
      unreadList.forEach((n) => locallyReadNotifIdsRef.current.add(n.id));
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      unreadList.forEach((n) => {
        setDoc(
          doc(db, 'users', user.id, 'notifications', n.id),
          { isRead: true, read: true },
          { merge: true }
        ).catch(() => {});
      });
    }
  };

  const enterUserChatroom = async (
    targetUser: User,
    preferredRoomId?: string
  ): Promise<void> => {
    if (!targetUser?.id) return;
    soundEngine.playClick();

    const effectivePreferredRoomId =
      (preferredRoomId && preferredRoomId.trim()) ||
      (typeof targetUser.activeRoomId === 'string' && targetUser.activeRoomId.trim()) ||
      undefined;
    const candidateRoomId = effectivePreferredRoomId || `user_room_${targetUser.id}`;
    const targetUniqueId = String(targetUser.uniqueId || '').trim();

    // 0. Strict exact-room priority: if the user is currently inside a specific chatroom, join THAT exact room first
    if (effectivePreferredRoomId) {
      const exactPreferredRoom = rooms.find((r) => r.id === effectivePreferredRoomId);
      if (exactPreferredRoom) {
        closeConversation();
        await enterRoom(exactPreferredRoom);
        showToast(`🎙️ Joined ${exactPreferredRoom.title || `${targetUser.name}'s Chatroom`}!`, 'success');
        return;
      }
    }

    // 1. Check if target user already has an active room in memory (seated first, then hosted)
    const existingRoom =
      rooms.find((r) =>
        r.seats?.some(
          (s) =>
            s.user?.id === targetUser.id ||
            (Boolean(targetUniqueId) && s.user?.uniqueId === targetUniqueId)
        )
      ) ||
      (!effectivePreferredRoomId
        ? rooms.find(
            (r) =>
              r.id === candidateRoomId ||
              r.host?.id === targetUser.id ||
              (targetUniqueId && r.host?.uniqueId === targetUniqueId) ||
              (targetUser.username && r.host?.username === targetUser.username)
          )
        : undefined);

    if (existingRoom) {
      closeConversation();
      await enterRoom(existingRoom);
      showToast(`🎙️ Joined ${existingRoom.title || `${targetUser.name}'s Chatroom`}!`, 'success');
      return;
    }

    // 2. Check Firestore for the exact target room document (or fallback by hostUid/hostCustomId)
    try {
      let foundRoomId = candidateRoomId;
      let roomData: any = null;

      const directSnap = await Promise.race([
        getDoc(doc(db, 'rooms', candidateRoomId)),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
      ]);

      if (directSnap && directSnap.exists()) {
        foundRoomId = directSnap.id;
        roomData = directSnap.data();
      } else {
        const roomsRef = collection(db, 'rooms');
        const hostQueries = [
          getDocs(query(roomsRef, where('hostUid', '==', targetUser.id), limit(1))),
        ];
        if (targetUniqueId) {
          hostQueries.push(
            getDocs(query(roomsRef, where('hostCustomId', '==', targetUniqueId), limit(1)))
          );
        }
        const queryResults = await Promise.race([
          Promise.allSettled(hostQueries),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
        ]);
        if (Array.isArray(queryResults)) {
          for (const res of queryResults) {
            if (res.status === 'fulfilled' && !res.value.empty) {
              const docMatch = res.value.docs[0];
              foundRoomId = docMatch.id;
              roomData = docMatch.data();
              break;
            }
          }
        }
      }

      if (roomData) {
        const d = roomData;
        const joinPoints = getSafeRoomPoints(d);
        const joinProgress = calculateRoomLevelProgress(joinPoints);
        const roomLevel = Math.max(
          clampRoomLevel(Number(d.level ?? d.roomLevel ?? 0)),
          joinProgress.currentLevel
        );
        const seatCount = Number(d.seatCapacity || d.seatsCount) || getSeatCapacityForRoomLevel(roomLevel);
        const resolvedHost =
          d.host && d.host.id ? ({ ...targetUser, ...d.host } as User) : targetUser;
        const resolvedRoom: Room = {
          id: foundRoomId,
          title: d.title || d.roomName || `${targetUser.name}'s Party Room`,
          description: d.description || d.notice || `Welcome to ${targetUser.name}'s Party Room!`,
          notice: d.notice || d.description || `Welcome to ${targetUser.name}'s Party Room!`,
          category: (d.category as RoomCategory) || 'Party',
          tag: d.tag || 'Party',
          host: resolvedHost,
          onlineCount: Math.max(0, Number(d.onlineCount ?? d.listenerCount ?? 0)),
          level: roomLevel,
          roomLevel,
          exp: joinPoints,
          roomPoints: joinPoints,
          nextLevelExp: joinProgress.nextLevelPoints,
          roomLevelResetV1: true,
          dailyRoomStats: normalizeRoomDailyStats(d.dailyRoomStats),
          seatCapacity: seatCount,
          tags: d.tags || ['Party', 'Live'],
          seats:
            Array.isArray(d.seats) && d.seats.length > 0
              ? d.seats
              : Array.from({ length: seatCount }, (_, idx) => ({
                  index: idx,
                  user: null,
                  isLocked: false,
                  isMuted: false,
                })),
          bgTheme: d.bgTheme || d.backgroundTheme || 'purple',
          backgroundTemplate: d.backgroundTemplate || d.bgTheme || 'purple',
          isOfficialOffice: Boolean(d.isOfficialOffice),
          isPinnedTop: Boolean(d.isPinnedTop),
          isVipOnly: Boolean(d.isVipOnly),
          isLocked: Boolean(d.isLocked),
          lockMode: d.lockMode || 'open',
          chestState: d.chestState ? normalizeChestState(d.chestState) : undefined,
        } as Room;

        closeConversation();
        await enterRoom(resolvedRoom);
        showToast(`🎙️ Entered ${targetUser.name}'s Chatroom!`, 'success');
        return;
      }
    } catch {}

    // 3. Direct instant entry into user's live chatroom
    const instantRoom: Room = {
      id: candidateRoomId,
      title: `${targetUser.name}'s Party Room`,
      description: `Welcome to ${targetUser.name}'s Live Chatroom!`,
      notice: `Welcome to ${targetUser.name}'s Live Chatroom!`,
      category: 'Party' as RoomCategory,
      tag: 'Party',
      host: targetUser,
      onlineCount: 0,
      level: 0,
      exp: 0,
      nextLevelExp: getRoomNextLevelExp(0),
      roomLevelResetV1: true,
      seatCapacity: 8,
      tags: ['Party', 'Voice Chat'],
      seats: Array.from({ length: 8 }, (_, idx) => ({
        index: idx,
        user: null,
        isLocked: false,
        isMuted: false,
      })) as unknown as Seat[],
      wallpaper: DEFAULT_ROOM_BACKGROUND_URL,
      theme: DEFAULT_ROOM_BACKGROUND.name,
      bgTheme: DEFAULT_ROOM_BACKGROUND.effectType,
      backgroundTemplate: DEFAULT_ROOM_BACKGROUND.id,
      isOfficialOffice: false,
      isPinnedTop: false,
      isVipOnly: false,
    };

    closeConversation();
    await enterRoom(instantRoom);
    showToast(`🎙️ Entered ${targetUser.name}'s Chatroom!`, 'success');
  };

  const sendDirectMessage = async (convId: string, text: string, imageUrl?: string): Promise<void> => {
    if (!text.trim() && !imageUrl) return;
    const cleanText = text.trim();

    const partnerId = activeConversation?.participant?.id;
    if (!partnerId || !user?.id) return;

    const timeFormatted = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const nowMs = Date.now();

    const msgPayload = {
      senderId: user.id,
      senderName: user.name,
      senderAvatar: user.avatar,
      receiverId: partnerId,
      text: cleanText,
      imageUrl: imageUrl || null,
      createdAt: serverTimestamp(),
      createdAtMs: nowMs,
      timestamp: timeFormatted,
      isRead: false,
      seen: false,
      status: 'sent',
    };

    try {
      soundEngine.playClick();

      locallyReadChatAtRef.current.set(convId, nowMs);

      await Promise.all([
        addDoc(collection(db, 'direct_chats', convId, 'messages'), msgPayload),
        setDoc(
          doc(db, 'direct_chats', convId),
          {
            chatId: convId,
            participants: [user.id, partnerId],
            participantNames: {
              [user.id]: user.name,
              [partnerId]: activeConversation.participant.name,
            },
            participantAvatars: {
              [user.id]: user.avatar,
              [partnerId]: activeConversation.participant.avatar,
            },
            participantUniqueIds: {
              [user.id]: user.uniqueId || '100000',
              [partnerId]: activeConversation.participant.uniqueId || '100000',
            },
            lastMessage: imageUrl ? '📷 Photo' : cleanText,
            lastSenderId: user.id,
            isRead: false,
            readBy: { [user.id]: nowMs },
            updatedAtMs: nowMs,
            updatedAt: serverTimestamp(),
            timestamp: timeFormatted,
          },
          { merge: true }
        ),
      ]);
    } catch (err) {
      console.error('Error sending message to Firestore:', err);
      showToast('Message not sent. Check internet.', 'error');
    }
  };

  const sendPrivateMessage = async (text: string, imageUrl?: string): Promise<void> => {
    if (activeConversation) {
      await sendDirectMessage(activeConversation.id, text, imageUrl);
    }
  };

  const startDirectChatWithUser = (targetUser: User) => {
    soundEngine.playClick();
    const sharedChatId = [user.id, targetUser.id].sort().join('_');

    const newConv: Conversation = {
      id: sharedChatId,
      participant: targetUser,
      lastMessage: 'Tap to say hello! 👋',
      lastMessageTime: 'Just now',
      unreadCount: 0,
      isFriend: true,
      messages: [],
    };

    openConversation(newConv);
  };

  const simulateIncomingChatroomMessage = () => {};
  const inboxOfficialBroadcasts = officialBroadcasts.filter(
    (b) => b.targetScope === 'all' || b.targetScope === 'inbox_only'
  );
  const unreadOfficialBroadcastCount = inboxOfficialBroadcasts.filter(
    (b) => b.createdAtMs > lastReadOfficialMs
  ).length;
  const dismissOfficialBanner = () => setActiveOfficialBanner(null);
  const markOfficialBroadcastsAsRead = () => {
    const latestMs = Math.max(
      lastReadOfficialMs,
      ...inboxOfficialBroadcasts.map((b) => b.createdAtMs || 0)
    );
    if (latestMs > lastReadOfficialMs) {
      setLastReadOfficialMs(latestMs);
      if (user?.id && !user.id.startsWith('u-')) {
        persistLastReadOfficialBroadcastMs(user.id, latestMs);
      }
    }
  };
  const unreadNotifsCount = notifications.filter((n) => !n.isRead).length;
  const totalUnreadCount =
    conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0) +
    unreadNotifsCount +
    unreadOfficialBroadcastCount;

  const createPartyRoom = async (
    title: string,
    category: RoomCategory,
    template: Room['backgroundTemplate'],
    tag: string,
    _seatCapacity: 8 | 10 | 15 | 16 | 20 = 8,
    notice?: string
  ): Promise<void> => {
    if (!isAuthenticated || !auth.currentUser?.email || !user?.id) {
      showToast('Please sign in with your Google / Gmail account first.', 'error');
      setIsAuthModalOpen(true);
      return;
    }
    const effectiveUser = user;

    const deterministicRoomId = `user_room_${effectiveUser.id || 'host-id'}`;
    let existingRoomData: Record<string, any> | null = null;
    try {
      const existingSnap = await getDoc(doc(db, 'rooms', deterministicRoomId));
      if (existingSnap.exists()) {
        existingRoomData = existingSnap.data() as Record<string, any>;
      }
    } catch {}

    const preservedExp = getSafeRoomPoints(existingRoomData);
    const preservedProgress = calculateRoomLevelProgress(preservedExp);
    const preservedRoomLevel = Math.max(
      clampRoomLevel(Number(existingRoomData?.level ?? existingRoomData?.roomLevel ?? 0) || 0),
      preservedProgress.currentLevel
    );
    const preservedNextLevelExp = preservedProgress.nextLevelPoints;
    const preservedIsOfficialOffice = Boolean(existingRoomData?.isOfficialOffice);
    const preservedIsPinnedTop = Boolean(existingRoomData?.isPinnedTop);
    const preservedSeatCapacity = preservedIsOfficialOffice
      ? 10
      : Math.max(
          getSeatCapacityForRoomLevel(preservedRoomLevel),
          Number(existingRoomData?.seatCapacity) || 8
        );

    const serializedHost = serializeUserForSeat(effectiveUser);
    const existingSeats = Array.isArray(existingRoomData?.seats) ? existingRoomData.seats : [];
    const initialSeats = Array.from({ length: preservedSeatCapacity }, (_, i) => {
      const prevSeat = existingSeats[i];
      return {
        index: i,
        user: prevSeat?.user ? serializeUserForSeat(prevSeat.user) : null,
        isMuted: Boolean(prevSeat?.isMuted),
        isLocked: Boolean(prevSeat?.isLocked),
        charisma: Number(prevSeat?.charisma || 0),
        charismaContributors: sanitizeCharismaContributors(prevSeat?.charismaContributors),
      };
    });

    const cleanTitle =
      title?.trim() || existingRoomData?.title || `${effectiveUser.name || 'Chatzo'}'s Party Lounge`;
    const cleanNotice =
      notice?.trim() ||
      existingRoomData?.notice ||
      'Welcome to our party room! Enjoy music and chat 🚀';
    const cleanCategory = category || existingRoomData?.category || 'Party';
    const cleanTag = tag || existingRoomData?.tag || '🎉 Chill Party';
    const chosenBg = getRoomBackgroundById(template);
    const cleanTemplate =
      template || existingRoomData?.backgroundTemplate || DEFAULT_ROOM_BACKGROUND.id;
    const resolvedWallpaper =
      chosenBg?.thumbnail ||
      (isCustomPhotoWallpaper(existingRoomData?.wallpaper)
        ? existingRoomData!.wallpaper
        : DEFAULT_ROOM_BACKGROUND_URL);
    const resolvedThemeName =
      chosenBg?.name || existingRoomData?.theme || DEFAULT_ROOM_BACKGROUND.name;
    const resolvedBgTheme =
      chosenBg?.effectType || existingRoomData?.bgTheme || DEFAULT_ROOM_BACKGROUND.effectType;

    const roomPayload = sanitizeFirestoreObject({
      id: deterministicRoomId,
      title: cleanTitle,
      category: cleanCategory,
      host: serializedHost,
      hostUid: effectiveUser.id || 'host-id',
      hostCustomId: effectiveUser.uniqueId || '783501',
      hostName: effectiveUser.name || 'Chatzo Host',
      hostUsername: effectiveUser.username || effectiveUser.name || 'chatzo_host',
      hostAvatar: effectiveUser.avatar || '',
      avatar: effectiveUser.avatar || '',
      wallpaper: resolvedWallpaper,
      theme: resolvedThemeName,
      onlineCount: Math.max(1, Number(existingRoomData?.onlineCount) || 1),
      level: preservedRoomLevel,
      roomLevel: preservedRoomLevel,
      exp: preservedExp,
      roomPoints: preservedExp,
      nextLevelExp: preservedNextLevelExp,
      roomLevelResetV1: true,
      ...(existingRoomData?.dailyRoomStats ? { dailyRoomStats: existingRoomData.dailyRoomStats } : {}),
      seatCapacity: preservedSeatCapacity,
      notice: cleanNotice,
      description: cleanNotice,
      tag: cleanTag,
      tags: [cleanTag],
      isVipOnly: Boolean(existingRoomData?.isVipOnly),
      isOfficialOffice: preservedIsOfficialOffice,
      isPinnedTop: preservedIsPinnedTop,
      backgroundTemplate: cleanTemplate,
      bgTheme: resolvedBgTheme,
      isLive: true,
      isRealUserRoom: true,
      seats: initialSeats,
      ...(existingRoomData?.createdAt ? {} : { createdAt: serverTimestamp() }),
      updatedAt: serverTimestamp(),
    });

    try {
      await setDoc(doc(db, 'rooms', deterministicRoomId), roomPayload, { merge: true });
      setIsCreateRoomOpen(false);

      const createdRoom: Room = {
        id: deterministicRoomId,
        title: cleanTitle,
        description: cleanNotice,
        notice: cleanNotice,
        category: cleanCategory as RoomCategory,
        tag: cleanTag,
        host: effectiveUser,
        seats: initialSeats as unknown as Seat[],
        onlineCount: Math.max(1, Number(existingRoomData?.onlineCount) || 1),
        level: preservedRoomLevel,
        exp: preservedExp,
        nextLevelExp: preservedNextLevelExp,
        seatCapacity: preservedSeatCapacity,
        wallpaper: resolvedWallpaper,
        theme: resolvedThemeName,
        backgroundTemplate: cleanTemplate,
        bgTheme: resolvedBgTheme,
        isOfficialOffice: preservedIsOfficialOffice,
        isPinnedTop: preservedIsPinnedTop,
        isVipOnly: Boolean(existingRoomData?.isVipOnly),
      };

      // Optimistically publish room into global rooms state immediately
      setRooms((prev) => [
        createdRoom,
        ...prev.filter((r) => r.id !== createdRoom.id && r.host?.id !== effectiveUser.id),
      ]);

      await enterRoom(createdRoom);
      showToast('Your Party Room is live! 🎙️✨', 'success');
    } catch (err: any) {
      console.error('Error creating live room:', err);
      showToast(`Failed to create room: ${err.message || 'Error'}`, 'error');
    }
  };

  const logout = async () => {
    const logoutUid = user?.id;
    loadedAuthUidRef.current = null;
    try {
      localStorage.removeItem('chatzo_current_user');
      localStorage.removeItem('chatzo_last_login_user');
    } catch {}
    if (logoutUid && !logoutUid.startsWith('u-')) {
      const logoutNowMs = Date.now();
      if (rtdb && isRtdbAvailable()) {
        rtdbSet(rtdbRef(rtdb, `presence/${logoutUid}`), {
          isOnline: false,
          lastSeenMs: logoutNowMs,
          lastSeen: rtdbServerTimestamp(),
          activeRoomId: null,
          activeRoomTitle: null,
        }).catch(() => {});
      }
      setDoc(
        doc(db, 'users', logoutUid),
        {
          isOnline: false,
          lastSeenMs: logoutNowMs,
          lastSeen: serverTimestamp(),
          activeRoomId: null,
          activeRoomTitle: null,
        },
        { merge: true }
      ).catch(() => {});
    }
    await logoutUser();
    setUser(UNAUTHENTICATED_USER);
    setActiveRoom(null);
    setIsAuthenticated(false);
    setIsAuthModalOpen(true);
  };
  const updateUser = async (fields: Partial<User>) => {
    setUser((prev) => ({ ...prev, ...fields }));

    // If user is currently in a room, sync their seated user / host object in real time
    if (activeRoom && user?.id) {
      const hasSeatMatch = (activeRoom.seats || []).some((s) => s.user?.id === user.id);
      const isRoomHost = activeRoom.host?.id === user.id;
      if (hasSeatMatch || isRoomHost) {
        const updatedSeats = (activeRoom.seats || []).map((s) =>
          s.user?.id === user.id ? { ...s, user: { ...s.user, ...fields } } : s
        );
        const updatedHost = isRoomHost
          ? { ...activeRoom.host, ...fields }
          : activeRoom.host;
        setActiveRoom((prevRoom) =>
          prevRoom
            ? {
                ...prevRoom,
                host: updatedHost,
                seats: updatedSeats,
              }
            : prevRoom
        );
        if (activeRoom.id) {
          setDoc(
            doc(db, 'rooms', activeRoom.id),
            sanitizeFirestoreObject({
              seats: updatedSeats.map((s) => ({
                index: s.index,
                user: serializeUserForSeat(s.user),
                isMuted: Boolean(s.isMuted),
                isLocked: Boolean(s.isLocked),
                charisma: Number(s.charisma || 0),
                charismaContributors: sanitizeCharismaContributors(s.charismaContributors),
              })),
              updatedAt: serverTimestamp(),
            }),
            { merge: true }
          ).catch(() => {});
        }
      }
    }

    if (user?.id) {
      const profileUpdates: Partial<User> = user.email ? { ...fields, email: user.email } : { ...fields };
      saveRecentLoginAccount({ ...user, ...profileUpdates });
      await updateUserProfileInFirestore(user.id, profileUpdates);
    }
  };

  const persistAuthenticatedSession = (syncedUser: User) => {
    loadedAuthUidRef.current = syncedUser.id;
    saveRecentLoginAccount(syncedUser);
    setUser(syncedUser);
    if (Array.isArray(syncedUser.followedRoomIds)) {
      setFollowedRoomIds(syncedUser.followedRoomIds);
    }
    if (Array.isArray(syncedUser.blockedUserIds)) {
      setBlockedUserIds(syncedUser.blockedUserIds);
    }
    setAuthError(null);
    setIsAuthenticated(true);
    setIsAuthModalOpen(false);
    setCurrentScreen('home');

    if (!syncedUser.isProfileCompleted) {
      setIsProfileOnboardingOpen(true);
    } else {
      setIsProfileOnboardingOpen(false);
    }
  };

  const loginWithGoogleProvider = async (hintEmail?: string) => {
    setIsAuthLoading(true);
    setAuthError(null);
    try {
      const res = await loginWithGoogle(hintEmail);
      if (res.success && res.user) {
        persistAuthenticatedSession(res.user);
        return { success: true };
      }
      const errMsg =
        res.error || 'Google Sign-In failed or was cancelled. Please try again with a Gmail account.';
      setAuthError(errMsg);
      return { success: false, error: errMsg };
    } catch (err: any) {
      const errMsg = err?.message || 'Google Sign-In failed. Please try again.';
      setAuthError(errMsg);
      return { success: false, error: errMsg };
    } finally {
      setIsAuthLoading(false);
    }
  };
  const updateVipSubscription = () => {};

  // Real-time Firestore sync for All-India Tournament Season, Teams, Solo+Team Player Rankings & Join Requests
  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setTournamentTeams([]);
      setTournamentTeamRequests([]);
      setLiveTournamentUsers([]);
      setTournamentJoinRequests([]);
      return;
    }

    ensureLiveAllIndiaTournamentConfig()
      .then((cfg) => setTournamentSeason(cfg))
      .catch(() => {});
    const unsubTournamentSeason = subscribeAllIndiaTournamentConfig((cfg) => {
      setTournamentSeason(cfg);
    });

    const liveUsersQuery = query(
      collection(db, 'users'),
      orderBy('tournamentPoints', 'desc'),
      limit(100)
    );
    const unsubLiveUsers = onSnapshot(
      liveUsersQuery,
      (snap) => {
        const scorers: User[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as Record<string, any>;
          const uid = String(data.id || docSnap.id || '').trim();
          if (!uid || isFakeUserId(uid) || isFakeUserRecord(uid, data)) return;
          const pts = Math.max(0, Math.floor(Number(data.tournamentPoints || 0)));
          if (pts <= 0) return;
          scorers.push({
            ...(data as unknown as User),
            id: uid,
            name: String(data.name || 'Chatzo User'),
            avatar: String(data.avatar || DEFAULT_AVATAR_DATA_URI),
            tournamentPoints: pts,
          });
        });
        setLiveTournamentUsers(scorers);
      },
      (err) => {
        console.warn('[Tournament] Live user rankings snapshot error:', err);
      }
    );

    const teamsQuery = query(collection(db, 'tournament_teams'), limit(50));
    const unsubTeams = onSnapshot(
      teamsQuery,
      (snap) => {
        const rawTeams: TournamentTeam[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() as any;
          if (!d || !d.name) return;
          const teamStatus = String(d.status || 'approved').toLowerCase().trim();
          if (teamStatus === 'pending' || teamStatus === 'rejected') return;

          const memberContribs =
            d.memberContributions && typeof d.memberContributions === 'object'
              ? (d.memberContributions as Record<string, number>)
              : {};
          const rawMembers: TournamentMember[] = Array.isArray(d.members) ? d.members : [];
          const members: TournamentMember[] = rawMembers.map((m) => {
            const contributed = Math.max(
              0,
              Math.floor(
                Math.max(
                  Number(m?.contributedPoints ?? 0),
                  Number(m?.tournamentPoints ?? 0),
                  Number(memberContribs[m?.userId] ?? 0)
                )
              )
            );
            return {
              ...m,
              tournamentPoints: contributed,
              contributedPoints: contributed,
            };
          });
          const resolvedTotalPoints = Math.max(
            0,
            Math.floor(
              Math.max(Number(d.totalTournamentPoints ?? 0), Number(d.totalPoints ?? 0))
            )
          );

          rawTeams.push({
            id: docSnap.id,
            name: String(d.name || 'Tournament Team'),
            logo: String(d.logo || '🏆'),
            description: String(d.description || ''),
            state: String(d.state || 'India'),
            ownerId: String(d.ownerId || ''),
            ownerName: String(d.ownerName || 'Captain'),
            adminIds: Array.isArray(d.adminIds) ? d.adminIds : [],
            members,
            membersCount: Number(d.membersCount ?? members.length ?? 0),
            totalTournamentPoints: resolvedTotalPoints,
            totalPoints: resolvedTotalPoints,
            memberContributions: memberContribs,
            teamRank: Number(d.teamRank || 1),
            previousRank: d.previousRank ? Number(d.previousRank) : undefined,
            joinPermission:
              d.joinPermission === 'Auto-Accept' || d.joinPermission === 'Invite Only'
                ? d.joinPermission
                : 'Request to Join',
            status: 'approved',
            createdAt: String(d.createdAt || new Date().toISOString()),
          });
        });

        rawTeams.sort((a, b) => {
          const ptsDiff = (b.totalTournamentPoints || 0) - (a.totalTournamentPoints || 0);
          if (ptsDiff !== 0) return ptsDiff;
          return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
        });
        const rankedTeams = rawTeams.map((team, idx) => ({
          ...team,
          teamRank: idx + 1,
        }));
        setTournamentTeams(rankedTeams);
      },
      (err) => {
        console.warn('[Tournament] Teams snapshot error:', err);
      }
    );

    const reqQuery = query(collection(db, 'tournament_join_requests'), limit(100));
    const unsubReqs = onSnapshot(
      reqQuery,
      (snap) => {
        const reqs: TournamentJoinRequest[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() as any;
          if (!d || !d.teamId || !d.userId) return;
          reqs.push({
            id: docSnap.id,
            teamId: String(d.teamId),
            userId: String(d.userId),
            userUniqueId: d.userUniqueId ? String(d.userUniqueId) : undefined,
            userName: String(d.userName || 'Chatzo User'),
            userAvatar: String(d.userAvatar || DEFAULT_AVATAR_DATA_URI),
            chatzoLevel: Number(d.chatzoLevel || 1),
            vipLevel: Number(d.vipLevel || 0),
            tournamentPoints: Number(d.tournamentPoints || 0),
            state: String(d.state || 'India'),
            createdAt: String(d.createdAt || 'Just now'),
            createdAtMs: Number(d.createdAtMs || 0),
            status:
              d.status === 'accepted' || d.status === 'rejected' ? d.status : 'pending',
          });
        });
        reqs.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setTournamentJoinRequests(reqs);
      },
      (err) => {
        console.warn('[Tournament] Join requests snapshot error:', err);
      }
    );

    const teamReqQuery = query(collection(db, 'tournament_team_requests'), limit(100));
    const unsubTeamReqs = onSnapshot(
      teamReqQuery,
      (snap) => {
        const list: TournamentTeamRequest[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data() as any;
          if (!d || !d.teamName) return;
          list.push({
            id: docSnap.id,
            teamName: String(d.teamName),
            teamNameLower: d.teamNameLower ? String(d.teamNameLower) : String(d.teamName).toLowerCase(),
            teamAvatar: String(d.teamAvatar || ''),
            state: String(d.state || 'India'),
            ownerUid: String(d.ownerUid || ''),
            ownerId: String(d.ownerId || ''),
            ownerName: String(d.ownerName || 'Chatzo User'),
            ownerAvatar: d.ownerAvatar ? String(d.ownerAvatar) : undefined,
            ownerChatzoLevel: Number(d.ownerChatzoLevel ?? 1),
            ownerVipLevel: Number(d.ownerVipLevel ?? 0),
            ownerTournamentPoints: Number(d.ownerTournamentPoints ?? 0),
            status:
              d.status === 'approved' || d.status === 'rejected' ? d.status : 'pending',
            rejectionReason: d.rejectionReason ? String(d.rejectionReason) : undefined,
            approvedTeamId: d.approvedTeamId ? String(d.approvedTeamId) : undefined,
            reviewedByAdminId: d.reviewedByAdminId ? String(d.reviewedByAdminId) : undefined,
            reviewedAtMs: d.reviewedAtMs ? Number(d.reviewedAtMs) : undefined,
            createdAt: String(d.createdAt || new Date().toISOString()),
            createdAtMs: Number(d.createdAtMs || 0),
          });
        });
        list.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        setTournamentTeamRequests(list);
      },
      (err) => {
        console.warn('[Tournament] Team creation requests snapshot error:', err);
      }
    );

    return () => {
      unsubTournamentSeason();
      unsubLiveUsers();
      unsubTeams();
      unsubReqs();
      unsubTeamReqs();
    };
  }, [isAuthenticated, user?.id]);

  // Real-time merged All-India Tournament Player Rankings (Team Members + Solo Gifters + Current User)
  const tournamentPlayerRankings = useMemo<TournamentPlayerRanking[]>(() => {
    if (!isAuthenticated || !user?.id) return [];
    const teamLookupByUserId = new Map<string, { id: string; name: string; state?: string }>();
    tournamentTeams.forEach((team) => {
      if (team.ownerId) {
        teamLookupByUserId.set(team.ownerId, { id: team.id, name: team.name, state: team.state });
      }
      team.members.forEach((m) => {
        if (m?.userId) {
          teamLookupByUserId.set(m.userId, { id: team.id, name: team.name, state: team.state });
        }
      });
    });

    const playerMap = new Map<string, TournamentPlayerRanking>();

    // 1. Seed all active team members
    tournamentTeams.forEach((team) => {
      team.members.forEach((m) => {
        if (!m?.userId || isFakeUserId(m.userId)) return;
        const pts = Math.max(0, Math.floor(Number(m.tournamentPoints || 0)));
        const prev = playerMap.get(m.userId);
        if (!prev || pts > prev.tournamentPoints) {
          playerMap.set(m.userId, {
            rank: 1,
            userId: m.userId,
            username: m.username || m.name,
            name: m.name || 'Player',
            avatar: m.avatar || DEFAULT_AVATAR_DATA_URI,
            state: m.state || team.state || 'India',
            teamId: team.id,
            teamName: team.name,
            chatzoLevel: Number(m.chatzoLevel || 1),
            vipLevel: Number(m.vipLevel || 0),
            vipTier: m.vipTier || 'none',
            tournamentPoints: pts,
            rankChange: 0,
          });
        }
      });
    });

    // 2. Merge all real Firestore users with tournamentPoints > 0 (solo gifters + team players)
    liveTournamentUsers.forEach((u) => {
      if (!u?.id || isFakeUserId(u.id)) return;
      const pts = Math.max(0, Math.floor(Number(u.tournamentPoints || 0)));
      if (pts <= 0) return;
      const matchedTeam = teamLookupByUserId.get(u.id);
      const existing = playerMap.get(u.id);
      const mergedPts = Math.max(pts, existing?.tournamentPoints || 0);
      playerMap.set(u.id, {
        rank: 1,
        userId: u.id,
        username: u.username || u.name,
        name: u.name || existing?.name || 'Chatzo Player',
        avatar: u.avatar || existing?.avatar || DEFAULT_AVATAR_DATA_URI,
        state: u.state || matchedTeam?.state || existing?.state || 'India',
        teamId: matchedTeam?.id || existing?.teamId,
        teamName: matchedTeam?.name || existing?.teamName || 'Solo Contender',
        chatzoLevel: Number(u.chatzoLevel ?? u.level ?? existing?.chatzoLevel ?? 1),
        vipLevel: Number(u.vipLevel ?? existing?.vipLevel ?? 0),
        vipTier: u.vipTier || existing?.vipTier || 'none',
        tournamentPoints: mergedPts,
        rankChange: existing?.rankChange ?? 'new',
      });
    });

    // 3. Ensure logged-in user's optimistic/live points reflect immediately
    const myPts = Math.max(0, Math.floor(Number(user.tournamentPoints || 0)));
    if (myPts > 0 && !isFakeUserId(user.id)) {
      const matchedTeam = teamLookupByUserId.get(user.id);
      const existing = playerMap.get(user.id);
      const mergedPts = Math.max(myPts, existing?.tournamentPoints || 0);
      playerMap.set(user.id, {
        rank: 1,
        userId: user.id,
        username: user.username || user.name,
        name: user.name || existing?.name || 'You',
        avatar: user.avatar || existing?.avatar || DEFAULT_AVATAR_DATA_URI,
        state: user.state || matchedTeam?.state || existing?.state || 'India',
        teamId: matchedTeam?.id || existing?.teamId,
        teamName: matchedTeam?.name || existing?.teamName || 'Solo Contender',
        chatzoLevel: Number(user.chatzoLevel ?? user.level ?? existing?.chatzoLevel ?? 1),
        vipLevel: Number(user.vipLevel ?? existing?.vipLevel ?? 0),
        vipTier: user.vipTier || existing?.vipTier || 'none',
        tournamentPoints: mergedPts,
        rankChange: existing?.rankChange ?? 'new',
      });
    }

    return Array.from(playerMap.values())
      .sort((a, b) => b.tournamentPoints - a.tournamentPoints)
      .map((p, idx) => ({ ...p, rank: idx + 1 }));
  }, [isAuthenticated, user.id, user.name, user.username, user.avatar, user.state, user.chatzoLevel, user.level, user.vipLevel, user.vipTier, user.tournamentPoints, tournamentTeams, liveTournamentUsers]);

  const updateTournamentLiveConfig = async (
    updates: Partial<AllIndiaTournamentSeasonConfig> & { restartCountdown?: boolean }
  ) => {
    const isMaster =
      user?.uniqueId === '78350001' ||
      user?.role === 'superadmin' ||
      user?.email?.toLowerCase().trim() === 'alimansuri7835@gmail.com';
    if (!isMaster) {
      showToast('Only Master Admin can control live All-India Tournament status.', 'error');
      return;
    }
    try {
      const updated = await setAllIndiaTournamentLiveState({
        ...updates,
        startedBy: String(user.uniqueId || user.id || '78350001'),
      });
      setTournamentSeason(updated);
      showToast(
        updated.isLive
          ? `🏆 ${updated.title} is now LIVE in real time!`
          : `⏸️ ${updated.title} paused.`,
        updated.isLive ? 'success' : 'info'
      );
    } catch (err) {
      console.error('[Tournament] Failed updating live season config:', err);
      showToast('Could not update tournament live status.', 'error');
    }
  };

  const createTournamentTeam = (teamData: {
    name: string;
    logo?: string;
    description?: string;
    state?: string;
    joinPermission?: 'Request to Join' | 'Auto-Accept' | 'Invite Only';
  }) => {
    if (!user?.id) return { success: false, error: 'Please sign in first.' };
    if (user.teamId && tournamentTeams.some((t) => t.id === user.teamId)) {
      return { success: false, error: 'You are already in a Tournament Team. Leave it first.' };
    }
    const cleanName = String(teamData?.name || '').trim().slice(0, 80);
    if (!cleanName) return { success: false, error: 'Team name is required.' };

    const teamId = `team_${Date.now()}_${user.id.slice(0, 8)}`;
    const nowIso = new Date().toISOString();
    const ownerMember: TournamentMember = {
      userId: user.id,
      username: user.username || user.name,
      name: user.name || 'Captain',
      avatar: sanitizeCompactAvatar(user.avatar) || DEFAULT_AVATAR_DATA_URI,
      chatzoLevel: Math.max(0, Number(user.chatzoLevel ?? user.level ?? 0)),
      vipLevel: Math.max(0, Number(user.vipLevel ?? 0)),
      vipTier: user.vipTier || 'none',
      tournamentPoints: 0,
      contributedPoints: 0,
      tournamentRank: 1,
      teamRole: 'Owner',
      state: user.state || teamData.state || 'India',
      joinedAt: nowIso,
    };

    const newTeamPayload = sanitizeFirestoreObject({
      id: teamId,
      name: cleanName,
      logo: String(teamData.logo || '🏆').slice(0, 480000),
      description: String(teamData.description || '').trim().slice(0, 300),
      state: String(teamData.state || user.state || 'India').slice(0, 60),
      ownerId: user.id,
      ownerName: (user.name || 'Captain').slice(0, 100),
      adminIds: [],
      members: [ownerMember],
      membersCount: 1,
      totalTournamentPoints: 0,
      totalPoints: 0,
      memberContributions: { [user.id]: 0 },
      teamRank: tournamentTeams.length + 1,
      joinPermission: teamData.joinPermission || 'Request to Join',
      status: 'approved',
      createdAt: nowIso,
      updatedAtMs: Date.now(),
    });

    setDoc(doc(db, 'tournament_teams', teamId), newTeamPayload)
      .then(() => {
        setUser((prev) => ({ ...prev, teamId, teamRole: 'Owner' }));
        updateUserProfileInFirestore(user.id, { teamId, teamRole: 'Owner' }).catch(() => {});
        showToast(`🏆 Tournament Team "${cleanName}" created!`, 'success');
      })
      .catch((err) => {
        console.error('[Tournament] Create team failed:', err);
        showToast('Could not create Tournament Team right now.', 'error');
      });

    return { success: true, teamId };
  };

  const submitTournamentTeamRequest = (data: {
    teamName: string;
    teamAvatar: string;
    state: string;
  }) => {
    if (!user?.id) return { success: false, error: 'Please sign in first.' };

    const alreadyInTeam = tournamentTeams.some(
      (t) =>
        (user.teamId && t.id === user.teamId) ||
        t.ownerId === user.id ||
        t.members.some((m) => m.userId === user.id)
    );
    if (alreadyInTeam) {
      return { success: false, error: 'You are already in a team. Leave your current team first.' };
    }

    const alreadyPending = tournamentTeamRequests.find(
      (r) => r.ownerUid === user.id && r.status === 'pending'
    );
    if (alreadyPending) {
      return {
        success: false,
        error: `Your team "${alreadyPending.teamName}" is already pending Chatzo approval.`,
      };
    }

    const cleanName = String(data.teamName || '').trim();
    if (cleanName.length < 3 || cleanName.length > 16) {
      return { success: false, error: 'Team Name must be between 3 and 16 characters.' };
    }

    const cleanLower = cleanName.toLowerCase();
    const duplicateActive = tournamentTeams.some(
      (t) => t.name.trim().toLowerCase() === cleanLower
    );
    const duplicatePending = tournamentTeamRequests.some(
      (r) => r.status === 'pending' && r.teamName.trim().toLowerCase() === cleanLower
    );
    if (duplicateActive || duplicatePending) {
      return { success: false, error: 'This Team Name is already taken. Choose a unique name.' };
    }

    const cleanState = String(data.state || '').trim().slice(0, 60);
    if (!cleanState) {
      return { success: false, error: 'Please select a State.' };
    }

    const cleanAvatar = String(data.teamAvatar || '').trim().slice(0, 480000);
    if (!cleanAvatar) {
      return { success: false, error: 'Please upload a Team Avatar DP.' };
    }

    const reqId = `tcreate_${Date.now()}_${user.id.slice(0, 8)}`.replace(/[^a-zA-Z0-9_-]/g, '');
    const nowIso = new Date().toISOString();
    const payload = sanitizeFirestoreObject({
      id: reqId,
      teamName: cleanName,
      teamNameLower: cleanLower,
      teamAvatar: cleanAvatar,
      state: cleanState,
      ownerUid: user.id,
      ownerId: String(user.uniqueId || user.id).slice(0, 32),
      ownerName: (user.name || 'Chatzo User').slice(0, 100),
      ownerAvatar: (sanitizeCompactAvatar(user.avatar) || DEFAULT_AVATAR_DATA_URI).slice(0, 2048),
      ownerChatzoLevel: Math.max(0, Number(user.chatzoLevel ?? user.level ?? 1)),
      ownerVipLevel: Math.max(0, Number(user.vipLevel ?? 0)),
      ownerTournamentPoints: Math.max(0, Number(user.tournamentPoints || 0)),
      status: 'pending',
      createdAt: nowIso,
      createdAtMs: Date.now(),
    });

    setDoc(doc(db, 'tournament_team_requests', reqId), payload)
      .then(() => {
        showToast(`Team "${cleanName}" submitted for Chatzo Approval!`, 'success');
      })
      .catch((err) => {
        console.error('[Tournament] Submit team creation request failed:', err);
        showToast('Could not submit team request right now.', 'error');
      });

    return { success: true, requestId: reqId };
  };

  const approveTournamentTeamRequest = async (requestId: string) => {
    const isMaster =
      user?.uniqueId === '78350001' ||
      user?.email?.toLowerCase().trim() === 'alimansuri7835@gmail.com';
    if (!isMaster) {
      showToast('Only Master Admin (ID 78350001) can approve tournament teams.', 'error');
      return { success: false, error: 'Master Admin required.' };
    }

    const req = tournamentTeamRequests.find((r) => r.id === requestId);
    if (!req || req.status !== 'pending') {
      return { success: false, error: 'Pending team request not found.' };
    }

    const duplicateActive = tournamentTeams.some(
      (t) => t.name.trim().toLowerCase() === req.teamName.trim().toLowerCase()
    );
    if (duplicateActive) {
      showToast('A team with this name already exists.', 'error');
      return { success: false, error: 'Duplicate team name.' };
    }

    const ownerAlreadyInTeam = tournamentTeams.find(
      (t) => t.ownerId === req.ownerUid || t.members.some((m) => m.userId === req.ownerUid)
    );
    if (ownerAlreadyInTeam) {
      showToast(`${req.ownerName} is already in team "${ownerAlreadyInTeam.name}".`, 'error');
      return { success: false, error: 'Owner already in another team.' };
    }

    const teamId = `team_${Date.now()}_${req.ownerUid.slice(0, 6)}`.replace(/[^a-zA-Z0-9_-]/g, '');
    const nowIso = new Date().toISOString();
    const leaderMember: TournamentMember = {
      userId: req.ownerUid,
      username: req.ownerName,
      name: req.ownerName,
      avatar: req.ownerAvatar || DEFAULT_AVATAR_DATA_URI,
      chatzoLevel: Math.max(0, Number(req.ownerChatzoLevel ?? 1)),
      vipLevel: Math.max(0, Number(req.ownerVipLevel ?? 0)),
      vipTier: 'none',
      tournamentPoints: 0,
      contributedPoints: 0,
      tournamentRank: 1,
      teamRole: 'Owner',
      state: req.state || 'India',
      joinedAt: nowIso,
    };

    const newTeamPayload = sanitizeFirestoreObject({
      id: teamId,
      name: req.teamName.slice(0, 80),
      logo: String(req.teamAvatar || '🏆').slice(0, 480000),
      description: '',
      state: String(req.state || 'India').slice(0, 60),
      ownerId: req.ownerUid,
      ownerName: req.ownerName.slice(0, 100),
      adminIds: [],
      members: [leaderMember],
      membersCount: 1,
      totalTournamentPoints: 0,
      totalPoints: 0,
      memberContributions: { [req.ownerUid]: 0 },
      teamRank: tournamentTeams.length + 1,
      joinPermission: 'Request to Join',
      status: 'approved',
      createdAt: nowIso,
      updatedAtMs: Date.now(),
    });

    const updatedReqPayload = sanitizeFirestoreObject({
      ...req,
      status: 'approved',
      approvedTeamId: teamId,
      reviewedByAdminId: String(user.uniqueId || '78350001'),
      reviewedAtMs: Date.now(),
    });

    try {
      await Promise.all([
        setDoc(doc(db, 'tournament_teams', teamId), newTeamPayload),
        setDoc(doc(db, 'tournament_team_requests', req.id), updatedReqPayload, { merge: true }),
        updateUserProfileInFirestore(req.ownerUid, { teamId, teamRole: 'Owner' }),
      ]);
      if (req.ownerUid === user.id) {
        setUser((prev) => ({ ...prev, teamId, teamRole: 'Owner' }));
      }
      showToast(`Approved "${req.teamName}" (Team ID: ${teamId})!`, 'success');
      return { success: true, teamId };
    } catch (err) {
      console.error('[Tournament] Approve team request failed:', err);
      showToast('Failed to approve team request.', 'error');
      return { success: false, error: 'Approval failed.' };
    }
  };

  const rejectTournamentTeamRequest = async (requestId: string, rejectionReason?: string) => {
    const isMaster =
      user?.uniqueId === '78350001' ||
      user?.email?.toLowerCase().trim() === 'alimansuri7835@gmail.com';
    if (!isMaster) {
      showToast('Only Master Admin (ID 78350001) can reject tournament teams.', 'error');
      return { success: false, error: 'Master Admin required.' };
    }

    const req = tournamentTeamRequests.find((r) => r.id === requestId);
    if (!req || req.status !== 'pending') {
      return { success: false, error: 'Pending team request not found.' };
    }

    const cleanReason = String(rejectionReason || '').trim().slice(0, 200);
    const updatedReqPayload = sanitizeFirestoreObject({
      ...req,
      status: 'rejected',
      ...(cleanReason ? { rejectionReason: cleanReason } : {}),
      reviewedByAdminId: String(user.uniqueId || '78350001'),
      reviewedAtMs: Date.now(),
    });

    try {
      await setDoc(doc(db, 'tournament_team_requests', req.id), updatedReqPayload, { merge: true });
      showToast(`Rejected "${req.teamName}".`, 'info');
      return { success: true };
    } catch (err) {
      console.error('[Tournament] Reject team request failed:', err);
      showToast('Failed to reject team request.', 'error');
      return { success: false, error: 'Rejection failed.' };
    }
  };

  const sendTournamentJoinRequest = (teamId: string) => {
    if (!user?.id) return { success: false, error: 'Please sign in first.' };
    const team = tournamentTeams.find((t) => t.id === teamId);
    if (!team) return { success: false, error: 'Tournament team not found.' };
    if (team.members.some((m) => m.userId === user.id)) {
      showToast('You are already a member of this team!', 'info');
      return { success: false, error: 'Already a member.' };
    }
    const existingActiveTeam = tournamentTeams.find(
      (t) => t.id !== teamId && (t.id === user.teamId || t.ownerId === user.id || t.members.some((m) => m.userId === user.id))
    );
    if (existingActiveTeam) {
      showToast(`Leave "${existingActiveTeam.name}" before joining another team.`, 'info');
      return { success: false, error: 'Already in another team.' };
    }
    if (team.members.length >= 50) {
      showToast('This team is currently full (50/50 members).', 'info');
      return { success: false, error: 'Team is full.' };
    }
    if (team.joinPermission === 'Invite Only') {
      showToast('This team is Invite Only.', 'info');
      return { success: false, error: 'Invite only.' };
    }
    const existingPending = tournamentJoinRequests.find(
      (r) => r.teamId === team.id && r.userId === user.id && r.status === 'pending'
    );
    if (existingPending) {
      showToast('Your join request is already pending approval.', 'info');
      return { success: false, error: 'Request pending.' };
    }

    const nowIso = new Date().toISOString();
    const reqId = `treq_${team.id}_${user.id}`.slice(0, 120);
    const reqPayload = sanitizeFirestoreObject({
      id: reqId,
      teamId: team.id,
      userId: user.id,
      userUniqueId: String(user.uniqueId || '').slice(0, 32),
      userName: (user.name || 'Chatzo User').slice(0, 100),
      userAvatar: (sanitizeCompactAvatar(user.avatar) || DEFAULT_AVATAR_DATA_URI).slice(0, 2048),
      chatzoLevel: Math.max(0, Number(user.chatzoLevel ?? user.level ?? 0)),
      vipLevel: Math.max(0, Number(user.vipLevel ?? 0)),
      tournamentPoints: Math.max(0, Number(user.tournamentPoints || 0)),
      state: (user.state || 'India').slice(0, 60),
      status: 'pending',
      createdAt: nowIso,
      createdAtMs: Date.now(),
    });
    setDoc(doc(db, 'tournament_join_requests', reqId), reqPayload)
      .then(() => {
        showToast(`Join request sent to "${team.name}"! Awaiting approval.`, 'success');
      })
      .catch((err) => {
        console.error('[Tournament] Send join request failed:', err);
        showToast('Could not send join request.', 'error');
      });
    return { success: true };
  };

  const cancelTournamentJoinRequest = (teamId: string) => {
    if (!user?.id) return;
    const req = tournamentJoinRequests.find(
      (r) => r.teamId === teamId && r.userId === user.id && r.status === 'pending'
    );
    const reqId = req?.id || `treq_${teamId}_${user.id}`.slice(0, 120);
    deleteDoc(doc(db, 'tournament_join_requests', reqId))
      .then(() => {
        showToast('Join request cancelled.', 'info');
      })
      .catch((err) => {
        console.error('[Tournament] Cancel join request failed:', err);
        showToast('Could not cancel join request.', 'error');
      });
  };

  const acceptJoinRequest = (requestId: string) => {
    const req = tournamentJoinRequests.find((r) => r.id === requestId);
    if (!req || !user?.id) return;
    const team = tournamentTeams.find((t) => t.id === req.teamId);
    if (!team) return;

    if (team.ownerId !== user.id && !team.adminIds.includes(user.id)) {
      showToast('Only the Team Leader or Co-Leader can approve requests.', 'error');
      return;
    }

    const alreadyIn = team.members.some((m) => m.userId === req.userId);
    if (!alreadyIn && team.members.length >= 50) {
      showToast('Team is full (50/50 members). Cannot approve more members.', 'error');
      return;
    }

    const requesterInOtherTeam = tournamentTeams.find(
      (t) =>
        t.id !== team.id &&
        (t.ownerId === req.userId || t.members.some((m) => m.userId === req.userId))
    );
    if (requesterInOtherTeam) {
      deleteDoc(doc(db, 'tournament_join_requests', requestId)).catch(() => {});
      showToast(`${req.userName} is already in another team. Request cleared.`, 'info');
      return;
    }

    const nextMember: TournamentMember = {
      userId: req.userId,
      username: req.userName,
      name: req.userName,
      avatar: req.userAvatar || DEFAULT_AVATAR_DATA_URI,
      chatzoLevel: Math.max(0, Number(req.chatzoLevel || 1)),
      vipLevel: Math.max(0, Number(req.vipLevel || 0)),
      vipTier: 'none',
      tournamentPoints: 0,
      contributedPoints: 0,
      tournamentRank: team.members.length + 1,
      teamRole: 'Member',
      state: req.state || 'India',
      joinedAt: new Date().toISOString(),
    };
    const updatedMembers = alreadyIn ? team.members : [...team.members, nextMember];
    const preservedTotalPoints = Math.max(
      0,
      Math.floor(Math.max(Number(team.totalTournamentPoints || 0), Number(team.totalPoints || 0)))
    );

    Promise.all([
      setDoc(
        doc(db, 'tournament_teams', team.id),
        sanitizeFirestoreObject({
          ...team,
          members: updatedMembers,
          membersCount: updatedMembers.length,
          totalTournamentPoints: preservedTotalPoints,
          totalPoints: preservedTotalPoints,
          updatedAtMs: Date.now(),
        }),
        { merge: true }
      ),
      deleteDoc(doc(db, 'tournament_join_requests', requestId)),
      updateUserProfileInFirestore(req.userId, { teamId: team.id, teamRole: 'Member' }),
    ])
      .then(() => showToast(`${req.userName} approved and added to ${team.name}!`, 'success'))
      .catch((err) => {
        console.error('[Tournament] Accept join request failed:', err);
        showToast('Failed to approve join request.', 'error');
      });
  };

  const rejectJoinRequest = (requestId: string) => {
    const req = tournamentJoinRequests.find((r) => r.id === requestId);
    if (!req || !user?.id) return;
    const team = tournamentTeams.find((t) => t.id === req.teamId);
    if (!team || (team.ownerId !== user.id && !team.adminIds.includes(user.id))) {
      showToast('Only the Team Leader or Co-Leader can reject requests.', 'error');
      return;
    }
    deleteDoc(doc(db, 'tournament_join_requests', requestId))
      .then(() => showToast(`Rejected ${req.userName}'s join request.`, 'info'))
      .catch((err) => {
        console.error('[Tournament] Reject join request failed:', err);
        showToast('Could not reject join request.', 'error');
      });
  };

  const promoteToAdmin = (teamId: string, memberUserId: string) => {
    const team = tournamentTeams.find((t) => t.id === teamId);
    if (!team || team.ownerId !== user.id) return;
    const nextAdmins = team.adminIds.includes(memberUserId)
      ? team.adminIds
      : [...team.adminIds, memberUserId];
    const nextMembers = team.members.map((m) =>
      m.userId === memberUserId ? { ...m, teamRole: 'Admin' as const } : m
    );
    setDoc(
      doc(db, 'tournament_teams', team.id),
      sanitizeFirestoreObject({ ...team, adminIds: nextAdmins, members: nextMembers, updatedAtMs: Date.now() }),
      { merge: true }
    )
      .then(() => {
        updateUserProfileInFirestore(memberUserId, { teamRole: 'Admin' }).catch(() => {});
        showToast('Member appointed as Co-Leader!', 'success');
      })
      .catch(() => {});
  };

  const demoteAdmin = (teamId: string, memberUserId: string) => {
    const team = tournamentTeams.find((t) => t.id === teamId);
    if (!team || team.ownerId !== user.id) return;
    const nextAdmins = team.adminIds.filter((id) => id !== memberUserId);
    const nextMembers = team.members.map((m) =>
      m.userId === memberUserId ? { ...m, teamRole: 'Member' as const } : m
    );
    setDoc(
      doc(db, 'tournament_teams', team.id),
      sanitizeFirestoreObject({ ...team, adminIds: nextAdmins, members: nextMembers, updatedAtMs: Date.now() }),
      { merge: true }
    )
      .then(() => {
        updateUserProfileInFirestore(memberUserId, { teamRole: 'Member' }).catch(() => {});
        showToast('Co-Leader changed to Member.', 'info');
      })
      .catch(() => {});
  };

  const removeTeamMember = (teamId: string, memberUserId: string) => {
    const team = tournamentTeams.find((t) => t.id === teamId);
    if (!team || !user?.id) return;
    const isOwner = team.ownerId === user.id;
    const isAdmin = team.adminIds.includes(user.id);
    const isTargetOwner = team.ownerId === memberUserId;
    const isTargetAdmin = team.adminIds.includes(memberUserId);
    if (!((isOwner && !isTargetOwner) || (isAdmin && !isTargetOwner && !isTargetAdmin))) {
      showToast('You do not have permission to remove this member.', 'error');
      return;
    }
    const nextMembers = team.members.filter((m) => m.userId !== memberUserId);
    const nextAdmins = team.adminIds.filter((id) => id !== memberUserId);
    // Preserve the team's previously earned totalPoints intact when a member is removed
    const preservedTotalPoints = Math.max(
      0,
      Math.floor(Math.max(Number(team.totalTournamentPoints || 0), Number(team.totalPoints || 0)))
    );
    setDoc(
      doc(db, 'tournament_teams', team.id),
      sanitizeFirestoreObject({
        ...team,
        members: nextMembers,
        adminIds: nextAdmins,
        membersCount: nextMembers.length,
        totalTournamentPoints: preservedTotalPoints,
        totalPoints: preservedTotalPoints,
        updatedAtMs: Date.now(),
      }),
      { merge: true }
    )
      .then(() => {
        updateUserProfileInFirestore(memberUserId, { teamId: '', teamRole: '' as any }).catch(() => {});
        showToast('Member removed from team.', 'info');
      })
      .catch(() => showToast('Failed to remove member.', 'error'));
  };

  const transferTeamOwnership = (
    teamId: string,
    newOwnerUserId: string,
    leaveAfterTransfer = false
  ) => {
    const team = tournamentTeams.find((t) => t.id === teamId);
    if (!team || !user?.id) return;
    if (team.ownerId !== user.id) {
      showToast('Only the Team Leader can transfer ownership.', 'error');
      return;
    }
    const nextOwner = team.members.find(
      (m) => m.userId === newOwnerUserId && m.userId !== user.id
    );
    if (!nextOwner) {
      showToast('Please select a valid team member to transfer ownership to.', 'error');
      return;
    }

    const updatedMembers = team.members
      .filter((m) => !(leaveAfterTransfer && m.userId === user.id))
      .map((m) => {
        if (m.userId === newOwnerUserId) return { ...m, teamRole: 'Owner' as const };
        if (m.userId === user.id) return { ...m, teamRole: 'Member' as const };
        return m;
      });
    const updatedAdmins = team.adminIds.filter(
      (id) => id !== newOwnerUserId && !(leaveAfterTransfer && id === user.id)
    );
    // Preserve the team's previously earned totalPoints intact on ownership transfer / leave
    const preservedTotalPoints = Math.max(
      0,
      Math.floor(Math.max(Number(team.totalTournamentPoints || 0), Number(team.totalPoints || 0)))
    );

    const tasks: Promise<any>[] = [
      setDoc(
        doc(db, 'tournament_teams', team.id),
        sanitizeFirestoreObject({
          ...team,
          ownerId: nextOwner.userId,
          ownerName: (nextOwner.name || 'Leader').slice(0, 100),
          adminIds: updatedAdmins,
          members: updatedMembers,
          membersCount: updatedMembers.length,
          totalTournamentPoints: preservedTotalPoints,
          totalPoints: preservedTotalPoints,
          updatedAtMs: Date.now(),
        }),
        { merge: true }
      ),
      updateUserProfileInFirestore(nextOwner.userId, { teamId: team.id, teamRole: 'Owner' }),
    ];

    if (leaveAfterTransfer) {
      tasks.push(updateUserProfileInFirestore(user.id, { teamId: '', teamRole: '' as any }));
    } else {
      tasks.push(updateUserProfileInFirestore(user.id, { teamRole: 'Member' }));
    }

    Promise.all(tasks)
      .then(() => {
        if (leaveAfterTransfer) {
          setUser((prev) => ({ ...prev, teamId: '', teamRole: undefined }));
          showToast(`Ownership transferred to ${nextOwner.name}. You left "${team.name}".`, 'info');
        } else {
          setUser((prev) => ({ ...prev, teamRole: 'Member' }));
          showToast(`Ownership transferred to ${nextOwner.name}!`, 'success');
        }
      })
      .catch((err) => {
        console.error('[Tournament] Transfer ownership failed:', err);
        showToast('Could not transfer ownership right now.', 'error');
      });
  };

  const leaveTeam = (teamId: string) => {
    const team = tournamentTeams.find((t) => t.id === teamId);
    if (!team || !user?.id) return;
    if (team.ownerId === user.id) {
      const otherMembers = team.members.filter((m) => m.userId !== user.id);
      if (otherMembers.length > 0) {
        showToast('Transfer team ownership to another member before leaving.', 'info');
        return;
      }
      deleteDoc(doc(db, 'tournament_teams', team.id))
        .then(() => {
          setUser((prev) => ({ ...prev, teamId: '', teamRole: undefined }));
          updateUserProfileInFirestore(user.id, { teamId: '', teamRole: '' as any }).catch(() => {});
          showToast(`Disbanded "${team.name}".`, 'info');
        })
        .catch(() => showToast('Failed to disband team.', 'error'));
      return;
    }
    const nextMembers = team.members.filter((m) => m.userId !== user.id);
    const nextAdmins = team.adminIds.filter((id) => id !== user.id);
    // Keep the team's previously earned totalPoints intact when a member leaves
    const preservedTotalPoints = Math.max(
      0,
      Math.floor(Math.max(Number(team.totalTournamentPoints || 0), Number(team.totalPoints || 0)))
    );
    setDoc(
      doc(db, 'tournament_teams', team.id),
      sanitizeFirestoreObject({
        ...team,
        members: nextMembers,
        adminIds: nextAdmins,
        membersCount: nextMembers.length,
        totalTournamentPoints: preservedTotalPoints,
        totalPoints: preservedTotalPoints,
        updatedAtMs: Date.now(),
      }),
      { merge: true }
    )
      .then(() => {
        setUser((prev) => ({ ...prev, teamId: '', teamRole: undefined }));
        updateUserProfileInFirestore(user.id, { teamId: '', teamRole: '' as any }).catch(() => {});
        showToast(`Left Tournament Team "${team.name}".`, 'info');
      })
      .catch(() => showToast('Failed to leave team.', 'error'));
  };

  const updateTeamSettings = (teamId: string, updates: Partial<TournamentTeam>) => {
    const team = tournamentTeams.find((t) => t.id === teamId);
    if (!team || !user?.id) return;
    if (team.ownerId !== user.id && !team.adminIds.includes(user.id)) {
      showToast('Only the Team Leader or Co-Leader can update settings.', 'error');
      return;
    }
    setDoc(
      doc(db, 'tournament_teams', team.id),
      sanitizeFirestoreObject({
        ...team,
        ...updates,
        id: team.id,
        ownerId: team.ownerId,
        updatedAtMs: Date.now(),
      }),
      { merge: true }
    )
      .then(() => showToast('Team settings updated!', 'success'))
      .catch(() => showToast('Failed to update team settings.', 'error'));
  };

  const sendTournamentContribution = (points: number, giftTitle?: string) => {
    if (!user?.id || points <= 0) return;
    const nextUserPoints = Math.max(0, Number(user.tournamentPoints || 0)) + points;
    setUser((prev) => ({ ...prev, tournamentPoints: nextUserPoints }));

    const myTeam = tournamentTeams.find(
      (t) =>
        t.id === user.teamId ||
        t.ownerId === user.id ||
        t.members.some((m) => m.userId === user.id)
    );
    if (myTeam) {
      creditTournamentTeamPointsAtomic(myTeam.id, user.id, points).catch(() => {});
    } else {
      updateUserProfileInFirestore(user.id, { tournamentPoints: nextUserPoints }).catch(() => {});
    }
    showToast(
      `🏆 +${points.toLocaleString()} Tournament Pts${giftTitle ? ` from ${giftTitle}` : ''}!`,
      'success'
    );
  };

  const setUserTestLevel = () => {};
  const saluteVipUser = () => {};
  const boostUserVipStats = () => {};

  const openSendLuckyBagModal = () => setIsLuckyBagModalOpen(true);
  const openClaimLuckyBagModal = () => setIsLuckyBagModalOpen(true);
  const sendLuckyBag = () => true;
  const grabLuckyBagCoins = () => 0;
  const dismissLuckyBagEvent = () => setActiveLuckyBagEvent(null);

  return (
    <AppContext.Provider
      value={{
        user,
        isAuthenticated,
        isAuthLoading,
        authError,
        logout,
        updateUser,
        updateVipSubscription,
        loginWithGoogleProvider,
        portalMode,
        setPortalMode,
        togglePortalMode,
        isModeGuideOpen,
        setIsModeGuideOpen,
        currentScreen,
        mainTab,
        setCurrentScreen,
        setMainTab,
        navigateBack,
        isBottomNavVisible,
        rooms,
        activeRoom,
        setActiveRoom,
        isRoomMinimized,
        setIsRoomMinimized,
        minimizeRoom,
        expandRoom,
        enterRoom,
        leaveRoom,
        mySeatIndex,
        takeSeat,
        switchSeat,
        leaveSeat,
        isMicOn,
        isLocalStreamPublishing,
        isSpeakerOn,
        localStream,
        remoteStreams,
        activeRemotePeers,
        peerLatencies,
        remoteVoiceStates,
        localSoundLevel,
        isVoicePlaybackBlocked,
        markSeatExplicitlyVacated,
        unlockAllRoomAudio,
        micPermissionStatus,
        micPermissionError,
        clearMicPermissionError,
        toggleMic,
        toggleSpeaker,
        roomMessages,
        sendRoomMessage,
        sendOfficialAdminMessage,
        sendRoomAnimatedEmoji,
        emojiMode,
        setEmojiMode,
        activeSeatEmojis,
        triggerSeatEmoji,
        dismissSeatEmoji,
        activeFloatingEmoji,
        dismissFloatingEmoji,
        sendGift,
        previewGift,
        dismissGiftAnimation,
        activeGiftAnimation,
        liveGifts,
        giftCategories,
        activeGlobalGiftBroadcast,
        triggerGlobalGiftBroadcast,
        dismissGlobalGiftBroadcast,
        activeGlobalChestBroadcast,
        chestOpenHistory24h,
        dismissGlobalChestBroadcast,
        activeGlobalRelationshipCelebration,
        triggerGlobalRelationshipCelebration,
        dismissGlobalRelationshipCelebration,
        claimRoomChestDiamonds,
        enterRoomFromChestBroadcast,
        resetRoomChestCycle,
        activeVipEntrance,
        activeVipAnnouncement,
        activeQueuedEntry,
        triggerVipEntrance,
        dismissVipEntrance,
        dismissVipAnnouncement,
        advanceEntryQueue,
        createGift,
        addMultipleGifts,
        restorePresetGifts,
        updateGiftNameSetting,
        updateAllGiftNameSettings,
        updateGift,
        deleteGift,
        clearAllGiftsFromSendGifting,
        duplicateGift,
        toggleGiftActive,
        createGiftCategory,
        updateGiftCategory,
        deleteGiftCategory,
        triggerFullScreenGiftOverlay,
        activeRocketEvent,
        launchRocket,
        claimRocketDiamonds,
        dismissRocketEvent,
        isRocketModalOpen,
        setIsRocketModalOpen,
        globalRocketLeaderboard,
        globalRocketNotifications,
        dismissGlobalRocketNotification,
        isRocketStoryboardOpen,
        setIsRocketStoryboardOpen,
        isRocketFutureOpen,
        setIsRocketFutureOpen,
        rocketFuelPercent,
        setRocketFuelPercent,
        addRocketFuel,
        rocketGiftingCoins,
        addRocketGiftingCoins,
        topRocketSender,
        activeRocketTier,
        nextRocketTierTarget,
        rocketPoints,
        rocketLevel,
        rocketRank,
        roomRocketPoints,
        rocketLeaderboard,
        rocketRecords,
        rocketBroadcast,
        dismissRocketBroadcast,
        sendRocketContribution,
        cpLevel,
        cpPoints,
        cpDays,
        cpPartnerName,
        cpPartnerAvatar,
        equippedCpFrame,
        equippedCpEffect,
        ownedCpItemIds,
        activeCpAnimation,
        dismissCpAnimation,
        triggerCpEffect,
        sendCpGift,
        buyCpStoreItem,
        equipCpItem,
        isCpProfileOpen,
        setIsCpProfileOpen,
        isCpStoreOpen,
        setIsCpStoreOpen,
        isCpGiftModalOpen,
        setIsCpGiftModalOpen,
        setRoomSeatCapacity,
        setRoomBackgroundTemplate,
        toggleSeatLock,
        toggleSeatMute,
        kickFromSeat,
        clearRoomChat,
        setRoomTheme,
        pinRoomMessage,
        unpinRoomMessage,
        muteRoomUser,
        unmuteRoomUser,
        banUserFromRoom,
        isCharismaCounterOn,
        setRoomCharismaCounterMode,
        resetRoomCharismaCounter,
        followedRoomIds,
        followRoom,
        unfollowRoom,
        isRoomFollowed,
        takeFirstAvailableSeat,
        addRoomExp,
        claimRoomTask,
        updateRoomTaskProgress,
        isRoomDetailOpen,
        setIsRoomDetailOpen,
        isAvatarCustomizationOpen,
        setIsAvatarCustomizationOpen,
        updateChatroomName,
        tracks,
        currentTrack: tracks[currentTrackIndex] || tracks[0] || defaultEmptyTrack,
        currentTrackIndex,
        isMusicPlaying,
        musicProgress,
        musicCurrentTime,
        musicDuration,
        musicVolume,
        musicError,
        isMusicPlayerOpen,
        setIsMusicPlayerOpen,
        isMusicMinimized,
        setIsMusicMinimized,
        playTrack,
        pauseTrack,
        toggleMusic,
        nextTrack,
        prevTrack,
        seekMusic,
        seekDelta,
        setMusicVolume,
        addTrack,
        addAllTracks,
        removeTrack,
        clearAllTracks,
        viewingUser,
        openUserProfile,
        followingIds,
        followersOfUserIds,
        unseenFollowerIds,
        unseenFollowersCount,
        markFollowersAsSeen,
        friendIds,
        blockedUserIds,
        roomBlockedUserIds,
        followUser,
        unfollowUser,
        addFriend,
        isFollowingUser,
        isUserFollowingMe,
        isMutualFollow,
        toggleFollowBack,
        blockUser,
        unblockUser,
        reportUser,
        userReports,
        walletTransactions,
        addCoins,
        buyDiamonds,
        withdrawEarnings,
        vipLevelUpData,
        dismissVipLevelUp,
        isVipPrivilegeCenterOpen,
        setIsVipPrivilegeCenterOpen,
        openVipPrivilegeCenter,
        rechargeCustomVipAmount,
        setUserVipLevelDirect,
        conversations,
        setConversations,
        activeConversation,
        openConversation,
        closeConversation,
        sendDirectMessage,
        sendPrivateMessage,
        startDirectChatWithUser,
        enterUserChatroom,
        markNotificationAsRead,
        simulateIncomingChatroomMessage,
        notifications,
        officialBroadcasts: inboxOfficialBroadcasts,
        unreadOfficialBroadcastCount,
        activeOfficialBanner,
        dismissOfficialBanner,
        markOfficialBroadcastsAsRead,
        totalUnreadCount,
        isCreateRoomOpen,
        setIsCreateRoomOpen,
        pendingLockedRoom,
        setPendingLockedRoom,
        createPartyRoom,
        isAuthModalOpen,
        setIsAuthModalOpen,
        isInstallApkOpen,
        setIsInstallApkOpen,
        isProfileOnboardingOpen,
        setIsProfileOnboardingOpen,
        isVoiceTestOpen,
        setIsVoiceTestOpen,
        pendingTeamInvites,
        isJoinTeamModalOpen,
        joinTeamModalInitialRef,
        isFirstLoginRefPrompt,
        openJoinTeamModal,
        closeJoinTeamModal,
        showToast,
        toast,
        levelUpEvent,
        dismissLevelUpEvent,
        levelUpToast,
        dismissLevelUpToast,
        addExp,
        dailyMissions,
        dailyStreak,
        isDailyMissionsOpen,
        setIsDailyMissionsOpen,
        claimMissionReward,
        claimDailyStreakReward,
        claimRetentionChest,
        isRetentionChestClaimed,
        unclaimedMissionsCount,
        completedMissionsCount,
        updateMissionProgress,
        isSeatCharismaVisible: isCharismaCounterOn,
        toggleSeatCharismaVisible: () => {
          setRoomCharismaCounterMode(!isCharismaCounterOn);
        },
        resetRoomSeatCharisma: () => {
          resetRoomCharismaCounter();
        },
        spendCoins,
        awardGameWin,
        tournamentSeason,
        updateTournamentLiveConfig,
        tournamentTeams,
        tournamentTeamRequests,
        tournamentPlayerRankings,
        tournamentJoinRequests,
        createTournamentTeam,
        submitTournamentTeamRequest,
        approveTournamentTeamRequest,
        rejectTournamentTeamRequest,
        sendTournamentJoinRequest,
        cancelTournamentJoinRequest,
        acceptJoinRequest,
        rejectJoinRequest,
        promoteToAdmin,
        demoteAdmin,
        removeTeamMember,
        transferTeamOwnership,
        leaveTeam,
        updateTeamSettings,
        sendTournamentContribution,
        setUserTestLevel,
        vipLeaderboard,
        saluteVipUser,
        boostUserVipStats,
        activeLuckyBagEvent,
        latestLuckyBagGrab,
        setLatestLuckyBagGrab,
        isLuckyBagModalOpen,
        setIsLuckyBagModalOpen,
        luckyBagModalMode,
        setLuckyBagModalMode,
        openSendLuckyBagModal,
        openClaimLuckyBagModal,
        sendLuckyBag,
        grabLuckyBagCoins,
        dismissLuckyBagEvent,
        isPickMeMode,
        togglePickMeMode,
        setPickMeMode,
        activePickMeRound,
        pickMeSettings,
        updatePickMeSettings,
        startPickMeRound,
        sendPickMeSelection,
        acceptPickMe,
        rejectPickMe,
        cancelPickMeSelection,
        announcePickMe,
        endPickMeRound,
        newPickMeRound,
        pendingPickReceived,
        dismissPendingPickReceived,
        roomFollowers,
        roomAdmins,
        assignRoomAdmin,
        removeRoomAdmin,
        isUserRoomAdmin,
        activeMatchAnnouncement,
        dismissMatchAnnouncement,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};