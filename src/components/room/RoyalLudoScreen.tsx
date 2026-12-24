import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useLocalVoiceLevel, useAllRemoteVoiceStates } from '../../utils/voiceLevelStore';
import {
  ChevronLeft,
  Settings,
  Users,
  Mic,
  MicOff,
  Headphones,
  VolumeX,
  Smile,
  Gift,
  Plus,
  Send,
  RotateCcw,
  Volume2,
  X,
  Sparkles,
  Check,
  MessageSquare,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { DEFAULT_AVATAR_DATA_URI, PRESET_AVATAR_DATA_URIS } from '../../utils/freshPlaceholders';
import { SafeAssetImage, preloadChatzoAssets } from '../../utils/chatzoStabilityGuard';
import { runExclusiveWalletAction, applyAtomicDiamondAction } from '../../utils/chatzoWalletSync';
import {
  LudoColor,
  TurnStep,
  LudoMatchStatus,
  LudoGameMode,
  LudoMatchFormat,
  LudoTeam,
  LudoSeatSlot,
  RoyalLudoLiveSession,
  LUDO_TURN_ORDER,
  LUDO_DIAMOND_STAKES,
  getLudoTeam,
  getLudoTeammate,
  getTeamColors,
  getAllowedColorsForFormat,
  getExpectedPlayerCount,
  calculateLudoPrizePot,
  formatLudoStakeShort,
  createEmptySeat,
  createHumanSeat,
  subscribeRoomLudoSession,
  openOrJoinRoomLudoSession,
  updateLudoLobbyConfig,
  joinLudoPlayerSeat,
  joinLudoOpenSlot,
  leaveLudoPlayerSeat,
  startLudoMatchInRoom,
  claimLudoStakeCharge,
  claimLudoWinPayout,
  resetLudoLobbyInRoom,
  commitLudoStatePatch,
  commitLudoTurnTransition,
  closeRoomLudoSession,
} from '../../services/ludoLiveService';

export interface RoyalLudoScreenProps {
  onClose: () => void;
  onCloseForAll?: () => void;
  liveSession?: RoyalLudoLiveSession | null;
  roomIdOverride?: string;
  isRoomHost?: boolean;
  isRoomAdmin?: boolean;
  isSecondaryOverlayOpen?: boolean;
  onOpenGiftModal?: () => void;
  onOpenToolsModal?: () => void;
  onOpenInboxModal?: () => void;
  onOpenGameHub?: () => void;
  isSpeakerMuted?: boolean;
  onToggleSpeaker?: () => void;
  isMicMuted?: boolean;
  onToggleMic?: () => void;
  unreadInboxCount?: number;
}

interface LudoPlayerState {
  color: LudoColor;
  occupantType: 'empty' | 'human' | 'bot';
  userId: string;
  uniqueId?: string;
  name: string;
  avatar: string;
  vipLevel: number;
  bet: number;
  isHuman: boolean;
  isMuted: boolean;
  pawns: number[]; // 0 = base yard, 1..51 = outer track steps, 52..56 = home stretch, 57 = finished home
}

interface RoyalChatEntry {
  id: string;
  sender: string;
  avatar: string;
  text: string;
  kind: 'chat' | 'gift' | 'system';
}

const TURN_ORDER: LudoColor[] = ['blue', 'yellow', 'red', 'green'];

const START_OFFSET: Record<LudoColor, number> = {
  red: 0,
  green: 13,
  blue: 26,
  yellow: 39,
};

// 52 outer track [row, col] clockwise starting at Red entry [6, 1]
const OUTER_TRACK: ReadonlyArray<readonly [number, number]> = [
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

const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);

const HOME_STRETCH_COORDS: Record<LudoColor, ReadonlyArray<readonly [number, number]>> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  blue: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  yellow: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

const HOME_FINISH_COORD: Record<LudoColor, readonly [number, number]> = {
  red: [7, 6.2],
  green: [6.2, 7],
  blue: [7, 7.8],
  yellow: [7.8, 7],
};

// Centered inside the 4 inner mandala yards of Gemini_Generated_Image_vkf0mhvkf0mhvkf0_32dcd3ba.png
const BASE_YARD_COORDS: Record<LudoColor, ReadonlyArray<readonly [number, number]>> = {
  red: [[1.9, 1.9], [1.9, 3.2], [3.15, 1.9], [3.15, 3.2]],
  green: [[1.9, 10.8], [1.9, 12.1], [3.15, 10.8], [3.15, 12.1]],
  yellow: [[10.75, 1.9], [10.75, 3.2], [12.0, 1.9], [12.0, 3.2]],
  blue: [[10.75, 10.8], [10.75, 12.1], [12.0, 10.8], [12.0, 12.1]],
};

const PAWN_SPRITES: Record<LudoColor, string> = {
  red: '/assets/ludo/pawn_red.png',
  green: '/assets/ludo/pawn_green.png',
  yellow: '/assets/ludo/pawn_yellow.png',
  blue: '/assets/ludo/pawn_blue.png',
};

const PAWN_FALLBACK_HEX: Record<LudoColor, string> = {
  red: '#dc2626',
  green: '#16a34a',
  yellow: '#eab308',
  blue: '#2563eb',
};

const ROYAL_LUDO_PRELOAD_ASSETS: readonly string[] = [
  '/assets/ludo/pawn_red.png',
  '/assets/ludo/pawn_green.png',
  '/assets/ludo/pawn_yellow.png',
  '/assets/ludo/pawn_blue.png',
  '/assets/ludo/dice_1.png',
  '/assets/ludo/dice_2.png',
  '/assets/ludo/dice_3.png',
  '/assets/ludo/dice_6.png',
  '/assets/ludo/dice_roll.png',
  '/assets/ludo/gold_trophy.png',
  '/assets/ludo/treasure_chest.png',
  '/assets/ludo/coins_pile.png',
];

// Pixel-measured X centers (%) of the 8 gold rings baked into Gemini_Generated_Image_vkf0mhvkf0mhvkf0_32dcd3ba.png at y=17.06%
const TOP_EIGHT_RING_X = [8.3, 20.23, 32.12, 44.02, 55.95, 67.88, 79.77, 91.67];

// Perspective projection from 15x15 board coords (row 0..14, col 0..14) onto 9:16 Arena
function projectBoardCell(row: number, col: number): { xPct: number; yPct: number; scale: number } {
  const u = (col + 0.5) / 15;
  const v = (row + 0.5) / 15;
  const d = 0.24;
  const vp = v * (1 - d + d * v);
  const yPct = 37.55 + vp * 33.2;
  const widthAtV = 68.4 + (83.2 - 68.4) * v;
  const xPct = 50 + (u - 0.5) * widthAtV;
  const scale = 0.76 + v * 0.4;
  return { xPct, yPct, scale };
}

function projectBoardVertex(rowLine: number, colLine: number): [number, number] {
  const u = colLine / 15;
  const v = rowLine / 15;
  const d = 0.24;
  const vp = v * (1 - d + d * v);
  const yPct = 37.55 + vp * 33.2;
  const widthAtV = 68.4 + (83.2 - 68.4) * v;
  const xPct = 50 + (u - 0.5) * widthAtV;
  return [xPct * 9, yPct * 16];
}

function buildQuadPoints(r0: number, c0: number, r1: number, c1: number): string {
  const p1 = projectBoardVertex(r0, c0);
  const p2 = projectBoardVertex(r0, c1);
  const p3 = projectBoardVertex(r1, c1);
  const p4 = projectBoardVertex(r1, c0);
  return `${p1[0].toFixed(1)},${p1[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)} ${p3[0].toFixed(1)},${p3[1].toFixed(1)} ${p4[0].toFixed(1)},${p4[1].toFixed(1)}`;
}

const RoyalLudoArenaBackdropFallback: React.FC = () => {
  const boardCells = useMemo(() => {
    const cells: Array<{ key: string; points: string; fill: string; isStar: boolean }> = [];
    const safeCellCoords = new Set<string>([
      '6,1', '2,6', '1,8', '6,12', '8,13', '12,8', '13,6', '8,2',
    ]);

    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        const inRedYard = r < 6 && c < 6;
        const inGreenYard = r < 6 && c > 8;
        const inYellowYard = r > 8 && c < 6;
        const inBlueYard = r > 8 && c > 8;
        const inCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;
        if (inRedYard || inGreenYard || inYellowYard || inBlueYard || inCenter) continue;

        let fill = '#f8f4ea';
        if ((r === 7 && c >= 1 && c <= 5) || (r === 6 && c === 1)) fill = '#ef4444';
        else if ((c === 7 && r >= 1 && r <= 5) || (r === 1 && c === 8)) fill = '#22c55e';
        else if ((r === 7 && c >= 9 && c <= 13) || (r === 8 && c === 13)) fill = '#3b82f6';
        else if ((c === 7 && r >= 9 && r <= 13) || (r === 13 && c === 6)) fill = '#eab308';
        else if ((r + c) % 2 === 1) fill = '#efe7d6';

        cells.push({
          key: `${r}-${c}`,
          points: buildQuadPoints(r, c, r + 1, c + 1),
          fill,
          isStar: safeCellCoords.has(`${r},${c}`),
        });
      }
    }
    return cells;
  }, []);

  const boardOuterFrame = useMemo(() => {
    const tl = projectBoardVertex(0, 0);
    const tr = projectBoardVertex(0, 15);
    const br = projectBoardVertex(15, 15);
    const bl = projectBoardVertex(15, 0);
    const pad = 16;
    return `${(tl[0] - pad).toFixed(1)},${(tl[1] - pad * 0.85).toFixed(1)} ${(tr[0] + pad).toFixed(1)},${(tr[1] - pad * 0.85).toFixed(1)} ${(br[0] + pad * 1.15).toFixed(1)},${(br[1] + pad * 1.1).toFixed(1)} ${(bl[0] - pad * 1.15).toFixed(1)},${(bl[1] + pad * 1.1).toFixed(1)}`;
  }, []);

  const centerCenter = useMemo(() => projectBoardVertex(7.5, 7.5), []);
  const cTL = useMemo(() => projectBoardVertex(6, 6), []);
  const cTR = useMemo(() => projectBoardVertex(6, 9), []);
  const cBR = useMemo(() => projectBoardVertex(9, 9), []);
  const cBL = useMemo(() => projectBoardVertex(9, 6), []);

  return (
    <div
      className="absolute inset-0 w-full h-full pointer-events-none select-none overflow-hidden"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #43187a 0%, #240b4a 45%, #120426 100%)',
      }}
    >
      <svg
        viewBox="0 0 900 1600"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        <defs>
          <linearGradient id="rlGoldFrame" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
          <linearGradient id="rlRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b0764" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#6b21a8" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#3b0764" stopOpacity="0.92" />
          </linearGradient>
          <radialGradient id="rlPedestal" cx="50%" cy="40%" r="55%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="55%" stopColor="#d97706" />
            <stop offset="100%" stopColor="#78350f" />
          </radialGradient>
        </defs>

        {/* Top 8 Gold Seat Rings aligned to TOP_EIGHT_RING_X & y=17.06% */}
        {TOP_EIGHT_RING_X.map((xPct, idx) => {
          const cx = xPct * 9;
          const cy = 17.06 * 16;
          return (
            <g key={idx}>
              <circle cx={cx} cy={cy} r={43} fill="#1d093b" stroke="url(#rlGoldFrame)" strokeWidth="4.5" />
              <circle cx={cx} cy={cy} r={37} fill="none" stroke="#fde68a" strokeOpacity="0.35" strokeWidth="1.5" />
            </g>
          );
        })}

        {/* Royal Mode & Pot Ribbon Backdrop (y=26.4%-31%) */}
        <rect
          x="108"
          y="416"
          width="684"
          height="58"
          rx="29"
          fill="url(#rlRibbon)"
          stroke="url(#rlGoldFrame)"
          strokeWidth="3"
        />

        {/* Perspective Royal Ludo Board Outer Gold Rim */}
        <polygon
          points={boardOuterFrame}
          fill="#2d1058"
          stroke="url(#rlGoldFrame)"
          strokeWidth="7"
          strokeLinejoin="round"
        />
        <polygon
          points={buildQuadPoints(0, 0, 15, 15)}
          fill="#fdf8ee"
          stroke="#92400e"
          strokeWidth="3"
        />

        {/* 4 Corner Yards */}
        <polygon points={buildQuadPoints(0, 0, 6, 6)} fill="#b91c1c" stroke="#7f1d1d" strokeWidth="3" />
        <polygon points={buildQuadPoints(0.85, 0.85, 5.15, 5.15)} fill="#fef2f2" stroke="#f59e0b" strokeWidth="2.5" />

        <polygon points={buildQuadPoints(0, 9, 6, 15)} fill="#15803d" stroke="#14532d" strokeWidth="3" />
        <polygon points={buildQuadPoints(0.85, 9.85, 5.15, 14.15)} fill="#f0fdf4" stroke="#f59e0b" strokeWidth="2.5" />

        <polygon points={buildQuadPoints(9, 0, 15, 6)} fill="#ca8a04" stroke="#713f12" strokeWidth="3" />
        <polygon points={buildQuadPoints(9.85, 0.85, 14.15, 5.15)} fill="#fefce8" stroke="#f59e0b" strokeWidth="2.5" />

        <polygon points={buildQuadPoints(9, 9, 15, 15)} fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="3" />
        <polygon points={buildQuadPoints(9.85, 9.85, 14.15, 14.15)} fill="#eff6ff" stroke="#f59e0b" strokeWidth="2.5" />

        {/* 52 Outer Track + Home Stretch Cells */}
        {boardCells.map((cell) => (
          <polygon
            key={cell.key}
            points={cell.points}
            fill={cell.fill}
            stroke="#c9b48c"
            strokeWidth="1.5"
          />
        ))}

        {/* Safe Star Markers */}
        {[
          [6, 1], [2, 6], [1, 8], [6, 12],
          [8, 13], [12, 8], [13, 6], [8, 2],
        ].map(([r, c], i) => {
          const pos = projectBoardCell(r, c);
          return (
            <text
              key={i}
              x={pos.xPct * 9}
              y={pos.yPct * 16 + 5}
              textAnchor="middle"
              fontSize="16"
              fill="#b45309"
              opacity="0.72"
            >
              ★
            </text>
          );
        })}

        {/* Center Crown Home Triangles */}
        <polygon
          points={`${cTL[0]},${cTL[1]} ${cBL[0]},${cBL[1]} ${centerCenter[0]},${centerCenter[1]}`}
          fill="#dc2626"
          stroke="#fde68a"
          strokeWidth="2"
        />
        <polygon
          points={`${cTL[0]},${cTL[1]} ${cTR[0]},${cTR[1]} ${centerCenter[0]},${centerCenter[1]}`}
          fill="#16a34a"
          stroke="#fde68a"
          strokeWidth="2"
        />
        <polygon
          points={`${cTR[0]},${cTR[1]} ${cBR[0]},${cBR[1]} ${centerCenter[0]},${centerCenter[1]}`}
          fill="#2563eb"
          stroke="#fde68a"
          strokeWidth="2"
        />
        <polygon
          points={`${cBL[0]},${cBL[1]} ${cBR[0]},${cBR[1]} ${centerCenter[0]},${centerCenter[1]}`}
          fill="#eab308"
          stroke="#fde68a"
          strokeWidth="2"
        />
        <circle
          cx={centerCenter[0]}
          cy={centerCenter[1]}
          r={16}
          fill="#fef08a"
          stroke="#92400e"
          strokeWidth="2.5"
        />

        {/* Golden Dice Pedestal at x=85%, y=79.2% */}
        <ellipse cx={85 * 9} cy={82.4 * 16} rx={58} ry={20} fill="url(#rlPedestal)" stroke="#fef08a" strokeWidth="2.5" />
        <ellipse cx={85 * 9} cy={81.2 * 16} rx={44} ry={13} fill="#451a03" fillOpacity="0.6" stroke="#fde047" strokeWidth="1.5" />
      </svg>
    </div>
  );
};

