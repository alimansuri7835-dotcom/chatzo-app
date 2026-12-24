import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  collection,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import {
  useApp,
  serializeUserForSeat,
  buildFirestoreSeatSlot,
  syncRoomSeatDocs,
  sanitizeCharismaContributors,
} from '../../context/AppContext';
import {
  subscribeToRtdbRoomPresence,
  updateRtdbRoomMemberHeartbeat,
  registerRtdbRoomMemberPresence,
  RtdbRoomPresenceSnapshot,
} from '../../services/rtdbRoomService';
import {
  ROOM_PRESENCE_HEARTBEAT_MS,
  ROOM_PRESENCE_STALE_THRESHOLD_MS,
  isRoomMemberPresenceActive,
} from '../../utils/presenceHelper';
import { User, Seat, Room, ManagedGift } from '../../types';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { OfficialRoleTagBadge } from '../common/RoleTagBadge';
import {
  TournamentTeamTagBadge,
  resolveLiveUserTournamentTeam,
} from '../tournament/TeamBadge';
import { AVATAR_BADGES_CATALOG } from '../../data/avatarCustomizationData';
import { INITIAL_BAG_ITEMS } from '../../data/bagItems';
import { EntryOverlay } from './EntryOverlay';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Gift,
  Share2,
  Power,
  Lock,
  Send,
  X,
  Sparkles,
  LayoutGrid,
  Mail,
  MessageSquare,
  LogOut,
  Minimize2,
  Heart,
  Users,
  Smile,
  RefreshCw,
  Check,
  Crown,
  Rocket,
  Shield,
  ShieldAlert,
  Pin,
  ChevronUp,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  Compass,
  Gamepad2,
  Palette,
  Radio,
  Music,
  Pencil,
} from 'lucide-react';
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion';
import { RoomToolsModal, ToolTab } from './RoomToolsModal';
import { RoomManagementModal } from './RoomManagementModal';
import { RoomSettingsModal } from './RoomSettingsModal';
import { RoomPasswordUnlockModal } from './RoomPasswordUnlockModal';
import { RoomQuickSwitcherModal } from './RoomQuickSwitcherModal';
import { RoomCoinGamesModal } from './RoomCoinGamesModal';
import { RoomGameHubModal, FunGameId } from './RoomGameHubModal';
import { LudoChatRoomView } from './LudoChatRoomView';
import {
  RoyalLudoLiveSession,
  getAllowedColorsForFormat,
  getExpectedPlayerCount,
  subscribeRoomLudoSession,
  openOrJoinRoomLudoSession,
  closeRoomLudoSession,
} from '../../services/ludoLiveService';
import { Lucky7DiceGame } from './games/Lucky7DiceGame';
import { BubbleShooterGameModal, RoomSeat } from './games/BubbleShooterGameModal';
import {
  BubbleShooterLiveState,
  BubbleShooterMode,
  subscribeBubbleShooterGame,
  openOrStartBubbleShooterMatch,
  startBubbleShooterMatch,
  joinBubbleShooterOpponent,
  closeBubbleShooterMatch,
} from '../../services/bubbleShooterLiveService';
import { SheepFightGameModal } from './games/SheepFightGameModal';
import {
  SheepFightLiveMatch,
  subscribeRoomSheepFightGame,
  closeRoomSheepFightMatch,
} from '../../services/sheepFightService';
import { RechargeModal } from '../wallet/RechargeModal';
import { GiftModal } from './GiftModal';
import { UniversalGiftPlayer } from '../common/UniversalGiftPlayer';
import { RocketFutureModal } from '../rocket/RocketFutureModal';
import { ReportUserModal } from './ReportUserModal';
import { RoomMusicPlayer, SkyBlueMusicNoteIcon } from '../music/RoomMusicPlayer';
import { useRoomMusic } from '../../hooks/useRoomMusic';
import { RoomChatBubble, VipRankBadgePill } from './RoomChat';
import { RoomDetailModal } from './RoomDetailModal';
import { RoomTasksModal } from './RoomTasksModal';
import { RoomChestModal } from './RoomChestModal';
import { RoomChestOpenOverlay } from './RoomChestOpenOverlay';
import {
  ChestBoxTierNumber,
  normalizeChestState,
  getNextChestTier,
  getBoxProgress,
  getClaimableChestTiersForUser,
  getChestTierConfig,
  formatChestOpenCountdownMMSS,
  hasChestCycleExpired,
} from '../../utils/chestBoxConfig';
import { InviteUserModal } from './InviteUserModal';
import { SeatAdminActionModal } from './SeatAdminActionModal';
import { SeatUserInvitePickerModal } from './SeatUserInvitePickerModal';
import { SeatInvitationDialog } from './SeatInvitationDialog';
import { UserProfileSheet } from './UserProfileSheet';
import { AvatarCustomizationModal } from '../profile/AvatarCustomizationModal';
import { BirthdayPartyApplyModal, BirthdayPartyDetails } from './BirthdayPartyApplyModal';
import { BirthdayPartyRoom } from './BirthdayPartyRoom';
import { OfficialOfficeHelpdeskModal } from './OfficialOfficeHelpdeskModal';
import { OfficialAdminsModal } from './OfficialAdminsModal';
import {
  LiveEventCampaign,
  subscribeToLiveEventCampaigns,
  isLiveEventActiveNow,
} from '../../services/liveEventCampaignService';
import { DynamicEventCenterModal } from '../events/DynamicEventCenterModal';
import { chatzoOfficialAdmins, HelpdeskTopic, OFFICIAL_HELPDESK_TOPICS } from '../../data/officialOfficeData';
import {
  CHATZO_OFFICIAL_MAIN_ADMIN_ID,
  CHATZO_OFFICIAL_SEAT_COUNT,
  isChatzoOfficialChatroom,
  isMainOfficialRoomAdmin,
  isAppointedOfficialRoomAdmin,
  isRoomAdminMemberMatch,
  canRoomAdminPlayMusic,
  extractRoomAdminEntryIds,
} from '../../config/officialChatroom';
import { getRoomDp } from '../../data/mockData';
import { RoomLevelBadge, RoomLevelEmblem } from '../common/RoomLevelBadge';
import {
  calculateRoomLevelProgress,
  clampRoomLevel,
  getRoomLevelConfig,
  getSafeRoomPoints,
} from '../../config/roomLevels';
import { evaluateRoomDailyTasks, recordRoomActiveMinute } from '../../services/roomLevelService';
import { RoomDailyContributorsModal } from './RoomDailyContributorsModal';
import { soundEngine } from '../../utils/soundEffects';
import { filterAndCapRoomMessages } from '../../utils/roomMessageLifecycle';
import { VipEntranceOverlay } from './VipEntranceOverlay';
import { BigAnimatedEmoji } from './BigAnimatedEmoji';
import { BigEmojiDrawer } from './BigEmojiDrawer';
import { BigEmojiFloatOverlay } from './BigEmojiFloatOverlay';
import {
  SeatEmojiBubble,
  SeatKissFlightLayer,
  SeatTravelingEmojiLayer,
  SeatQuickEmojiMenu,
} from './SeatEmojiOverlay';
import {
  StageFloatingReactionsLayer,
  TransientFloatingReaction,
  QuickReactionItemDef,
} from './QuickReactionStageOverlay';
import { RoomMessageSlot, ChatSlotPanelMode } from './RoomMessageSlot';
import { RoomInboxModal } from './RoomInboxModal';
import { RoomOnlineUsersModal, RoomOnlineMember } from './RoomOnlineUsersModal';
import { ANIMATED_EMOJIS, getAnimatedEmojiFallbackUrl } from '../../data/animatedEmojis';
import { AvatarWithFrame, isUserSuperAdmin } from '../common/AvatarWithFrame';
import { SpeakingWaveformBars } from '../common/SpeakingWaveform';
import { useVoiceActivity } from '../../hooks/useVoiceActivity';
import { voiceAudioMixer } from '../../utils/voiceAudioMixer';
import {
  useSeatVoiceState,
  useAllRemoteVoiceStates,
  useLocalVoiceLevel,
  publishLocalMicAnalyser,
  hasAnyRemoteVoiceStateKey,
} from '../../utils/voiceLevelStore';
import {
  PickMeSeatBadge,
  PickMeMatchOverlay,
  PickMeMutualWaitBanner,
  PickMeRightEdgeDrawer,
} from './pickme';
import { SeatGiftFlightLayer } from './SeatGiftFlightLayer';
import { GiftVisualIcon } from './GiftVisualIcon';
import { RoomCustomizationShopModal } from './RoomCustomizationShopModal';
import { VipAvatarGlowFrame } from './VipAvatarGlowFrame';
import { VipGlowStudioModal } from './VipGlowStudioModal';
import { isCustomPhotoWallpaper } from '../../data/roomBackgroundsData';
import {
  getRoomRenderSeatCount,
  isSeatMatchingUser,
  resolveSeatIdentity,
  sanitizeIdToken,
} from '../../utils/seatSyncHelper';
import { AdjacentSeatRelationshipLink } from './AdjacentSeatRelationshipLink';
import { ChatzoModuleGuard } from '../../utils/chatzoStabilityGuard';

// Armchair / Sofa Icon matching the reference image seats
const SofaIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6 text-[#94A3B8]' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M6.5 6A2.5 2.5 0 0 1 9 3.5h6A2.5 2.5 0 0 1 17.5 6v4h.5a2.5 2.5 0 0 1 2.5 2.5v3.5a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 16V12.5A2.5 2.5 0 0 1 6 10h.5V6zm2 0v4h7V6a1 1 0 0 0-1-1H9.5a1 1 0 0 0-1 1zm-3 6.5V16h13v-3.5a1 1 0 0 0-1-1H6.5a1 1 0 0 0-1 1zm.5 5.5v1.5a1 1 0 0 0 2 0V18H6zm10 0v1.5a1 1 0 0 0 2 0V18h-2z" />
  </svg>
);

// Soft airy pastel sky & lavender stage background (Chatzo Fresh Light) or custom photo wallpaper
const ScenicNightBackground: React.FC<{ customWallpaper?: string; themeId?: string }> = React.memo(({
  customWallpaper,
  themeId,
}) => {
  const [wallpaperLoadError, setWallpaperLoadError] = useState(false);

  useEffect(() => {
    setWallpaperLoadError(false);
  }, [customWallpaper]);

  const showPhotoWallpaper = !wallpaperLoadError && isCustomPhotoWallpaper(customWallpaper);
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden select-none z-0">
      {showPhotoWallpaper ? (
        <>
          <img
            src={customWallpaper}
            alt=""
            onError={() => setWallpaperLoadError(true)}
            className="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/45 via-slate-950/15 to-slate-950/65" />
        </>
      ) : (
      <>
        {/* Base Soft Airy Pastel Sky & Lavender Stage */}
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(180deg, #F1F5F9 0%, #EEF2FF 52%, #ECFEFF 100%)',
          }}
        />

        {/* Soft Pastel Ambient Mist Orbs (radial-gradient avoids GPU blur-3xl overhead) */}
        <div
          className="absolute -top-12 -left-16 w-80 h-80 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(199,210,254,0.45) 0%, transparent 70%)' }}
        />
        <div
          className="absolute top-1/4 -right-16 w-96 h-96 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(221,214,254,0.4) 0%, transparent 70%)' }}
        />
        <div
          className="absolute bottom-1/4 left-1/6 w-80 h-80 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(186,230,253,0.45) 0%, transparent 70%)' }}
        />

        {/* Soft Pastel Ringed Celestial Accent */}
        <div className="absolute top-[18%] right-[4%] sm:right-[10%] pointer-events-none select-none opacity-65">
          <svg width="210" height="145" viewBox="0 0 230 160" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <radialGradient id="pastelSphere" cx="35%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="45%" stopColor="#E0E7FF" />
                <stop offset="85%" stopColor="#C7D2FE" />
                <stop offset="100%" stopColor="#A5B4FC" />
              </radialGradient>
              <linearGradient id="pastelRing" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#C7D2FE" stopOpacity="0.15" />
                <stop offset="35%" stopColor="#A5B4FC" stopOpacity="0.65" />
                <stop offset="65%" stopColor="#DDD6FE" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.15" />
              </linearGradient>
            </defs>
            <ellipse cx="115" cy="80" rx="96" ry="24" stroke="url(#pastelRing)" strokeWidth="12" transform="rotate(-22 115 80)" opacity="0.65" />
            <circle cx="115" cy="80" r="44" fill="url(#pastelSphere)" />
            <path d="M 24 112 A 96 24 0 0 0 206 48" stroke="url(#pastelRing)" strokeWidth="12" transform="rotate(-22 115 80)" strokeLinecap="round" />
          </svg>
        </div>

        {/* Soft Rolling Pastel Horizon Waves */}
        <svg
          className="absolute bottom-0 left-0 right-0 w-full h-[360px] pointer-events-none opacity-80"
          viewBox="0 0 400 360"
          preserveAspectRatio="none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="pastelRidge1" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#E0E7FF" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id="pastelRidge2" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#EDE9FE" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0.95" />
            </linearGradient>
          </defs>
          <path d="M 0 200 Q 95 160 195 188 T 400 172 L 400 360 L 0 360 Z" fill="url(#pastelRidge1)" />
          <path d="M 0 255 Q 115 225 220 248 T 400 232 L 400 360 L 0 360 Z" fill="url(#pastelRidge2)" />
        </svg>
      </>
    )}

    {/* Theme-Specific Ambient Pastel Effects (only when no photo wallpaper is active) */}
    {!showPhotoWallpaper && (themeId === 'cyber-grid' || themeId === 'cyber-neon') && (
      <>
        <div
          className="absolute top-0 right-0 w-80 h-80 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(103,232,249,0.28) 0%, transparent 70%)' }}
        />
        <div
          className="absolute bottom-1/4 left-0 w-80 h-80 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(165,180,252,0.28) 0%, transparent 70%)' }}
        />
        <div className="absolute bottom-0 inset-x-0 h-44 bg-gradient-to-t from-cyan-200/25 via-transparent to-transparent flex flex-col justify-end">
          <div className="w-full h-px bg-cyan-400/40 mb-3" />
          <div className="w-full h-px bg-indigo-400/35 mb-6" />
          <div className="w-full h-px bg-cyan-400/20 mb-9" />
        </div>
      </>
    )}

    {!showPhotoWallpaper && themeId === 'sakura-rain' && (
      <>
        <div
          className="absolute top-1/4 left-1/4 w-80 h-80 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(251,207,232,0.42) 0%, transparent 70%)' }}
        />
        <div
          className="absolute bottom-1/3 right-1/4 w-80 h-80 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(254,205,211,0.38) 0%, transparent 70%)' }}
        />
        <div className="absolute inset-0 flex justify-around pointer-events-none overflow-hidden opacity-75">
          <span className="text-xl mt-12">🌸</span>
          <span className="text-sm mt-28">🌸</span>
          <span className="text-lg mt-44">🌸</span>
          <span className="text-base mt-20">🌸</span>
        </div>
      </>
    )}

    {!showPhotoWallpaper && themeId === 'galaxy-nebula' && (
      <>
        <div
          className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(199,210,254,0.45) 0%, transparent 70%)' }}
        />
        <div
          className="absolute bottom-1/3 right-1/4 w-80 h-80 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(221,214,254,0.4) 0%, transparent 70%)' }}
        />
      </>
    )}

    {!showPhotoWallpaper && (themeId === 'royal-palace' || themeId === 'royal-gold') && (
      <>
        <div
          className="absolute top-1/6 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(253,230,138,0.42) 0%, transparent 70%)' }}
        />
        <div
          className="absolute bottom-1/3 right-0 w-72 h-72 rounded-full pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(254,240,138,0.36) 0%, transparent 70%)' }}
        />
      </>
    )}
    </div>
  );
});

const LocalVoiceActivityBridge: React.FC<{
  isActive: boolean;
  localStream: MediaStream | null;
}> = React.memo(({ isActive, localStream }) => {
  const raw = useVoiceActivity(isActive, localStream);
  useEffect(() => {
    if (!isActive) {
      publishLocalMicAnalyser({
        isSpeaking: false,
        volume: 0,
        frequencyBars: [0.15, 0.15, 0.15, 0.15, 0.15],
      });
      return;
    }
    publishLocalMicAnalyser({
      isSpeaking: raw.isSpeaking,
      volume: raw.volume,
      frequencyBars: raw.frequencyBars,
      colorDef: raw.colorDef,
    });
  }, [isActive, raw.isSpeaking, raw.volume, raw.frequencyBars, raw.colorDef]);
  return null;
});

interface SeatVoiceAvatarCellProps {
  seatIndex: number;
  seatedUser: User;
  isCurrentUser: boolean;
  isMicOn: boolean;
  isLocalStreamPublishing: boolean;
  isSeatMuted: boolean;
  seatIsSpeakingFallback: boolean;
  seatIdentityKeys: string[];
  dynamicSeatCount: number;
  seatDpPx: number;
  isPickMeMode: boolean;
  hasPickedInRound: boolean;
  activeEmoji: any;
  adjacentNextUser: User | null;
  adjacentIsCurrentUser: boolean;
  adjacentIsNextUser: boolean;
  currentUser: User;
  canManageSeats: boolean;
  onSeatClick: (seatIndex: number) => void;
  onAdminSeatContext: (seatIndex: number) => void;
  onDoubleClickHeart: (seatIndex: number) => void;
}

const SeatVoiceAvatarCell: React.FC<SeatVoiceAvatarCellProps> = React.memo(({
  seatIndex,
  seatedUser,
  isCurrentUser,
  isMicOn,
  isLocalStreamPublishing,
  isSeatMuted,
  seatIsSpeakingFallback,
  seatIdentityKeys,
  dynamicSeatCount,
  seatDpPx,
  isPickMeMode,
  hasPickedInRound,
  activeEmoji,
  adjacentNextUser,
  adjacentIsCurrentUser,
  adjacentIsNextUser,
  currentUser,
  canManageSeats,
  onSeatClick,
  onAdminSeatContext,
  onDoubleClickHeart,
}) => {
  const voiceLookupKeys = useMemo(
    () =>
      Array.from(
        new Set(
          [seatedUser.id, seatedUser.uniqueId, ...seatIdentityKeys].filter(Boolean) as string[]
        )
      ),
    [seatedUser.id, seatedUser.uniqueId, seatIdentityKeys]
  );

  const seatVoice = useSeatVoiceState({
    isCurrentUser,
    isMicOn,
    isLocalStreamPublishing,
    isSeatMuted,
    seatIsSpeakingFallback,
    userKeys: voiceLookupKeys,
    enabled: true,
  });

  const isMutedDisplay =
    isSeatMuted || (isCurrentUser && !isMicOn && !isLocalStreamPublishing);
  const isSeatedUserSpeaking = seatVoice.isSpeaking;
  const activeSeatVolume = seatVoice.volume;
  const activeSeatBars = seatVoice.frequencyBars;

  const effectiveSeatedUser = isCurrentUser ? currentUser : seatedUser;
  const isSeatedSuperAdmin =
    isUserSuperAdmin(effectiveSeatedUser) || isUserSuperAdmin(seatedUser);
  const effectiveSeatedRole = effectiveSeatedUser.role || seatedUser.role;
  const hasSeatedOfficialFrame = Boolean(
    isSeatedSuperAdmin ||
      effectiveSeatedRole === 'staff_mod' ||
      effectiveSeatedRole === 'admin' ||
      effectiveSeatedRole === 'agency_owner' ||
      effectiveSeatedRole === 'official_host'
  );

  return (
    <>
      {isPickMeMode && hasPickedInRound && (
        <div
          className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center border-2 border-white shadow-md z-40"
          title={`${seatedUser.name} has made a pick!`}
        >
          <Check className="w-3 h-3 stroke-[3]" />
        </div>
      )}

      <div
        id={`room-mic-seat-dp-${seatIndex}`}
        onClick={() => onSeatClick(seatIndex)}
        onContextMenu={(e) => {
          if (canManageSeats) {
            e.preventDefault();
            onAdminSeatContext(seatIndex);
          }
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onDoubleClickHeart(seatIndex);
        }}
        className="relative flex items-center justify-center cursor-pointer active:scale-95 transition-transform group"
        title={
          canManageSeats
            ? `Seat #${seatIndex + 1} (${isCurrentUser ? 'Your Seat' : seatedUser.name})`
            : `${isCurrentUser ? 'Your Seat' : seatedUser.name} (Seat #${seatIndex + 1})`
        }
      >
        {adjacentNextUser && (
          <AdjacentSeatRelationshipLink
            userAId={seatedUser.id}
            userBId={adjacentNextUser.id}
            userARelationships={
              seatedUser.relationships || (adjacentIsCurrentUser ? currentUser.relationships : undefined)
            }
            userBRelationships={
              adjacentNextUser.relationships || (adjacentIsNextUser ? currentUser.relationships : undefined)
            }
            userAUniqueId={seatedUser.uniqueId}
            userBUniqueId={adjacentNextUser.uniqueId}
          />
        )}

        <VipAvatarGlowFrame
          vipLevel={
            hasSeatedOfficialFrame
              ? 0
              : seatedUser.vipLevel || (isCurrentUser ? currentUser.vipLevel : undefined)
          }
          vipTier={seatedUser.vipTier || (isCurrentUser ? currentUser.vipTier : undefined)}
          isSpeaking={isSeatedUserSpeaking}
          speakingVolume={activeSeatVolume}
          size={dynamicSeatCount >= 15 ? 'xs' : 'sm'}
          fixedDpSizePx={seatDpPx}
          showBadgePill={false}
        >
          <AvatarWithFrame
            avatarUrl={seatedUser.avatar}
            name={seatedUser.name}
            frameId={seatedUser.avatarFrame || (isCurrentUser ? currentUser.avatarFrame : undefined)}
            officialRole={effectiveSeatedRole}
            badgeId={
              seatedUser.equippedBadge ||
              (isCurrentUser ? currentUser.equippedBadge : seatedUser.wornMedals && seatedUser.wornMedals[0])
            }
            wornMedals={isCurrentUser ? currentUser.wornMedals : seatedUser.wornMedals}
            showBadge={false}
            size={dynamicSeatCount >= 15 ? 'xs' : 'sm'}
            fixedDpSizePx={seatDpPx}
            isSuperAdmin={isSeatedSuperAdmin}
            isSpeaking={false}
            speakingVolume={activeSeatVolume}
            waveformBars={activeSeatBars}
            showWaveform={false}
            speakingTheme="emerald"
            className=""
            avatarClassName={
              isSeatedUserSpeaking
                ? 'ring-2 ring-emerald-400'
                : hasSeatedOfficialFrame
                ? ''
                : isCurrentUser
                ? 'ring-2 ring-[#10B981]/75'
                : 'ring-1 ring-[#E2E8F0]'
            }
          >
            {activeEmoji && (
              <motion.div
                key={activeEmoji.id}
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{
                  scale: [1, 1.12, 1, 1.12, 1],
                  y: [1.5, -2.5, 1.5, -2.5, 0],
                  opacity: 1,
                }}
                transition={{
                  duration: 1.2,
                  repeat: 3,
                  repeatType: 'mirror',
                  ease: 'easeInOut',
                }}
                className="absolute -inset-2 flex items-center justify-center z-30 pointer-events-none"
              >
                {activeEmoji.emoji.imageUrl ? (
                  <img
                    src={activeEmoji.emoji.imageUrl}
                    alt={activeEmoji.emoji.name}
                    onError={(e) => {
                      const img = e.currentTarget;
                      const fallback = getAnimatedEmojiFallbackUrl(
                        activeEmoji.emoji.imageUrl,
                        activeEmoji.emoji.id
                      );
                      if (fallback && img.dataset.fallbackApplied !== '1') {
                        img.dataset.fallbackApplied = '1';
                        img.src = fallback;
                      }
                    }}
                    className="w-13 h-13 max-w-none object-contain select-none"
                  />
                ) : (
                  <span className="text-3xl select-none">{activeEmoji.emoji.emojiChar}</span>
                )}
              </motion.div>
            )}
          </AvatarWithFrame>
        </VipAvatarGlowFrame>

        {isSeatedUserSpeaking && (
          <span
            className="absolute -inset-[2px] rounded-full border-2 border-emerald-400/90 pointer-events-none z-[28]"
            style={{ boxShadow: '0 0 6px rgba(16, 185, 129, 0.4)' }}
            aria-hidden="true"
          />
        )}

        <div
          className={`absolute -bottom-[4px] -left-[5px] w-[15px] h-[15px] rounded-full flex items-center justify-center border border-white shadow-xs z-30 transition-transform duration-150 ${
            isMutedDisplay
              ? 'bg-rose-500 text-white'
              : isSeatedUserSpeaking
              ? 'bg-[#10B981] text-white ring-2 ring-emerald-300 scale-110'
              : 'bg-[#10B981] text-white'
          }`}
        >
          {isMutedDisplay ? (
            <MicOff className="w-2.5 h-2.5 stroke-[3]" />
          ) : (
            <Mic className="w-2.5 h-2.5 stroke-[3]" />
          )}
        </div>
      </div>
    </>
  );
});

