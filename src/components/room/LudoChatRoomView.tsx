import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Crown,
  Diamond,
  Play,
  X,
  CheckCircle2,
  Hourglass,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Plus,
  Minus,
  Palette,
  Star,
  ArrowRight,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  HelpCircle,
  Zap,
  Users,
  Trophy,
  Mic,
  MicOff,
  Lock,
} from 'lucide-react';
import { auth, db } from '../../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import {
  claimLudoStakeCharge,
  claimLudoWinPayout,
  commitLudoStatePatch,
  commitLudoTurnTransition,
  createEmptySeat,
  createHumanSeat,
  createBotSeat,
  LudoColor as LiveLudoColor,
  LudoMatchFormat,
  LudoRankingEntry,
  LudoTierOption,
  LudoTokenVariant,
  routeLudoHouseMarginAtomic,
  RoyalLudoLiveSession,
  subscribeRoomLudoSession,
} from '../../services/ludoLiveService';
import { SafeAssetImage } from '../../utils/chatzoStabilityGuard';
import { runExclusiveWalletAction } from '../../utils/chatzoWalletSync';
import { DEFAULT_AVATAR_DATA_URI, PRESET_AVATAR_DATA_URIS } from '../../utils/freshPlaceholders';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import { OfficialUserRole, UserRoleType } from '../../types';
import type { RoomSeat } from './games/BubbleShooterGameModal';

export type LudoColor = LiveLudoColor;
export type LudoModeOption = LudoMatchFormat; // '1v1' | '2v2' | '4p'
export type LudoTokenMode = LudoTokenVariant; // 'classic' (4 tokens) | 'quick' (2 tokens)
export type LudoTierId = LudoTierOption; // 'free' | 'elementary' | 'intermediate' | 'advanced'
export type LudoScreenPhase = 'mode' | 'lobby' | 'playing' | 'finished';
export type LudoSkinId = 'royal-lavender' | 'emerald-club' | 'midnight-gold';

export interface LudoParticipant {
  uid: string;
  uniqueId?: string;
  name: string;
  avatar?: string;
  isBot?: boolean;
}

export interface LudoSlotState {
  color: LudoColor;
  team: 'A' | 'B';
  player: LudoParticipant | null;
  ready: boolean;
  stakeLocked: boolean;
}

export interface LudoTokenState {
  id: string;
  color: LudoColor;
  index: number;
  progress: number; // -1 = in yard, 0..50 = outer track, 51..55 = home stretch, 56 = finished
}

export interface LudoTierConfig {
  id: LudoTierId;
  label: string;
  minEntry: number;
  maxWin4p: number;
  maxWin2p: number;
  accentClass: string;
  badgeText: string;
}

export interface LudoChatRoomViewProps {
  roomId?: string;
  roomTitle?: string;
  diamondBalance: number;
  currentUser: LudoParticipant;
  isRoomHost?: boolean;
  isRoomAdmin?: boolean;
  voiceSeats?: RoomSeat[];
  myVoiceSeatIndex?: number | null;
  isVoiceMicOn?: boolean;
  onJoinVoiceSeat?: (seatNumber: number) => void;
  onLeaveVoiceSeat?: () => void;
  onToggleVoiceMic?: () => void;
  onNotifyRoom?: (text: string) => void;
  onSpendDiamonds?: (amount: number, reason: string) => Promise<boolean> | boolean;
  onRewardDiamonds?: (amount: number, reason: string) => Promise<void> | void;
  onClose?: () => void;
  onCloseForAll?: () => void;
  onSwitchGame?: () => void;
}

const MASTER_ADMIN_ID = '78350001';

const LUDO_TIERS: Record<LudoTierId, LudoTierConfig> = {
  free: {
    id: 'free',
    label: 'FREE MODE',
    minEntry: 0,
    maxWin4p: 0,
    maxWin2p: 0,
    accentClass: 'from-cyan-500/25 to-slate-800/45 border-cyan-300/60',
    badgeText: '0 Entry',
  },
  elementary: {
    id: 'elementary',
    label: 'ELEMENTARY',
    minEntry: 100,
    maxWin4p: 360,
    maxWin2p: 180,
    accentClass: 'from-sky-500/30 to-indigo-700/40 border-sky-300/60',
    badgeText: '100 Diamonds',
  },
  intermediate: {
    id: 'intermediate',
    label: 'INTERMEDIATE',
    minEntry: 10000,
    maxWin4p: 36000,
    maxWin2p: 18000,
    accentClass: 'from-emerald-500/30 to-teal-800/40 border-emerald-300/60',
    badgeText: '10K Diamonds',
  },
  advanced: {
    id: 'advanced',
    label: 'ADVANCED',
    minEntry: 100000,
    maxWin4p: 360000,
    maxWin2p: 180000,
    accentClass: 'from-fuchsia-500/30 to-purple-900/45 border-amber-300/65',
    badgeText: '100K Diamonds',
  },
};

const ARENA_SKINS: Record<
  LudoSkinId,
  {
    name: string;
    swatch: string;
    arenaBg: string;
    circleBg: string;
    boardFrame: string;
    boardInnerCell: string;
    cellBorder: string;
  }
> = {
  'royal-lavender': {
    name: 'Royal Lavender',
    swatch: 'from-[#422b8e] to-[#6746ba]',
    arenaBg: 'bg-gradient-to-b from-[#3d2587] via-[#593da8] to-[#472c8f]',
    circleBg: 'bg-white/[0.045]',
    boardFrame: 'bg-[#e6dcc4] border-[#cbbba0]',
    boardInnerCell: 'bg-[#f6eedb]',
    cellBorder: 'border-[#cbbca2]',
  },
  'emerald-club': {
    name: 'Emerald Club',
    swatch: 'from-[#0f5b4d] to-[#1d856f]',
    arenaBg: 'bg-gradient-to-b from-[#0d4d41] via-[#17725e] to-[#0c453a]',
    circleBg: 'bg-emerald-100/[0.05]',
    boardFrame: 'bg-[#e8dfc9] border-[#c2b494]',
    boardInnerCell: 'bg-[#f7f0df]',
    cellBorder: 'border-[#c8b99c]',
  },
  'midnight-gold': {
    name: 'Midnight Gold',
    swatch: 'from-[#1a183b] to-[#3a2a6b]',
    arenaBg: 'bg-gradient-to-b from-[#171633] via-[#2b2257] to-[#161230]',
    circleBg: 'bg-amber-200/[0.045]',
    boardFrame: 'bg-[#e8dcc2] border-[#d2b578]',
    boardInnerCell: 'bg-[#f8f0dc]',
    cellBorder: 'border-[#cab894]',
  },
};

// Matches corner layout:
// Top-Left = RED (Team A), Top-Right = GREEN (Team B), Bottom-Left = BLUE (Team B), Bottom-Right = YELLOW (Team A)
const SLOT_ORDER: Array<{ color: LudoColor; team: 'A' | 'B'; label: string }> = [
  { color: 'red', team: 'A', label: 'Top-Left' },
  { color: 'green', team: 'B', label: 'Top-Right' },
  { color: 'blue', team: 'B', label: 'Bottom-Left' },
  { color: 'yellow', team: 'A', label: 'Bottom-Right' },
];

// Clockwise turn cycle: Red (TL) -> Green (TR) -> Yellow (BR) -> Blue (BL)
const CLOCKWISE_TURN_ORDER: LudoColor[] = ['red', 'green', 'yellow', 'blue'];

// Exact 52-cell outer loop clockwise starting from RED start [6, 1] = index 0
const OUTER_TRACK_COORDS: Array<[number, number]> = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0],
  [6, 0],
];

const START_OFFSET_BY_COLOR: Record<LudoColor, number> = {
  red: 0,     // [6, 1] Top-Left arm start
  green: 13,  // [1, 8] Top-Right arm start
  yellow: 26, // [8, 13] Bottom-Right arm start
  blue: 39,   // [13, 6] Bottom-Left arm start
};

// Safe cells: 4 colored starts (0, 13, 26, 39) + 4 star tiles (8 squares past each Start: 8, 21, 34, 47)
const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const STAR_ONLY_INDICES = new Set([8, 21, 34, 47]);

function getOppositeCornerTeam(color: LudoColor): 'A' | 'B' {
  return color === 'red' || color === 'yellow' ? 'A' : 'B';
}

function getColorsForFormat(mode: LudoModeOption): LudoColor[] {
  return mode === '1v1' ? ['red', 'yellow'] : ['red', 'green', 'yellow', 'blue'];
}

function getHomeStretchCoord(color: LudoColor, step: number): [number, number] {
  const idx = Math.max(0, Math.min(4, step - 51));
  if (color === 'red') return [7, idx + 1];
  if (color === 'green') return [idx + 1, 7];
  if (color === 'yellow') return [7, 13 - idx];
  return [13 - idx, 7]; // blue
}

function getFinishedTriangleCoord(color: LudoColor): [number, number] {
  if (color === 'red') return [7, 6.2];
  if (color === 'green') return [6.2, 7];
  if (color === 'yellow') return [7, 7.8];
  return [7.8, 7]; // blue
}

function getTokenGridCoord(token: LudoTokenState): [number, number] {
  if (token.progress < 0) {
    return [0, 0];
  }
  if (token.progress >= 56) {
    return getFinishedTriangleCoord(token.color);
  }
  if (token.progress > 50) {
    return getHomeStretchCoord(token.color, token.progress);
  }
  const trackIdx = (START_OFFSET_BY_COLOR[token.color] + token.progress) % OUTER_TRACK_COORDS.length;
  return OUTER_TRACK_COORDS[trackIdx];
}

function createInitialTokens(mode: LudoModeOption = '1v1', tokenMode: LudoTokenMode = 'classic'): LudoTokenState[] {
  const colors = getColorsForFormat(mode);
  const perColorCount = tokenMode === 'quick' ? 2 : 4;
  const tokens: LudoTokenState[] = [];
  for (const color of colors) {
    for (let i = 0; i < perColorCount; i += 1) {
      tokens.push({
        id: `${color}-${i}`,
        color,
        index: i,
        progress: -1,
      });
    }
  }
  return tokens;
}

function computeRankings(
  mode: LudoModeOption,
  tokenMode: LudoTokenMode,
  boardTokens: LudoTokenState[],
  currentSlots: LudoSlotState[],
  winColor: LudoColor
): LudoRankingEntry[] {
  const activeColors = getColorsForFormat(mode);
  const winTeam = getOppositeCornerTeam(winColor);

  const entries = activeColors.map((color) => {
    const slot = currentSlots.find((s) => s.color === color);
    const cTokens = boardTokens.filter((t) => t.color === color);
    const finishedCount = cTokens.filter((t) => t.progress >= 56).length;
    const stepsTraveled = cTokens.reduce((sum, t) => sum + (t.progress >= 0 ? t.progress : 0), 0);
    return {
      color,
      name: slot?.player?.name || COLOR_STYLES[color].badgeLabel,
      avatar: slot?.player?.avatar || DEFAULT_AVATAR_DATA_URI,
      finishedCount,
      stepsTraveled,
      isBot: Boolean(slot?.player?.isBot),
      team: getOppositeCornerTeam(color),
      isWinner:
        mode === '2v2' ? getOppositeCornerTeam(color) === winTeam : color === winColor,
      isDirectFinisher: color === winColor,
    };
  });

  entries.sort((a, b) => {
    if (a.isDirectFinisher !== b.isDirectFinisher) return a.isDirectFinisher ? -1 : 1;
    if (a.isWinner !== b.isWinner) return a.isWinner ? -1 : 1;
    if (b.finishedCount !== a.finishedCount) return b.finishedCount - a.finishedCount;
    if (b.stepsTraveled !== a.stepsTraveled) return b.stepsTraveled - a.stepsTraveled;
    return CLOCKWISE_TURN_ORDER.indexOf(a.color) - CLOCKWISE_TURN_ORDER.indexOf(b.color);
  });

  const requiredCount = tokenMode === 'quick' ? 2 : 4;
  return entries.map((e, idx) => ({
    color: e.color,
    name: e.name,
    avatar: e.avatar,
    rank: idx + 1,
    finishedCount: Math.min(requiredCount, e.finishedCount),
    stepsTraveled: e.stepsTraveled,
    isBot: e.isBot,
    team: e.team,
  }));
}

const COLOR_STYLES: Record<
  LudoColor,
  {
    hex: string;
    softYardHex: string;
    pitHex: string;
    ribbonBg: string;
    ribbonBorder: string;
    trackBg: string;
    tokenGradient: string;
    ringColor: string;
    badgeLabel: string;
  }
> = {
  red: {
    hex: '#df2f35',
    softYardHex: '#ffffff',
    pitHex: '#e8e8e8',
    ribbonBg: 'from-[#dc2d34] via-[#ee4448] to-[#b51d23]',
    ribbonBorder: 'border-[#ff9da0]/70',
    trackBg: 'bg-[#df2f35] text-white',
    tokenGradient: 'from-rose-400 to-rose-700',
    ringColor: 'ring-rose-300',
    badgeLabel: 'RED',
  },
  green: {
    hex: '#3ea942',
    softYardHex: '#ffffff',
    pitHex: '#e8e8e8',
    ribbonBg: 'from-[#39a63d] via-[#4cc251] to-[#277b2b]',
    ribbonBorder: 'border-[#a7f3aa]/70',
    trackBg: 'bg-[#3ea942] text-white',
    tokenGradient: 'from-emerald-400 to-emerald-700',
    ringColor: 'ring-emerald-300',
    badgeLabel: 'GREEN',
  },
  blue: {
    hex: '#2b7cd3',
    softYardHex: '#ffffff',
    pitHex: '#e8e8e8',
    ribbonBg: 'from-[#2878ce] via-[#3f91ea] to-[#1a569a]',
    ribbonBorder: 'border-[#9ad0ff]/70',
    trackBg: 'bg-[#2b7cd3] text-white',
    tokenGradient: 'from-sky-400 to-sky-700',
    ringColor: 'ring-sky-300',
    badgeLabel: 'BLUE',
  },
  yellow: {
    hex: '#f1b11d',
    softYardHex: '#ffffff',
    pitHex: '#e8e8e8',
    ribbonBg: 'from-[#f4b61d] via-[#ffd043] to-[#cc8a0c]',
    ribbonBorder: 'border-[#fff0a8]/80',
    trackBg: 'bg-[#f1b11d] text-slate-950',
    tokenGradient: 'from-amber-300 to-amber-600',
    ringColor: 'ring-amber-200',
    badgeLabel: 'YELLOW',
  },
};

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const FACE_TRANSFORMS: Record<number, string> = {
  1: 'rotateX(0deg) rotateY(0deg)',
  2: 'rotateX(0deg) rotateY(-90deg)',
  3: 'rotateX(0deg) rotateY(-180deg)',
  4: 'rotateX(0deg) rotateY(90deg)',
  5: 'rotateX(-90deg) rotateY(0deg)',
  6: 'rotateX(90deg) rotateY(0deg)',
};

