import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  X,
  Crown,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Bomb,
  Sparkles,
  Flame,
  Trophy,
  Gift,
  Users,
  User,
  Eye,
  Swords,
  Power,
  Lock,
  LogOut,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import {
  isSeatMatchingUser,
  resolveSeatIdentity,
} from '../../../utils/seatSyncHelper';
import {
  BUBBLE_SHOOTER_COLORS,
  BUBBLE_SHOOTER_COLS,
  BUBBLE_SHOOTER_INITIAL_ROWS,
  BUBBLE_SHOOTER_WIN_TARGET,
  BubbleShooterGemColor,
  BubbleShooterGridCell,
  BubbleShooterLiveState,
  BubbleShooterMode,
  pickRandomGemColor,
  syncBubbleShooterShot,
  syncBubbleShooterSwap,
} from '../../../services/bubbleShooterLiveService';

export interface RoomSeat {
  seatNumber: number; // 1 to 8
  uid?: string;
  uniqueId?: string;
  name?: string;
  avatar?: string;
  avatarFrame?: string;
  officialRole?: string | null;
  isSuperAdmin?: boolean;
  isSpeaking?: boolean;
  speakingVolume?: number;
  isMuted?: boolean;
  isHost?: boolean;
  isLocked?: boolean;
  isCurrentUser?: boolean;
  vipLevel?: number;
}

type GameMode = BubbleShooterMode;
type GemColor = BubbleShooterGemColor;

interface BubbleShooterGameProps {
  isOpen?: boolean;
  roomId?: string;
  liveGame?: BubbleShooterLiveState | null;
  currentUserId?: string;
  currentUserUniqueId?: string;
  currentUserName?: string;
  currentUserAvatar?: string;
  diamonds?: number;
  seats?: RoomSeat[];
  mySeatIndex?: number | null;
  isMicOn?: boolean;
  canEndMatchForAll?: boolean;
  onJoinSeat?: (seatNumber: number) => void;
  onLeaveSeat?: () => void;
  onToggleMic?: () => void;
  onOpenGiftModal?: () => void;
  onStakeDeduct?: (stakeAmount: number) => Promise<boolean> | boolean;
  onMatchWin?: (rewardDiamonds: number, mode: GameMode, stake: number) => void;
  onStartNewMatch?: (mode: GameMode, stake: number) => Promise<void> | void;
  onJoinAsOpponent?: () => Promise<boolean> | boolean;
  onEndMatchForAll?: () => Promise<void> | void;
  onClose?: () => void;
}

interface GridBubble {
  row: number;
  col: number;
  color: GemColor;
  special?: 'star' | 'normal';
}

interface FloatingScore {
  id: number;
  x: number;
  y: number;
  text: string;
  alpha: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
}

const GEM_PALETTE: Record<
  GemColor,
  { core: string; light: string; dark: string; facet: string; glow: string }
> = {
  red: {
    core: '#ef4444',
    light: '#fca5a5',
    dark: '#991b1b',
    facet: '#fee2e2',
    glow: 'rgba(239,68,68,0.55)',
  },
  blue: {
    core: '#3b82f6',
    light: '#93c5fd',
    dark: '#1e40af',
    facet: '#dbeafe',
    glow: 'rgba(59,130,246,0.55)',
  },
  green: {
    core: '#10b981',
    light: '#6ee7b7',
    dark: '#065f46',
    facet: '#d1fae5',
    glow: 'rgba(16,185,129,0.55)',
  },
  yellow: {
    core: '#f59e0b',
    light: '#fde68a',
    dark: '#92400e',
    facet: '#fef3c7',
    glow: 'rgba(245,158,11,0.55)',
  },
  purple: {
    core: '#a855f7',
    light: '#d8b4fe',
    dark: '#581c87',
    facet: '#f3e8ff',
    glow: 'rgba(168,85,247,0.55)',
  },
  orange: {
    core: '#f97316',
    light: '#fdba74',
    dark: '#9a3412',
    facet: '#ffedd5',
    glow: 'rgba(249,115,22,0.55)',
  },
};

const STAKES = [
  { label: '500', value: 500 },
  { label: '1K', value: 1000 },
  { label: '2K', value: 2000 },
  { label: '5K', value: 5000 },
];
const WIN_TARGET = BUBBLE_SHOOTER_WIN_TARGET;
const COLS = BUBBLE_SHOOTER_COLS;
const INITIAL_ROWS = BUBBLE_SHOOTER_INITIAL_ROWS;

const getCellCoords = (row: number, col: number, width: number) => {
  const radius = Math.floor((width - 28) / (COLS * 2));
  const offsetX = row % 2 === 1 ? radius : 0;
  const x = 14 + radius + col * radius * 2 + offsetX;
  const y = 16 + radius + row * (radius * 1.76);
  return { x, y, radius };
};

const boardCellsToGrid = (cells: BubbleShooterGridCell[]): GridBubble[] =>
  cells.map((cell) => ({
    row: cell.r,
    col: cell.c,
    color: BUBBLE_SHOOTER_COLORS.includes(cell.k) ? cell.k : 'red',
    special: cell.s === 1 ? 'star' : 'normal',
  }));

const gridToBoardCells = (grid: GridBubble[]): BubbleShooterGridCell[] =>
  grid.map((g) => {
    const cell: BubbleShooterGridCell = { r: g.row, c: g.col, k: g.color };
    if (g.special === 'star') cell.s = 1;
    return cell;
  });