const RoomChestFloatingWidget: React.FC<{
  roomId: string;
  chestState: Room['chestState'];
  currentUserId?: string;
  dismissedChestPopupKeys: string[];
  onDismissPopupKey: (key: string) => void;
  onQueueOpenTier: (tier: ChestBoxTierNumber) => void;
  onOpenChestModal: () => void;
  onResetChestQueueAndDismissed: () => void;
  resetRoomChestCycle: (roomId: string) => void;
}> = React.memo(({
  roomId,
  chestState,
  currentUserId,
  dismissedChestPopupKeys,
  onDismissPopupKey,
  onQueueOpenTier,
  onOpenChestModal,
  onResetChestQueueAndDismissed,
  resetRoomChestCycle,
}) => {
  const [chestClockMs, setChestClockMs] = useState<number>(() => Date.now());
  const prevChestOpenedRef = useRef<{ key: string; tiers: number[] }>({ key: '', tiers: [] });
  const autoResetChestCycleRef = useRef<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setChestClockMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!roomId || !chestState) return;
    const rawHasActivity =
      Number(chestState.progressCoins || 0) > 0 ||
      (Array.isArray(chestState.openedTiers) && chestState.openedTiers.length > 0);
    if (
      rawHasActivity &&
      hasChestCycleExpired(chestState, chestClockMs) &&
      autoResetChestCycleRef.current !== chestState.cycleId
    ) {
      autoResetChestCycleRef.current = chestState.cycleId;
      onResetChestQueueAndDismissed();
      resetRoomChestCycle(roomId);
    }
  }, [roomId, chestState, chestClockMs, resetRoomChestCycle, onResetChestQueueAndDismissed]);

  useEffect(() => {
    if (!roomId) return;
    const liveChest = normalizeChestState(chestState, chestClockMs);
    const trackKey = `${roomId}:${liveChest.cycleId}`;
    const currentOpened = [...liveChest.openedTiers].sort((a, b) => a - b);

    if (prevChestOpenedRef.current.key !== trackKey) {
      prevChestOpenedRef.current = { key: trackKey, tiers: currentOpened };
      return;
    }

    const newlyOpened = currentOpened.filter(
      (tier) => !prevChestOpenedRef.current.tiers.includes(tier)
    ) as ChestBoxTierNumber[];

    if (newlyOpened.length > 0) {
      prevChestOpenedRef.current = { key: trackKey, tiers: currentOpened };
      newlyOpened.forEach((t) => onDismissPopupKey(`__clear__:${trackKey}:${t}`));
      soundEngine.playGiftFanfare();
    } else if (currentOpened.length !== prevChestOpenedRef.current.tiers.length) {
      prevChestOpenedRef.current = { key: trackKey, tiers: currentOpened };
    }
  }, [roomId, chestState, chestClockMs, onDismissPopupKey]);

  const liveChest = normalizeChestState(chestState, chestClockMs);
  const claimableTiers = getClaimableChestTiersForUser(liveChest, currentUserId, chestClockMs);
  const nextTier = getNextChestTier(liveChest);
  const allOpened =
    liveChest.openedTiers.includes(1) &&
    liveChest.openedTiers.includes(2) &&
    liveChest.openedTiers.includes(3);
  const hasClaimable = claimableTiers.length > 0;
  const latestClaimableTier = hasClaimable
    ? claimableTiers[claimableTiers.length - 1]
    : null;
  const latestOpenedAt = latestClaimableTier
    ? Number(liveChest.openedAtByTier?.[String(latestClaimableTier)] || 0)
    : 0;
  const latestCountdownEndsAt = latestClaimableTier
    ? Number(
        liveChest.countdownEndsAtByTier?.[String(latestClaimableTier)] ||
          (latestOpenedAt > 0 ? latestOpenedAt + 120_000 : 0)
      )
    : 0;
  const isOpenWaitActive = Boolean(
    latestClaimableTier && latestCountdownEndsAt > 0 && chestClockMs < latestCountdownEndsAt
  );
  const isReadyToClaim = Boolean(hasClaimable && !isOpenWaitActive);
  const openWaitLabel = isOpenWaitActive
    ? formatChestOpenCountdownMMSS(latestCountdownEndsAt, chestClockMs)
    : '';
  const activeDisplayTier = latestClaimableTier
    ? getChestTierConfig(latestClaimableTier)
    : nextTier;
  const popupKey = latestClaimableTier
    ? `${roomId}:${liveChest.cycleId}:${latestClaimableTier}`
    : '';
  const showSourceRoomChestPopup =
    Boolean(latestClaimableTier) && !dismissedChestPopupKeys.includes(popupKey);

  const nextBoxProg = getBoxProgress(nextTier.tier, liveChest.progressCoins);
  const pct = allOpened ? 100 : nextBoxProg.percent;
  const formatCompact = (n: number) =>
    n >= 1000 ? `${Number((n / 1000).toFixed(n % 1000 === 0 ? 0 : 1))}K` : `${n}`;

  return (
    <div className="relative flex flex-col items-end">
      {showSourceRoomChestPopup && latestClaimableTier && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mb-2 w-[232px] rounded-2xl p-2.5 text-white border-2 border-[#F7C948] shadow-[0_10px_28px_rgba(46,16,101,0.85)] animate-in slide-in-from-right duration-300 relative overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, #2A0852 0%, #5B1C9E 52%, #240747 100%)',
          }}
        >
          <div className="pointer-events-none absolute inset-x-3 top-0 h-1/3 bg-gradient-to-b from-white/20 to-transparent rounded-t-2xl" />
          <button
            type="button"
            onClick={() => {
              if (popupKey) onDismissPopupKey(popupKey);
            }}
            className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-black/35 hover:bg-black/60 text-white/80 flex items-center justify-center text-[10px] cursor-pointer z-20"
            title="Close"
          >
            ✕
          </button>

          <div className="relative z-10 flex items-center gap-2">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-b from-amber-200/30 to-amber-600/30 border border-amber-300 overflow-hidden shrink-0 flex items-center justify-center shadow-sm animate-bounce">
              <img
                src={activeDisplayTier.imageUrl}
                alt={activeDisplayTier.name}
                className="w-full h-full object-cover scale-125"
              />
            </div>
            <div className="min-w-0 flex-1 pr-3">
              <p className="text-[10.5px] font-black text-amber-100 leading-snug [text-shadow:0_1px_2px_rgba(0,0,0,0.85)]">
                Open the Room Chest for a Mystery Grand Prize!
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-2 flex justify-end">
            <button
              type="button"
              disabled={isOpenWaitActive}
              onClick={() => {
                if (isOpenWaitActive) return;
                soundEngine.playClick();
                if (popupKey) onDismissPopupKey(popupKey);
                onQueueOpenTier(latestClaimableTier);
              }}
              className={`w-full py-1.5 px-3 rounded-full border text-[11px] font-black tracking-wide shadow-sm transition text-center ${
                isOpenWaitActive
                  ? 'bg-indigo-900/70 border-indigo-300/60 text-indigo-100 cursor-not-allowed tabular-nums'
                  : 'bg-gradient-to-b from-[#FFF59D] via-[#F59E0B] to-[#B45309] hover:brightness-110 active:scale-95 border-[#FEF08A] text-[#2A0845] cursor-pointer'
              }`}
            >
              {isOpenWaitActive ? `⏳ ${openWaitLabel}` : 'Open & Claim'}
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          soundEngine.playClick();
          if (latestClaimableTier && isReadyToClaim) {
            onQueueOpenTier(latestClaimableTier);
          } else {
            onOpenChestModal();
          }
        }}
        className="group relative flex flex-col items-center cursor-pointer active:scale-95 transition-transform"
        title={
          isOpenWaitActive
            ? `Chest Box #${activeDisplayTier.tier} opened! Claim unlocks in ${openWaitLabel}`
            : isReadyToClaim
            ? `Chest Box #${activeDisplayTier.tier} is ready! Tap to claim diamonds`
            : `Click to check Chest Box #${activeDisplayTier.tier} Details (${nextBoxProg.current.toLocaleString()} / ${nextTier.targetCoins.toLocaleString()})`
        }
      >
        <div
          className={`relative w-14 h-14 rounded-2xl bg-slate-900 border-2 ${activeDisplayTier.borderColor} overflow-hidden shadow-[0_6px_18px_rgba(15,23,42,0.35)] ${
            isReadyToClaim ? 'animate-bounce' : 'group-hover:scale-105 transition-transform'
          }`}
        >
          <img
            src={activeDisplayTier.imageUrl}
            alt={activeDisplayTier.name}
            className="w-full h-full object-cover scale-125"
          />
          <span className="absolute top-0.5 left-0.5 px-1 py-[0.5px] rounded-md bg-white/95 border border-amber-300 text-[8px] font-black text-amber-800 leading-none">
            #{activeDisplayTier.tier}
          </span>
          {isReadyToClaim && (
            <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-white animate-ping" />
          )}
        </div>

        <div
          className={`-mt-2 relative z-10 px-2 py-0.5 rounded-full border text-[8.5px] font-black leading-none shadow-sm whitespace-nowrap tabular-nums ${
            isReadyToClaim
              ? 'bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-400 border-white text-slate-950 animate-pulse'
              : isOpenWaitActive
              ? 'bg-indigo-600 border-indigo-200 text-white'
              : 'bg-white border-amber-300 text-amber-800'
          }`}
        >
          {isReadyToClaim
            ? `CLAIM 💎`
            : isOpenWaitActive
            ? `OPENED`
            : allOpened
            ? `ALL OPEN ✓`
            : `BOX ${nextTier.tier} • ${pct}%`}
        </div>

        {!hasClaimable && !allOpened && (
          <div className="mt-0.5 w-14 flex flex-col items-center">
            <div className="w-full h-1 rounded-full bg-white border border-[#E2E8F0] overflow-hidden">
              <div
                className={`h-full bg-gradient-to-r ${nextTier.gradient}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-[7.5px] font-black text-[#0F172A] tabular-nums mt-0.5 bg-white/95 px-1.5 py-[1px] rounded-full border border-amber-200/80 leading-none">
              {formatCompact(nextBoxProg.current)}/{nextTier.shortLabel}
            </span>
          </div>
        )}
        {isOpenWaitActive && (
          <span className="text-[7.5px] font-black text-[#4F46E5] tabular-nums leading-none mt-0.5 bg-white/95 px-1.5 py-[1px] rounded-full border border-indigo-200/90 shadow-xs">
            ⏳ {openWaitLabel}
          </span>
        )}
      </button>
    </div>
  );
});

const SelectedSeatUserProfileSheet: React.FC<
  Omit<
    React.ComponentProps<typeof UserProfileSheet>,
    'isSpeaking' | 'speakingVolume' | 'waveformBars' | 'speakingColorDef' | 'isSeatMuted'
  > & {
    activeRoomSeats?: Seat[];
    isMicOn: boolean;
    isLocalStreamPublishing: boolean;
  }
> = ({
  targetUser,
  seatIndex,
  currentUserId,
  activeRoomSeats,
  isMicOn,
  isLocalStreamPublishing,
  ...rest
}) => {
  const isSelf = targetUser.id === currentUserId;
  const isSeatMuted = Boolean(
    seatIndex !== undefined && activeRoomSeats?.[seatIndex]?.isMuted
  );
  const userKeys = useMemo(
    () => [targetUser.id, targetUser.uniqueId].filter(Boolean) as string[],
    [targetUser.id, targetUser.uniqueId]
  );
  const voiceState = useSeatVoiceState({
    isCurrentUser: isSelf,
    isMicOn,
    isLocalStreamPublishing,
    isSeatMuted,
    seatIsSpeakingFallback: Boolean(
      seatIndex !== undefined && activeRoomSeats?.[seatIndex]?.isSpeaking
    ),
    userKeys,
    enabled: true,
  });

  return (
    <UserProfileSheet
      {...rest}
      targetUser={targetUser}
      seatIndex={seatIndex}
      currentUserId={currentUserId}
      isSpeaking={voiceState.isSpeaking}
      speakingVolume={voiceState.volume}
      waveformBars={voiceState.frequencyBars}
      speakingColorDef={isSelf ? voiceState.colorDef : undefined}
      isSeatMuted={isSeatMuted || (isSelf && !isMicOn)}
    />
  );
};

interface RoomActiveGamesLayerProps {
  activeRoom: Room | null;
  user: User;
  mySeatIndex: number | null;
  liveRoomMembers: User[];
  isMicOn: boolean;
  isLocalStreamPublishing: boolean;
  isBubbleShooterOpen: boolean;
  liveBubbleShooter: BubbleShooterLiveState | null;
  isSheepFightOpen: boolean;
  liveSheepFight: SheepFightLiveMatch | null;
  isLudoModeOpen: boolean;
  liveLudoSession: RoyalLudoLiveSession | null;
  roomMessages: any[];
  isRoomOwner: boolean;
  isRoomAdmin: boolean;
  isOfficialMainAdmin: boolean;
  onJoinSeat: (seatNumber: number) => void;
  onLeaveSeat: () => void;
  onToggleMic: () => void;
  onOpenGiftModal: () => void;
  onSpendCoins: (amount: number, reason: string) => boolean;
  onAwardGameWin: (amount: number, reason: string) => void;
  onSendRoomMessage: (text: string, type?: 'chat' | 'action' | 'system') => void;
  onShowToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onSetDismissedBubbleShooterMatchId: (id: string | null) => void;
  onSetDismissedSheepFightMatchId: (id: string | null) => void;
  onSetIsSheepFightLauncherOpen: (open: boolean) => void;
  onSetDismissedLudoSessionId: (id: string | null) => void;
  onSetIsGameHubOpen: (open: boolean) => void;
  onSetActiveRoom: React.Dispatch<React.SetStateAction<Room | null>>;
}

const RoomActiveGamesLayer: React.FC<RoomActiveGamesLayerProps> = ({
  activeRoom,
  user,
  mySeatIndex,
  liveRoomMembers,
  isMicOn,
  isLocalStreamPublishing,
  isBubbleShooterOpen,
  liveBubbleShooter,
  isSheepFightOpen,
  liveSheepFight,
  isLudoModeOpen,
  liveLudoSession,
  roomMessages,
  isRoomOwner,
  isRoomAdmin,
  isOfficialMainAdmin,
  onJoinSeat,
  onLeaveSeat,
  onToggleMic,
  onOpenGiftModal,
  onSpendCoins,
  onAwardGameWin,
  onSendRoomMessage,
  onShowToast,
  onSetDismissedBubbleShooterMatchId,
  onSetDismissedSheepFightMatchId,
  onSetIsSheepFightLauncherOpen,
  onSetDismissedLudoSessionId,
  onSetIsGameHubOpen,
  onSetActiveRoom,
}) => {
  const localVoice = useLocalVoiceLevel(true);
  const remoteVoiceStates = useAllRemoteVoiceStates(true);

  const bubbleShooterSeats: RoomSeat[] = useMemo(() => {
    const seatsSource = activeRoom?.seats || [];
    const foundUserSeatIdx = seatsSource.findIndex((s) =>
      isSeatMatchingUser(s, user.id, user.uniqueId)
    );
    const effectiveMySeatIdx =
      mySeatIndex !== null && mySeatIndex !== undefined
        ? mySeatIndex
        : foundUserSeatIdx >= 0
        ? foundUserSeatIdx
        : null;

    return Array.from({ length: 8 }).map((_, idx) => {
      const seat = seatsSource.find((s) => s?.index === idx) || seatsSource[idx];
      const seatIdentity = resolveSeatIdentity(seat);
      const seatUid = seatIdentity.occupantId || null;
      const isCurrentUser =
        (effectiveMySeatIdx !== null && idx === effectiveMySeatIdx) ||
        isSeatMatchingUser(seat, user.id, user.uniqueId);

      const matchedLiveMember =
        !isCurrentUser && seatIdentity.allKeys.length > 0
          ? liveRoomMembers.find(
              (m) =>
                seatIdentity.allKeys.includes(m.id) ||
                (typeof m.uniqueId === 'string' &&
                  m.uniqueId.length > 0 &&
                  seatIdentity.allKeys.includes(m.uniqueId))
            )
          : undefined;

      const resolvedUid = isCurrentUser
        ? user.id
        : seat?.user?.id || matchedLiveMember?.id || seatUid || undefined;

      const isLocked = Boolean(seat?.isLocked);

      if (!resolvedUid) {
        return {
          seatNumber: idx + 1,
          isHost: false,
          isLocked,
          isCurrentUser: false,
        };
      }

      const resolvedUniqueId = isCurrentUser
        ? user.uniqueId || ''
        : seat?.user?.uniqueId || seatIdentity.uniqueId || matchedLiveMember?.uniqueId || '';
      const resolvedName = isCurrentUser
        ? user.name
        : seat?.user?.name ||
          seat?.name ||
          matchedLiveMember?.name ||
          (resolvedUniqueId ? `ID ${resolvedUniqueId}` : 'Chatzo User');
      const resolvedAvatar = isCurrentUser
        ? user.avatar
        : seat?.user?.avatar ||
          seat?.avatar ||
          matchedLiveMember?.avatar ||
          DEFAULT_AVATAR_DATA_URI;
      const resolvedVipLevel = Math.max(
        0,
        Math.floor(
          Number(
            isCurrentUser
              ? user.vipLevel ?? 0
              : seat?.user?.vipLevel ?? matchedLiveMember?.vipLevel ?? 0
          ) || 0
        )
      );

      let remotePeerVoice: (typeof remoteVoiceStates)[string] | undefined;
      if (!isCurrentUser) {
        const voiceKeys = Array.from(
          new Set(
            [
              resolvedUid,
              resolvedUniqueId,
              matchedLiveMember?.uniqueId,
              ...seatIdentity.allKeys,
            ].filter(Boolean) as string[]
          )
        );
        for (const vk of voiceKeys) {
          if (remoteVoiceStates[vk]) {
            remotePeerVoice = remoteVoiceStates[vk];
            break;
          }
        }
      }

      const seatIsMuted =
        Boolean(seat?.isMuted) || (isCurrentUser && !isMicOn && !isLocalStreamPublishing);
      const seatIsSpeaking = isCurrentUser
        ? (isMicOn || isLocalStreamPublishing) && !seat?.isMuted && localVoice.isSpeaking
        : !seat?.isMuted && Boolean(remotePeerVoice?.isSpeaking || seat?.isSpeaking);

      const resolvedAvatarFrame = isCurrentUser
        ? user.activeAvatarFrame || user.avatarFrame || ''
        : seat?.user?.avatarFrame ||
          seat?.user?.activeAvatarFrame ||
          seat?.avatarFrame ||
          matchedLiveMember?.avatarFrame ||
          matchedLiveMember?.activeAvatarFrame ||
          '';
      const resolvedOfficialRole = isCurrentUser
        ? user.role || null
        : seat?.user?.role || matchedLiveMember?.role || null;
      const resolvedIsSuperAdmin = isCurrentUser
        ? isUserSuperAdmin(user)
        : isUserSuperAdmin(seat?.user || matchedLiveMember);
      const resolvedSpeakingVolume = isCurrentUser
        ? localVoice.volume
        : remotePeerVoice?.volume ?? 0.55;

      const hostUid = activeRoom?.host?.id;
      const hostUniqueId = activeRoom?.host?.uniqueId;
      const isHostOccupant = Boolean(
        (hostUid && resolvedUid === hostUid) ||
          (hostUniqueId && resolvedUniqueId && resolvedUniqueId === hostUniqueId)
      );
      return {
        seatNumber: idx + 1,
        uid: resolvedUid,
        uniqueId: resolvedUniqueId || undefined,
        name: resolvedName,
        avatar: resolvedAvatar,
        avatarFrame: resolvedAvatarFrame || undefined,
        officialRole: resolvedOfficialRole,
        isSuperAdmin: resolvedIsSuperAdmin,
        isSpeaking: seatIsSpeaking,
        speakingVolume: resolvedSpeakingVolume,
        isMuted: seatIsMuted,
        isHost: isHostOccupant,
        isLocked,
        isCurrentUser,
        vipLevel: resolvedVipLevel,
      };
    });
  }, [
    activeRoom?.seats,
    activeRoom?.host?.id,
    activeRoom?.host?.uniqueId,
    user,
    mySeatIndex,
    liveRoomMembers,
    remoteVoiceStates,
    isMicOn,
    isLocalStreamPublishing,
    localVoice.isSpeaking,
    localVoice.volume,
  ]);

  const sheepFightSpectatorCount = useMemo(() => {
    const seatedCount = bubbleShooterSeats.filter((s) => Boolean(s.uid)).length;
    const totalInRoom = Math.max(liveRoomMembers.length, seatedCount, 1);
    const activeHumans =
      (liveSheepFight?.player1?.uid ? 1 : 0) +
      (liveSheepFight?.player2 && !liveSheepFight.player2.isBot ? 1 : 0);
    return Math.max(0, totalInRoom - activeHumans);
  }, [
    bubbleShooterSeats,
    liveRoomMembers.length,
    liveSheepFight?.player1?.uid,
    liveSheepFight?.player2,
  ]);

  return (
    <>
      {isBubbleShooterOpen && (
        <ChatzoModuleGuard
          moduleName="Bubble Shooter"
          onClose={() => {
            if (liveBubbleShooter?.matchId) {
              onSetDismissedBubbleShooterMatchId(liveBubbleShooter.matchId);
            }
          }}
        >
          <BubbleShooterGameModal
            isOpen={isBubbleShooterOpen}
            roomId={activeRoom?.id || ''}
            liveGame={liveBubbleShooter}
            currentUserId={user.id}
            currentUserUniqueId={user.uniqueId}
            currentUserName={user.name}
            currentUserAvatar={user.avatar}
            diamonds={Math.max(0, Number(user.diamonds) || 0)}
            seats={bubbleShooterSeats}
            mySeatIndex={mySeatIndex}
            isMicOn={isMicOn}
            canEndMatchForAll={Boolean(
              isRoomOwner ||
                isRoomAdmin ||
                isOfficialMainAdmin ||
                liveBubbleShooter?.hostUid === user.id
            )}
            onJoinSeat={onJoinSeat}
            onLeaveSeat={onLeaveSeat}
            onToggleMic={onToggleMic}
            onOpenGiftModal={onOpenGiftModal}
            onStakeDeduct={(stakeAmount) => {
              const ok = onSpendCoins(stakeAmount, 'Bubble Shooter 1v1 Stake');
              if (!ok) {
                onShowToast(
                  `Insufficient Diamonds! Need ${stakeAmount.toLocaleString()} 💎 to join.`,
                  'error'
                );
              }
              return ok;
            }}
            onMatchWin={(rewardDiamonds, mode, stake) => {
              if (rewardDiamonds > 0) {
                onAwardGameWin(rewardDiamonds, `Bubble Shooter 1v1 Win (${stake.toLocaleString()} 💎 Stake)`);
                onShowToast(
                  `🏆 Bubble Shooter Champion! +${rewardDiamonds.toLocaleString()} 💎 credited!`,
                  'success'
                );
                onSendRoomMessage(
                  `🏆 ${user.name} reached 25,000 pts in Bubble Shooter (${mode === '1V1_STAKE' ? `${stake.toLocaleString()} 💎 Stake` : '1v1'}) and won ${rewardDiamonds.toLocaleString()} 💎!`,
                  'action'
                );
              } else {
                onShowToast('🏆 You reached 25,000 points and won Bubble Shooter!', 'success');
                onSendRoomMessage(
                  `🏆 ${user.name} hit 25,000 points and won Bubble Shooter!`,
                  'action'
                );
              }
            }}
            onStartNewMatch={async (mode: BubbleShooterMode, stake: number) => {
              if (!activeRoom?.id || !user?.id) return;
              onSetDismissedBubbleShooterMatchId(null);
              await startBubbleShooterMatch(activeRoom.id, user, mode, stake);
              onSendRoomMessage(
                `🫧 ${user.name} started a live Bubble Shooter match (${
                  mode === 'SINGLE_FREE'
                    ? 'Solo'
                    : mode === '1V1_STAKE'
                    ? `1v1 • ${stake.toLocaleString()} 💎 Stake`
                    : '1v1 Free'
                }) • First to 25,000 pts wins!`,
                'action'
              );
            }}
            onJoinAsOpponent={async () => {
              if (!activeRoom?.id || !user?.id || !liveBubbleShooter) return false;
              const stakeToPay =
                liveBubbleShooter.mode === '1V1_STAKE' ? Math.max(0, liveBubbleShooter.stake || 0) : 0;
              if (stakeToPay > 0) {
                const ok = onSpendCoins(stakeToPay, 'Bubble Shooter 1v1 Stake Entry');
                if (!ok) {
                  onShowToast(
                    `Insufficient Diamonds! Need ${stakeToPay.toLocaleString()} 💎 to join 1v1.`,
                    'error'
                  );
                  return false;
                }
              }
              const result = await joinBubbleShooterOpponent(activeRoom.id, user);
              if (!result.joined) {
                if (stakeToPay > 0) {
                  onAwardGameWin(stakeToPay, 'Bubble Shooter 1v1 Stake Refund');
                }
                onShowToast(result.reason || '1v1 opponent slot was already taken.', 'info');
                return false;
              }
              onSendRoomMessage(`⚔️ ${user.name} joined the live Bubble Shooter 1v1 match!`, 'action');
              return true;
            }}
            onEndMatchForAll={async () => {
              if (!activeRoom?.id || !user?.id) return;
              await closeBubbleShooterMatch(activeRoom.id, user.id);
              onSetDismissedBubbleShooterMatchId(null);
              onSendRoomMessage(`🫧 ${user.name} ended the live Bubble Shooter match.`, 'action');
            }}
            onClose={() => {
              if (liveBubbleShooter?.matchId) {
                onSetDismissedBubbleShooterMatchId(liveBubbleShooter.matchId);
              }
            }}
          />
        </ChatzoModuleGuard>
      )}

      {isSheepFightOpen && (
        <ChatzoModuleGuard
          moduleName="Sheep Fight"
          onClose={() => {
            onSetIsSheepFightLauncherOpen(false);
            if (liveSheepFight?.matchId) {
              onSetDismissedSheepFightMatchId(liveSheepFight.matchId);
            }
          }}
        >
          <SheepFightGameModal
            isOpen={isSheepFightOpen}
            roomId={activeRoom?.id || ''}
            roomTitle={activeRoom?.title || 'Chatzo Live'}
            liveRoomMatch={liveSheepFight}
            currentUser={user}
            seats={bubbleShooterSeats}
            mySeatIndex={mySeatIndex}
            isMicOn={isMicOn}
            spectatorCount={sheepFightSpectatorCount}
            roomMessages={roomMessages.slice(-4).map((m) => ({
              id: m.id,
              senderName: m.userName || 'User',
              text: m.text || '',
              type: m.type,
            }))}
            canEndForAll={Boolean(
              isRoomOwner ||
                isRoomAdmin ||
                isOfficialMainAdmin ||
                liveSheepFight?.hostUid === user.id
            )}
            onJoinSeat={onJoinSeat}
            onLeaveSeat={onLeaveSeat}
            onToggleMic={onToggleMic}
            onOpenGiftModal={onOpenGiftModal}
            onSendRoomMessage={(text) => {
              onSendRoomMessage(text);
            }}
            onSpendDiamondsFallback={(amount, reason) => onSpendCoins(amount, reason)}
            onRewardDiamondsFallback={(amount, title) => onAwardGameWin(amount, title)}
            onNotifyRoom={(text) => {
              onSendRoomMessage(text, 'action');
            }}
            onEndForAll={async () => {
              if (!activeRoom?.id || !user?.id) return;
              await closeRoomSheepFightMatch(activeRoom.id, user.id);
              onSetDismissedSheepFightMatchId(null);
              onSetIsSheepFightLauncherOpen(false);
              onSendRoomMessage(`🐑 ${user.name} ended the room Sheep Fight session.`, 'action');
            }}
            onClose={() => {
              onSetIsSheepFightLauncherOpen(false);
              if (liveSheepFight?.matchId) {
                onSetDismissedSheepFightMatchId(liveSheepFight.matchId);
              }
            }}
          />
        </ChatzoModuleGuard>
      )}

      {isLudoModeOpen && liveLudoSession && (
        <ChatzoModuleGuard
          moduleName="Ludo Royale Arena"
          onClose={() => onSetDismissedLudoSessionId(liveLudoSession.sessionId)}
        >
          <div
            className="pointer-events-none fixed inset-0 z-[47] flex items-center justify-center px-2"
            style={{
              paddingTop: 'calc(var(--safe-top) + 3.5rem)',
              paddingBottom: 'calc(var(--safe-bottom) + 4.25rem)',
            }}
          >
            <div className="pointer-events-auto w-full max-w-[390px] max-h-full flex flex-col">
              <LudoChatRoomView
                roomId={activeRoom?.id || 'room-1024'}
                roomTitle={activeRoom?.title || 'Ludo Royale Arena'}
                diamondBalance={Math.max(0, Number(user?.diamonds ?? 0))}
                currentUser={{
                  uid: user?.id || 'guest',
                  uniqueId: user?.uniqueId || '',
                  name: user?.name || 'Chatzo Player',
                  avatar: user?.avatar || '',
                }}
                isRoomHost={isRoomOwner}
                isRoomAdmin={isRoomAdmin || isOfficialMainAdmin}
                voiceSeats={bubbleShooterSeats}
                myVoiceSeatIndex={mySeatIndex}
                isVoiceMicOn={isMicOn}
                onJoinVoiceSeat={onJoinSeat}
                onLeaveVoiceSeat={onLeaveSeat}
                onToggleVoiceMic={onToggleMic}
                onNotifyRoom={(text) => {
                  onSendRoomMessage(text, 'action');
                }}
                onSpendDiamonds={(amount, reason) => onSpendCoins(amount, reason)}
                onRewardDiamonds={(amount, reason) => onAwardGameWin(amount, reason)}
                onClose={() => onSetDismissedLudoSessionId(liveLudoSession.sessionId)}
                onCloseForAll={
                  isRoomOwner ||
                  isRoomAdmin ||
                  isOfficialMainAdmin ||
                  String(user?.uniqueId || '').trim() === '78350001' ||
                  liveLudoSession.hostUid === user?.id
                    ? () => {
                        if (activeRoom?.id) {
                          closeRoomLudoSession(activeRoom.id, user.id).catch(() => {});
                          onSetActiveRoom((prev) =>
                            prev ? { ...prev, activeFunGame: null, activeFunGameLabel: null } : null
                          );
                          setDoc(
                            doc(db, 'rooms', activeRoom.id),
                            {
                              activeFunGame: null,
                              activeFunGameLabel: null,
                              updatedAt: serverTimestamp(),
                            },
                            { merge: true }
                          ).catch(() => {});
                        }
                        onSetDismissedLudoSessionId(null);
                        onSendRoomMessage('🎲 Royal Ludo table ended by Host/Admin.', 'action');
                      }
                    : undefined
                }
                onSwitchGame={() => {
                  onSetDismissedLudoSessionId(liveLudoSession.sessionId);
                  onSetIsGameHubOpen(true);
                }}
              />
            </div>
          </div>
        </ChatzoModuleGuard>
      )}
    </>
  );
};


const PartyRoomInner: React.FC = () => {
  const {
    rooms,
    enterRoom,
    activeRoom,
    setActiveRoom,
    isRoomMinimized,
    minimizeRoom,
    leaveRoom,
    setCurrentScreen,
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
    sendRoomAnimatedEmoji,
    emojiMode,
    setEmojiMode,
    activeSeatEmojis,
    triggerSeatEmoji,
    dismissSeatEmoji,
    activeFloatingEmoji,
    dismissFloatingEmoji,
    openUserProfile,
    addFriend,
    sendGift,
    liveGifts,
    user,
    toggleSeatLock,
    toggleSeatMute,
    kickFromSeat,
    tracks,
    isMusicPlaying,
    isMusicPlayerOpen,
    setIsMusicPlayerOpen,
    isMusicMinimized,
    setIsMusicMinimized,
    toggleMusic,
    isRoomDetailOpen,
    setIsRoomDetailOpen,
    activeVipEntrance,
    dismissVipEntrance,
    activeQueuedEntry,
    advanceEntryQueue,
    triggerVipEntrance,
    sendOfficialAdminMessage,
    latestLuckyBagGrab,
    totalUnreadCount,
    startDirectChatWithUser,
    pinRoomMessage,
    unpinRoomMessage,
    muteRoomUser,
    unmuteRoomUser,
    banUserFromRoom,
    setRoomTheme,
    showToast,
    // PickMe State & Actions
    isPickMeMode,
    setPickMeMode,
    togglePickMeMode,
    activePickMeRound,
    startPickMeRound,
    sendPickMeSelection,
    cancelPickMeSelection,
    announcePickMe,
    endPickMeRound,
    newPickMeRound,
    activeMatchAnnouncement,
    dismissMatchAnnouncement,
    pickMeSettings,
    // Rocket Launcher & Rocket Future System
    isRocketFutureOpen,
    setIsRocketFutureOpen,
    rocketFuelPercent,
    isVoiceTestOpen,
    setIsVoiceTestOpen,
    resetRoomCharismaCounter,
    claimRoomChestDiamonds,
    resetRoomChestCycle,
    roomAdmins,
    assignRoomAdmin,
    removeRoomAdmin,
    followRoom,
    unfollowRoom,
    isRoomFollowed,
    updateChatroomName,
    spendCoins,
    awardGameWin,
    tournamentTeams,
  } = useApp();

  const [secondaryWidgetsReady, setSecondaryWidgetsReady] = useState(false);

  useEffect(() => {
    setSecondaryWidgetsReady(false);
    if (!activeRoom?.id) return;
    let cancelled = false;
    let timeoutId: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      if (cancelled) return;
      timeoutId = window.setTimeout(() => {
        if (!cancelled) setSecondaryWidgetsReady(true);
      }, 240);
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [activeRoom?.id]);

  const [inRoomLiveCampaigns, setInRoomLiveCampaigns] = useState<LiveEventCampaign[]>([]);
  const [floatingEventIndex, setFloatingEventIndex] = useState(0);
  const [activeInRoomEventId, setActiveInRoomEventId] = useState<string | null>(null);

  useEffect(() => {
    if (!secondaryWidgetsReady) {
      setInRoomLiveCampaigns([]);
      return;
    }
    const unsub = subscribeToLiveEventCampaigns((all) => {
      setInRoomLiveCampaigns(all.filter((c) => isLiveEventActiveNow(c)));
    });
    return () => unsub();
  }, [secondaryWidgetsReady]);

  useEffect(() => {
    if (!secondaryWidgetsReady || inRoomLiveCampaigns.length <= 1) return;
    const t = window.setInterval(() => {
      setFloatingEventIndex((prev) => (prev + 1) % inRoomLiveCampaigns.length);
    }, 4500);
    return () => window.clearInterval(t);
  }, [secondaryWidgetsReady, inRoomLiveCampaigns.length]);

  // PickMe active selection & mutual detection helpers
  const myTargetUserId = activePickMeRound?.selections?.[user.id]?.targetUserId;
  const partnerSelection = myTargetUserId ? activePickMeRound?.selections?.[myTargetUserId] : null;
  const isMutualWaiting =
    isPickMeMode &&
    Boolean(myTargetUserId) &&
    partnerSelection?.targetUserId === user.id &&
    activePickMeRound?.status === 'active';
  const mutualPartnerUser = useMemo(() => {
    if (!isMutualWaiting || !myTargetUserId) return null;
    return activeRoom?.seats?.find((s) => s.user?.id === myTargetUserId)?.user || null;
  }, [isMutualWaiting, myTargetUserId, activeRoom?.seats]);

  const [inputText, setInputText] = useState('');
  const [isChatInputOpen, setIsChatInputOpen] = useState(false);
  const [chatSlotInitialMode, setChatSlotInitialMode] = useState<ChatSlotPanelMode>('keyboard');
  const [isInboxOpen, setIsInboxOpen] = useState(false);
  const [isEmojiDrawerOpen, setIsEmojiDrawerOpen] = useState(false);
  const [isToolsOpen, setIsToolsOpen] = useState(false);
  const [toolsModalTab, setToolsModalTab] = useState<ToolTab>('lucky-bag');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isEditingHeaderRoomName, setIsEditingHeaderRoomName] = useState(false);
  const [headerRoomNameInput, setHeaderRoomNameInput] = useState('');
  const [isSavingHeaderRoomName, setIsSavingHeaderRoomName] = useState(false);
  const [isChestModalOpen, setIsChestModalOpen] = useState(false);
  const [chestOpenQueue, setChestOpenQueue] = useState<ChestBoxTierNumber[]>([]);
  const [dismissedChestPopupKeys, setDismissedChestPopupKeys] = useState<string[]>([]);
  const handleDismissChestPopupKey = useCallback((key: string) => {
    if (key.startsWith('__clear__:')) {
      const target = key.slice('__clear__:'.length);
      setDismissedChestPopupKeys((prev) => prev.filter((k) => k !== target));
      return;
    }
    setDismissedChestPopupKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
  }, []);
  const handleQueueOpenChestTier = useCallback((tier: ChestBoxTierNumber) => {
    setChestOpenQueue((prev) => (prev.includes(tier) ? prev : [tier, ...prev]));
  }, []);
  const handleOpenChestModalCb = useCallback(() => setIsChestModalOpen(true), []);
  const handleResetChestQueueAndDismissed = useCallback(() => {
    setChestOpenQueue([]);
    setDismissedChestPopupKeys([]);
  }, []);
  const [isRoomPasswordUnlocked, setIsRoomPasswordUnlocked] = useState(false);
  const [isRoomManagementOpen, setIsRoomManagementOpen] = useState(false);
  const [roomManagementTab, setRoomManagementTab] = useState<'pin' | 'mute' | 'theme' | 'seats'>('pin');
  const [isAvatarCustomizationOpen, setIsAvatarCustomizationOpen] = useState(false);
  const [isCoinGamesModalOpen, setIsCoinGamesModalOpen] = useState(false);
  const [isGameHubOpen, setIsGameHubOpen] = useState(false);
  const [liveLudoSession, setLiveLudoSession] = useState<RoyalLudoLiveSession | null>(null);
  const [dismissedLudoSessionId, setDismissedLudoSessionId] = useState<string | null>(null);
  const [arcadeInitialTab, setArcadeInitialTab] = useState<'crazy_zoo' | 'animal' | 'rocket' | 'diamond_hunt' | 'slots' | 'dice' | 'wheel' | 'cards'>('diamond_hunt');
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);

  const isLudoModeOpen = Boolean(
    liveLudoSession?.isActive && dismissedLudoSessionId !== liveLudoSession.sessionId
  );

  useEffect(() => {
    if (!activeRoom?.id) {
      setLiveLudoSession(null);
      setDismissedLudoSessionId(null);
      return;
    }
    if (!secondaryWidgetsReady) return;
    setDismissedLudoSessionId(null);
    const unsub = subscribeRoomLudoSession(activeRoom.id, (sess) => {
      setLiveLudoSession(sess);
      if (!sess?.isActive) {
        setDismissedLudoSessionId(null);
      }
    });
    return () => unsub();
  }, [activeRoom?.id, secondaryWidgetsReady]);

  // Real-time Firestore-synced Bubble Shooter match under rooms/{roomId}/activeGame/bubble_shooter
  const [liveBubbleShooter, setLiveBubbleShooter] = useState<BubbleShooterLiveState | null>(null);
  const [dismissedBubbleShooterMatchId, setDismissedBubbleShooterMatchId] = useState<string | null>(null);

  const isBubbleShooterOpen = Boolean(
    liveBubbleShooter?.isActive && liveBubbleShooter.matchId !== dismissedBubbleShooterMatchId
  );

  useEffect(() => {
    if (!activeRoom?.id) {
      setLiveBubbleShooter(null);
      setDismissedBubbleShooterMatchId(null);
      return;
    }
    if (!secondaryWidgetsReady) return;
    setDismissedBubbleShooterMatchId(null);
    const unsub = subscribeBubbleShooterGame(activeRoom.id, (game) => {
      setLiveBubbleShooter(game);
      if (!game?.isActive) {
        setDismissedBubbleShooterMatchId(null);
      }
    });
    return () => unsub();
  }, [activeRoom?.id, secondaryWidgetsReady]);

  // Real-time Firestore-synced Sheep Fight match under rooms/{roomId}/activeGames/sheepFight
  const [isSheepFightLauncherOpen, setIsSheepFightLauncherOpen] = useState(false);
  const [liveSheepFight, setLiveSheepFight] = useState<SheepFightLiveMatch | null>(null);
  const [dismissedSheepFightMatchId, setDismissedSheepFightMatchId] = useState<string | null>(null);

  const isSheepFightOpen = Boolean(
    isSheepFightLauncherOpen ||
      (liveSheepFight?.isActive && liveSheepFight.matchId !== dismissedSheepFightMatchId)
  );

  useEffect(() => {
    if (!activeRoom?.id) {
      setLiveSheepFight(null);
      setDismissedSheepFightMatchId(null);
      return;
    }
    if (!secondaryWidgetsReady) return;
    setDismissedSheepFightMatchId(null);
    const unsub = subscribeRoomSheepFightGame(activeRoom.id, (game) => {
      setLiveSheepFight(game);
      if (!game?.isActive) {
        setDismissedSheepFightMatchId(null);
      }
    });
    return () => unsub();
  }, [activeRoom?.id, secondaryWidgetsReady]);
  const [isRoomTasksModalOpen, setIsRoomTasksModalOpen] = useState(false);
  const [roomTasksModalMode, setRoomTasksModalMode] = useState<'tasks' | 'members'>('tasks');
  const [isDailyContributorsModalOpen, setIsDailyContributorsModalOpen] = useState(false);
  const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false);
  const [isOnlineUsersModalOpen, setIsOnlineUsersModalOpen] = useState(false);
  const [selectedCharismaSeatIndex, setSelectedCharismaSeatIndex] = useState<number | null>(null);
  const [selectedSeatUser, setSelectedSeatUser] = useState<{
    user: User;
    seatIndex?: number;
    role?: string;
  } | null>(null);
  const [reportingTargetUser, setReportingTargetUser] = useState<{
    user: User;
    seatIndex?: number;
    role?: string;
  } | null>(null);
  const [isSeatEmojiMenuOpen, setIsSeatEmojiMenuOpen] = useState(false);
  const [seatEmojiTargetIndex, setSeatEmojiTargetIndex] = useState<number>(0);
  const [isSeatSwitcherOpen, setIsSeatSwitcherOpen] = useState(false);
  const [isCustomizationShopOpen, setIsCustomizationShopOpen] = useState(false);
  const [isVipGlowStudioOpen, setIsVipGlowStudioOpen] = useState(false);
  const [isLucky7Open, setIsLucky7Open] = useState(false);
  const [isRechargeModalOpen, setIsRechargeModalOpen] = useState(false);

  // Floating Gift Combo Slot state above Send Gift Icon
  const [activeGiftCombo, setActiveGiftCombo] = useState<{
    gift: ManagedGift;
    recipientIds: string[];
    unitCombo: number;
    streakCount: number;
    pulseKey: number;
  } | null>(null);
  const giftComboTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleComboStart = (e: Event) => {
      const customEvent = e as CustomEvent<{
        gift: ManagedGift;
        recipientIds: string[];
        unitCombo: number;
      }>;
      const detail = customEvent.detail;
      if (!detail || !detail.gift || !detail.recipientIds?.length) return;

      if (giftComboTimerRef.current) {
        clearTimeout(giftComboTimerRef.current);
      }

      setActiveGiftCombo({
        gift: detail.gift,
        recipientIds: detail.recipientIds,
        unitCombo: detail.unitCombo || 1,
        streakCount: 1,
        pulseKey: Date.now(),
      });

      giftComboTimerRef.current = setTimeout(() => {
        setActiveGiftCombo(null);
      }, 6000);
    };

    window.addEventListener('chatzo-gift-combo-start', handleComboStart);
    return () => {
      window.removeEventListener('chatzo-gift-combo-start', handleComboStart);
      if (giftComboTimerRef.current) {
        clearTimeout(giftComboTimerRef.current);
      }
    };
  }, []);

  const handleComboSlotClick = () => {
    if (!activeGiftCombo) return;
    const { gift, recipientIds, unitCombo, streakCount } = activeGiftCombo;

    // Strictly allow combo gifting only to users still sitting on a mic seat
    const seatedTargets: { recipientId: string; seatIdx: number }[] = [];
    recipientIds.forEach((rid) => {
      const seatIdx = (activeRoom?.seats || []).findIndex(
        (s) =>
          Boolean(s?.user?.id) &&
          (s.user!.id === rid || (Boolean(s.user!.uniqueId) && s.user!.uniqueId === rid))
      );
      if (seatIdx >= 0) {
        seatedTargets.push({ recipientId: rid, seatIdx });
      } else if (
        rid === user.id &&
        mySeatIndex !== null &&
        mySeatIndex !== undefined &&
        mySeatIndex >= 0
      ) {
        seatedTargets.push({ recipientId: rid, seatIdx: mySeatIndex });
      }
    });

    if (seatedTargets.length === 0) {
      showToast('🎁 Gift sirf mic seat par baithe user ko hi send ho sakta hai!', 'error');
      setActiveGiftCombo(null);
      return;
    }

    const singleDiamondPrice = gift.coinPrice || gift.diamondPrice || 100;
    const neededDiamonds = singleDiamondPrice * unitCombo * seatedTargets.length;
    const availDiamonds = Math.max(0, Number(user.diamonds) || 0);

    if (availDiamonds < neededDiamonds) {
      showToast(
        `Insufficient Diamonds! Need ${neededDiamonds.toLocaleString()} 💎 for Combo.`,
        'error'
      );
      setActiveGiftCombo(null);
      setCurrentScreen('wallet');
      return;
    }

    soundEngine.playClick();

    const nextStreak = streakCount + 1;

    if (giftComboTimerRef.current) {
      clearTimeout(giftComboTimerRef.current);
    }

    setActiveGiftCombo({
      gift,
      recipientIds: seatedTargets.map((t) => t.recipientId),
      unitCombo,
      streakCount: nextStreak,
      pulseKey: Date.now(),
    });

    giftComboTimerRef.current = setTimeout(() => {
      setActiveGiftCombo(null);
    }, 6000);

    seatedTargets.forEach(({ recipientId, seatIdx }) => {
      sendGift(recipientId, gift, unitCombo, seatIdx);
    });
  };

  // Floating 'Quick Reaction' Bar over Stage (Hearts, Thumbs up, Fire, etc.)
  const [floatingStageReactions, setFloatingStageReactions] = useState<TransientFloatingReaction[]>([]);

  const handleSendQuickReaction = (reaction: QuickReactionItemDef) => {
    // Generate 1 to 2 transient floating reactions for natural, lively drift across stage
    const burstCount = 1 + (Math.random() > 0.55 ? 1 : 0);
    const newItems: TransientFloatingReaction[] = Array.from({ length: burstCount }).map((_, i) => ({
      id: `stage-react-${Date.now()}-${Math.random().toString(36).substring(2, 7)}-${i}`,
      emoji: reaction.emoji,
      label: reaction.label,
      soundType: reaction.sound,
      senderName: user.name,
      senderAvatar: user.avatar,
      startX: 12 + Math.random() * 76, // 12% to 88% width across stage
      swayDistance: (Math.random() - 0.5) * 55,
      scale: 0.95 + Math.random() * 0.45,
      rotate: (Math.random() - 0.5) * 36,
      duration: 2.2 + Math.random() * 0.7,
      glowColor: reaction.glow,
    }));

    setFloatingStageReactions((prev) => [...prev.slice(-35), ...newItems]);
  };

  const handleRemoveStageReaction = (id: string) => {
    setFloatingStageReactions((prev) => prev.filter((r) => r.id !== id));
  };

  // Exclusive Birthday Party Room & Admin Verification State
  const [isBirthdayApplyOpen, setIsBirthdayApplyOpen] = useState(false);
  const [isBirthdayRoomOpen, setIsBirthdayRoomOpen] = useState(false);
  const [birthdayPartyDetails, setBirthdayPartyDetails] = useState<BirthdayPartyDetails | null>({
    starName: 'Ali Mansuri',
    starAvatar: DEFAULT_AVATAR_DATA_URI,
    title: "Ali's Birthday Party 🎂",
    role: 'Birthday Queen',
    date: 'Tonight at 9:00 PM',
    seatCapacity: 12,
    wishText: 'Join the grand celebration! Cake, music, royal stage & luxury gifting! 🎈✨',
    isVerified: true,
    ticketId: 'B-PARTY-123456',
  });

  const [isOfficialHelpdeskOpen, setIsOfficialHelpdeskOpen] = useState(false);
  const [isOfficialAdminsModalOpen, setIsOfficialAdminsModalOpen] = useState(false);
  const [activeHelpdeskTopic, setActiveHelpdeskTopic] = useState<HelpdeskTopic>(OFFICIAL_HELPDESK_TOPICS[0]);

  // Seat Admin / Owner options modal state
  const [adminSeatTargetIndex, setAdminSeatTargetIndex] = useState<number | null>(null);
  // Simulated guest toggle for admin/developer to test normal user perspective instantly
  const [isSimulatedGuest, setIsSimulatedGuest] = useState(false);

  useEffect(() => {
    setIsSimulatedGuest(false);
  }, [activeRoom?.id]);

  // Seat User Invite Picker & Invitation Dialog state
  const [seatInviteTargetIndex, setSeatInviteTargetIndex] = useState<number | null>(null);
  const [isSeatInvitePickerOpen, setIsSeatInvitePickerOpen] = useState(false);
  const incomingSeatInvite =
    activeRoom?.seatInvite &&
    activeRoom.seatInvite.invitedUser?.id === user.id
      ? activeRoom.seatInvite
      : null;

  // Quick Room Switcher Modal state
  const [isQuickRoomListOpen, setIsQuickRoomListOpen] = useState(false);

  // Active audio rooms for quick switcher
  const availableAudioRooms = useMemo(() => {
    if (!rooms || rooms.length === 0) return [];
    return rooms;
  }, [rooms]);

  // Check if any modal or bottom sheet is open
  const isAnyModalOpen = Boolean(
    isChatInputOpen ||
    isInboxOpen ||
    isEmojiDrawerOpen ||
    isToolsOpen ||
    isSettingsOpen ||
    isRoomManagementOpen ||
    isAvatarCustomizationOpen ||
    isCoinGamesModalOpen ||
    isGiftModalOpen ||
    isInviteModalOpen ||
    isRoomTasksModalOpen ||
    isDailyContributorsModalOpen ||
    isLeaveConfirmOpen ||
    isOnlineUsersModalOpen ||
    selectedSeatUser ||
    reportingTargetUser ||
    isSeatEmojiMenuOpen ||
    isSeatSwitcherOpen ||
    isBirthdayApplyOpen ||
    isBirthdayRoomOpen ||
    isOfficialHelpdeskOpen ||
    isOfficialAdminsModalOpen ||
    adminSeatTargetIndex !== null ||
    isSeatInvitePickerOpen ||
    incomingSeatInvite ||
    isMusicPlayerOpen ||
    isRoomDetailOpen ||
    isRocketFutureOpen ||
    isQuickRoomListOpen ||
    isGameHubOpen ||
    isLudoModeOpen ||
    isLucky7Open ||
    isRechargeModalOpen ||
    selectedCharismaSeatIndex !== null ||
    isCustomizationShopOpen ||
    isVipGlowStudioOpen
  );

  // Priority 1 Back Gesture Handler: Close any open room modal/drawer first before minimizing the room
  const closeTopRoomModalRef = useRef<() => boolean>(() => false);
  closeTopRoomModalRef.current = () => {
    if (isRoomMinimized) return false;
    if (isLeaveConfirmOpen) {
      setIsLeaveConfirmOpen(false);
      return true;
    }
    if (isRechargeModalOpen) {
      setIsRechargeModalOpen(false);
      return true;
    }
    if (selectedCharismaSeatIndex !== null) {
      setSelectedCharismaSeatIndex(null);
      return true;
    }
    if (reportingTargetUser) {
      setReportingTargetUser(null);
      return true;
    }
    if (selectedSeatUser) {
      setSelectedSeatUser(null);
      return true;
    }
    if (adminSeatTargetIndex !== null) {
      setAdminSeatTargetIndex(null);
      return true;
    }
    if (incomingSeatInvite) {
      handleRejectSeatInvite();
      return true;
    }
    if (isSeatInvitePickerOpen) {
      setIsSeatInvitePickerOpen(false);
      return true;
    }
    if (isGiftModalOpen) {
      setIsGiftModalOpen(false);
      return true;
    }
    if (isMusicPlayerOpen) {
      setIsMusicPlayerOpen(false);
      return true;
    }
    if (isToolsOpen) {
      setIsToolsOpen(false);
      return true;
    }
    if (isCoinGamesModalOpen) {
      setIsCoinGamesModalOpen(false);
      return true;
    }
    if (isGameHubOpen) {
      setIsGameHubOpen(false);
      return true;
    }
    if (isLudoModeOpen && liveLudoSession) {
      setDismissedLudoSessionId(liveLudoSession.sessionId);
      return true;
    }
    if (isLucky7Open) {
      setIsLucky7Open(false);
      return true;
    }
    if (isInviteModalOpen) {
      setIsInviteModalOpen(false);
      return true;
    }
    if (isOnlineUsersModalOpen) {
      setIsOnlineUsersModalOpen(false);
      return true;
    }
    if (isDailyContributorsModalOpen) {
      setIsDailyContributorsModalOpen(false);
      return true;
    }
    if (isRoomTasksModalOpen) {
      setIsRoomTasksModalOpen(false);
      return true;
    }
    if (isRoomManagementOpen) {
      setIsRoomManagementOpen(false);
      return true;
    }
    if (isAvatarCustomizationOpen) {
      setIsAvatarCustomizationOpen(false);
      return true;
    }
    if (isCustomizationShopOpen) {
      setIsCustomizationShopOpen(false);
      return true;
    }
    if (isVipGlowStudioOpen) {
      setIsVipGlowStudioOpen(false);
      return true;
    }
    if (isSeatEmojiMenuOpen) {
      setIsSeatEmojiMenuOpen(false);
      return true;
    }
    if (isSeatSwitcherOpen) {
      setIsSeatSwitcherOpen(false);
      return true;
    }
    if (isEmojiDrawerOpen) {
      setIsEmojiDrawerOpen(false);
      return true;
    }
    if (isInboxOpen) {
      setIsInboxOpen(false);
      return true;
    }
    if (isSettingsOpen) {
      setIsSettingsOpen(false);
      return true;
    }
    if (isChatInputOpen) {
      setIsChatInputOpen(false);
      return true;
    }
    if (isBirthdayApplyOpen) {
      setIsBirthdayApplyOpen(false);
      return true;
    }
    if (isBirthdayRoomOpen) {
      setIsBirthdayRoomOpen(false);
      return true;
    }
    if (isOfficialHelpdeskOpen) {
      setIsOfficialHelpdeskOpen(false);
      return true;
    }
    if (isOfficialAdminsModalOpen) {
      setIsOfficialAdminsModalOpen(false);
      return true;
    }
    if (isRocketFutureOpen) {
      setIsRocketFutureOpen(false);
      return true;
    }
    if (isQuickRoomListOpen) {
      setIsQuickRoomListOpen(false);
      return true;
    }
    if (isRoomDetailOpen) {
      setIsRoomDetailOpen(false);
      return true;
    }
    return false;
  };

  useEffect(() => {
    const handleCloseModalEvent = (e: Event) => {
      if (closeTopRoomModalRef.current()) {
        e.preventDefault();
      }
    };
    window.addEventListener('chatzo-close-top-modal', handleCloseModalEvent);
    return () => window.removeEventListener('chatzo-close-top-modal', handleCloseModalEvent);
  }, []);

  // Real-time Firestore presence for online members inside this room
  const [liveRoomMembers, setLiveRoomMembers] = useState<User[]>([]);
  const [hasLoadedRoomMembers, setHasLoadedRoomMembers] = useState(false);
  const [liveEntryBanner, setLiveEntryBanner] = useState<{
    id: string;
    user: User;
    kind: 'enter' | 'leave';
  } | null>(null);
  const liveEntryTimerRef = useRef<number | null>(null);
  const lastPresenceBannerKeyRef = useRef<{ key: string; at: number }>({ key: '', at: 0 });
  const latestUserRef = useRef<User>(user);

  const showLivePresenceBanner = useCallback(
    (targetUser: User, kind: 'enter' | 'leave', id?: string) => {
      if (!targetUser?.id) return;
      const dedupeKey = `${kind}:${targetUser.id}`;
      const now = Date.now();
      if (
        lastPresenceBannerKeyRef.current.key === dedupeKey &&
        now - lastPresenceBannerKeyRef.current.at < 3500
      ) {
        return;
      }
      lastPresenceBannerKeyRef.current = { key: dedupeKey, at: now };

      setLiveEntryBanner({
        id: id || `${kind}-${targetUser.id}-${now}`,
        user: targetUser,
        kind,
      });
      if (liveEntryTimerRef.current) {
        window.clearTimeout(liveEntryTimerRef.current);
      }
      liveEntryTimerRef.current = window.setTimeout(() => {
        setLiveEntryBanner(null);
        liveEntryTimerRef.current = null;
      }, 4500);
    },
    []
  );

  useEffect(() => {
    latestUserRef.current = user;
  }, [user]);

  // Listen to real-time room entry & exit notices (broadcast for BOTH VIP and regular users)
  useEffect(() => {
    if (!activeRoom?.id) {
      setLiveEntryBanner(null);
      return;
    }
    // Show floating entry banner immediately for the current user upon mounting into the room
    if (latestUserRef.current?.id) {
      showLivePresenceBanner(
        latestUserRef.current,
        'enter',
        `self-enter-${activeRoom.id}-${latestUserRef.current.id}`
      );
    }
    const handleEntryNotice = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (!detail || !detail.user?.id || detail.roomId !== activeRoom.id) return;
      showLivePresenceBanner(detail.user as User, 'enter', detail.id);
    };
    const handleExitNotice = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (!detail || !detail.user?.id || detail.roomId !== activeRoom.id) return;
      showLivePresenceBanner(detail.user as User, 'leave', detail.id);
    };
    window.addEventListener('chatzo-room-entry-notice', handleEntryNotice as EventListener);
    window.addEventListener('chatzo-room-exit-notice', handleExitNotice as EventListener);
    return () => {
      window.removeEventListener('chatzo-room-entry-notice', handleEntryNotice as EventListener);
      window.removeEventListener('chatzo-room-exit-notice', handleExitNotice as EventListener);
      if (liveEntryTimerRef.current) {
        window.clearTimeout(liveEntryTimerRef.current);
        liveEntryTimerRef.current = null;
      }
    };
  }, [activeRoom?.id, showLivePresenceBanner]);

  const showLivePresenceBannerRef = useRef(showLivePresenceBanner);
  useEffect(() => {
    showLivePresenceBannerRef.current = showLivePresenceBanner;
  }, [showLivePresenceBanner]);

  const activeRemotePeersLiveRef = useRef(activeRemotePeers);
  activeRemotePeersLiveRef.current = activeRemotePeers;
  const remoteStreamsLiveRef = useRef(remoteStreams);
  remoteStreamsLiveRef.current = remoteStreams;
  const activeRoomLiveRef = useRef(activeRoom);
  activeRoomLiveRef.current = activeRoom;
  const isRoomMinimizedLiveRef = useRef(isRoomMinimized);
  isRoomMinimizedLiveRef.current = isRoomMinimized;

  const hasActiveZegoAudioForUser = useCallback(
    (targetUid?: string | null, targetUniqueId?: string | null): boolean => {
      const candidateKeys = new Set<string>();
      const cleanUid = sanitizeIdToken(targetUid);
      const cleanUnique = sanitizeIdToken(targetUniqueId);
      if (cleanUid) candidateKeys.add(cleanUid);
      if (cleanUnique) candidateKeys.add(cleanUnique);

      const curSeats = activeRoomLiveRef.current?.seats || [];
      for (const s of curSeats) {
        if (isSeatMatchingUser(s, cleanUid, cleanUnique)) {
          resolveSeatIdentity(s).allKeys.forEach((k) => candidateKeys.add(k));
        }
      }
      if (candidateKeys.size === 0) return false;

      for (const peer of activeRemotePeersLiveRef.current || []) {
        const peerUid = sanitizeIdToken(peer.zegoUserId);
        if (peerUid && candidateKeys.has(peerUid)) return true;
      }
      for (const streamKey of Object.keys(remoteStreamsLiveRef.current || {})) {
        const cleanStreamKey = sanitizeIdToken(streamKey);
        if (cleanStreamKey && candidateKeys.has(cleanStreamKey)) return true;
      }
      if (hasAnyRemoteVoiceStateKey(candidateKeys)) return true;
      return false;
    },
    []
  );

  const [rtdbRoomPresence, setRtdbRoomPresence] = useState<RtdbRoomPresenceSnapshot>({
    isLive: false,
    members: {},
    seatHolders: {},
  });

  useEffect(() => {
    if (!activeRoom?.id || !user?.id) {
      setLiveRoomMembers([]);
      setHasLoadedRoomMembers(false);
      setRtdbRoomPresence({ isLive: false, members: {}, seatHolders: {} });
      return;
    }
    setHasLoadedRoomMembers(false);

    const roomId = activeRoom.id;
    const currentUid = user.id;
    const myMemberRef = doc(db, 'rooms', roomId, 'members', currentUid);
    let isDisposed = false;
    const pendingVacateTimers = new Map<string, ReturnType<typeof setTimeout>>();
    const latestMemberDocsMap = new Map<string, any>();
    let latestRtdbSnap: RtdbRoomPresenceSnapshot = {
      isLive: false,
      members: {},
      seatHolders: {},
    };
    let lastRoomHeartbeatWrittenAt = 0;

    const writePresence = (isInitial: boolean = false) => {
      if (isDisposed) return;
      const u = latestUserRef.current;
      if (!u?.id) return;
      const now = Date.now();
      const serialized = serializeUserForSeat(u);
      setDoc(
        myMemberRef,
        {
          ...serialized,
          uid: u.id,
          id: u.id,
          userId: u.uniqueId || '',
          uniqueId: u.uniqueId || '',
          frame: serialized?.avatarFrame || '',
          ...(isInitial ? { joinedTimeMs: now, joinedAt: serverTimestamp() } : {}),
          lastSeen: serverTimestamp(),
          lastSeenMs: now,
          lastActive: serverTimestamp(),
          lastActiveMs: now,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(() => {});

      const myCurSeat = (activeRoomLiveRef.current?.seats || []).findIndex((s) =>
        isSeatMatchingUser(s, u.id, u.uniqueId)
      );
      if (isInitial) {
        registerRtdbRoomMemberPresence({
          roomId,
          userId: u.id,
          uniqueId: u.uniqueId,
          name: u.name,
          avatar: serialized?.avatar || '',
          seatIndex: myCurSeat >= 0 ? myCurSeat : null,
        }).catch(() => {});
      } else {
        updateRtdbRoomMemberHeartbeat({
          roomId,
          userId: u.id,
          seatIndex: myCurSeat >= 0 ? myCurSeat : null,
        }).catch(() => {});
      }

      if (isInitial || now - lastRoomHeartbeatWrittenAt >= 15000) {
        lastRoomHeartbeatWrittenAt = now;
        setDoc(
          doc(db, 'rooms', roomId),
          { lastPresenceHeartbeatMs: now },
          { merge: true }
        ).catch(() => {});
      }
    };

    const vacateUserSeatsInFirestore = (targetUid: string, forceGhostClear: boolean = false) => {
      if (!targetUid) return;
      if (!forceGhostClear && hasActiveZegoAudioForUser(targetUid)) return;
      const roomDocRef = doc(db, 'rooms', roomId);
      const vacatedSlots: Array<ReturnType<typeof buildFirestoreSeatSlot>> = [];
      runTransaction(db, async (tx) => {
        const roomSnap = await tx.get(roomDocRef);
        if (!roomSnap.exists()) return;
        const data = roomSnap.data();
        const rawSeats: any[] = Array.isArray(data.seats) ? [...data.seats] : [];
        let changed = false;
        vacatedSlots.length = 0;
        const nextSeats = rawSeats.map((s, idx) => {
          const identity = resolveSeatIdentity(s);
          if (identity.allKeys.includes(targetUid)) {
            if (!forceGhostClear && hasActiveZegoAudioForUser(identity.occupantId, identity.uniqueId)) {
              return s;
            }
            changed = true;
            const cleared = buildFirestoreSeatSlot(idx, null, {
              isLocked: Boolean(s?.isLocked || s?.locked),
            });
            vacatedSlots.push(cleared);
            return cleared;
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
        if (!changed) return;
        tx.update(roomDocRef, {
          seats: nextSeats,
          updatedAt: serverTimestamp(),
        });
      })
        .then(() => {
          if (vacatedSlots.length > 0) {
            syncRoomSeatDocs(roomId, vacatedSlots);
          }
        })
        .catch(() => {});
    };

    const scheduleVerifiedGhostVacate = (targetUid: string, forceWhenDisconnected: boolean = false) => {
      if (!targetUid || targetUid === currentUid) return;
      if (!forceWhenDisconnected && hasActiveZegoAudioForUser(targetUid)) return;
      if (pendingVacateTimers.has(targetUid)) return;
      const timer = setTimeout(async () => {
        pendingVacateTimers.delete(targetUid);
        if (isDisposed) return;
        try {
          const memberSnap = await getDoc(doc(db, 'rooms', roomId, 'members', targetUid));
          const rtdbM = latestRtdbSnap.isLive ? latestRtdbSnap.members[targetUid] : null;
          if (
            memberSnap.exists() &&
            isRoomMemberPresenceActive({
              uid: targetUid,
              memberDoc: memberSnap.data({ serverTimestamps: 'estimate' }),
              rtdbMember: rtdbM,
              isRtdbLive: latestRtdbSnap.isLive,
              selfUid: currentUid,
              nowMs: Date.now(),
              staleThresholdMs: ROOM_PRESENCE_STALE_THRESHOLD_MS,
            })
          ) {
            return;
          }
          if (memberSnap.exists()) {
            deleteDoc(doc(db, 'rooms', roomId, 'members', targetUid)).catch(() => {});
          }
          vacateUserSeatsInFirestore(targetUid, true);
        } catch {
          // On network error, never falsely kick a seated user
        }
      }, 2200);
      pendingVacateTimers.set(targetUid, timer);
    };

    const cancelPendingGhostVacate = (targetUid: string) => {
      const existing = pendingVacateTimers.get(targetUid);
      if (existing) {
        clearTimeout(existing);
        pendingVacateTimers.delete(targetUid);
      }
    };

    const isInvalidOrLegacyMember = (uid: string, d: any) =>
      uid.startsWith('aud-') ||
      uid.startsWith('audience-sim-') ||
      uid.startsWith('guest') ||
      /^u\d+$/.test(uid) ||
      (d?.name && String(d.name).toLowerCase().includes('guest'));

    const recomputeActiveRoomMembers = () => {
      if (isDisposed) return;
      const now = Date.now();
      const list: User[] = [];
      const staleUids: string[] = [];
      const activeIds = new Set<string>();
      let selfPresentInSnap = false;

      latestMemberDocsMap.forEach((d, uid) => {
        if (uid === currentUid) {
          selfPresentInSnap = true;
        }
        if (isInvalidOrLegacyMember(uid, d)) {
          deleteDoc(doc(db, 'rooms', roomId, 'members', uid)).catch(() => {});
          staleUids.push(uid);
          return;
        }

        const rtdbM = latestRtdbSnap.isLive ? latestRtdbSnap.members[uid] : null;
        const active = isRoomMemberPresenceActive({
          uid,
          memberDoc: d,
          rtdbMember: rtdbM,
          isRtdbLive: latestRtdbSnap.isLive,
          selfUid: currentUid,
          nowMs: now,
          staleThresholdMs: ROOM_PRESENCE_STALE_THRESHOLD_MS,
        });

        if (!active) {
          staleUids.push(uid);
          deleteDoc(doc(db, 'rooms', roomId, 'members', uid)).catch(() => {});
          return;
        }

        cancelPendingGhostVacate(uid);
        activeIds.add(uid);
        list.push({
          ...d,
          id: uid,
          uniqueId: d.uniqueId || d.userId || '',
          name: d.name || 'Chatzo User',
          username: d.username || `user_${uid.slice(0, 5)}`,
          avatar: d.avatar || DEFAULT_AVATAR_DATA_URI,
          avatarFrame: d.avatarFrame || d.frame || '',
          level: d.level || 1,
          vipTier: d.vipTier || 'none',
        } as User);
      });

      // Also check any seated users in activeRoom whose member doc is already gone/stale
      const curSeats = activeRoomLiveRef.current?.seats || [];
      curSeats.forEach((seat) => {
        const identity = resolveSeatIdentity(seat);
        if (!identity.occupantId || identity.occupantId === currentUid) return;
        const isActiveByMember = identity.allKeys.some((k) => activeIds.has(k));
        const isActiveByRtdbSeat = Boolean(
          latestRtdbSnap.isLive &&
            identity.allKeys.some((k) => Boolean(latestRtdbSnap.seatHolders[k]))
        );
        const occupiedAt = typeof seat?.occupiedAt === 'number' ? seat.occupiedAt : 0;
        const withinFreshSeatGrace = occupiedAt > 0 && now - occupiedAt <= 8000;
        if (!isActiveByMember && !isActiveByRtdbSeat && !withinFreshSeatGrace) {
          scheduleVerifiedGhostVacate(identity.occupantId, true);
        }
      });

      if (!selfPresentInSnap && !isDisposed && latestMemberDocsMap.size > 0) {
        writePresence(false);
      }

      setLiveRoomMembers(list);
      if (staleUids.length > 0) {
        staleUids.forEach((goneUid) => scheduleVerifiedGhostVacate(goneUid, true));
      }
    };

    // Register current real user in room online members subcollection & RTDB onDisconnect()
    writePresence(true);

    const heartbeatTimer = window.setInterval(() => {
      writePresence(false);
    }, ROOM_PRESENCE_HEARTBEAT_MS);

    // Periodically sweep expired members (>28s without heartbeat/RTDB) even if no doc change event arrives
    const staleSweepTimer = window.setInterval(() => {
      recomputeActiveRoomMembers();
    }, 5000);

    const handleVisibilityResume = () => {
      if (document.visibilityState === 'visible') {
        writePresence(true);
      }
    };
    const handlePageShowOrFocus = () => {
      writePresence(true);
    };
    document.addEventListener('visibilitychange', handleVisibilityResume);
    window.addEventListener('pageshow', handlePageShowOrFocus);
    window.addEventListener('focus', handlePageShowOrFocus);

    const unsubRtdbPresence = subscribeToRtdbRoomPresence(roomId, (rtdbSnap) => {
      if (isDisposed) return;
      latestRtdbSnap = rtdbSnap;
      setRtdbRoomPresence(rtdbSnap);
      recomputeActiveRoomMembers();
    });

    const membersRef = collection(db, 'rooms', roomId, 'members');
    let hasInitialMembersSnap = false;

    const unsubscribeMembers = onSnapshot(
      membersRef,
      (snap) => {
        if (isDisposed) return;
        const now = Date.now();
        const removedUids: string[] = [];

        if (hasInitialMembersSnap) {
          snap.docChanges().forEach((change) => {
            const uid = change.doc.id;
            const d = change.doc.data({ serverTimestamps: 'estimate' }) as any;
            if (!uid || uid === currentUid || isInvalidOrLegacyMember(uid, d)) return;

            const changedUser: User = {
              ...d,
              id: uid,
              uniqueId: d?.uniqueId || d?.userId || '',
              name: d?.name || 'Chatzo User',
              username: d?.username || `user_${uid.slice(0, 5)}`,
              avatar: d?.avatar || DEFAULT_AVATAR_DATA_URI,
              avatarFrame: d?.avatarFrame || d?.frame || '',
              level: d?.level || 1,
              vipTier: d?.vipTier || 'none',
            } as User;

            if (change.type === 'added') {
              const isFresh = isRoomMemberPresenceActive({
                uid,
                memberDoc: d,
                rtdbMember: latestRtdbSnap.isLive ? latestRtdbSnap.members[uid] : null,
                isRtdbLive: latestRtdbSnap.isLive,
                selfUid: currentUid,
                nowMs: now,
                staleThresholdMs: ROOM_PRESENCE_STALE_THRESHOLD_MS,
              });
              if (isFresh) {
                cancelPendingGhostVacate(uid);
                showLivePresenceBannerRef.current(changedUser, 'enter', `member-add-${uid}-${now}`);
              }
            } else if (change.type === 'removed') {
              removedUids.push(uid);
              showLivePresenceBannerRef.current(changedUser, 'leave', `member-rem-${uid}-${now}`);
            }
          });
        }
        hasInitialMembersSnap = true;

        latestMemberDocsMap.clear();
        snap.forEach((docSnap) => {
          latestMemberDocsMap.set(
            docSnap.id,
            docSnap.data({ serverTimestamps: 'estimate' }) as any
          );
        });

        setHasLoadedRoomMembers(true);
        recomputeActiveRoomMembers();

        if (removedUids.length > 0) {
          removedUids.forEach((goneUid) => scheduleVerifiedGhostVacate(goneUid, true));
        }
      },
      () => {}
    );

    return () => {
      isDisposed = true;
      window.clearInterval(heartbeatTimer);
      window.clearInterval(staleSweepTimer);
      pendingVacateTimers.forEach((timer) => clearTimeout(timer));
      pendingVacateTimers.clear();
      document.removeEventListener('visibilitychange', handleVisibilityResume);
      window.removeEventListener('pageshow', handlePageShowOrFocus);
      window.removeEventListener('focus', handlePageShowOrFocus);
      unsubRtdbPresence();
      unsubscribeMembers();
      const stillInThisRoom =
        activeRoomLiveRef.current?.id === roomId || isRoomMinimizedLiveRef.current;
      if (!stillInThisRoom) {
        deleteDoc(myMemberRef).catch(() => {});
      }
    };
  }, [activeRoom?.id, user?.id, hasActiveZegoAudioForUser]);

  // Real chatroom members who are in audience / room but not currently on any seat (no fake/guest IDs)
  const roomListeners = useMemo(() => {
    const seatedUserIds = new Set<string>();
    (activeRoom?.seats || []).forEach((s) => {
      if (s?.user?.id) seatedUserIds.add(s.user.id);
    });
    const uniqueMap = new Map<string, User>();
    liveRoomMembers.forEach((u) => {
      if (
        u?.id &&
        !seatedUserIds.has(u.id) &&
        !uniqueMap.has(u.id) &&
        !u.id.startsWith('aud-') &&
        !u.id.startsWith('audience-sim-') &&
        !u.id.startsWith('guest') &&
        !/^u\d+$/.test(u.id)
      ) {
        uniqueMap.set(u.id, u);
      }
    });
    return Array.from(uniqueMap.values());
  }, [activeRoom?.seats, liveRoomMembers]);

  // Complete list of ONLY the real users currently present in this room right now
  const roomOnlineMembers: RoomOnlineMember[] = useMemo(() => {
    const list: RoomOnlineMember[] = [];
    const addedIds = new Set<string>();

    const isFakeOrGuestId = (uid?: string, name?: string) => {
      if (!uid) return true;
      if (
        uid.startsWith('aud-') ||
        uid.startsWith('audience-sim-') ||
        uid.startsWith('guest') ||
        /^u\d+$/.test(uid) ||
        (name && name.toLowerCase().includes('guest'))
      ) {
        return true;
      }
      return false;
    };

    const presentMemberIds = new Set<string>();
    if (user?.id) presentMemberIds.add(user.id);
    liveRoomMembers.forEach((m) => {
      if (m?.id) presentMemberIds.add(m.id);
    });
    if (rtdbRoomPresence.isLive) {
      Object.entries(rtdbRoomPresence.members).forEach(([uid, rm]) => {
        if (rm && rm.online !== false) presentMemberIds.add(uid);
      });
    }

    const nowPresenceMs = Date.now();

    // 1. Seated users (only include active/freshly seated users; exclude expired ghost seats)
    (activeRoom?.seats || []).forEach((seat) => {
      if (
        seat.user &&
        !addedIds.has(seat.user.id) &&
        !isFakeOrGuestId(seat.user.id, seat.user.name)
      ) {
        const seatUid = seat.user.id;
        const isActiveMember = presentMemberIds.has(seatUid);
        const isActiveRtdbSeat = Boolean(
          rtdbRoomPresence.isLive && rtdbRoomPresence.seatHolders[seatUid]
        );
        const withinFreshSeatGrace =
          typeof seat.occupiedAt === 'number' && nowPresenceMs - seat.occupiedAt <= 8000;
        if (hasLoadedRoomMembers && !isActiveMember && !isActiveRtdbSeat && !withinFreshSeatGrace) {
          return;
        }
        const isHostUser = activeRoom?.host?.id === seat.user.id;
        list.push({
          user: seat.user,
          role: isHostUser
            ? 'host'
            : seat.role === 'chatzo_official_admin'
            ? 'official_admin'
            : seat.role === 'admin'
            ? 'admin'
            : seat.role === 'moderator'
            ? 'moderator'
            : 'seated',
          seatIndex: seat.index,
        });
        addedIds.add(seat.user.id);
      }
    });

    // 2. Host (ONLY if the host is actually present in the room right now and not already added via a seat)
    if (
      activeRoom?.host?.id &&
      !addedIds.has(activeRoom.host.id) &&
      presentMemberIds.has(activeRoom.host.id) &&
      !isFakeOrGuestId(activeRoom.host.id, activeRoom.host.name)
    ) {
      list.push({
        user: activeRoom.host,
        role: 'host',
      });
      addedIds.add(activeRoom.host.id);
    }

    // 3. Current user (if not already added via seat or host)
    if (user?.id && !addedIds.has(user.id) && !isFakeOrGuestId(user.id, user.name)) {
      list.push({
        user,
        role: activeRoom?.host?.id === user.id ? 'host' : 'audience',
      });
      addedIds.add(user.id);
    }

    // 4. Other real audience listeners presently in the room
    roomListeners.forEach((listener) => {
      if (
        !addedIds.has(listener.id) &&
        presentMemberIds.has(listener.id) &&
        !isFakeOrGuestId(listener.id, listener.name)
      ) {
        list.push({
          user: listener,
          role: activeRoom?.host?.id === listener.id ? 'host' : 'audience',
        });
        addedIds.add(listener.id);
      }
    });

    return list;
  }, [
    activeRoom?.host,
    activeRoom?.seats,
    activeRoom?.isOfficialOffice,
    user,
    roomListeners,
    liveRoomMembers,
    hasLoadedRoomMembers,
    rtdbRoomPresence,
  ]);

  // Exact count of users presently inside this room right now
  const totalOnlineCount = useMemo(() => {
    return Math.max(1, roomOnlineMembers.length);
  }, [roomOnlineMembers.length]);

  // Keep room's onlineCount in sync with the exact present user count (only after members load)
  useEffect(() => {
    if (!activeRoom?.id || !hasLoadedRoomMembers) return;
    if (activeRoom.onlineCount !== totalOnlineCount) {
      setActiveRoom((prev) => (prev ? { ...prev, onlineCount: totalOnlineCount } : null));
      setDoc(
        doc(db, 'rooms', activeRoom.id),
        {
          onlineCount: totalOnlineCount,
          lastPresenceHeartbeatMs: Date.now(),
        },
        { merge: true }
      ).catch(() => {});
    }
  }, [activeRoom?.id, activeRoom?.onlineCount, totalOnlineCount, hasLoadedRoomMembers, setActiveRoom]);

  // Flowing online users queue for the top-right live strip under the Leave Room button
  const flowingRoomUsers = useMemo(() => {
    return roomOnlineMembers.slice(0, 16);
  }, [roomOnlineMembers]);

  // Chatroom Role resolution
  // In Chatzo Official Chatroom (20 seats): ONLY Main Admin 78350001 and users appointed by 78350001 have admin powers
  const liveSyncedRoom = useMemo(
    () => (activeRoom?.id ? rooms.find((r) => r.id === activeRoom.id) || null : null),
    [rooms, activeRoom?.id]
  );
  const effectiveRoomForRoles = useMemo(() => {
    if (!activeRoom) return null;
    const activeAdmins = Array.isArray(activeRoom.roomAdmins) ? activeRoom.roomAdmins : [];
    const fallbackAdmins = Array.isArray(liveSyncedRoom?.roomAdmins) ? liveSyncedRoom.roomAdmins : [];
    const mergedAdmins = activeAdmins.length > 0 ? activeAdmins : fallbackAdmins;
    return {
      ...activeRoom,
      roomAdmins: mergedAdmins,
      adminOnlyMusic:
        activeRoom.adminOnlyMusic !== undefined
          ? activeRoom.adminOnlyMusic
          : liveSyncedRoom?.adminOnlyMusic,
    };
  }, [activeRoom, liveSyncedRoom]);

  const isChatzoOfficial = isChatzoOfficialChatroom(effectiveRoomForRoles);
  const isOfficialMainAdmin = isMainOfficialRoomAdmin(user);
  const roomContextAdminIds = effectiveRoomForRoles?.id
    ? roomAdmins[effectiveRoomForRoles.id] || []
    : [];
  const isOfficialAppointedAdmin = effectiveRoomForRoles
    ? isAppointedOfficialRoomAdmin(effectiveRoomForRoles, user, roomContextAdminIds)
    : false;
  const isListedRoomAdmin = effectiveRoomForRoles
    ? isRoomAdminMemberMatch(effectiveRoomForRoles, user, roomContextAdminIds)
    : false;

  // Legacy Official Office helpdesk role check
  const isOfficialRoom = !!effectiveRoomForRoles?.isOfficialOffice;
  const isUserOfficialStaff =
    isUserSuperAdmin(user) ||
    chatzoOfficialAdmins.some((a) => a.id === user.id) ||
    user.role === 'chatzo_official_admin' ||
    user.role === 'superadmin' ||
    !!user.isOfficialAdmin;

  const myUidStr = String(user?.uniqueId || '').trim();
  const hostUidStr = String(
    effectiveRoomForRoles?.host?.uniqueId ||
      (effectiveRoomForRoles as any)?.hostCustomId ||
      ''
  ).trim();
  const hostIdStr = String(
    effectiveRoomForRoles?.host?.id || (effectiveRoomForRoles as any)?.hostUid || ''
  ).trim();
  const isRealRoomOwner = isChatzoOfficial
    ? isOfficialMainAdmin
    : Boolean(user?.id && hostIdStr && hostIdStr === user.id) ||
      Boolean(user?.id && effectiveRoomForRoles?.id === `user_room_${user.id}`) ||
      (Boolean(myUidStr) && Boolean(hostUidStr) && myUidStr === hostUidStr) ||
      myUidStr === CHATZO_OFFICIAL_MAIN_ADMIN_ID ||
      isOfficialMainAdmin ||
      (isUserSuperAdmin(user) && isUserSuperAdmin(effectiveRoomForRoles?.host));
  const isRealAdmin = isChatzoOfficial
    ? isOfficialMainAdmin || isOfficialAppointedAdmin
    : isOfficialRoom
    ? isUserOfficialStaff || isListedRoomAdmin
    : isOfficialMainAdmin || isUserSuperAdmin(user) || !!user.isAdmin || isListedRoomAdmin;
  const isRoomOwner = !isSimulatedGuest && isRealRoomOwner;
  const isRoomAdmin = !isSimulatedGuest && isRealAdmin;
  const canManageSeats = !isSimulatedGuest && (isRealRoomOwner || isRealAdmin);
  const viewerRole: 'owner' | 'admin' | 'visitor' = isRoomOwner
    ? 'owner'
    : isRoomAdmin
    ? 'admin'
    : 'visitor';
  const adminCanPlayMusic = effectiveRoomForRoles
    ? canRoomAdminPlayMusic(effectiveRoomForRoles, user)
    : true;
  const isPublicMusicEnabled = effectiveRoomForRoles?.adminOnlyMusic === false;
  const canControlRoomMusic = Boolean(
    isRoomOwner || (isRoomAdmin && adminCanPlayMusic) || isPublicMusicEnabled
  );

  // Helper: Resolve role ('owner' | 'admin' | 'visitor') for any user in activeRoom
  const getUserRoomRole = (
    targetUserId?: string,
    targetUniqueId?: string
  ): 'owner' | 'admin' | 'visitor' => {
    if (!effectiveRoomForRoles || (!targetUserId && !targetUniqueId)) return 'visitor';
    const cleanTargetId = String(targetUserId || '').trim();
    const cleanTargetUid = String(targetUniqueId || '').trim();
    if (
      cleanTargetUid === CHATZO_OFFICIAL_MAIN_ADMIN_ID ||
      (cleanTargetId === user.id && isOfficialMainAdmin)
    ) {
      return 'owner';
    }
    if (
      !isChatzoOfficial &&
      ((Boolean(cleanTargetId) &&
        (effectiveRoomForRoles.host?.id === cleanTargetId ||
          (effectiveRoomForRoles as any).hostUid === cleanTargetId ||
          effectiveRoomForRoles.id === `user_room_${cleanTargetId}`)) ||
        (Boolean(cleanTargetUid) &&
          (String(effectiveRoomForRoles.host?.uniqueId || '').trim() === cleanTargetUid ||
            String((effectiveRoomForRoles as any).hostCustomId || '').trim() === cleanTargetUid)))
    ) {
      return 'owner';
    }

    const inRoomAdminsList = Boolean(
      effectiveRoomForRoles.roomAdmins?.some((a) => {
        const entryIds = extractRoomAdminEntryIds(a);
        return (
          (Boolean(cleanTargetId) && entryIds.includes(cleanTargetId)) ||
          (Boolean(cleanTargetUid) && entryIds.includes(cleanTargetUid))
        );
      })
    );
    const inContextAdmins = Boolean(
      effectiveRoomForRoles.id &&
        ((Boolean(cleanTargetId) && roomContextAdminIds.includes(cleanTargetId)) ||
          (Boolean(cleanTargetUid) && roomContextAdminIds.includes(cleanTargetUid)))
    );
    const isOfficialStaffMember = Boolean(
      (isChatzoOfficial || isOfficialRoom) &&
        cleanTargetId &&
        chatzoOfficialAdmins.some((a) => a.id === cleanTargetId)
    );

    if (inRoomAdminsList || inContextAdmins || isOfficialStaffMember) {
      return 'admin';
    }
    return 'visitor';
  };

  // Owner-only helper: Promote any user to Admin or remove Admin status
  const handleToggleRoomAdminStatus = (targetUser: User) => {
    if (!activeRoom) return;
    if (!isRoomOwner) {
      showToast('👑 Only the Room Owner can promote or remove Admins!', 'error');
      return;
    }
    if (isChatzoOfficial && !isOfficialMainAdmin) {
      showToast(
        `Only Main Admin ID ${CHATZO_OFFICIAL_MAIN_ADMIN_ID} can grant or revoke admin here.`,
        'error'
      );
      return;
    }
    const existingAdmins = activeRoom.roomAdmins || [];
    const alreadyAdmin =
      existingAdmins.some(
        (a) =>
          a.userId === targetUser.id ||
          (Boolean(targetUser.uniqueId) && a.uniqueId === targetUser.uniqueId)
      ) || Boolean(roomAdmins[activeRoom.id]?.includes(targetUser.id));

    const updatedAdmins = alreadyAdmin
      ? existingAdmins.filter(
          (a) =>
            a.userId !== targetUser.id &&
            !(Boolean(targetUser.uniqueId) && a.uniqueId === targetUser.uniqueId)
        )
      : [
          ...existingAdmins,
          {
            userId: targetUser.id,
            uniqueId: targetUser.uniqueId || '',
            name: targetUser.name || 'Admin',
            avatar: targetUser.avatar || '',
            roleTitle: 'Room Admin',
            vipTier: targetUser.vipTier || 'VIP',
            addedAt: Date.now(),
            permissions: {
              canPlayMusic: true,
              canKick: true,
              canRemoveFromSeat: true,
              canTakeToSeat: true,
              canMuteMic: true,
            },
          },
        ];

    if (alreadyAdmin) {
      removeRoomAdmin(activeRoom.id, targetUser.id);
      showToast(`Removed Admin status from ${targetUser.name}`, 'info');
      sendRoomMessage(
        `🛡️ Room Owner ${user.name} removed Admin status from ${targetUser.name}.`,
        'action'
      );
    } else {
      assignRoomAdmin(activeRoom.id, targetUser.id);
      showToast(`👑 ${targetUser.name} promoted to Room Admin!`, 'success');
      sendRoomMessage(
        `👑 Room Owner ${user.name} promoted ${targetUser.name} to Room Admin!`,
        'action'
      );
    }

    setActiveRoom((prev) => (prev ? { ...prev, roomAdmins: updatedAdmins } : null));
    setDoc(
      doc(db, 'rooms', activeRoom.id),
      {
        roomAdmins: updatedAdmins,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(console.warn);
  };

  // Synchronized Room Background Music Player (Firestore rooms/{roomId}.musicState)
  // Owner & Admin can upload, play, pause, skip, and adjust volume (or everyone when adminOnlyMusic is false)
  const roomMusic = useRoomMusic({
    roomId: activeRoom?.id,
    currentUserId: user.id,
    currentUserName: user.name,
    currentUserAvatar: user.avatar,
    userRole: isRoomOwner ? 'host' : isRoomAdmin ? 'admin' : 'listener',
    canControlMusic: canControlRoomMusic,
    isSpeakerMuted: !isSpeakerOn,
    activeRoomMemberIds: useMemo(
      () => roomOnlineMembers.map((m) => m.user.id),
      [roomOnlineMembers]
    ),
    hasLoadedRoomMembers,
    onLockBlocked: (msg) => showToast(msg, 'error'),
  });

  // User mic speaking eligibility (seated on stage or host, and seat not muted)
  const isCurrentUserSeated = mySeatIndex !== null && mySeatIndex !== undefined;
  const isMyCurrentSeatMuted = Boolean(
    isCurrentUserSeated && activeRoom?.seats?.[mySeatIndex]?.isMuted
  );
  const canUserSpeak = (isCurrentUserSeated || isRealRoomOwner) && !isMyCurrentSeatMuted;

  // Automatically unlock mobile/PWA audio playback on any user interaction inside the room
  useEffect(() => {
    if (!isVoicePlaybackBlocked) return;
    const handleUnlock = () => {
      unlockAllRoomAudio().catch(() => {});
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true, once: true });
    window.addEventListener('touchstart', handleUnlock, { passive: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('touchstart', handleUnlock);
    };
  }, [isVoicePlaybackBlocked, unlockAllRoomAudio]);

  // Helpdesk question submission
  const handleSubmitHelpdeskQuestion = (topic: HelpdeskTopic, questionText: string) => {
    const ticketId = `CZ-${Math.floor(100000 + Math.random() * 900000)}`;
    sendRoomMessage(`🆘 [OFFICIAL HELPDESK #${ticketId}] ${topic.title}: "${questionText}"`);

    // Immediate authoritative reply from designated official admin or host in roomMessages
    setTimeout(() => {
      soundEngine.playSuccess();
      const admin =
        chatzoOfficialAdmins.find((a) => a.name === topic.adminName) ||
        chatzoOfficialAdmins[0] ||
        activeRoom?.host ||
        user;
      sendOfficialAdminMessage(
        admin,
        `👨‍💼 Hello @${user.name}! Regarding your inquiry on "${topic.title}": ${topic.quickResolution} Feel free to ask more!`
      );
      showToast(`👨‍💼 ${topic.adminName} replied to your Helpdesk ticket in live chat!`, 'success');
    }, 1200);
  };

  // Seat click handler:
  // - Owner or Admin clicking ANY seat (empty, locked, or occupied) -> opens SeatAdminActionModal popup menu
  // - Visitor clicking unlocked empty seat -> directly joins the seat
  // - Visitor clicking occupied seat -> opens UserProfileSheet
  const handleSeatClick = (seatIndex: number) => {
    soundEngine.playClick();
    if (!activeRoom) return;

    const seat = activeRoom.seats?.[seatIndex];
    const isCurrentUserSeat = mySeatIndex === seatIndex || seat?.user?.id === user.id;

    // Official Office Room: Seats are strictly reserved for Chatzo Official Admins
    if (activeRoom.isOfficialOffice && !canManageSeats) {
      if (seat?.user) {
        setSelectedSeatUser({
          user: seat.user,
          seatIndex,
          role: seat.adminTitle || seat.user.officialTitle || 'Official Admin',
        });
      } else {
        showToast(
          `🏢 Chatzo Official Office me sirf Official Admins ke liye seats reserved hain. Kripya 'Ask Helpdesk' se apni problem batayein!`,
          'info'
        );
        setIsOfficialHelpdeskOpen(true);
      }
      return;
    }

    // Clicking an occupied seat (has a user or current user) -> ALWAYS directly open UserProfileSheet dialog
    if (seat?.user || isCurrentUserSeat) {
      const targetUser = isCurrentUserSeat ? user : seat!.user!;
      setSelectedSeatUser({
        user: targetUser,
        seatIndex,
        role: targetUser.id === activeRoom?.host?.id ? 'Host' : 'Speaker',
      });
      return;
    }

    // Owner or Admin clicking an EMPTY or LOCKED seat -> show SeatAdminActionModal popup menu
    if (canManageSeats) {
      setAdminSeatTargetIndex(seatIndex);
      return;
    }

    // Visitor clicking an unlocked empty seat -> directly join the seat
    if (!seat?.user && !seat?.isLocked) {
      switchSeat(seatIndex);
      return;
    }

    // Visitor clicking a locked seat
    showToast(`🔒 Seat NO.${seatIndex + 1} locked hai! Invite se direct baith sakte hain.`, 'error');
  };

  const handleTakeSeatFromModal = (seatIndex: number) => {
    if (!activeRoom) return;
    const seat = activeRoom.seats?.[seatIndex];
    if (seat?.isLocked && !canManageSeats) {
      showToast(`🔒 Seat #${seatIndex + 1} locked hai! Invite se direct baith sakte hain.`, 'error');
      return;
    }
    setAdminSeatTargetIndex(null);
    switchSeat(seatIndex);
  };

  const handleOpenSeatInvitePicker = (seatIndex: number) => {
    setSeatInviteTargetIndex(seatIndex);
    setIsSeatInvitePickerOpen(true);
  };

  const handleInviteUserToSeat = (targetUser: User, seatIdx: number) => {
    soundEngine.playSuccess();
    showToast(`Seat invitation sent to ${targetUser.name} for Seat NO. ${seatIdx + 1}! 📨`, 'info');
    sendRoomMessage(`📨 ${user.name} invited ${targetUser.name} to Seat NO. ${seatIdx + 1}!`, 'action');

    const invitePayload = {
      inviter: serializeUserForSeat(user) as unknown as User,
      seatIndex: seatIdx,
      invitedUser: serializeUserForSeat(targetUser) as unknown as User,
      createdAt: Date.now(),
    };

    if (activeRoom) {
      const updated = { ...activeRoom, seatInvite: invitePayload };
      setActiveRoom(updated);
      setDoc(
        doc(db, 'rooms', activeRoom.id),
        { seatInvite: invitePayload, updatedAt: serverTimestamp() },
        { merge: true }
      ).catch(console.warn);
    }
  };

  const handleAcceptSeatInvite = () => {
    if (!activeRoom?.seatInvite || !activeRoom) return;
    const { seatIndex: seatIdx, invitedUser: targetUser } = activeRoom.seatInvite;
    soundEngine.playSuccess();

    if (targetUser.id === user.id) {
      switchSeat(seatIdx);
      showToast(`🎉 You took Seat NO. ${seatIdx + 1}!`, 'success');
      sendRoomMessage(`🎉 ${user.name} accepted invitation and took Seat NO. ${seatIdx + 1}!`, 'action');
    } else {
      // Place the invited user on the seat (even if locked)
      const currentSeats = [...(activeRoom.seats || [])];
      const updatedSeats = currentSeats.map((s, idx) => {
        if (idx === seatIdx) {
          return { ...s, user: targetUser };
        }
        if (s.user?.id === targetUser.id && idx !== seatIdx) {
          return { ...s, user: null };
        }
        return s;
      });
      setActiveRoom({ ...activeRoom, seats: updatedSeats, seatInvite: null });

      // Synchronize invited user seat placement to Cloud Firestore
      setDoc(
        doc(db, 'rooms', activeRoom.id),
        {
          seats: updatedSeats.map((s) => ({
            index: s.index,
            user: serializeUserForSeat(s.user),
            isMuted: Boolean(s.isMuted),
            isLocked: Boolean(s.isLocked),
            charisma: Number(s.charisma || 0),
            charismaContributors: sanitizeCharismaContributors(s.charismaContributors),
          })),
          seatInvite: null,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(console.warn);

      showToast(`🎉 ${targetUser.name} accepted your invitation and took Seat NO. ${seatIdx + 1}!`, 'success');
    }
  };

  const handleRejectSeatInvite = () => {
    if (!activeRoom?.seatInvite || !activeRoom) return;
    const { seatIndex: seatIdx, invitedUser: targetUser } = activeRoom.seatInvite;
    soundEngine.playClick();

    showToast(`❌ You declined seat invitation for Seat NO. ${seatIdx + 1}`, 'info');
    sendRoomMessage(`❌ ${targetUser.name} declined invitation for Seat NO. ${seatIdx + 1}`);

    const updatedRoom = { ...activeRoom, seatInvite: null };
    setActiveRoom(updatedRoom);
    setDoc(
      doc(db, 'rooms', activeRoom.id),
      { seatInvite: null, updatedAt: serverTimestamp() },
      { merge: true }
    ).catch(console.warn);
  };

  // Safety policy banner: shown for 5 seconds when room opens, then automatically hidden
  const [showSafetyNotice, setShowSafetyNotice] = useState(true);

  useEffect(() => {
    setShowSafetyNotice(true);
    const timer = setTimeout(() => {
      setShowSafetyNotice(false);
    }, 5000);
    return () => clearTimeout(timer);
  }, [activeRoom?.id]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Live 60-second heartbeat for Combined Multi-User Room Time (1 active min/user/min -> e.g. 3 users x 10 min = 30 min)
  useEffect(() => {
    const roomId = activeRoom?.id;
    const uid = user?.id;
    if (!roomId || !uid || uid.startsWith('u-')) return;

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      recordRoomActiveMinute(roomId).catch(() => {});
    }, 60000);

    return () => window.clearInterval(timer);
  }, [activeRoom?.id, user?.id]);

  const roomPoints = getSafeRoomPoints(activeRoom);
  const roomLevelProgress = calculateRoomLevelProgress(roomPoints);
  const storedLiveRoomLevel = clampRoomLevel(
    Number(activeRoom?.level ?? activeRoom?.roomLevel ?? 0) || 0
  );
  const currentRoomLevel = Math.max(storedLiveRoomLevel, roomLevelProgress.currentLevel);
  const currentRoomLevelConfig = getRoomLevelConfig(currentRoomLevel);
  const dynamicSeatCount = getRoomRenderSeatCount(activeRoom, currentRoomLevel);
  const roomExp = roomLevelProgress.currentPoints;
  const roomNextExp = roomLevelProgress.nextLevelPoints;
  const expPercent = roomLevelProgress.progressPercent;

  const handleSaveHeaderRoomName = async (e?: React.FormEvent) => {
    e?.preventDefault?.();
    if (!activeRoom?.id || isSavingHeaderRoomName) return;
    const trimmed = headerRoomNameInput.trim();
    if (!trimmed) {
      showToast('Room name cannot be empty.', 'error');
      return;
    }
    setIsSavingHeaderRoomName(true);
    try {
      const ok = await updateChatroomName(activeRoom.id, trimmed);
      if (ok) {
        setIsEditingHeaderRoomName(false);
      }
    } finally {
      setIsSavingHeaderRoomName(false);
    }
  };

  const dailyRoomSummary = useMemo(
    () => evaluateRoomDailyTasks(currentRoomLevel, activeRoom?.dailyRoomStats),
    [currentRoomLevel, activeRoom?.dailyRoomStats]
  );
  const completedTasksCount = dailyRoomSummary.completedCount;
  const totalTasksCount = dailyRoomSummary.totalCount;
  const todayRoomGiftDiamonds = dailyRoomSummary.dailyGiftDiamonds;
  const todayRoomContributors = dailyRoomSummary.contributors;

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    } else {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [roomMessages]);

  if (!activeRoom) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[100dvh] w-full bg-[#0d041a] text-white p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-full border-3 border-fuchsia-500 border-t-transparent animate-spin" />
        <div className="space-y-1">
          <h3 className="text-sm font-black tracking-wide text-white">Entering Voice Chatroom...</h3>
          <p className="text-xs text-purple-300/80">Connecting live seats & WebRTC audio...</p>
        </div>
        <button
          type="button"
          onClick={() => setCurrentScreen('home')}
          className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-purple-200 transition cursor-pointer"
        >
          Back to Lobby
        </button>
      </div>
    );
  }

  const myMuteEntry = (activeRoom?.mutedUsers || []).find((m) => m.userId === user?.id);

  const handleSendMessage = (e?: React.FormEvent) => {
    e?.preventDefault?.();
    if (myMuteEntry?.isChatMuted && !isRoomOwner) {
      soundEngine.playError();
      showToast('🔇 You are temporarily muted in room chat by the Host/Admin.', 'error');
      return;
    }
    if (!inputText.trim()) return;
    const msgText = inputText.trim();
    sendRoomMessage(msgText);
    setInputText('');
    setIsChatInputOpen(false);

    // If user is in the Official Office room, provide intelligent Official Admin resolution
    if (activeRoom.isOfficialOffice) {
      const lower = msgText.toLowerCase();
      setTimeout(() => {
        soundEngine.playSuccess();
        const fallbackResponder = activeRoom?.host || user;

        if (
          lower.includes('diamond') ||
          lower.includes('recharge') ||
          lower.includes('upi') ||
          lower.includes('payment') ||
          lower.includes('coin') ||
          lower.includes('paisa') ||
          lower.includes('balance')
        ) {
          const admin = chatzoOfficialAdmins.find((a) => a.id === 'admin-rohan') || chatzoOfficialAdmins[0] || fallbackResponder;
          sendOfficialAdminMessage(
            admin,
            `💎 Hello @${user.name}! If you have any issue regarding recharge or diamonds, tap 'Ask Helpdesk' to submit your UTR. We verify payments quickly!`
          );
        } else if (
          lower.includes('mic') ||
          lower.includes('sound') ||
          lower.includes('audio') ||
          lower.includes('awaz') ||
          lower.includes('lag') ||
          lower.includes('echo')
        ) {
          const admin = chatzoOfficialAdmins.find((a) => a.id === 'admin-vikram') || chatzoOfficialAdmins[0] || fallbackResponder;
          sendOfficialAdminMessage(
            admin,
            `🎙️ Hi @${user.name}! Please check browser microphone permissions or tap the mic button to reconnect.`
          );
        } else if (
          lower.includes('vip') ||
          lower.includes('badge') ||
          lower.includes('svip') ||
          lower.includes('tier') ||
          lower.includes('platinum') ||
          lower.includes('gold')
        ) {
          const admin = chatzoOfficialAdmins.find((a) => a.id === 'admin-simran') || chatzoOfficialAdmins[0] || fallbackResponder;
          sendOfficialAdminMessage(
            admin,
            `👑 Hi @${user.name}! VIP badges (Bronze, Silver, Gold, Platinum) are visible on your profile.`
          );
        } else if (
          lower.includes('report') ||
          lower.includes('ban') ||
          lower.includes('abuse') ||
          lower.includes('gali') ||
          lower.includes('misbehave') ||
          lower.includes('block')
        ) {
          const admin = chatzoOfficialAdmins.find((a) => a.id === 'admin-priya') || chatzoOfficialAdmins[0] || fallbackResponder;
          sendOfficialAdminMessage(
            admin,
            `🛡️ Hello @${user.name}! Toxic behavior or harassment is strictly prohibited on Chatzo. Tap any misbehaving user's profile to report them immediately!`
          );
        } else {
          const admin = chatzoOfficialAdmins.find((a) => a.id === 'admin-ananya') || chatzoOfficialAdmins[0] || fallbackResponder;
          sendOfficialAdminMessage(
            admin,
            `🌟 Namaste @${user.name}! Welcome to Chatzo! Aap apni koi bhi problem bina jhijhak bata sakte hain.`
          );
        }
      }, 900);
    }
  };

  const hasPhotoWallpaper = isCustomPhotoWallpaper(activeRoom.wallpaper);
  const handleSeatClickRef = useRef(handleSeatClick);
  handleSeatClickRef.current = handleSeatClick;
  const handleSeatClickStable = useCallback((idx: number) => {
    handleSeatClickRef.current(idx);
  }, []);
  const handleAdminSeatContextStable = useCallback((idx: number) => {
    soundEngine.playClick();
    setAdminSeatTargetIndex(idx);
  }, []);
  const triggerSeatEmojiRef = useRef(triggerSeatEmoji);
  triggerSeatEmojiRef.current = triggerSeatEmoji;
  const handleDoubleClickHeartStable = useCallback((idx: number) => {
    soundEngine.playClick();
    const heartEmoji =
      ANIMATED_EMOJIS.find((x) => x.animationType === 'heart') || ANIMATED_EMOJIS[1];
    triggerSeatEmojiRef.current(heartEmoji, idx, 'center', undefined, 'floating');
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={`party-room-screen no-scrollbar relative w-full h-[100dvh] max-h-[100dvh] safe-area-x flex flex-col justify-between overflow-hidden select-none ${
        hasPhotoWallpaper ? 'bg-slate-950 text-[#0F172A]' : 'bg-[#F8FAFC] text-[#0F172A]'
      }`}
    >
      <LocalVoiceActivityBridge
        isActive={isMicOn && canUserSpeak && !isRoomMinimized}
        localStream={localStream}
      />
      {!isBubbleShooterOpen && (
        <>
          {/* 1. CHATROOM BACKGROUND - Soft airy pastel sky/lavender stage */}
          <ScenicNightBackground customWallpaper={activeRoom.wallpaper} themeId={activeRoom.theme} />

          {/* Foreground Container (no z-index so header/bottom bar and z-50 modals stack directly above overlays) */}
          <div className="relative flex-1 flex flex-col min-h-0 w-full max-w-md mx-auto h-full">
        {/* ========================================================= */}
        {/* 2 & 3. TOP ROOM HEADER */}
        {/* ========================================================= */}
        <header className="relative z-[48] pointer-events-auto safe-area-top px-3 flex items-start justify-between">
          {/* TOP LEFT ROOM HEADER */}
          <div className="flex flex-col space-y-1.5 min-w-0 flex-1 mr-2">
            {/* Main Row: Chatroom DP + Info + Today's Daily Diamond Pill with Gold +⚡ Charge Indicator */}
            <div className="flex items-center space-x-2">
              {/* Dynamic Room Level Badge (Replaces custom Room DP & auto-updates on level up) */}
              <div
                onClick={() => {
                  soundEngine.playClick();
                  setIsRoomDetailOpen(true);
                }}
                className="relative cursor-pointer shrink-0 group active:scale-95 transition-transform"
                title={`Chatroom: ${activeRoom.title} · Lv.${currentRoomLevel} ${currentRoomLevelConfig.name}`}
              >
                <div className="w-11 h-11 rounded-2xl bg-white/95 border border-indigo-200/85 shadow-md shadow-indigo-500/20 flex items-center justify-center group-hover:scale-105 transition-transform overflow-visible relative">
                  <RoomLevelEmblem
                    level={currentRoomLevel}
                    size={40}
                    showLabel={true}
                    className="transition-all duration-300"
                  />
                  {/* Metallic/Gemmed Room Level Badge anchored directly below the Emblem */}
                  <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 z-20 scale-[0.76] origin-top">
                    <RoomLevelBadge level={currentRoomLevel} size="xs" />
                  </div>
                </div>
              </div>

              {/* Chatroom Name & Cumulative Room Points Progress Bar */}
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center space-x-1 min-w-0">
                  {isEditingHeaderRoomName && canManageSeats ? (
                    <form
                      onSubmit={handleSaveHeaderRoomName}
                      className="flex items-center space-x-1 bg-white/95 px-1.5 py-0.5 rounded-lg border border-indigo-300 shadow-sm"
                    >
                      <input
                        type="text"
                        value={headerRoomNameInput}
                        onChange={(e) => setHeaderRoomNameInput(e.target.value)}
                        maxLength={40}
                        autoFocus
                        placeholder="Room name..."
                        className="w-32 text-[11px] font-bold text-[#0F172A] bg-transparent focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isSavingHeaderRoomName}
                        className="w-5 h-5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                        title="Save Room Name"
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingHeaderRoomName(false)}
                        className="w-5 h-5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
                        title="Cancel"
                      >
                        <X className="w-3 h-3 stroke-[2.5]" />
                      </button>
                    </form>
                  ) : (
                    <>
                      <h3
                        onClick={() => {
                          soundEngine.playClick();
                          setIsRoomDetailOpen(true);
                        }}
                        className={`text-xs font-black truncate max-w-[165px] tracking-wide cursor-pointer transition-colors ${
                          hasPhotoWallpaper
                            ? 'text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.85)] hover:text-amber-200'
                            : 'text-[#0F172A] hover:text-[#6366F1]'
                        }`}
                        title={`Lv.${currentRoomLevel} ${currentRoomLevelConfig.name} — Click for room details`}
                      >
                        {activeRoom.title || 'Peace of Heaven 🌙'}
                      </h3>
                      {canManageSeats && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            soundEngine.playClick();
                            setHeaderRoomNameInput(activeRoom.title || '');
                            setIsEditingHeaderRoomName(true);
                          }}
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition active:scale-90 cursor-pointer ${
                            hasPhotoWallpaper
                              ? 'bg-black/40 hover:bg-black/60 text-white border border-white/25'
                              : 'bg-white/90 hover:bg-indigo-50 text-indigo-600 border border-indigo-200/80 shadow-xs'
                          }`}
                          title="Edit Chatroom Name"
                        >
                          <Pencil className="w-2.5 h-2.5 stroke-[2.5]" />
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Gradient Progress Bar + Compact Heart+ Room Join Button */}
                <div className="flex items-center space-x-1.5">
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setRoomTasksModalMode('members');
                      setIsRoomTasksModalOpen(true);
                    }}
                    className="w-28 h-2 rounded-full bg-white/95 border border-[#E2E8F0] overflow-hidden relative cursor-pointer shadow-inner shrink-0"
                    title="Tap to view Joined Members & Room Badges"
                  >
                    <div
                      className="h-full bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-amber-400 transition-all duration-500"
                      style={{ width: `${expPercent}%` }}
                    />
                  </div>

                  {(() => {
                    const isJoinedRoom = isRoomFollowed(activeRoom.id);
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          if (isJoinedRoom) {
                            soundEngine.playClick();
                            unfollowRoom(activeRoom.id);
                            showToast(`Removed from ${activeRoom.title || 'Chatroom'} members`, 'info');
                          } else {
                            soundEngine.playSuccess();
                            followRoom(activeRoom.id);
                            showToast(`❤️ Joined ${activeRoom.title || 'Chatroom'}!`, 'success');
                          }
                        }}
                        className={`inline-flex items-center justify-center px-1.5 h-[18px] rounded-full border shadow-sm active:scale-90 transition cursor-pointer shrink-0 ${
                          isJoinedRoom
                            ? 'bg-rose-500/95 border-rose-200/80 text-white'
                            : 'bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-500 hover:brightness-110 border-white/70 text-white shadow-rose-500/30'
                        }`}
                        title={isJoinedRoom ? 'Joined Room (Tap to leave)' : 'Join Room'}
                        aria-label={isJoinedRoom ? 'Joined Room' : 'Join Room'}
                      >
                        <Heart className="w-2.5 h-2.5 fill-white text-white shrink-0" />
                        {!isJoinedRoom ? (
                          <span className="text-[10px] font-black leading-none ml-[1px]">+</span>
                        ) : (
                          <Check className="w-2.5 h-2.5 stroke-[3] ml-[1px] shrink-0" />
                        )}
                      </button>
                    );
                  })()}
                </div>
                <div
                  onClick={() => {
                    soundEngine.playClick();
                    setRoomTasksModalMode('members');
                    setIsRoomTasksModalOpen(true);
                  }}
                  className={`text-[8.5px] font-black tracking-tight leading-none cursor-pointer transition-colors tabular-nums ${
                    hasPhotoWallpaper
                      ? 'text-white/95 [text-shadow:0_1px_3px_rgba(0,0,0,0.85)] hover:text-amber-200'
                      : 'text-[#475569] hover:text-[#6366F1]'
                  }`}
                  title="Tap to view Joined Members & Room Badges"
                >
                  {roomExp.toLocaleString('en-IN')}/{roomNextExp.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {/* Sub-Row Pills: Unified Live 0/5 Tasks Pill + Daily Contribution Pill & Room Music */}
            <div className="flex items-center space-x-1.5 pl-0.5 flex-wrap gap-y-1">
              {/* Single Unified 0/5 Tasks Pill (Live 0/5 -> 5/5) */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setRoomTasksModalMode('tasks');
                  setIsRoomTasksModalOpen(true);
                }}
                className={`relative flex items-center space-x-1 px-2.5 py-0.5 rounded-full border text-[9.5px] font-black shadow-xs cursor-pointer active:scale-95 transition-all tabular-nums ${
                  completedTasksCount >= totalTasksCount
                    ? 'bg-emerald-50/95 hover:bg-emerald-100 border-emerald-300 text-emerald-700'
                    : 'bg-indigo-50/95 hover:bg-indigo-100 border-indigo-200 text-indigo-700'
                }`}
                title="Room Level & Daily Tasks (Tap to open all 5 tasks & Lv.1–20 roadmap)"
              >
                <span>📋</span>
                <span>
                  {completedTasksCount}/{totalTasksCount} Tasks
                </span>
              </button>

              {/* Clean White Daily Diamond Contribution Pill + Circular Gold Charge Indicator */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsDailyContributorsModalOpen(true);
                }}
                className="inline-flex items-center space-x-1.5 pl-2 pr-0.5 py-[1px] rounded-full bg-white/98 hover:bg-white border border-slate-200/95 shadow-[0_2px_10px_rgba(15,23,42,0.12)] shrink-0 cursor-pointer active:scale-95 transition"
                title="Tap to view Today's Room Gift Contributors"
              >
                <span className="flex items-center space-x-1">
                  <span className="text-[11px] leading-none">💎</span>
                  <span className="text-[10px] font-black text-[#0F172A] tracking-tight tabular-nums">
                    {todayRoomGiftDiamonds.toLocaleString('en-IN')}
                  </span>
                </span>
                <span
                  className="w-4 h-4 rounded-full bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 border border-amber-200 shadow-xs flex items-center justify-center text-[9px] font-black text-slate-950 leading-none shrink-0"
                  aria-hidden="true"
                >
                  ⚡
                </span>
              </button>

              {/* Synchronized Room Music Badge */}
              {(isMusicMinimized || isMusicPlayerOpen || roomMusic.musicState.isPlaying) && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setIsMusicMinimized(false);
                    setIsMusicPlayerOpen(true);
                  }}
                  className={`relative flex items-center space-x-1 px-2 py-0.5 rounded-full border text-[9.5px] font-black shadow-xs cursor-pointer active:scale-95 transition-all ${
                    roomMusic.musicState.isPlaying
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] border-indigo-400 text-white shadow-sm shadow-indigo-500/25'
                      : 'bg-white/95 hover:bg-indigo-50 border-[#E2E8F0] text-[#6366F1]'
                  }`}
                  title={
                    roomMusic.musicState.isPlaying
                      ? `Now Playing: ${roomMusic.musicState.title} (Click to open player)`
                      : 'Open Synchronized Room Music Player'
                  }
                >
                  <SkyBlueMusicNoteIcon
                    className={`w-3.5 h-3.5 ${
                      roomMusic.musicState.isPlaying ? 'animate-spin' : ''
                    }`}
                  />
                  <span>{roomMusic.musicState.isPlaying ? 'PLAYING' : 'MUSIC'}</span>
                </button>
              )}
            </div>
          </div>

          {/* TOP RIGHT: Share, Leave buttons + Single Audience Avatar Indicator */}
          <div className="flex flex-col items-end space-y-1.5 shrink-0 z-20">
            {/* Action Buttons: Share & Invite + Leave Room */}
            <div className="flex items-center space-x-1.5">
              {/* 1. Share Button */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsInviteModalOpen(true);
                }}
                className="w-8 h-8 rounded-full bg-white/95 hover:bg-white text-[#0F172A] flex items-center justify-center transition active:scale-95 cursor-pointer border border-[#E2E8F0] shadow-xs"
                title="Share & Invite"
              >
                <Share2 className="w-4 h-4 stroke-[2.2]" />
              </button>

              {/* 2. Leave Room Button */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsLeaveConfirmOpen(true);
                }}
                className="w-8 h-8 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition active:scale-95 cursor-pointer border border-rose-200 shadow-xs"
                title="Leave Party Room"
              >
                <Power className="w-4 h-4 stroke-[2.2]" />
              </button>
            </div>

            {/* Live online users overlapping avatars with real-time count */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setIsOnlineUsersModalOpen(true);
              }}
              className="flex items-center space-x-1.5 px-2 py-0.5 rounded-full bg-white/95 hover:bg-white border border-[#E2E8F0] shadow-xs transition active:scale-95 cursor-pointer"
              title={`View all ${totalOnlineCount || 1} online users`}
            >
              <div className="flex items-center -space-x-1.5">
                {(flowingRoomUsers.length > 0 ? flowingRoomUsers.slice(0, 3) : [{ user }]).map(
                  (member, idx) => (
                    <div
                      key={member.user?.id || idx}
                      className="w-5 h-5 rounded-full overflow-hidden border border-white ring-1 ring-indigo-200 bg-slate-100"
                    >
                      <img
                        src={member.user?.avatar || DEFAULT_AVATAR_DATA_URI}
                        alt={member.user?.name || 'User'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )
                )}
              </div>
              <span className="text-[11px] font-black text-[#0F172A] tabular-nums">
                {totalOnlineCount || 1}
              </span>
            </button>
          </div>
        </header>

        {/* LIVE ROOM ENTRY / EXIT FLOATING BANNER (Always visible above stage whenever any user enters or leaves) */}
        {liveEntryBanner && (
          <div
            className="fixed left-1/2 -translate-x-1/2 z-[95] px-3 w-full max-w-md flex items-center justify-center pointer-events-none"
            style={{ top: 'calc(var(--safe-top) + 4rem)' }}
          >
            <div
              className={`inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full text-white border border-white/40 shadow-xl animate-fade-in ${
                liveEntryBanner.kind === 'leave'
                  ? 'bg-gradient-to-r from-slate-800/95 via-rose-700/95 to-slate-900/95'
                  : 'bg-gradient-to-r from-indigo-600/95 via-violet-600/95 to-fuchsia-600/95'
              }`}
            >
              <img
                src={
                  liveEntryBanner.user.avatar ||
                  roomOnlineMembers.find((m) => m.user.id === liveEntryBanner.user.id)?.user.avatar ||
                  DEFAULT_AVATAR_DATA_URI
                }
                alt={liveEntryBanner.user.name}
                className="w-5 h-5 rounded-full object-cover border border-white/80 shrink-0"
              />
              <span className="text-[11px] font-extrabold tracking-tight truncate max-w-[260px]">
                {liveEntryBanner.kind === 'leave' ? '👋' : '✨'} {liveEntryBanner.user.name}
                {liveEntryBanner.user.uniqueId ? ` (ID: ${liveEntryBanner.user.uniqueId})` : ''}{' '}
                {liveEntryBanner.kind === 'leave' ? 'left the room' : 'entered the room'}
              </span>
            </div>
          </div>
        )}

        {/* ROOM MUSIC SYNC PROGRESS (Header inline indicator without layout jump on autoplay) */}
        {((roomMusic.uploadProgress !== null && roomMusic.uploadProgress < 100) ||
          (roomMusic.musicState.isPlaying &&
            roomMusic.isSyncingAudio &&
            roomMusic.uploadProgress === null &&
            !roomMusic.isAutoplayBlocked)) && (
          <div className="mx-3 mt-1.5 z-30 flex flex-wrap items-center justify-center gap-1.5">
            {roomMusic.uploadProgress !== null && roomMusic.uploadProgress < 100 && (
              <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-slate-900/90 text-white text-[11px] font-bold shadow-md border border-indigo-400/40">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                <span>Syncing music to room... {roomMusic.uploadProgress}%</span>
              </div>
            )}

            {roomMusic.musicState.isPlaying &&
              roomMusic.isSyncingAudio &&
              roomMusic.uploadProgress === null &&
              !roomMusic.isAutoplayBlocked && (
                <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-slate-900/85 text-white text-[11px] font-bold shadow-md border border-white/20">
                  <span className="w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
                  <span className="truncate max-w-[220px]">
                    Loading room music: {roomMusic.musicState.title || 'Song'}...
                  </span>
                </div>
              )}
          </div>
        )}

        {/* NON-INTRUSIVE FLOATING MOBILE / PWA AUTOPLAY UNLOCK PILL AT TOP OF ROOM */}
        {(isVoicePlaybackBlocked ||
          (roomMusic.musicState.isPlaying && roomMusic.isAutoplayBlocked)) && (
          <div
            className="fixed left-1/2 -translate-x-1/2 z-[90] pointer-events-auto"
            style={{ top: 'calc(var(--safe-top) + 4rem)' }}
          >
            <button
              type="button"
              onClick={() => {
                unlockAllRoomAudio().catch(() => {});
                voiceAudioMixer.initAudioSession();
                voiceAudioMixer.resumeAllPlayback();
                if (roomMusic.musicState.isPlaying) {
                  roomMusic.unlockAutoplay();
                }
              }}
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:from-[#4F46E5] hover:to-[#7C3AED] text-white text-[12px] font-black shadow-lg shadow-indigo-500/35 border border-white/35 active:scale-95 transition cursor-pointer animate-pulse whitespace-nowrap"
            >
              <span>
                {roomMusic.musicState.isPlaying && roomMusic.isAutoplayBlocked ? '🎵' : '🔊'}
              </span>
              <span>
                {roomMusic.musicState.isPlaying && roomMusic.isAutoplayBlocked
                  ? `Tap to Enable Room Audio (${roomMusic.musicState.title || 'Music'})`
                  : 'Tap to Enable Room Audio'}
              </span>
            </button>
          </div>
        )}

        {/* USER-FRIENDLY MICROPHONE PERMISSION DENIED / UNAVAILABLE PROMPT (LISTENING CONTINUES) */}
        {micPermissionError && (
          <div
            className="fixed left-1/2 -translate-x-1/2 z-[92] w-[calc(100%-2rem)] max-w-sm pointer-events-auto"
            style={{ bottom: 'calc(var(--safe-bottom) + 4.5rem)' }}
          >
            <div className="rounded-2xl bg-slate-950/95 text-white p-3.5 shadow-2xl border border-amber-400/40">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start space-x-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0 mt-0.5">
                    <MicOff className="w-4 h-4 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-amber-200">
                      {micPermissionStatus === 'denied'
                        ? 'Microphone Permission Needed'
                        : 'Microphone Unavailable'}
                    </p>
                    <p className="text-[11px] text-slate-200/90 leading-snug mt-0.5">
                      {micPermissionError}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => clearMicPermissionError()}
                  className="text-slate-400 hover:text-white text-xs font-bold px-1.5 py-0.5 cursor-pointer"
                  aria-label="Dismiss microphone notice"
                >
                  ✕
                </button>
              </div>
              <div className="mt-2.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => clearMicPermissionError()}
                  className="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-200 transition cursor-pointer"
                >
                  Keep Listening
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearMicPermissionError();
                    toggleMic();
                  }}
                  className="px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[11px] font-black text-slate-950 transition cursor-pointer"
                >
                  Retry Mic
                </button>
              </div>
            </div>
          </div>
        )}

        {/* OFFICIAL HEADQUARTERS & 24/7 HELPDESK TOP BANNER */}
        {activeRoom.isOfficialOffice && (
          <div className="mx-4 mt-2 mb-1 p-2.5 rounded-2xl bg-white/95 border border-indigo-200 shadow-[0_4px_16px_rgba(15,23,42,0.06)] flex items-center justify-between gap-2.5">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shrink-0 shadow-sm">
                <Shield className="w-4 h-4 fill-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center space-x-1.5">
                  <span className="text-xs font-black text-[#0F172A] truncate">
                    Chatzo Official Office &amp; Helpdesk
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setIsOfficialAdminsModalOpen(true);
                    }}
                    className="text-[8.5px] font-black px-1.5 py-0.2 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer transition active:scale-95 flex items-center space-x-0.5"
                    title="View 10 Official Admins"
                  >
                    <span>10 Admins</span>
                    <span className="text-[7px]">👥</span>
                  </button>
                </div>
                <p className="text-[10px] text-[#64748B] truncate">
                  Tell us any issue (Recharge, Mic, Safety, VIP). 10 Official Admins on stage!
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsOfficialAdminsModalOpen(true);
                }}
                className="px-2 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-[10px] font-bold active:scale-95 transition cursor-pointer"
                title="View 10 Official Staff Admins"
              >
                10 Admins
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsOfficialHelpdeskOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-[10.5px] font-black shadow-md shadow-indigo-500/20 active:scale-95 transition flex items-center space-x-1 cursor-pointer"
              >
                <span>Ask Problem</span>
                <MessageSquare className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* CHATZO OFFICIAL GLOBAL CHATROOM COMPACT BAR */}
        {isChatzoOfficial && !activeRoom.isOfficialOffice && (
          <div className="mx-3 mt-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 border border-amber-200 shadow-xs flex items-center justify-between gap-2">
            <div className="flex items-center space-x-1.5 min-w-0">
              <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0 fill-amber-400" />
              <span className="text-[10px] font-black text-[#0F172A] truncate">
                CHATZO OFFICIAL • 20 SEATS • Main Admin: {CHATZO_OFFICIAL_MAIN_ADMIN_ID}
              </span>
            </div>
            {isOfficialMainAdmin ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsSettingsOpen(true);
                }}
                className="px-2 py-0.5 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[9px] font-black shrink-0 cursor-pointer hover:brightness-110 active:scale-95 transition"
              >
                Manage Admins
              </button>
            ) : isOfficialAppointedAdmin ? (
              <span className="px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-[9px] font-black shrink-0">
                Appointed Admin
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[9px] font-bold shrink-0">
                #1 Official
              </span>
            )}
          </div>
        )}

        {/* LIVE ROOM LUDO FLOATING ENTRY PILL (Shown when minimized while Ludo is active in room) */}
        {liveLudoSession?.isActive && dismissedLudoSessionId === liveLudoSession.sessionId && (
          <div className="mx-3 mt-1.5 z-20 relative">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setDismissedLudoSessionId(null);
              }}
              className="w-full px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#2e1065] via-[#4c1d95] to-[#7e22ce] border border-amber-300/70 shadow-lg flex items-center justify-between text-left cursor-pointer hover:brightness-110 active:scale-[0.99] transition"
            >
              <div className="flex items-center space-x-2 min-w-0">
                <span className="text-sm animate-bounce">🎲</span>
                <div className="min-w-0">
                  <div className="text-[10.5px] font-black text-[#fde047] truncate">
                    Royal Ludo • {liveLudoSession.gameMode === 'diamond' ? '💎 Diamond' : 'Free'} •{' '}
                    {(liveLudoSession.matchFormat || '2v2').toUpperCase()}
                  </div>
                  <div className="text-[9px] font-bold text-purple-100 truncate">
                    {
                      getAllowedColorsForFormat(liveLudoSession.matchFormat || '2v2').filter(
                        (c) => liveLudoSession.seats?.[c]?.occupantType === 'human'
                      ).length
                    }
                    /{getExpectedPlayerCount(liveLudoSession.matchFormat || '2v2')} Players • Pot:{' '}
                    {liveLudoSession.gameMode === 'diamond'
                      ? `${(liveLudoSession.prizePot || 0).toLocaleString()} 💎`
                      : '0 💎'}
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-[#1e0b36] text-[9.5px] font-black shrink-0 shadow">
                Join Ludo
              </span>
            </button>
          </div>
        )}

        {/* LIVE BUBBLE SHOOTER FLOATING ENTRY PILL (Shown when minimized while Bubble Shooter is active in room) */}
        {liveBubbleShooter?.isActive && dismissedBubbleShooterMatchId === liveBubbleShooter.matchId && (
          <div className="mx-3 mt-1.5 z-20 relative">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setDismissedBubbleShooterMatchId(null);
              }}
              className="w-full px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#0f2e59] via-[#1d4e89] to-[#2563eb] border border-amber-300/80 shadow-lg flex items-center justify-between text-left cursor-pointer hover:brightness-110 active:scale-[0.99] transition"
            >
              <div className="flex items-center space-x-2 min-w-0">
                <span className="text-sm animate-bounce">🫧</span>
                <div className="min-w-0">
                  <div className="text-[10.5px] font-black text-amber-300 truncate">
                    Bubble Shooter Live in Room!
                  </div>
                  <div className="text-[9px] font-bold text-sky-100 truncate">
                    {liveBubbleShooter.player1?.name || 'Player 1'} ({(liveBubbleShooter.player1?.score || 0).toLocaleString()})
                    {liveBubbleShooter.player2
                      ? ` vs ${liveBubbleShooter.player2.name} (${(liveBubbleShooter.player2.score || 0).toLocaleString()})`
                      : liveBubbleShooter.mode !== 'SINGLE_FREE'
                      ? ' • Open 1v1 Slot!'
                      : ' • Solo Match'}
                    {liveBubbleShooter.mode === '1V1_STAKE' && liveBubbleShooter.stake > 0
                      ? ` • ${liveBubbleShooter.stake.toLocaleString()} 💎`
                      : ''}
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 text-[9.5px] font-black shrink-0 shadow">
                {liveBubbleShooter.mode !== 'SINGLE_FREE' && !liveBubbleShooter.player2 && liveBubbleShooter.player1?.uid !== user.id
                  ? 'Join 1v1'
                  : 'Watch Live'}
              </span>
            </button>
          </div>
        )}

        {/* LIVE SHEEP FIGHT FLOATING ENTRY PILL (Shown when waiting/minimized in room) */}
        {liveSheepFight?.isActive &&
          liveSheepFight.status !== 'finished' &&
          !isSheepFightOpen && (
            <div className="mx-3 mt-1.5 z-20 relative">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setDismissedSheepFightMatchId(null);
                  setIsSheepFightLauncherOpen(true);
                }}
                className="w-full px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#3f6212] via-[#4d7c0f] to-[#65a30d] border border-[#FDE047]/90 shadow-lg flex items-center justify-between text-left cursor-pointer hover:brightness-110 active:scale-[0.99] transition"
              >
                <div className="flex items-center space-x-2 min-w-0">
                  <span className="text-sm animate-bounce">🐑</span>
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-black text-[#FEF08A] truncate">
                      Sheep Fight Live in Room!
                    </div>
                    <div className="text-[9px] font-bold text-lime-50 truncate">
                      {liveSheepFight.player1?.name || 'Player 1'}
                      {liveSheepFight.player2
                        ? ` vs ${liveSheepFight.player2.name}`
                        : ' • Open 1v1 Battle!'}
                      {liveSheepFight.stake > 0
                        ? ` • ${liveSheepFight.stake.toLocaleString()} 💎`
                        : ''}
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#FDE047] to-[#FACC15] text-[#78350F] text-[9.5px] font-black shrink-0 shadow">
                  {liveSheepFight.status === 'waiting' && liveSheepFight.player1?.uid !== user.id
                    ? 'Join 1v1'
                    : 'Play / Watch'}
                </span>
              </button>
            </div>
          )}

        {/* LIVE FUN GAME FLOATING STRIP (Pool Game / Fruit Cut synced to Home Game tab) */}
        {activeRoom?.activeFunGame &&
          activeRoom.activeFunGame !== 'ludo' &&
          activeRoom.activeFunGame !== 'sheep_fight' && (
          <div className="mx-3 mt-1.5 z-20 relative">
            <div className="w-full px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#0284c7] via-[#2563eb] to-[#4f46e5] border border-sky-200/70 shadow-lg flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2 min-w-0">
                <span className="text-sm">
                  {activeRoom.activeFunGame === 'pool_game' ? '🎱' : '🍉'}
                </span>
                <div className="min-w-0">
                  <div className="text-[10.5px] font-black text-white truncate">
                    {activeRoom.activeFunGameLabel || 'Fun Game'} Live in Room!
                  </div>
                  <div className="text-[9px] font-bold text-sky-100 truncate">
                    Visible live on Home • Game tab
                  </div>
                </div>
              </div>
              {(isRoomOwner || isRoomAdmin || isOfficialMainAdmin) && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    const nowMs = Date.now();
                    setActiveRoom((prev) =>
                      prev
                        ? {
                            ...prev,
                            activeFunGame: null,
                            activeFunGameLabel: null,
                            lastActivityAtMs: nowMs,
                          }
                        : null
                    );
                    setDoc(
                      doc(db, 'rooms', activeRoom.id),
                      {
                        activeFunGame: null,
                        activeFunGameLabel: null,
                        lastActivityAtMs: nowMs,
                        updatedAt: serverTimestamp(),
                      },
                      { merge: true }
                    ).catch(() => {});
                    sendRoomMessage(
                      `🎮 ${activeRoom.activeFunGameLabel || 'Fun Game'} ended.`,
                      'action'
                    );
                    showToast('Fun Game stopped', 'info');
                  }}
                  className="px-2.5 py-0.5 rounded-full bg-white/95 text-rose-600 text-[9.5px] font-black shrink-0 shadow cursor-pointer hover:bg-white active:scale-95 transition"
                >
                  Stop
                </button>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 4. SEATING AREA (20 SEATS FOR CHATZO OFFICIAL / DYNAMIC)  */}
        {/* ========================================================= */}
        <div className="relative px-4 py-2 mt-2">
          {/* Transient Animated Emojis Floating Up Over Stage (Hearts, Thumbs Up, etc.) */}
          <StageFloatingReactionsLayer
            reactions={floatingStageReactions}
            onRemoveReaction={handleRemoveStageReaction}
          />

          {/* Directional Kiss Flight Projectiles Layer (Left, Right, and Double Kiss) */}
          <SeatKissFlightLayer
            activeKissEvents={activeSeatEmojis.filter(
              (e) => e.direction === 'left' || e.direction === 'right' || e.direction === 'both'
            )}
          />

          <div
            className={`grid ${dynamicSeatCount > 8 ? 'grid-cols-5 gap-y-2.5 gap-x-1.5' : 'grid-cols-4 gap-y-3 gap-x-2'} text-center relative z-10 px-2`}
          >
            {/* DYNAMIC SEATS BY ROOM LEVEL: Lv.0-5 -> 8 seats | Lv.6-8 -> 10 seats | Lv.9-12 -> 16 seats | Lv.13-20 -> 20 seats */}
            {(() => {
              const foundUserSeatIdx = activeRoom.seats?.findIndex((s) =>
                isSeatMatchingUser(s, user.id, user.uniqueId)
              );
              const effectiveMySeatIndex =
                mySeatIndex !== null && mySeatIndex !== undefined
                  ? mySeatIndex
                  : foundUserSeatIdx !== undefined && foundUserSeatIdx >= 0
                  ? foundUserSeatIdx
                  : null;

              const slotSizeClass = dynamicSeatCount >= 15 ? 'w-11 h-11' : 'w-12 h-12';
              const seatDpPx = dynamicSeatCount >= 15 ? 46 : 50;

              return Array.from({ length: dynamicSeatCount }).map((_, seatIndex) => {
                const defaultSeat = {
                  index: seatIndex,
                  user: null,
                  isLocked: false,
                  isMuted: false,
                };

                const seat =
                  activeRoom.seats?.find((s) => s?.index === seatIndex) ||
                  activeRoom.seats?.[seatIndex] ||
                  defaultSeat;
                const seatIdentity = resolveSeatIdentity(seat);
                const seatUid = seatIdentity.occupantId || null;
                const isCurrentUser =
                  (effectiveMySeatIndex !== null && seatIndex === effectiveMySeatIndex) ||
                  isSeatMatchingUser(seat, user.id, user.uniqueId);

                // Resolve live Firestore seat metadata directly with full fallbacks so slow/missing
                // profile fields NEVER hide or unmount an occupied seat.
                const matchedLiveMember =
                  !isCurrentUser && seatIdentity.allKeys.length > 0
                    ? liveRoomMembers.find(
                        (m) =>
                          seatIdentity.allKeys.includes(m.id) ||
                          (typeof m.uniqueId === 'string' && m.uniqueId.length > 0 && seatIdentity.allKeys.includes(m.uniqueId))
                      )
                    : undefined;
                const resolvedSeatUniqueId =
                  seat?.user?.uniqueId ||
                  seatIdentity.uniqueId ||
                  matchedLiveMember?.uniqueId ||
                  '';
                const firestoreSeatUser: User | null = !isCurrentUser && seatUid
                  ? ({
                      ...(matchedLiveMember || {}),
                      ...(seat?.user || {}),
                      id: seat?.user?.id || matchedLiveMember?.id || seatUid,
                      uniqueId: resolvedSeatUniqueId,
                      name:
                        seat?.user?.name ||
                        seat?.name ||
                        matchedLiveMember?.name ||
                        (resolvedSeatUniqueId ? `ID ${resolvedSeatUniqueId}` : 'Chatzo User'),
                      avatar:
                        seat?.user?.avatar ||
                        seat?.avatar ||
                        matchedLiveMember?.avatar ||
                        DEFAULT_AVATAR_DATA_URI,
                      avatarFrame:
                        seat?.user?.avatarFrame ||
                        seat?.user?.activeAvatarFrame ||
                        seat?.avatarFrame ||
                        matchedLiveMember?.avatarFrame ||
                        '',
                      equippedBadge:
                        seat?.user?.equippedBadge ||
                        seat?.badge ||
                        matchedLiveMember?.equippedBadge ||
                        '',
                      vipLevel: Math.max(
                        0,
                        Math.floor(
                          Number(
                            seat?.user?.vipLevel ?? matchedLiveMember?.vipLevel ?? 0
                          ) || 0
                        )
                      ),
                    } as User)
                  : null;

                const seatedUser = isCurrentUser ? user : firestoreSeatUser;
                const isOccupied = !!seatedUser;
                const isLocked = seat?.isLocked;
                const activeEmoji = activeSeatEmojis.find(
                  (e) => e.seatIndex === seatIndex || (isCurrentUser && e.senderName === user.name)
                );

                const { adjacentNextUser, adjacentIsNextUser } = (() => {
                  const colsPerRow = dynamicSeatCount > 8 ? 5 : 4;
                  const isLastInRow = (seatIndex + 1) % colsPerRow === 0;
                  if (!isOccupied || isLastInRow || seatIndex + 1 >= dynamicSeatCount) {
                    return { adjacentNextUser: null as User | null, adjacentIsNextUser: false };
                  }
                  const nextSeatIndex = seatIndex + 1;
                  const nextSeat =
                    activeRoom.seats?.find((s) => s?.index === nextSeatIndex) ||
                    activeRoom.seats?.[nextSeatIndex];
                  const nextSeatIdentity = resolveSeatIdentity(nextSeat);
                  const nextSeatUid = nextSeatIdentity.occupantId || null;
                  const isNextUser =
                    (effectiveMySeatIndex !== null && nextSeatIndex === effectiveMySeatIndex) ||
                    isSeatMatchingUser(nextSeat, user.id, user.uniqueId);

                  const nextMatchedMember =
                    !isNextUser && nextSeatIdentity.allKeys.length > 0
                      ? liveRoomMembers.find(
                          (m) =>
                            nextSeatIdentity.allKeys.includes(m.id) ||
                            (typeof m.uniqueId === 'string' && m.uniqueId.length > 0 && nextSeatIdentity.allKeys.includes(m.uniqueId))
                        )
                      : undefined;

                  const nextResolvedUniqueId =
                    nextSeat?.user?.uniqueId ||
                    nextSeatIdentity.uniqueId ||
                    nextMatchedMember?.uniqueId ||
                    '';

                  const nextFirestoreUser: User | null =
                    !isNextUser && nextSeatUid
                      ? ({
                          ...(nextMatchedMember || {}),
                          ...(nextSeat?.user || {}),
                          id: nextSeat?.user?.id || nextMatchedMember?.id || nextSeatUid,
                          uniqueId: nextResolvedUniqueId,
                          name: nextSeat?.user?.name || nextMatchedMember?.name || '',
                          avatar: nextSeat?.user?.avatar || nextMatchedMember?.avatar || '',
                        } as User)
                      : null;

                  return {
                    adjacentNextUser: isNextUser ? user : nextFirestoreUser,
                    adjacentIsNextUser: isNextUser,
                  };
                })();

                return (
                  <div
                    key={seatIndex}
                    id={`room-mic-seat-${seatIndex}`}
                    className="relative flex flex-col items-center"
                  >
                    {/* Fixed-size circular seat slot container prevents any vertical jumping when switching seats */}
                    <div className={`relative ${slotSizeClass} flex items-center justify-center shrink-0`}>
                      {isOccupied ? (
                        <SeatVoiceAvatarCell
                          seatIndex={seatIndex}
                          seatedUser={seatedUser}
                          isCurrentUser={isCurrentUser}
                          isMicOn={isMicOn}
                          isLocalStreamPublishing={isLocalStreamPublishing}
                          isSeatMuted={Boolean(seat?.isMuted)}
                          seatIsSpeakingFallback={Boolean(seat?.isSpeaking)}
                          seatIdentityKeys={seatIdentity.allKeys}
                          dynamicSeatCount={dynamicSeatCount}
                          seatDpPx={seatDpPx}
                          isPickMeMode={isPickMeMode}
                          hasPickedInRound={Boolean(activePickMeRound?.selections?.[seatedUser.id])}
                          activeEmoji={activeEmoji}
                          adjacentNextUser={adjacentNextUser}
                          adjacentIsCurrentUser={isCurrentUser}
                          adjacentIsNextUser={adjacentIsNextUser}
                          currentUser={user}
                          canManageSeats={canManageSeats}
                          onSeatClick={handleSeatClickStable}
                          onAdminSeatContext={handleAdminSeatContextStable}
                          onDoubleClickHeart={handleDoubleClickHeartStable}
                        />
                      ) : isLocked ? (
                        /* LOCKED SEAT (Clean white circular slot with light-gray lock icon) */
                        <button
                          key={`locked-${seatIndex}`}
                          id={`room-mic-seat-dp-${seatIndex}`}
                          type="button"
                          onClick={() => handleSeatClick(seatIndex)}
                          className={`${slotSizeClass} rounded-full bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center transition active:scale-95 shadow-[0_4px_14px_rgba(15,23,42,0.08)] cursor-pointer`}
                          title={
                            canManageSeats
                              ? `Seat #${seatIndex + 1} (Locked - Click for Admin Options: Unlock, Take Seat, Invite)`
                              : `Seat #${seatIndex + 1} (Locked by Room Admin)`
                          }
                        >
                          <Lock className="w-4 h-4 text-[#94A3B8] stroke-[2.2]" />
                        </button>
                      ) : (
                        /* EMPTY SEAT (Clean white circular slot with soft shadow) */
                        <button
                          key={`empty-${seatIndex}`}
                          id={`room-mic-seat-dp-${seatIndex}`}
                          type="button"
                          onClick={() => handleSeatClick(seatIndex)}
                          onContextMenu={(e) => {
                            if (canManageSeats) {
                              e.preventDefault();
                              soundEngine.playClick();
                              setAdminSeatTargetIndex(seatIndex);
                            }
                          }}
                          className={`${slotSizeClass} rounded-full bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] hover:border-indigo-300 flex items-center justify-center transition active:scale-95 hover:scale-105 shadow-[0_4px_14px_rgba(15,23,42,0.08)] cursor-pointer group`}
                          title={`Take Seat NO.${seatIndex + 1}`}
                        >
                          <SofaIcon className="w-5 h-5 text-[#94A3B8] group-hover:text-[#6366F1] transition-colors" />
                        </button>
                      )}
                    </div>

                    {/* Seat Name / Number Underneath (Fixed min-height so row height never shifts up/down) */}
                    <div className="w-full min-h-[34px] flex flex-col items-center justify-start">
                      {isOccupied ? (
                        <>
                          {(() => {
                            const effectiveSeatedUser = isCurrentUser ? user : seatedUser;
                            const seatedRole = getUserRoomRole(
                              effectiveSeatedUser?.id,
                              effectiveSeatedUser?.uniqueId
                            );
                            const seatedVipLevel = Math.max(
                              0,
                              Math.min(
                                50,
                                Math.floor(
                                  Number(
                                    isCurrentUser
                                      ? user.vipLevel ?? 0
                                      : seatedUser.vipLevel ?? 0
                                  ) || 0
                                )
                              )
                            );
                            const isViewingUserSeated = Boolean(activeRoom?.seats?.some((s) => s.user?.id === user.id));
                            const isEligiblePickMeSeat = isPickMeMode && isViewingUserSeated && !isCurrentUser && seatedUser && (() => {
                              const currentGender = user.gender || 'male';
                              const targetGender = seatedUser.gender || 'female';
                              if (currentGender === 'male' && targetGender !== 'female') return false;
                              if (currentGender === 'female' && targetGender !== 'male') return false;
                              return true;
                            })();

                            if (isEligiblePickMeSeat) {
                              return (
                                <div className="mt-1 flex items-center justify-center">
                                  <PickMeSeatBadge
                                    isPickMeMode={isPickMeMode}
                                    currentUser={user}
                                    targetUser={seatedUser}
                                    isCurrentUser={isCurrentUser}
                                    isTargetPickedByMe={myTargetUserId === seatedUser.id}
                                    isMatched={Boolean(activePickMeRound?.matchedUserIds?.includes(seatedUser.id))}
                                    matchedTier={
                                      activePickMeRound?.matches?.find(
                                        (m) => m.user1.id === seatedUser.id || m.user2.id === seatedUser.id
                                      )?.tier
                                    }
                                    onPick={(target) => {
                                      sendPickMeSelection(target);
                                    }}
                                    onCancelPick={(target) => {
                                      cancelPickMeSelection(target.id);
                                    }}
                                    genderRuleEnabled={pickMeSettings?.genderRuleEnabled ?? true}
                                  />
                                </div>
                              );
                            }

                            return (
                              <>
                                <div className="mt-1 flex items-center justify-center gap-0.5 max-w-[84px]">
                                  {seatedRole === 'owner' && (
                                    <span
                                      className="shrink-0 px-1 py-[1px] rounded bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[6.5px] font-black uppercase leading-none shadow-2xs"
                                      title="Room Owner"
                                    >
                                      Owner
                                    </span>
                                  )}
                                  {seatedRole === 'admin' && (
                                    <span
                                      className="shrink-0 w-3.5 h-3.5 rounded-full bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center shadow-2xs"
                                      title="Room Admin"
                                      aria-label="Room Admin"
                                    >
                                      <Shield className="w-2.5 h-2.5 text-white fill-white/30 stroke-[2.5]" />
                                    </span>
                                  )}
                                  {seatedVipLevel > 0 && (
                                    <VipRankBadgePill
                                      vipLevel={seatedVipLevel}
                                      className="scale-[0.82] origin-center -mx-0.5"
                                    />
                                  )}
                                  <div
                                    className={`text-[10px] font-black flex items-center truncate ${
                                      hasPhotoWallpaper
                                        ? isCurrentUser
                                          ? 'text-emerald-300 [text-shadow:0_1px_3px_rgba(0,0,0,0.95)]'
                                          : 'text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.95)]'
                                        : isCurrentUser
                                        ? 'text-emerald-700'
                                        : 'text-[#0F172A]'
                                    }`}
                                  >
                                    <span className="truncate">
                                      {isCurrentUser ? `◆${user.name}` : seatedUser.name}
                                    </span>
                                  </div>
                                </div>

                                {/* PickMe Seat Action Button / Status Badge */}
                                {seatedUser && (
                                  <PickMeSeatBadge
                                    isPickMeMode={isPickMeMode}
                                    currentUser={user}
                                    targetUser={seatedUser}
                                    isCurrentUser={isCurrentUser}
                                    isTargetPickedByMe={myTargetUserId === seatedUser.id}
                                    isMatched={Boolean(activePickMeRound?.matchedUserIds?.includes(seatedUser.id))}
                                    matchedTier={
                                      activePickMeRound?.matches?.find(
                                        (m) => m.user1.id === seatedUser.id || m.user2.id === seatedUser.id
                                      )?.tier
                                    }
                                    onPick={(target) => {
                                      sendPickMeSelection(target);
                                    }}
                                    onCancelPick={(target) => {
                                      cancelPickMeSelection(target.id);
                                    }}
                                    genderRuleEnabled={pickMeSettings?.genderRuleEnabled ?? true}
                                  />
                                )}
                              </>
                            );
                          })()}

                          {/* Official Admin Designation badge if in Official Office */}
                          {activeRoom.isOfficialOffice && (seat?.adminTitle || seatedUser?.officialTitle) && (
                            <div
                              className="mt-0.5 px-1.5 py-0.2 rounded-full bg-indigo-50 border border-indigo-200 text-[7px] font-black text-indigo-700 truncate max-w-[68px]"
                              title={seat?.adminTitle || seatedUser?.officialTitle}
                            >
                              {seat?.adminTitle || seatedUser?.officialTitle}
                            </div>
                          )}
                          {activeRoom.isCharismaVisible !== false && (() => {
                            const seatGiftCount = Number(seat?.charisma ?? 0);
                            const counterColorClass =
                              seatGiftCount >= 5000
                                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] border-indigo-300 text-white shadow-xs'
                                : seatGiftCount >= 3000
                                ? 'bg-gradient-to-r from-pink-500 to-rose-500 border-pink-300 text-white shadow-xs'
                                : seatGiftCount >= 2000
                                ? 'bg-gradient-to-r from-rose-500 to-orange-500 border-rose-300 text-white shadow-xs'
                                : 'bg-white border-[#E2E8F0] text-[#0F172A] shadow-xs';

                            const formattedGiftCount =
                              seatGiftCount >= 1000000
                                ? `${Number((seatGiftCount / 1000000).toFixed(1))}M`
                                : seatGiftCount >= 1000
                                ? `${Number((seatGiftCount / 1000).toFixed(1))}K`
                                : `${seatGiftCount}`;

                            return (
                              <div className="flex items-center justify-center mt-0.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    soundEngine.playClick();
                                    setSelectedCharismaSeatIndex(seatIndex);
                                  }}
                                  className={`flex items-center space-x-1 px-1.5 py-[1px] rounded-full border text-[8.5px] font-black tracking-tight transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer tabular-nums ${counterColorClass}`}
                                  title={`Seat Charisma Counter: ${seatGiftCount.toLocaleString()} Diamonds (Tap to see who gifted)`}
                                >
                                  <span className="text-[7.5px] leading-none">🎁</span>
                                  <span className="leading-none">{formattedGiftCount}</span>
                                </button>
                              </div>
                            );
                          })()}
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSeatClick(seatIndex)}
                          className={`text-[10.5px] font-bold transition mt-1 cursor-pointer tracking-wide ${
                            hasPhotoWallpaper
                              ? 'text-white/95 hover:text-amber-200 [text-shadow:0_1px_3px_rgba(0,0,0,0.95)]'
                              : 'text-[#64748B] hover:text-[#0F172A]'
                          }`}
                          title={`Seat #${seatIndex + 1}`}
                        >
                          NO.{seatIndex + 1}
                        </button>
                      )}
                    </div>
                  </div>
                );
              });
            })()}
          </div>
    </div>



        {/* Mutual Pick Waiting Banner (Ali ❤️ Neha - Waiting for Host to Announce) */}
        {isMutualWaiting && mutualPartnerUser && (
          <PickMeMutualWaitBanner
            currentUser={user}
            partnerUser={mutualPartnerUser}
          />
        )}

        {/* ========================================================= */}
        {/* 5. ROOM ANNOUNCEMENT / SAFETY NOTICE */}
        {/* ========================================================= */}
        <AnimatePresence>
          {showSafetyNotice && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95, transition: { duration: 0.4 } }}
              className="px-3.5 my-1"
            >
              <div className="relative p-3 rounded-2xl bg-white/95 border border-[#E2E8F0] shadow-[0_4px_16px_rgba(15,23,42,0.06)] text-[#1E293B] text-[10.5px] leading-relaxed select-text">
                <button
                  type="button"
                  onClick={() => setShowSafetyNotice(false)}
                  className="absolute top-2 right-2 text-[#64748B] hover:text-[#0F172A] p-1 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] transition cursor-pointer"
                  title="Dismiss notice"
                >
                  <X className="w-3 h-3" />
                </button>
                <div className="pr-5">
                  We encourage users to send audios, videos and text containing positive content.{' '}
                  <span className="text-rose-600 font-semibold">
                    Pornographic, political, gambling-related, spam and other illegal content is not permitted.
                  </span>{' '}
                  Once such content is found, relevant rooms and users will be punished and banned. 🚨🚨 Minors are not allowed to livestream or be involved in the content of a livestream. 🚨🚨! Our platform explicitly prohibits users from publishing or displaying any Child Endangerment content. If detected, users who violate Child Safety policy will be subject to severe punishment.
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* LUCKY BAG GRAB FLOATING NOTIFICATION (SHOWS ONLY WHEN USER GRABS LUCKY BAG) */}
        <AnimatePresence>
          {latestLuckyBagGrab && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95, transition: { duration: 0.3 } }}
              className="px-3.5 my-1"
            >
              <div className="p-[1.5px] rounded-2xl bg-gradient-to-r from-rose-400 via-amber-400 to-rose-400 shadow-[0_4px_16px_rgba(244,63,94,0.16)]">
                <div className="px-3.5 py-2 rounded-[14px] bg-gradient-to-r from-amber-50 via-white to-rose-50 flex items-center justify-between gap-2.5">
                  <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-amber-400 p-0.5 bg-white">
                        <img
                          src={latestLuckyBagGrab.userAvatar}
                          alt={latestLuckyBagGrab.userName}
                          className="w-full h-full rounded-full object-cover"
                        />
                      </div>
                      <span className="absolute -bottom-1 -right-1 text-xs">🧧</span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center space-x-1.5 truncate">
                        <span className="text-xs font-black text-[#0F172A] truncate">{latestLuckyBagGrab.userName}</span>
                        {latestLuckyBagGrab.vipTier && latestLuckyBagGrab.vipTier !== 'none' && (
                          <span className="text-[7.5px] px-1 py-0.2 rounded font-black bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                            {latestLuckyBagGrab.vipTier}
                          </span>
                        )}
                        <span className="text-[8px] px-1.5 py-0.2 rounded-full font-black bg-rose-500 text-white shrink-0">
                          GRABBED
                        </span>
                      </div>
                      <div className="text-[10.5px] font-black text-amber-700 flex items-center gap-1 mt-0.5 truncate tabular-nums">
                        <span>💎 +{latestLuckyBagGrab.amount.toLocaleString()} Diamonds</span>
                        <span className="text-[9px] text-[#64748B] font-normal">from {latestLuckyBagGrab.senderName}'s Lucky Bag</span>
                      </div>
                    </div>
                  </div>

                  <span className="text-xl animate-bounce shrink-0">🎉</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ========================================================= */}
        {/* QUICK PROBLEM REPORTING & HELPDESK CHIPS (FOR NEW & EXISTING USERS IN OFFICIAL OFFICE) */}
        {/* ========================================================= */}
        {activeRoom.isOfficialOffice && (
          <div className="px-3.5 pt-1 pb-1 flex items-center space-x-1.5 overflow-x-auto no-scrollbar pointer-events-auto select-none">
            <span className="text-[9.5px] font-black uppercase text-amber-700 shrink-0 flex items-center space-x-0.5">
              <span>🆘</span>
              <span>Ask Staff:</span>
            </span>

            {OFFICIAL_HELPDESK_TOPICS.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveHelpdeskTopic(topic);
                  setIsOfficialHelpdeskOpen(true);
                }}
                className="px-2.5 py-0.5 rounded-full bg-white/95 hover:bg-indigo-50 border border-[#E2E8F0] hover:border-indigo-300 text-[9px] font-bold text-[#0F172A] shrink-0 active:scale-95 transition flex items-center space-x-1 shadow-xs cursor-pointer"
                title={`Ask ${topic.adminName} about ${topic.title}`}
              >
                <span>{topic.icon}</span>
                <span>{topic.title.split(' ')[0]} {topic.title.split(' ')[1] || ''}</span>
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setIsOfficialAdminsModalOpen(true);
              }}
              className="px-2.5 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[9px] font-black text-amber-800 shrink-0 active:scale-95 transition flex items-center space-x-1 cursor-pointer"
            >
              <span>👥</span>
              <span>10 Admins</span>
            </button>
          </div>
        )}

        {/* ========================================================= */}
        {/* PINNED ROOM ANNOUNCEMENT BANNER (Requirement 2) */}
        {/* ========================================================= */}
        {activeRoom.pinnedMessage && (
          <div className="px-3.5 mb-1.5">
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="p-2 sm:p-2.5 rounded-2xl bg-gradient-to-r from-amber-50/95 via-white/95 to-indigo-50/95 border border-amber-200 shadow-[0_4px_16px_rgba(15,23,42,0.06)] flex items-start justify-between gap-2"
            >
              <div
                onClick={() => {
                  if (canManageSeats) {
                    setRoomManagementTab('pin');
                    setIsRoomManagementOpen(true);
                  }
                }}
                className="flex items-start space-x-2 flex-1 min-w-0 cursor-pointer group"
                title={canManageSeats ? 'Click to manage pinned announcement' : 'Pinned Announcement'}
              >
                <div className="w-5 h-5 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-700 shrink-0 mt-0.5 shadow-xs">
                  <Pin className="w-3 h-3 text-amber-600 fill-amber-500 animate-pulse" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center space-x-1.5 flex-wrap">
                    <span className="text-[10px] font-black text-amber-700 tracking-wide uppercase">
                      Pinned Announcement
                    </span>
                    <span className="text-[8.5px] text-[#64748B]">• {activeRoom?.pinnedMessage?.author || 'Host'}</span>
                  </div>
                  <p className="text-[11px] font-semibold text-[#1E293B] leading-snug line-clamp-2 mt-0.5 select-text">
                    {activeRoom?.pinnedMessage?.text || ''}
                  </p>
                </div>
              </div>

              {canManageSeats && (
                <div className="flex items-center space-x-1 shrink-0 pt-0.5">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      soundEngine.playClick();
                      unpinRoomMessage();
                    }}
                    className="p-1 rounded-full bg-[#F1F5F9] hover:bg-rose-50 text-[#64748B] hover:text-rose-600 transition cursor-pointer active:scale-90"
                    title="Unpin announcement"
                  >
                    <X className="w-3 h-3 stroke-[2.5]" />
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 6 & 8. FULL-HEIGHT CHAT MESSAGE AREA (BOTTOM-ANCHORED) + FLOATING CHEST/REWARD */}
        {/* ========================================================= */}
        <div className="relative flex-1 min-h-0 w-full mt-1">
          <div
            ref={chatScrollRef}
            className="absolute inset-0 pl-3.5 pr-[88px] overflow-y-auto no-scrollbar pointer-events-auto select-text chat-scroll-area"
          >
            <div className="min-h-full flex flex-col justify-end space-y-2 pt-3 pb-2">
          {(() => {
            const visibleRoomMessages = filterAndCapRoomMessages(roomMessages || []);
            return visibleRoomMessages.length > 0 ? (
            visibleRoomMessages.map((msg, idx) => {
              const senderRole = getUserRoomRole(msg.userId, msg.uniqueId);
              const matchedRoomMember =
                roomOnlineMembers.find(
                  (m) => m.user.id === msg.userId || (Boolean(msg.uniqueId) && m.user.uniqueId === msg.uniqueId)
                )?.user ||
                activeRoom.seats?.find(
                  (s) => s?.user?.id === msg.userId || (Boolean(msg.uniqueId) && s?.user?.uniqueId === msg.uniqueId)
                )?.user;
              const isSelfMsg = msg.userId === user.id;
              const resolvedSenderUser = isSelfMsg ? user : matchedRoomMember;
              const resolvedMsgAvatar =
                msg.userAvatar ||
                resolvedSenderUser?.avatar ||
                DEFAULT_AVATAR_DATA_URI;
              const resolvedVipLevel =
                msg.vipLevel ?? resolvedSenderUser?.vipLevel ?? 0;
              const resolvedOfficialRole =
                resolvedSenderUser?.role || msg.userRole || 'user';
              const resolvedFrameId =
                msg.avatarFrame || resolvedSenderUser?.avatarFrame || undefined;
              const resolvedChatBubble =
                (typeof msg.chatBubble === 'string' && msg.chatBubble.trim()) ||
                (typeof resolvedSenderUser?.chatBubble === 'string' &&
                  resolvedSenderUser.chatBubble.trim()) ||
                undefined;

              // Resolve real-time Tournament Tag (only if user joined a team)
              const liveTournamentMatch = resolveLiveUserTournamentTeam(
                tournamentTeams,
                {
                  id: msg.userId,
                  teamId: resolvedSenderUser?.teamId,
                }
              );
              const resolvedTournamentTag = liveTournamentMatch
                ? {
                    teamName: liveTournamentMatch.team.name,
                    liveRank: liveTournamentMatch.liveRank,
                  }
                : msg.tournamentTeamName
                ? {
                    teamName: msg.tournamentTeamName,
                    liveRank: msg.tournamentTeamRank || 1,
                  }
                : null;

              // Resolve user's earned / worn medals (up to 3)
              const rawMedalIds = Array.from(
                new Set(
                  [
                    ...(Array.isArray(msg.wornMedals) ? msg.wornMedals : []),
                    ...(Array.isArray(resolvedSenderUser?.wornMedals)
                      ? resolvedSenderUser!.wornMedals!
                      : []),
                    ...(msg.equippedBadge ? [msg.equippedBadge] : []),
                    ...(resolvedSenderUser?.equippedBadge
                      ? [resolvedSenderUser.equippedBadge]
                      : []),
                  ].filter((id): id is string => Boolean(id && String(id).trim()))
                )
              ).slice(0, 3);

              const resolvedMedals = rawMedalIds
                .map((medalId) => {
                  const catalogBadge = AVATAR_BADGES_CATALOG.find(
                    (b) => b.id === medalId || b.name === medalId
                  );
                  if (catalogBadge) {
                    return {
                      id: catalogBadge.id,
                      icon: catalogBadge.icon || '🏅',
                      title: catalogBadge.title || catalogBadge.name,
                      badgeBg: catalogBadge.badgeBg,
                      borderColor: catalogBadge.borderColor,
                    };
                  }
                  const bagBadge = INITIAL_BAG_ITEMS.find(
                    (b) => b.id === medalId && b.category === 'medal-wear'
                  );
                  if (bagBadge) {
                    return {
                      id: bagBadge.id,
                      icon: bagBadge.icon || '🏅',
                      title: bagBadge.name,
                      badgeBg: 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black',
                      borderColor: 'border-amber-300',
                    };
                  }
                  const userBagMedal = (isSelfMsg ? user.backpackItems : resolvedSenderUser?.backpackItems)?.find(
                    (b) => (b.id === medalId || b.itemId === medalId) && (b.category === 'medal-wear' || b.bagType === 'medal')
                  );
                  if (userBagMedal) {
                    return {
                      id: userBagMedal.id,
                      icon: userBagMedal.icon || '🏅',
                      title: userBagMedal.name,
                      badgeBg: 'bg-gradient-to-r from-amber-500 to-yellow-500 text-black',
                      borderColor: 'border-amber-300',
                    };
                  }
                  return null;
                })
                .filter((m): m is NonNullable<typeof m> => m !== null);

              const handleOpenSenderProfile = () => {
                const matchedUser =
                  resolvedSenderUser ||
                  chatzoOfficialAdmins.find(
                    (a) => a.id === msg.userId || a.name === msg.userName
                  ) ||
                  ({
                    ...user,
                    id: msg.userId || `user-${idx}`,
                    uniqueId: msg.uniqueId || '',
                    name: msg.userName || 'User',
                    avatar: resolvedMsgAvatar,
                    vipLevel: resolvedVipLevel,
                    vipTier: msg.vipTier || 'none',
                    gender: 'male',
                    age: 21,
                    followersCount: 0,
                  } as User);
                if (matchedUser) {
                  const sIdx = activeRoom.seats?.findIndex(
                    (s) => s.user?.id === matchedUser.id
                  );
                  setSelectedSeatUser({
                    user: matchedUser,
                    seatIndex: sIdx !== -1 ? sIdx : undefined,
                  });
                }
              };

              const renderUnifiedUserHeader = (extraRight?: React.ReactNode) => (
                <div className="flex items-center flex-wrap gap-1">
                  {/* 1. User Name */}
                  <span
                    className={`text-[11.5px] font-black tracking-tight [text-shadow:0_1px_2px_rgba(0,0,0,0.9)] ${
                      resolvedVipLevel >= 6
                        ? 'text-amber-200'
                        : resolvedVipLevel >= 1
                        ? 'text-sky-100'
                        : 'text-white'
                    }`}
                  >
                    {msg.userName}
                  </span>

                  {/* 2. VIP Level */}
                  <VipRankBadgePill vipLevel={resolvedVipLevel} labelPrefix="VIP" />

                  {/* Official Role Tag (if official role assigned) */}
                  <OfficialRoleTagBadge
                    role={resolvedOfficialRole}
                    uniqueId={msg.uniqueId}
                    size="xs"
                    showRegularUser={false}
                  />

                  {senderRole === 'owner' && (
                    <span className="px-1.5 py-[1px] rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[7.5px] font-black uppercase tracking-wider shadow-2xs">
                      👑 Owner
                    </span>
                  )}
                  {senderRole === 'admin' && (
                    <span className="px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[7.5px] font-black uppercase tracking-wider shadow-2xs">
                      🛡️ Admin
                    </span>
                  )}

                  {/* 3. Tournament Tag (only if user joined a team) */}
                  {resolvedTournamentTag && (
                    <TournamentTeamTagBadge
                      teamName={resolvedTournamentTag.teamName}
                      liveRank={resolvedTournamentTag.liveRank}
                      size="sm"
                    />
                  )}

                  {/* 4. Earned / Worn Medals (only if user has medal) */}
                  {resolvedMedals.map((medal) => (
                    <span
                      key={medal.id}
                      title={medal.title}
                      className={`inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded-full border text-[8.5px] font-black leading-none shadow-2xs shrink-0 ${medal.badgeBg} ${medal.borderColor}`}
                    >
                      <span className="text-[10px] leading-none">{medal.icon}</span>
                    </span>
                  ))}

                  {extraRight}
                </div>
              );

              // 1. CHATROOM EMOJI MESSAGE: DP + Name + VIP Lvl + Tournament Tag + Medal, Emoji directly below
              if (msg.type === 'emoji' && msg.emojiDetails) {
                return (
                  <motion.div
                    key={`${msg.id || 'msg-emoji'}-${idx}`}
                    initial={{ opacity: 0, y: 6, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    className="flex items-start space-x-2 py-0.5 select-none"
                  >
                    <div
                      onClick={handleOpenSenderProfile}
                      className="shrink-0 mt-0.5 cursor-pointer transition active:scale-95 flex items-center justify-center"
                      title={`View ${msg.userName}'s profile`}
                    >
                      <AvatarWithFrame
                        avatarUrl={resolvedMsgAvatar}
                        name={msg.userName}
                        frameId={resolvedFrameId}
                        vipLevel={resolvedVipLevel}
                        showBadge={false}
                        size="xs"
                        className="w-8 h-8"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      {renderUnifiedUserHeader()}
                      <div
                        onClick={() => {
                          soundEngine.playEmojiSound(msg.emojiDetails?.soundType || 'pop');
                          setChatSlotInitialMode('animated-emoji');
                          setIsChatInputOpen(true);
                        }}
                        className="inline-flex items-center justify-center bg-transparent border-0 shadow-none p-0 cursor-pointer active:scale-95 transition"
                        title="Tap to open Animated Emojis"
                      >
                        <BigAnimatedEmoji emoji={msg.emojiDetails} size="md" />
                      </div>
                    </div>
                  </motion.div>
                );
              }

              // 1B. GIFT MESSAGE IN CHATROOM:
              // Header: DP + Name + VIP Lvl + Tournament Tag + Medal
              // Body: Sent No.<seat> <Receiver Name> <Real-time Gift Icon/Effect> <x1 / Combo xN>
              if (msg.type === 'gift') {
                const gDetails = msg.giftDetails;
                const gName = gDetails?.giftName || 'Gift';
                const gIcon = gDetails?.giftIcon || '🎁';
                const gCombo = Math.max(1, Number(gDetails?.combo || 1));
                const receiverName = gDetails?.toUser || 'Member';
                const resolvedReceiverSeatNum = (() => {
                  if (
                    typeof gDetails?.receiverSeatNumber === 'number' &&
                    gDetails.receiverSeatNumber > 0
                  ) {
                    return gDetails.receiverSeatNumber;
                  }
                  const seatIdx = activeRoom.seats?.findIndex(
                    (s) =>
                      Boolean(s?.user?.id) &&
                      ((gDetails?.receiverId && s.user!.id === gDetails.receiverId) ||
                        (receiverName && s.user!.name === receiverName))
                  );
                  return seatIdx !== undefined && seatIdx >= 0 ? seatIdx + 1 : null;
                })();

                const catalogGift = (liveGifts || []).find(
                  (g) =>
                    (gDetails?.giftId && g.id === gDetails.giftId) ||
                    String(g.name || '').trim().toLowerCase() === gName.trim().toLowerCase()
                );
                const gAnimSrc =
                  gDetails?.svgaUrl ||
                  gDetails?.videoUrl ||
                  gDetails?.animationUrl ||
                  (catalogGift as any)?.svgaUrl ||
                  (catalogGift as any)?.videoUrl ||
                  (catalogGift as any)?.animationUrl ||
                  '';
                const gThumb =
                  gDetails?.thumbnailUrl ||
                  (catalogGift as any)?.thumbnailUrl ||
                  (catalogGift as any)?.imageUrl ||
                  '';
                const gAssetType = gDetails?.assetType || (catalogGift as any)?.assetType || '';

                return (
                  <motion.div
                    key={`${msg.id || 'msg-gift'}-${idx}`}
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    className="flex items-start space-x-2 py-0.5 select-none"
                  >
                    <div
                      onClick={handleOpenSenderProfile}
                      className="shrink-0 mt-0.5 cursor-pointer transition active:scale-95 flex items-center justify-center"
                      title={`View ${msg.userName}'s profile`}
                    >
                      <AvatarWithFrame
                        avatarUrl={resolvedMsgAvatar}
                        name={msg.userName}
                        frameId={resolvedFrameId}
                        vipLevel={resolvedVipLevel}
                        showBadge={false}
                        size="xs"
                        className="w-8 h-8"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      {renderUnifiedUserHeader()}
                      <RoomChatBubble chatBubbleId={resolvedChatBubble}>
                        <div className="inline-flex items-center flex-wrap gap-1.5 text-[11.5px] leading-tight [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]">
                          <span className="font-bold text-amber-200 whitespace-nowrap">
                            Sent{resolvedReceiverSeatNum ? ` No.${resolvedReceiverSeatNum}` : ''}
                          </span>
                          <span className="font-black text-cyan-200 truncate max-w-[120px]">
                            {receiverName}
                          </span>
                          <div
                            className="relative w-7 h-7 rounded-lg overflow-hidden flex items-center justify-center shrink-0 shadow-[0_0_6px_rgba(251,191,36,0.45)]"
                            title={gName}
                          >
                            {gThumb ? (
                              <img
                                src={gThumb}
                                alt={gName}
                                className="w-full h-full object-contain"
                                referrerPolicy="no-referrer"
                              />
                            ) : gAnimSrc && !/\.(mp4|webm|mov)(\?|$)/i.test(gAnimSrc) ? (
                              <UniversalGiftPlayer
                                src={gAnimSrc}
                                format={gAssetType}
                                loop
                                muted
                                removeBlackBg={false}
                                blendMode="normal"
                                className="w-full h-full object-cover pointer-events-none"
                                alt={gName}
                              />
                            ) : (
                              <GiftVisualIcon
                                id={gDetails?.giftId || ''}
                                name={gName}
                                icon={gIcon}
                                size={24}
                              />
                            )}
                          </div>
                          <span className="font-black text-amber-300 tabular-nums whitespace-nowrap">
                            {gCombo > 1 ? `Combo x${gCombo}` : `x${gCombo}`}
                          </span>
                        </div>
                      </RoomChatBubble>
                    </div>
                  </motion.div>
                );
              }

              // 2. Action Message (Single latest enter-room notice & actions — seat switches and leave notices hidden)
              if (msg.type === 'action') {
                const lowerActionText = (msg.text || '').toLowerCase();
                const isSeatChangeMsg =
                  lowerActionText.includes('took seat') ||
                  lowerActionText.includes('switched to seat') ||
                  lowerActionText.includes('changed seat') ||
                  lowerActionText.includes('left seat');
                const isLeaveMsg = lowerActionText.includes('left the room');
                if (isSeatChangeMsg || isLeaveMsg) {
                  return null;
                }

                const isEnterMsg =
                  msg.text?.includes('entered the room') ||
                  msg.text?.includes('joined the room') ||
                  msg.text?.includes('arrived with');

                if (isEnterMsg) {
                  return (
                    <motion.div
                      key={`${msg.id || 'msg-presence'}-${idx}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center space-x-2 py-0.5 select-none"
                    >
                      <div
                        onClick={handleOpenSenderProfile}
                        className="w-7 h-7 rounded-full overflow-hidden shrink-0 bg-white border border-emerald-400 shadow-xs cursor-pointer active:scale-95 transition"
                        title={`View ${msg.userName}'s profile`}
                      >
                        <img
                          src={resolvedMsgAvatar}
                          alt={msg.userName}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <div className="inline-flex items-center flex-wrap gap-1.5 text-[11px] font-semibold text-emerald-200 [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]">
                        <span className="font-black text-white">{msg.userName}</span>
                        <span>entered the room</span>
                      </div>
                    </motion.div>
                  );
                }

                return (
                  <div key={`${msg.id || 'msg-action'}-${idx}`} className="flex items-start space-x-2 py-0.5">
                    <div
                      onClick={handleOpenSenderProfile}
                      className="w-6 h-6 rounded-full overflow-hidden border border-emerald-400 shrink-0 mt-0.5 bg-white cursor-pointer active:scale-95 transition"
                      title={`View ${msg.userName}'s profile`}
                    >
                      <img
                        src={resolvedMsgAvatar}
                        alt={msg.userName}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center space-x-1.5 flex-wrap">
                        <span className="text-[11px] font-black text-emerald-300 tracking-tight [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]">
                          {msg.userName}
                        </span>
                        {senderRole === 'owner' && (
                          <span className="px-1.5 py-[1px] rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[7.5px] font-black uppercase tracking-wider shadow-2xs">
                            👑 Owner
                          </span>
                        )}
                        {senderRole === 'admin' && (
                          <span className="px-1.5 py-[1px] rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[7.5px] font-black uppercase tracking-wider shadow-2xs">
                            🛡️ Admin
                          </span>
                        )}
                        {resolvedVipLevel > 0 && (
                          <VipRankBadgePill vipLevel={resolvedVipLevel} labelPrefix="VIP" />
                        )}
                      </div>
                      <div className="text-[11px] text-white/95 font-medium [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]">
                        {msg.text}
                      </div>
                    </div>
                  </div>
                );
              }

              // 3. System Notice
              if (msg.type === 'system') {
                return (
                  <div key={`${msg.id || 'msg-sys'}-${idx}`} className="py-0.5">
                    <div className="inline-block px-2.5 py-1 rounded-xl bg-black/45 border border-sky-300/35 text-[10px] text-sky-100 font-medium">
                      {msg.text}
                    </div>
                  </div>
                );
              }

              // 4. Normal Text SMS Chat (NO default chat bubble — custom chat bubble only if user equipped one)
              return (
                <div
                  key={`${msg.id || 'msg-chat'}-${idx}`}
                  className="flex items-start space-x-2 py-0.5"
                >
                  <div
                    onClick={handleOpenSenderProfile}
                    className="shrink-0 mt-0.5 cursor-pointer transition active:scale-95 flex items-center justify-center"
                    title={`View ${msg.userName}'s profile`}
                  >
                    <AvatarWithFrame
                      avatarUrl={resolvedMsgAvatar}
                      name={msg.userName}
                      frameId={resolvedFrameId}
                      vipLevel={resolvedVipLevel}
                      showBadge={false}
                      size="xs"
                      className="w-8 h-8"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    {renderUnifiedUserHeader(
                      canManageSeats && msg.text ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            soundEngine.playClick();
                            pinRoomMessage(msg.text || '', msg.userName, msg.userAvatar);
                          }}
                          className="px-1 py-0.2 rounded-sm bg-black/35 hover:bg-amber-500/40 text-white/85 hover:text-amber-200 text-[8px] font-bold flex items-center space-x-0.5 cursor-pointer active:scale-95 transition"
                          title="Pin this message to room announcement"
                        >
                          <Pin className="w-2.5 h-2.5" />
                          <span>Pin</span>
                        </button>
                      ) : null
                    )}

                    <RoomChatBubble chatBubbleId={resolvedChatBubble}>
                      <div className="text-[12px] font-semibold text-white leading-snug break-words select-text [text-shadow:0_1px_2px_rgba(0,0,0,0.92)]">
                        {msg.text && msg.text.includes('@') ? (
                          <span className="inline-flex items-center gap-1 flex-wrap">
                            {msg.text.split(/(@[^\s]+)/g).map((part, pIdx) => {
                              if (part.startsWith('@')) {
                                return (
                                  <span
                                    key={pIdx}
                                    className="px-1.5 py-[0.5px] rounded-md bg-indigo-500/35 border border-indigo-300/60 text-indigo-100 font-black text-[10.5px] inline-flex items-center"
                                  >
                                    {part}
                                  </span>
                                );
                              }
                              return <span key={pIdx}>{part}</span>;
                            })}
                          </span>
                        ) : (
                          msg.text || ''
                        )}
                      </div>
                    </RoomChatBubble>
                  </div>
                </div>
              );
            })
          ) : null;
          })()}
          <div ref={chatEndRef} />
            </div>
          </div>

          {/* ========================================================= */}
          {/* 8. FLOATING CHEST BOX & EVENT BANNER (BOTTOM-RIGHT OVERLAY) */}
          {/* ========================================================= */}
          {secondaryWidgetsReady && (
          <div className="absolute right-3 bottom-2 z-20 flex flex-col items-end space-y-2 shrink-0 pointer-events-auto">
            <RoomChestFloatingWidget
              roomId={activeRoom.id}
              chestState={activeRoom.chestState}
              currentUserId={user?.id}
              dismissedChestPopupKeys={dismissedChestPopupKeys}
              onDismissPopupKey={handleDismissChestPopupKey}
              onQueueOpenTier={handleQueueOpenChestTier}
              onOpenChestModal={handleOpenChestModalCb}
              onResetChestQueueAndDismissed={handleResetChestQueueAndDismissed}
              resetRoomChestCycle={resetRoomChestCycle}
            />

            {/* FLOATING IN-ROOM DYNAMIC EVENT ICON & CAROUSEL */}
            {inRoomLiveCampaigns.length > 0 && (() => {
              const safeIdx = floatingEventIndex % inRoomLiveCampaigns.length;
              const currentEvt = inRoomLiveCampaigns[safeIdx] || inRoomLiveCampaigns[0];
              const badgeIcon =
                currentEvt.templateType === 'couple_journey'
                  ? '💖'
                  : currentEvt.templateType === 'luxury_recharge'
                  ? '💎'
                  : currentEvt.templateType === 'room_party'
                  ? '🎉'
                  : '👑';
              const shortTag =
                currentEvt.templateType === 'couple_journey'
                  ? 'COUPLE'
                  : currentEvt.templateType === 'luxury_recharge'
                  ? 'OFFER'
                  : currentEvt.templateType === 'room_party'
                  ? 'PARTY'
                  : 'EVENT';
              return (
                <div
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveInRoomEventId(currentEvt.id);
                  }}
                  className="cursor-pointer group flex flex-col items-center select-none"
                  title={currentEvt.title}
                >
                  <div className="relative w-12 h-12 rounded-2xl overflow-hidden border-2 border-amber-300 shadow-[0_4px_15px_rgba(245,158,11,0.45)] bg-slate-900 group-hover:scale-105 transition-transform">
                    <img
                      src={currentEvt.bannerImage}
                      alt={currentEvt.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                    <span className="absolute top-0.5 right-1 text-[11px]">
                      {badgeIcon}
                    </span>
                    <span className="absolute bottom-0.5 inset-x-0 text-center text-[7.5px] font-black text-amber-300 tracking-wider uppercase">
                      {shortTag}
                    </span>
                  </div>
                  {/* Pagination Dots indicator */}
                  <div
                    className="flex items-center space-x-1 mt-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {inRoomLiveCampaigns.map((evt, idx) => (
                      <button
                        key={evt.id}
                        type="button"
                        onClick={() => setFloatingEventIndex(idx)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          safeIdx === idx ? 'w-3 bg-amber-400' : 'w-1.5 bg-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
          )}
        </div>

        {/* Dedicated Message Slot Drawer with Native Keyboard Bar + 2-Section Normal & Animated Emojis */}
        <RoomMessageSlot
          isOpen={isChatInputOpen}
          initialMode={chatSlotInitialMode}
          onClose={() => setIsChatInputOpen(false)}
          inputText={inputText}
          setInputText={setInputText}
          onSendMessage={handleSendMessage}
          onSelectEmoji={(emoji, text) => {
            const seatIdxFromRoom = activeRoom.seats?.findIndex((s) => s?.user?.id === user.id);
            const currentSeat =
              mySeatIndex !== null && mySeatIndex !== undefined
                ? mySeatIndex
                : seatIdxFromRoom !== undefined && seatIdxFromRoom >= 0
                ? seatIdxFromRoom
                : 4;
            triggerSeatEmoji(emoji, currentSeat, 'center', text, 'floating');
            sendRoomAnimatedEmoji(emoji, text);
            setInputText('');
            setIsChatInputOpen(false);
          }}
          onTriggerSeatEmoji={(emoji, _direction, text) => {
            const seatIdxFromRoom = activeRoom.seats?.findIndex((s) => s?.user?.id === user.id);
            const currentSeat =
              mySeatIndex !== null && mySeatIndex !== undefined
                ? mySeatIndex
                : seatIdxFromRoom !== undefined && seatIdxFromRoom >= 0
                ? seatIdxFromRoom
                : 4;
            triggerSeatEmoji(emoji, currentSeat, 'center', text, 'floating');
            sendRoomAnimatedEmoji(emoji, text);
            setInputText('');
            setIsChatInputOpen(false);
          }}
          emojiMode={emojiMode}
          onEmojiModeChange={setEmojiMode}
          onOpenBigDrawer={() => {
            setIsChatInputOpen(false);
            setIsEmojiDrawerOpen(true);
          }}
          user={user}
        />

        {/* ========================================================= */}
        {/* 9. BOTTOM CONTROL BAR (ONLY THE SPECIFIED CONTROLS) */}
        {/* ========================================================= */}
        <div className="relative z-[48] pointer-events-auto px-3 pt-1 safe-area-bottom">
          <div className="flex items-center justify-between">
            {/* Left/Middle Controls: Speaker, Chat, Mic, Inbox, Tools */}
            <div className="flex items-center space-x-2.5 sm:space-x-3">
              {/* 1. Speaker/Volume */}
              <button
                onClick={() => {
                  soundEngine.playClick();
                  toggleSpeaker();
                }}
                className={`w-10 h-10 rounded-full border flex items-center justify-center transition active:scale-95 cursor-pointer shadow-[0_4px_12px_rgba(15,23,42,0.08)] ${
                  isSpeakerOn
                    ? 'bg-white/95 hover:bg-white border-[#E2E8F0] text-[#0F172A]'
                    : 'bg-rose-50 border-rose-200 text-rose-600'
                }`}
                title="Speaker Toggle"
              >
                {isSpeakerOn ? (
                  <Volume2 className="w-4 h-4 stroke-[2.2]" />
                ) : (
                  <VolumeX className="w-4 h-4 stroke-[2.2]" />
                )}
              </button>

              {/* 2. Chatroom Chat (Public Room Chat) */}
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setChatSlotInitialMode('keyboard');
                  setIsChatInputOpen((prev) => !prev);
                }}
                className="w-10 h-10 rounded-full bg-white/95 hover:bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] transition active:scale-95 cursor-pointer shadow-[0_4px_12px_rgba(15,23,42,0.08)]"
                title="Chatroom Chat"
              >
                <MessageSquare className="w-4 h-4 stroke-[2.2]" />
              </button>

              {/* 3. Microphone Mute / Unmute */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  toggleMic();
                }}
                className={`w-10 h-10 rounded-full border flex items-center justify-center transition active:scale-95 cursor-pointer shadow-[0_4px_12px_rgba(15,23,42,0.08)] ${
                  isMicOn
                    ? 'bg-emerald-50 border-emerald-300 text-[#10B981]'
                    : 'bg-white/95 hover:bg-white border-[#E2E8F0] text-[#64748B]'
                }`}
                title={isMicOn ? 'Mute Microphone' : 'Unmute Microphone'}
              >
                {isMicOn ? (
                  <Mic className="w-4 h-4 text-[#10B981] stroke-[2.2]" />
                ) : (
                  <MicOff className="w-4 h-4 text-[#64748B] stroke-[2.2]" />
                )}
              </button>

              {/* 4. Messages (Inbox & Private 1-on-1 User Chat) */}
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setIsInboxOpen(true);
                }}
                className="relative w-10 h-10 rounded-full bg-white/95 hover:bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] transition active:scale-95 cursor-pointer shadow-[0_4px_12px_rgba(15,23,42,0.08)]"
                title="Messages"
              >
                <Mail className="w-4 h-4 stroke-[2.2]" />
                {totalUnreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 px-1 min-w-[18px] h-4 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 text-white text-[8px] font-black border border-white shadow-xs flex items-center justify-center tabular-nums">
                    {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
                  </span>
                )}
              </button>

               {/* 5. Tools/Menu Grid (4-grid square menu icon) */}
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setToolsModalTab('lucky-bag');
                  setIsToolsOpen(true);
                }}
                className="w-10 h-10 rounded-full bg-white/95 hover:bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] transition active:scale-95 cursor-pointer shadow-[0_4px_12px_rgba(15,23,42,0.08)]"
                title="Room Tools"
              >
                <LayoutGrid className="w-4 h-4 stroke-[2.2]" />
              </button>

              {/* Official Office Helpdesk Quick Action in Bottom Bar */}
              {activeRoom.isOfficialOffice && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setIsOfficialHelpdeskOpen(true);
                  }}
                  className="px-2.5 h-10 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 border border-indigo-400 text-white flex items-center space-x-1.5 shadow-md shadow-indigo-500/25 active:scale-95 transition cursor-pointer"
                  title="Ask Chatzo Official Helpdesk / Report Problem"
                >
                  <Shield className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                  <span className="text-[11px] font-black whitespace-nowrap">Helpdesk</span>
                </button>
              )}
            </div>

            {/* Right Controls: Coin Games Button + Send Gift Button */}
            <div className="flex items-center space-x-2 shrink-0">
              {/* Game Icon Button */}
              <motion.button
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsGameHubOpen(true);
                }}
                className="w-10 h-10 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] p-0.5 shadow-md shadow-indigo-500/30 cursor-pointer active:scale-95 transition flex items-center justify-center shrink-0 border border-indigo-300"
                title="Play Diamond Hunt & Coin Games Arcade"
              >
                <Gamepad2 className="w-5 h-5 text-white stroke-[2.2]" />
              </motion.button>

              {/* Gift Button + Floating Combo Slot Above Send Gift Icon */}
              <div className="relative flex flex-col items-center shrink-0">
                <AnimatePresence>
                  {!isGiftModalOpen && activeGiftCombo && (
                    <motion.button
                      key="floating-gift-combo-slot"
                      initial={{ opacity: 0, scale: 0.5, y: 16 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.4, y: 12 }}
                      whileTap={{ scale: 0.88 }}
                      type="button"
                      onClick={handleComboSlotClick}
                      className="absolute bottom-12 right-0 z-40 w-15 h-15 rounded-full flex flex-col items-center justify-center cursor-pointer select-none group"
                      title={`Tap for Combo! (${activeGiftCombo.gift.name} x${activeGiftCombo.unitCombo})`}
                    >
                      <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-amber-400/25 via-indigo-400/25 to-sky-400/25 pointer-events-none" />

                      <svg
                        key={activeGiftCombo.pulseKey}
                        className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                        viewBox="0 0 60 60"
                      >
                        <circle
                          cx="30"
                          cy="30"
                          r="27"
                          fill="rgba(255, 255, 255, 0.96)"
                          stroke="rgba(226, 232, 240, 1)"
                          strokeWidth="3.5"
                        />
                        <motion.circle
                          cx="30"
                          cy="30"
                          r="27"
                          fill="none"
                          stroke="url(#comboRingGrad)"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          strokeDasharray={169.6}
                          initial={{ strokeDashoffset: 0 }}
                          animate={{ strokeDashoffset: 169.6 }}
                          transition={{ duration: 6, ease: 'linear' }}
                        />
                        <defs>
                          <linearGradient id="comboRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#6366F1" />
                            <stop offset="50%" stopColor="#8B5CF6" />
                            <stop offset="100%" stopColor="#F59E0B" />
                          </linearGradient>
                        </defs>
                      </svg>

                      <motion.div
                        key={`streak-${activeGiftCombo.streakCount}`}
                        initial={{ scale: 1.45 }}
                        animate={{ scale: 1 }}
                        className="absolute -top-1.5 -right-1 z-20 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white font-black text-[10px] leading-none border border-white shadow-sm tabular-nums"
                      >
                        x{activeGiftCombo.streakCount * activeGiftCombo.unitCombo}
                      </motion.div>

                      <div className="relative z-10 w-8 h-8 flex items-center justify-center -mt-1">
                        {(() => {
                          const comboGift = activeGiftCombo.gift as any;
                          const comboSrc = String(
                            comboGift.iconUrl ||
                              comboGift.animUrl ||
                              comboGift.thumbnailUrl ||
                              comboGift.imageUrl ||
                              (typeof comboGift.icon === 'string' &&
                              (comboGift.icon.startsWith('http') ||
                                comboGift.icon.startsWith('/assets/') ||
                                comboGift.icon.startsWith('data:image'))
                                ? comboGift.icon
                                : '')
                          ).trim();
                          if (comboSrc) {
                            return (
                              <img
                                src={comboSrc}
                                alt={activeGiftCombo.gift.name}
                                className="w-7 h-7 object-contain bg-transparent"
                              />
                            );
                          }
                          return (
                            <div className="scale-75">
                              <GiftVisualIcon
                                id={activeGiftCombo.gift.id}
                                name={activeGiftCombo.gift.name}
                                icon={activeGiftCombo.gift.icon}
                                size={34}
                              />
                            </div>
                          );
                        })()}
                      </div>

                      <span className="relative z-10 -mt-0.5 px-1.5 py-0.2 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[7.5px] font-black tracking-wider uppercase shadow-sm">
                        COMBO
                      </span>
                    </motion.button>
                  )}
                </AnimatePresence>

                <motion.button
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.92 }}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setIsGiftModalOpen(true);
                  }}
                  className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-400 via-yellow-400 to-amber-500 border border-amber-200 text-slate-950 flex items-center justify-center shadow-md shadow-amber-500/25 transition active:scale-95 cursor-pointer hover:brightness-105 shrink-0"
                  title="Send Gift"
                >
                  <Gift className="w-5 h-5 text-slate-950 stroke-[2.5]" />
                </motion.button>
              </div>
            </div>
          </div>
        </div>
      </div>
        </>
      )}

      {/* ========================================================= */}
      {/* MODALS & PANELS (TRIGGERED BY ROOM CONTROLS) */}
      {/* ========================================================= */}

      {/* Room Tools & Lucky Bag Modal */}
      {isToolsOpen && (
      <RoomToolsModal
        isOpen={isToolsOpen}
        onClose={() => setIsToolsOpen(false)}
        isOwner={isRoomOwner}
        isAdmin={isRoomAdmin}
        onOpenSettings={() => {
          if (!canManageSeats) {
            showToast('👑 Only the Room Host or Room Admins can edit Room Settings!', 'error');
            return;
          }
          setIsSettingsOpen(true);
        }}
        onOpenMusic={() => {
          setIsMusicMinimized(false);
          setIsMusicPlayerOpen(true);
        }}
        onOpenBirthdayParty={() => {
          showToast('🎂 Birthday Party is currently on hold and not active right now.', 'info');
        }}
        onOpenInvite={() => setIsInviteModalOpen(true)}
        onLeaveRoom={() => setIsLeaveConfirmOpen(true)}
        onOpenRoomManagement={() => {
          if (!canManageSeats) {
            showToast('🛡️ Only Room Owner or Admins can access Room Management!', 'error');
            return;
          }
          setRoomManagementTab('pin');
          setIsRoomManagementOpen(true);
        }}
        onOpenAvatarCustomization={() => setIsAvatarCustomizationOpen(true)}
        initialTab={toolsModalTab}
      />
      )}

      {/* Room Management Panel (Hosts & Moderators - Requirement 2) */}
      {isRoomManagementOpen && (
      <ChatzoModuleGuard
        moduleName="Room Management & Themes"
        onClose={() => setIsRoomManagementOpen(false)}
      >
        <RoomManagementModal
          isOpen={isRoomManagementOpen}
          onClose={() => setIsRoomManagementOpen(false)}
          initialTab={roomManagementTab}
        />
      </ChatzoModuleGuard>
      )}

      {/* Exclusive Luxury Birthday Party Chatroom (Matching Screenshot) */}
      {isBirthdayRoomOpen && birthdayPartyDetails && (
        <BirthdayPartyRoom
          isOpen={isBirthdayRoomOpen}
          onClose={() => setIsBirthdayRoomOpen(false)}
          partyDetails={birthdayPartyDetails}
          onUpdateDetails={(newDetails) => setBirthdayPartyDetails(newDetails)}
          onOpenApplyModal={() => setIsBirthdayApplyOpen(true)}
        />
      )}

      {/* Birthday Party Application & Chatzo Admin Verification Modal */}
      {isBirthdayApplyOpen && (
        <BirthdayPartyApplyModal
          isOpen={isBirthdayApplyOpen}
          onClose={() => setIsBirthdayApplyOpen(false)}
          currentPartyDetails={birthdayPartyDetails}
          onActivatePartyRoom={(details) => {
            setBirthdayPartyDetails(details);
            setIsBirthdayRoomOpen(true);
            showToast(`🎂 Luxury Birthday Party Chatroom Activated for ${details.starName}!`, 'success');
          }}
        />
      )}

      {/* Chatzo Official Office 24/7 Helpdesk & Problem Reporting Modal */}
      {isOfficialHelpdeskOpen && (
      <OfficialOfficeHelpdeskModal
        isOpen={isOfficialHelpdeskOpen}
        onClose={() => setIsOfficialHelpdeskOpen(false)}
        currentUser={user}
        onSubmitQuestion={handleSubmitHelpdeskQuestion}
      />
      )}

      {/* Chatzo Official 10 Admins Staff Directory Modal */}
      {isOfficialAdminsModalOpen && (
      <OfficialAdminsModal
        isOpen={isOfficialAdminsModalOpen}
        onClose={() => setIsOfficialAdminsModalOpen(false)}
        onSelectAdminToAsk={(topic) => {
          setActiveHelpdeskTopic(topic);
          setIsOfficialHelpdeskOpen(true);
        }}
      />
      )}

      {/* Room Settings & Background Modal */}
      {isSettingsOpen && (
      <ChatzoModuleGuard
        moduleName="Room Background & Settings"
        onClose={() => setIsSettingsOpen(false)}
      >
        <RoomSettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          onOpenInvite={() => setIsInviteModalOpen(true)}
        />
      </ChatzoModuleGuard>
      )}

      {/* 6-Digit Password Unlock Dialog for Visitors */}
      {activeRoom?.lockMode === 'password' && !isRoomOwner && !isRoomAdmin && !isRoomPasswordUnlocked && (
        <RoomPasswordUnlockModal
          isOpen={true}
          room={activeRoom}
          onSuccess={() => {
            setIsRoomPasswordUnlocked(true);
            showToast('Room Unlocked with 6-digit PIN! Welcome 🎉', 'success');
          }}
          onCancel={() => {
            leaveRoom();
            showToast('Room is password protected 🔒', 'info');
          }}
        />
      )}

      {/* Invite Friends Modal */}
      {isInviteModalOpen && (
      <InviteUserModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
      />
      )}

      {/* Leave Room Confirmation Modal */}
      {isLeaveConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 animate-in fade-in">
          <div className="relative w-full max-w-xs p-5 rounded-3xl bg-white border border-[#E2E8F0] text-center space-y-3.5 shadow-[0_20px_50px_rgba(15,23,42,0.18)]">
            {/* Top-right Cancel X button */}
            <button
              type="button"
              onClick={() => setIsLeaveConfirmOpen(false)}
              className="absolute top-3.5 right-3.5 w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition active:scale-95 cursor-pointer"
              title="Cancel"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-500">
              <LogOut className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-black text-[#0F172A]">Leave Party Room?</h4>
              <p className="text-xs text-[#64748B] mt-1">
                Minimize to continue listening in background, or leave the room completely.
              </p>
            </div>
            <div className="flex items-center space-x-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsLeaveConfirmOpen(false);
                  minimizeRoom();
                  showToast('Room minimized — voice continues in background 🎙️', 'info');
                }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-xs font-bold text-white flex items-center justify-center space-x-1.5 shadow-md shadow-indigo-500/20 transition active:scale-95 cursor-pointer"
                title="Minimize Room"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Minimize</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsLeaveConfirmOpen(false);
                  leaveRoom();
                }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 hover:brightness-105 text-xs font-black text-white shadow-md shadow-rose-500/25 transition active:scale-95 cursor-pointer"
              >
                Leave Room
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Room Online Users & Audience Modal */}
      {isOnlineUsersModalOpen && (
      <RoomOnlineUsersModal
        isOpen={isOnlineUsersModalOpen}
        onClose={() => setIsOnlineUsersModalOpen(false)}
        activeRoom={activeRoom}
        onlineMembers={roomOnlineMembers}
        totalOnlineCount={totalOnlineCount}
        currentUserId={user.id}
        isOwnerOrAdmin={canManageSeats}
        onSelectUser={(targetUser, seatIdx, role) => {
          setIsOnlineUsersModalOpen(false);
          setSelectedSeatUser({ user: targetUser, seatIndex: seatIdx, role });
        }}
        onSendGiftToUser={(targetUser) => {
          setIsOnlineUsersModalOpen(false);
          setSelectedSeatUser({ user: targetUser });
          setIsGiftModalOpen(true);
        }}
        onInviteToSeat={(targetUser) => {
          setIsOnlineUsersModalOpen(false);
          const openSeatIdx = (activeRoom.seats || []).findIndex((s) => !s.user && !s.isLocked);
          if (openSeatIdx !== -1) {
            handleInviteUserToSeat(targetUser, openSeatIdx);
          } else {
            showToast('All seats are currently occupied or locked!', 'error');
          }
        }}
      />
      )}

      {/* Gift Modal */}
      {isGiftModalOpen && (
      <GiftModal
        isOpen={isGiftModalOpen}
        onClose={() => setIsGiftModalOpen(false)}
        targetUser={selectedSeatUser?.user}
      />
      )}

      {/* Rocket Launchpad System Modal (Matching User Image 2) */}
      {isRocketFutureOpen && <RocketFutureModal />}

      {/* Center-of-Chatroom Chest Box Opening Animation Overlay (Box 1, 2, 3) */}
      {!isBubbleShooterOpen && chestOpenQueue.length > 0 && (
      <RoomChestOpenOverlay
        tier={chestOpenQueue[0]}
        roomId={activeRoom.id}
        chestState={activeRoom.chestState}
        currentUserId={user.id}
        onClaimDiamonds={(rid, tier) => {
          claimRoomChestDiamonds(rid, tier);
        }}
        onClose={() => {
          setChestOpenQueue((prev) => prev.slice(1));
        }}
      />
      )}

      {/* 3-Tier Chatroom Treasure Chest Box Modal (35,000 / 300,000 / 500,000) */}
      {isChestModalOpen && (
      <RoomChestModal
        isOpen={isChestModalOpen}
        onClose={() => setIsChestModalOpen(false)}
        roomId={activeRoom.id}
        roomTitle={activeRoom.title || 'Chatzo Live'}
        chestState={activeRoom.chestState}
        currentUserId={user.id}
        isRoomHostOrAdmin={isRoomOwner || isRoomAdmin}
        onClaimDiamonds={(rid, tier) => {
          claimRoomChestDiamonds(rid, tier);
        }}
        onOpenGiftModal={() => setIsGiftModalOpen(true)}
        onResetCycle={(rid) => {
          resetRoomChestCycle(rid);
        }}
        onPreviewOpenAnimation={(tier) => {
          setChestOpenQueue((prev) => [tier, ...prev.filter((t) => t !== tier)]);
        }}
      />
      )}

      {/* Synchronized Floating Neon Room Music Player */}
      {(isMusicPlayerOpen || isMusicMinimized) && !isBubbleShooterOpen && (
      <RoomMusicPlayer
        roomMusic={roomMusic}
        isOpen={isMusicPlayerOpen && !isBubbleShooterOpen}
        isMinimized={isMusicMinimized && !isBubbleShooterOpen}
        onMinimize={() => {
          setIsMusicPlayerOpen(false);
          setIsMusicMinimized(true);
        }}
        onOpenFull={() => {
          setIsMusicMinimized(false);
          setIsMusicPlayerOpen(true);
        }}
        onClose={() => {
          setIsMusicMinimized(false);
          setIsMusicPlayerOpen(false);
        }}
      />
      )}

      {/* User Profile Sheet (Matches user screenshot: Gift Wall, ID, badges, CP couple, Admin controls & @ Mention) */}
      {selectedSeatUser && (
        <SelectedSeatUserProfileSheet
          isOpen={true}
          onClose={() => setSelectedSeatUser(null)}
          targetUser={selectedSeatUser.user}
          seatIndex={selectedSeatUser.seatIndex}
          isViewerAdminOrOwner={canManageSeats}
          viewerRole={viewerRole}
          targetRoomRole={getUserRoomRole(selectedSeatUser.user.id, selectedSeatUser.user.uniqueId)}
          canAssignRoomAdmin={isChatzoOfficial ? isOfficialMainAdmin : isRoomOwner}
          isTargetRoomAdmin={
            getUserRoomRole(selectedSeatUser.user.id, selectedSeatUser.user.uniqueId) === 'admin' ||
            isAppointedOfficialRoomAdmin(
              activeRoom,
              selectedSeatUser.user,
              roomAdmins[activeRoom.id] || []
            )
          }
          onToggleRoomAdmin={handleToggleRoomAdminStatus}
          currentUserId={user.id}
          activeRoomSeats={activeRoom.seats}
          isMicOn={isMicOn}
          isLocalStreamPublishing={isLocalStreamPublishing}
          onMention={(targetUser) => {
            setSelectedSeatUser(null);
            setInputText(`@${targetUser.name} `);
            setIsChatInputOpen(true);
            showToast(`Replying to @${targetUser.name}`, 'info');
          }}
          onOpenDirectMessage={(targetUser) => {
            setSelectedSeatUser(null);
            startDirectChatWithUser(targetUser);
            setIsInboxOpen(true);
          }}
          onSendGift={(_targetUser) => {
            setSelectedSeatUser(null);
            setIsGiftModalOpen(true);
          }}
          onLeaveSeat={(seatIdx, targetUser) => {
            if (targetUser.id === user.id) {
              leaveSeat();
            } else {
              kickFromSeat(seatIdx);
              sendRoomMessage(`🪑 ${targetUser.name} was removed from Seat #${seatIdx + 1} by Admin.`);
              showToast(`${targetUser.name} removed from Seat #${seatIdx + 1}`, 'info');
            }
          }}
          onKickUser={(targetUser, durationMins) => {
            banUserFromRoom(targetUser, durationMins);
            sendRoomMessage(`🚫 ${targetUser.name} was kicked from the room by Admin for ${durationMins} minutes.`);
            showToast(`🚫 ${targetUser.name} kicked from the room for ${durationMins} minutes!`, 'error');
          }}
          onToggleMute={(seatIdx, _targetUser) => {
            toggleSeatMute(seatIdx);
          }}
          onLockSeatAndRemove={(seatIdx, targetUser) => {
            // Lock seat and remove user from seat atomically
            markSeatExplicitlyVacated(targetUser?.id, targetUser?.uniqueId, seatIdx);
            const currentSeats = [...(activeRoom.seats || [])];
            const updatedSeats = currentSeats.map((s, idx) => {
              if (idx === seatIdx) {
                return {
                  ...s,
                  user: null,
                  uid: null,
                  userId: null,
                  name: null,
                  avatar: null,
                  isMuted: false,
                  isLocked: true,
                };
              }
              return s;
            });
            setActiveRoom({ ...activeRoom, seats: updatedSeats });
            const roomDocRef = doc(db, 'rooms', activeRoom.id);
            runTransaction(db, async (tx) => {
              const snap = await tx.get(roomDocRef);
              if (!snap.exists()) return;
              const rawSeats: any[] = Array.isArray(snap.data().seats) ? [...snap.data().seats] : [];
              while (rawSeats.length <= seatIdx) {
                rawSeats.push(buildFirestoreSeatSlot(rawSeats.length, null));
              }
              const txNextSeats = rawSeats.map((s, idx) =>
                idx === seatIdx
                  ? buildFirestoreSeatSlot(idx, null, { isLocked: true })
                  : buildFirestoreSeatSlot(idx, s?.user || (s?.uid ? s : null), {
                      isMuted: Boolean(s?.isMuted),
                      isSpeaking: Boolean(s?.isSpeaking),
                      occupiedAt: typeof s?.occupiedAt === 'number' ? s.occupiedAt : null,
                      isLocked: Boolean(s?.isLocked || s?.locked),
                      charisma: Number(s?.charisma || 0),
                      charismaContributors: s?.charismaContributors,
                    })
              );
              tx.update(roomDocRef, {
                seats: txNextSeats,
                updatedAt: serverTimestamp(),
              });
            }).catch(console.warn);

            showToast(`🔒 Seat #${seatIdx + 1} locked! ${targetUser.name} left the seat.`, 'info');
            sendRoomMessage(`🔒 Seat #${seatIdx + 1} was locked by Admin.`, 'action');
          }}
          onOpenReport={(targetUser) => {
            setReportingTargetUser({ user: targetUser, seatIndex: selectedSeatUser.seatIndex });
          }}
          onOpenAvatarCustomization={() => {
            setSelectedSeatUser(null);
            setIsAvatarCustomizationOpen(true);
          }}
        />
      )}

      {/* Avatar Customization Modal (Animated Profile Frames & Badges) */}
      {isAvatarCustomizationOpen && (
      <AvatarCustomizationModal
        isOpen={isAvatarCustomizationOpen}
        onClose={() => setIsAvatarCustomizationOpen(false)}
        onOpenGiftGallery={() => {
          setIsAvatarCustomizationOpen(false);
          setIsGiftModalOpen(true);
        }}
      />
      )}

      {/* SEAT SWITCHER / HOPPING MODAL (सीट बदलें / Switch Mic Seat) */}
      <AnimatePresence>
        {isSeatSwitcherOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/55 animate-in fade-in duration-200">
            <motion.div
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="w-full max-w-md bg-white border-t sm:border border-[#E2E8F0] rounded-t-3xl sm:rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] p-4 sm:p-5 text-[#0F172A] max-h-[85vh] overflow-y-auto"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#10B981]">
                    <RefreshCw className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                      <span>Switch Mic Seat</span>
                      <span className="text-xs text-[#10B981] font-bold">(सीट बदलें)</span>
                    </h3>
                    <p className="text-[10px] text-[#64748B]">
                      Tap any seat below to immediately move your ID there
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSeatSwitcherOpen(false)}
                  className="p-1.5 rounded-full bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0] transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Current Status Pill */}
              <div className="my-3 p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-[#10B981] shrink-0">
                    <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </div>
                  <div>
                    <span className="text-xs font-black text-[#0F172A] block">{user.name}</span>
                    <span className="text-[10px] text-[#64748B]">
                      {mySeatIndex !== null ? `Currently on Seat #${mySeatIndex + 1}` : 'Not currently on a mic seat'}
                    </span>
                  </div>
                </div>
                {mySeatIndex !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      leaveSeat();
                      setIsSeatSwitcherOpen(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-[10px] font-black text-rose-600 hover:bg-rose-100 transition active:scale-95 cursor-pointer"
                  >
                    Leave Mic
                  </button>
                )}
              </div>

              {/* Dynamic Seats Grid (8 / 10 / 16 / 20) */}
              <div className="grid grid-cols-4 gap-2.5 my-3">
                {Array.from({ length: dynamicSeatCount }).map((_, seatIdx) => {
                  const seat = activeRoom.seats?.[seatIdx];
                  const isCurrent = mySeatIndex === seatIdx;
                  const occupant = isCurrent ? user : (seat?.user && seat.user.id !== user.id ? seat.user : null);
                  const isLocked = seat?.isLocked;

                  return (
                    <button
                      key={seatIdx}
                      type="button"
                      disabled={isCurrent}
                      onClick={() => {
                        if (isLocked && !canManageSeats) {
                          showToast(`🔒 Seat #${seatIdx + 1} locked hai! Sirf Admin ya Room Owner unlock kar sakte hain.`, 'error');
                          return;
                        }
                        switchSeat(seatIdx, true);
                        setIsSeatSwitcherOpen(false);
                      }}
                      className={`relative p-2 rounded-2xl flex flex-col items-center justify-between border transition active:scale-95 cursor-pointer group ${
                        isCurrent
                          ? 'bg-emerald-50 border-[#10B981] ring-2 ring-[#10B981]/40 shadow-sm'
                          : isLocked
                          ? 'bg-[#F1F5F9] border-[#E2E8F0] opacity-80'
                          : occupant
                          ? 'bg-[#EEF2FF]/70 border-indigo-200 hover:border-[#6366F1] hover:bg-[#EEF2FF] shadow-xs'
                          : 'bg-white border-[#E2E8F0] hover:border-[#6366F1] hover:bg-[#F8FAFC] shadow-xs'
                      }`}
                      title={
                        isCurrent
                          ? 'Your Current Seat'
                          : isLocked
                          ? `Seat #${seatIdx + 1} is locked`
                          : occupant
                          ? `Swap Seat with ${occupant.name}`
                          : `Move to empty Seat #${seatIdx + 1}`
                      }
                    >
                      {/* Seat Badge */}
                      <span
                        className={`text-[9px] font-black px-1.5 py-0.2 rounded-full mb-1 ${
                          isCurrent
                            ? 'bg-[#10B981] text-white'
                            : 'bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]'
                        }`}
                      >
                        #{seatIdx + 1}
                      </span>

                      {/* Icon or Avatar */}
                      <div className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center my-0.5 relative">
                        {isCurrent ? (
                          <div className="w-full h-full rounded-full p-[2px] bg-[#10B981]">
                            <img src={user.avatar} alt={user.name} className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" />
                          </div>
                        ) : occupant ? (
                          <div className="w-full h-full rounded-full p-[2px] bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6]">
                            <img src={occupant.avatar} alt={occupant.name} className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" />
                          </div>
                        ) : isLocked ? (
                          <div className="w-full h-full rounded-full bg-white flex items-center justify-center border border-[#E2E8F0] shadow-xs">
                            <Lock className="w-5 h-5 text-[#94A3B8]" />
                          </div>
                        ) : (
                          <div className="w-full h-full rounded-full bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center group-hover:border-[#6366F1] group-hover:bg-[#EEF2FF] transition">
                            <SofaIcon className="w-5 h-5 text-[#94A3B8] group-hover:text-[#6366F1]" />
                          </div>
                        )}
                      </div>

                      {/* Label under seat */}
                      <span className="text-[9px] font-bold mt-1 text-center truncate w-full">
                        {isCurrent ? (
                          <span className="text-[#059669] font-black">Your ID 👑</span>
                        ) : occupant ? (
                          <span className="text-[#4F46E5] truncate block">Swap 🔄</span>
                        ) : isLocked ? (
                          <span className="text-[#94A3B8]">Locked</span>
                        ) : (
                          <span className="text-[#6366F1] font-bold group-hover:text-[#4F46E5]">Move Here 🪑</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Instructions footer */}
              <div className="mt-3 pt-2.5 border-t border-[#E2E8F0] text-center">
                <p className="text-[10px] text-[#64748B]">
                  💡 Tip: You can tap any empty seat to move immediately, or tap any speaker to swap seats!
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Seat Quick Emoji Reaction Menu Modal / Popover */}
      {isSeatEmojiMenuOpen && (
      <SeatQuickEmojiMenu
        isOpen={isSeatEmojiMenuOpen}
        onClose={() => setIsSeatEmojiMenuOpen(false)}
        seatIndex={seatEmojiTargetIndex}
        onTriggerEmoji={(emoji, direction, text, animationStyle) => {
          triggerSeatEmoji(emoji, seatEmojiTargetIndex, direction, text, animationStyle);
        }}
        onOpenMoreEmojis={() => {
          setIsSeatEmojiMenuOpen(false);
          setChatSlotInitialMode('animated-emoji');
          setIsChatInputOpen(true);
        }}
        user={user}
      />
      )}

      {/* Seat Admin / Owner Popup Action Menu (Take a Seat, Seat Lock/Unlock, Invite, Mute, Remove, Ban, Promote Admin) */}
      {adminSeatTargetIndex !== null && (
      <SeatAdminActionModal
        isOpen={adminSeatTargetIndex !== null}
        onClose={() => setAdminSeatTargetIndex(null)}
        seatIndex={adminSeatTargetIndex}
        activeRoom={activeRoom}
        currentUser={user}
        isOwner={isRoomOwner}
        isAdmin={isRoomAdmin}
        mySeatIndex={mySeatIndex}
        targetUserRole={
          adminSeatTargetIndex !== null && activeRoom.seats?.[adminSeatTargetIndex]?.user
            ? getUserRoomRole(
                activeRoom.seats[adminSeatTargetIndex].user?.id,
                activeRoom.seats[adminSeatTargetIndex].user?.uniqueId
              )
            : 'visitor'
        }
        onTakeSeat={handleTakeSeatFromModal}
        onLeaveSeat={leaveSeat}
        onToggleLock={toggleSeatLock}
        onToggleMute={toggleSeatMute}
        onKickSeat={kickFromSeat}
        onLockSeatAndRemove={(seatIdx, targetUser) => {
          if (!isRoomOwner) {
            showToast('👑 Only the Room Owner can lock an occupied seat and remove its occupant!', 'error');
            return;
          }
          markSeatExplicitlyVacated(targetUser?.id, targetUser?.uniqueId, seatIdx);
          const currentSeats = [...(activeRoom.seats || [])];
          const updatedSeats = currentSeats.map((s, idx) => {
            if (idx === seatIdx) {
              return {
                ...s,
                user: null,
                uid: null,
                userId: null,
                name: null,
                avatar: null,
                isMuted: false,
                isLocked: true,
              };
            }
            return s;
          });
          setActiveRoom({ ...activeRoom, seats: updatedSeats });
          const roomDocRef = doc(db, 'rooms', activeRoom.id);
          runTransaction(db, async (tx) => {
            const snap = await tx.get(roomDocRef);
            if (!snap.exists()) return;
            const rawSeats: any[] = Array.isArray(snap.data().seats) ? [...snap.data().seats] : [];
            while (rawSeats.length <= seatIdx) {
              rawSeats.push(buildFirestoreSeatSlot(rawSeats.length, null));
            }
            const txNextSeats = rawSeats.map((s, idx) =>
              idx === seatIdx
                ? buildFirestoreSeatSlot(idx, null, { isLocked: true })
                : buildFirestoreSeatSlot(idx, s?.user || (s?.uid ? s : null), {
                    isMuted: Boolean(s?.isMuted),
                    isSpeaking: Boolean(s?.isSpeaking),
                    occupiedAt: typeof s?.occupiedAt === 'number' ? s.occupiedAt : null,
                    isLocked: Boolean(s?.isLocked || s?.locked),
                    charisma: Number(s?.charisma || 0),
                    charismaContributors: s?.charismaContributors,
                  })
            );
            tx.update(roomDocRef, {
              seats: txNextSeats,
              updatedAt: serverTimestamp(),
            });
          }).catch(console.warn);
          showToast(`🔒 Seat NO.${seatIdx + 1} locked and ${targetUser.name} removed.`, 'info');
          sendRoomMessage(`🔒 Seat NO.${seatIdx + 1} was locked by Room Owner.`, 'action');
        }}
        onBanUser={(targetUser, durationMins) => {
          banUserFromRoom(targetUser, durationMins);
          sendRoomMessage(`🚫 ${targetUser.name} was banned from the room for ${durationMins} minutes.`);
          showToast(`🚫 ${targetUser.name} banned from the room for ${durationMins} minutes!`, 'error');
        }}
        onToggleRoomAdmin={handleToggleRoomAdminStatus}
        onOpenInvite={handleOpenSeatInvitePicker}
        onViewProfile={(targetUser, idx) => {
          setSelectedSeatUser({
            user: targetUser,
            seatIndex: idx,
            role: targetUser?.id === activeRoom?.host?.id ? 'Host' : 'Speaker',
          });
        }}
        onSendGift={(targetUser) => {
          setSelectedSeatUser({
            user: targetUser,
            seatIndex: adminSeatTargetIndex ?? undefined,
          });
          setIsGiftModalOpen(true);
        }}
        isSimulatedGuest={isSimulatedGuest}
        onToggleSimulatedGuest={() => {
          setIsSimulatedGuest((prev) => !prev);
          showToast(
            !isSimulatedGuest
              ? '👤 Visitor mode active'
              : '👑 Admin/Owner mode active',
            'info'
          );
        }}
      />
      )}

      {/* Seat User Invite Picker Modal (Select unseated chatroom member to invite) */}
      {isSeatInvitePickerOpen && (
      <SeatUserInvitePickerModal
        isOpen={isSeatInvitePickerOpen}
        onClose={() => setIsSeatInvitePickerOpen(false)}
        seatIndex={seatInviteTargetIndex}
        activeRoom={activeRoom}
        currentUser={user}
        roomListeners={roomListeners}
        onInviteUser={handleInviteUserToSeat}
      />
      )}

      {/* Seat Invitation Dialog (Matches user photo with 'Take a seat now' and 'Maybe next time') */}
      {incomingSeatInvite && (
        <SeatInvitationDialog
          isOpen={true}
          inviter={incomingSeatInvite.inviter}
          seatIndex={incomingSeatInvite.seatIndex}
          invitedUser={incomingSeatInvite.invitedUser}
          onAccept={handleAcceptSeatInvite}
          onReject={handleRejectSeatInvite}
        />
      )}

      {/* Report User Modal */}
      {!!reportingTargetUser && (
      <ReportUserModal
        isOpen={!!reportingTargetUser}
        onClose={() => setReportingTargetUser(null)}
        targetUser={reportingTargetUser?.user || null}
        seatIndex={reportingTargetUser?.seatIndex}
        role={reportingTargetUser?.role}
      />
      )}

      {/* Room Detail Modal */}
      {isRoomDetailOpen && (
      <RoomDetailModal
        isOpen={isRoomDetailOpen}
        onClose={() => setIsRoomDetailOpen(false)}
        onOpenGiftModal={() => setIsGiftModalOpen(true)}
      />
      )}

      {/* Compact Chatroom Level, Joined Members & Daily Tasks Modal */}
      {isRoomTasksModalOpen && (
      <RoomTasksModal
        isOpen={isRoomTasksModalOpen}
        onClose={() => setIsRoomTasksModalOpen(false)}
        mode={roomTasksModalMode}
        liveRoomMembers={liveRoomMembers}
        onSelectMember={(member) => setSelectedSeatUser({ user: member })}
        onOpenGiftModal={() => setIsGiftModalOpen(true)}
        onOpenChestModal={() => setIsChestModalOpen(true)}
        onOpenInviteModal={() => setIsInviteModalOpen(true)}
      />
      )}

      {/* Today's 24h Room Gift Contributors Modal */}
      {isDailyContributorsModalOpen && (
      <RoomDailyContributorsModal
        isOpen={isDailyContributorsModalOpen}
        onClose={() => setIsDailyContributorsModalOpen(false)}
        roomTitle={activeRoom.title || 'Chatzo Room'}
        dailyGiftDiamonds={todayRoomGiftDiamonds}
        contributors={todayRoomContributors}
        onOpenGiftModal={() => setIsGiftModalOpen(true)}
      />
      )}

      {/* Cinematic VIP Entrance Overlay */}
      {!isBubbleShooterOpen && activeVipEntrance && activeVipEntrance.roomId === activeRoom?.id && (
        <VipEntranceOverlay
          entrance={activeVipEntrance}
          onDismiss={dismissVipEntrance}
        />
      )}

      {/* Entry Studio FIFO Playback Overlay */}
      {!isBubbleShooterOpen && activeQueuedEntry && activeQueuedEntry.roomId === activeRoom?.id && (
        <EntryOverlay
          playback={activeQueuedEntry}
          onComplete={advanceEntryQueue}
        />
      )}

      {/* Big Animated Emoji Drawer (As per Reference) */}
      {isEmojiDrawerOpen && (
      <BigEmojiDrawer
        isOpen={isEmojiDrawerOpen}
        onClose={() => setIsEmojiDrawerOpen(false)}
        onSelectEmoji={(emoji, text) => {
          const seatIdxFromRoom = activeRoom?.seats?.findIndex((s) => s?.user?.id === user.id);
          const currentSeat =
            mySeatIndex !== null && mySeatIndex !== undefined
              ? mySeatIndex
              : seatIdxFromRoom !== undefined && seatIdxFromRoom >= 0
              ? seatIdxFromRoom
              : 4;
          triggerSeatEmoji(emoji, currentSeat, 'center', text, 'floating');
          sendRoomAnimatedEmoji(emoji, text);
          setIsEmojiDrawerOpen(false);
        }}
        onTriggerSeatEmoji={(emoji, _direction, text) => {
          const seatIdxFromRoom = activeRoom?.seats?.findIndex((s) => s?.user?.id === user.id);
          const currentSeat =
            mySeatIndex !== null && mySeatIndex !== undefined
              ? mySeatIndex
              : seatIdxFromRoom !== undefined && seatIdxFromRoom >= 0
              ? seatIdxFromRoom
              : 4;
          triggerSeatEmoji(
            emoji,
            currentSeat,
            'center',
            text,
            'floating'
          );
          sendRoomAnimatedEmoji(emoji, text);
          setIsEmojiDrawerOpen(false);
        }}
        emojiMode={emojiMode}
        onEmojiModeChange={setEmojiMode}
        user={user}
      />
      )}

      {/* Dynamic Traveling Emoji Layer across Screen from Seat */}
      {secondaryWidgetsReady && !isBubbleShooterOpen && <SeatTravelingEmojiLayer activeEmojis={activeSeatEmojis} />}

      {/* Room Inbox & Direct Messages Modal */}
      {isInboxOpen && (
      <RoomInboxModal
        isOpen={isInboxOpen}
        onClose={() => setIsInboxOpen(false)}
      />
      )}

      {/* PickMe Match Center-Screen Celebration Overlay */}
      {!isBubbleShooterOpen && activeMatchAnnouncement && (
        <PickMeMatchOverlay
          match={activeMatchAnnouncement}
          onClose={dismissMatchAnnouncement}
          autoDismissSeconds={pickMeSettings?.animationDurationSeconds ?? 6}
        />
      )}

      {/* Pick Me Host & Admin Right-Edge Collapsible Control Drawer */}
      {secondaryWidgetsReady && isPickMeMode && canManageSeats && (
      <PickMeRightEdgeDrawer
        isPickMeActive={isPickMeMode}
        canManage={canManageSeats}
        onAnnounce={() => announcePickMe()}
        onRestart={() => startPickMeRound()}
        onCloseActivity={() => endPickMeRound()}
      />
      )}

      {/* Active Audio Rooms Quick Switcher Modal */}
      {isQuickRoomListOpen && (
      <RoomQuickSwitcherModal
        isOpen={isQuickRoomListOpen}
        onClose={() => setIsQuickRoomListOpen(false)}
        rooms={availableAudioRooms}
        currentRoomId={activeRoom?.id || ''}
        onSelectRoom={(targetRoom) => {
          enterRoom(targetRoom);
          setIsQuickRoomListOpen(false);
        }}
      />
      )}

      {(isBubbleShooterOpen || isSheepFightOpen || isLudoModeOpen) && (
        <RoomActiveGamesLayer
          activeRoom={activeRoom}
          user={user}
          mySeatIndex={mySeatIndex}
          liveRoomMembers={liveRoomMembers}
          isMicOn={isMicOn}
          isLocalStreamPublishing={isLocalStreamPublishing}
          isBubbleShooterOpen={isBubbleShooterOpen}
          liveBubbleShooter={liveBubbleShooter}
          isSheepFightOpen={isSheepFightOpen}
          liveSheepFight={liveSheepFight}
          isLudoModeOpen={isLudoModeOpen}
          liveLudoSession={liveLudoSession}
          roomMessages={roomMessages}
          isRoomOwner={isRoomOwner}
          isRoomAdmin={isRoomAdmin}
          isOfficialMainAdmin={isOfficialMainAdmin}
          onJoinSeat={(seatNumber) => handleSeatClick(seatNumber - 1)}
          onLeaveSeat={() => leaveSeat()}
          onToggleMic={toggleMic}
          onOpenGiftModal={() => setIsGiftModalOpen(true)}
          onSpendCoins={spendCoins}
          onAwardGameWin={awardGameWin}
          onSendRoomMessage={sendRoomMessage}
          onShowToast={showToast}
          onSetDismissedBubbleShooterMatchId={setDismissedBubbleShooterMatchId}
          onSetDismissedSheepFightMatchId={setDismissedSheepFightMatchId}
          onSetIsSheepFightLauncherOpen={setIsSheepFightLauncherOpen}
          onSetDismissedLudoSessionId={setDismissedLudoSessionId}
          onSetIsGameHubOpen={setIsGameHubOpen}
          onSetActiveRoom={setActiveRoom}
        />
      )}

      {/* Room Game Hub Selector Modal */}
      {isGameHubOpen && (
      <ChatzoModuleGuard
        moduleName="Game Hub"
        onClose={() => setIsGameHubOpen(false)}
      >
      <RoomGameHubModal
        isOpen={isGameHubOpen}
        onClose={() => setIsGameHubOpen(false)}
        onSelectFunGame={async (funGameId: FunGameId) => {
          const isHostOrAdmin = Boolean(isRoomOwner || isRoomAdmin || isOfficialMainAdmin || canManageSeats);
          if (!isHostOrAdmin) {
            setIsGameHubOpen(false);
            showToast('⚠️ Only the Room Host or Room Admin can start or play Fun Games!', 'error');
            return;
          }
          if (funGameId === 'sheep_fight') {
            setIsGameHubOpen(false);
            setDismissedSheepFightMatchId(null);
            setIsSheepFightLauncherOpen(true);
            return;
          }
          if (funGameId === 'bubble_shooter') {
            setIsGameHubOpen(false);
            setDismissedBubbleShooterMatchId(null);
            if (activeRoom?.id && user?.id) {
              const wasActive = Boolean(liveBubbleShooter?.isActive);
              await openOrStartBubbleShooterMatch(activeRoom.id, user, '1V1_FREE', 0);
              if (!wasActive) {
                sendRoomMessage(
                  `🫧 ${user.name} started a live Bubble Shooter match! Watch live or join 1v1 (first to 25,000 pts wins)!`,
                  'action'
                );
              }
            }
            return;
          }
          if (funGameId === 'ludo') {
            setIsGameHubOpen(false);
            setDismissedLudoSessionId(null);
            if (activeRoom?.id && user?.id) {
              const wasActive = Boolean(liveLudoSession?.isActive);
              const sess = await openOrJoinRoomLudoSession(activeRoom.id, user);
              setLiveLudoSession(sess);
              const nowMs = Date.now();
              setActiveRoom((prev) =>
                prev
                  ? {
                      ...prev,
                      activeFunGame: 'ludo',
                      activeFunGameLabel: 'Royal Ludo',
                      lastActivityAtMs: nowMs,
                    }
                  : null
              );
              setDoc(
                doc(db, 'rooms', activeRoom.id),
                {
                  activeFunGame: 'ludo',
                  activeFunGameLabel: 'Royal Ludo',
                  lastActivityAtMs: nowMs,
                  updatedAt: serverTimestamp(),
                },
                { merge: true }
              ).catch(() => {});
              if (!wasActive) {
                sendRoomMessage(
                  `🎲 ${user.name} opened Royal Ludo in this room! Tap Join Ludo to play!`,
                  'action'
                );
              }
              showToast('🎲 Royal Ludo is now LIVE in this room!', 'success');
            }
            return;
          }
          const labels: Record<FunGameId, string> = {
            ludo: 'Ludo Royale',
            sheep_fight: 'Sheep Fight',
            fruit_cut: 'Fruit Cut',
            pool_game: 'Pool Game',
            bubble_shooter: 'Bubble Shooter',
          };
          setIsGameHubOpen(false);
          if (activeRoom?.id) {
            const nowMs = Date.now();
            const label = labels[funGameId];
            setActiveRoom((prev) =>
              prev
                ? {
                    ...prev,
                    activeFunGame: funGameId,
                    activeFunGameLabel: label,
                    lastActivityAtMs: nowMs,
                  }
                : null
            );
            setDoc(
              doc(db, 'rooms', activeRoom.id),
              {
                activeFunGame: funGameId,
                activeFunGameLabel: label,
                lastActivityAtMs: nowMs,
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            ).catch(() => {});
            sendRoomMessage(`🎮 Live Fun Game ON: ${label}!`, 'action');
            showToast(`🎮 ${label} is now LIVE in this room!`, 'success');
          }
        }}
        onSelectGame={(gameId) => {
          setArcadeInitialTab(gameId);
          setIsGameHubOpen(false);
          setIsCoinGamesModalOpen(true);
        }}
      />
      </ChatzoModuleGuard>
      )}

      {/* Room Coin Games Arcade Modal */}
      {isCoinGamesModalOpen && (
      <ChatzoModuleGuard
        moduleName="Room Coin Games"
        onClose={() => setIsCoinGamesModalOpen(false)}
      >
        <RoomCoinGamesModal
          isOpen={isCoinGamesModalOpen}
          onClose={() => setIsCoinGamesModalOpen(false)}
          initialGameTab={arcadeInitialTab}
          onOpenRecharge={() => setIsRechargeModalOpen(true)}
        />
      </ChatzoModuleGuard>
      )}

      {/* Lucky 7 In-Room Multiplayer Dice Mini-Game (Firestore-synced) */}
      {isLucky7Open && (
      <ChatzoModuleGuard
        moduleName="Lucky 7 Dice"
        onClose={() => setIsLucky7Open(false)}
      >
        <Lucky7DiceGame
          isOpen={isLucky7Open}
          onClose={() => setIsLucky7Open(false)}
          roomId={activeRoom?.id || ''}
          user={user}
          isHost={isRoomOwner || isRoomAdmin}
          onOpenRecharge={() => setIsRechargeModalOpen(true)}
          showToast={showToast}
        />
      </ChatzoModuleGuard>
      )}

      {/* Real Live Coin Wallet Recharge Modal (Razorpay + Firestore Atomic Increment) */}
      {isRechargeModalOpen && (
      <RechargeModal
        isOpen={isRechargeModalOpen}
        onClose={() => setIsRechargeModalOpen(false)}
      />
      )}

      {/* Seat Gift Flight Layer: Flying Gift Icon from Sender Profile/Seat to Recipient Mic Seat */}
      {secondaryWidgetsReady && !isBubbleShooterOpen && <SeatGiftFlightLayer seatCapacity={dynamicSeatCount} />}

      {/* Room Customization Shop Modal (Dynamic Animated Backgrounds purchasable with Coins) */}
      {isCustomizationShopOpen && (
      <ChatzoModuleGuard
        moduleName="Room Background Shop"
        onClose={() => setIsCustomizationShopOpen(false)}
      >
        <RoomCustomizationShopModal
          isOpen={isCustomizationShopOpen}
          onClose={() => setIsCustomizationShopOpen(false)}
        />
      </ChatzoModuleGuard>
      )}

      {/* VIP Dynamic Glowing Frames Studio Modal */}
      {isVipGlowStudioOpen && (
      <VipGlowStudioModal
        isOpen={isVipGlowStudioOpen}
        onClose={() => setIsVipGlowStudioOpen(false)}
      />
      )}

      {/* Seat Charisma Gifting Contributors Modal (Opens when ANY user taps a seat's bottom Charisma pill) */}
      <AnimatePresence>
        {selectedCharismaSeatIndex !== null && (() => {
          const targetSeat = activeRoom?.seats?.[selectedCharismaSeatIndex];
          const seatedReceiver =
            mySeatIndex === selectedCharismaSeatIndex
              ? user
              : targetSeat?.user || null;
          const totalCharisma = Number(targetSeat?.charisma ?? 0);
          const contributors = Array.isArray(targetSeat?.charismaContributors)
            ? [...targetSeat.charismaContributors].sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0))
            : [];

          return (
            <div
              className="fixed inset-0 z-[160] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/55 select-none animate-in fade-in duration-200"
              onClick={() => setSelectedCharismaSeatIndex(null)}
            >
              <motion.div
                initial={{ opacity: 0, y: 80 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 80 }}
                transition={{ type: 'spring', damping: 26, stiffness: 300 }}
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-md bg-white border-t sm:border border-[#E2E8F0] rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.18)] max-h-[82vh] flex flex-col overflow-hidden"
              >
                {/* Top Header */}
                <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
                  <div className="flex items-center space-x-2.5 min-w-0">
                    {seatedReceiver ? (
                      <div className="relative shrink-0">
                        <img
                          src={seatedReceiver.avatar}
                          alt={seatedReceiver.name}
                          className="w-11 h-11 rounded-full object-cover border-2 border-[#6366F1] shadow-sm"
                          referrerPolicy="no-referrer"
                        />
                        <span className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-[8px] font-black text-white border border-white">
                          No.{selectedCharismaSeatIndex + 1}
                        </span>
                      </div>
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-[#EEF2FF] border border-indigo-200 flex items-center justify-center text-sm font-black text-[#6366F1] shrink-0">
                        #{selectedCharismaSeatIndex + 1}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center space-x-1.5">
                        <h3 className="text-sm font-black text-[#0F172A] truncate">
                          {seatedReceiver ? seatedReceiver.name : `Seat #${selectedCharismaSeatIndex + 1}`}
                        </h3>
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[9px] font-black text-rose-600 shrink-0">
                          Charisma
                        </span>
                      </div>
                      <p className="text-[10.5px] text-[#64748B] truncate">
                        {seatedReceiver?.uniqueId
                          ? `ID: ${seatedReceiver.uniqueId} • Seat Gifting Ranking`
                          : 'Seat Gifting Contributors'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedCharismaSeatIndex(null)}
                    className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Total Seat Charisma Summary Banner */}
                <div className="my-3 p-3 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <div className="w-9 h-9 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-lg shadow-xs">
                      🎁
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
                        Total Seat Gifting (Charisma)
                      </span>
                      <span className="text-base font-black text-[#0F172A] tabular-nums">
                        {totalCharisma.toLocaleString()}{' '}
                        <span className="text-xs font-bold text-cyan-600">Diamonds</span>
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-bold text-[#64748B] block">Supporters</span>
                    <span className="text-sm font-black text-[#6366F1] tabular-nums">
                      {contributors.length} {contributors.length === 1 ? 'User' : 'Users'}
                    </span>
                  </div>
                </div>

                {/* Contributors List */}
                <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 max-h-[44vh] no-scrollbar">
                  {contributors.length === 0 ? (
                    <div className="py-8 px-4 text-center rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                      <div className="w-12 h-12 rounded-full bg-[#EEF2FF] border border-indigo-200 flex items-center justify-center mx-auto text-2xl">
                        💝
                      </div>
                      <p className="text-xs font-bold text-[#0F172A]">
                        No gifting on this seat yet
                      </p>
                      <p className="text-[10.5px] text-[#64748B] max-w-xs mx-auto">
                        Send a gift to {seatedReceiver ? seatedReceiver.name : `Seat #${selectedCharismaSeatIndex + 1}`} to appear #1 on their Charisma Gifting list!
                      </p>
                    </div>
                  ) : (
                    contributors.map((contributor, idx) => {
                      const rank = idx + 1;
                      const rankBadgeStyle =
                        rank === 1
                          ? 'bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 text-amber-950 border-amber-300 shadow-xs'
                          : rank === 2
                          ? 'bg-gradient-to-br from-slate-200 via-gray-300 to-slate-400 text-slate-900 border-slate-300'
                          : rank === 3
                          ? 'bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 text-white border-amber-400'
                          : 'bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]';

                      return (
                        <div
                          key={`${contributor.userId}-${idx}`}
                          className="p-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-between gap-2.5 transition"
                        >
                          <div className="flex items-center space-x-2.5 min-w-0">
                            {/* Rank Badge */}
                            <div
                              className={`w-6 h-6 rounded-full border flex items-center justify-center text-[10px] font-black shrink-0 ${rankBadgeStyle}`}
                            >
                              {rank === 1 ? '👑' : rank}
                            </div>

                            {/* Gifter Avatar */}
                            <img
                              src={contributor.avatar || DEFAULT_AVATAR_DATA_URI}
                              alt={contributor.name}
                              className="w-10 h-10 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                              referrerPolicy="no-referrer"
                            />

                            {/* Gifter Name, ID & Last Gift */}
                            <div className="min-w-0">
                              <div className="flex items-center space-x-1.5">
                                <span className="text-xs font-black text-[#0F172A] truncate">
                                  {contributor.name}
                                </span>
                                {contributor.vipTier && contributor.vipTier !== 'none' && (
                                  <span className="px-1.5 py-0.2 rounded-sm bg-gradient-to-r from-amber-400 to-yellow-300 text-amber-950 text-[8px] font-black shrink-0">
                                    {contributor.vipTier}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center space-x-2 text-[10px] text-[#64748B] mt-0.5">
                                {contributor.uniqueId && (
                                  <span className="font-mono text-[9.5px] text-[#6366F1]">
                                    ID: {contributor.uniqueId}
                                  </span>
                                )}
                                {contributor.lastGiftName && (
                                  <span className="truncate text-rose-600">
                                    {contributor.lastGiftIcon || '🎁'} {contributor.lastGiftName}
                                    {contributor.giftCount && contributor.giftCount > 1
                                      ? ` x${contributor.giftCount}`
                                      : ''}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Amount Gifted */}
                          <div className="text-right shrink-0">
                            <div className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-cyan-50 border border-cyan-200">
                              <span className="text-[10px] leading-none">💎</span>
                              <span className="text-xs font-black text-cyan-700 tabular-nums">
                                {Number(contributor.amount || 0).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Bottom Action Buttons */}
                <div className="mt-3.5 pt-3 border-t border-[#E2E8F0] flex items-center gap-2.5">
                  {canManageSeats && totalCharisma > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        resetRoomCharismaCounter(selectedCharismaSeatIndex);
                      }}
                      className="px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-xs font-black transition active:scale-95 cursor-pointer shrink-0"
                    >
                      Reset Seat
                    </button>
                  )}

                  {seatedReceiver && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        const targetIdx = selectedCharismaSeatIndex;
                        setSelectedCharismaSeatIndex(null);
                        setSelectedSeatUser({
                          user: seatedReceiver,
                          seatIndex: targetIdx,
                        });
                        setIsGiftModalOpen(true);
                      }}
                      className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black shadow-md shadow-indigo-500/20 flex items-center justify-center space-x-1.5 transition active:scale-95 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>Send Gift to {seatedReceiver.name}</span>
                    </button>
                  )}
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Dynamic Event Center Modal triggered from In-Room Floating Event Icon */}
      {Boolean(activeInRoomEventId) && (
      <DynamicEventCenterModal
        isOpen={Boolean(activeInRoomEventId)}
        onClose={() => setActiveInRoomEventId(null)}
        initialEventId={activeInRoomEventId}
      />
      )}
    </motion.div>
  );
};

interface RoomErrorBoundaryState {
  hasError: boolean;
}

class RoomErrorBoundary extends React.Component<
  { children: React.ReactNode; onRecover: () => void },
  RoomErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; onRecover: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): RoomErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.warn('[PartyRoom ErrorBoundary Caught]:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[100dvh] w-full bg-[#F8FAFC] text-[#0F172A] p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#EEF2FF] border border-indigo-200 flex items-center justify-center text-[#6366F1]">
            <RefreshCw className="w-7 h-7" />
          </div>
          <div className="space-y-1 max-w-xs">
            <h3 className="text-base font-black text-[#0F172A]">Reconnecting Chatroom...</h3>
            <p className="text-xs text-[#64748B]">
              Room state refreshed. Tap below to reload the room view immediately.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-xs font-black text-white shadow-md shadow-indigo-500/20 cursor-pointer"
            >
              Reload Room
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onRecover();
              }}
              className="px-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              Back to Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const PartyRoom: React.FC = () => {
  const { setCurrentScreen } = useApp();
  return (
    <RoomErrorBoundary onRecover={() => setCurrentScreen('home')}>
      <PartyRoomInner />
    </RoomErrorBoundary>
  );
};