function getGlobalTrackIndex(color: LudoColor, step: number): number | null {
  if (step < 1 || step > 51) return null;
  return (START_OFFSET[color] + (step - 1)) % 52;
}

function getPawnBoardCoord(color: LudoColor, step: number, pawnIdx: number): readonly [number, number] {
  if (step <= 0) {
    return BASE_YARD_COORDS[color][pawnIdx] || BASE_YARD_COORDS[color][0];
  }
  if (step <= 51) {
    const gIdx = getGlobalTrackIndex(color, step)!;
    return OUTER_TRACK[gIdx];
  }
  if (step <= 56) {
    return HOME_STRETCH_COORDS[color][step - 52];
  }
  return HOME_FINISH_COORD[color];
}

function isMoveLegal(step: number, roll: number): boolean {
  if (step >= 57) return false;
  if (step === 0) return roll === 6;
  return step + roll <= 57;
}

const DEFAULT_CHAT_SEED: RoyalChatEntry[] = [
  { id: 'seed-1', sender: 'Vikram_01', avatar: PRESET_AVATAR_DATA_URIS[1], text: 'Chalo 6 aa gaya!', kind: 'chat' },
  { id: 'seed-2', sender: 'Pooja_Sharma', avatar: PRESET_AVATAR_DATA_URIS[0], text: 'Nice move! 👍', kind: 'chat' },
  { id: 'seed-3', sender: 'Rohan', avatar: PRESET_AVATAR_DATA_URIS[3], text: 'sent 🎁 Rose', kind: 'gift' },
];

const QUICK_REACTIONS = ['🎲', '🔥', '👑', '👏', '😂', '💎', '🌹', '🥳'];

const DicePipFallbackBadge: React.FC<{ value: number; isRolling: boolean }> = ({ value, isRolling }) => {
  const pipPositions: Record<number, number[]> = {
    1: [4],
    2: [2, 6],
    3: [2, 4, 6],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const activePips = new Set(pipPositions[value] || [4]);

  return (
    <div
      className={`w-10 h-10 rounded-xl p-1.5 grid grid-cols-3 grid-rows-3 place-items-center border-2 border-[#fef08a] shadow-[0_6px_14px_rgba(0,0,0,0.65),inset_0_2px_4px_rgba(255,255,255,0.75)] will-change-transform ${
        isRolling ? 'animate-[ludoDiceRollSmooth_0.55s_linear_infinite]' : ''
      }`}
      style={{
        background: 'linear-gradient(145deg, #fef08a 0%, #f59e0b 48%, #b45309 100%)',
      }}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`w-1.5 h-1.5 rounded-full ${
            activePips.has(idx)
              ? 'bg-[#1e3a8a] shadow-[inset_0_1px_2px_rgba(0,0,0,0.85),0_0.5px_0_rgba(255,255,255,0.65)]'
              : 'opacity-0'
          }`}
        />
      ))}
    </div>
  );
};

const DicePipFace: React.FC<{ value: number; isRolling: boolean }> = ({ value, isRolling }) => {
  if (isRolling) {
    return (
      <div className="w-11 h-11 flex items-center justify-center will-change-transform animate-[ludoDiceRollSmooth_0.55s_linear_infinite]">
        <SafeAssetImage
          src="/assets/ludo/dice_roll.png"
          alt="Rolling dice"
          className="w-11 h-11 object-contain"
          fallbackNode={<DicePipFallbackBadge value={value} isRolling={false} />}
        />
      </div>
    );
  }
  if (value === 6) {
    return (
      <SafeAssetImage
        src="/assets/ludo/dice_6.png"
        alt="Dice 6"
        className="w-12 h-12 object-contain drop-shadow-[0_6px_14px_rgba(250,204,21,0.8)]"
        fallbackNode={<DicePipFallbackBadge value={6} isRolling={false} />}
      />
    );
  }
  if (value === 3) {
    return (
      <SafeAssetImage
        src="/assets/ludo/dice_3.png"
        alt="Dice 3"
        className="w-11 h-11 object-contain drop-shadow-[0_6px_12px_rgba(250,204,21,0.7)]"
        fallbackNode={<DicePipFallbackBadge value={3} isRolling={false} />}
      />
    );
  }
  if (value === 2) {
    return (
      <SafeAssetImage
        src="/assets/ludo/dice_2.png"
        alt="Dice 2"
        className="w-11 h-11 object-contain drop-shadow-[0_6px_12px_rgba(250,204,21,0.7)]"
        fallbackNode={<DicePipFallbackBadge value={2} isRolling={false} />}
      />
    );
  }
  if (value === 1) {
    return (
      <SafeAssetImage
        src="/assets/ludo/dice_1.png"
        alt="Dice 1"
        className="w-11 h-11 object-contain drop-shadow-[0_6px_12px_rgba(250,204,21,0.7)]"
        fallbackNode={<DicePipFallbackBadge value={1} isRolling={false} />}
      />
    );
  }

  const pipPositions: Record<number, number[]> = {
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
  };
  const activePips = new Set(pipPositions[value] || [4]);

  return (
    <div
      className="w-10 h-10 rounded-xl p-1.5 grid grid-cols-3 grid-rows-3 place-items-center border-2 border-[#fef08a] shadow-[0_6px_14px_rgba(0,0,0,0.65),inset_0_2px_4px_rgba(255,255,255,0.75)]"
      style={{
        background: 'linear-gradient(145deg, #fef08a 0%, #f59e0b 48%, #b45309 100%)',
      }}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`w-1.5 h-1.5 rounded-full ${
            activePips.has(idx)
              ? 'bg-[#1e3a8a] shadow-[inset_0_1px_2px_rgba(0,0,0,0.85),0_0.5px_0_rgba(255,255,255,0.65)]'
              : 'opacity-0'
          }`}
        />
      ))}
    </div>
  );
};