export const BubbleShooterGame: React.FC<BubbleShooterGameProps> = ({
  isOpen = true,
  roomId = '',
  liveGame = null,
  currentUserId,
  currentUserUniqueId,
  currentUserName,
  currentUserAvatar,
  diamonds,
  seats,
  mySeatIndex,
  isMicOn,
  canEndMatchForAll = false,
  onJoinSeat,
  onLeaveSeat,
  onToggleMic,
  onOpenGiftModal,
  onStakeDeduct,
  onMatchWin,
  onStartNewMatch,
  onJoinAsOpponent,
  onEndMatchForAll,
  onClose,
}) => {
  // =========================================================================
  // ALL REACT HOOKS STRICTLY AT THE TOP BEFORE ANY CONDITIONAL RETURNS
  // =========================================================================
  const appCtx = useApp();
  const activeRoom = appCtx.activeRoom;
  const ctxUser = appCtx.user;

  const effectiveRoomId = roomId || activeRoom?.id || '';
  const effectiveUserId = currentUserId || ctxUser?.id || '';
  const effectiveUserUniqueId = currentUserUniqueId || ctxUser?.uniqueId || '';
  const effectiveUserName = currentUserName || ctxUser?.name || 'You';
  const effectiveUserAvatar = currentUserAvatar || ctxUser?.avatar || '';
  const effectiveDiamonds =
    typeof diamonds === 'number' ? diamonds : Math.max(0, Number(ctxUser?.diamonds) || 0);
  const effectiveMicOn = typeof isMicOn === 'boolean' ? isMicOn : Boolean(appCtx.isMicOn);

  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [isJoining1v1, setIsJoining1v1] = useState<boolean>(false);
  const [isSwitchingMode, setIsSwitchingMode] = useState<boolean>(false);

  const [localActiveColor, setLocalActiveColor] = useState<GemColor>('red');
  const [localNextColor, setLocalNextColor] = useState<GemColor>('blue');
  const [activeBooster, setActiveBooster] = useState<'bomb' | 'rainbow' | 'fire' | null>(null);
  const [boosters, setBoosters] = useState({ bomb: 1, rainbow: 2, fire: 1 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridRef = useRef<GridBubble[]>([]);
  const aimAngleRef = useRef<number>(-Math.PI / 2 + 0.22);
  const flyingBubbleRef = useRef<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    color: GemColor;
    booster: 'bomb' | 'rainbow' | 'fire' | null;
    nextActiveColor: GemColor;
    nextUpcomingColor: GemColor;
  } | null>(null);
  const floatingScoresRef = useRef<FloatingScore[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const animIdRef = useRef<number>(0);
  const lastShotIdRef = useRef<string | null>(null);
  const rewardedMatchIdRef = useRef<string | null>(null);

  // Live 8-seat voice bar directly synced to the active room's live voice seats & current user profile
  const { liveVoiceSeats, effectiveMySeatIndex, occupiedSeatCount } = useMemo(() => {
    const rawRoomSeats = activeRoom?.seats || [];
    const foundUserIdxInRoom = rawRoomSeats.findIndex((s) =>
      isSeatMatchingUser(s, effectiveUserId, effectiveUserUniqueId)
    );
    const resolvedMySeatIdx =
      typeof mySeatIndex === 'number'
        ? mySeatIndex
        : typeof appCtx.mySeatIndex === 'number'
        ? appCtx.mySeatIndex
        : foundUserIdxInRoom >= 0
        ? foundUserIdxInRoom
        : null;

    const hostUid = activeRoom?.host?.id || '';
    const hostUniqueId = activeRoom?.host?.uniqueId || '';

    const normalized: RoomSeat[] = Array.from({ length: 8 }).map((_, idx) => {
      const propSeat = Array.isArray(seats)
        ? seats.find((s) => s.seatNumber === idx + 1) || seats[idx]
        : undefined;
      const roomSeat = rawRoomSeats.find((s) => s?.index === idx) || rawRoomSeats[idx];
      const seatIdentity = resolveSeatIdentity(roomSeat);

      const isSelfByIndex = resolvedMySeatIdx !== null && idx === resolvedMySeatIdx;
      const isSelfByProp = Boolean(
        propSeat?.isCurrentUser ||
          (propSeat?.uid && effectiveUserId && propSeat.uid === effectiveUserId) ||
          (propSeat?.uniqueId && effectiveUserUniqueId && propSeat.uniqueId === effectiveUserUniqueId)
      );
      const isSelfByRoom = isSeatMatchingUser(roomSeat, effectiveUserId, effectiveUserUniqueId);
      const isCurrentUserSeat = isSelfByIndex || isSelfByProp || isSelfByRoom;

      const resolvedUid = isCurrentUserSeat
        ? effectiveUserId
        : propSeat?.uid || roomSeat?.user?.id || seatIdentity.occupantId || undefined;

      const isLocked = Boolean(propSeat?.isLocked ?? roomSeat?.isLocked);

      if (!resolvedUid) {
        return {
          seatNumber: idx + 1,
          isHost: false,
          isLocked,
          isCurrentUser: false,
        };
      }

      const resolvedUniqueId = isCurrentUserSeat
        ? effectiveUserUniqueId
        : propSeat?.uniqueId || roomSeat?.user?.uniqueId || seatIdentity.uniqueId || '';

      const resolvedName = isCurrentUserSeat
        ? effectiveUserName
        : propSeat?.name ||
          roomSeat?.user?.name ||
          (roomSeat as any)?.name ||
          (resolvedUniqueId ? `ID ${resolvedUniqueId}` : 'Chatzo User');

      const resolvedAvatar = isCurrentUserSeat
        ? effectiveUserAvatar
        : propSeat?.avatar || roomSeat?.user?.avatar || (roomSeat as any)?.avatar || '';

      const seatIsMuted =
        typeof propSeat?.isMuted === 'boolean'
          ? propSeat.isMuted
          : Boolean(roomSeat?.isMuted) || (isCurrentUserSeat && !effectiveMicOn);

      const seatIsSpeaking =
        typeof propSeat?.isSpeaking === 'boolean'
          ? propSeat.isSpeaking
          : !seatIsMuted && Boolean(roomSeat?.isSpeaking);

      const isHostOccupant =
        typeof propSeat?.isHost === 'boolean'
          ? propSeat.isHost
          : Boolean(
              (hostUid && resolvedUid === hostUid) ||
                (hostUniqueId && resolvedUniqueId && resolvedUniqueId === hostUniqueId)
            );

      return {
        seatNumber: idx + 1,
        uid: resolvedUid,
        uniqueId: resolvedUniqueId || undefined,
        name: resolvedName,
        avatar: resolvedAvatar,
        isSpeaking: seatIsSpeaking,
        isMuted: seatIsMuted,
        isHost: isHostOccupant,
        isLocked,
        isCurrentUser: isCurrentUserSeat,
        vipLevel: propSeat?.vipLevel ?? roomSeat?.user?.vipLevel ?? 0,
      };
    });

    const count = normalized.filter((s) => Boolean(s.uid || s.uniqueId || s.name)).length;
    return {
      liveVoiceSeats: normalized,
      effectiveMySeatIndex: resolvedMySeatIdx,
      occupiedSeatCount: count,
    };
  }, [
    seats,
    activeRoom?.seats,
    activeRoom?.host?.id,
    activeRoom?.host?.uniqueId,
    mySeatIndex,
    appCtx.mySeatIndex,
    effectiveUserId,
    effectiveUserUniqueId,
    effectiveUserName,
    effectiveUserAvatar,
    effectiveMicOn,
  ]);

  // Derived multiplayer / spectator role flags (memoized cleanly before effects)
  const roleInfo = useMemo(() => {
    const isPlayer1 = Boolean(
      liveGame && effectiveUserId && liveGame.player1?.uid === effectiveUserId
    );
    const isPlayer2 = Boolean(
      liveGame && effectiveUserId && liveGame.player2?.uid === effectiveUserId
    );
    const isActivePlayer = liveGame ? isPlayer1 || isPlayer2 : true;
    const isSpectator = Boolean(liveGame && !isActivePlayer);
    const canControlMode = !liveGame || isPlayer1 || canEndMatchForAll;
    const mode: GameMode = liveGame?.mode || '1V1_FREE';
    const selectedStake = liveGame?.stake || 0;
    const winTarget = liveGame?.winTarget || WIN_TARGET;
    const isFinished = Boolean(liveGame?.status === 'finished' || liveGame?.winnerUid);
    const canJoin1v1 = Boolean(
      isSpectator &&
        liveGame &&
        liveGame.mode !== 'SINGLE_FREE' &&
        !liveGame.player2 &&
        !isFinished
    );
    const p1 = liveGame?.player1 || {
      uid: effectiveUserId || 'player1',
      name: effectiveUserName,
      avatar: effectiveUserAvatar,
      score: 0,
      shotsLeft: 25,
      joinedAtMs: 0,
    };
    const p2 = liveGame?.player2 || null;
    const myShotsLeft = isPlayer2 && p2 ? p2.shotsLeft : p1.shotsLeft;
    return {
      isPlayer1,
      isPlayer2,
      isActivePlayer,
      isSpectator,
      canControlMode,
      mode,
      selectedStake,
      winTarget,
      isFinished,
      canJoin1v1,
      p1,
      p2,
      myShotsLeft,
    };
  }, [liveGame, effectiveUserId, effectiveUserName, effectiveUserAvatar, canEndMatchForAll]);

  const showTempBanner = useCallback((msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const buildFallbackGrid = useCallback(() => {
    const list: GridBubble[] = [];
    for (let r = 0; r < INITIAL_ROWS; r++) {
      const rowCols = r % 2 === 1 ? COLS - 1 : COLS;
      for (let c = 0; c < rowCols; c++) {
        list.push({
          row: r,
          col: c,
          color: pickRandomGemColor(),
          special: Math.random() < 0.14 ? 'star' : 'normal',
        });
      }
    }
    gridRef.current = list;
  }, []);

  const addPopParticles = useCallback((x: number, y: number, color: GemColor) => {
    const pal = GEM_PALETTE[color];
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
      const speed = 1.6 + Math.random() * 3.4;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: i % 2 === 0 ? pal.light : '#fde047',
        size: 2.5 + Math.random() * 2.5,
        alpha: 1,
      });
    }
  }, []);

  const findConnectedMatches = useCallback((start: GridBubble, targetColor: GemColor) => {
    const visited = new Set<string>();
    const matches: GridBubble[] = [];
    const queue: GridBubble[] = [start];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const key = `${curr.row},${curr.col}`;
      if (visited.has(key)) continue;
      visited.add(key);

      if (curr.color === targetColor) {
        matches.push(curr);
        const isOdd = curr.row % 2 === 1;
        const neighborOffsets = isOdd
          ? [
              [-1, 0],
              [-1, 1],
              [0, -1],
              [0, 1],
              [1, 0],
              [1, 1],
            ]
          : [
              [-1, -1],
              [-1, 0],
              [0, -1],
              [0, 1],
              [1, -1],
              [1, 0],
            ];

        for (const [dr, dc] of neighborOffsets) {
          const nb = gridRef.current.find(
            (b) => b.row === curr.row + dr && b.col === curr.col + dc
          );
          if (nb && !visited.has(`${nb.row},${nb.col}`)) {
            queue.push(nb);
          }
        }
      }
    }
    return matches;
  }, []);

  // Hydrate board, colors, and remote shot effects from Firestore liveGame snapshot
  useEffect(() => {
    if (!liveGame) {
      if (gridRef.current.length === 0) {
        buildFallbackGrid();
      }
      return;
    }

    if (Array.isArray(liveGame.board) && liveGame.board.length > 0) {
      gridRef.current = boardCellsToGrid(liveGame.board);
    }

    if (liveGame.activeColor && BUBBLE_SHOOTER_COLORS.includes(liveGame.activeColor)) {
      setLocalActiveColor(liveGame.activeColor);
    }
    if (liveGame.nextColor && BUBBLE_SHOOTER_COLORS.includes(liveGame.nextColor)) {
      setLocalNextColor(liveGame.nextColor);
    }

    const shot = liveGame.lastShot;
    if (shot && shot.shotId !== lastShotIdRef.current) {
      lastShotIdRef.current = shot.shotId;
      // Spectators and opponents see cannon rotate & pop effects from remote shots
      if (shot.actorUid !== effectiveUserId) {
        aimAngleRef.current = shot.angle;
        if (shot.gained > 0) {
          addPopParticles(shot.hitX, shot.hitY, shot.color);
          floatingScoresRef.current.push({
            id: Date.now() + Math.random(),
            x: shot.hitX,
            y: shot.hitY,
            text: `+${shot.gained}`,
            alpha: 1,
          });
        }
      }
    }
  }, [liveGame, effectiveUserId, buildFallbackGrid, addPopParticles]);

  // Reset boosters cleanly when a new match starts
  useEffect(() => {
    if (!liveGame?.matchId) return;
    setBoosters({ bomb: 1, rainbow: 2, fire: 1 });
    setActiveBooster(null);
    flyingBubbleRef.current = null;
  }, [liveGame?.matchId]);

  // Main 60fps Canvas Render & Physics Loop
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawFacetedGem = (
      x: number,
      y: number,
      r: number,
      color: GemColor,
      isStar?: boolean
    ) => {
      const pal = GEM_PALETTE[color];
      ctx.save();

      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = 10;

      const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
      grad.addColorStop(0, pal.light);
      grad.addColorStop(0.55, pal.core);
      grad.addColorStop(1, pal.dark);

      ctx.beginPath();
      ctx.arc(x, y, r - 1, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = 1;
      const innerR = r * 0.54;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
        const vx = x + Math.cos(a) * innerR;
        const vy = y + Math.sin(a) * innerR;
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(x - r * 0.28, y - r * 0.32, r * 0.26, r * 0.14, -0.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fill();

      if (isStar) {
        ctx.fillStyle = '#fef08a';
        ctx.font = `bold ${Math.floor(r * 0.9)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', x, y + 1);
      }

      ctx.restore();
    };

    const loop = () => {
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#1e4e8c');
      bgGrad.addColorStop(0.55, '#2b6cb0');
      bgGrad.addColorStop(1, '#3b82c4');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      const beamGrad = ctx.createRadialGradient(W * 0.5, 0, 10, W * 0.5, H * 0.35, W * 0.8);
      beamGrad.addColorStop(0, 'rgba(255, 250, 210, 0.22)');
      beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(0, 0, W, H);

      // Draw live board gems
      for (const b of gridRef.current) {
        const { x, y, radius } = getCellCoords(b.row, b.col, W);
        drawFacetedGem(x, y, radius, b.color, b.special === 'star');
      }

      // Draw dotted aiming line ONLY for active players (hidden in Spectator mode)
      const cannonX = W / 2;
      const cannonY = H - 26;
      if (roleInfo.isActivePlayer && !flyingBubbleRef.current && !roleInfo.isFinished) {
        let tx = cannonX;
        let ty = cannonY - 14;
        let vx = Math.cos(aimAngleRef.current) * 14;
        let vy = Math.sin(aimAngleRef.current) * 14;

        ctx.save();
        for (let step = 0; step < 34; step++) {
          tx += vx;
          ty += vy;
          if (tx <= 18 || tx >= W - 18) vx = -vx;
          if (ty <= 24) break;
          ctx.beginPath();
          ctx.arc(tx, ty, 3, 0, Math.PI * 2);
          ctx.fillStyle =
            step % 2 === 0 ? 'rgba(254, 240, 138, 0.92)' : 'rgba(255, 255, 255, 0.78)';
          ctx.fill();
        }
        ctx.restore();
      }

      // Update & Draw Flying Bubble (active player's shot)
      const fb = flyingBubbleRef.current;
      if (fb) {
        fb.x += fb.vx;
        fb.y += fb.vy;
        if (fb.x <= 18 || fb.x >= W - 18) fb.vx = -fb.vx;

        const r = Math.floor((W - 28) / (COLS * 2));
        drawFacetedGem(fb.x, fb.y, r, fb.color);

        let hit = fb.y <= r + 14;
        for (const b of gridRef.current) {
          const pos = getCellCoords(b.row, b.col, W);
          const dist = Math.hypot(fb.x - pos.x, fb.y - pos.y);
          if (dist <= r * 1.78) {
            hit = true;
            break;
          }
        }

        if (hit) {
          const approxRow = Math.max(0, Math.round((fb.y - 16 - r) / (r * 1.76)));
          const maxCols = approxRow % 2 === 1 ? COLS - 1 : COLS;
          const offsetX = approxRow % 2 === 1 ? r : 0;
          const approxCol = Math.min(
            maxCols - 1,
            Math.max(0, Math.round((fb.x - 14 - r - offsetX) / (r * 2)))
          );

          const newCell: GridBubble = { row: approxRow, col: approxCol, color: fb.color };
          gridRef.current.push(newCell);

          let matches: GridBubble[] = [];
          if (fb.booster === 'bomb') {
            matches = gridRef.current.filter(
              (g) => Math.abs(g.row - approxRow) <= 1 && Math.abs(g.col - approxCol) <= 1
            );
          } else if (fb.booster === 'fire') {
            matches = gridRef.current.filter((g) => g.row === approxRow);
          } else if (fb.booster === 'rainbow') {
            matches = gridRef.current.filter(
              (g) => Math.abs(g.row - approxRow) <= 2 && Math.abs(g.col - approxCol) <= 2
            );
          } else {
            matches = findConnectedMatches(newCell, fb.color);
          }

          let gained = 0;
          let poppedCount = 0;
          if (matches.length >= 3 || fb.booster !== null) {
            const removeSet = new Set(matches.map((m) => `${m.row},${m.col}`));
            const starBonus = matches.filter((m) => m.special === 'star').length * 250;
            gridRef.current = gridRef.current.filter(
              (g) => !removeSet.has(`${g.row},${g.col}`)
            );
            poppedCount = matches.length;
            gained = poppedCount * 150 + starBonus;
            addPopParticles(fb.x, fb.y, fb.color);
            floatingScoresRef.current.push({
              id: Date.now() + Math.random(),
              x: fb.x,
              y: fb.y,
              text: `+${gained}`,
              alpha: 1,
            });
          }

          if (gridRef.current.length < 18) {
            buildFallbackGrid();
          }

          const nextBoardSnapshot = gridToBoardCells(gridRef.current);
          const shotHitX = fb.x;
          const shotHitY = fb.y;
          const shotAngle = fb.angle;
          const shotColor = fb.color;
          const shotNextActive = fb.nextActiveColor;
          const shotNextUpcoming = fb.nextUpcomingColor;
          flyingBubbleRef.current = null;

          // Sync landed shot atomically to Firestore under rooms/{roomId}/activeGame/bubble_shooter
          if (liveGame?.matchId && effectiveRoomId && effectiveUserId && roleInfo.isActivePlayer) {
            syncBubbleShooterShot({
              roomId: effectiveRoomId,
              matchId: liveGame.matchId,
              actorUid: effectiveUserId,
              actorName: effectiveUserName,
              angle: shotAngle,
              shotColor,
              hitX: shotHitX,
              hitY: shotHitY,
              gained,
              poppedCount,
              nextBoard: nextBoardSnapshot,
              nextActiveColor: shotNextActive,
              nextUpcomingColor: shotNextUpcoming,
            })
              .then((res) => {
                if (res.wonMatch && rewardedMatchIdRef.current !== liveGame.matchId) {
                  rewardedMatchIdRef.current = liveGame.matchId;
                  onMatchWin?.(res.rewardDiamonds, roleInfo.mode, roleInfo.selectedStake);
                }
              })
              .catch(() => {});
          }
        }
      }

      // Draw Pop Particles
      particlesRef.current = particlesRef.current
        .map((p) => ({
          ...p,
          x: p.x + p.vx,
          y: p.y + p.vy,
          alpha: p.alpha - 0.03,
        }))
        .filter((p) => p.alpha > 0);

      for (const p of particlesRef.current) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw Floating "+150 / +300" Popups
      floatingScoresRef.current = floatingScoresRef.current
        .map((fs) => ({ ...fs, y: fs.y - 1.1, alpha: fs.alpha - 0.022 }))
        .filter((fs) => fs.alpha > 0);

      for (const fs of floatingScoresRef.current) {
        ctx.save();
        ctx.globalAlpha = fs.alpha;
        ctx.font = '900 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 4;
        ctx.strokeText(fs.text, fs.x, fs.y);
        ctx.fillStyle = '#fef08a';
        ctx.fillText(fs.text, fs.x, fs.y);
        ctx.restore();
      }

      // Draw Royal Gold & Cyan Celestial Cannon at bottom center
      ctx.save();
      ctx.translate(cannonX, cannonY);
      ctx.rotate(aimAngleRef.current + Math.PI / 2);

      const barrelGrad = ctx.createLinearGradient(-14, -26, 14, 10);
      barrelGrad.addColorStop(0, '#38bdf8');
      barrelGrad.addColorStop(0.5, '#1d4ed8');
      barrelGrad.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = barrelGrad;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-13, -28, 26, 30, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.roundRect(-15, -31, 30, 6, 3);
      ctx.fill();
      ctx.restore();

      drawFacetedGem(cannonX, cannonY - 4, 16, localActiveColor);

      animIdRef.current = requestAnimationFrame(loop);
    };

    animIdRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animIdRef.current);
  }, [
    isOpen,
    localActiveColor,
    effectiveRoomId,
    liveGame?.matchId,
    effectiveUserId,
    effectiveUserName,
    roleInfo.isActivePlayer,
    roleInfo.isFinished,
    roleInfo.mode,
    roleInfo.selectedStake,
    buildFallbackGrid,
    addPopParticles,
    findConnectedMatches,
    onMatchWin,
  ]);

  if (!isOpen) return null;

  // =========================================================================
  // INTERACTION HANDLERS (STRICTLY GUARDED AGAINST SPECTATORS)
  // =========================================================================
  const handleModeOrStakeSelect = async (newMode: GameMode, stakeVal = 0) => {
    if (!roleInfo.canControlMode) {
      showTempBanner('Spectator Mode • Only match host can change mode');
      return;
    }
    if (isSwitchingMode) return;
    setIsSwitchingMode(true);
    try {
      if (newMode === '1V1_STAKE') {
        if (effectiveDiamonds < stakeVal) {
          showTempBanner(`Need ${stakeVal.toLocaleString()} Diamonds to play this stake`);
          return;
        }
        if (onStakeDeduct) {
          const ok = await onStakeDeduct(stakeVal);
          if (!ok) return;
        }
      }
      await onStartNewMatch?.(newMode, stakeVal);
    } finally {
      setIsSwitchingMode(false);
    }
  };

  const handleJoin1v1Click = async () => {
    if (!roleInfo.canJoin1v1 || isJoining1v1) return;
    setIsJoining1v1(true);
    try {
      if (roleInfo.mode === '1V1_STAKE' && roleInfo.selectedStake > 0) {
        if (effectiveDiamonds < roleInfo.selectedStake) {
          showTempBanner(`Need ${roleInfo.selectedStake.toLocaleString()} 💎 to join 1v1`);
          return;
        }
      }
      const joined = await onJoinAsOpponent?.();
      if (joined) {
        showTempBanner('⚔️ Joined 1v1 Match! Race to 25,000 pts!');
      }
    } finally {
      setIsJoining1v1(false);
    }
  };

  const swapBubbles = () => {
    if (roleInfo.isSpectator || roleInfo.isFinished) return;
    const swappedActive = localNextColor;
    const swappedNext = localActiveColor;
    setLocalActiveColor(swappedActive);
    setLocalNextColor(swappedNext);
    if (liveGame?.matchId && effectiveRoomId && effectiveUserId) {
      syncBubbleShooterSwap(
        effectiveRoomId,
        liveGame.matchId,
        effectiveUserId,
        swappedActive,
        swappedNext
      ).catch(() => {});
    }
  };

  const handleVoiceSeatPress = (seatNumber: number) => {
    if (onJoinSeat) {
      onJoinSeat(seatNumber);
    } else {
      appCtx.switchSeat(seatNumber - 1);
    }
  };

  const handleVoiceMicToggle = () => {
    if (onToggleMic) {
      onToggleMic();
    } else {
      appCtx.toggleMic();
    }
  };

  const handleVoiceSeatLeave = () => {
    if (onLeaveSeat) {
      onLeaveSeat();
    } else {
      appCtx.leaveSeat();
    }
  };

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>, fire: boolean) => {
    // Spectators can never aim or fire shots
    if (roleInfo.isSpectator || roleInfo.isFinished || flyingBubbleRef.current) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * canvas.height;

    const cannonX = canvas.width / 2;
    const cannonY = canvas.height - 26;
    let angle = Math.atan2(py - cannonY, px - cannonX);
    if (angle > -0.22) angle = -0.22;
    if (angle < -Math.PI + 0.22) angle = -Math.PI + 0.22;
    aimAngleRef.current = angle;

    if (fire) {
      const speed = 13;
      const upcomingAfterShot = pickRandomGemColor();
      flyingBubbleRef.current = {
        x: cannonX,
        y: cannonY - 12,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        angle,
        color: localActiveColor,
        booster: activeBooster,
        nextActiveColor: localNextColor,
        nextUpcomingColor: upcomingAfterShot,
      };
      setActiveBooster(null);
      setLocalActiveColor(localNextColor);
      setLocalNextColor(upcomingAfterShot);
    }
  };

  const p1Pct = Math.min(100, Math.round((roleInfo.p1.score / roleInfo.winTarget) * 100));
  const p2Pct = roleInfo.p2
    ? Math.min(100, Math.round((roleInfo.p2.score / roleInfo.winTarget) * 100))
    : 0;
  const activeWinPrize =
    roleInfo.mode === '1V1_STAKE' ? roleInfo.selectedStake * 2 : 0;
  const didCurrentUserWin = Boolean(
    liveGame?.winnerUid && effectiveUserId && liveGame.winnerUid === effectiveUserId
  );

  return (
    <div className="fixed inset-0 z-50 bg-[#0c1f3d] flex items-center justify-center overflow-hidden select-none">
      <div className="relative flex flex-col w-full h-full max-w-md mx-auto select-none overflow-hidden bg-gradient-to-b from-[#1e4a82] via-[#2b6cb0] to-[#1d4e89] text-white font-sans">
        {/* 1. TOP NAV HEADER WITH GOLD TRIM & DIAMOND COUNTER */}
        <div className="shrink-0 flex items-center justify-between px-2.5 pt-2 pb-1.5 bg-gradient-to-r from-[#173763]/90 via-[#1f4b85]/90 to-[#173763]/90 border-b border-amber-300/40">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-amber-400/15 border border-amber-300/60 flex items-center justify-center text-amber-200 active:scale-95 shrink-0 cursor-pointer"
              title="Minimize to Voice Room"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="leading-tight min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold tracking-wide bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400 bg-clip-text text-transparent truncate">
                  Bubble Shooter
                </span>
                {roleInfo.isSpectator && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full bg-sky-500/30 border border-sky-300/70 text-[9px] font-black text-sky-100 uppercase tracking-wider shrink-0">
                    <Eye className="w-2.5 h-2.5" />
                    Spectator
                  </span>
                )}
              </div>
              <div className="text-[10px] text-sky-100 flex items-center gap-1 truncate">
                <span>
                  Room #{(effectiveRoomId || 'LIVE').slice(0, 8)} • Live Sync
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#13315c] to-[#1e4e8c] border border-amber-300/80 shadow-[0_0_12px_rgba(251,191,36,0.35)]">
              <span className="text-xs">💎</span>
              <span className="text-xs font-extrabold text-amber-100 tabular-nums">
                {effectiveDiamonds.toLocaleString()}
              </span>
            </div>

            {canEndMatchForAll && onEndMatchForAll && (
              <button
                type="button"
                onClick={() => onEndMatchForAll()}
                className="w-7 h-7 rounded-full bg-rose-500/25 border border-rose-300/70 flex items-center justify-center text-rose-200 hover:bg-rose-500/40 active:scale-95 cursor-pointer"
                title="End Bubble Shooter for Entire Room"
              >
                <Power className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-amber-400/15 border border-amber-300/60 flex items-center justify-center text-amber-200 active:scale-95 cursor-pointer"
              title="Minimize Game"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 2. SINGLE-ROW 8-SEAT LIVE ROOM VOICE BAR (SYNCED TO ACTIVE ROOM SEATS & USER PROFILE) */}
        <div className="shrink-0 px-1.5 pt-1.5 pb-1 bg-[#143460]/85 border-b border-amber-300/35">
          <div className="grid grid-cols-8 gap-0.5">
            {liveVoiceSeats.map((seat) => {
              const occupied = Boolean(seat.uid || seat.uniqueId || seat.name);
              const isMe = Boolean(seat.isCurrentUser);
              const displayId = seat.uniqueId || '';
              return (
                <button
                  type="button"
                  key={seat.seatNumber}
                  onClick={() => handleVoiceSeatPress(seat.seatNumber)}
                  title={
                    occupied
                      ? `${seat.name || 'User'}${displayId ? ` (ID ${displayId})` : ''} • Seat #${seat.seatNumber}`
                      : seat.isLocked
                      ? `Seat #${seat.seatNumber} (Locked)`
                      : `Join Voice Seat #${seat.seatNumber}`
                  }
                  className="flex flex-col items-center group cursor-pointer min-w-0"
                >
                  <div
                    className={`relative w-9 h-9 rounded-full flex items-center justify-center border-2 transition ${
                      occupied
                        ? seat.isSpeaking
                          ? 'border-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.9)] bg-sky-900'
                          : isMe
                          ? 'border-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.65)] bg-sky-900'
                          : 'border-amber-400/80 bg-sky-900'
                        : seat.isLocked
                        ? 'border-slate-400/50 bg-slate-900/65'
                        : 'border-amber-300/50 bg-sky-950/55 hover:border-amber-300'
                    }`}
                  >
                    {occupied && seat.isHost && (
                      <Crown className="w-3.5 h-3.5 text-amber-300 fill-amber-300 absolute -top-2.5 drop-shadow" />
                    )}
                    {occupied ? (
                      seat.avatar ? (
                        <img
                          src={seat.avatar}
                          alt={seat.name || `Seat ${seat.seatNumber}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        <span className="text-[11px] font-bold text-amber-100">
                          {(seat.name || displayId || `S${seat.seatNumber}`).slice(0, 2).toUpperCase()}
                        </span>
                      )
                    ) : seat.isLocked ? (
                      <Lock className="w-3.5 h-3.5 text-slate-300/80" />
                    ) : (
                      <Plus className="w-3.5 h-3.5 text-amber-200/80 group-hover:scale-110 transition-transform" />
                    )}

                    {occupied && (
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border border-slate-950 flex items-center justify-center ${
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
                    className={`mt-0.5 text-[8.5px] font-bold truncate max-w-[42px] leading-tight ${
                      isMe ? 'text-cyan-200' : occupied ? 'text-amber-100' : 'text-sky-200/75'
                    }`}
                  >
                    {occupied ? seat.name : seat.isLocked ? 'Locked' : `S${seat.seatNumber}`}
                  </span>

                  {occupied && displayId ? (
                    <span
                      className={`text-[7px] font-extrabold tabular-nums truncate max-w-[44px] leading-none ${
                        isMe ? 'text-emerald-300' : 'text-amber-300/90'
                      }`}
                    >
                      {displayId}
                    </span>
                  ) : (
                    <span className="text-[7px] leading-none text-transparent select-none">.</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Live Synced Current User Seat Status Strip */}
          <div className="mt-0.5 px-1.5 py-0.5 rounded-lg bg-sky-950/65 border border-amber-300/25 flex items-center justify-between gap-1.5 text-[9.5px]">
            {effectiveMySeatIndex !== null ? (
              <>
                <div className="flex items-center gap-1 min-w-0 text-cyan-100 font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                  <span className="truncate">
                    Seat #{effectiveMySeatIndex + 1} • {effectiveUserName}
                    {effectiveUserUniqueId ? ` (${effectiveUserUniqueId})` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleVoiceMicToggle}
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[8.5px] font-extrabold cursor-pointer active:scale-95 ${
                      effectiveMicOn
                        ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                        : 'bg-rose-500/25 border-rose-400/70 text-rose-200'
                    }`}
                  >
                    {effectiveMicOn ? <Mic className="w-2.5 h-2.5" /> : <MicOff className="w-2.5 h-2.5" />}
                    <span>{effectiveMicOn ? 'Live' : 'Muted'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleVoiceSeatLeave}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-slate-800/80 border border-amber-300/40 text-amber-100 text-[8.5px] font-extrabold cursor-pointer active:scale-95"
                    title="Leave Voice Seat"
                  >
                    <LogOut className="w-2.5 h-2.5" />
                    <span>Leave</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="w-full flex items-center justify-between text-amber-200/95 font-semibold">
                <span className="truncate">
                  🎙️ Live Seats ({occupiedSeatCount}/8) • Tap any open seat to join
                </span>
                {effectiveUserUniqueId && (
                  <span className="text-cyan-200 font-extrabold tabular-nums shrink-0">
                    ID {effectiveUserUniqueId}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 3. MODE & DIAMOND STAKE SELECTOR + LIVE SCOREBOARD */}
        <div className="shrink-0 px-2 pt-1.5 pb-1">
          <div className="flex items-center justify-between gap-1 w-full">
            <button
              type="button"
              disabled={!roleInfo.canControlMode || isSwitchingMode}
              onClick={() => handleModeOrStakeSelect('SINGLE_FREE', 0)}
              className={`flex items-center justify-center gap-0.5 px-1.5 py-1 rounded-full text-[9.5px] font-extrabold border transition whitespace-nowrap shrink-0 ${
                roleInfo.mode === 'SINGLE_FREE'
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 border-amber-200 shadow-md'
                  : 'bg-sky-950/60 text-sky-100 border-amber-300/40'
              } ${!roleInfo.canControlMode ? 'opacity-80 cursor-default' : 'cursor-pointer'}`}
            >
              <User className="w-2.5 h-2.5 shrink-0" />
              <span>Solo (Free)</span>
            </button>

            <button
              type="button"
              disabled={!roleInfo.canControlMode || isSwitchingMode}
              onClick={() => handleModeOrStakeSelect('1V1_FREE', 0)}
              className={`flex items-center justify-center gap-0.5 px-1.5 py-1 rounded-full text-[9.5px] font-extrabold border transition whitespace-nowrap shrink-0 ${
                roleInfo.mode === '1V1_FREE'
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 border-amber-200 shadow-md'
                  : 'bg-sky-950/60 text-sky-100 border-amber-300/40'
              } ${!roleInfo.canControlMode ? 'opacity-80 cursor-default' : 'cursor-pointer'}`}
            >
              <Users className="w-2.5 h-2.5 shrink-0" />
              <span>1v1 Free</span>
            </button>

            {STAKES.map((st) => {
              const active =
                roleInfo.mode === '1V1_STAKE' && roleInfo.selectedStake === st.value;
              return (
                <button
                  type="button"
                  key={st.value}
                  disabled={!roleInfo.canControlMode || isSwitchingMode}
                  onClick={() => handleModeOrStakeSelect('1V1_STAKE', st.value)}
                  className={`px-1.5 py-1 rounded-full text-[9.5px] font-extrabold border transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 text-slate-950 border-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.65)]'
                      : 'bg-sky-950/60 text-amber-100 border-amber-300/40'
                  } ${!roleInfo.canControlMode ? 'opacity-80 cursor-default' : 'cursor-pointer'}`}
                >
                  💎{st.label}
                </button>
              );
            })}
          </div>

          {/* GOLD RULE BANNER */}
          <div className="mt-1.5 py-1 px-2 rounded-lg bg-gradient-to-r from-amber-500/25 via-amber-400/35 to-amber-500/25 border border-amber-300/70 text-center text-[10.5px] font-extrabold text-amber-100 shadow-sm">
            ✦ First to {roleInfo.winTarget.toLocaleString()} pts Wins • Stake:{' '}
            {roleInfo.mode === '1V1_STAKE'
              ? `${roleInfo.selectedStake.toLocaleString()} 💎`
              : 'Free'}{' '}
            ✦
          </div>

          {/* LIVE SCOREBOARD: SOLO PROGRESS OR 1V1 VS RACE */}
          {roleInfo.mode === 'SINGLE_FREE' ? (
            <div className="mt-1.5 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-sky-950/75 via-sky-900/70 to-sky-950/75 border border-amber-300/60">
              <div className="flex items-center justify-between text-[11px] font-extrabold text-cyan-200">
                <span className="truncate">
                  🎯 {roleInfo.p1.name}
                  {roleInfo.isPlayer1 ? ' (You)' : ' • Playing Solo'}
                </span>
                <span className="tabular-nums shrink-0">
                  {roleInfo.p1.score.toLocaleString()} / {roleInfo.winTarget.toLocaleString()}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-slate-900/80 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-300 transition-all duration-300"
                  style={{ width: `${p1Pct}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="mt-1.5 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-sky-950/75 via-sky-900/70 to-sky-950/75 border border-amber-300/60 flex items-center justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-cyan-200 gap-1">
                  <span className="truncate">
                    {roleInfo.p1.name}
                    {roleInfo.isPlayer1 ? ' ★' : ''}
                  </span>
                  <span className="tabular-nums shrink-0">
                    {roleInfo.p1.score.toLocaleString()}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-slate-900/80 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-sky-300 transition-all duration-300"
                    style={{ width: `${p1Pct}%` }}
                  />
                </div>
              </div>

              <div className="px-2 py-0.5 rounded-md bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 font-black text-xs shadow shrink-0">
                VS
              </div>

              <div className="flex-1 min-w-0">
                {roleInfo.p2 ? (
                  <>
                    <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-200 gap-1">
                      <span className="tabular-nums shrink-0">
                        {roleInfo.p2.score.toLocaleString()}
                      </span>
                      <span className="truncate">
                        {roleInfo.p2.name}
                        {roleInfo.isPlayer2 ? ' ★' : ''}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full rounded-full bg-slate-900/80 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 to-orange-400 transition-all duration-300 ml-auto"
                        style={{ width: `${p2Pct}%` }}
                      />
                    </div>
                  </>
                ) : roleInfo.canJoin1v1 ? (
                  <button
                    type="button"
                    disabled={isJoining1v1}
                    onClick={handleJoin1v1Click}
                    className="w-full py-1 px-2 rounded-lg bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 text-slate-950 text-[10.5px] font-black flex items-center justify-center gap-1 shadow-[0_0_12px_rgba(251,191,36,0.55)] active:scale-95 transition cursor-pointer"
                  >
                    <Swords className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {isJoining1v1
                        ? 'Joining...'
                        : roleInfo.mode === '1V1_STAKE'
                        ? `Join 💎${roleInfo.selectedStake.toLocaleString()}`
                        : 'Join 1v1'}
                    </span>
                  </button>
                ) : (
                  <div className="text-right text-[10px] font-bold text-amber-200/85 animate-pulse">
                    Waiting for Player 2...
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 4. GOLD-FRAMED FACETED GEM GAMEPLAY ARENA */}
        <div className="relative flex-1 min-h-0 mx-2 my-1 rounded-2xl border-2 border-amber-300/80 shadow-[0_0_20px_rgba(251,191,36,0.28)] overflow-hidden">
          <canvas
            ref={canvasRef}
            width={360}
            height={440}
            onPointerMove={(e) => handleCanvasPointer(e, false)}
            onPointerUp={(e) => handleCanvasPointer(e, true)}
            className={`w-full h-full block touch-none ${
              roleInfo.isSpectator ? 'cursor-default' : 'cursor-crosshair'
            }`}
          />

          {/* Overlay Controls: Active Players get Cannon Controls; Spectators get Read-Only Live Pill */}
          {roleInfo.isSpectator ? (
            <div className="pointer-events-none absolute inset-x-2 bottom-2 flex items-center justify-center">
              <div className="px-3 py-1 rounded-full bg-slate-950/80 border border-sky-300/70 backdrop-blur-md text-[10.5px] font-extrabold text-sky-100 flex items-center gap-1.5 shadow-lg">
                <Eye className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  Spectator Mode • Watching {roleInfo.p1.name}
                  {roleInfo.p2 ? ` vs ${roleInfo.p2.name}` : ''}
                </span>
              </div>
            </div>
          ) : (
            <div className="pointer-events-none absolute inset-x-2 bottom-2 flex items-end justify-between">
              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={swapBubbles}
                  className="w-9 h-9 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 border border-amber-100 flex items-center justify-center shadow-md active:scale-95 cursor-pointer"
                  title="Swap Bubble"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <div className="px-2 py-1 rounded-xl bg-sky-950/80 border border-amber-300/70 flex flex-col items-center">
                  <span className="text-[9px] font-bold text-amber-200">Next</span>
                  <span
                    className="w-4 h-4 rounded-full border border-white/70 mt-0.5"
                    style={{ backgroundColor: GEM_PALETTE[localNextColor].core }}
                  />
                </div>
              </div>

              <div className="px-2.5 py-0.5 rounded-md bg-sky-950/90 border border-amber-300 text-xs font-black text-amber-200 shadow tabular-nums">
                {roleInfo.myShotsLeft}
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (boosters.bomb > 0) {
                      setBoosters((b) => ({ ...b, bomb: b.bomb - 1 }));
                      setActiveBooster('bomb');
                    }
                  }}
                  className={`relative w-9 h-9 rounded-full border flex flex-col items-center justify-center cursor-pointer ${
                    activeBooster === 'bomb'
                      ? 'border-amber-200 bg-amber-500/40 scale-105'
                      : 'border-amber-300/70 bg-sky-950/80'
                  }`}
                >
                  <Bomb className="w-4 h-4 text-amber-200" />
                  <span className="absolute -top-1 -right-1 px-1 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black">
                    {boosters.bomb}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (boosters.rainbow > 0) {
                      setBoosters((b) => ({ ...b, rainbow: b.rainbow - 1 }));
                      setActiveBooster('rainbow');
                    }
                  }}
                  className={`relative w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer ${
                    activeBooster === 'rainbow'
                      ? 'border-amber-200 bg-cyan-500/40 scale-105'
                      : 'border-amber-300/70 bg-sky-950/80'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-cyan-300" />
                  <span className="absolute -top-1 -right-1 px-1 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black">
                    {boosters.rainbow}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (boosters.fire > 0) {
                      setBoosters((b) => ({ ...b, fire: b.fire - 1 }));
                      setActiveBooster('fire');
                    }
                  }}
                  className={`relative w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer ${
                    activeBooster === 'fire'
                      ? 'border-amber-200 bg-orange-500/40 scale-105'
                      : 'border-amber-300/70 bg-sky-950/80'
                  }`}
                >
                  <Flame className="w-4 h-4 text-orange-400" />
                  <span className="absolute -top-1 -right-1 px-1 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black">
                    {boosters.fire}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Status Toast */}
          {statusBanner && (
            <div className="absolute top-3 inset-x-4 py-1.5 px-3 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold text-center shadow-lg">
              {statusBanner}
            </div>
          )}

          {/* Winner Overlay */}
          {roleInfo.isFinished && liveGame?.winnerUid && (
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center">
              <Trophy className="w-12 h-12 text-amber-300 mb-2 animate-bounce" />
              <div className="text-xl font-black text-amber-200">
                {didCurrentUserWin
                  ? `YOU REACHED ${roleInfo.winTarget.toLocaleString()} PTS!`
                  : `${(liveGame.winnerName || 'PLAYER').toUpperCase()} WINS!`}
              </div>
              <div className="text-xs text-sky-100 mt-1">
                {liveGame.rewardDiamonds > 0
                  ? `Winner Prize: +${liveGame.rewardDiamonds.toLocaleString()} Diamonds 💎`
                  : 'First to 25,000 pts!'}
              </div>
              {roleInfo.canControlMode && (
                <button
                  type="button"
                  onClick={() => handleModeOrStakeSelect(roleInfo.mode, roleInfo.selectedStake)}
                  className="mt-4 px-5 py-2 rounded-full bg-gradient-to-r from-amber-300 to-yellow-500 text-slate-950 font-extrabold text-xs shadow-lg cursor-pointer active:scale-95 transition"
                >
                  Play Again
                </button>
              )}
            </div>
          )}
        </div>

        {/* 5. BOTTOM REWARD & VOICE BAR */}
        <div className="shrink-0 px-2 pb-2 pt-1 space-y-1">
          <div className="py-1 px-3 rounded-xl bg-gradient-to-r from-amber-500/30 via-amber-400/40 to-amber-500/30 border border-amber-300/75 flex items-center justify-center gap-1.5 text-xs font-extrabold text-amber-100">
            <Trophy className="w-3.5 h-3.5 text-amber-300" />
            <span>
              Rewards: Win{' '}
              {roleInfo.mode === '1V1_STAKE'
                ? `💎 ${activeWinPrize.toLocaleString()}`
                : 'Free Match • Glory & Points'}
            </span>
          </div>

          <div className="py-1.5 px-3 rounded-xl bg-[#13315c]/90 border border-amber-300/40 flex items-center justify-between text-[11px] text-sky-100">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleVoiceMicToggle}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-bold cursor-pointer active:scale-95 transition ${
                  effectiveMicOn
                    ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                    : 'bg-slate-800/70 border-slate-500/60 text-slate-300'
                }`}
              >
                {effectiveMicOn ? <Mic className="w-3 h-3" /> : <MicOff className="w-3 h-3" />}
                <span>{effectiveMicOn ? 'Mic On' : 'Mic Off'}</span>
              </button>

              {onOpenGiftModal && (
                <button
                  type="button"
                  onClick={onOpenGiftModal}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[10.5px] font-bold cursor-pointer active:scale-95 transition"
                >
                  <Gift className="w-3 h-3 text-amber-300" />
                  <span>Send Gift</span>
                </button>
              )}
            </div>

            <span className="text-[10px] font-bold text-cyan-300">
              {roleInfo.isSpectator ? '👁️ Spectating' : '🎮 Playing Live'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const BubbleShooterGameModal = BubbleShooterGame;
export default BubbleShooterGame;