const Ludo3DPipDice: React.FC<{
  value: number;
  rolling: boolean;
  landedPulse?: boolean;
  sizeClass?: string;
}> = ({ value, rolling, landedPulse = false, sizeClass = 'w-9 h-9' }) => {
  const safeVal = Math.max(1, Math.min(6, Math.round(value) || 1));
  const finalTransform = FACE_TRANSFORMS[safeVal] || FACE_TRANSFORMS[1];

  return (
    <div
      className={`relative ${sizeClass} [perspective:420px] select-none flex items-center justify-center ${
        landedPulse ? 'animate-[ludoDiceLandPop_0.38s_cubic-bezier(0.22,1,0.36,1)]' : ''
      }`}
    >
      <div
        style={{
          transformStyle: 'preserve-3d',
          transform: rolling ? undefined : finalTransform,
        }}
        className={`w-full h-full relative transition-transform duration-700 ease-out ${
          rolling ? 'animate-[ludoCubeSpinTumble_1s_cubic-bezier(0.22,1,0.36,1)_infinite]' : ''
        }`}
      >
        {[
          { faceNum: 1, trans: 'rotateY(0deg) translateZ(16px)' },
          { faceNum: 2, trans: 'rotateY(90deg) translateZ(16px)' },
          { faceNum: 3, trans: 'rotateY(180deg) translateZ(16px)' },
          { faceNum: 4, trans: 'rotateY(-90deg) translateZ(16px)' },
          { faceNum: 5, trans: 'rotateX(90deg) translateZ(16px)' },
          { faceNum: 6, trans: 'rotateX(-90deg) translateZ(16px)' },
        ].map(({ faceNum, trans }) => {
          const pips = PIP_LAYOUTS[faceNum] || PIP_LAYOUTS[1];
          return (
            <div
              key={faceNum}
              style={{ transform: trans, backfaceVisibility: 'hidden' }}
              className="absolute inset-0 rounded-[8px] bg-gradient-to-br from-white via-[#f8f4ea] to-[#e8dcb8] border border-[#bfae8d] shadow-[0_4px_10px_rgba(0,0,0,0.4),inset_0_1px_2px_rgba(255,255,255,0.95)] grid grid-cols-3 grid-rows-3 place-items-center p-1"
            >
              {Array.from({ length: 9 }).map((_, idx) => {
                const hasPip = pips.includes(idx);
                const isCenterOne = faceNum === 1 && idx === 4;
                return (
                  <span
                    key={idx}
                    className={`rounded-full ${
                      hasPip
                        ? isCenterOne
                          ? 'w-2.5 h-2.5 bg-rose-600 shadow-sm'
                          : 'w-[4px] h-[4px] bg-slate-900 shadow-sm'
                        : 'opacity-0 w-1 h-1'
                    }`}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const PawnCrownFallback: React.FC<{ color: LudoColor }> = ({ color }) => {
  const fill = COLOR_STYLES[color].hex;
  return (
    <svg viewBox="0 0 36 44" className="w-full h-full drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)]">
      <ellipse cx="18" cy="39" rx="11" ry="3.5" fill="rgba(0,0,0,0.28)" />
      <path
        d="M11 36 C11 29, 14 23, 18 20 C22 23, 25 29, 25 36 Z"
        fill={fill}
        stroke="#ffffff"
        strokeWidth="2"
      />
      <circle cx="18" cy="14" r="6.5" fill={fill} stroke="#ffffff" strokeWidth="2" />
      <path d="M13 8 L15.5 3 L18 6.5 L20.5 3 L23 8 Z" fill="#fde047" stroke="#92400e" strokeWidth="0.9" />
    </svg>
  );
};

const DEFAULT_ROLLS_WITHOUT_SIX: Record<LudoColor, number> = {
  red: 0,
  green: 0,
  yellow: 0,
  blue: 0,
};

export const LudoChatRoomView: React.FC<LudoChatRoomViewProps> = ({
  roomId = 'room-default',
  roomTitle = 'Ludo Royale Arena',
  diamondBalance,
  currentUser,
  isRoomHost = false,
  isRoomAdmin = false,
  voiceSeats = [],
  myVoiceSeatIndex = null,
  isVoiceMicOn = false,
  onJoinVoiceSeat,
  onLeaveVoiceSeat,
  onToggleVoiceMic,
  onNotifyRoom,
  onSpendDiamonds,
  onRewardDiamonds,
  onClose,
  onCloseForAll,
  onSwitchGame,
}) => {
  const isPrivilegedController = Boolean(
    isRoomHost || isRoomAdmin || currentUser?.uniqueId === MASTER_ADMIN_ID || currentUser?.uid === MASTER_ADMIN_ID
  );

  const normalizedUser: LudoParticipant = useMemo(
    () => ({
      ...currentUser,
      name: currentUser?.name?.trim() || 'Player',
      avatar: currentUser?.avatar?.trim() || DEFAULT_AVATAR_DATA_URI,
    }),
    [currentUser]
  );

  const [liveSession, setLiveSession] = useState<RoyalLudoLiveSession | null>(null);
  const [screenPhase, setScreenPhase] = useState<LudoScreenPhase>('lobby');
  const [selectedMode, setSelectedMode] = useState<LudoModeOption>('1v1');
  const [selectedTokenMode, setSelectedTokenMode] = useState<LudoTokenMode>('classic');
  const [selectedTier, setSelectedTier] = useState<LudoTierId>('elementary');
  const [selectedSkin, setSelectedSkin] = useState<LudoSkinId>('royal-lavender');
  const [autoMoveEnabled, setAutoMoveEnabled] = useState<boolean>(true);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState<boolean>(false);

  // Seat user in Bottom-Right (yellow, index 3) by default in offline/initial state
  const [slots, setSlots] = useState<LudoSlotState[]>(() =>
    SLOT_ORDER.map((item, idx) => ({
      color: item.color,
      team: item.team,
      player: idx === 3 ? normalizedUser : null,
      ready: idx === 3,
      stakeLocked: false,
    }))
  );

  const [tokens, setTokens] = useState<LudoTokenState[]>(() => createInitialTokens('1v1', 'classic'));
  const [activeTurnColor, setActiveTurnColor] = useState<LudoColor>('yellow');
  const [diceValue, setDiceValue] = useState<number>(6);
  const [rollingDisplayFace, setRollingDisplayFace] = useState<number>(6);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [diceLandedPulse, setDiceLandedPulse] = useState<boolean>(false);
  const [hasRolledThisTurn, setHasRolledThisTurn] = useState<boolean>(false);
  const [consecutiveSixes, setConsecutiveSixes] = useState<number>(0);
  const [rollsWithoutSixByColor, setRollsWithoutSixByColor] = useState<Record<LudoColor, number>>(
    DEFAULT_ROLLS_WITHOUT_SIX
  );
  const [movableTokenIds, setMovableTokenIds] = useState<string[]>([]);
  const [hoppingTokenId, setHoppingTokenId] = useState<string | null>(null);
  const [giftModeBanner, setGiftModeBanner] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'skins' | 'task'>('none');
  const [statusNote, setStatusNote] = useState<string>('Tap + to sit or press Ready');
  const [winnerColor, setWinnerColor] = useState<LudoColor | null>(null);
  const [rankings, setRankings] = useState<LudoRankingEntry[]>([]);
  const [walletBusy, setWalletBusy] = useState<boolean>(false);
  const [stats, setStats] = useState<{ gamesPlayed: number; sixesRolled: number; captures: number }>({
    gamesPlayed: 0,
    sixesRolled: 0,
    captures: 0,
  });

  const botTimerRef = useRef<number | null>(null);
  const autoMoveTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const rollIntervalRef = useRef<number | null>(null);
  const remoteRollIntervalRef = useRef<number | null>(null);
  const rollTimeoutRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const isAnimatingMoveRef = useRef<boolean>(false);
  const isLocalRollingRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);
  const tokensRef = useRef<LudoTokenState[]>(tokens);
  tokensRef.current = tokens;
  const lastAppliedMoveIdRef = useRef<string | null>(null);
  const lastAppliedDiceEventIdRef = useRef<string | null>(null);
  const chargedMatchIdRef = useRef<string | null>(null);
  const settledMatchIdRef = useRef<string | null>(null);
  const sessionRef = useRef<RoyalLudoLiveSession | null>(null);
  sessionRef.current = liveSession;
  const pendingSyncRef = useRef<Promise<unknown> | null>(null);
  const optimisticTurnSeqRef = useRef<number>(0);

  const isRemoteLive = Boolean(roomId && auth.currentUser && liveSession?.isActive);
  const tierConfig = LUDO_TIERS[selectedTier];
  const skinTheme = ARENA_SKINS[selectedSkin];
  const requiredFinishCount = selectedTokenMode === 'quick' ? 2 : 4;
  const activeMaxWin = selectedMode === '1v1' ? tierConfig.maxWin2p : tierConfig.maxWin4p;

  const activeTurnSlot = useMemo(
    () => slots.find((s) => s.color === activeTurnColor) || null,
    [slots, activeTurnColor]
  );

  const mySeatSlot = useMemo(
    () => slots.find((s) => s.player?.uid === normalizedUser.uid) || null,
    [slots, normalizedUser.uid]
  );

  const openFormatColors = useMemo(
    () => getColorsForFormat(selectedMode),
    [selectedMode]
  );

  const firstOpenColor = useMemo(
    () =>
      openFormatColors.find((c) => {
        const slot = slots.find((s) => s.color === c);
        return !slot?.player;
      }) || null,
    [openFormatColors, slots]
  );

  const normalizedVoiceSeats = useMemo(() => {
    if (!Array.isArray(voiceSeats) || voiceSeats.length === 0) return [];
    return Array.from({ length: 8 }).map((_, idx) => {
      const found = voiceSeats.find((s) => s.seatNumber === idx + 1) || voiceSeats[idx];
      return found || { seatNumber: idx + 1, isHost: false, isLocked: false, isCurrentUser: false };
    });
  }, [voiceSeats]);

  const effectiveVoiceSeatIdx = useMemo(() => {
    if (myVoiceSeatIndex !== null && myVoiceSeatIndex !== undefined && myVoiceSeatIndex >= 0) {
      return myVoiceSeatIndex;
    }
    const found = normalizedVoiceSeats.findIndex((s) => s.isCurrentUser || (s.uid && s.uid === normalizedUser.uid));
    return found >= 0 ? found : null;
  }, [myVoiceSeatIndex, normalizedVoiceSeats, normalizedUser.uid]);

  const occupiedVoiceCount = useMemo(
    () => normalizedVoiceSeats.filter((s) => Boolean(s.uid || s.uniqueId || s.name)).length,
    [normalizedVoiceSeats]
  );

  const isSpectator = Boolean(
    (screenPhase === 'playing' || screenPhase === 'lobby') && !mySeatSlot
  );

  const isMyTurn = Boolean(
    screenPhase === 'playing' &&
      activeTurnSlot?.player?.uid &&
      activeTurnSlot.player.uid === normalizedUser.uid
  );

  // Designated single client responsible for bot rolls/moves in a synced room
  const isBotCoordinator = useMemo(() => {
    const firstHuman = CLOCKWISE_TURN_ORDER.map((c) => slots.find((s) => s.color === c)).find(
      (s) => s?.player && !s.player.isBot
    );
    if (firstHuman?.player?.uid) {
      return firstHuman.player.uid === normalizedUser.uid;
    }
    if (liveSession?.hostUid) {
      return liveSession.hostUid === normalizedUser.uid;
    }
    return isPrivilegedController;
  }, [slots, normalizedUser.uid, liveSession?.hostUid, isPrivilegedController]);

  const activeSlotName = activeTurnSlot?.player?.name || COLOR_STYLES[activeTurnColor].badgeLabel;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
      if (autoMoveTimerRef.current) window.clearTimeout(autoMoveTimerRef.current);
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
      if (rollIntervalRef.current) window.clearInterval(rollIntervalRef.current);
      if (remoteRollIntervalRef.current) window.clearInterval(remoteRollIntervalRef.current);
      if (rollTimeoutRef.current) window.clearTimeout(rollTimeoutRef.current);
    };
  }, []);

  const canTokenMove = useCallback((token: LudoTokenState, rolled: number): boolean => {
    if (token.progress >= 56) return false;
    if (token.progress < 0) return rolled === 6;
    return token.progress + rolled <= 56;
  }, []);

  const computeMovableIds = useCallback(
    (color: LudoColor, rolled: number, boardTokens: LudoTokenState[]): string[] => {
      return boardTokens
        .filter((t) => t.color === color && canTokenMove(t, rolled))
        .map((t) => t.id);
    },
    [canTokenMove]
  );

  const getNextColor = useCallback(
    (
      current: LudoColor,
      modeOverride?: LudoModeOption,
      tokensOverride?: LudoTokenState[],
      tokenModeOverride?: LudoTokenMode
    ): LudoColor => {
      const mode = modeOverride ?? selectedMode;
      const tMode = tokenModeOverride ?? selectedTokenMode;
      const bTokens = tokensOverride ?? tokensRef.current;
      const reqCount = tMode === 'quick' ? 2 : 4;

      if (mode === '1v1') {
        return current === 'red' ? 'yellow' : 'red';
      }
      const idx = CLOCKWISE_TURN_ORDER.indexOf(current);
      for (let step = 1; step <= CLOCKWISE_TURN_ORDER.length; step += 1) {
        const candidate = CLOCKWISE_TURN_ORDER[(idx + step) % CLOCKWISE_TURN_ORDER.length];
        const doneCount = bTokens.filter((t) => t.color === candidate && t.progress >= 56).length;
        if (doneCount < reqCount) {
          return candidate;
        }
      }
      return CLOCKWISE_TURN_ORDER[(idx + 1) % CLOCKWISE_TURN_ORDER.length];
    },
    [selectedMode, selectedTokenMode]
  );

  const playTone = useCallback(
    (freq: number, durationMs: number, type: OscillatorType = 'triangle', gainPeak = 0.08) => {
      if (!soundEnabled || typeof window === 'undefined') return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + durationMs / 1000);
      } catch {
        // Audio optional
      }
    },
    [soundEnabled]
  );

  // Subscribe to real-time room Ludo state so all seated players and spectators stay synchronized
  useEffect(() => {
    if (!roomId) return;
    const unsub = subscribeRoomLudoSession(roomId, (sess) => {
      if (!mountedRef.current) return;
      setLiveSession(sess);
      if (!sess || !sess.isActive) return;
      optimisticTurnSeqRef.current = Math.max(optimisticTurnSeqRef.current, sess.turnSeq || 0);

      const nextFormat: LudoModeOption = sess.matchFormat || '1v1';
      const nextTokenMode: LudoTokenMode = sess.tokenVariant === 'quick' ? 'quick' : 'classic';
      const nextTierId: LudoTierId =
        sess.tierId && LUDO_TIERS[sess.tierId]
          ? sess.tierId
          : sess.gameMode === 'free'
          ? 'free'
          : sess.stake >= 100000
          ? 'advanced'
          : sess.stake >= 10000
          ? 'intermediate'
          : 'elementary';

      setSelectedMode(nextFormat);
      setSelectedTokenMode(nextTokenMode);
      setSelectedTier(nextTierId);

      // Map Firestore seats into local 4-corner LudoSlotState array
      const nextSlots: LudoSlotState[] = SLOT_ORDER.map((item) => {
        const remote = sess.seats?.[item.color];
        if (!remote || remote.occupantType === 'empty') {
          return {
            color: item.color,
            team: item.team,
            player: null,
            ready: false,
            stakeLocked: false,
          };
        }
        return {
          color: item.color,
          team: item.team,
          player: {
            uid: remote.userId,
            uniqueId: remote.uniqueId,
            name: remote.name,
            avatar: remote.avatar || DEFAULT_AVATAR_DATA_URI,
            isBot: remote.occupantType === 'bot',
          },
          ready: true,
          stakeLocked: Boolean(sess.stakeChargedUids?.includes(remote.userId)),
        };
      });
      setSlots(nextSlots);

      const incomingTokens =
        Array.isArray(sess.boardTokens) && sess.boardTokens.length > 0
          ? (sess.boardTokens as LudoTokenState[])
          : createInitialTokens(nextFormat, nextTokenMode);

      if (sess.status === 'lobby') {
        isAnimatingMoveRef.current = false;
        isLocalRollingRef.current = false;
        if (remoteRollIntervalRef.current) {
          window.clearInterval(remoteRollIntervalRef.current);
          remoteRollIntervalRef.current = null;
        }
        setIsRolling(false);
        setScreenPhase((prev) => (prev === 'mode' ? 'mode' : 'lobby'));
        setTokens(incomingTokens);
        tokensRef.current = incomingTokens;
        setWinnerColor(null);
        setRankings([]);
        setHasRolledThisTurn(false);
        setMovableTokenIds([]);
        setConsecutiveSixes(0);
        setRollsWithoutSixByColor(sess.rollsWithoutSixByColor || DEFAULT_ROLLS_WITHOUT_SIX);
        if (sess.statusNote) setStatusNote(sess.statusNote);
        return;
      }

      if (sess.status === 'playing') {
        setScreenPhase('playing');
        setWinnerColor(null);
        const remoteTurnColor = getColorsForFormat(nextFormat).includes(sess.activeTurn)
          ? sess.activeTurn
          : getColorsForFormat(nextFormat)[0];
        setActiveTurnColor(remoteTurnColor);
        setDiceValue(sess.diceValue || 6);
        setConsecutiveSixes(sess.consecutiveSixes || 0);
        setRollsWithoutSixByColor(sess.rollsWithoutSixByColor || DEFAULT_ROLLS_WITHOUT_SIX);

        const isRemoteRollingActive = Boolean(
          sess.isRolling &&
            sess.updatedBy !== normalizedUser.uid &&
            (!sess.rollingStartedAtMs || Date.now() - sess.rollingStartedAtMs < 3000)
        );

        if (isRemoteRollingActive) {
          setIsRolling(true);
          setDiceLandedPulse(false);
          if (!remoteRollIntervalRef.current) {
            remoteRollIntervalRef.current = window.setInterval(() => {
              setRollingDisplayFace((prev) => (prev % 6) + 1);
            }, 110);
          }
        } else if (!isLocalRollingRef.current) {
          if (remoteRollIntervalRef.current) {
            window.clearInterval(remoteRollIntervalRef.current);
            remoteRollIntervalRef.current = null;
          }
          setIsRolling(false);
          setRollingDisplayFace(sess.diceValue || 6);
        }

        const rolledNow = Boolean(sess.hasRolled);
        setHasRolledThisTurn(rolledNow);

        // Animate dice roll notice for spectators / opponents
        if (
          sess.lastDiceEvent?.eventId &&
          sess.lastDiceEvent.eventId !== lastAppliedDiceEventIdRef.current
        ) {
          lastAppliedDiceEventIdRef.current = sess.lastDiceEvent.eventId;
          if (sess.lastDiceEvent.actorUid !== normalizedUser.uid) {
            setDiceLandedPulse(true);
            playTone(sess.lastDiceEvent.rollVal === 6 ? 780 : 540, 110, 'sine', 0.07);
            window.setTimeout(() => {
              if (mountedRef.current) setDiceLandedPulse(false);
            }, 380);
          }
        }

        // Apply board tokens if not mid-hop animation locally
        if (!isAnimatingMoveRef.current) {
          setTokens(incomingTokens);
          tokensRef.current = incomingTokens;
          if (rolledNow) {
            const movable = incomingTokens
              .filter(
                (t) =>
                  t.color === remoteTurnColor &&
                  (t.progress < 0 ? sess.diceValue === 6 : t.progress + sess.diceValue <= 56) &&
                  t.progress < 56
              )
              .map((t) => t.id);
            setMovableTokenIds(movable);
          } else {
            setMovableTokenIds([]);
          }
        }

        if (sess.lastMove?.moveId && sess.lastMove.moveId !== lastAppliedMoveIdRef.current) {
          lastAppliedMoveIdRef.current = sess.lastMove.moveId;
          if (sess.lastMove.actorUid !== normalizedUser.uid) {
            const movedTokId = `${sess.lastMove.color}-${sess.lastMove.pawnIdx}`;
            setHoppingTokenId(movedTokId);
            playTone(sess.lastMove.capturedName ? 260 : 560, 100, 'triangle', 0.07);
            window.setTimeout(() => {
              if (mountedRef.current) setHoppingTokenId(null);
            }, 320);
          }
        }

        if (sess.statusNote) {
          setStatusNote(sess.statusNote);
        }
        return;
      }

      if (sess.status === 'finished') {
        isAnimatingMoveRef.current = false;
        setTokens(incomingTokens);
        tokensRef.current = incomingTokens;
        setHasRolledThisTurn(false);
        setMovableTokenIds([]);
        setWinnerColor(sess.winnerColor || null);
        setRankings(
          Array.isArray(sess.rankings) && sess.rankings.length > 0
            ? sess.rankings
            : sess.winnerColor
            ? computeRankings(nextFormat, nextTokenMode, incomingTokens, nextSlots, sess.winnerColor)
            : []
        );
        setScreenPhase('finished');
        if (sess.statusNote) setStatusNote(sess.statusNote);
      }
    });

    return () => unsub();
  }, [roomId, normalizedUser.uid, playTone]);

  // Atomic Diamond Mode entry stake deduction per matchId (0 in Free Mode)
  useEffect(() => {
    if (
      !isRemoteLive ||
      !liveSession ||
      liveSession.status !== 'playing' ||
      liveSession.gameMode !== 'diamond' ||
      liveSession.stake <= 0 ||
      !mySeatSlot
    ) {
      return;
    }
    if (chargedMatchIdRef.current === liveSession.matchId) return;
    if (liveSession.stakeChargedUids?.includes(normalizedUser.uid)) {
      chargedMatchIdRef.current = liveSession.matchId;
      return;
    }
    chargedMatchIdRef.current = liveSession.matchId;

    void (async () => {
      const claim = await claimLudoStakeCharge(roomId, liveSession.matchId, normalizedUser.uid);
      if (claim.shouldDeduct && claim.amount > 0 && onSpendDiamonds) {
        await onSpendDiamonds(claim.amount, `Ludo ${selectedTier.toUpperCase()} Entry`);
      }
    })();
  }, [
    isRemoteLive,
    liveSession,
    mySeatSlot,
    normalizedUser.uid,
    onSpendDiamonds,
    roomId,
    selectedTier,
  ]);

  // Atomic Diamond Mode winner reward + 10% Master Admin 78350001 house-margin settlement on finish
  useEffect(() => {
    if (
      !isRemoteLive ||
      !liveSession ||
      liveSession.status !== 'finished' ||
      liveSession.gameMode !== 'diamond' ||
      liveSession.prizePot <= 0
    ) {
      return;
    }
    if (settledMatchIdRef.current === liveSession.matchId) return;
    settledMatchIdRef.current = liveSession.matchId;

    void (async () => {
      const payout = await claimLudoWinPayout(roomId, liveSession.matchId, normalizedUser.uid);
      if (payout.shouldCredit && payout.amount > 0 && onRewardDiamonds) {
        await onRewardDiamonds(payout.amount, `Ludo ${selectedTier.toUpperCase()} Win`);
      }
      if (!liveSession.houseMarginCredited) {
        await routeLudoHouseMarginAtomic(roomId, liveSession.matchId);
      }
    })();
  }, [isRemoteLive, liveSession, normalizedUser.uid, onRewardDiamonds, roomId, selectedTier]);

  const handleConfirmMode = async () => {
    const freshTokens = createInitialTokens(selectedMode, selectedTokenMode);
    const tierCfg = LUDO_TIERS[selectedTier];
    const nextGameMode = selectedTier === 'free' ? 'free' : 'diamond';
    const nextStake = tierCfg.minEntry;
    const nextPot = nextGameMode === 'free' ? 0 : nextStake * (selectedMode === '1v1' ? 2 : 4);

    // Ensure current user sits on a valid seat for the chosen format
    const allowedColors = getColorsForFormat(selectedMode);
    let updatedSlots = slots.map((s) => {
      if (!allowedColors.includes(s.color)) {
        return { ...s, player: null, ready: false };
      }
      return s;
    });
    const hasMySeat = updatedSlots.some((s) => s.player?.uid === normalizedUser.uid);
    if (!hasMySeat) {
      const preferred = allowedColors.includes('yellow') ? 'yellow' : allowedColors[0];
      updatedSlots = updatedSlots.map((s) =>
        s.color === preferred ? { ...s, player: normalizedUser, ready: true } : s
      );
    }

    setSlots(updatedSlots);
    setTokens(freshTokens);
    tokensRef.current = freshTokens;
    setScreenPhase('lobby');
    const modeSummary = `${selectedMode.toUpperCase()} • ${
      selectedTokenMode === 'quick' ? 'Quick (2)' : 'Classic (4)'
    } • ${tierCfg.label}`;
    setStatusNote(modeSummary);

    if (isRemoteLive && liveSession) {
      const remoteSeats = {
        red: createEmptySeat('red', nextStake),
        green: createEmptySeat('green', nextStake),
        yellow: createEmptySeat('yellow', nextStake),
        blue: createEmptySeat('blue', nextStake),
      };
      for (const s of updatedSlots) {
        if (s.player) {
          remoteSeats[s.color] = s.player.isBot
            ? createBotSeat(s.color, nextStake)
            : createHumanSeat(
                s.color,
                { id: s.player.uid, uniqueId: s.player.uniqueId, name: s.player.name, avatar: s.player.avatar },
                nextStake
              );
        }
      }
      await commitLudoTurnTransition(roomId, liveSession.turnSeq, {
        status: 'lobby',
        gameMode: nextGameMode,
        matchFormat: selectedMode,
        tokenVariant: selectedTokenMode,
        tierId: selectedTier,
        stake: nextStake,
        prizePot: nextPot,
        seats: remoteSeats,
        boardTokens: freshTokens,
        winnerColor: null,
        winnerTeam: null,
        rankings: null,
        hasRolled: false,
        consecutiveSixes: 0,
        rollsWithoutSixByColor: DEFAULT_ROLLS_WITHOUT_SIX,
        statusNote: modeSummary,
        updatedBy: normalizedUser.uid,
      });
    }
  };

  const handleJoinOrVacateSeat = async (color: LudoColor, vacateOnly = false) => {
    if (screenPhase !== 'lobby') return;
    if (selectedMode === '1v1' && (color === 'green' || color === 'blue')) {
      setStatusNote('Green and Blue seats are closed in 1v1 mode');
      return;
    }

    const existingIndex = slots.findIndex((s) => s.player?.uid === normalizedUser.uid);
    const targetIndex = slots.findIndex((s) => s.color === color);
    if (targetIndex === -1) return;

    const targetSlot = slots[targetIndex];
    if (existingIndex !== targetIndex && targetSlot.player && targetSlot.player.uid !== normalizedUser.uid) {
      setStatusNote('Seat already occupied');
      return;
    }

    let nextSlots = slots;
    let nextMsg = statusNote;
    if (existingIndex === targetIndex) {
      if (vacateOnly) {
        nextSlots = slots.map((s, idx) =>
          idx === targetIndex ? { ...s, player: null, ready: false } : s
        );
        nextMsg = 'Choose any corner seat (+) to sit';
      } else {
        const nextReady = !slots[targetIndex].ready;
        nextSlots = slots.map((s, idx) => (idx === targetIndex ? { ...s, ready: nextReady } : s));
        nextMsg = nextReady ? 'You are READY — Tap center Ready!' : 'Ready cancelled';
      }
    } else {
      nextSlots = slots.map((s, idx) => {
        if (idx === existingIndex) return { ...s, player: null, ready: false };
        if (idx === targetIndex) return { ...s, player: normalizedUser, ready: true };
        return s;
      });
      nextMsg = `${normalizedUser.name} sat at ${COLOR_STYLES[color].badgeLabel}`;
    }

    setSlots(nextSlots);
    setStatusNote(nextMsg);

    if (isRemoteLive && liveSession) {
      const remoteSeats = {
        red: createEmptySeat('red', liveSession.stake),
        green: createEmptySeat('green', liveSession.stake),
        yellow: createEmptySeat('yellow', liveSession.stake),
        blue: createEmptySeat('blue', liveSession.stake),
      };
      for (const s of nextSlots) {
        if (s.player) {
          remoteSeats[s.color] = s.player.isBot
            ? createBotSeat(s.color, liveSession.stake)
            : createHumanSeat(
                s.color,
                { id: s.player.uid, uniqueId: s.player.uniqueId, name: s.player.name, avatar: s.player.avatar },
                liveSession.stake
              );
        }
      }
      await commitLudoTurnTransition(roomId, liveSession.turnSeq, {
        seats: remoteSeats,
        statusNote: nextMsg,
        updatedBy: normalizedUser.uid,
      });
    }
  };

  const handleQuickJoinLudoSeat = async () => {
    if (screenPhase !== 'lobby' || mySeatSlot || !firstOpenColor) return;
    await handleJoinOrVacateSeat(firstOpenColor, false);
    if (onNotifyRoom) {
      onNotifyRoom(`🎲 ${normalizedUser.name} joined Royal Ludo (${COLOR_STYLES[firstOpenColor].badgeLabel})!`);
    }
  };

  const buildFilledSlotsForMatch = (): LudoSlotState[] => {
    let userSeated = slots.some((s) => s.player?.uid === normalizedUser.uid);
    const botNames: Record<LudoColor, string> = {
      red: 'Aarav',
      green: 'Zara',
      blue: 'Aryan',
      yellow: 'Meera',
    };
    const botAvatarMap: Record<LudoColor, string> = {
      red: PRESET_AVATAR_DATA_URIS[1] || DEFAULT_AVATAR_DATA_URI,
      green: PRESET_AVATAR_DATA_URIS[0] || DEFAULT_AVATAR_DATA_URI,
      blue: PRESET_AVATAR_DATA_URIS[4] || DEFAULT_AVATAR_DATA_URI,
      yellow: PRESET_AVATAR_DATA_URIS[2] || DEFAULT_AVATAR_DATA_URI,
    };

    const filled = slots.map((slot, idx) => {
      if (selectedMode === '1v1' && (slot.color === 'green' || slot.color === 'blue')) {
        return { ...slot, player: null, ready: false };
      }
      if (!userSeated && (slot.color === 'yellow' || slot.color === 'red') && !slot.player) {
        userSeated = true;
        return { ...slot, player: normalizedUser, ready: true };
      }
      if (slot.player) return slot;
      return {
        ...slot,
        ready: true,
        player: {
          uid: `bot-${roomId}-${slot.color}-${idx}`,
          name: botNames[slot.color] || `Bot ${COLOR_STYLES[slot.color].badgeLabel}`,
          avatar: botAvatarMap[slot.color],
          isBot: true,
        },
      };
    });
    setSlots(filled);
    return filled;
  };

  const handleStartMatch = async () => {
    if (walletBusy) return;

    await runExclusiveWalletAction(`ludo-start-${roomId}`, async () => {
      setWalletBusy(true);
      try {
        const entryCost = tierConfig.minEntry;
        if (entryCost > 0 && diamondBalance < entryCost && !isPrivilegedController) {
          setStatusNote(`Need at least ${entryCost.toLocaleString()} diamonds`);
          return;
        }

        // In offline/non-live mode, charge directly via callback
        if (!isRemoteLive && onSpendDiamonds && entryCost > 0) {
          const ok = await onSpendDiamonds(entryCost, `Ludo ${tierConfig.label} Entry (${selectedMode})`);
          if (ok === false && !isPrivilegedController) {
            setStatusNote('Insufficient diamonds for entry');
            return;
          }
        }

        const filledSlots = buildFilledSlotsForMatch();
        const playerSlot = filledSlots.find((s) => s.player?.uid === normalizedUser.uid);
        const startTokens = createInitialTokens(selectedMode, selectedTokenMode);
        const firstTurnColor: LudoColor = playerSlot?.color || (selectedMode === '1v1' ? 'yellow' : 'red');

        tokensRef.current = startTokens;
        isAnimatingMoveRef.current = false;

        setTokens(startTokens);
        setWinnerColor(null);
        setRankings([]);
        setActiveTurnColor(firstTurnColor);
        setHasRolledThisTurn(false);
        setConsecutiveSixes(0);
        setRollsWithoutSixByColor(DEFAULT_ROLLS_WITHOUT_SIX);
        setMovableTokenIds([]);
        setHoppingTokenId(null);
        setDiceValue(6);
        setRollingDisplayFace(6);
        setActiveDrawer('none');
        setScreenPhase('playing');
        setGiftModeBanner(true);
        setStats((s) => ({ ...s, gamesPlayed: s.gamesPlayed + 1 }));
        setStatusNote('GAME ON! Tap dice to roll');
        playTone(520, 140, 'sine', 0.08);

        if (isRemoteLive && liveSession) {
          const now = Date.now();
          const newMatchId = `match_${now}_${Math.random().toString(36).slice(2, 6)}`;
          const remoteSeats = {
            red: createEmptySeat('red', entryCost),
            green: createEmptySeat('green', entryCost),
            yellow: createEmptySeat('yellow', entryCost),
            blue: createEmptySeat('blue', entryCost),
          };
          for (const s of filledSlots) {
            if (s.player) {
              remoteSeats[s.color] = s.player.isBot
                ? createBotSeat(s.color, entryCost)
                : createHumanSeat(
                    s.color,
                    { id: s.player.uid, uniqueId: s.player.uniqueId, name: s.player.name, avatar: s.player.avatar },
                    entryCost
                  );
            }
          }
          await commitLudoTurnTransition(roomId, liveSession.turnSeq, {
            matchId: newMatchId,
            status: 'playing',
            gameMode: selectedTier === 'free' ? 'free' : 'diamond',
            matchFormat: selectedMode,
            tokenVariant: selectedTokenMode,
            tierId: selectedTier,
            stake: entryCost,
            prizePot:
              selectedTier === 'free' ? 0 : entryCost * (selectedMode === '1v1' ? 2 : 4),
            seats: remoteSeats,
            boardTokens: startTokens,
            activeTurn: firstTurnColor,
            turnStep: 'roll',
            hasRolled: false,
            diceValue: 6,
            consecutiveSixes: 0,
            rollsWithoutSixByColor: DEFAULT_ROLLS_WITHOUT_SIX,
            winnerColor: null,
            winnerTeam: null,
            rankings: null,
            stakeChargedUids: [],
            payoutCreditedUids: [],
            houseMarginCredited: false,
            isRolling: false,
            rollingByColor: null,
            rollingStartedAtMs: null,
            lastMove: null,
            lastDiceEvent: null,
            statusNote: 'GAME ON! Tap dice to roll',
            updatedBy: normalizedUser.uid,
          });
          setDoc(
            doc(db, 'rooms', roomId),
            { activeFunGame: 'ludo', activeFunGameLabel: 'Royal Ludo', lastActivityAtMs: now },
            { merge: true }
          ).catch(() => {});
        }

        if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current) setGiftModeBanner(false);
        }, 2000);
      } finally {
        if (mountedRef.current) setWalletBusy(false);
      }
    });
  };

  const handleRollDice = useCallback(
    (forColor: LudoColor = activeTurnColor, fromBot = false) => {
      if (
        screenPhase !== 'playing' ||
        isRolling ||
        hasRolledThisTurn ||
        isAnimatingMoveRef.current ||
        winnerColor
      ) {
        return;
      }
      if (!fromBot) {
        const slot = slots.find((s) => s.color === forColor);
        if (!slot?.player || slot.player.uid !== normalizedUser.uid) return;
      } else if (isRemoteLive && !isBotCoordinator) {
        return;
      }

      if (rollIntervalRef.current) window.clearInterval(rollIntervalRef.current);
      if (remoteRollIntervalRef.current) {
        window.clearInterval(remoteRollIntervalRef.current);
        remoteRollIntervalRef.current = null;
      }
      if (rollTimeoutRef.current) window.clearTimeout(rollTimeoutRef.current);

      isLocalRollingRef.current = true;
      setIsRolling(true);
      setDiceLandedPulse(false);
      playTone(340, 80, 'triangle', 0.06);

      const rollerSlot = slots.find((s) => s.color === forColor);
      const rollerName = rollerSlot?.player?.name || COLOR_STYLES[forColor].badgeLabel;
      if (isRemoteLive && sessionRef.current) {
        void commitLudoStatePatch(roomId, {
          isRolling: true,
          rollingByColor: forColor,
          rollingStartedAtMs: Date.now(),
          turnStep: 'animating',
          statusNote: `${rollerName} is rolling...`,
          updatedBy: normalizedUser.uid,
        });
      }

      rollIntervalRef.current = window.setInterval(() => {
        setRollingDisplayFace((prev) => (prev % 6) + 1);
      }, 110);

      // Pity Rule: while player has 0 active tokens on the board (and tokens in yard),
      // guarantee a 6 within at most 10 rolls (on miss count >= 9).
      const playerTokens = tokensRef.current.filter((t) => t.color === forColor);
      const onBoardCount = playerTokens.filter((t) => t.progress >= 0 && t.progress < 56).length;
      const inYardCount = playerTokens.filter((t) => t.progress < 0).length;
      const currentMisses = rollsWithoutSixByColor[forColor] || 0;
      const forcePitySix = onBoardCount === 0 && inYardCount > 0 && currentMisses >= 9;
      const finalRoll = forcePitySix ? 6 : Math.floor(Math.random() * 6) + 1;

      const updatedMissMap: Record<LudoColor, number> = {
        ...rollsWithoutSixByColor,
        [forColor]:
          onBoardCount > 0 || inYardCount === 0 || finalRoll === 6 ? 0 : currentMisses + 1,
      };

      const expectedSeq = sessionRef.current?.turnSeq ?? 0;

      rollTimeoutRef.current = window.setTimeout(() => {
        if (rollIntervalRef.current) {
          window.clearInterval(rollIntervalRef.current);
          rollIntervalRef.current = null;
        }
        isLocalRollingRef.current = false;
        if (!mountedRef.current) return;

        setDiceValue(finalRoll);
        setRollingDisplayFace(finalRoll);
        setIsRolling(false);
        setDiceLandedPulse(true);
        setRollsWithoutSixByColor(updatedMissMap);
        playTone(finalRoll === 6 ? 780 : 540, 130, 'sine', 0.09);

        if (finalRoll === 6 && !fromBot) {
          setStats((s) => ({ ...s, sixesRolled: s.sixesRolled + 1 }));
        }

        // Three consecutive 6s rule: 3rd consecutive 6 cancels the 3rd 6 and passes turn immediately
        const nextSixCount = finalRoll === 6 ? consecutiveSixes + 1 : 0;

        window.setTimeout(() => {
          if (!mountedRef.current) return;

          if (nextSixCount >= 3) {
            const nextColor = getNextColor(forColor);
            const cancelNote = `${COLOR_STYLES[forColor].badgeLabel} rolled three 6s! 3rd 6 cancelled — Turn passed`;
            setConsecutiveSixes(0);
            setMovableTokenIds([]);
            setHasRolledThisTurn(true);
            setStatusNote(cancelNote);
            playTone(230, 180, 'sawtooth', 0.08);

            botTimerRef.current = window.setTimeout(() => {
              if (!mountedRef.current) return;
              setActiveTurnColor(nextColor);
              setHasRolledThisTurn(false);
              setMovableTokenIds([]);
              if (isRemoteLive && sessionRef.current) {
                const syncPromise = commitLudoTurnTransition(roomId, expectedSeq, {
                  activeTurn: nextColor,
                  turnStep: 'roll',
                  hasRolled: false,
                  isRolling: false,
                  rollingByColor: null,
                  rollingStartedAtMs: null,
                  diceValue: finalRoll,
                  consecutiveSixes: 0,
                  rollsWithoutSixByColor: updatedMissMap,
                  statusNote: cancelNote,
                  lastDiceEvent: {
                    eventId: `dice_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                    color: forColor,
                    playerName:
                      slots.find((s) => s.color === forColor)?.player?.name ||
                      COLOR_STYLES[forColor].badgeLabel,
                    rollVal: finalRoll,
                    actorUid: normalizedUser.uid,
                    atMs: Date.now(),
                  },
                  updatedBy: normalizedUser.uid,
                }).then((ok) => {
                  if (ok) optimisticTurnSeqRef.current = Math.max(optimisticTurnSeqRef.current, expectedSeq + 1);
                });
                pendingSyncRef.current = syncPromise;
              }
            }, 900);
            return;
          }

          setConsecutiveSixes(nextSixCount);
          setHasRolledThisTurn(true);

          const movable = computeMovableIds(forColor, finalRoll, tokensRef.current);
          setMovableTokenIds(movable);

          if (movable.length === 0) {
            const nextColor = getNextColor(forColor);
            const noMoveNote = `${COLOR_STYLES[forColor].badgeLabel} rolled ${finalRoll} — No valid move`;
            setStatusNote(noMoveNote);

            botTimerRef.current = window.setTimeout(() => {
              if (!mountedRef.current) return;
              setActiveTurnColor(nextColor);
              setHasRolledThisTurn(false);
              setMovableTokenIds([]);
              setConsecutiveSixes(0);

              if (isRemoteLive && sessionRef.current) {
                const syncPromise = commitLudoTurnTransition(roomId, expectedSeq, {
                  activeTurn: nextColor,
                  turnStep: 'roll',
                  hasRolled: false,
                  isRolling: false,
                  rollingByColor: null,
                  rollingStartedAtMs: null,
                  diceValue: finalRoll,
                  consecutiveSixes: 0,
                  rollsWithoutSixByColor: updatedMissMap,
                  statusNote: noMoveNote,
                  lastDiceEvent: {
                    eventId: `dice_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                    color: forColor,
                    playerName:
                      slots.find((s) => s.color === forColor)?.player?.name ||
                      COLOR_STYLES[forColor].badgeLabel,
                    rollVal: finalRoll,
                    actorUid: normalizedUser.uid,
                    atMs: Date.now(),
                  },
                  updatedBy: normalizedUser.uid,
                }).then((ok) => {
                  if (ok) optimisticTurnSeqRef.current = Math.max(optimisticTurnSeqRef.current, expectedSeq + 1);
                });
                pendingSyncRef.current = syncPromise;
              }
            }, 780);
          } else {
            const rollNote = forcePitySix
              ? `${COLOR_STYLES[forColor].badgeLabel} unlocked a 6!`
              : fromBot
              ? `${COLOR_STYLES[forColor].badgeLabel} rolled ${finalRoll}`
              : `Rolled ${finalRoll} — Tap a bouncing pawn!`;
            setStatusNote(rollNote);

            if (isRemoteLive && sessionRef.current) {
              const syncPromise = commitLudoTurnTransition(roomId, expectedSeq, {
                activeTurn: forColor,
                turnStep: 'move',
                hasRolled: true,
                isRolling: false,
                rollingByColor: null,
                rollingStartedAtMs: null,
                diceValue: finalRoll,
                consecutiveSixes: nextSixCount,
                rollsWithoutSixByColor: updatedMissMap,
                statusNote: rollNote,
                lastDiceEvent: {
                  eventId: `dice_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                  color: forColor,
                  playerName:
                    slots.find((s) => s.color === forColor)?.player?.name ||
                    COLOR_STYLES[forColor].badgeLabel,
                  rollVal: finalRoll,
                  actorUid: normalizedUser.uid,
                  atMs: Date.now(),
                },
                updatedBy: normalizedUser.uid,
              }).then((ok) => {
                if (ok) optimisticTurnSeqRef.current = Math.max(optimisticTurnSeqRef.current, expectedSeq + 1);
              });
              pendingSyncRef.current = syncPromise;
            }
          }
        }, 260);
      }, 940);
    },
    [
      activeTurnColor,
      computeMovableIds,
      consecutiveSixes,
      getNextColor,
      hasRolledThisTurn,
      isBotCoordinator,
      isRemoteLive,
      isRolling,
      normalizedUser.uid,
      playTone,
      rollsWithoutSixByColor,
      roomId,
      screenPhase,
      slots,
      winnerColor,
    ]
  );

  // Box-by-box step movement with Safe Pairs, exact captures, non-stacking bonus turn, and win/ranking sync
  const handleMoveToken = useCallback(
    async (tokenId: string) => {
      if (
        screenPhase !== 'playing' ||
        !hasRolledThisTurn ||
        isAnimatingMoveRef.current ||
        !movableTokenIds.includes(tokenId) ||
        winnerColor
      ) {
        return;
      }

      const movingToken = tokensRef.current.find((t) => t.id === tokenId);
      if (!movingToken) return;
      const movingSlot = slots.find((s) => s.color === movingToken.color);
      if (movingSlot?.player?.isBot) {
        if (isRemoteLive && !isBotCoordinator) return;
      } else if (!movingSlot?.player || movingSlot.player.uid !== normalizedUser.uid) {
        return;
      }

      isAnimatingMoveRef.current = true;
      setMovableTokenIds([]);
      setHasRolledThisTurn(false);

      const startProgress = movingToken.progress;
      const rolledUsed = diceValue;
      const stepDelay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

      let workingTokens = tokensRef.current;
      let finalProgress = startProgress;

      if (startProgress < 0) {
        // Exit yard onto colored Start square (progress = 0), consuming the full 6 roll
        finalProgress = 0;
        workingTokens = workingTokens.map((t) =>
          t.id === tokenId ? { ...t, progress: 0 } : t
        );
        tokensRef.current = workingTokens;
        setTokens(workingTokens);
        setHoppingTokenId(tokenId);
        playTone(620, 90, 'triangle', 0.08);
        await stepDelay(230);
      } else {
        // Step 1 box at a time along outer track / home column (non-blocking over all pairs)
        for (let step = 1; step <= rolledUsed; step += 1) {
          if (!mountedRef.current) return;
          finalProgress = startProgress + step;
          workingTokens = workingTokens.map((t) =>
            t.id === tokenId ? { ...t, progress: finalProgress } : t
          );
          tokensRef.current = workingTokens;
          setTokens(workingTokens);
          setHoppingTokenId(tokenId);
          playTone(460 + step * 30, 65, 'triangle', 0.06);
          await stepDelay(210);
        }
      }

      if (!mountedRef.current) return;
      setHoppingTokenId(null);

      // Safe Squares & Safe Pairs capture check on outer track cells (0..50)
      let capturedOpponent = false;
      let capturedName: string | null = null;
      if (finalProgress >= 0 && finalProgress <= 50) {
        const landedTrackIdx =
          (START_OFFSET_BY_COLOR[movingToken.color] + finalProgress) % OUTER_TRACK_COORDS.length;
        if (!SAFE_TRACK_INDICES.has(landedTrackIdx)) {
          const moverTeam = getOppositeCornerTeam(movingToken.color);

          // Count rival tokens per color at landedTrackIdx (2+ same-color = Safe Pair, uncapturable!)
          const rivalCountByColor: Partial<Record<LudoColor, number>> = {};
          for (const opp of workingTokens) {
            if (opp.color === movingToken.color) continue;
            if (selectedMode === '2v2' && getOppositeCornerTeam(opp.color) === moverTeam) continue;
            if (opp.progress < 0 || opp.progress > 50) continue;
            const oppTrackIdx =
              (START_OFFSET_BY_COLOR[opp.color] + opp.progress) % OUTER_TRACK_COORDS.length;
            if (oppTrackIdx === landedTrackIdx) {
              rivalCountByColor[opp.color] = (rivalCountByColor[opp.color] || 0) + 1;
            }
          }

          const updatedAfterCapture = workingTokens.map((opp) => {
            if (opp.color === movingToken.color) return opp;
            if (selectedMode === '2v2' && getOppositeCornerTeam(opp.color) === moverTeam) return opp;
            if (opp.progress < 0 || opp.progress > 50) return opp;
            const oppTrackIdx =
              (START_OFFSET_BY_COLOR[opp.color] + opp.progress) % OUTER_TRACK_COORDS.length;
            // Capture ONLY if lone rival token (Safe Pair of 2+ same-color tokens cannot be captured)
            if (oppTrackIdx === landedTrackIdx && (rivalCountByColor[opp.color] || 0) === 1) {
              capturedOpponent = true;
              capturedName =
                slots.find((s) => s.color === opp.color)?.player?.name ||
                COLOR_STYLES[opp.color].badgeLabel;
              return { ...opp, progress: -1 };
            }
            return opp;
          });

          if (capturedOpponent) {
            workingTokens = updatedAfterCapture;
            tokensRef.current = workingTokens;
            setTokens(workingTokens);
            setStats((s) => ({ ...s, captures: s.captures + 1 }));
            playTone(260, 180, 'sawtooth', 0.09);
          }
        }
      }

      // Check Win condition (1v1 / 4p: all N tokens of color Home; 2v2: all 2*N team tokens Home)
      const finishedSelfCount = workingTokens.filter(
        (t) => t.color === movingToken.color && t.progress >= 56
      ).length;
      const moverTeam = getOppositeCornerTeam(movingToken.color);
      const teamFinishedCount =
        selectedMode === '2v2'
          ? workingTokens.filter(
              (t) => getOppositeCornerTeam(t.color) === moverTeam && t.progress >= 56
            ).length
          : finishedSelfCount;
      const isMatchVictory =
        selectedMode === '2v2'
          ? teamFinishedCount >= requiredFinishCount * 2
          : finishedSelfCount >= requiredFinishCount;

      isAnimatingMoveRef.current = false;

      const actorSlot = slots.find((s) => s.color === movingToken.color);
      const actorName = actorSlot?.player?.name || COLOR_STYLES[movingToken.color].badgeLabel;

      if (isMatchVictory) {
        const finalRankings = computeRankings(
          selectedMode,
          selectedTokenMode,
          workingTokens,
          slots,
          movingToken.color
        );
        const winText =
          selectedMode === '2v2'
            ? `TEAM ${moverTeam} WINS${activeMaxWin > 0 ? ` ${activeMaxWin.toLocaleString()} 💎!` : '!'}`
            : `${actorName} WINS${activeMaxWin > 0 ? ` ${activeMaxWin.toLocaleString()} 💎!` : '!'}`;

        setWinnerColor(movingToken.color);
        setRankings(finalRankings);
        setScreenPhase('finished');
        setStatusNote(winText);
        setConsecutiveSixes(0);
        playTone(880, 260, 'sine', 0.1);

        if (isRemoteLive && sessionRef.current) {
          if (pendingSyncRef.current) {
            await pendingSyncRef.current.catch(() => {});
          }
          const commitSeq = Math.max(
            sessionRef.current?.turnSeq ?? 0,
            optimisticTurnSeqRef.current
          );
          const moveSyncPromise = commitLudoTurnTransition(roomId, commitSeq, {
            status: 'finished',
            boardTokens: workingTokens,
            winnerColor: movingToken.color,
            winnerTeam: selectedMode === '2v2' ? moverTeam : null,
            rankings: finalRankings,
            hasRolled: false,
            consecutiveSixes: 0,
            statusNote: winText,
            lastMove: {
              moveId: `mv_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              color: movingToken.color,
              pawnIdx: movingToken.index,
              fromStep: startProgress,
              toStep: finalProgress,
              rollVal: rolledUsed,
              actorUid: normalizedUser.uid,
              actorName,
              capturedName,
              reachedHome: finalProgress === 56,
            },
            updatedBy: normalizedUser.uid,
          }).then((ok) => {
            if (ok) optimisticTurnSeqRef.current = Math.max(optimisticTurnSeqRef.current, commitSeq + 1);
          });
          pendingSyncRef.current = moveSyncPromise;
          await moveSyncPromise;
        } else {
          const winningSlot = slots.find((s) => s.color === movingToken.color);
          const playerTeam = slots.find((s) => s.player?.uid === normalizedUser.uid)?.team;
          const isTeamWin =
            selectedMode === '2v2' && winningSlot?.team && playerTeam && winningSlot.team === playerTeam;
          if ((winningSlot?.player?.uid === normalizedUser.uid || isTeamWin) && onRewardDiamonds && activeMaxWin > 0) {
            await onRewardDiamonds(activeMaxWin, `Ludo ${tierConfig.label} Win`);
          }
        }
        return;
      }

      // Non-stacking Bonus Roll on: rolling 6, capturing a lone rival token, or reaching Home (unless player finished all own tokens in 2v2)
      const selfFinishedAllIn2v2 = selectedMode === '2v2' && finishedSelfCount >= requiredFinishCount;
      const earnedBonusRoll =
        !selfFinishedAllIn2v2 && (rolledUsed === 6 || capturedOpponent || finalProgress === 56);

      const nextTurnColor = earnedBonusRoll
        ? movingToken.color
        : getNextColor(movingToken.color, selectedMode, workingTokens, selectedTokenMode);

      // Non-6 bonus resets consecutiveSixes; passing turn resets consecutiveSixes
      const nextConsecutiveSixes = earnedBonusRoll && rolledUsed === 6 ? consecutiveSixes : 0;

      const updatedMissMap: Record<LudoColor, number> = {
        ...rollsWithoutSixByColor,
        [movingToken.color]: workingTokens.some(
          (t) => t.color === movingToken.color && t.progress >= 0 && t.progress < 56
        )
          ? 0
          : rollsWithoutSixByColor[movingToken.color] || 0,
      };

      const nextNote = earnedBonusRoll
        ? capturedOpponent
          ? `CAPTURED ${capturedName}! 1 Bonus roll!`
          : finalProgress === 56
          ? 'HOME GOAL! 1 Bonus roll!'
          : 'Rolled 6 — 1 Bonus roll!'
        : selfFinishedAllIn2v2
        ? `${actorName} finished! Partner's turn continues`
        : `${COLOR_STYLES[nextTurnColor].badgeLabel}'s turn to roll`;

      setRollsWithoutSixByColor(updatedMissMap);
      setConsecutiveSixes(nextConsecutiveSixes);
      setActiveTurnColor(nextTurnColor);
      setStatusNote(nextNote);

      if (isRemoteLive && sessionRef.current) {
        if (pendingSyncRef.current) {
          await pendingSyncRef.current.catch(() => {});
        }
        const commitSeq = Math.max(
          sessionRef.current?.turnSeq ?? 0,
          optimisticTurnSeqRef.current
        );
        const moveSyncPromise = commitLudoTurnTransition(roomId, commitSeq, {
          activeTurn: nextTurnColor,
          turnStep: 'roll',
          hasRolled: false,
          consecutiveSixes: nextConsecutiveSixes,
          rollsWithoutSixByColor: updatedMissMap,
          boardTokens: workingTokens,
          statusNote: nextNote,
          lastMove: {
            moveId: `mv_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            color: movingToken.color,
            pawnIdx: movingToken.index,
            fromStep: startProgress,
            toStep: finalProgress,
            rollVal: rolledUsed,
            actorUid: normalizedUser.uid,
            actorName,
            capturedName,
            reachedHome: finalProgress === 56,
          },
          updatedBy: normalizedUser.uid,
        }).then((ok) => {
          if (ok) optimisticTurnSeqRef.current = Math.max(optimisticTurnSeqRef.current, commitSeq + 1);
        });
        pendingSyncRef.current = moveSyncPromise;
        await moveSyncPromise;
      }
    },
    [
      activeMaxWin,
      consecutiveSixes,
      diceValue,
      getNextColor,
      hasRolledThisTurn,
      isBotCoordinator,
      isRemoteLive,
      movableTokenIds,
      normalizedUser.uid,
      onRewardDiamonds,
      playTone,
      requiredFinishCount,
      rollsWithoutSixByColor,
      roomId,
      screenPhase,
      selectedMode,
      selectedTokenMode,
      slots,
      tierConfig.label,
      winnerColor,
    ]
  );

  // Auto-Move (ON by default): automatically executes when there is strictly 1 unique legal move
  useEffect(() => {
    if (
      !autoMoveEnabled ||
      screenPhase !== 'playing' ||
      !isMyTurn ||
      !hasRolledThisTurn ||
      isRolling ||
      isAnimatingMoveRef.current ||
      winnerColor ||
      movableTokenIds.length === 0
    ) {
      return;
    }

    const movableSet = new Set(movableTokenIds);
    const movableToks = tokensRef.current.filter((t) => movableSet.has(t.id));
    if (movableToks.length === 0) return;

    // Only one unique move exists if all movable tokens share the exact same progress (e.g. single pawn, or all in yard on a 6, or stacked pair)
    const uniqueProgresses = new Set(movableToks.map((t) => t.progress));
    if (uniqueProgresses.size === 1) {
      autoMoveTimerRef.current = window.setTimeout(() => {
        if (!mountedRef.current || isAnimatingMoveRef.current) return;
        void handleMoveToken(movableTokenIds[0]);
      }, 420);
    }

    return () => {
      if (autoMoveTimerRef.current) {
        window.clearTimeout(autoMoveTimerRef.current);
        autoMoveTimerRef.current = null;
      }
    };
  }, [
    autoMoveEnabled,
    screenPhase,
    isMyTurn,
    hasRolledThisTurn,
    isRolling,
    winnerColor,
    movableTokenIds,
    handleMoveToken,
  ]);

  // Smart Bot Play (designated coordinator executes bot rolls & smart tactical moves)
  useEffect(() => {
    if (screenPhase !== 'playing' || winnerColor || isAnimatingMoveRef.current) return;
    if (isRemoteLive && !isBotCoordinator) return;

    const activeSlot = slots.find((s) => s.color === activeTurnColor);
    const isBotTurn = Boolean(activeSlot?.player?.isBot);
    if (!isBotTurn) return;

    if (!isRolling && !hasRolledThisTurn) {
      botTimerRef.current = window.setTimeout(() => {
        handleRollDice(activeTurnColor, true);
      }, 620);
    } else if (!isRolling && hasRolledThisTurn && movableTokenIds.length > 0) {
      botTimerRef.current = window.setTimeout(() => {
        // Smart Bot tactical scoring: Finish Home > Capture single rival > Safe/Pair > Exit Yard > Home Stretch > Lead
        const board = tokensRef.current;
        let bestId = movableTokenIds[0];
        let bestScore = -9999;

        for (const tid of movableTokenIds) {
          const tok = board.find((t) => t.id === tid);
          if (!tok) continue;
          const nextProg = tok.progress < 0 ? 0 : tok.progress + diceValue;
          let score = nextProg;

          if (nextProg === 56) score += 1000;
          if (tok.progress < 0) score += 350;
          if (nextProg >= 51 && nextProg < 56) score += 320;

          if (nextProg >= 0 && nextProg <= 50) {
            const destTrackIdx =
              (START_OFFSET_BY_COLOR[tok.color] + nextProg) % OUTER_TRACK_COORDS.length;
            const isSafe = SAFE_TRACK_INDICES.has(destTrackIdx);
            if (isSafe) score += 420;

            const ownOnDest = board.filter(
              (o) =>
                o.color === tok.color &&
                o.id !== tok.id &&
                o.progress >= 0 &&
                o.progress <= 50 &&
                (START_OFFSET_BY_COLOR[o.color] + o.progress) % OUTER_TRACK_COORDS.length === destTrackIdx
            ).length;
            if (ownOnDest >= 1) score += 360;

            if (!isSafe) {
              const rivalOnDestByColor: Partial<Record<LudoColor, number>> = {};
              const moverTeam = getOppositeCornerTeam(tok.color);
              for (const opp of board) {
                if (opp.color === tok.color) continue;
                if (selectedMode === '2v2' && getOppositeCornerTeam(opp.color) === moverTeam) continue;
                if (opp.progress < 0 || opp.progress > 50) continue;
                const oppIdx =
                  (START_OFFSET_BY_COLOR[opp.color] + opp.progress) % OUTER_TRACK_COORDS.length;
                if (oppIdx === destTrackIdx) {
                  rivalOnDestByColor[opp.color] = (rivalOnDestByColor[opp.color] || 0) + 1;
                }
              }
              const canCaptureLone = Object.values(rivalOnDestByColor).some((cnt) => cnt === 1);
              if (canCaptureLone) score += 850;
            }
          }

          if (score > bestScore) {
            bestScore = score;
            bestId = tid;
          }
        }

        void handleMoveToken(bestId);
      }, 480);
    }

    return () => {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, [
    screenPhase,
    winnerColor,
    isRemoteLive,
    isBotCoordinator,
    activeTurnColor,
    isRolling,
    hasRolledThisTurn,
    movableTokenIds,
    slots,
    diceValue,
    selectedMode,
    handleRollDice,
    handleMoveToken,
  ]);

  const highlightedTrackSet = useMemo(() => {
    const set = new Set<string>();
    if (!isMyTurn) return set;
    for (const tid of movableTokenIds) {
      const tok = tokens.find((item) => item.id === tid);
      if (!tok) continue;
      const previewTok: LudoTokenState = {
        ...tok,
        progress: tok.progress < 0 ? 0 : tok.progress + diceValue,
      };
      const [r, c] = getTokenGridCoord(previewTok);
      set.add(`${Math.round(r)}-${Math.round(c)}`);
    }
    return set;
  }, [movableTokenIds, tokens, diceValue, isMyTurn]);

  const activeTokensWithOffsets = useMemo(() => {
    const active = tokens.filter((t) => t.progress >= 0);
    const groups = new Map<string, LudoTokenState[]>();
    for (const tok of active) {
      const [r, c] = getTokenGridCoord(tok);
      const key = `${r.toFixed(1)}-${c.toFixed(1)}`;
      const list = groups.get(key) || [];
      list.push(tok);
      groups.set(key, list);
    }

    const offsetPresets: Array<[number, number]> = [
      [-1.1, -1.0],
      [1.1, 1.0],
      [1.1, -1.0],
      [-1.1, 1.0],
    ];

    return active.map((tok) => {
      const [r, c] = getTokenGridCoord(tok);
      const key = `${r.toFixed(1)}-${c.toFixed(1)}`;
      const siblings = groups.get(key) || [tok];
      const idx = siblings.findIndex((item) => item.id === tok.id);
      const [ox, oy] =
        siblings.length > 1 ? offsetPresets[idx % offsetPresets.length] : [0, 0];
      return {
        tok,
        r,
        c,
        ox,
        oy,
        stacked: siblings.length > 1,
      };
    });
  }, [tokens]);

  const renderGridCell = (row: number, col: number) => {
    if (row >= 6 && row <= 8 && col >= 6 && col <= 8) {
      return (
        <div
          key={`${row}-${col}`}
          className={`w-full h-full ${skinTheme.boardInnerCell}`}
        />
      );
    }

    const isRedHome = row === 7 && col >= 1 && col <= 5;
    const isGreenHome = col === 7 && row >= 1 && row <= 5;
    const isYellowHome = row === 7 && col >= 9 && col <= 13;
    const isBlueHome = col === 7 && row >= 9 && row <= 13;

    const isRedStart = row === 6 && col === 1;
    const isGreenStart = row === 1 && col === 8;
    const isYellowStart = row === 8 && col === 13;
    const isBlueStart = row === 13 && col === 6;

    const trackIndex = OUTER_TRACK_COORDS.findIndex(([r, c]) => r === row && c === col);
    const isStarOnly = trackIndex !== -1 && STAR_ONLY_INDICES.has(trackIndex);
    const isDestHighlight = highlightedTrackSet.has(`${row}-${col}`);

    let cellBg = `${skinTheme.boardInnerCell} text-slate-700`;
    if (isRedHome || isRedStart) cellBg = 'bg-[#df2f35] text-white';
    else if (isGreenHome || isGreenStart) cellBg = 'bg-[#3ea942] text-white';
    else if (isYellowHome || isYellowStart) cellBg = 'bg-[#f1b11d] text-white';
    else if (isBlueHome || isBlueStart) cellBg = 'bg-[#2b7cd3] text-white';
    else if (isStarOnly) cellBg = 'bg-[#d9ccb4] text-white';

    let entryArrow: React.ReactNode = null;
    if (row === 7 && col === 0) entryArrow = <ArrowRight className="w-3 h-3 text-[#b39f83]" strokeWidth={2.5} />;
    else if (row === 0 && col === 7) entryArrow = <ArrowDown className="w-3 h-3 text-[#b39f83]" strokeWidth={2.5} />;
    else if (row === 7 && col === 14) entryArrow = <ArrowLeft className="w-3 h-3 text-[#b39f83]" strokeWidth={2.5} />;
    else if (row === 14 && col === 7) entryArrow = <ArrowUp className="w-3 h-3 text-[#b39f83]" strokeWidth={2.5} />;

    return (
      <div
        key={`${row}-${col}`}
        className={`relative w-full h-full border-[0.5px] ${skinTheme.cellBorder} flex items-center justify-center select-none ${cellBg} ${
          isDestHighlight ? 'ring-2 ring-inset ring-amber-300 brightness-110' : ''
        }`}
      >
        {isStarOnly && <Star className="w-3 h-3 fill-white text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.3)]" />}
        {(isRedStart || isGreenStart || isYellowStart || isBlueStart) && (
          <Star className="w-2.5 h-2.5 fill-white/90 text-white/90" />
        )}
        {entryArrow}
      </div>
    );
  };

  const renderYardBox = (color: LudoColor, positionClass: string) => {
    const style = COLOR_STYLES[color];
    const isInactiveIn1v1 = selectedMode === '1v1' && (color === 'green' || color === 'blue');
    if (isInactiveIn1v1) {
      return (
        <div
          style={{ backgroundColor: style.hex }}
          className={`absolute ${positionClass} w-[40%] h-[40%] p-[9.5%] border border-black/15 z-10 shadow-inner opacity-30`}
        >
          <div
            style={{ backgroundColor: style.softYardHex }}
            className="w-full h-full rounded-lg border-2 border-white/85 p-2 grid grid-cols-2 grid-rows-2 gap-2 place-items-center shadow-inner"
          >
            {[0, 1, 2, 3].map((slotIdx) => (
              <div
                key={slotIdx}
                style={{ backgroundColor: style.pitHex }}
                className="w-full h-full max-w-[30px] max-h-[30px] rounded-full shadow-[inset_0_2px_4px_rgba(0,0,0,0.28)] border border-white/60"
              />
            ))}
          </div>
        </div>
      );
    }

    const yardTokens = tokens.filter((t) => t.color === color && t.progress < 0);

    return (
      <div
        style={{ backgroundColor: style.hex }}
        className={`absolute ${positionClass} w-[40%] h-[40%] p-[9.5%] border border-black/15 z-10 shadow-inner`}
      >
        <div
          style={{ backgroundColor: style.softYardHex }}
          className="w-full h-full rounded-lg border-2 border-white/85 p-2 grid grid-cols-2 grid-rows-2 gap-2 place-items-center shadow-inner"
        >
          {[0, 1, 2, 3].map((slotIdx) => {
            // In Quick (2 tokens) mode, place tokens diagonally on pits 0 and 3
            const mappedTokenIndex =
              selectedTokenMode === 'quick'
                ? slotIdx === 0
                  ? 0
                  : slotIdx === 3
                  ? 1
                  : -1
                : slotIdx;
            const tok =
              mappedTokenIndex >= 0 ? yardTokens.find((t) => t.index === mappedTokenIndex) : undefined;
            const isMovable = tok ? movableTokenIds.includes(tok.id) : false;
            const canClickToken = isMyTurn && isMovable;

            return (
              <div
                key={slotIdx}
                style={{ backgroundColor: style.pitHex }}
                className={`w-full h-full max-w-[30px] max-h-[30px] rounded-full shadow-[inset_0_2px_4px_rgba(0,0,0,0.28)] border border-white/60 flex items-center justify-center relative ${
                  selectedTokenMode === 'quick' && mappedTokenIndex < 0 ? 'opacity-35' : ''
                }`}
              >
                {tok && (
                  <button
                    type="button"
                    onClick={() => canClickToken && handleMoveToken(tok.id)}
                    disabled={!canClickToken}
                    aria-label={`${color} pawn ${mappedTokenIndex + 1}`}
                    className={`w-[125%] h-[125%] -mt-[22%] flex items-center justify-center transition-transform ${
                      canClickToken
                        ? 'scale-[1.15] animate-bounce cursor-pointer drop-shadow-[0_0_8px_rgba(253,224,71,0.95)]'
                        : 'cursor-default'
                    }`}
                  >
                    <SafeAssetImage
                      src={`/assets/ludo/pawn_${color}.png?v=2`}
                      alt={`${color} pawn`}
                      className="w-full h-full object-contain drop-shadow-[0_3px_3px_rgba(0,0,0,0.45)]"
                      fallbackNode={<PawnCrownFallback color={color} />}
                    />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderCornerSeat = (color: LudoColor, side: 'left' | 'right') => {
    const isInactiveIn1v1 = selectedMode === '1v1' && (color === 'green' || color === 'blue');
    if (isInactiveIn1v1) {
      return (
        <div className="flex items-center gap-1.5 opacity-35 min-w-0 select-none">
          <div className="w-10 h-10 rounded-full bg-slate-900/90 border-2 border-white/20 flex items-center justify-center text-white/50 text-[10px] font-black shadow">
            1v1
          </div>
          <div className="h-5 px-2 bg-black/40 border border-white/10 rounded-full flex items-center text-[9px] font-bold text-purple-200/50">
            Closed
          </div>
        </div>
      );
    }

    const slot = slots.find((s) => s.color === color);
    const style = COLOR_STYLES[color];
    const isActiveTurn = screenPhase === 'playing' && activeTurnColor === color;
    const isSelfSeat = Boolean(slot?.player?.uid && slot.player.uid === normalizedUser.uid);
    const hasPlayer = Boolean(slot?.player);

    const portraitNode = (
      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => handleJoinOrVacateSeat(color, false)}
          disabled={screenPhase !== 'lobby'}
          aria-label={hasPlayer ? slot!.player!.name : `Join ${style.badgeLabel} seat`}
          className={`relative w-11 h-11 rounded-full overflow-hidden flex items-center justify-center transition-transform ${
            hasPlayer
              ? 'bg-slate-800 border-[2.5px] border-[#f4d88c] ring-2 ring-[#2f1d5e]/75 shadow-[0_4px_12px_rgba(0,0,0,0.5)]'
              : 'bg-[#7d6c7d]/85 border-[2.5px] border-[#b7aba0] ring-2 ring-[#2f1d5e]/60 shadow-md hover:scale-105 cursor-pointer'
          } ${isActiveTurn ? 'ring-[3px] ring-amber-300 scale-105 shadow-[0_0_14px_rgba(251,191,36,0.75)]' : ''}`}
        >
          {hasPlayer ? (
            <SafeAssetImage
              src={slot!.player!.avatar || DEFAULT_AVATAR_DATA_URI}
              fallbackSrc={DEFAULT_AVATAR_DATA_URI}
              alt={slot!.player!.name}
              className="w-full h-full object-cover"
              fallbackNode={
                <span className="text-sm font-black text-white">
                  {slot!.player!.name.slice(0, 1).toUpperCase()}
                </span>
              }
            />
          ) : (
            <Plus className="w-5 h-5 text-white/85" strokeWidth={2.75} />
          )}
        </button>

        {screenPhase === 'lobby' && isSelfSeat && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleJoinOrVacateSeat(color, true);
            }}
            title="Leave seat"
            aria-label="Leave seat"
            className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-rose-500 border-2 border-white text-white flex items-center justify-center shadow hover:bg-rose-600 cursor-pointer z-20"
          >
            <Minus className="w-3 h-3" strokeWidth={3} />
          </button>
        )}
      </div>
    );

    const ribbonNode = (
      <div
        className={`h-6 min-w-[70px] max-w-[88px] flex items-center px-2 border ${style.ribbonBorder} bg-gradient-to-r ${style.ribbonBg} shadow-md ${
          side === 'left'
            ? '-ml-3 pl-4 pr-2.5 rounded-r-full'
            : '-mr-3 pr-4 pl-2.5 rounded-l-full justify-end'
        } ${isActiveTurn ? 'brightness-110 ring-1 ring-amber-200/80' : 'opacity-95'}`}
      >
        <span className="text-[10px] font-extrabold text-white drop-shadow-sm truncate">
          {hasPlayer ? slot!.player!.name : style.badgeLabel}
        </span>
      </div>
    );

    const cornerDiceNode =
      isActiveTurn ? (
        <div className="relative flex items-center shrink-0 z-30">
          <button
            type="button"
            onClick={() => isMyTurn && handleRollDice(color, false)}
            disabled={!isMyTurn || isRolling || hasRolledThisTurn}
            className={`shrink-0 transition-transform ${
              isMyTurn && !isRolling && !hasRolledThisTurn
                ? 'cursor-pointer hover:scale-115 animate-bounce drop-shadow-[0_0_14px_rgba(251,191,36,0.95)]'
                : 'cursor-default'
            }`}
            title={isMyTurn ? 'Tap dice to roll' : `${activeSlotName} rolling`}
          >
            <Ludo3DPipDice
              value={isRolling ? rollingDisplayFace : diceValue}
              rolling={isRolling}
              landedPulse={diceLandedPulse}
              sizeClass="w-8.5 h-8.5"
            />
          </button>
          {isMyTurn && !isRolling && !hasRolledThisTurn && (
            <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 font-black text-[8px] px-1.5 py-0.2 rounded-full uppercase shadow-md tracking-wider whitespace-nowrap animate-pulse pointer-events-none border border-white/80">
              ROLL
            </span>
          )}
        </div>
      ) : null;

    return (
      <div className="flex items-center gap-1 min-w-0">
        {side === 'left' ? (
          <>
            <div className="flex items-center">
              {portraitNode}
              {ribbonNode}
            </div>
            {cornerDiceNode}
          </>
        ) : (
          <>
            {cornerDiceNode}
            <div className="flex items-center">
              {ribbonNode}
              {portraitNode}
            </div>
          </>
        )}
      </div>
    );
  };

  const handlePlayAgain = async () => {
    const freshTokens = createInitialTokens(selectedMode, selectedTokenMode);
    setScreenPhase('lobby');
    setTokens(freshTokens);
    tokensRef.current = freshTokens;
    setWinnerColor(null);
    setRankings([]);
    setConsecutiveSixes(0);
    setRollsWithoutSixByColor(DEFAULT_ROLLS_WITHOUT_SIX);
    setHasRolledThisTurn(false);
    setMovableTokenIds([]);
    setStatusNote('Tap Ready to start another round');

    if (isRemoteLive && liveSession) {
      await commitLudoTurnTransition(roomId, liveSession.turnSeq, {
        status: 'lobby',
        boardTokens: freshTokens,
        winnerColor: null,
        winnerTeam: null,
        rankings: null,
        hasRolled: false,
        consecutiveSixes: 0,
        rollsWithoutSixByColor: DEFAULT_ROLLS_WITHOUT_SIX,
        stakeChargedUids: [],
        payoutCreditedUids: [],
        houseMarginCredited: false,
        statusNote: 'Tap Ready to start another round',
        updatedBy: normalizedUser.uid,
      });
    }
  };

  return (
    <div className="w-full max-w-[380px] mx-auto flex flex-col gap-1 max-h-full">
      {/* Compact Top 8-Seat Voice Row above the Royal Ludo Card */}
      {normalizedVoiceSeats.length > 0 && (
        <div className="shrink-0 rounded-xl bg-[#201348]/95 backdrop-blur-md border border-amber-300/35 px-1.5 pt-1 pb-1 shadow-xl text-white select-none">
          <div className="grid grid-cols-8 gap-0.5">
            {normalizedVoiceSeats.map((seat) => {
              const occupied = Boolean(seat.uid || seat.uniqueId || seat.name);
              const isMe = Boolean(seat.isCurrentUser || (seat.uid && seat.uid === normalizedUser.uid));
              const displayId = seat.uniqueId || '';
              return (
                <button
                  type="button"
                  key={seat.seatNumber}
                  onClick={() => onJoinVoiceSeat?.(seat.seatNumber)}
                  title={
                    occupied
                      ? `${seat.name || 'User'}${displayId ? ` (ID ${displayId})` : ''} • Seat #${seat.seatNumber}`
                      : seat.isLocked
                      ? `Seat #${seat.seatNumber} (Locked)`
                      : `Join Voice Seat #${seat.seatNumber}`
                  }
                  className="flex flex-col items-center group cursor-pointer min-w-0"
                >
                  <div className="relative w-8 h-8 flex items-center justify-center">
                    {occupied && seat.isHost && (
                      <Crown className="w-2.5 h-2.5 text-amber-300 fill-amber-300 absolute -top-1.5 z-30 drop-shadow" />
                    )}
                    {occupied ? (
                      <div className="relative w-8 h-8 flex items-center justify-center">
                        <AvatarWithFrame
                          avatarUrl={seat.avatar}
                          name={seat.name || `Seat ${seat.seatNumber}`}
                          frameId={seat.avatarFrame}
                          vipLevel={seat.vipLevel}
                          officialRole={(seat.officialRole as OfficialUserRole | UserRoleType | null) || undefined}
                          isSuperAdmin={Boolean(seat.isSuperAdmin)}
                          showBadge={false}
                          size="xs"
                          isSpeaking={Boolean(seat.isSpeaking)}
                          speakingVolume={seat.speakingVolume ?? 0.65}
                          showWaveform={Boolean(seat.isSpeaking)}
                          speakingTheme="emerald"
                          className="!w-8 !h-8"
                          avatarClassName={
                            seat.isSpeaking
                              ? 'ring-2 ring-emerald-300'
                              : isMe
                              ? 'ring-2 ring-cyan-300'
                              : 'ring-1 ring-amber-300/65'
                          }
                        />
                      </div>
                    ) : (
                      <div
                        className={`w-7.5 h-7.5 rounded-full flex items-center justify-center border transition ${
                          seat.isLocked
                            ? 'border-slate-400/50 bg-slate-900/65'
                            : 'border-amber-300/45 bg-black/30 hover:border-amber-300'
                        }`}
                      >
                        {seat.isLocked ? (
                          <Lock className="w-2.5 h-2.5 text-slate-300/80" />
                        ) : (
                          <Plus className="w-3 h-3 text-amber-200/85 group-hover:scale-110 transition-transform" />
                        )}
                      </div>
                    )}

                    {occupied && (
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 z-30 w-3 h-3 rounded-full border border-slate-950 flex items-center justify-center ${
                          seat.isMuted
                            ? 'bg-rose-500'
                            : seat.isSpeaking
                            ? 'bg-emerald-400 ring-1 ring-emerald-200'
                            : 'bg-emerald-500'
                        }`}
                      >
                        {seat.isMuted ? (
                          <MicOff className="w-2 h-2 text-white" />
                        ) : (
                          <Mic className="w-2 h-2 text-white" />
                        )}
                      </span>
                    )}
                  </div>

                  <span
                    className={`mt-0.5 text-[7.5px] font-bold truncate max-w-[38px] leading-none ${
                      isMe ? 'text-cyan-200' : occupied ? 'text-purple-50' : 'text-purple-200/65'
                    }`}
                  >
                    {occupied ? seat.name : seat.isLocked ? 'Locked' : `S${seat.seatNumber}`}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-1 px-1.5 py-0.5 rounded-lg bg-black/30 border border-white/10 flex items-center justify-between gap-1 text-[9px]">
            {effectiveVoiceSeatIdx !== null ? (
              <>
                <div className="flex items-center gap-1 min-w-0 text-cyan-100 font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                  <span className="truncate">
                    Seat #{effectiveVoiceSeatIdx + 1} • {normalizedUser.name}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {onToggleVoiceMic && (
                    <button
                      type="button"
                      onClick={onToggleVoiceMic}
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[8px] font-extrabold cursor-pointer ${
                        isVoiceMicOn
                          ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                          : 'bg-rose-500/25 border-rose-400/70 text-rose-200'
                      }`}
                    >
                      {isVoiceMicOn ? <Mic className="w-2.5 h-2.5" /> : <MicOff className="w-2.5 h-2.5" />}
                      <span>{isVoiceMicOn ? 'Live' : 'Muted'}</span>
                    </button>
                  )}
                  {onLeaveVoiceSeat && (
                    <button
                      type="button"
                      onClick={onLeaveVoiceSeat}
                      className="px-1.5 py-0.5 rounded-full bg-slate-800/80 border border-amber-300/40 text-amber-100 text-[8px] font-extrabold cursor-pointer"
                    >
                      Leave
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="w-full flex items-center justify-between text-purple-100/90 font-semibold">
                <span className="truncate">
                  🎙️ Voice Seats ({occupiedVoiceCount}/8) • Tap + to sit &amp; speak
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      <div
        className={`relative w-full rounded-2xl overflow-hidden ${skinTheme.arenaBg} text-white border border-amber-300/30 flex flex-col justify-between select-none shadow-2xl min-h-0`}
      >
        {/* Concentric Geometric Arena Background Circles */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className={`absolute -top-12 -right-12 w-56 h-56 rounded-full ${skinTheme.circleBg}`} />
          <div className={`absolute top-16 -left-16 w-48 h-48 rounded-full ${skinTheme.circleBg}`} />
          <div className={`absolute bottom-14 right-4 w-44 h-44 rounded-full ${skinTheme.circleBg}`} />
          <div className={`absolute -bottom-12 left-10 w-52 h-52 rounded-full ${skinTheme.circleBg}`} />
        </div>

        {/* Compact Top Control Bar */}
        <div className="relative z-20 flex items-center justify-between px-2.5 py-1 bg-black/30 backdrop-blur-sm border-b border-white/10 gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (screenPhase !== 'playing' && (mySeatSlot || isPrivilegedController)) {
                  setScreenPhase('mode');
                }
              }}
              disabled={screenPhase === 'playing' || (!mySeatSlot && !isPrivilegedController)}
              className={`px-2 py-0.5 rounded-lg bg-amber-500/25 border border-amber-300/45 text-[9.5px] font-extrabold text-amber-200 whitespace-nowrap shrink-0 ${
                screenPhase === 'playing' || (!mySeatSlot && !isPrivilegedController)
                  ? 'opacity-50 cursor-not-allowed'
                  : 'hover:bg-amber-500/35 cursor-pointer'
              }`}
            >
              MODE
            </button>
            <div className="truncate">
              <div className="text-[11px] font-extrabold truncate flex items-center gap-1">
                <span className="truncate">{roomTitle}</span>
                {isSpectator && (
                  <span className="text-[8.5px] px-1 py-0.5 rounded bg-sky-500/30 text-sky-200 font-bold shrink-0">
                    WATCH
                  </span>
                )}
              </div>
              <div className="text-[9px] text-purple-100/80 truncate">{statusNote}</div>
            </div>
          </div>

        <div className="flex items-center gap-1 shrink-0">
          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/45 border border-amber-300/40 text-[10.5px] font-bold text-amber-300">
            <Diamond className="w-3 h-3 text-cyan-300 shrink-0" />
            <span>{diamondBalance}</span>
          </div>

          <button
            type="button"
            onClick={() => setAutoMoveEnabled((v) => !v)}
            className={`px-1.5 py-1 rounded-lg border text-[9.5px] font-extrabold flex items-center gap-0.5 cursor-pointer transition ${
              autoMoveEnabled
                ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-200'
                : 'bg-white/10 border-white/15 text-white/60'
            }`}
            title={autoMoveEnabled ? 'Auto-Move: ON (tap to disable)' : 'Auto-Move: OFF (tap to enable)'}
            aria-label="Toggle Auto-Move"
          >
            <Zap className="w-2.5 h-2.5" />
            <span>Auto</span>
          </button>

          <button
            type="button"
            onClick={() => setIsRulesModalOpen(true)}
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-amber-200 cursor-pointer"
            title="Ludo Rules"
            aria-label="Ludo Rules"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Toggle sound"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>

          {onSwitchGame && (
            <button
              type="button"
              onClick={onSwitchGame}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
              aria-label="Switch game"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          {isPrivilegedController && onCloseForAll && (
            <button
              type="button"
              onClick={onCloseForAll}
              className="px-2 py-1 rounded-full bg-amber-500/20 hover:bg-amber-500/35 border border-amber-300/35 text-[10px] font-bold text-amber-200 whitespace-nowrap cursor-pointer"
              title="End Ludo for Room"
            >
              End
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full bg-rose-500/25 hover:bg-rose-500/40 border border-rose-300/30 cursor-pointer"
              aria-label="Close Ludo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Phase 1: Mode, Token Variant & Tier Selection */}
      {screenPhase === 'mode' && (
        <div className="relative z-20 flex-1 flex items-center justify-center p-3">
          <div className="w-full max-w-md rounded-2xl bg-gradient-to-b from-[#2f216c]/95 to-[#1f154c]/95 border border-amber-300/45 p-3.5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <h3 className="text-sm font-extrabold tracking-wide text-amber-200">MODE</h3>
              </div>
              <span className="text-[10.5px] px-2 py-0.5 rounded-full bg-white/10 text-purple-100">
                Choose table & rules
              </span>
            </div>

            {/* Table Format: 1v1 / 2v2 / 4-Player */}
            <div className="grid grid-cols-3 gap-1.5 bg-black/35 p-1 rounded-xl border border-white/10">
              {([
                { key: '1v1', label: '1v1', desc: 'Red vs Yellow' },
                { key: '2v2', label: '2v2 Team', desc: 'R+Y vs G+B' },
                { key: '4p', label: '4-Player', desc: 'Free-For-All' },
              ] as Array<{ key: LudoModeOption; label: string; desc: string }>).map((item) => {
                const active = selectedMode === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelectedMode(item.key)}
                    className={`py-1.5 px-1.5 rounded-lg flex flex-col items-center justify-center transition cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black shadow-md'
                        : 'text-purple-100/80 hover:bg-white/5 font-bold'
                    }`}
                  >
                    <span className="text-[11px] font-black">{item.label}</span>
                    <span className={`text-[8.5px] ${active ? 'text-amber-950 font-extrabold' : 'text-purple-200/70'}`}>
                      {item.desc}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Token Variant: Classic (4 tokens) vs Quick (2 tokens) */}
            <div className="grid grid-cols-2 gap-1.5 bg-black/35 p-1 rounded-xl border border-white/10">
              {([
                { key: 'classic', label: 'Classic', desc: '4 Tokens per player' },
                { key: 'quick', label: 'Quick', desc: '2 Tokens per player' },
              ] as Array<{ key: LudoTokenMode; label: string; desc: string }>).map((item) => {
                const active = selectedTokenMode === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelectedTokenMode(item.key)}
                    className={`py-1.5 px-2 rounded-lg flex flex-col items-center justify-center transition cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-sky-400 to-indigo-400 text-slate-950 font-black shadow-md'
                        : 'text-purple-100/80 hover:bg-white/5 font-bold'
                    }`}
                  >
                    <span className="text-[11px] font-black">{item.label}</span>
                    <span className={`text-[8.5px] ${active ? 'text-slate-900 font-extrabold' : 'text-purple-200/70'}`}>
                      {item.desc}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Free Mode + Diamond Mode Stakes */}
            <div className="grid grid-cols-2 gap-2">
              {(['free', 'elementary', 'intermediate', 'advanced'] as LudoTierId[]).map((tierId) => {
                const cfg = LUDO_TIERS[tierId];
                const isSelected = selectedTier === tierId;
                const displayMaxWin = selectedMode === '1v1' ? cfg.maxWin2p : cfg.maxWin4p;
                return (
                  <button
                    key={tierId}
                    type="button"
                    onClick={() => setSelectedTier(tierId)}
                    className={`rounded-xl p-2 border text-center transition flex flex-col items-center justify-between gap-1 bg-gradient-to-b cursor-pointer ${
                      cfg.accentClass
                    } ${
                      isSelected
                        ? 'ring-2 ring-amber-300 scale-[1.02] shadow-lg'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-black/35 text-amber-200 whitespace-nowrap">
                      {cfg.badgeText}
                    </span>
                    <div className="flex items-center gap-1">
                      {tierId === 'free' ? (
                        <Users className="w-4 h-4 text-cyan-300" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-amber-300" />
                      )}
                      <span className="text-[10.5px] font-extrabold tracking-wider text-white">
                        {cfg.label}
                      </span>
                    </div>
                    <span className="text-[9.5px] font-bold text-amber-200">
                      {tierId === 'free' ? 'Practice • 0 💎' : `WIN ${displayMaxWin.toLocaleString()} 💎`}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleConfirmMode}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 font-black text-sm tracking-wider shadow-lg hover:brightness-105 active:scale-[0.99] transition cursor-pointer"
            >
              CONFIRM
            </button>
          </div>
        </div>
      )}

      {/* Phase 2 & 3: Lobby & Active Arena */}
      {(screenPhase === 'lobby' || screenPhase === 'playing' || screenPhase === 'finished') && (
        <div className="relative z-20 flex-1 flex flex-col justify-between px-2 py-1.5 gap-1">
          {/* Top Seat Row: RED (Top-Left) + WIN MAX Bar + GREEN (Top-Right) */}
          <div className="flex items-center justify-between gap-1.5 px-0.5">
            {renderCornerSeat('red', 'left')}

            <button
              type="button"
              onClick={() =>
                screenPhase === 'lobby' && (mySeatSlot || isPrivilegedController) && setScreenPhase('mode')
              }
              className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-b from-[#2b1f55]/95 to-[#1b123b]/95 border border-amber-300/45 shadow-md shrink-0 cursor-pointer hover:brightness-110"
              title="Tap to change mode or tier"
            >
              <RotateCcw className="w-3 h-3 text-cyan-300 shrink-0" />
              <span className="text-[9.5px] font-black text-amber-300 tracking-wide whitespace-nowrap">
                {selectedTier === 'free' ? 'FREE' : 'WIN MAX'}
              </span>
              {selectedTier !== 'free' && (
                <>
                  <Diamond className="w-3 h-3 text-amber-300 fill-amber-300 shrink-0" />
                  <span className="text-[11px] font-black text-amber-200 whitespace-nowrap">
                    {activeMaxWin}
                  </span>
                </>
              )}
            </button>

            {renderCornerSeat('green', 'right')}
          </div>

          {/* Center 15x15 Board + Side SKINS & TASK Rail */}
          <div className="relative flex items-center justify-center gap-1.5 w-full my-auto">
            <div
              className={`relative flex-1 min-w-0 ${
                normalizedVoiceSeats.length > 0
                  ? 'max-w-[min(335px,calc(100dvh-18.5rem))]'
                  : 'max-w-[365px] sm:max-w-[385px]'
              } aspect-square rounded-2xl p-1.5 border-[3px] shadow-[0_14px_34px_rgba(12,6,34,0.65)] ${skinTheme.boardFrame}`}
            >
              <div className="relative w-full h-full grid grid-cols-15 grid-rows-15 rounded-xl overflow-hidden border border-[#b9aa90]">
                {Array.from({ length: 15 }).map((_, rIdx) =>
                  Array.from({ length: 15 }).map((__, cIdx) => renderGridCell(rIdx, cIdx))
                )}

                {/* 4 Corner Yards (TL Red, TR Green, BL Blue, BR Yellow) */}
                {renderYardBox('red', 'top-0 left-0')}
                {renderYardBox('green', 'top-0 right-0')}
                {renderYardBox('blue', 'bottom-0 left-0')}
                {renderYardBox('yellow', 'bottom-0 right-0')}

                {/* Center 3x3 4-Triangle Goal Pinwheel */}
                <div className="absolute top-[40%] left-[40%] w-[20%] h-[20%] z-10 border border-black/20">
                  <svg viewBox="0 0 100 100" className="w-full h-full block">
                    <polygon points="0,0 50,50 0,100" fill="#df2f35" stroke="#ffffff" strokeWidth="1.5" />
                    <polygon points="0,0 100,0 50,50" fill="#3ea942" stroke="#ffffff" strokeWidth="1.5" />
                    <polygon points="100,0 100,100 50,50" fill="#f1b11d" stroke="#ffffff" strokeWidth="1.5" />
                    <polygon points="0,100 100,100 50,50" fill="#2b7cd3" stroke="#ffffff" strokeWidth="1.5" />
                  </svg>
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <Crown className="w-4 h-4 text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]" />
                  </div>
                </div>

                {/* Active Track & Home-Stretch Crowned Pawns */}
                {activeTokensWithOffsets.map(({ tok, r, c, ox, oy, stacked }) => {
                  const isMovable = movableTokenIds.includes(tok.id);
                  const canClickToken = isMyTurn && isMovable;
                  const isHopping = hoppingTokenId === tok.id;
                  const cellW = 100 / 15;
                  const leftPct = c * cellW + cellW / 2 + ox * 0.55;
                  const topPct = r * cellW + cellW / 2 + oy * 0.55;

                  return (
                    <button
                      key={tok.id}
                      type="button"
                      onClick={() => canClickToken && handleMoveToken(tok.id)}
                      disabled={!canClickToken}
                      aria-label={`${tok.color} pawn`}
                      style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                      className={`-translate-x-1/2 -translate-y-1/2 absolute z-20 flex items-center justify-center transition-[left,top] duration-[135ms] ease-linear ${
                        stacked ? 'w-[5.8%] h-[6.8%]' : 'w-[7.2%] h-[8.4%]'
                      } ${
                        isHopping
                          ? 'animate-[ludoPawnHop_140ms_ease-out] z-30'
                          : canClickToken
                          ? 'scale-[1.15] animate-bounce cursor-pointer z-30 drop-shadow-[0_0_8px_rgba(253,224,71,0.95)]'
                          : 'cursor-default'
                      }`}
                    >
                      <SafeAssetImage
                        src={`/assets/ludo/pawn_${tok.color}.png?v=2`}
                        alt={`${tok.color} pawn`}
                        className="w-full h-full object-contain drop-shadow-[0_3px_4px_rgba(0,0,0,0.5)]"
                        fallbackNode={<PawnCrownFallback color={tok.color} />}
                      />
                    </button>
                  );
                })}

                {/* Center Lobby "Ready" Play Trigger or Spectator Join Ludo Prompt */}
                {screenPhase === 'lobby' && (
                  mySeatSlot || isPrivilegedController ? (
                    <button
                      type="button"
                      onClick={handleStartMatch}
                      disabled={walletBusy}
                      className="absolute top-[40%] left-[40%] w-[20%] h-[20%] z-30 rounded-md bg-gradient-to-b from-[#2f80e4] to-[#1a56b3] border-2 border-white/90 shadow-[0_6px_16px_rgba(0,0,0,0.55)] flex flex-col items-center justify-center gap-0.5 hover:brightness-110 active:scale-95 transition cursor-pointer"
                    >
                      <span className="text-[11px] font-black text-white leading-none flex items-center gap-0.5">
                        <Play className="w-2.5 h-2.5 fill-current" />
                        Ready
                      </span>
                      <span className="text-[9.5px] font-extrabold text-amber-300 flex items-center gap-0.5 leading-none">
                        {tierConfig.minEntry === 0 ? (
                          'FREE'
                        ) : (
                          <>
                            <Diamond className="w-2.5 h-2.5 fill-amber-300" />
                            {tierConfig.minEntry}
                          </>
                        )}
                      </span>
                    </button>
                  ) : firstOpenColor ? (
                    <button
                      type="button"
                      onClick={() => void handleQuickJoinLudoSeat()}
                      className="absolute top-[40%] left-[40%] w-[20%] h-[20%] z-30 rounded-md bg-gradient-to-b from-amber-400 to-amber-500 border-2 border-white shadow-[0_6px_16px_rgba(0,0,0,0.55)] flex flex-col items-center justify-center gap-0.5 hover:brightness-110 active:scale-95 transition cursor-pointer animate-pulse"
                    >
                      <span className="text-[9.5px] font-black text-slate-950 leading-none">
                        Join Ludo
                      </span>
                      <span className="text-[8.5px] font-extrabold text-slate-900 leading-none">
                        {tierConfig.minEntry === 0 ? 'FREE' : `${tierConfig.minEntry} 💎`}
                      </span>
                    </button>
                  ) : null
                )}
              </div>

              {/* GAME ON! GIFT MODE Banner */}
              {giftModeBanner && (
                <div className="pointer-events-none absolute inset-x-4 top-1/2 -translate-y-1/2 z-30 rounded-2xl bg-gradient-to-r from-amber-500/95 via-yellow-400/95 to-amber-500/95 text-slate-950 py-2.5 px-4 text-center shadow-2xl border-2 border-white">
                  <div className="text-sm font-black tracking-widest">GAME ON!</div>
                  <div className="text-[11px] font-extrabold tracking-wider">
                    {selectedTokenMode === 'quick' ? 'QUICK 2-TOKEN MODE' : 'CLASSIC 4-TOKEN MODE'}
                  </div>
                </div>
              )}

              {/* Finished Overlay with Player Rankings */}
              {screenPhase === 'finished' && winnerColor && (
                <div className="absolute inset-0 z-30 rounded-2xl bg-black/80 backdrop-blur-[3px] flex flex-col items-center justify-center gap-2 p-3 text-center">
                  <div className="flex items-center gap-1.5">
                    <Crown className="w-7 h-7 text-amber-300 drop-shadow" />
                    <div className="text-sm font-black text-amber-200">
                      {selectedMode === '2v2'
                        ? `TEAM ${getOppositeCornerTeam(winnerColor)} WINS!`
                        : `${COLOR_STYLES[winnerColor].badgeLabel} WINS!`}
                    </div>
                  </div>
                  <div className="text-[11px] font-semibold text-purple-100">
                    {activeMaxWin > 0
                      ? `Prize Pool: ${activeMaxWin.toLocaleString()} Diamonds`
                      : 'Free Practice Match Complete'}
                  </div>

                  {rankings.length > 0 && (
                    <div className="w-full max-w-[260px] space-y-1 my-1">
                      {rankings.map((entry) => (
                        <div
                          key={entry.color}
                          className={`flex items-center justify-between px-2.5 py-1 rounded-lg border text-[10.5px] ${
                            entry.rank === 1
                              ? 'bg-amber-400/20 border-amber-300/60 text-amber-100 font-bold'
                              : 'bg-white/10 border-white/15 text-purple-100/90'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-black w-4 text-left">#{entry.rank}</span>
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/70"
                              style={{ backgroundColor: COLOR_STYLES[entry.color].hex }}
                            />
                            <span className="truncate">{entry.name}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 text-[9.5px] font-bold">
                            <span>
                              {entry.finishedCount}/{requiredFinishCount} Home
                            </span>
                            <span className="text-amber-200 flex items-center gap-0.5">
                              {entry.rank === 1 && <Trophy className="w-2.5 h-2.5" />}
                              {entry.stepsTraveled} steps
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {(mySeatSlot || isPrivilegedController) ? (
                    <button
                      type="button"
                      onClick={handlePlayAgain}
                      className="px-5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs shadow-lg cursor-pointer"
                    >
                      PLAY AGAIN
                    </button>
                  ) : (
                    <div className="text-[10px] font-bold text-purple-200/85">
                      Waiting for host or players to start next round...
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Side Utility Rail (SKINS & TASK) */}
            <div className="flex flex-col gap-2.5 shrink-0 z-20">
              <button
                type="button"
                onClick={() => setActiveDrawer((d) => (d === 'skins' ? 'none' : 'skins'))}
                className={`w-[50px] py-2 px-1 rounded-xl border flex flex-col items-center gap-1 text-[9.5px] font-black tracking-wide transition shadow-lg whitespace-nowrap cursor-pointer ${
                  activeDrawer === 'skins'
                    ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-white'
                    : 'bg-gradient-to-b from-[#2f216b]/95 to-[#1f144c]/95 border-amber-300/55 text-amber-200 hover:brightness-115'
                }`}
              >
                <Palette className="w-4 h-4" />
                <span>SKINS</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveDrawer((d) => (d === 'task' ? 'none' : 'task'))}
                className={`w-[50px] py-2 px-1 rounded-xl border flex flex-col items-center gap-1 text-[9.5px] font-black tracking-wide transition shadow-lg whitespace-nowrap cursor-pointer ${
                  activeDrawer === 'task'
                    ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border-white'
                    : 'bg-gradient-to-b from-amber-500/80 to-orange-600/85 border-amber-200/75 text-white hover:brightness-115'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>TASK</span>
              </button>
            </div>
          </div>

          {/* Bottom Seat Row: BLUE (Bottom-Left) + Join Ludo / Center Pill + YELLOW (Bottom-Right) */}
          <div className="flex items-center justify-between gap-1.5 px-0.5">
            {renderCornerSeat('blue', 'left')}
            {screenPhase === 'lobby' && !mySeatSlot && firstOpenColor && (
              <button
                type="button"
                onClick={() => void handleQuickJoinLudoSeat()}
                className="px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 text-[9.5px] font-black shadow-md border border-white/80 hover:brightness-105 active:scale-95 transition cursor-pointer shrink-0 whitespace-nowrap"
              >
                Join Ludo
              </button>
            )}
            {renderCornerSeat('yellow', 'right')}
          </div>
        </div>
      )}

      {/* Interactive SKINS / TASK Drawer */}
      {activeDrawer !== 'none' && (
        <div className="absolute bottom-14 right-3 z-40 w-60 rounded-2xl bg-[#1a123d]/95 backdrop-blur-md border border-amber-300/45 p-3 shadow-2xl text-xs space-y-2.5">
          <div className="flex items-center justify-between font-black text-amber-200">
            <span>{activeDrawer === 'skins' ? 'ARENA & BOARD SKINS' : 'LUDO MATCH TASKS'}</span>
            <button
              type="button"
              onClick={() => setActiveDrawer('none')}
              className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
              aria-label="Close drawer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {activeDrawer === 'skins' ? (
            <div className="space-y-1.5">
              {(Object.keys(ARENA_SKINS) as LudoSkinId[]).map((skinKey) => {
                const skin = ARENA_SKINS[skinKey];
                const active = selectedSkin === skinKey;
                return (
                  <button
                    key={skinKey}
                    type="button"
                    onClick={() => setSelectedSkin(skinKey)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                      active
                        ? 'bg-amber-400/20 border-amber-300 text-amber-100'
                        : 'bg-white/5 border-white/10 text-purple-100/85 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-4 h-4 rounded-full bg-gradient-to-br ${skin.swatch} border border-white/50`} />
                      {skin.name}
                    </span>
                    {active && <CheckCircle2 className="w-3.5 h-3.5 text-amber-300" />}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-1.5 text-[11px] text-purple-100/90">
              <div className="flex items-center justify-between bg-white/5 rounded-lg px-2 py-1.5">
                <span className="flex items-center gap-1.5">
                  {stats.gamesPlayed > 0 ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Hourglass className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  )}
                  Play 1 Ludo round
                </span>
                <span className="font-bold text-amber-300">{Math.min(1, stats.gamesPlayed)}/1</span>
              </div>
              <div className="flex items-center justify-between bg-white/5 rounded-lg px-2 py-1.5">
                <span className="flex items-center gap-1.5">
                  {stats.sixesRolled > 0 ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Hourglass className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  )}
                  Roll a 6
                </span>
                <span className="font-bold text-amber-300">{Math.min(1, stats.sixesRolled)}/1</span>
              </div>
              <div className="flex items-center justify-between bg-white/5 rounded-lg px-2 py-1.5">
                <span className="flex items-center gap-1.5">
                  {stats.captures > 0 ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Hourglass className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  )}
                  Capture opponent pawn
                </span>
                <span className="font-bold text-amber-300">{Math.min(1, stats.captures)}/1</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Clean Light-Themed "Ludo Rules" Modal Popup */}
      {isRulesModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3"
          onClick={() => setIsRulesModalOpen(false)}
        >
          <div
            className="w-full max-w-[350px] rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-black text-slate-900">Ludo Rules</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsRulesModalOpen(false)}
                className="p-1 rounded-full hover:bg-slate-200/70 text-slate-500 cursor-pointer"
                aria-label="Close rules"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-2.5 text-[11.5px] leading-relaxed text-slate-700 max-h-[65vh] overflow-y-auto">
              <div className="flex gap-2">
                <span className="font-black text-indigo-600 shrink-0">1.</span>
                <div>
                  <span className="font-bold text-slate-900">Opening: </span>
                  Roll a <span className="font-bold text-slate-900">6</span> to move a token out of your yard onto your colored Start square.
                </div>
              </div>
              <div className="flex gap-2">
                <span className="font-black text-indigo-600 shrink-0">2.</span>
                <div>
                  <span className="font-bold text-slate-900">Bonus Rolls &amp; Three 6s: </span>
                  Earn 1 extra roll on rolling a <span className="font-bold text-slate-900">6</span>, capturing a rival token, or reaching Home (non-stacking). Rolling three <span className="font-bold text-slate-900">6</span>s in a row cancels the third <span className="font-bold text-slate-900">6</span> and passes the turn.
                </div>
              </div>
              <div className="flex gap-2">
                <span className="font-black text-indigo-600 shrink-0">3.</span>
                <div>
                  <span className="font-bold text-slate-900">Safe Squares &amp; Pairs: </span>
                  All 4 Start squares and 4 Star squares are safe. Two or more tokens of the same color on any square form a safe Pair (cannot be captured, does not block movement).
                </div>
              </div>
              <div className="flex gap-2">
                <span className="font-black text-indigo-600 shrink-0">4.</span>
                <div>
                  <span className="font-bold text-slate-900">Capturing &amp; Home: </span>
                  Land exact on a single rival token on a non-safe square to send it back to its yard. Roll the exact remaining steps to enter your center Home triangle.
                </div>
              </div>
              <div className="flex gap-2">
                <span className="font-black text-indigo-600 shrink-0">5.</span>
                <div>
                  <span className="font-bold text-slate-900">Modes: </span>
                  Supports Classic (4 tokens) and Quick (2 tokens) in 1v1 and 2v2/4-Player tables across Free Mode and Diamond Mode.
                </div>
              </div>
            </div>

            <div className="px-4 pb-4 pt-1">
              <button
                type="button"
                onClick={() => setIsRulesModalOpen(false)}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wide shadow-sm transition cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export default LudoChatRoomView;