export const RoyalLudoScreen: React.FC<RoyalLudoScreenProps> = ({
  onClose,
  onCloseForAll,
  liveSession: externalLiveSession,
  roomIdOverride,
  isRoomHost = false,
  isRoomAdmin = false,
  isSecondaryOverlayOpen = false,
  onOpenGiftModal,
  isSpeakerMuted: externalSpeakerMuted,
  onToggleSpeaker,
  isMicMuted: externalMicMuted,
  onToggleMic,
}) => {
  const {
    user,
    activeRoom,
    mySeatIndex,
    takeSeat,
    leaveSeat,
    isMicOn,
    isSpeakerOn,
    toggleMic,
    toggleSpeaker,
    roomMessages,
    sendRoomMessage,
    spendCoins,
    awardGameWin,
    showToast,
  } = useApp();
  const localSoundLevel = useLocalVoiceLevel(true);
  const remoteVoiceStates = useAllRemoteVoiceStates(true);

  const effectiveRoomId = roomIdOverride || activeRoom?.id || '';
  const effectiveMicMuted = externalMicMuted !== undefined ? externalMicMuted : !isMicOn;
  const effectiveSpeakerMuted = externalSpeakerMuted !== undefined ? externalSpeakerMuted : !isSpeakerOn;

  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [autoRollEnabled, setAutoRollEnabled] = useState(true);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showEmojiTray, setShowEmojiTray] = useState(false);
  const [showQuickGiftModal, setShowQuickGiftModal] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [floatingEmoji, setFloatingEmoji] = useState<string | null>(null);

  const [internalLiveSession, setInternalLiveSession] = useState<RoyalLudoLiveSession | null>(null);
  const activeSession = externalLiveSession !== undefined ? externalLiveSession : internalLiveSession;

  const [matchStatus, setMatchStatus] = useState<LudoMatchStatus>(activeSession?.status || 'lobby');
  const [gameMode, setGameMode] = useState<LudoGameMode>(activeSession?.gameMode || 'free');
  const [matchFormat, setMatchFormat] = useState<LudoMatchFormat>(activeSession?.matchFormat || '2v2');
  const [entryStake, setEntryStake] = useState<number>(activeSession?.stake ?? 0);
  const [prizePot, setPrizePot] = useState<number>(activeSession?.prizePot ?? 0);
  const spectatorsCount = useMemo(() => Math.max(1, activeRoom?.onlineCount || 1), [activeRoom?.onlineCount]);
  const [activeTurn, setActiveTurn] = useState<LudoColor>(activeSession?.activeTurn || 'blue');
  const [turnStep, setTurnStep] = useState<TurnStep>('roll');
  const [diceValue, setDiceValue] = useState<number>(activeSession?.diceValue || 6);
  const [isRollingDice, setIsRollingDice] = useState<boolean>(false);
  const [turnTimer, setTurnTimer] = useState<number>(12);
  const [winnerColor, setWinnerColor] = useState<LudoColor | null>(activeSession?.winnerColor || null);
  const [winnerTeam, setWinnerTeam] = useState<LudoTeam | null>(activeSession?.winnerTeam || null);
  const [ludoFeed, setLudoFeed] = useState<RoyalChatEntry[]>(DEFAULT_CHAT_SEED);
  const [isSeatActionPending, setIsSeatActionPending] = useState(false);
  const [isConfigPending, setIsConfigPending] = useState(false);

  const seatSlotToPlayer = useCallback(
    (slot: LudoSeatSlot | undefined, color: LudoColor, fallbackBet = 0): LudoPlayerState => {
      if (!slot) {
        return {
          color,
          occupantType: 'empty',
          userId: '',
          name: 'Open Seat',
          avatar: '',
          vipLevel: 1,
          bet: fallbackBet,
          isHuman: false,
          isMuted: false,
          pawns: [0, 0, 0, 0],
        };
      }
      const isSelf = slot.occupantType === 'human' && slot.userId === user?.id;
      return {
        color,
        occupantType: slot.occupantType,
        userId: slot.userId || '',
        uniqueId: slot.uniqueId,
        name: slot.name || 'Player',
        avatar: slot.avatar || DEFAULT_AVATAR_DATA_URI,
        vipLevel: Math.max(1, slot.vipLevel || 1),
        bet: typeof slot.bet === 'number' ? slot.bet : fallbackBet,
        isHuman: slot.occupantType === 'human',
        isMuted: isSelf ? effectiveMicMuted : Boolean(slot.isMuted),
        pawns: Array.isArray(slot.pawns) && slot.pawns.length === 4 ? slot.pawns : [0, 0, 0, 0],
      };
    },
    [effectiveMicMuted, user?.id]
  );

  const buildPlayersFromSession = useCallback(
    (session: RoyalLudoLiveSession | null | undefined): Record<LudoColor, LudoPlayerState> => {
      const stakeVal = session?.gameMode === 'diamond' ? session.stake || 0 : 0;
      if (!session?.seats) {
        return {
          red: seatSlotToPlayer(createEmptySeat('red', stakeVal), 'red', stakeVal),
          green: seatSlotToPlayer(createEmptySeat('green', stakeVal), 'green', stakeVal),
          yellow: seatSlotToPlayer(createEmptySeat('yellow', stakeVal), 'yellow', stakeVal),
          blue: seatSlotToPlayer(
            user?.id ? createHumanSeat('blue', user, stakeVal) : createEmptySeat('blue', stakeVal),
            'blue',
            stakeVal
          ),
        };
      }
      return {
        red: seatSlotToPlayer(session.seats.red, 'red', stakeVal),
        green: seatSlotToPlayer(session.seats.green, 'green', stakeVal),
        yellow: seatSlotToPlayer(session.seats.yellow, 'yellow', stakeVal),
        blue: seatSlotToPlayer(session.seats.blue, 'blue', stakeVal),
      };
    },
    [seatSlotToPlayer, user]
  );

  const [players, setPlayers] = useState<Record<LudoColor, LudoPlayerState>>(() =>
    buildPlayersFromSession(activeSession)
  );

  const playersRef = useRef(players);
  const activeTurnRef = useRef(activeTurn);
  const turnStepRef = useRef(turnStep);
  const diceValueRef = useRef(diceValue);
  const winnerColorRef = useRef(winnerColor);
  const matchStatusRef = useRef(matchStatus);
  const gameModeRef = useRef(gameMode);
  const matchFormatRef = useRef(matchFormat);
  const entryStakeRef = useRef(entryStake);
  const sfxRef = useRef(sfxEnabled);
  const activeSessionRef = useRef(activeSession);
  const botTimeoutRef = useRef<number | null>(null);
  const isAnimatingPawnRef = useRef(false);
  const stepTimeoutsRef = useRef<number[]>([]);
  const lastHandledMoveIdRef = useRef<string>('');
  const lastHandledDiceEventRef = useRef<string>('');
  const lastHandledBroadcastIdRef = useRef<string>('');
  const lastTurnSeqRef = useRef<number>(0);
  const lastChargedMatchRef = useRef<string>('');
  const lastAwardedSessionRef = useRef<string>('');
  const remoteDiceTimeoutRef = useRef<number | null>(null);
  const mountTimeMsRef = useRef<number>(Date.now());
  const pendingPostAnimRef = useRef<{
    players: Record<LudoColor, LudoPlayerState>;
    activeTurn: LudoColor;
    turnStep: TurnStep;
    diceValue: number;
    status: LudoMatchStatus;
    winnerColor: LudoColor | null;
    winnerTeam: LudoTeam | null;
  } | null>(null);
  const [steppingPawn, setSteppingPawn] = useState<{
    color: LudoColor;
    pawnIdx: number;
    currentStep: number;
    hopPulse: boolean;
    stepMs: number;
    isYardExit: boolean;
    prePlayers: Record<LudoColor, LudoPlayerState>;
  } | null>(null);

  playersRef.current = players;
  activeTurnRef.current = activeTurn;
  turnStepRef.current = turnStep;
  diceValueRef.current = diceValue;
  winnerColorRef.current = winnerColor;
  matchStatusRef.current = matchStatus;
  gameModeRef.current = gameMode;
  matchFormatRef.current = matchFormat;
  entryStakeRef.current = entryStake;
  sfxRef.current = sfxEnabled;
  activeSessionRef.current = activeSession;

  const clearStepTimeouts = useCallback(() => {
    stepTimeoutsRef.current.forEach((tid) => window.clearTimeout(tid));
    stepTimeoutsRef.current = [];
    isAnimatingPawnRef.current = false;
    pendingPostAnimRef.current = null;
    setSteppingPawn(null);
  }, []);

  useEffect(() => {
    preloadChatzoAssets(ROYAL_LUDO_PRELOAD_ASSETS).catch(() => {});
    return () => {
      clearStepTimeouts();
      if (remoteDiceTimeoutRef.current) {
        window.clearTimeout(remoteDiceTimeoutRef.current);
      }
    };
  }, [clearStepTimeouts]);

  // Self-subscribe if opened standalone without external liveSession prop
  useEffect(() => {
    if (externalLiveSession !== undefined || !effectiveRoomId) return;
    let cancelled = false;
    const unsub = subscribeRoomLudoSession(effectiveRoomId, (sess) => {
      if (!cancelled) setInternalLiveSession(sess);
    });
    openOrJoinRoomLudoSession(effectiveRoomId, user || { id: 'guest', name: 'Guest' }).catch(() => {});
    return () => {
      cancelled = true;
      unsub();
    };
  }, [effectiveRoomId, externalLiveSession, user]);

  // Keep local self avatar/mic synced on whichever seat the user holds
  useEffect(() => {
    if (!user?.id) return;
    setPlayers((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const c of LUDO_TURN_ORDER) {
        if (next[c].occupantType === 'human' && next[c].userId === user.id) {
          const desiredName = user.name?.trim() ? user.name.trim().split(' ')[0] : next[c].name;
          const desiredAvatar = user.avatar || next[c].avatar;
          const desiredVip = Math.max(1, user.vipLevel || next[c].vipLevel);
          if (
            next[c].name !== desiredName ||
            next[c].avatar !== desiredAvatar ||
            next[c].vipLevel !== desiredVip ||
            next[c].isMuted !== effectiveMicMuted
          ) {
            next[c] = {
              ...next[c],
              name: desiredName,
              avatar: desiredAvatar,
              vipLevel: desiredVip,
              isMuted: effectiveMicMuted,
            };
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
  }, [user?.id, user?.name, user?.avatar, user?.vipLevel, effectiveMicMuted]);

  const playSound = useCallback((kind: 'click' | 'dice' | 'move' | 'win') => {
    if (!sfxRef.current) return;
    if (kind === 'click') soundEngine.playClick();
    else if (kind === 'dice') soundEngine.playSuccess();
    else if (kind === 'move') soundEngine.playClick();
    else soundEngine.playMegaWinFanfare();
  }, []);

  const pushFeed = useCallback((entry: Omit<RoyalChatEntry, 'id'>) => {
    setLudoFeed((prev) => [
      ...prev.slice(-18),
      { ...entry, id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
    ]);
  }, []);

  const playersToSeatsPayload = useCallback(
    (source: Record<LudoColor, LudoPlayerState>): Record<LudoColor, LudoSeatSlot> => {
      const toSlot = (p: LudoPlayerState): LudoSeatSlot => ({
        color: p.color,
        team: getLudoTeam(p.color),
        occupantType: p.occupantType,
        userId: p.userId,
        uniqueId: p.uniqueId || '',
        name: p.name,
        avatar: p.avatar,
        vipLevel: p.vipLevel,
        bet: p.bet,
        isMuted: p.isMuted,
        pawns: p.pawns,
      });
      return {
        red: toSlot(source.red),
        green: toSlot(source.green),
        yellow: toSlot(source.yellow),
        blue: toSlot(source.blue),
      };
    },
    []
  );

  const runBoxToBoxAnimation = useCallback(
    (params: {
      color: LudoColor;
      pawnIdx: number;
      fromStep: number;
      toStep: number;
      prePlayers: Record<LudoColor, LudoPlayerState>;
      postState: {
        players: Record<LudoColor, LudoPlayerState>;
        activeTurn: LudoColor;
        turnStep: TurnStep;
        diceValue: number;
        status: LudoMatchStatus;
        winnerColor: LudoColor | null;
        winnerTeam: LudoTeam | null;
      };
      onLand?: () => void;
    }) => {
      const { color, pawnIdx, fromStep, toStep, prePlayers, postState, onLand } = params;
      const stepSequence: number[] =
        fromStep === 0
          ? [1]
          : Array.from(
              { length: Math.max(1, toStep - fromStep) },
              (_, i) => fromStep + i + 1
            );

      const isYardExit = fromStep === 0;
      const stepMs = isYardExit ? 250 : 225;
      const halfMs = Math.round(stepMs / 2);

      // Ensure starting box matches pre-move coordinate before gliding
      const normalizedPre: Record<LudoColor, LudoPlayerState> = {
        ...prePlayers,
        [color]: {
          ...prePlayers[color],
          pawns: prePlayers[color].pawns.map((p, idx) => (idx === pawnIdx ? fromStep : p)),
        },
      };

      clearStepTimeouts();
      isAnimatingPawnRef.current = true;
      pendingPostAnimRef.current = postState;
      setTurnStep('animating');
      turnStepRef.current = 'animating';
      setSteppingPawn({
        color,
        pawnIdx,
        currentStep: fromStep,
        hopPulse: false,
        stepMs,
        isYardExit,
        prePlayers: normalizedPre,
      });

      const startLeadMs = 16;
      stepSequence.forEach((nextStepVal, idx) => {
        const hopTid = window.setTimeout(() => {
          playSound('move');
          setSteppingPawn((curr) =>
            curr
              ? {
                  ...curr,
                  currentStep: nextStepVal,
                  hopPulse: true,
                }
              : null
          );
          const settleTid = window.setTimeout(() => {
            setSteppingPawn((curr) => (curr ? { ...curr, hopPulse: false } : null));
          }, halfMs);
          stepTimeoutsRef.current.push(settleTid);
        }, startLeadMs + idx * stepMs);
        stepTimeoutsRef.current.push(hopTid);
      });

      const finishTid = window.setTimeout(() => {
        const latestPending = pendingPostAnimRef.current || postState;
        pendingPostAnimRef.current = null;
        isAnimatingPawnRef.current = false;
        setSteppingPawn(null);
        stepTimeoutsRef.current = [];
        setPlayers(latestPending.players);
        setActiveTurn(latestPending.activeTurn);
        setTurnStep(latestPending.turnStep);
        setDiceValue(latestPending.diceValue);
        setMatchStatus(latestPending.status);
        setWinnerColor(latestPending.winnerColor);
        setWinnerTeam(latestPending.winnerTeam);
        setTurnTimer(12);
        onLand?.();
      }, startLeadMs + stepSequence.length * stepMs + 24);
      stepTimeoutsRef.current.push(finishTid);
    },
    [clearStepTimeouts, playSound]
  );

  // Sync incoming Firestore live session -> atomic Diamond stake/payout claims, live dice/broadcast replay, & pawn hops
  useEffect(() => {
    if (!activeSession) return;

    const incomingMode: LudoGameMode = activeSession.gameMode === 'diamond' ? 'diamond' : 'free';
    const incomingFormat: LudoMatchFormat = activeSession.matchFormat === '1v1' ? '1v1' : '2v2';
    const incomingStake = incomingMode === 'diamond' ? Math.max(0, activeSession.stake || 0) : 0;
    const incomingPot = calculateLudoPrizePot(incomingMode, incomingFormat, incomingStake);
    const allowedColors = getAllowedColorsForFormat(incomingFormat);
    const incomingPlayers = buildPlayersFromSession(activeSession);

    setGameMode(incomingMode);
    setMatchFormat(incomingFormat);
    setEntryStake(incomingStake);
    setPrizePot(incomingPot);

    const matchKey = activeSession.matchId || activeSession.sessionId;
    const isFreshRemoteEvent = Boolean(
      activeSession.updatedAtMs && activeSession.updatedAtMs >= mountTimeMsRef.current - 3000
    );

    // 1. Atomic Diamond Mode Stake Deduction on Match Start (strictly 0 deduction in Free Mode)
    if (
      activeSession.status === 'playing' &&
      incomingMode === 'diamond' &&
      incomingStake > 0 &&
      user?.id &&
      lastChargedMatchRef.current !== matchKey &&
      !(activeSession.stakeChargedUids || []).includes(user.id)
    ) {
      const isSeatedHuman = allowedColors.some(
        (c) =>
          activeSession.seats?.[c]?.occupantType === 'human' &&
          activeSession.seats?.[c]?.userId === user.id
      );
      if (isSeatedHuman) {
        lastChargedMatchRef.current = matchKey;
        if (effectiveRoomId) {
          runExclusiveWalletAction(
            `royal_ludo_stake:${effectiveRoomId}:${matchKey}:${user.id}`,
            async () => {
              const res = await claimLudoStakeCharge(effectiveRoomId, matchKey, user.id);
              if (res.shouldDeduct && res.amount > 0) {
                const ok = spendCoins(
                  res.amount,
                  `Royal Ludo ${res.matchFormat.toUpperCase()} Diamond Stake`
                );
                if (ok) {
                  showToast(
                    `💎 -${res.amount.toLocaleString()} Diamond stake locked for ${res.matchFormat.toUpperCase()}!`,
                    'info'
                  );
                }
              }
            },
            { cooldownMs: 120 }
          ).catch(() => {});
        } else {
          runExclusiveWalletAction(
            `royal_ludo_local_stake:${matchKey}:${user.id}`,
            () => {
              spendCoins(incomingStake, `Royal Ludo ${incomingFormat.toUpperCase()} Diamond Stake`);
            },
            { cooldownMs: 120 }
          ).catch(() => {});
        }
      }
    }

    // 2. Atomic Winner / 50-50 Team Payout Settlement (strictly 0 payout in Free Mode)
    if (
      activeSession.status === 'finished' &&
      (activeSession.winnerColor || activeSession.winnerTeam) &&
      lastAwardedSessionRef.current !== `${matchKey}_${activeSession.turnSeq}`
    ) {
      lastAwardedSessionRef.current = `${matchKey}_${activeSession.turnSeq}`;
      playSound('win');
      confetti({ particleCount: 120, spread: 85, origin: { y: 0.45 } });

      if (incomingMode === 'free' || incomingPot <= 0) {
        // Free Mode: strictly 0 diamond credit
        const winTeam: LudoTeam | null =
          incomingFormat === '2v2'
            ? activeSession.winnerTeam ||
              (activeSession.winnerColor ? getLudoTeam(activeSession.winnerColor) : 'A')
            : null;
        const userWonFree = Boolean(
          user?.id &&
            (incomingFormat === '2v2' && winTeam
              ? getTeamColors(winTeam).some(
                  (c) =>
                    activeSession.seats?.[c]?.occupantType === 'human' &&
                    activeSession.seats?.[c]?.userId === user.id
                )
              : activeSession.winnerColor &&
                activeSession.seats?.[activeSession.winnerColor]?.occupantType === 'human' &&
                activeSession.seats?.[activeSession.winnerColor]?.userId === user.id)
        );
        if (userWonFree) {
          showToast(
            winTeam
              ? `👑 Team ${winTeam} Wins! Free 2v2 Match Complete (0 💎)`
              : '👑 Royal 1v1 Victory! Free Match Complete (0 💎)',
            'success'
          );
        }
      } else if (user?.id && !(activeSession.payoutCreditedUids || []).includes(user.id)) {
        // Diamond Mode: atomic exact-once credit (100% pot in 1v1, 50/50 split in 2v2)
        if (effectiveRoomId) {
          runExclusiveWalletAction(
            `royal_ludo_payout:${effectiveRoomId}:${matchKey}:${user.id}`,
            async () => {
              const res = await claimLudoWinPayout(effectiveRoomId, matchKey, user.id);
              if (res.shouldCredit && res.amount > 0) {
                const label =
                  res.matchFormat === '2v2'
                    ? `Royal Ludo 2v2 Team ${res.winnerTeam || ''} Victory (50% Pot)`
                    : 'Royal Ludo 1v1 Diamond Victory (100% Pot)';
                awardGameWin(res.amount, label);
                showToast(
                  res.matchFormat === '2v2'
                    ? `👑 Team ${res.winnerTeam || ''} Wins! +${res.amount.toLocaleString()} 💎 (50% Pot) credited!`
                    : `👑 Royal 1v1 Victory! +${res.amount.toLocaleString()} 💎 (100% Pot) credited!`,
                  'success'
                );
              }
            },
            { cooldownMs: 120 }
          ).catch(() => {});
        }
      }
    }

    // 3. Broadcast Room-Wide Live Events (Auto-start, Joins, Captures, Winners) to feed
    const bc = activeSession.lastBroadcast;
    if (bc?.id && bc.id !== lastHandledBroadcastIdRef.current && isFreshRemoteEvent) {
      lastHandledBroadcastIdRef.current = bc.id;
      pushFeed({
        sender: bc.actorName || 'Table',
        avatar: bc.actorAvatar || DEFAULT_AVATAR_DATA_URI,
        text: bc.text,
        kind: bc.kind === 'winner' ? 'gift' : 'system',
      });
    } else if (bc?.id) {
      lastHandledBroadcastIdRef.current = bc.id;
    }

    // 4. Broadcast Remote Dice Rolls to all room users in real time
    const remoteDice = activeSession.lastDiceEvent;
    if (
      remoteDice?.eventId &&
      remoteDice.eventId !== lastHandledDiceEventRef.current &&
      remoteDice.actorUid !== (user?.id || 'guest') &&
      isFreshRemoteEvent
    ) {
      lastHandledDiceEventRef.current = remoteDice.eventId;
      playSound('dice');
      setIsRollingDice(true);
      if (remoteDiceTimeoutRef.current) window.clearTimeout(remoteDiceTimeoutRef.current);
      remoteDiceTimeoutRef.current = window.setTimeout(() => {
        setDiceValue(remoteDice.rollVal);
        setIsRollingDice(false);
      }, 220);
      pushFeed({
        sender: remoteDice.playerName || 'Player',
        avatar: remoteDice.playerAvatar || DEFAULT_AVATAR_DATA_URI,
        text: `rolled a ${remoteDice.rollVal}! 🎲`,
        kind: 'chat',
      });
    } else if (remoteDice?.eventId) {
      lastHandledDiceEventRef.current = remoteDice.eventId;
    }

    const nextPostState = {
      players: incomingPlayers,
      activeTurn: activeSession.activeTurn || ('blue' as LudoColor),
      turnStep: activeSession.turnStep || ('roll' as TurnStep),
      diceValue: typeof activeSession.diceValue === 'number' ? activeSession.diceValue : 6,
      status: activeSession.status || ('lobby' as LudoMatchStatus),
      winnerColor: activeSession.winnerColor || null,
      winnerTeam: activeSession.winnerTeam || null,
    };

    const remoteMove = activeSession.lastMove;
    const isNewRemoteMove = Boolean(
      remoteMove?.moveId &&
        remoteMove.moveId !== lastHandledMoveIdRef.current &&
        remoteMove.actorUid !== (user?.id || 'guest') &&
        isFreshRemoteEvent
    );

    if (isNewRemoteMove && remoteMove) {
      lastHandledMoveIdRef.current = remoteMove.moveId;
      setDiceValue(remoteMove.rollVal);
      runBoxToBoxAnimation({
        color: remoteMove.color,
        pawnIdx: remoteMove.pawnIdx,
        fromStep: remoteMove.fromStep,
        toStep: remoteMove.toStep,
        prePlayers: isAnimatingPawnRef.current
          ? pendingPostAnimRef.current?.players || playersRef.current
          : playersRef.current,
        postState: nextPostState,
        onLand: () => {
          const mover = incomingPlayers[remoteMove.color];
          if (remoteMove.capturedName) {
            pushFeed({
              sender: remoteMove.actorName || mover?.name || 'Player',
              avatar: mover?.avatar || DEFAULT_AVATAR_DATA_URI,
              text: `captured ${remoteMove.capturedName}'s token! 💥`,
              kind: 'system',
            });
          } else if (remoteMove.reachedHome) {
            pushFeed({
              sender: remoteMove.actorName || mover?.name || 'Player',
              avatar: mover?.avatar || DEFAULT_AVATAR_DATA_URI,
              text: 'reached Crown Home! ⭐',
              kind: 'gift',
            });
          }
        },
      });
      return;
    }

    if (remoteMove?.moveId) {
      lastHandledMoveIdRef.current = remoteMove.moveId;
    }

    if (isAnimatingPawnRef.current) {
      pendingPostAnimRef.current = nextPostState;
      return;
    }

    setPlayers(incomingPlayers);
    setMatchStatus(nextPostState.status);
    setWinnerColor(nextPostState.winnerColor);
    setWinnerTeam(nextPostState.winnerTeam);
    setActiveTurn(nextPostState.activeTurn);
    setDiceValue(nextPostState.diceValue);
    setTurnStep(nextPostState.turnStep);
    if (activeSession.turnSeq && activeSession.turnSeq !== lastTurnSeqRef.current) {
      lastTurnSeqRef.current = activeSession.turnSeq;
      setTurnTimer(12);
    }
  }, [
    activeSession,
    awardGameWin,
    buildPlayersFromSession,
    effectiveRoomId,
    playSound,
    pushFeed,
    runBoxToBoxAnimation,
    showToast,
    spendCoins,
    user?.id,
  ]);

  const combinedMessages = useMemo(() => {
    const roomConverted: RoyalChatEntry[] = (roomMessages || [])
      .filter((m) => m.type === 'chat' || m.type === 'gift')
      .slice(-3)
      .map((m) => ({
        id: `rm-${m.id}`,
        sender: m.userName || 'Guest',
        avatar: m.userAvatar || DEFAULT_AVATAR_DATA_URI,
        text:
          m.text ||
          (m.giftDetails ? `sent ${m.giftDetails.giftIcon || '🎁'} ${m.giftDetails.giftName}` : ''),
        kind: m.type === 'gift' ? 'gift' : 'chat',
      }));
    return [...ludoFeed, ...roomConverted].slice(-3);
  }, [ludoFeed, roomMessages]);

  const allowedFormatColors = useMemo(
    () => getAllowedColorsForFormat(matchFormat),
    [matchFormat]
  );

  const expectedPlayerCount = useMemo(
    () => getExpectedPlayerCount(matchFormat),
    [matchFormat]
  );

  const getNextOccupiedColor = useCallback(
    (fromColor: LudoColor, sourcePlayers: Record<LudoColor, LudoPlayerState>): LudoColor => {
      const allowed = getAllowedColorsForFormat(matchFormatRef.current);
      const idx = TURN_ORDER.indexOf(fromColor);
      // Prefer an occupied seat in the active format that still has unfinished pawns (< 57)
      for (let offset = 1; offset <= TURN_ORDER.length; offset++) {
        const candidate = TURN_ORDER[(idx + offset) % TURN_ORDER.length];
        if (!allowed.includes(candidate)) continue;
        const slot = sourcePlayers[candidate];
        if (slot?.occupantType !== 'empty' && slot.pawns.some((p) => p < 57)) {
          return candidate;
        }
      }
      for (let offset = 1; offset <= TURN_ORDER.length; offset++) {
        const candidate = TURN_ORDER[(idx + offset) % TURN_ORDER.length];
        if (allowed.includes(candidate) && sourcePlayers[candidate]?.occupantType !== 'empty') {
          return candidate;
        }
      }
      return fromColor;
    },
    []
  );

  const advanceTurn = useCallback(
    (fromColor: LudoColor, overridePlayers?: Record<LudoColor, LudoPlayerState>) => {
      const nextColor = getNextOccupiedColor(fromColor, overridePlayers || playersRef.current);
      setActiveTurn(nextColor);
      setTurnStep('roll');
      setTurnTimer(12);
      return nextColor;
    },
    [getNextOccupiedColor]
  );

  const isMasterAdmin = useMemo(
    () =>
      String(user?.uniqueId || '').trim() === '78350001' ||
      String(user?.id || '').trim() === '78350001' ||
      Boolean(user?.isOfficialAdmin || user?.role === 'superadmin' || user?.role === 'chatzo_official_admin'),
    [user?.id, user?.isOfficialAdmin, user?.role, user?.uniqueId]
  );

  // Strictly ONE client (the Ludo session host) executes bot turns so bots never double-roll
  const isLudoTableHost = useMemo(() => {
    const hostUid = activeSession?.hostUid;
    if (!hostUid) return true;
    return hostUid === user?.id;
  }, [activeSession?.hostUid, user?.id]);

  const canManageLudoRoom = useMemo(
    () => Boolean(isLudoTableHost || isRoomHost || isRoomAdmin || isMasterAdmin),
    [isLudoTableHost, isMasterAdmin, isRoomAdmin, isRoomHost]
  );

  const humanSeatedCount = useMemo(
    () => allowedFormatColors.filter((c) => players[c]?.occupantType === 'human').length,
    [allowedFormatColors, players]
  );

  const isMySeatPresent = useMemo(
    () =>
      allowedFormatColors.some(
        (c) => players[c]?.occupantType === 'human' && players[c]?.userId === user?.id
      ),
    [allowedFormatColors, players, user?.id]
  );

  const canConfigureLobby = matchStatus === 'lobby' && (isLudoTableHost || isMySeatPresent);

  const isMyTurn = useMemo(() => {
    const active = players[activeTurn];
    return (
      matchStatus === 'playing' &&
      !winnerColor &&
      !steppingPawn &&
      active?.occupantType === 'human' &&
      active.userId === user?.id
    );
  }, [activeTurn, matchStatus, players, steppingPawn, user?.id, winnerColor]);

  const playableBalance = Math.max(0, Number(user?.diamonds) || 0);

  const handleUpdateLobbyConfig = useCallback(
    async (patch: { gameMode?: LudoGameMode; matchFormat?: LudoMatchFormat; stake?: number }) => {
      if (isConfigPending || matchStatusRef.current !== 'lobby') return;
      playSound('click');

      const nextMode = patch.gameMode ?? gameModeRef.current;
      const nextFormat = patch.matchFormat ?? matchFormatRef.current;
      const nextStake =
        nextMode === 'free'
          ? 0
          : patch.stake !== undefined
          ? patch.stake
          : entryStakeRef.current > 0
          ? entryStakeRef.current
          : 1000;

      if (!effectiveRoomId || !user?.id) {
        setGameMode(nextMode);
        setMatchFormat(nextFormat);
        setEntryStake(nextStake);
        setPrizePot(calculateLudoPrizePot(nextMode, nextFormat, nextStake));
        return;
      }

      setIsConfigPending(true);
      const res = await updateLudoLobbyConfig(effectiveRoomId, user, {
        gameMode: nextMode,
        matchFormat: nextFormat,
        stake: nextStake,
      });
      setIsConfigPending(false);
      if (!res.ok && res.reason) {
        showToast(res.reason, 'info');
      }
    },
    [effectiveRoomId, isConfigPending, playSound, showToast, user]
  );

  const teamASeatedCount = useMemo(
    () => getTeamColors('A').filter((c) => players[c]?.occupantType !== 'empty').length,
    [players]
  );

  const teamBSeatedCount = useMemo(
    () => getTeamColors('B').filter((c) => players[c]?.occupantType !== 'empty').length,
    [players]
  );

  const myCurrentTeam = useMemo<LudoTeam | null>(() => {
    if (!user?.id) return null;
    for (const c of allowedFormatColors) {
      if (players[c]?.occupantType === 'human' && players[c]?.userId === user.id) {
        return getLudoTeam(c);
      }
    }
    return null;
  }, [allowedFormatColors, players, user?.id]);

  const handleJoinLudoSeat = useCallback(
    async (color: LudoColor) => {
      if (isSeatActionPending) return;
      const allowed = getAllowedColorsForFormat(matchFormatRef.current);
      if (!allowed.includes(color)) {
        showToast('1v1 uses Blue vs Red seats. Switch to 2v2 for all 4 corners.', 'info');
        return;
      }
      if (
        gameModeRef.current === 'diamond' &&
        entryStakeRef.current > 0 &&
        playableBalance < entryStakeRef.current
      ) {
        showToast(
          `Insufficient Diamonds! Need ${entryStakeRef.current.toLocaleString()} 💎 to join this stake.`,
          'error'
        );
        return;
      }

      playSound('click');
      if (!effectiveRoomId || !user?.id) {
        setPlayers((prev) => ({
          ...prev,
          [color]: seatSlotToPlayer(
            createHumanSeat(color, user || { id: 'guest', name: 'Player' }, entryStakeRef.current),
            color,
            entryStakeRef.current
          ),
        }));
        return;
      }
      setIsSeatActionPending(true);
      const res = await joinLudoPlayerSeat(effectiveRoomId, color, user);
      setIsSeatActionPending(false);
      if (res.ok) {
        const teamSuffix =
          matchFormatRef.current === '2v2' ? ` (Team ${getLudoTeam(color)})` : '';
        if (res.autoStarted) {
          showToast('🎲 All seats filled! Royal Ludo auto-started!', 'success');
          const modeLabel =
            gameModeRef.current === 'diamond'
              ? `Diamond ${matchFormatRef.current.toUpperCase()} (${calculateLudoPrizePot(
                  'diamond',
                  matchFormatRef.current,
                  entryStakeRef.current
                ).toLocaleString()} 💎 Pot)`
              : `Free ${matchFormatRef.current.toUpperCase()} (0 💎)`;
          sendRoomMessage(
            `🎲 Royal Ludo ${modeLabel} auto-started with all ${getExpectedPlayerCount(
              matchFormatRef.current
            )} players!`,
            'action'
          ).catch(() => {});
        } else {
          showToast(`Joined ${color.toUpperCase()} seat${teamSuffix}!`, 'success');
        }
      } else {
        showToast(res.reason || 'Seat already taken', 'info');
      }
    },
    [
      effectiveRoomId,
      isSeatActionPending,
      playSound,
      playableBalance,
      seatSlotToPlayer,
      sendRoomMessage,
      showToast,
      user,
    ]
  );

  const handleJoinOpenOrTeamSlot = useCallback(
    async (preferredTeam?: LudoTeam) => {
      if (isSeatActionPending || matchStatusRef.current !== 'lobby') return;
      if (
        gameModeRef.current === 'diamond' &&
        entryStakeRef.current > 0 &&
        playableBalance < entryStakeRef.current
      ) {
        showToast(
          `Insufficient Diamonds! Need ${entryStakeRef.current.toLocaleString()} 💎 to join this stake.`,
          'error'
        );
        return;
      }
      if (!effectiveRoomId || !user?.id) return;
      playSound('click');
      setIsSeatActionPending(true);
      const res = await joinLudoOpenSlot(effectiveRoomId, user, preferredTeam);
      setIsSeatActionPending(false);
      if (res.ok) {
        if (res.autoStarted) {
          showToast('🎲 All seats filled! Royal Ludo auto-started!', 'success');
          const modeLabel =
            gameModeRef.current === 'diamond'
              ? `Diamond ${matchFormatRef.current.toUpperCase()} (${calculateLudoPrizePot(
                  'diamond',
                  matchFormatRef.current,
                  entryStakeRef.current
                ).toLocaleString()} 💎 Pot)`
              : `Free ${matchFormatRef.current.toUpperCase()} (0 💎)`;
          sendRoomMessage(
            `🎲 Royal Ludo ${modeLabel} auto-started with all ${getExpectedPlayerCount(
              matchFormatRef.current
            )} players!`,
            'action'
          ).catch(() => {});
        } else if (res.assignedColor) {
          const teamSuffix =
            matchFormatRef.current === '2v2'
              ? ` (Team ${getLudoTeam(res.assignedColor)})`
              : '';
          showToast(`Joined ${res.assignedColor.toUpperCase()} seat${teamSuffix}!`, 'success');
        }
      } else {
        showToast(res.reason || 'Slot full', 'info');
      }
    },
    [effectiveRoomId, isSeatActionPending, playSound, playableBalance, sendRoomMessage, showToast, user]
  );

  const handleLeaveLudoSeat = useCallback(
    async (color: LudoColor) => {
      if (isSeatActionPending || !effectiveRoomId || !user?.id) return;
      playSound('click');
      setIsSeatActionPending(true);
      await leaveLudoPlayerSeat(effectiveRoomId, color, user.id);
      setIsSeatActionPending(false);
    },
    [effectiveRoomId, isSeatActionPending, playSound, user?.id]
  );

  const handleStartMatch = useCallback(
    async (fillBots: boolean) => {
      playSound('click');
      if (
        gameModeRef.current === 'diamond' &&
        entryStakeRef.current > 0 &&
        isMySeatPresent &&
        playableBalance < entryStakeRef.current
      ) {
        showToast(
          `Insufficient Diamonds! Need ${entryStakeRef.current.toLocaleString()} 💎 to start.`,
          'error'
        );
        return;
      }

      if (!effectiveRoomId || !user?.id) {
        setMatchStatus('playing');
        setTurnStep('roll');
        setTurnTimer(12);
        return;
      }
      const ok = await startLudoMatchInRoom(effectiveRoomId, user, fillBots);
      if (ok) {
        const modeDesc =
          gameModeRef.current === 'diamond'
            ? `Diamond ${matchFormatRef.current.toUpperCase()} (${calculateLudoPrizePot(
                'diamond',
                matchFormatRef.current,
                entryStakeRef.current
              ).toLocaleString()} 💎 Pot)`
            : `Free ${matchFormatRef.current.toUpperCase()} (0 💎)`;
        sendRoomMessage(`🎲 ${user.name} started Royal Ludo ${modeDesc}!`, 'action').catch(() => {});
      }
    },
    [effectiveRoomId, isMySeatPresent, playSound, playableBalance, sendRoomMessage, showToast, user]
  );

  const executePawnMove = useCallback(
    (color: LudoColor, pawnIdx: number, rollVal: number) => {
      if (winnerColorRef.current || isAnimatingPawnRef.current || matchStatusRef.current !== 'playing') return;
      if (activeTurnRef.current !== color) return;
      const currentPlayers = playersRef.current;
      const actor = currentPlayers[color];
      if (!actor || actor.occupantType === 'empty') return;
      if (actor.occupantType === 'human' && actor.userId !== user?.id) return;

      const currentStep = actor.pawns[pawnIdx];
      if (!isMoveLegal(currentStep, rollVal)) return;

      const targetStep = currentStep === 0 ? 1 : currentStep + rollVal;
      const moveId = `mv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      lastHandledMoveIdRef.current = moveId;

      const finalPlayers: Record<LudoColor, LudoPlayerState> = {
        ...currentPlayers,
        [color]: {
          ...actor,
          pawns: actor.pawns.map((p, i) => (i === pawnIdx ? targetStep : p)),
        },
      };

      let capturedOpponent = false;
      let capturedName = '';
      const landingTrackIdx = getGlobalTrackIndex(color, targetStep);
      const currentFormat = matchFormatRef.current;
      const activeFormatColors = getAllowedColorsForFormat(currentFormat);

      if (landingTrackIdx !== null && !SAFE_TRACK_INDICES.has(landingTrackIdx)) {
        for (const oppColor of activeFormatColors) {
          if (oppColor === color) continue;
          // In 2v2 mode, opposite-corner teammates NEVER capture each other
          if (currentFormat === '2v2' && getLudoTeam(oppColor) === getLudoTeam(color)) continue;
          const opp = finalPlayers[oppColor];
          if (opp.occupantType === 'empty') continue;
          let didHit = false;
          const nextOppPawns = opp.pawns.map((oppStep) => {
            if (getGlobalTrackIndex(oppColor, oppStep) === landingTrackIdx) {
              didHit = true;
              return 0;
            }
            return oppStep;
          });
          if (didHit) {
            capturedOpponent = true;
            capturedName = opp.name;
            finalPlayers[oppColor] = { ...opp, pawns: nextOppPawns };
          }
        }
      }

      const actorAllHome = finalPlayers[color].pawns.every((p) => p >= 57);
      const teammateColor = getLudoTeammate(color);
      const teammateAllHome =
        currentFormat === '2v2'
          ? finalPlayers[teammateColor].pawns.every((p) => p >= 57)
          : true;
      const isMatchVictory = currentFormat === '2v2' ? actorAllHome && teammateAllHome : actorAllHome;
      const bonusRoll = !actorAllHome && (rollVal === 6 || capturedOpponent || targetStep === 57);
      const nextColor = isMatchVictory
        ? color
        : bonusRoll
        ? color
        : getNextOccupiedColor(color, finalPlayers);
      const nextStatus: LudoMatchStatus = isMatchVictory ? 'finished' : 'playing';
      const nextWinner: LudoColor | null = isMatchVictory ? color : null;
      const nextWinnerTeam: LudoTeam | null =
        isMatchVictory && currentFormat === '2v2' ? getLudoTeam(color) : null;

      const nowMs = Date.now();
      const lastMovePayload = {
        moveId,
        color,
        pawnIdx,
        fromStep: currentStep,
        toStep: targetStep,
        rollVal,
        actorUid: user?.id || 'guest',
        actorName: actor.name,
        capturedName: capturedOpponent ? capturedName : null,
        reachedHome: targetStep === 57,
      };

      const isFreeWin = gameModeRef.current === 'free' || prizePot <= 0;
      const winBroadcast = isMatchVictory
        ? {
            id: `bc_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
            kind: 'winner' as const,
            actorName: nextWinnerTeam
              ? `Team ${nextWinnerTeam}`
              : actor.name,
            actorAvatar: actor.avatar,
            text:
              nextWinnerTeam
                ? isFreeWin
                  ? `(${finalPlayers[color].name} & ${finalPlayers[teammateColor].name}) won Free 2v2! 🏆`
                  : `(${finalPlayers[color].name} & ${finalPlayers[teammateColor].name}) won ${prizePot.toLocaleString()} 💎 (${Math.floor(prizePot / 2).toLocaleString()} 💎 each)! 🏆`
                : isFreeWin
                ? 'won Free 1v1 Royal Ludo! 🏆'
                : `won ${prizePot.toLocaleString()} 💎 (100% Pot)! 🏆`,
            atMs: nowMs,
          }
        : undefined;

      const expectedSeq = activeSessionRef.current?.turnSeq;
      if (effectiveRoomId && typeof expectedSeq === 'number') {
        commitLudoTurnTransition(effectiveRoomId, expectedSeq, {
          seats: playersToSeatsPayload(finalPlayers),
          activeTurn: nextColor,
          turnStep: 'roll',
          diceValue: rollVal,
          status: nextStatus,
          winnerColor: nextWinner,
          winnerTeam: nextWinnerTeam,
          lastMove: lastMovePayload,
          ...(winBroadcast ? { lastBroadcast: winBroadcast } : {}),
          updatedBy: user?.id || 'guest',
        });
      } else if (effectiveRoomId) {
        commitLudoStatePatch(effectiveRoomId, {
          seats: playersToSeatsPayload(finalPlayers),
          activeTurn: nextColor,
          turnStep: 'roll',
          diceValue: rollVal,
          status: nextStatus,
          winnerColor: nextWinner,
          winnerTeam: nextWinnerTeam,
          lastMove: lastMovePayload,
          ...(winBroadcast ? { lastBroadcast: winBroadcast } : {}),
          updatedBy: user?.id || 'guest',
        });
      }

      if (isMatchVictory && winBroadcast) {
        sendRoomMessage(
          `🏆 Royal Ludo Result: ${winBroadcast.actorName} ${winBroadcast.text}`,
          'action'
        ).catch(() => {});
      }

      runBoxToBoxAnimation({
        color,
        pawnIdx,
        fromStep: currentStep,
        toStep: targetStep,
        prePlayers: currentPlayers,
        postState: {
          players: finalPlayers,
          activeTurn: nextColor,
          turnStep: 'roll',
          diceValue: rollVal,
          status: nextStatus,
          winnerColor: nextWinner,
          winnerTeam: nextWinnerTeam,
        },
        onLand: () => {
          if (capturedOpponent) {
            pushFeed({
              sender: actor.name,
              avatar: actor.avatar,
              text: `captured ${capturedName}'s token! 💥`,
              kind: 'system',
            });
          } else if (targetStep === 57 && !isMatchVictory) {
            pushFeed({
              sender: actor.name,
              avatar: actor.avatar,
              text: actorAllHome
                ? 'finished all 4 tokens! Helping team! ⭐'
                : 'reached Crown Home! ⭐',
              kind: 'gift',
            });
          }
          if (isMatchVictory && !effectiveRoomId) {
            playSound('win');
            confetti({ particleCount: 140, spread: 90, origin: { y: 0.45 } });
            if (!isFreeWin && actor.isHuman && actor.userId === user?.id) {
              const winAmount =
                currentFormat === '2v2' ? Math.floor(prizePot / 2) : prizePot;
              awardGameWin(winAmount, 'Royal Ludo Victory');
              showToast(
                `👑 Royal Victory! +${winAmount.toLocaleString()} 💎 Diamonds won!`,
                'success'
              );
            }
          }
        },
      });
    },
    [
      awardGameWin,
      effectiveRoomId,
      getNextOccupiedColor,
      playSound,
      playersToSeatsPayload,
      prizePot,
      pushFeed,
      runBoxToBoxAnimation,
      sendRoomMessage,
      showToast,
      user?.id,
    ]
  );

  const chooseBestBotPawn = useCallback((color: LudoColor, rollVal: number): number | null => {
    const actor = playersRef.current[color];
    const legalIndices = actor.pawns
      .map((s, idx) => (isMoveLegal(s, rollVal) ? idx : -1))
      .filter((idx) => idx >= 0);
    if (legalIndices.length === 0) return null;

    for (const idx of legalIndices) {
      const s = actor.pawns[idx];
      if (s > 0 && s + rollVal === 57) return idx;
    }
    if (rollVal === 6) {
      const baseIdx = legalIndices.find((idx) => actor.pawns[idx] === 0);
      if (baseIdx !== undefined) return baseIdx;
    }
    return legalIndices.sort((a, b) => actor.pawns[b] - actor.pawns[a])[0];
  }, []);

  const triggerDiceRoll = useCallback(
    (actorColor: LudoColor) => {
      if (winnerColorRef.current || matchStatusRef.current !== 'playing') return;
      if (
        isAnimatingPawnRef.current ||
        activeTurnRef.current !== actorColor ||
        turnStepRef.current !== 'roll' ||
        isRollingDice
      ) {
        return;
      }

      const actorCheck = playersRef.current[actorColor];
      if (!actorCheck || actorCheck.occupantType === 'empty') return;
      if (actorCheck.occupantType === 'human' && actorCheck.userId !== user?.id) return;

      setIsRollingDice(true);
      setTurnStep('animating');
      turnStepRef.current = 'animating';
      playSound('dice');

      window.setTimeout(() => {
        const roll = Math.floor(Math.random() * 6) + 1;
        setDiceValue(roll);
        setIsRollingDice(false);

        const actor = playersRef.current[actorColor];
        const legal = actor.pawns.filter((s) => isMoveLegal(s, roll));
        const nowMs = Date.now();
        const diceEventPayload = {
          eventId: `dice_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
          color: actorColor,
          playerName: actor.name,
          playerAvatar: actor.avatar,
          rollVal: roll,
          actorUid: user?.id || 'guest',
          atMs: nowMs,
        };
        lastHandledDiceEventRef.current = diceEventPayload.eventId;

        pushFeed({
          sender: actor.name,
          avatar: actor.avatar,
          text: `rolled a ${roll}! 🎲`,
          kind: 'chat',
        });

        if (legal.length === 0) {
          window.setTimeout(() => {
            const nextC = advanceTurn(actorColor);
            const expectedSeq = activeSessionRef.current?.turnSeq;
            if (effectiveRoomId && typeof expectedSeq === 'number') {
              commitLudoTurnTransition(effectiveRoomId, expectedSeq, {
                activeTurn: nextC,
                turnStep: 'roll',
                diceValue: roll,
                lastDiceEvent: diceEventPayload,
                lastMove: null,
                updatedBy: user?.id || 'guest',
              });
            }
          }, 320);
          return;
        }

        // Broadcast live dice roll to all room players & spectators right away
        if (effectiveRoomId) {
          commitLudoStatePatch(effectiveRoomId, {
            activeTurn: actorColor,
            turnStep: 'move',
            diceValue: roll,
            lastDiceEvent: diceEventPayload,
            updatedBy: user?.id || 'guest',
          });
        }

        if (actor.occupantType === 'bot') {
          setTurnStep('move');
          turnStepRef.current = 'move';
          const chosen = chooseBestBotPawn(actorColor, roll);
          if (chosen !== null) {
            window.setTimeout(() => executePawnMove(actorColor, chosen, roll), 240);
          } else {
            const nextC = advanceTurn(actorColor);
            const expectedSeq = activeSessionRef.current?.turnSeq;
            if (effectiveRoomId && typeof expectedSeq === 'number') {
              commitLudoTurnTransition(effectiveRoomId, expectedSeq, {
                activeTurn: nextC,
                turnStep: 'roll',
                diceValue: roll,
                lastDiceEvent: diceEventPayload,
                lastMove: null,
                updatedBy: user?.id || 'guest',
              });
            }
          }
          return;
        }

        if (legal.length === 1) {
          const singleIdx = actor.pawns.findIndex((s) => isMoveLegal(s, roll));
          setTurnStep('move');
          turnStepRef.current = 'move';
          window.setTimeout(() => executePawnMove(actorColor, singleIdx, roll), 180);
        } else {
          setTurnStep('move');
          turnStepRef.current = 'move';
          setTurnTimer(12);
        }
      }, 580);
    },
    [
      advanceTurn,
      chooseBestBotPawn,
      effectiveRoomId,
      executePawnMove,
      isRollingDice,
      playSound,
      pushFeed,
      user?.id,
    ]
  );

  // Strictly the Ludo session host executes Bot turns so bots never double-roll
  useEffect(() => {
    if (winnerColor || matchStatus !== 'playing' || !isLudoTableHost) return;
    if (isAnimatingPawnRef.current || steppingPawn) return;
    const actor = players[activeTurn];
    if (actor?.occupantType === 'bot' && turnStep === 'roll' && !isRollingDice) {
      botTimeoutRef.current = window.setTimeout(() => {
        triggerDiceRoll(activeTurn);
      }, 450);
      return () => {
        if (botTimeoutRef.current) window.clearTimeout(botTimeoutRef.current);
      };
    }
  }, [activeTurn, isLudoTableHost, isRollingDice, matchStatus, players, steppingPawn, triggerDiceRoll, turnStep, winnerColor]);

  useEffect(() => {
    if (winnerColor || isRollingDice || matchStatus !== 'playing' || steppingPawn) return;
    const interval = window.setInterval(() => {
      if (isAnimatingPawnRef.current || turnStepRef.current === 'animating') return;
      setTurnTimer((prev) => {
        if (prev <= 1) {
          const actor = playersRef.current[activeTurnRef.current];
          const isLocalActor = actor?.occupantType === 'human' && actor.userId === user?.id;
          if (isLocalActor && autoRollEnabled) {
            if (turnStepRef.current === 'roll') {
              triggerDiceRoll(activeTurnRef.current);
            } else if (turnStepRef.current === 'move') {
              const autoPawn = chooseBestBotPawn(activeTurnRef.current, diceValueRef.current);
              if (autoPawn !== null) {
                executePawnMove(activeTurnRef.current, autoPawn, diceValueRef.current);
              } else {
                const nextC = advanceTurn(activeTurnRef.current);
                const expectedSeq = activeSessionRef.current?.turnSeq;
                if (effectiveRoomId && typeof expectedSeq === 'number') {
                  commitLudoTurnTransition(effectiveRoomId, expectedSeq, {
                    activeTurn: nextC,
                    turnStep: 'roll',
                    lastMove: null,
                    updatedBy: user?.id || 'guest',
                  });
                }
              }
            }
          }
          return 12;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [
    advanceTurn,
    autoRollEnabled,
    chooseBestBotPawn,
    effectiveRoomId,
    executePawnMove,
    isRollingDice,
    matchStatus,
    steppingPawn,
    triggerDiceRoll,
    user?.id,
    winnerColor,
  ]);

  const handleResetMatch = async (override?: {
    gameMode?: LudoGameMode;
    matchFormat?: LudoMatchFormat;
    stake?: number;
  }) => {
    clearStepTimeouts();
    playSound('click');
    setShowSettingsModal(false);
    const nextMode = override?.gameMode ?? gameModeRef.current;
    const nextFormat = override?.matchFormat ?? matchFormatRef.current;
    const nextStake =
      nextMode === 'free'
        ? 0
        : override?.stake !== undefined
        ? override.stake
        : entryStakeRef.current || 1000;

    if (effectiveRoomId && user?.id) {
      await resetLudoLobbyInRoom(effectiveRoomId, user, {
        gameMode: nextMode,
        matchFormat: nextFormat,
        stake: nextStake,
      });
      pushFeed({
        sender: 'Table',
        avatar: PRESET_AVATAR_DATA_URIS[1],
        text: 'Table Reset! Choose mode & join seats',
        kind: 'system',
      });
      return;
    }
    setWinnerColor(null);
    setWinnerTeam(null);
    setMatchStatus('lobby');
    setGameMode(nextMode);
    setMatchFormat(nextFormat);
    setEntryStake(nextStake);
    setPrizePot(calculateLudoPrizePot(nextMode, nextFormat, nextStake));
    setActiveTurn('blue');
    setTurnStep('roll');
    setTurnTimer(12);
    setDiceValue(6);
  };

  const handleSendChat = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const msg = chatInput.trim();
    if (!msg) return;
    playSound('click');
    setChatInput('');
    pushFeed({
      sender: user?.name?.split(' ')[0] || 'Rahul',
      avatar: user?.avatar || PRESET_AVATAR_DATA_URIS[2],
      text: msg,
      kind: 'chat',
    });
    sendRoomMessage(msg, 'chat').catch(() => {});
  };

  const handleSendReaction = (emoji: string) => {
    playSound('click');
    setShowEmojiTray(false);
    setFloatingEmoji(emoji);
    window.setTimeout(() => setFloatingEmoji(null), 1600);
    pushFeed({
      sender: user?.name?.split(' ')[0] || 'Rahul',
      avatar: user?.avatar || PRESET_AVATAR_DATA_URIS[2],
      text: `sent ${emoji}`,
      kind: 'chat',
    });
  };

  const handleQuickGift = (giftName: string, cost: number, emoji: string) => {
    playSound('click');
    let giftSucceeded = false;
    applyAtomicDiamondAction({
      actionKey: `royal_ludo_quick_gift:${effectiveRoomId || 'local'}:${giftName}`,
      delta: -cost,
      reason: `Royal Ludo Gift: ${giftName}`,
      cooldownMs: 140,
      getCurrentBalance: () => Math.max(0, Number(user?.diamonds) || 0),
      applyLocalBalance: () => {
        giftSucceeded = spendCoins(cost, `Royal Ludo Gift: ${giftName}`);
      },
      onInsufficientBalance: () => {
        showToast('Insufficient Diamonds for gift!', 'error');
      },
    });
    if (!giftSucceeded) {
      return;
    }
    setShowQuickGiftModal(false);
    pushFeed({
      sender: user?.name?.split(' ')[0] || 'Rahul',
      avatar: user?.avatar || PRESET_AVATAR_DATA_URIS[2],
      text: `sent ${emoji} ${giftName}`,
      kind: 'gift',
    });
    confetti({ particleCount: 40, spread: 60, origin: { y: 0.7 } });
  };

  // Top 8 Voice Seats synced with activeRoom?.seats
  const eightSeats = useMemo(() => {
    const roomSeats = activeRoom?.seats || [];
    const fallbackUsers = [
      { name: 'Raj', avatar: PRESET_AVATAR_DATA_URIS[1], vipLevel: 2, isSpeaking: true, isMuted: false },
      { name: 'Simran', avatar: PRESET_AVATAR_DATA_URIS[0], vipLevel: 3, isSpeaking: true, isMuted: false },
      { name: 'Aman', avatar: PRESET_AVATAR_DATA_URIS[2], vipLevel: 1, isSpeaking: true, isMuted: false },
      { name: 'Rahul', avatar: PRESET_AVATAR_DATA_URIS[3], vipLevel: 2, isSpeaking: true, isMuted: false },
    ];
    const hasAnyRealSeat = roomSeats.some((s) => Boolean(s?.user));

    return Array.from({ length: 8 }).map((_, idx) => {
      const liveSeat = roomSeats[idx];
      if (liveSeat?.user) {
        const uid = liveSeat.user.id;
        const isSelf = uid === user?.id;
        const isSpeaking = isSelf
          ? Boolean(localSoundLevel?.isSpeaking && !effectiveMicMuted)
          : Boolean(remoteVoiceStates?.[uid]?.isSpeaking && !liveSeat.isMuted);
        return {
          index: idx,
          occupied: true,
          name: (liveSeat.user.name || 'Player').split(' ')[0],
          avatar: liveSeat.user.avatar || DEFAULT_AVATAR_DATA_URI,
          vipLevel: Math.max(1, liveSeat.user.vipLevel || 1),
          isMuted: isSelf ? effectiveMicMuted : Boolean(liveSeat.isMuted),
          isSpeaking,
          isSelf,
        };
      }
      if (!hasAnyRealSeat && idx < 4) {
        const fb = fallbackUsers[idx];
        return {
          index: idx,
          occupied: true,
          name: fb.name,
          avatar: fb.avatar,
          vipLevel: fb.vipLevel,
          isMuted: fb.isMuted,
          isSpeaking: fb.isSpeaking,
          isSelf: false,
        };
      }
      return { index: idx, occupied: false };
    });
  }, [activeRoom?.seats, effectiveMicMuted, localSoundLevel?.isSpeaking, remoteVoiceStates, user?.id]);

  // Project pawns onto exact 3D perspective squares of Gemini_Generated_Image_vkf0mhvkf0mhvkf0_32dcd3ba.png
  const renderedPawns = useMemo(() => {
    const displaySource = steppingPawn ? steppingPawn.prePlayers : players;
    const groups: Record<
      string,
      Array<{ color: LudoColor; pawnIdx: number; step: number; coord: readonly [number, number]; isMoving: boolean }>
    > = {};

    (Object.keys(displaySource) as LudoColor[]).forEach((color) => {
      if (!allowedFormatColors.includes(color)) return;
      if (displaySource[color].occupantType === 'empty') return;
      displaySource[color].pawns.forEach((rawStep, pawnIdx) => {
        const isMoving = Boolean(
          steppingPawn && steppingPawn.color === color && steppingPawn.pawnIdx === pawnIdx
        );
        const step = isMoving && steppingPawn ? steppingPawn.currentStep : rawStep;
        const coord = getPawnBoardCoord(color, step, pawnIdx);
        const key = isMoving ? `moving-${color}-${pawnIdx}` : `${coord[0].toFixed(2)},${coord[1].toFixed(2)}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push({ color, pawnIdx, step, coord, isMoving });
      });
    });

    const list: Array<{
      color: LudoColor;
      pawnIdx: number;
      step: number;
      xPct: number;
      yPct: number;
      scale: number;
      isMovable: boolean;
    }> = [];

    Object.values(groups).forEach((items) => {
      items.forEach((item, groupIdx) => {
        const { xPct, yPct, scale } = projectBoardCell(item.coord[0], item.coord[1]);
        const stackOffsetX = !item.isMoving && items.length > 1 ? (groupIdx % 2 === 0 ? -0.68 : 0.68) : 0;
        const stackOffsetY = !item.isMoving && items.length > 1 ? (groupIdx < 2 ? -0.24 : 0.24) : 0;
        const owner = displaySource[item.color];
        const isMovable =
          !steppingPawn &&
          matchStatus === 'playing' &&
          item.color === activeTurn &&
          owner.occupantType === 'human' &&
          owner.userId === user?.id &&
          turnStep === 'move' &&
          isMoveLegal(item.step, diceValue);

        list.push({
          color: item.color,
          pawnIdx: item.pawnIdx,
          step: item.step,
          xPct: xPct + stackOffsetX,
          yPct: yPct + stackOffsetY,
          scale: !item.isMoving && items.length > 1 ? scale * 0.8 : scale,
          isMovable,
        });
      });
    });

    return list;
  }, [activeTurn, allowedFormatColors, diceValue, matchStatus, players, steppingPawn, turnStep, user?.id]);

  const renderPortraitSeatCard = (
    color: LudoColor,
    headerLabel: string,
    tagClass: string,
    borderColorClass: string,
    posStyle: React.CSSProperties
  ) => {
    const isEnabledInFormat = allowedFormatColors.includes(color);
    const teamLabel = matchFormat === '2v2' ? `T${getLudoTeam(color)} • ` : '';
    const displayTag = `${teamLabel}${headerLabel}`;
    const player = players[color];
    const isEmpty = player.occupantType === 'empty';
    const isActive =
      isEnabledInFormat &&
      matchStatus === 'playing' &&
      !isEmpty &&
      activeTurn === color &&
      !winnerColor;
    const progressPct = isActive ? Math.max(0, Math.min(100, (turnTimer / 12) * 100)) : 0;
    const isSelfOnSeat = player.occupantType === 'human' && player.userId === user?.id;
    const canLeaveSeat = matchStatus === 'lobby' && !isEmpty && (isSelfOnSeat || isLudoTableHost);

    // Unused opposite corners in 1v1 mode (Green & Yellow) render a clean non-interactive 1v1 badge
    if (!isEnabledInFormat) {
      return (
        <div
          className="absolute z-30 w-[68px] rounded-xl bg-[#120624]/65 backdrop-blur-xs border border-white/15 px-1 pt-2 pb-1.5 flex flex-col items-center text-center opacity-60 pointer-events-none"
          style={posStyle}
        >
          <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-[1.5px] rounded-md text-[6.5px] font-black tracking-wider uppercase whitespace-nowrap bg-slate-800/95 text-slate-300 border border-white/20 leading-tight">
            1V1 OFF
          </div>
          <div className="mt-1.5 w-8 h-8 rounded-full border border-dashed border-white/20 bg-slate-900/50 flex items-center justify-center text-[9px] font-black text-slate-400">
            2v2
          </div>
          <span className="mt-1 text-[7.5px] font-bold text-slate-400 leading-tight">
            2v2 Only
          </span>
        </div>
      );
    }

    if (isEmpty) {
      return (
        <button
          type="button"
          onClick={() => handleJoinLudoSeat(color)}
          disabled={isSeatActionPending}
          className={`absolute z-30 w-[68px] rounded-xl bg-[#180834]/90 hover:bg-[#240d4d]/95 backdrop-blur-md border ${borderColorClass} shadow-[0_6px_14px_rgba(0,0,0,0.7)] px-1 pt-2 pb-1.5 flex flex-col items-center text-center transition-all cursor-pointer active:scale-95`}
          style={posStyle}
        >
          <div
            className={`absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-[1.5px] rounded-md text-[6.5px] font-black tracking-wider uppercase whitespace-nowrap shadow-md leading-tight ${tagClass}`}
          >
            <div>{displayTag}</div>
          </div>

          <div className="mt-1.5 w-9 h-9 rounded-full border-2 border-dashed border-amber-300/80 bg-[#26114d]/90 flex items-center justify-center text-[#fde047] shadow-inner">
            <Plus className="w-4 h-4" />
          </div>

          <span className="mt-1.5 text-[8.5px] font-black text-amber-200 leading-tight">
            + Join
          </span>
          <div className="flex items-center justify-center space-x-0.5 mt-0.5">
            {gameMode === 'free' ? (
              <span className="text-[7px] font-black text-emerald-300">FREE • 0 💎</span>
            ) : (
              <>
                <span className="text-[7px] font-bold text-purple-200">Stake:</span>
                <span className="text-[7.5px] font-black text-[#fde047] tabular-nums">
                  {formatLudoStakeShort(entryStake)} 💎
                </span>
              </>
            )}
          </div>
        </button>
      );
    }

    return (
      <div
        className={`absolute z-30 w-[68px] rounded-xl bg-[#180834]/92 backdrop-blur-md border ${
          isActive
            ? 'border-[#38bdf8] shadow-[0_0_16px_rgba(56,189,248,0.75)] ring-1 ring-[#fde047]/70'
            : `${borderColorClass} shadow-[0_6px_14px_rgba(0,0,0,0.7)]`
        } px-1 pt-2 pb-1 flex flex-col items-center text-center transition-all`}
        style={posStyle}
      >
        {/* Top Floating Seat Header Tag */}
        <div
          className={`absolute -top-2.5 left-1/2 -translate-x-1/2 px-1.5 py-[1.5px] rounded-md text-[6.5px] font-black tracking-wider uppercase whitespace-nowrap shadow-md leading-tight ${tagClass}`}
        >
          <div>{displayTag}</div>
          {isActive && <div className="text-[6px] text-[#fef08a] leading-none">ACTIVE TURN</div>}
        </div>

        {canLeaveSeat && (
          <button
            type="button"
            onClick={() => handleLeaveLudoSeat(color)}
            title="Leave Seat"
            className="absolute -top-1.5 -right-1.5 z-40 w-4 h-4 rounded-full bg-rose-600 border border-white/75 flex items-center justify-center text-white shadow cursor-pointer hover:bg-rose-500"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        )}

        {/* Avatar + Golden Frame / Active Timer Ring */}
        <div className="relative mt-1.5">
          {isActive && (
            <svg className="w-11 h-11 -m-1 -rotate-90 pointer-events-none" viewBox="0 0 36 36">
              <circle cx="18" cy="18" r="16" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="2.4" />
              <circle
                cx="18"
                cy="18"
                r="16"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.6"
                strokeDasharray="100"
                strokeDashoffset={100 - progressPct}
                strokeLinecap="round"
              />
            </svg>
          )}
          <SafeAssetImage
            src={player.avatar}
            fallbackSrc={DEFAULT_AVATAR_DATA_URI}
            alt={player.name}
            className={`w-9 h-9 rounded-full object-cover border-2 ${
              isActive
                ? 'border-[#fde047] absolute top-0 left-0'
                : color === 'red'
                ? 'border-[#fbbf24] ring-2 ring-[#f59e0b]/45'
                : 'border-amber-300/80'
            }`}
          />

          {isActive && (
            <span className="absolute -top-1 -right-2 px-1 py-[1px] rounded-full bg-[#0c1428] border border-amber-300/75 text-[7.5px] font-black text-white tabular-nums shadow">
              {turnTimer}s
            </span>
          )}

          {isActive ? (
            <span className="absolute -bottom-0.5 -right-1 w-3.5 h-3.5 rounded-full bg-[#1e3a8a] border border-sky-300 flex items-center justify-center shadow">
              <SafeAssetImage
                src={PAWN_SPRITES[color]}
                alt=""
                className="w-2 h-2.5 object-contain"
                fallbackNode={
                  <span
                    className="w-2 h-2 rounded-full border border-white/80"
                    style={{ backgroundColor: PAWN_FALLBACK_HEX[color] }}
                  />
                }
              />
            </span>
          ) : (
            <span
              className={`absolute -bottom-0.5 -right-1 w-3.5 h-3.5 rounded-full flex items-center justify-center border border-[#180834] shadow ${
                player.isMuted ? 'bg-rose-600' : 'bg-emerald-500'
              }`}
            >
              {player.isMuted ? <MicOff className="w-2 h-2 text-white" /> : <Mic className="w-2 h-2 text-white" />}
            </span>
          )}

          {!isActive && (
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1 rounded bg-gradient-to-r from-[#f59e0b] to-[#fde047] text-[#180834] text-[6px] font-black border border-white/60 leading-tight">
              {player.occupantType === 'bot' ? 'BOT' : `VIP${player.vipLevel}`}
            </span>
          )}
        </div>

        {/* Name & Stake / Free Tag */}
        <span className="mt-1.5 text-[8.5px] font-black text-white truncate w-full leading-tight">
          {isSelfOnSeat ? `${player.name} (You)` : player.name}
        </span>
        <div className="flex items-center justify-center space-x-0.5 mt-0.5">
          {gameMode === 'free' ? (
            <span className="text-[7px] font-black text-emerald-300">FREE • 0 💎</span>
          ) : (
            <>
              <span className="text-[7px] font-bold text-purple-200">Stake:</span>
              <span className="text-[7.5px] font-black text-[#fde047] tabular-nums">
                {formatLudoStakeShort(entryStake)} 💎
              </span>
            </>
          )}
        </div>
      </div>
    );
  };

  const activePlayer = players[activeTurn];
  const tableIdLabel = activeRoom?.id
    ? `#${activeRoom.id.slice(0, 3).toUpperCase()}-${activeRoom.id.slice(3, 6).toUpperCase() || '102'}`
    : '#784-102';

  return (
    <div
      className={`fixed inset-0 ${
        isSecondaryOverlayOpen ? 'z-[35]' : 'z-[110]'
      } bg-gradient-to-b from-[#17092e] via-[#1b0b36] to-[#0e041f] flex items-center justify-center overflow-hidden select-none`}
    >
      {/* 9:16 Royal Ludo Arena */}
      <div
        className="relative h-full overflow-hidden shadow-[0_0_60px_rgba(88,28,135,0.75)]"
        style={{
          width: 'min(100vw, 430px, calc(100dvh * 9 / 16))',
          aspectRatio: '9 / 16',
        }}
      >
        {/* Royal Luxury 3D Ludo Background Image with pixel-aligned SVG Arena Fallback */}
        <SafeAssetImage
          src="/assets/aistudio/Gemini_Generated_Image_vkf0mhvkf0mhvkf0_32dcd3ba.png"
          alt="Royal Ludo Arena"
          className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
          fallbackNode={<RoyalLudoArenaBackdropFallback />}
        />

        {/* =====================================================================
            1. TOP HEADER BAR (0% - 9.4%)
           ===================================================================== */}
        <header
          className="absolute left-0 right-0 z-30 flex items-center justify-between px-3 pt-1.5"
          style={{ top: '0%', height: '9.4%' }}
        >
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              title="Back to Chatroom"
              className="w-8 h-8 rounded-xl bg-[#241046]/85 border border-amber-400/50 flex items-center justify-center text-amber-100 hover:bg-purple-800/80 transition cursor-pointer shadow-md"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center space-x-1.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#7e22ce] to-[#4c1d95] border-[1.5px] border-[#fde047] flex items-center justify-center shadow-md">
                <MessageSquare className="w-4 h-4 text-[#fde047] fill-[#fde047]/20" />
              </div>
              <div className="leading-none">
                <div className="text-[9.5px] font-black tracking-wider text-white">CHATZO</div>
                <div className="text-[11.5px] font-black tracking-wider bg-gradient-to-b from-[#fef08a] to-[#f59e0b] bg-clip-text text-transparent">
                  LUDO
                </div>
              </div>
            </div>
          </div>

          <div className="text-center leading-tight">
            <div className="text-[11px] font-black text-white tabular-nums tracking-tight drop-shadow">
              {tableIdLabel}
            </div>
            <div className="mt-0.5 inline-flex items-center gap-1 px-1.5 py-[1px] rounded-full bg-[#1e0c3d]/90 border border-amber-400/45 text-[7.5px] font-black tracking-wide">
              <span className={gameMode === 'free' ? 'text-emerald-300' : 'text-[#fde047]'}>
                {gameMode === 'free' ? 'FREE' : '💎 DIAMOND'}
              </span>
              <span className="text-purple-300">•</span>
              <span className="text-sky-200 uppercase">{matchFormat}</span>
            </div>
          </div>

          <div className="flex items-center space-x-1.5">
            <div className="px-2 py-0.5 rounded-full bg-[#1e0c3d]/90 border border-amber-400/45 flex items-center space-x-1">
              <span className="text-[9.5px]">💎</span>
              <span className="text-[9.5px] font-black text-[#fde047] tabular-nums">
                {playableBalance.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                playSound('click');
                setShowSettingsModal(true);
              }}
              title="Ludo Settings"
              className="w-8 h-8 rounded-xl bg-[#241046]/85 border border-amber-400/50 flex items-center justify-center text-amber-100 hover:bg-purple-800/80 transition cursor-pointer shadow-md"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* =====================================================================
            2. TOP 8-SEAT VOICE ROW ("ROOM SEATS (8)")
               Each circle locked to exact pixel centers of the 8 baked gold rings!
           ===================================================================== */}
        <div
          className="absolute z-30 px-2 py-[1px] rounded-full bg-[#240e4a]/95 border border-amber-400/60 shadow"
          style={{ right: '2.5%', top: '10.6%' }}
        >
          <span className="text-[7px] font-black tracking-wider text-amber-200">ROOM SEATS (8)</span>
        </div>

        {mySeatIndex !== null && (
          <button
            type="button"
            onClick={() => leaveSeat().catch(() => {})}
            className="absolute left-2.5 top-[10.6%] z-30 px-2 py-[1px] rounded-full bg-rose-950/95 border border-rose-400/55 text-[7px] font-black text-rose-100 cursor-pointer"
          >
            Stand Up
          </button>
        )}

        {eightSeats.map((seat, idx) => {
          const leftPct = TOP_EIGHT_RING_X[idx];
          return (
            <React.Fragment key={idx}>
              {/* Concentric Circle Inside Baked Gold Ring */}
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  if (seat.occupied && 'isSelf' in seat && seat.isSelf) {
                    if (onToggleMic) onToggleMic();
                    else toggleMic();
                  } else if (!seat.occupied) {
                    takeSeat(idx).catch(() => {});
                    showToast(`Sat on Voice Seat #${idx + 1}`, 'success');
                  } else {
                    showToast(`${seat.name} is on Voice Seat #${idx + 1}`, 'info');
                  }
                }}
                style={{
                  left: `${leftPct}%`,
                  top: '17.06%',
                  width: '8.3%',
                  aspectRatio: '1 / 1',
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute z-30 rounded-full flex items-center justify-center cursor-pointer group"
              >
                {seat.occupied ? (
                  <>
                    <SafeAssetImage
                      src={seat.avatar}
                      fallbackSrc={DEFAULT_AVATAR_DATA_URI}
                      alt={seat.name}
                      className={`w-full h-full rounded-full object-cover ${
                        seat.isSpeaking
                          ? 'ring-2 ring-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.95)]'
                          : ''
                      }`}
                    />
                    {/* Top-right Mic badge */}
                    <span
                      className={`absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full flex items-center justify-center border border-[#1a0836] shadow-xs ${
                        seat.isMuted ? 'bg-slate-700' : 'bg-emerald-500'
                      }`}
                    >
                      {seat.isMuted ? (
                        <MicOff className="w-2 h-2 text-rose-300" />
                      ) : (
                        <Mic className="w-2 h-2 text-white" />
                      )}
                    </span>
                    {/* Bottom VIP badge */}
                    <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1 rounded bg-gradient-to-r from-[#f59e0b] to-[#fde047] text-[#1a0836] text-[5.5px] font-black leading-tight border border-white/60 whitespace-nowrap">
                      VIP{seat.vipLevel}
                    </span>
                  </>
                ) : (
                  <span className="w-full h-full rounded-full flex items-center justify-center text-[#fde047] group-hover:bg-purple-800/45 transition">
                    <Plus className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>

              {/* Seat Label Cleanly Beneath Gold Ring */}
              <span
                style={{ left: `${leftPct}%`, top: '20.4%', transform: 'translateX(-50%)', width: '10.5%' }}
                className="absolute z-30 text-center text-[7.5px] font-bold text-purple-100/90 truncate leading-none pointer-events-none drop-shadow"
              >
                {seat.occupied ? seat.name : '+ Seat'}
              </span>
            </React.Fragment>
          );
        })}

        {/* =====================================================================
            3. MODE, FORMAT, PRIZE POT & SPECTATORS BANNER (Anchored over Baked Ribbon 26.4%-31%)
           ===================================================================== */}
        <div
          className="absolute left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none"
          style={{ top: '26.4%', width: '74%' }}
        >
          <div className="w-full flex items-center justify-between px-2 py-0.5">
            <SafeAssetImage
              src="/assets/ludo/treasure_chest.png"
              alt="Prize Chest"
              className="w-7 h-7 object-contain -ml-2 drop-shadow-[0_2px_6px_rgba(250,204,21,0.75)] shrink-0"
              fallbackNode={<span className="text-base -ml-1 shrink-0">🎁</span>}
            />
            <span className="text-[9.5px] font-black tracking-wide bg-gradient-to-b from-[#fef9c3] via-[#fde047] to-[#f59e0b] bg-clip-text text-transparent drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] tabular-nums text-center truncate px-1">
              {gameMode === 'free'
                ? `FREE • ${matchFormat.toUpperCase()} • POT: 0 💎`
                : `DIAMOND • ${matchFormat.toUpperCase()} • POT: ${prizePot.toLocaleString()} 💎`}
            </span>
            <SafeAssetImage
              src="/assets/ludo/coins_pile.png"
              alt="Diamonds"
              className="w-7 h-6 object-contain -mr-2 drop-shadow-[0_2px_6px_rgba(250,204,21,0.75)] shrink-0"
              fallbackNode={<span className="text-base -mr-1 shrink-0">💎</span>}
            />
          </div>

          <div className="-mt-0.5 px-2.5 py-[1.5px] rounded-full bg-[#1a0a36]/95 border border-amber-400/50 flex items-center space-x-1.5 shadow max-w-full">
            <Users className="w-2.5 h-2.5 text-amber-300 shrink-0" />
            <span className="text-[7.5px] font-bold text-purple-100 tabular-nums truncate">
              {spectatorsCount} Live •{' '}
              {matchFormat === '2v2' ? 'Team A (R+B) vs Team B (G+Y)' : '1v1 (Blue vs Red)'}
            </span>
          </div>
        </div>

        {/* =====================================================================
            4. 4 PORTRAIT CORNER PLAYER CARDS + INTERACTIVE BOARD PAWNS + DICE
           ===================================================================== */}
        {renderPortraitSeatCard(
          'red',
          'RED SEAT',
          'bg-gradient-to-r from-red-600 to-rose-700 text-white',
          'border-rose-400/60',
          { left: '1.2%', top: '31.0%' }
        )}
        {renderPortraitSeatCard(
          'green',
          'GREEN SEAT',
          'bg-gradient-to-r from-emerald-600 to-teal-700 text-white',
          'border-emerald-400/60',
          { right: '1.2%', top: '31.0%' }
        )}
        {renderPortraitSeatCard(
          'yellow',
          'YELLOW SEAT',
          'bg-gradient-to-r from-amber-400 to-yellow-500 text-[#1a0836]',
          'border-amber-400/60',
          { left: '1.2%', top: '59.2%' }
        )}
        {renderPortraitSeatCard(
          'blue',
          'BLUE SEAT',
          'bg-gradient-to-r from-sky-500 to-blue-700 text-white',
          'border-sky-400/70',
          { right: '1.2%', top: '57.6%' }
        )}

        {/* Interactive 3D Crown Pawns Mapped onto Baked Perspective Board */}
        <div className="absolute inset-0 z-20 pointer-events-none">
          {renderedPawns.map((pawn) => {
            const isStepping =
              steppingPawn?.color === pawn.color && steppingPawn?.pawnIdx === pawn.pawnIdx;
            const hopLift = isStepping && steppingPawn?.hopPulse ? -4 : 0;
            const hopScale = isStepping && steppingPawn?.hopPulse ? pawn.scale * 1.12 : pawn.scale;
            const posMs = isStepping && steppingPawn ? steppingPawn.stepMs : 160;
            const halfMs = Math.round(posMs / 2);
            const posTiming = isStepping && steppingPawn?.isYardExit ? 'cubic-bezier(0.22, 1, 0.36, 1)' : 'linear';

            return (
              <button
                key={`${pawn.color}-${pawn.pawnIdx}`}
                type="button"
                disabled={!pawn.isMovable}
                onClick={() => pawn.isMovable && executePawnMove(pawn.color, pawn.pawnIdx, diceValue)}
                style={{
                  left: `${pawn.xPct}%`,
                  top: `${pawn.yPct}%`,
                  height: pawn.step === 0 ? '3.55%' : '2.28%',
                  transform: `translate(-50%, calc(-50% + ${hopLift}px)) scale(${hopScale})`,
                  transitionProperty: 'left, top, transform',
                  transitionDuration: `${posMs}ms, ${posMs}ms, ${halfMs}ms`,
                  transitionTimingFunction: `${posTiming}, ${posTiming}, ease-in-out`,
                }}
                className={`absolute flex items-center justify-center pointer-events-auto ${
                  isStepping
                    ? 'z-40'
                    : pawn.isMovable
                    ? 'cursor-pointer animate-bounce z-30'
                    : 'cursor-default z-20'
                }`}
                title={`${pawn.color.toUpperCase()} Token`}
              >
                {pawn.isMovable && (
                  <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-3.5 h-1.5 rounded-full bg-[#fde047]/85 blur-[1.5px] ring-1 ring-[#fde047]" />
                )}
                <SafeAssetImage
                  src={PAWN_SPRITES[pawn.color]}
                  alt={`${pawn.color} pawn`}
                  className="h-full w-auto object-contain drop-shadow-[0_3px_4px_rgba(0,0,0,0.85)]"
                  fallbackNode={
                    <span
                      className="w-3.5 h-3.5 rounded-full border-2 border-[#fef08a] shadow-md flex items-center justify-center text-[7px] font-black text-white"
                      style={{ backgroundColor: PAWN_FALLBACK_HEX[pawn.color] }}
                    >
                      ♛
                    </span>
                  }
                />
              </button>
            );
          })}
        </div>

        {/* Centered Lobby Match Setup Card (Free/Diamond, 1v1/2v2, Stakes, Team A/B Join & Auto-Start — zero corner overlap) */}
        {matchStatus === 'lobby' && (
          <div
            className="absolute left-1/2 z-35 -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-[#160730]/94 backdrop-blur-md border border-amber-400/70 shadow-[0_10px_28px_rgba(0,0,0,0.85)] p-2 flex flex-col space-y-1.5 text-white"
            style={{ top: '53.5%', width: '58%' }}
          >
            {/* Mode Switch: Free Mode vs Diamond Mode */}
            <div className="grid grid-cols-2 gap-1 bg-[#0e0420]/90 p-0.5 rounded-xl border border-purple-400/30">
              <button
                type="button"
                disabled={!canConfigureLobby || isConfigPending}
                onClick={() => handleUpdateLobbyConfig({ gameMode: 'free', stake: 0 })}
                className={`py-1 rounded-lg text-[8px] font-black transition ${
                  gameMode === 'free'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-[#0c1d18] shadow'
                    : 'text-purple-200/80 hover:text-white'
                } ${canConfigureLobby ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
              >
                Free Mode
              </button>
              <button
                type="button"
                disabled={!canConfigureLobby || isConfigPending}
                onClick={() =>
                  handleUpdateLobbyConfig({
                    gameMode: 'diamond',
                    stake: entryStake > 0 ? entryStake : 1000,
                  })
                }
                className={`py-1 rounded-lg text-[8px] font-black transition ${
                  gameMode === 'diamond'
                    ? 'bg-gradient-to-r from-[#f59e0b] to-[#fde047] text-[#1a0836] shadow'
                    : 'text-purple-200/80 hover:text-white'
                } ${canConfigureLobby ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
              >
                💎 Diamond
              </button>
            </div>

            {/* Format Switch: 1v1 (2P) vs 2v2 (4P Teams) */}
            <div className="grid grid-cols-2 gap-1 bg-[#0e0420]/90 p-0.5 rounded-xl border border-purple-400/30">
              <button
                type="button"
                disabled={!canConfigureLobby || isConfigPending}
                onClick={() => handleUpdateLobbyConfig({ matchFormat: '1v1' })}
                className={`py-1 rounded-lg text-[8px] font-black transition ${
                  matchFormat === '1v1'
                    ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow'
                    : 'text-purple-200/80 hover:text-white'
                } ${canConfigureLobby ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
              >
                1v1 (2 Seats)
              </button>
              <button
                type="button"
                disabled={!canConfigureLobby || isConfigPending}
                onClick={() => handleUpdateLobbyConfig({ matchFormat: '2v2' })}
                className={`py-1 rounded-lg text-[8px] font-black transition ${
                  matchFormat === '2v2'
                    ? 'bg-gradient-to-r from-fuchsia-500 to-purple-500 text-white shadow'
                    : 'text-purple-200/80 hover:text-white'
                } ${canConfigureLobby ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
              >
                2v2 (Teams)
              </button>
            </div>

            {/* Diamond Stake Selector (500, 1K, 2K, 5K) — Shown in Diamond Mode */}
            {gameMode === 'diamond' ? (
              <div className="grid grid-cols-4 gap-1">
                {LUDO_DIAMOND_STAKES.map((stk) => {
                  const selected = entryStake === stk;
                  return (
                    <button
                      key={stk}
                      type="button"
                      disabled={!canConfigureLobby || isConfigPending}
                      onClick={() => handleUpdateLobbyConfig({ gameMode: 'diamond', stake: stk })}
                      className={`py-1 rounded-lg text-[8px] font-black border transition ${
                        selected
                          ? 'bg-gradient-to-b from-[#fde047] to-[#f59e0b] text-[#1a0836] border-amber-100 shadow'
                          : 'bg-[#251048]/85 text-amber-200 border-amber-400/35 hover:bg-purple-800/80'
                      } ${canConfigureLobby ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
                    >
                      {formatLudoStakeShort(stk)}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 text-center text-[7.5px] font-bold text-emerald-200">
                0 💎 Entry • 0 💎 Deduction & Payout
              </div>
            )}

            {/* Real-Time Open Slot / Team A & Team B Join Controls (Auto-starts when full) */}
            {matchFormat === '2v2' ? (
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  disabled={isSeatActionPending || (teamASeatedCount >= 2 && myCurrentTeam !== 'A')}
                  onClick={() => handleJoinOpenOrTeamSlot('A')}
                  className={`py-1 px-1.5 rounded-lg border text-[7.5px] font-black flex items-center justify-between transition ${
                    myCurrentTeam === 'A'
                      ? 'bg-sky-600/35 border-sky-300 text-sky-100'
                      : teamASeatedCount < 2
                      ? 'bg-rose-950/75 border-rose-400/60 text-amber-100 hover:bg-rose-900/85 cursor-pointer'
                      : 'bg-slate-900/60 border-white/15 text-slate-400 cursor-default'
                  }`}
                >
                  <span>{myCurrentTeam === 'A' ? '✓ Team A' : '+ Team A'}</span>
                  <span className="tabular-nums">{teamASeatedCount}/2</span>
                </button>
                <button
                  type="button"
                  disabled={isSeatActionPending || (teamBSeatedCount >= 2 && myCurrentTeam !== 'B')}
                  onClick={() => handleJoinOpenOrTeamSlot('B')}
                  className={`py-1 px-1.5 rounded-lg border text-[7.5px] font-black flex items-center justify-between transition ${
                    myCurrentTeam === 'B'
                      ? 'bg-emerald-600/35 border-emerald-300 text-emerald-100'
                      : teamBSeatedCount < 2
                      ? 'bg-emerald-950/75 border-emerald-400/60 text-amber-100 hover:bg-emerald-900/85 cursor-pointer'
                      : 'bg-slate-900/60 border-white/15 text-slate-400 cursor-default'
                  }`}
                >
                  <span>{myCurrentTeam === 'B' ? '✓ Team B' : '+ Team B'}</span>
                  <span className="tabular-nums">{teamBSeatedCount}/2</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-lg bg-[#1d0a3b]/90 border border-sky-400/35">
                <span className="text-[7.5px] font-bold text-sky-200 tabular-nums">
                  1v1 Seats: {humanSeatedCount}/2
                </span>
                {!isMySeatPresent && humanSeatedCount < 2 ? (
                  <button
                    type="button"
                    disabled={isSeatActionPending}
                    onClick={() => handleJoinOpenOrTeamSlot()}
                    className="px-2 py-0.5 rounded-md bg-gradient-to-r from-sky-400 to-indigo-400 text-[#0c1428] text-[7.5px] font-black cursor-pointer hover:brightness-110 active:scale-95 transition"
                  >
                    + Join 1v1
                  </button>
                ) : (
                  <span className="text-[7.5px] font-black text-emerald-300">
                    {isMySeatPresent ? '✓ Seated' : 'Full'}
                  </span>
                )}
              </div>
            )}

            {/* Clear Mode / Format / Total Pot Summary + Auto-Start Indicator */}
            <div className="px-2 py-1 rounded-lg bg-[#0d031e]/85 border border-amber-400/35 flex items-center justify-between text-[7.5px] font-black">
              <span className="text-purple-200">
                {gameMode === 'free'
                  ? 'FREE • Auto-Start'
                  : `Stake ${formatLudoStakeShort(entryStake)} 💎`}
              </span>
              <span className={gameMode === 'free' ? 'text-emerald-300' : 'text-[#fde047]'}>
                {gameMode === 'diamond' && matchFormat === '2v2'
                  ? `Pot ${prizePot.toLocaleString()} (50/50)`
                  : `Pot: ${prizePot.toLocaleString()} 💎`}
              </span>
            </div>
          </div>
        )}

        {/* Turn Indicator / Lobby Start Pill Centered Below Board */}
        <div
          className="absolute -translate-x-1/2 z-30 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#220e44]/95 via-[#36166b]/95 to-[#220e44]/95 border border-[#fde047]/65 shadow-[0_4px_14px_rgba(0,0,0,0.65)] flex items-center space-x-1.5"
          style={{ left: '42%', top: '75.8%' }}
        >
          {matchStatus === 'lobby' ? (
            <>
              <span className="text-[9px] font-black text-amber-200 whitespace-nowrap">
                {humanSeatedCount}/{expectedPlayerCount} {matchFormat.toUpperCase()}
              </span>
              {(isMySeatPresent || isLudoTableHost) && (
                <>
                  <button
                    type="button"
                    onClick={() => handleStartMatch(humanSeatedCount < expectedPlayerCount)}
                    className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#f59e0b] to-[#fde047] text-[#1a0836] text-[8.5px] font-black whitespace-nowrap cursor-pointer shadow hover:brightness-110 active:scale-95 transition"
                  >
                    {humanSeatedCount < expectedPlayerCount ? 'Start +Bots' : 'Start Match'}
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              <span className="text-[10px] font-black text-sky-300 whitespace-nowrap">
                {winnerColor
                  ? winnerTeam
                    ? `🏆 Team ${winnerTeam} Won!`
                    : `🏆 ${players[winnerColor].name} Won!`
                  : `${activePlayer.name}'s Turn`}
              </span>
              <SafeAssetImage
                src="/assets/ludo/dice_6.png"
                alt="turn"
                className="w-3.5 h-3.5 object-contain"
                fallbackNode={<span className="text-[10px] leading-none">🎲</span>}
              />
            </>
          )}
        </div>

        {/* Interactive 3D Golden Dice Seated Directly on Baked Gold Pedestal (x=85%, y=79.2%) */}
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center"
          style={{ left: '85.0%', top: '79.2%' }}
        >
          <button
            type="button"
            disabled={matchStatus !== 'playing' || winnerColor !== null || !isMyTurn || turnStep !== 'roll' || isRollingDice}
            onClick={() => triggerDiceRoll(activeTurn)}
            className={`relative flex flex-col items-center ${
              matchStatus === 'playing' && isMyTurn && turnStep === 'roll' && !winnerColor
                ? 'cursor-pointer hover:scale-105 transition'
                : 'cursor-default opacity-95'
            }`}
          >
            <DicePipFace value={diceValue} isRolling={isRollingDice} />
            <span
              className={`mt-1 px-2 py-[1.5px] rounded-full text-[7.5px] font-black tracking-wide whitespace-nowrap border shadow-md ${
                matchStatus === 'playing' && isMyTurn && turnStep === 'roll' && !winnerColor
                  ? 'bg-gradient-to-r from-[#4c1d95] to-[#7e22ce] text-[#fde047] border-[#fde047]/85 animate-pulse'
                  : 'bg-[#251048]/95 text-purple-200 border-amber-400/50'
              }`}
            >
              {matchStatus === 'lobby'
                ? 'JOIN SEAT!'
                : isRollingDice
                ? 'ROLLING...'
                : turnStep === 'move' && isMyTurn
                ? 'PICK TOKEN!'
                : isMyTurn
                ? 'TAP TO ROLL!'
                : `${activePlayer.name.slice(0, 8)}`}
            </span>
          </button>
        </div>

        {/* Floating Emoji Burst */}
        {floatingEmoji && (
          <div className="absolute left-1/2 top-[50%] -translate-x-1/2 z-50 text-5xl animate-bounce pointer-events-none drop-shadow-2xl">
            {floatingEmoji}
          </div>
        )}

        {/* =====================================================================
            5. LIVE CHAT FEED & FIXED BOTTOM CONTROL BAR
           ===================================================================== */}
        <div
          className="absolute left-2.5 z-30 overflow-y-auto flex flex-col justify-end space-y-1 pr-1"
          style={{ top: '79.6%', bottom: '8.8%', right: '28%' }}
        >
          {combinedMessages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-center space-x-1.5 px-2 py-0.5 rounded-lg border text-[9px] leading-tight backdrop-blur-xs ${
                msg.kind === 'gift'
                  ? 'bg-gradient-to-r from-amber-500/25 via-purple-900/75 to-purple-950/85 border-amber-400/50 text-pink-200'
                  : msg.kind === 'system'
                  ? 'bg-purple-900/65 border-purple-400/30 text-sky-200'
                  : 'bg-[#120624]/75 border-white/10 text-purple-100'
              }`}
            >
              <SafeAssetImage
                src={msg.avatar}
                fallbackSrc={DEFAULT_AVATAR_DATA_URI}
                alt={msg.sender}
                className="w-3.5 h-3.5 rounded-full object-cover border border-amber-300/60 shrink-0"
              />
              <p className="truncate">
                <span className="font-black text-white mr-1">{msg.sender}:</span>
                <span className={msg.kind === 'gift' ? 'font-bold text-rose-300' : 'font-semibold'}>
                  {msg.text}
                </span>
              </p>
            </div>
          ))}
        </div>

        {/* Emoji Quick Reaction Popover */}
        {showEmojiTray && (
          <div className="absolute bottom-14 right-16 z-50 bg-[#1c0a3b]/95 border border-amber-400/55 rounded-2xl p-2 grid grid-cols-4 gap-1.5 shadow-2xl">
            {QUICK_REACTIONS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => handleSendReaction(em)}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-amber-400/25 flex items-center justify-center text-lg cursor-pointer transition"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {/* Fixed Bottom Action Bar */}
        <form
          onSubmit={handleSendChat}
          className="absolute bottom-0 left-0 right-0 z-40 px-2.5 pb-2 pt-1 bg-gradient-to-t from-[#0d031c] via-[#170833]/95 to-transparent border-t border-amber-400/25 flex items-center space-x-1.5"
          style={{ height: '8.4%' }}
        >
          <div className="flex-1 min-w-0 flex items-center bg-[#1e0c3d]/95 border border-purple-400/35 rounded-xl px-2.5 h-8">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Live voice chat..."
              className="w-full bg-transparent text-[10.5px] text-white placeholder:text-purple-200/55 focus:outline-none"
            />
            {chatInput.trim().length > 0 && (
              <button
                type="submit"
                className="ml-1 text-amber-300 hover:text-amber-200 cursor-pointer shrink-0"
                title="Send"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              playSound('click');
              if (onToggleMic) onToggleMic();
              else toggleMic();
            }}
            title={effectiveMicMuted ? 'Unmute Mic' : 'Mute Mic'}
            className={`w-8 h-8 rounded-xl flex items-center justify-center border shadow cursor-pointer shrink-0 transition ${
              effectiveMicMuted
                ? 'bg-rose-600/90 border-rose-300/60 text-white'
                : 'bg-gradient-to-b from-emerald-400 to-emerald-600 border-emerald-200/75 text-white'
            }`}
          >
            {effectiveMicMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('click');
              if (onToggleSpeaker) onToggleSpeaker();
              else toggleSpeaker();
            }}
            title={effectiveSpeakerMuted ? 'Unmute Audio' : 'Mute Audio'}
            className={`w-8 h-8 rounded-xl flex items-center justify-center border shadow cursor-pointer shrink-0 transition ${
              effectiveSpeakerMuted
                ? 'bg-slate-800 border-slate-500/60 text-slate-300'
                : 'bg-[#2a1254] border-purple-400/45 text-purple-100'
            }`}
          >
            {effectiveSpeakerMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Headphones className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('click');
              setShowEmojiTray((prev) => !prev);
            }}
            title="Reactions"
            className="w-8 h-8 rounded-xl bg-[#2a1254] border border-purple-400/45 flex items-center justify-center text-purple-100 hover:bg-purple-800 cursor-pointer shrink-0 shadow"
          >
            <Smile className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('click');
              if (onOpenGiftModal) onOpenGiftModal();
              else setShowQuickGiftModal(true);
            }}
            className="px-2.5 h-8 rounded-xl bg-gradient-to-r from-[#7e22ce] via-[#a855f7] to-[#d97706] border border-[#fde68a]/70 text-white font-black text-[9.5px] flex items-center space-x-1 shadow-[0_0_12px_rgba(168,85,247,0.5)] cursor-pointer shrink-0 hover:brightness-110 transition"
          >
            <Gift className="w-3.5 h-3.5 text-[#fef08a]" />
            <span>Send Gift</span>
          </button>
        </form>

        {/* =====================================================================
            WINNER VICTORY MODAL OVERLAY
           ===================================================================== */}
        {winnerColor && (
          <div className="absolute inset-0 z-50 bg-[#120526]/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center space-y-4 animate-in fade-in">
            <SafeAssetImage
              src="/assets/ludo/gold_trophy.png"
              alt="Trophy"
              className="w-24 h-24 object-contain drop-shadow-[0_0_24px_rgba(250,204,21,0.75)]"
              fallbackNode={<span className="text-6xl drop-shadow-[0_0_24px_rgba(250,204,21,0.75)]">🏆</span>}
            />
            <div>
              <span className="px-3 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/50 text-[10px] font-black text-[#fde047] uppercase tracking-wider">
                {gameMode === 'free' ? 'Free Mode' : 'Diamond Mode'} • {matchFormat.toUpperCase()}
              </span>
              <h3 className="text-xl font-black text-white mt-2">
                {matchFormat === '2v2' && winnerTeam
                  ? `Team ${winnerTeam} Wins!`
                  : `${players[winnerColor].name} Wins!`}
              </h3>
              {matchFormat === '2v2' && winnerTeam && (
                <p className="text-[11px] font-bold text-sky-200 mt-0.5">
                  {winnerTeam === 'A'
                    ? `${players.red.name} & ${players.blue.name} (Red + Blue)`
                    : `${players.green.name} & ${players.yellow.name} (Green + Yellow)`}
                </p>
              )}
              <p className="text-xs font-bold text-amber-300 mt-1.5">
                {gameMode === 'free'
                  ? 'Free Match • 0 💎 Entry & Payout'
                  : matchFormat === '2v2'
                  ? `Total Pot: ${prizePot.toLocaleString()} 💎 (${Math.floor(prizePot / 2).toLocaleString()} 💎 each)`
                  : `Total Pot: ${prizePot.toLocaleString()} 💎 Diamonds`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleResetMatch()}
              className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#f59e0b] to-[#fde047] text-[#1a0836] font-black text-xs shadow-lg cursor-pointer hover:scale-105 transition"
            >
              Play Next Match
            </button>
          </div>
        )}

        {/* =====================================================================
            SETTINGS MODAL
           ===================================================================== */}
        {showSettingsModal && (
          <div
            className="absolute inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-5"
            onClick={() => setShowSettingsModal(false)}
          >
            <div
              className="w-full max-w-xs rounded-2xl bg-[#1c0a3c] border border-amber-400/60 p-4 text-white space-y-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-purple-400/25 pb-2">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-[#fde047]" />
                  <h3 className="text-xs font-black tracking-wide">Royal Ludo Settings</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSfxEnabled((p) => !p)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-purple-900/50 border border-purple-400/25 cursor-pointer"
                >
                  <span className="flex items-center space-x-2 font-bold">
                    <Volume2 className="w-4 h-4 text-amber-300" />
                    <span>Game Sound Effects</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      sfxEnabled ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {sfxEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setAutoRollEnabled((p) => !p)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-purple-900/50 border border-purple-400/25 cursor-pointer"
                >
                  <span className="flex items-center space-x-2 font-bold">
                    <Check className="w-4 h-4 text-amber-300" />
                    <span>Auto-Play on Timeout</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      autoRollEnabled ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {autoRollEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleResetMatch()}
                  className="w-full flex items-center justify-center space-x-2 px-3 py-2 rounded-xl bg-gradient-to-r from-[#7e22ce] to-[#f59e0b] font-black cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Table (Lobby)</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2 rounded-xl bg-purple-800/80 hover:bg-purple-700 border border-purple-400/35 font-black cursor-pointer"
                >
                  Minimize to Chatroom
                </button>

                {(canManageLudoRoom || onCloseForAll) && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettingsModal(false);
                      if (onCloseForAll) {
                        onCloseForAll();
                      } else if (effectiveRoomId) {
                        closeRoomLudoSession(effectiveRoomId, user?.id || 'host').catch(() => {});
                        onClose();
                      } else {
                        onClose();
                      }
                    }}
                    className="w-full py-2 rounded-xl bg-rose-600/85 hover:bg-rose-600 font-black cursor-pointer"
                  >
                    End Ludo for Everyone
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* =====================================================================
            FALLBACK QUICK GIFT MODAL
           ===================================================================== */}
        {showQuickGiftModal && (
          <div
            className="absolute inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end justify-center p-3"
            onClick={() => setShowQuickGiftModal(false)}
          >
            <div
              className="w-full rounded-2xl bg-[#1c0a3c] border border-amber-400/60 p-3.5 text-white space-y-2.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#fde047]">Send Royal Table Gift</span>
                <button type="button" onClick={() => setShowQuickGiftModal(false)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { name: 'Rose', cost: 10, emoji: '🌹' },
                  { name: 'Royal Crown', cost: 100, emoji: '👑' },
                  { name: 'Golden Trophy', cost: 500, emoji: '🏆' },
                ].map((g) => (
                  <button
                    key={g.name}
                    type="button"
                    onClick={() => handleQuickGift(g.name, g.cost, g.emoji)}
                    className="p-2 rounded-xl bg-purple-900/60 border border-amber-400/35 flex flex-col items-center space-y-1 cursor-pointer hover:bg-purple-800/80"
                  >
                    <span className="text-2xl">{g.emoji}</span>
                    <span className="text-[10px] font-black">{g.name}</span>
                    <span className="text-[9px] font-bold text-[#fde047]">{g.cost} 💎</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
