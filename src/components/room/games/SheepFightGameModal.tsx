import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Coins,
  Crown,
  Eye,
  Gift,
  HelpCircle,
  Lock,
  Mic,
  MicOff,
  Plus,
  Power,
  Send,
  Settings,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { User } from '../../../types';
import type { RoomSeat } from './BubbleShooterGameModal';
import {
  BoosterFlagRamSprite,
  GrassyHpBar,
  HayForkEnergyIcon,
  SHEEP_REACTION_EMOJIS,
  SHEEP_TIER_SPECS,
  SHEEP_TIERS_LIST,
  SheepFarmBackdrop,
  SheepMenuFullBackdrop,
  SheepReactionEmoji,
  SheepSide,
  SheepSprite,
  SheepTier,
  WeightKettlebellIcon,
  WhitePicketFenceIcon,
} from './SheepFightSprites';
import {
  closeRoomSheepFightMatch,
  createRoomSheepFightLobby,
  fetchOnlineSheepFightPlayerCount,
  fetchSheepFightLeaderboard,
  getSheepFightBotCalibration,
  joinRoomSheepFightLobbyAtomic,
  publishSheepEmojiReaction,
  publishSheepSpawnEvent,
  rollWeightedSheepTier,
  settleSheepFightMatchTx,
  SHEEP_FIGHT_STAKES,
  SheepFightLeaderboardEntry,
  SheepFightLiveMatch,
  startWaitingLobbyVsBotAtomic,
  syncAuthoritativeArenaSnapshot,
} from '../../../services/sheepFightService';

export interface SheepFightRoomMessage {
  id: string;
  senderName: string;
  text: string;
  type?: string;
}

interface SheepFightGameModalProps {
  isOpen: boolean;
  roomId?: string;
  roomTitle?: string;
  liveRoomMatch?: SheepFightLiveMatch | null;
  currentUser: User;
  seats?: RoomSeat[];
  mySeatIndex?: number | null;
  isMicOn?: boolean;
  spectatorCount?: number;
  roomMessages?: SheepFightRoomMessage[];
  canEndForAll?: boolean;
  onJoinSeat?: (seatNumber: number) => void;
  onLeaveSeat?: () => void;
  onToggleMic?: () => void;
  onOpenGiftModal?: () => void;
  onSendRoomMessage?: (text: string) => void;
  onSpendDiamondsFallback?: (amount: number, reason: string) => boolean;
  onRewardDiamondsFallback?: (amount: number, sourceTitle: string) => void;
  onNotifyRoom?: (text: string) => void;
  onEndForAll?: () => Promise<void> | void;
  onClose: () => void;
}

interface ActiveLaneSheep {
  id: string;
  side: SheepSide;
  lane: number; // 0..4
  tier: SheepTier;
  y: number; // 0 (top opponent edge) -> 100 (bottom player edge)
  isClashing?: boolean;
}

interface ActiveBoosterRam {
  id: string;
  lane: number;
  y: number;
  pushedBy: SheepSide | null;
}

interface FloatingImpact {
  id: string;
  lane: number;
  y: number;
  text: string;
  colorClass: string;
}

interface FloatingEmojiBubble {
  id: string;
  side: SheepSide | 'spectator';
  emoji: SheepReactionEmoji;
  senderName?: string;
}

const LANE_COUNT = 5;
const DEPLOY_COOLDOWN_MS = 1350;
const BOOSTER_BONUS_KG = 35;
const BOOSTER_BONUS_HP = 10;

const CARTOON_AVATARS = [
  { id: 'user', label: 'My DP' },
  { id: 'farmer', label: 'Farmer' },
  { id: 'girl', label: 'Shepherd' },
  { id: 'knight', label: 'Champ' },
] as const;

type CartoonAvatarId = (typeof CARTOON_AVATARS)[number]['id'];

function playSheepSfx(
  kind: 'tap' | 'deploy' | 'clash' | 'hit' | 'booster' | 'win' | 'lose' | 'emoji',
  enabled: boolean
): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (kind === 'tap' || kind === 'emoji') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(kind === 'emoji' ? 660 : 520, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'emoji' ? 920 : 720, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (kind === 'deploy') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.11);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (kind === 'clash') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(170, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.07);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (kind === 'hit' || kind === 'booster') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(kind === 'booster' ? 580 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'booster' ? 880 : 120, now + 0.16);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (kind === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.1);
      osc.frequency.setValueAtTime(784, now + 0.2);
      osc.frequency.setValueAtTime(1046, now + 0.32);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      osc.start(now);
      osc.stop(now + 0.54);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.35);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.start(now);
      osc.stop(now + 0.4);
    }
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 650);
  } catch {
    // Ignore audio context restrictions
  }
}

const AvatarPortrait: React.FC<{
  avatar?: string;
  presetId?: CartoonAvatarId | 'bot_girl';
  name: string;
  className?: string;
}> = ({ avatar, presetId, name, className = 'w-11 h-11' }) => {
  const [imgErr, setImgErr] = useState(false);

  if (presetId === 'bot_girl' || presetId === 'girl') {
    return (
      <div className={`${className} rounded-lg overflow-hidden bg-[#FCE7B2] flex items-center justify-center`}>
        <svg viewBox="0 0 60 60" className="w-full h-full">
          <rect width="60" height="60" fill="#FDE68A" />
          <rect x="10" y="24" width="8" height="22" rx="4" fill="#DC2626" />
          <rect x="42" y="24" width="8" height="22" rx="4" fill="#DC2626" />
          <circle cx="14" cy="44" r="3" fill="#FACC15" />
          <circle cx="46" cy="44" r="3" fill="#FACC15" />
          <path d="M14 60 C14 44, 46 44, 46 60 Z" fill="#F59E0B" />
          <path d="M22 46 L30 56 L38 46 Z" fill="#EF4444" />
          <circle cx="30" cy="27" r="14" fill="#FDBA74" />
          <path d="M15 26 C15 10, 45 10, 45 26 C40 18, 20 18, 15 26 Z" fill="#EA580C" />
          <circle cx="24" cy="28" r="2.2" fill="#1F2937" />
          <circle cx="36" cy="28" r="2.2" fill="#1F2937" />
          <path d="M26 34 Q30 37.5 34 34" fill="none" stroke="#9A3412" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (presetId === 'farmer' || (!avatar && presetId !== 'knight') || imgErr) {
    return (
      <div className={`${className} rounded-lg overflow-hidden bg-[#BAE6FD] flex items-center justify-center`}>
        <svg viewBox="0 0 60 60" className="w-full h-full">
          <rect width="60" height="60" fill="#7DD3FC" />
          <path d="M12 60 C12 43, 48 43, 48 60 Z" fill="#2563EB" />
          <rect x="20" y="45" width="20" height="15" fill="#1D4ED8" />
          <circle cx="30" cy="29" r="13.5" fill="#FDBA74" />
          <path d="M17 31 C17 44, 43 44, 43 31 C39 36, 21 36, 17 31 Z" fill="#EA580C" />
          <ellipse cx="30" cy="18" rx="20" ry="5" fill="#F59E0B" stroke="#B45309" strokeWidth="1.2" />
          <path d="M19 18 C19 8, 41 8, 41 18 Z" fill="#FBBF24" stroke="#B45309" strokeWidth="1.2" />
          <circle cx="25" cy="27" r="2.1" fill="#1F2937" />
          <circle cx="35" cy="27" r="2.1" fill="#1F2937" />
          <path d="M26 33 Q30 36 34 33" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (presetId === 'knight') {
    return (
      <div className={`${className} rounded-lg overflow-hidden bg-[#DDD6FE] flex items-center justify-center`}>
        <svg viewBox="0 0 60 60" className="w-full h-full">
          <rect width="60" height="60" fill="#C4B5FD" />
          <path d="M13 60 C13 44, 47 44, 47 60 Z" fill="#4F46E5" />
          <circle cx="30" cy="29" r="13" fill="#FDBA74" />
          <path d="M18 16 L24 8 L30 14 L36 8 L42 16 Z" fill="#FACC15" stroke="#B45309" strokeWidth="1.2" />
          <circle cx="25" cy="28" r="2.2" fill="#1E1B4B" />
          <circle cx="35" cy="28" r="2.2" fill="#1E1B4B" />
          <path d="M26 35 Q30 38 34 35" fill="none" stroke="#9A3412" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={avatar}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setImgErr(true)}
      className={`${className} rounded-lg object-cover bg-[#F8FAFC]`}
    />
  );
};

export const SheepFightGameModal: React.FC<SheepFightGameModalProps> = ({
  isOpen,
  roomId = '',
  roomTitle = 'Chatzo Live',
  liveRoomMatch = null,
  currentUser,
  seats = [],
  mySeatIndex = null,
  isMicOn = false,
  spectatorCount = 0,
  roomMessages = [],
  canEndForAll = false,
  onJoinSeat,
  onLeaveSeat,
  onToggleMic,
  onOpenGiftModal,
  onSendRoomMessage,
  onSpendDiamondsFallback,
  onRewardDiamondsFallback,
  onNotifyRoom,
  onEndForAll,
  onClose,
}) => {
  const [selectedAvatarIdx, setSelectedAvatarIdx] = useState<number>(0);
  const [selectedStake, setSelectedStake] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [onlinePlayersCount, setOnlinePlayersCount] = useState<number>(4);
  const [actionBusy, setActionBusy] = useState<boolean>(false);

  // Sub-modals & Bottom Chat Input
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(false);
  const [leaderboard, setLeaderboard] = useState<SheepFightLeaderboardEntry[]>([]);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState<string>('');

  // Local fallback match state when opened outside an active Firestore room doc
  const [localFallbackMatch, setLocalFallbackMatch] = useState<SheepFightLiveMatch | null>(null);
  const activeMatch = useMemo(() => {
    if (liveRoomMatch?.isActive) return liveRoomMatch;
    return localFallbackMatch;
  }, [liveRoomMatch, localFallbackMatch]);

  // Role derivation inside the live room
  const isPlayer1 = Boolean(
    activeMatch &&
      (activeMatch.player1Id === currentUser.id || activeMatch.player1?.uid === currentUser.id)
  );
  const isPlayer2 = Boolean(
    activeMatch &&
      !activeMatch.player2?.isBot &&
      (activeMatch.player2Id === currentUser.id || activeMatch.player2?.uid === currentUser.id)
  );
  const isActiveParticipant = isPlayer1 || isPlayer2;
  const isSpectator = Boolean(
    activeMatch &&
      (activeMatch.status === 'playing' || activeMatch.status === 'finished') &&
      !isActiveParticipant
  );

  const viewPhase: 'MENU' | 'LOBBY' | 'PLAYING' = useMemo(() => {
    if (!activeMatch || !activeMatch.isActive) return 'MENU';
    if (activeMatch.status === 'waiting') return 'LOBBY';
    return 'PLAYING';
  }, [activeMatch]);

  // Arena Physics State (mirrored cleanly in refs for 60fps rAF loop)
  const [lanesSheep, setLanesSheep] = useState<ActiveLaneSheep[]>([]);
  const [boosters, setBoosters] = useState<ActiveBoosterRam[]>([]);
  const [impacts, setImpacts] = useState<FloatingImpact[]>([]);
  const [emojiBubbles, setEmojiBubbles] = useState<FloatingEmojiBubble[]>([]);
  const [bottomHp, setBottomHp] = useState<number>(100);
  const [topHp, setTopHp] = useState<number>(100);
  const [showTapHint, setShowTapHint] = useState<boolean>(true);
  const [resultModal, setResultModal] = useState<{
    won: boolean;
    isSpectatorView: boolean;
    reward: number;
    houseMargin: number;
    winnerName: string;
  } | null>(null);

  // Queues: Player bottom queue [0]=Ready, [1]=Next, [2]=Upcoming | Opponent top slot
  const [playerQueue, setPlayerQueue] = useState<[SheepTier, SheepTier, SheepTier]>(() => [
    rollWeightedSheepTier(),
    rollWeightedSheepTier(),
    rollWeightedSheepTier(),
  ]);
  const [opponentReadyTier, setOpponentReadyTier] = useState<SheepTier>(() =>
    rollWeightedSheepTier()
  );
  const [playerCooldownProgress, setPlayerCooldownProgress] = useState<number>(1);
  const [opponentCooldownProgress, setOpponentCooldownProgress] = useState<number>(0.45);
  const [lastDeployedLane, setLastDeployedLane] = useState<number | null>(null);

  // Refs for smooth animation loop & idempotency
  const sheepRef = useRef<ActiveLaneSheep[]>([]);
  const boostersRef = useRef<ActiveBoosterRam[]>([]);
  const p1HpRef = useRef<number>(100);
  const p2HpRef = useRef<number>(100);
  const lastDeployAtRef = useRef<number>(0);
  const lastOppCooldownStartRef = useRef<number>(Date.now());
  const lastBotSpawnAtRef = useRef<number>(Date.now());
  const lastBoosterSpawnAtRef = useRef<number>(Date.now());
  const lastSnapshotSyncAtRef = useRef<number>(0);
  const settledMatchIdRef = useRef<string | null>(null);
  const handledSpawnIdsRef = useRef<Set<string>>(new Set());
  const handledEmojiIdRef = useRef<string | null>(null);
  const activeMatchRef = useRef<SheepFightLiveMatch | null>(null);
  const activeMatchIdRef = useRef<string | null>(null);

  useEffect(() => {
    activeMatchRef.current = activeMatch;
  }, [activeMatch]);

  const myPresetAvatarId = CARTOON_AVATARS[selectedAvatarIdx]?.id || 'user';
  const myDiamonds = Math.max(0, Math.floor(Number(currentUser?.diamonds) || 0));

  // Always pad 8 voice seats for the pinned Top 8-Seat Voice Row
  const liveVoiceSeats: RoomSeat[] = useMemo(() => {
    return Array.from({ length: 8 }).map((_, idx) => {
      const found = seats.find((s) => s.seatNumber === idx + 1) || seats[idx];
      if (found) return found;
      return {
        seatNumber: idx + 1,
        isHost: false,
        isLocked: false,
        isCurrentUser: false,
      };
    });
  }, [seats]);

  const occupiedSeatCount = useMemo(
    () => liveVoiceSeats.filter((s) => Boolean(s.uid || s.uniqueId || s.name)).length,
    [liveVoiceSeats]
  );

  const effectiveMySeat = useMemo(() => {
    if (mySeatIndex !== null && mySeatIndex !== undefined) return mySeatIndex;
    const idx = liveVoiceSeats.findIndex((s) => s.isCurrentUser || s.uid === currentUser.id);
    return idx >= 0 ? idx : null;
  }, [mySeatIndex, liveVoiceSeats, currentUser.id]);

  // Fetch live online count on open
  useEffect(() => {
    if (!isOpen) return;
    let alive = true;
    fetchOnlineSheepFightPlayerCount().then((cnt) => {
      if (alive) setOnlinePlayersCount(cnt);
    });
    return () => {
      alive = false;
    };
  }, [isOpen]);

  const resetArenaState = useCallback(() => {
    sheepRef.current = [];
    boostersRef.current = [];
    p1HpRef.current = 100;
    p2HpRef.current = 100;
    lastDeployAtRef.current = 0;
    lastOppCooldownStartRef.current = Date.now();
    lastBotSpawnAtRef.current = Date.now();
    lastBoosterSpawnAtRef.current = Date.now();
    settledMatchIdRef.current = null;
    handledSpawnIdsRef.current = new Set();
    handledEmojiIdRef.current = null;
    setLanesSheep([]);
    setBoosters([]);
    setImpacts([]);
    setEmojiBubbles([]);
    setBottomHp(100);
    setTopHp(100);
    setShowTapHint(true);
    setResultModal(null);
    setPlayerQueue([
      rollWeightedSheepTier(),
      rollWeightedSheepTier(),
      rollWeightedSheepTier(),
    ]);
    setOpponentReadyTier(rollWeightedSheepTier());
    setPlayerCooldownProgress(1);
    setOpponentCooldownProgress(0.35);
  }, []);

  // Reset local physics state whenever a brand-new matchId starts in the room
  useEffect(() => {
    if (!activeMatch?.matchId) {
      activeMatchIdRef.current = null;
      return;
    }
    if (activeMatch.matchId !== activeMatchIdRef.current) {
      activeMatchIdRef.current = activeMatch.matchId;
      resetArenaState();
    }
  }, [activeMatch?.matchId, resetArenaState]);

  const showTempNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // Helper to spawn floating emoji bubble
  const triggerEmojiBubble = useCallback(
    (side: SheepSide | 'spectator', emoji: SheepReactionEmoji, senderName?: string) => {
      const id = `eb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setEmojiBubbles((prev) => [...prev.slice(-4), { id, side, emoji, senderName }]);
      window.setTimeout(() => {
        setEmojiBubbles((prev) => prev.filter((item) => item.id !== id));
      }, 1750);
    },
    []
  );

  // Helper to spawn impact popup
  const pushImpactEffect = useCallback(
    (lane: number, y: number, text: string, colorClass: string) => {
      const id = `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setImpacts((prev) => [...prev.slice(-6), { id, lane, y, text, colorClass }]);
      window.setTimeout(() => {
        setImpacts((prev) => prev.filter((item) => item.id !== id));
      }, 900);
    },
    []
  );

  // Sync incoming deployments, snapshots, emoji reactions, and results for Players AND Spectators
  useEffect(() => {
    if (!activeMatch || viewPhase !== 'PLAYING') return;

    // 1. Reaction Emoji from anyone (Player 1, Player 2, or Spectator)
    if (activeMatch.lastEmoji && activeMatch.lastEmoji.eventId !== handledEmojiIdRef.current) {
      handledEmojiIdRef.current = activeMatch.lastEmoji.eventId;
      const isMyOwn = activeMatch.lastEmoji.actorUid === currentUser.id;
      if (!isMyOwn) {
        const displaySide: SheepSide | 'spectator' =
          activeMatch.lastEmoji.side === 'spectator'
            ? 'spectator'
            : isPlayer2
            ? activeMatch.lastEmoji.side === 'black'
              ? 'white'
              : 'black'
            : activeMatch.lastEmoji.side;
        triggerEmojiBubble(
          displaySide,
          activeMatch.lastEmoji.emoji,
          activeMatch.lastEmoji.actorName
        );
        playSheepSfx('emoji', soundEnabled);
      }
    }

    // 2. Host (`player1`) ingests Player 2's remote deployments idempotently
    if (isPlayer1 && activeMatch.mode !== 'bot' && activeMatch.player2 && !activeMatch.player2.isBot) {
      const incomingEvents = [
        ...(Array.isArray(activeMatch.recentDeployments) ? activeMatch.recentDeployments : []),
        ...(activeMatch.lastSpawnP2 ? [activeMatch.lastSpawnP2] : []),
      ].filter((ev) => ev && ev.side === 'black');

      for (const sp of incomingEvents) {
        if (!handledSpawnIdsRef.current.has(sp.eventId)) {
          handledSpawnIdsRef.current.add(sp.eventId);
          const oppSheep: ActiveLaneSheep = {
            id: sp.eventId,
            side: 'black',
            lane: Math.max(0, Math.min(LANE_COUNT - 1, sp.lane)),
            tier: sp.tier,
            y: 7,
          };
          sheepRef.current = [...sheepRef.current, oppSheep];
          setOpponentReadyTier(rollWeightedSheepTier());
          lastOppCooldownStartRef.current = Date.now();
          playSheepSfx('deploy', soundEnabled);
        }
      }
    }

    // 3. Player 2 AND Spectators mirror host's authoritative lane positions + live HP
    if (!isPlayer1) {
      const flipForP2 = isPlayer2;
      if (Array.isArray(activeMatch.syncedSheep)) {
        const mirrored: ActiveLaneSheep[] = activeMatch.syncedSheep.map((s) => ({
          id: s.id,
          side: flipForP2 ? (s.side === 'black' ? 'white' : 'black') : s.side,
          lane: s.lane,
          tier: s.tier,
          y: flipForP2 ? 100 - s.y : s.y,
        }));
        sheepRef.current = mirrored;
        setLanesSheep(mirrored);
      }
      if (Array.isArray(activeMatch.syncedBoosters)) {
        const mirroredBoosters: ActiveBoosterRam[] = activeMatch.syncedBoosters.map((b) => ({
          id: b.id,
          lane: b.lane,
          y: flipForP2 ? 100 - b.y : b.y,
          pushedBy: flipForP2
            ? b.pushedBy === 'black'
              ? 'white'
              : b.pushedBy === 'white'
              ? 'black'
              : null
            : b.pushedBy ?? null,
        }));
        boostersRef.current = mirroredBoosters;
        setBoosters(mirroredBoosters);
      }

      const hpBottom = flipForP2
        ? Number(activeMatch.hp2 ?? 100)
        : Number(activeMatch.hp1 ?? 100);
      const hpTop = flipForP2
        ? Number(activeMatch.hp1 ?? 100)
        : Number(activeMatch.hp2 ?? 100);
      setBottomHp(hpBottom);
      setTopHp(hpTop);
      setShowTapHint(false);

      if (activeMatch.status === 'finished' && activeMatch.settled && !resultModal) {
        const didWin = isPlayer2 && activeMatch.winnerSide === 'black';
        playSheepSfx(didWin || isSpectator ? 'win' : 'lose', soundEnabled);
        setResultModal({
          won: didWin,
          isSpectatorView: isSpectator,
          reward: Number(activeMatch.winnerReward || 0),
          houseMargin: Number(activeMatch.houseMargin || 0),
          winnerName: activeMatch.winnerName || 'Champion',
        });
      }
    }
  }, [
    activeMatch,
    viewPhase,
    currentUser.id,
    isPlayer1,
    isPlayer2,
    isSpectator,
    triggerEmojiBubble,
    soundEnabled,
    resultModal,
  ]);

  // 1. User taps PLAY -> Create Live 'waiting' Room Lobby visible to everyone in room
  const handleCreateWaitingLobby = async () => {
    if (actionBusy) return;
    setStatusNotice(null);
    playSheepSfx('tap', soundEnabled);

    if (selectedStake > 0 && myDiamonds < selectedStake) {
      showTempNotice(`Insufficient Diamonds! Need ${selectedStake.toLocaleString()} 💎.`);
      return;
    }

    setActionBusy(true);
    try {
      const lobby = await createRoomSheepFightLobby(roomId, currentUser, selectedStake);
      setLocalFallbackMatch(lobby);
      onNotifyRoom?.(
        `🐑 ${currentUser.name} opened a live Sheep Fight lobby (${
          selectedStake > 0 ? `${selectedStake.toLocaleString()} 💎 Stake` : 'Free Mode'
        })! Tap Join Match to battle!`
      );
    } finally {
      setActionBusy(false);
    }
  };

  // 2. Second room member taps Join Match -> Atomic dual-player stake deduction + simultaneous start
  const handleJoinRoomMatch = async () => {
    if (actionBusy || !roomId || !activeMatch) return;
    setStatusNotice(null);
    playSheepSfx('tap', soundEnabled);

    const neededStake = Math.max(0, Math.floor(Number(activeMatch.stake) || 0));
    if (neededStake > 0 && myDiamonds < neededStake) {
      showTempNotice(`Insufficient Diamonds! Need ${neededStake.toLocaleString()} 💎 to join.`);
      return;
    }

    setActionBusy(true);
    try {
      const joinRes = await joinRoomSheepFightLobbyAtomic({
        roomId,
        challenger: currentUser,
        onFallbackSpendChallenger: onSpendDiamondsFallback,
      });
      if (!joinRes.joined || !joinRes.match) {
        showTempNotice(joinRes.reason || 'Could not join match.');
        return;
      }
      setLocalFallbackMatch(joinRes.match);
      playSheepSfx('deploy', soundEnabled);
      onNotifyRoom?.(
        `⚔️ ${currentUser.name} joined Sheep Fight vs ${activeMatch.player1.name}! Match LIVE now!`
      );
    } finally {
      setActionBusy(false);
    }
  };

  // 3. Host taps Start vs Bot inside waiting lobby (or direct Play vs Bot)
  const handleStartLobbyVsBot = async () => {
    if (actionBusy) return;
    setStatusNotice(null);
    playSheepSfx('tap', soundEnabled);

    const stakeToCheck = activeMatch?.status === 'waiting' ? activeMatch.stake : selectedStake;
    if (stakeToCheck > 0 && myDiamonds < stakeToCheck) {
      showTempNotice(`Insufficient Diamonds! Need ${stakeToCheck.toLocaleString()} 💎.`);
      return;
    }

    setActionBusy(true);
    try {
      let targetMatch = activeMatch;
      if (!targetMatch || targetMatch.status !== 'waiting') {
        targetMatch = await createRoomSheepFightLobby(roomId, currentUser, selectedStake);
      }
      const res = await startWaitingLobbyVsBotAtomic({
        roomId,
        hostUser: currentUser,
        onFallbackSpend: onSpendDiamondsFallback,
      });
      if (!res.ok || !res.match) {
        showTempNotice(res.reason || 'Unable to start vs Bot.');
        return;
      }
      setLocalFallbackMatch(res.match);
      playSheepSfx('deploy', soundEnabled);
      onNotifyRoom?.(
        `🤖 ${currentUser.name} started Sheep Fight vs Smart Bot (${
          stakeToCheck > 0 ? `${stakeToCheck.toLocaleString()} 💎` : 'Free'
        }) — Spectators watching live!`
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelWaitingLobby = async () => {
    if (actionBusy) return;
    playSheepSfx('tap', soundEnabled);
    setActionBusy(true);
    try {
      if (roomId) {
        await closeRoomSheepFightMatch(roomId, currentUser.id);
      }
      setLocalFallbackMatch(null);
    } finally {
      setActionBusy(false);
    }
  };

  // Player taps one of the 5 grass lanes (STRICTLY restricted to active P1 & P2; Spectators read-only)
  const handleDeployToLane = useCallback(
    (laneIndex: number) => {
      if (viewPhase !== 'PLAYING' || resultModal || !activeMatch) return;
      if (!isActiveParticipant || isSpectator) {
        showTempNotice('👁️ Spectator Mode — Watch live or send reactions below!');
        return;
      }

      const now = Date.now();
      if (now - lastDeployAtRef.current < DEPLOY_COOLDOWN_MS) return;

      const deployTier = playerQueue[0];
      lastDeployAtRef.current = now;
      setPlayerCooldownProgress(0);
      setShowTapHint(false);
      setLastDeployedLane(laneIndex);
      window.setTimeout(() => setLastDeployedLane(null), 260);

      // Cycle 3-slot queue smoothly
      setPlayerQueue((prev) => [prev[1], prev[2], rollWeightedSheepTier()]);
      playSheepSfx('deploy', soundEnabled);

      if (isPlayer2 && activeMatch.mode !== 'bot') {
        void publishSheepSpawnEvent(activeMatch, 'black', laneIndex, deployTier, currentUser.id);
        return;
      }

      const spawned: ActiveLaneSheep = {
        id: `sh_w_${now}_${Math.random().toString(36).slice(2, 6)}`,
        side: 'white',
        lane: laneIndex,
        tier: deployTier,
        y: 93,
      };
      sheepRef.current = [...sheepRef.current, spawned];
      setLanesSheep(sheepRef.current);

      void publishSheepSpawnEvent(activeMatch, 'white', laneIndex, deployTier, currentUser.id);
    },
    [
      viewPhase,
      resultModal,
      activeMatch,
      isActiveParticipant,
      isSpectator,
      playerQueue,
      soundEnabled,
      isPlayer2,
      currentUser.id,
      showTempNotice,
    ]
  );

  // Emoji Reaction Bar (Players AND Spectators can send live emoji reactions)
  const handleSendReactionEmoji = (emoji: SheepReactionEmoji) => {
    playSheepSfx('emoji', soundEnabled);
    const localSide: SheepSide | 'spectator' = isPlayer1
      ? 'white'
      : isPlayer2
      ? 'black'
      : 'spectator';
    triggerEmojiBubble(isPlayer2 ? 'white' : localSide, emoji, currentUser.name);
    if (activeMatch) {
      void publishSheepEmojiReaction(
        activeMatch,
        localSide,
        emoji,
        currentUser.name,
        currentUser.id
      );
    }
  };

  // Authoritative 60fps Lane Push Physics (runs on Player 1 / Host and broadcasts to P2 + all Spectators)
  useEffect(() => {
    if (!isOpen || viewPhase !== 'PLAYING' || !activeMatch || activeMatch.status === 'finished') {
      return;
    }

    if (!isPlayer1) {
      // Player 2 / Spectators only tick cooldown ring visuals cleanly
      const viewerCooldownTimer = window.setInterval(() => {
        const elapsed = Date.now() - lastDeployAtRef.current;
        setPlayerCooldownProgress(Math.min(1, elapsed / DEPLOY_COOLDOWN_MS));
        const oppElapsed = Date.now() - lastOppCooldownStartRef.current;
        setOpponentCooldownProgress(Math.min(1, oppElapsed / DEPLOY_COOLDOWN_MS));
      }, 70);
      return () => window.clearInterval(viewerCooldownTimer);
    }

    let rafId = 0;
    let lastTime = performance.now();
    let clashSoundCooldown = 0;

    const finishMatch = async (winnerSide: SheepSide) => {
      const match = activeMatchRef.current;
      if (!match || settledMatchIdRef.current === match.matchId) return;
      settledMatchIdRef.current = match.matchId;

      const settledRes = await settleSheepFightMatchTx({
        match,
        winnerSide,
        currentUserId: currentUser.id,
      });

      const localWon = winnerSide === 'white';
      if (
        currentUser.id.startsWith('u-') &&
        localWon &&
        settledRes.winnerReward > 0 &&
        onRewardDiamondsFallback
      ) {
        onRewardDiamondsFallback(settledRes.winnerReward, 'Sheep Fight Victory');
      }

      playSheepSfx(localWon ? 'win' : 'lose', soundEnabled);
      setResultModal({
        won: localWon,
        isSpectatorView: false,
        reward: settledRes.winnerReward,
        houseMargin: settledRes.houseMargin,
        winnerName: settledRes.winnerName,
      });
      onNotifyRoom?.(
        `🏆 ${settledRes.winnerName} won Sheep Fight${
          settledRes.winnerReward > 0 ? ` (+${settledRes.winnerReward.toLocaleString()} 💎)` : ''
        }!`
      );
    };

    const tick = (nowPerf: number) => {
      const dt = Math.min(0.05, Math.max(0.008, (nowPerf - lastTime) / 1000));
      lastTime = nowPerf;
      const nowMs = Date.now();

      setPlayerCooldownProgress(
        Math.min(1, (nowMs - lastDeployAtRef.current) / DEPLOY_COOLDOWN_MS)
      );

      const match = activeMatchRef.current;
      const isBotMatch = !match || match.mode === 'bot' || Boolean(match.player2?.isBot);
      const calibration = getSheepFightBotCalibration();

      if (isBotMatch) {
        setOpponentCooldownProgress(
          Math.min(1, (nowMs - lastBotSpawnAtRef.current) / calibration.botCooldownMs)
        );
      } else {
        setOpponentCooldownProgress(
          Math.min(1, (nowMs - lastOppCooldownStartRef.current) / DEPLOY_COOLDOWN_MS)
        );
      }

      if (settledMatchIdRef.current) return;

      // 1. Smart AI Bot Deployment
      if (isBotMatch && nowMs - lastBotSpawnAtRef.current >= calibration.botCooldownMs) {
        lastBotSpawnAtRef.current = nowMs;

        let chosenLane = Math.floor(Math.random() * LANE_COUNT);
        if (Math.random() < calibration.smartCounterChance) {
          let highestDangerScore = -999;
          for (let l = 0; l < LANE_COUNT; l++) {
            const laneList = sheepRef.current.filter((s) => s.lane === l);
            const whiteSum = laneList
              .filter((s) => s.side === 'white')
              .reduce((acc, s) => acc + SHEEP_TIER_SPECS[s.tier].weightKg, 0);
            const blackSum = laneList
              .filter((s) => s.side === 'black')
              .reduce((acc, s) => acc + SHEEP_TIER_SPECS[s.tier].weightKg, 0);
            const hasBooster = boostersRef.current.some((b) => b.lane === l);
            const threat = whiteSum - blackSum + (hasBooster ? 25 : 0);
            if (threat > highestDangerScore) {
              highestDangerScore = threat;
              chosenLane = l;
            }
          }
        }

        const botTier = opponentReadyTier;
        setOpponentReadyTier(rollWeightedSheepTier(calibration.heavyTierBoost));
        sheepRef.current.push({
          id: `sh_b_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
          side: 'black',
          lane: chosenLane,
          tier: botTier,
          y: 7,
        });
      }

      // 2. Occasional Brown-Horned Booster Flag Ram mid-lane spawn
      if (boostersRef.current.length < 1 && nowMs - lastBoosterSpawnAtRef.current >= 13500) {
        lastBoosterSpawnAtRef.current = nowMs;
        const openLane = Math.floor(Math.random() * LANE_COUNT);
        boostersRef.current.push({
          id: `boost_${nowMs}`,
          lane: openLane,
          y: 49,
          pushedBy: null,
        });
      }

      // 3. Lane-by-lane kg Weight Push Physics
      const nextSheep: ActiveLaneSheep[] = [];
      const nextBoosters: ActiveBoosterRam[] = [...boostersRef.current];
      let hp1Delta = 0;
      let hp2Delta = 0;
      let anyNewClash = false;

      for (let lane = 0; lane < LANE_COUNT; lane++) {
        const laneUnits = sheepRef.current
          .filter((s) => s.lane === lane)
          .map((s) => ({ ...s, isClashing: false }));

        const laneBooster = nextBoosters.find((b) => b.lane === lane) || null;
        const whites = laneUnits.filter((s) => s.side === 'white');
        const blacks = laneUnits.filter((s) => s.side === 'black');

        if (whites.length > 0 && blacks.length > 0) {
          const frontWhiteY = Math.min(...whites.map((w) => w.y));
          const frontBlackY = Math.max(...blacks.map((b) => b.y));

          if (frontWhiteY <= frontBlackY + 10.5) {
            const totalWhiteKg = whites.reduce(
              (sum, s) => sum + SHEEP_TIER_SPECS[s.tier].weightKg,
              0
            );
            const totalBlackKg = blacks.reduce(
              (sum, s) => sum + SHEEP_TIER_SPECS[s.tier].weightKg,
              0
            );

            let boosterWhite = 0;
            let boosterBlack = 0;
            if (laneBooster && Math.abs(laneBooster.y - (frontWhiteY + frontBlackY) / 2) < 16) {
              if (totalWhiteKg >= totalBlackKg) {
                boosterWhite = BOOSTER_BONUS_KG;
                laneBooster.pushedBy = 'white';
              } else {
                boosterBlack = BOOSTER_BONUS_KG;
                laneBooster.pushedBy = 'black';
              }
            }

            const netKg = totalWhiteKg + boosterWhite - (totalBlackKg + boosterBlack);
            const pushVelocity = Math.max(-22, Math.min(22, (netKg / 10) * 3.1));

            anyNewClash = true;

            for (const unit of laneUnits) {
              const nearFront =
                unit.side === 'white'
                  ? unit.y <= frontBlackY + 24
                  : unit.y >= frontWhiteY - 24;
              if (nearFront) {
                unit.isClashing = true;
                unit.y -= pushVelocity * dt;
              } else {
                const spec = SHEEP_TIER_SPECS[unit.tier];
                unit.y += (unit.side === 'white' ? -spec.speed : spec.speed) * dt;
              }
            }

            if (laneBooster && Math.abs(laneBooster.y - (frontWhiteY + frontBlackY) / 2) < 18) {
              laneBooster.y -= pushVelocity * dt;
            }
          } else {
            for (const unit of laneUnits) {
              const spec = SHEEP_TIER_SPECS[unit.tier];
              unit.y += (unit.side === 'white' ? -spec.speed : spec.speed) * dt;
            }
          }
        } else {
          for (const unit of laneUnits) {
            const spec = SHEEP_TIER_SPECS[unit.tier];
            unit.y += (unit.side === 'white' ? -spec.speed : spec.speed) * dt;
            if (laneBooster && Math.abs(unit.y - laneBooster.y) < 10) {
              laneBooster.pushedBy = unit.side;
              laneBooster.y = unit.side === 'white' ? unit.y - 6 : unit.y + 6;
            }
          }
        }

        for (const unit of laneUnits) {
          if (unit.side === 'white' && unit.y <= 3) {
            const dmg = SHEEP_TIER_SPECS[unit.tier].damageHp;
            hp2Delta += dmg;
            pushImpactEffect(lane, 8, `-${dmg}`, 'text-rose-100 bg-rose-600/90 border-white');
            playSheepSfx('hit', soundEnabled);
          } else if (unit.side === 'black' && unit.y >= 97) {
            const dmg = SHEEP_TIER_SPECS[unit.tier].damageHp;
            hp1Delta += dmg;
            pushImpactEffect(lane, 90, `-${dmg}`, 'text-amber-100 bg-red-600/90 border-white');
            playSheepSfx('hit', soundEnabled);
          } else {
            nextSheep.push(unit);
          }
        }
      }

      const remainingBoosters: ActiveBoosterRam[] = [];
      for (const b of nextBoosters) {
        if (b.y <= 3.5) {
          hp2Delta += BOOSTER_BONUS_HP;
          pushImpactEffect(b.lane, 10, `🚩 -${BOOSTER_BONUS_HP}`, 'text-yellow-100 bg-sky-600 border-white');
          playSheepSfx('booster', soundEnabled);
        } else if (b.y >= 96.5) {
          hp1Delta += BOOSTER_BONUS_HP;
          pushImpactEffect(b.lane, 88, `🚩 -${BOOSTER_BONUS_HP}`, 'text-yellow-100 bg-rose-600 border-white');
          playSheepSfx('booster', soundEnabled);
        } else {
          remainingBoosters.push(b);
        }
      }

      if (anyNewClash && nowMs - clashSoundCooldown > 520) {
        clashSoundCooldown = nowMs;
        playSheepSfx('clash', soundEnabled);
      }

      sheepRef.current = nextSheep;
      boostersRef.current = remainingBoosters;
      setLanesSheep([...nextSheep]);
      setBoosters([...remainingBoosters]);

      if (hp1Delta > 0 || hp2Delta > 0) {
        p1HpRef.current = Math.max(0, p1HpRef.current - hp1Delta);
        p2HpRef.current = Math.max(0, p2HpRef.current - hp2Delta);
        setBottomHp(p1HpRef.current);
        setTopHp(p2HpRef.current);
      }

      // 4. Broadcast live snapshot to Firestore (`rooms/{roomId}/activeGames/sheepFight`)
      //    so BOTH Player 2 AND all Spectators see exact live sheep positions & HP!
      if (match && (hp1Delta > 0 || hp2Delta > 0 || nowMs - lastSnapshotSyncAtRef.current > 360)) {
        lastSnapshotSyncAtRef.current = nowMs;
        void syncAuthoritativeArenaSnapshot(match, {
          hp1: p1HpRef.current,
          hp2: p2HpRef.current,
          syncedSheep: nextSheep.map((s) => ({
            id: s.id,
            side: s.side,
            lane: s.lane,
            tier: s.tier,
            y: Math.round(s.y * 10) / 10,
          })),
          syncedBoosters: remainingBoosters.map((b) => ({
            id: b.id,
            lane: b.lane,
            y: Math.round(b.y * 10) / 10,
            pushedBy: b.pushedBy,
          })),
        });
      }

      // 5. Win / Loss Check
      if (p2HpRef.current <= 0) {
        void finishMatch('white');
        return;
      }
      if (p1HpRef.current <= 0) {
        void finishMatch('black');
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    isOpen,
    viewPhase,
    activeMatch?.matchId,
    activeMatch?.status,
    isPlayer1,
    currentUser.id,
    soundEnabled,
    opponentReadyTier,
    pushImpactEffect,
    onRewardDiamondsFallback,
    onNotifyRoom,
  ]);

  const openLeaderboard = async () => {
    playSheepSfx('tap', soundEnabled);
    setIsLeaderboardOpen(true);
    const list = await fetchSheepFightLeaderboard();
    setLeaderboard(list);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || !onSendRoomMessage) return;
    onSendRoomMessage(trimmed);
    setChatInput('');
  };

  if (!isOpen) return null;

  const bottomPlayer =
    isPlayer2 && activeMatch?.player2
      ? activeMatch.player2
      : activeMatch?.player1 || {
          uid: currentUser.id,
          name: currentUser.name,
          avatar: currentUser.avatar,
        };
  const topOpponent = isPlayer2
    ? activeMatch?.player1 || { uid: 'p1', name: 'Player 1', avatar: '' }
    : activeMatch?.player2 || { uid: 'bot', name: 'SrslyGud', avatar: 'bot_girl' };

  const activeStake = activeMatch?.stake ?? selectedStake;
  const activePot = activeMatch?.player2?.isBot ? activeStake * 2 : activeStake * 2;
  const latestMsgs = roomMessages.slice(-2);

  return (
    <div className="fixed inset-0 z-[85] bg-[#0B1C10]/85 backdrop-blur-[2px] flex items-center justify-center overflow-hidden select-none">
      <div className="relative flex flex-col w-full h-full max-w-md mx-auto overflow-hidden bg-[#193B10] text-white shadow-2xl border-x border-[#FACC15]/30">
        {/* ================================================================
            1. COMPACT TOP HEADER BAR (Minimize without dropping voice seat)
           ================================================================ */}
        <div className="shrink-0 flex items-center justify-between px-2.5 pt-2 pb-1.5 bg-gradient-to-r from-[#214F14] via-[#2C6B19] to-[#214F14] border-b border-[#FACC15]/45">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-black/30 border border-[#FDE047]/65 flex items-center justify-center text-[#FEF08A] active:scale-95 shrink-0 cursor-pointer"
              title="Minimize to Voice Room (Keep Voice Seat)"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="leading-tight min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black tracking-wide text-[#FEF08A] truncate">
                  🐑 Sheep Fight
                </span>
                {viewPhase === 'PLAYING' && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider shrink-0 border ${
                      isSpectator
                        ? 'bg-sky-500/30 border-sky-300/75 text-sky-100'
                        : 'bg-emerald-500/30 border-emerald-300/75 text-emerald-100'
                    }`}
                  >
                    {isSpectator ? (
                      <>
                        <Eye className="w-2.5 h-2.5" />
                        <span>Spectator</span>
                      </>
                    ) : (
                      <span>{isPlayer1 ? 'P1 Live' : 'P2 Live'}</span>
                    )}
                  </span>
                )}
              </div>
              <div className="text-[10px] text-lime-100/90 truncate">
                {roomTitle} • Live Room Sync
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/35 border border-[#FDE047]/75 shadow-sm">
              <span className="text-xs">💎</span>
              <span className="text-xs font-extrabold text-[#FEF08A] tabular-nums">
                {myDiamonds.toLocaleString()}
              </span>
            </div>

            {canEndForAll && onEndForAll && (
              <button
                type="button"
                onClick={() => void onEndForAll()}
                className="w-7 h-7 rounded-full bg-rose-500/30 border border-rose-300/75 flex items-center justify-center text-rose-100 hover:bg-rose-500/45 active:scale-95 cursor-pointer"
                title="End Sheep Fight for Entire Room"
              >
                <Power className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-black/30 border border-[#FDE047]/65 flex items-center justify-center text-[#FEF08A] active:scale-95 cursor-pointer"
              title="Collapse Game"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* ================================================================
            2. PINNED TOP 8-SEAT LIVE ROOM VOICE BAR
           ================================================================ */}
        <div className="shrink-0 px-1.5 pt-1.5 pb-1 bg-[#16380D] border-b border-[#FACC15]/35">
          <div className="grid grid-cols-8 gap-0.5">
            {liveVoiceSeats.map((seat) => {
              const occupied = Boolean(seat.uid || seat.uniqueId || seat.name);
              const isMe = Boolean(seat.isCurrentUser);
              const displayId = seat.uniqueId || '';
              return (
                <button
                  type="button"
                  key={seat.seatNumber}
                  onClick={() => onJoinSeat?.(seat.seatNumber)}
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
                    className={`relative w-8.5 h-8.5 rounded-full flex items-center justify-center border-2 transition ${
                      occupied
                        ? seat.isSpeaking
                          ? 'border-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.95)] bg-emerald-950'
                          : isMe
                          ? 'border-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.65)] bg-emerald-950'
                          : 'border-[#FDE047]/80 bg-emerald-950'
                        : seat.isLocked
                        ? 'border-slate-400/50 bg-slate-900/65'
                        : 'border-[#FDE047]/45 bg-black/25 hover:border-[#FDE047]'
                    }`}
                  >
                    {occupied && seat.isHost && (
                      <Crown className="w-3 h-3 text-amber-300 fill-amber-300 absolute -top-2 drop-shadow" />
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
                        <span className="text-[10px] font-bold text-amber-100">
                          {(seat.name || displayId || `S${seat.seatNumber}`)
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>
                      )
                    ) : seat.isLocked ? (
                      <Lock className="w-3 h-3 text-slate-300/80" />
                    ) : (
                      <Plus className="w-3 h-3 text-[#FEF08A]/80 group-hover:scale-110 transition-transform" />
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
                    className={`mt-0.5 text-[8px] font-bold truncate max-w-[40px] leading-tight ${
                      isMe ? 'text-cyan-200' : occupied ? 'text-lime-50' : 'text-lime-200/70'
                    }`}
                  >
                    {occupied ? seat.name : seat.isLocked ? 'Locked' : `S${seat.seatNumber}`}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Live Voice Seat Status Bar */}
          <div className="mt-1 px-1.5 py-0.5 rounded-lg bg-black/25 border border-[#FACC15]/25 flex items-center justify-between gap-1.5 text-[9.5px]">
            {effectiveMySeat !== null ? (
              <>
                <div className="flex items-center gap-1 min-w-0 text-cyan-100 font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                  <span className="truncate">
                    Seat #{effectiveMySeat + 1} • {currentUser.name}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {onToggleMic && (
                    <button
                      type="button"
                      onClick={onToggleMic}
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[8.5px] font-extrabold cursor-pointer ${
                        isMicOn
                          ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                          : 'bg-rose-500/25 border-rose-400/70 text-rose-200'
                      }`}
                    >
                      {isMicOn ? <Mic className="w-2.5 h-2.5" /> : <MicOff className="w-2.5 h-2.5" />}
                      <span>{isMicOn ? 'Live' : 'Muted'}</span>
                    </button>
                  )}
                  {onLeaveSeat && (
                    <button
                      type="button"
                      onClick={onLeaveSeat}
                      className="px-1.5 py-0.5 rounded-full bg-slate-800/80 border border-amber-300/40 text-amber-100 text-[8.5px] font-extrabold cursor-pointer"
                    >
                      Leave
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="w-full flex items-center justify-between text-lime-100/90 font-semibold">
                <span className="truncate">
                  🎙️ Voice Seats ({occupiedSeatCount}/8) • Tap any open seat to speak
                </span>
              </div>
            )}
          </div>
        </div>

        {/* ================================================================
            3. CENTER SHEEP FIGHT STAGE (MENU | WAITING LOBBY | 5-LANE ARENA)
           ================================================================ */}
        <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden bg-[#5BB318]">
          {/* SCREEN A: TITLE MENU (When no room lobby is open yet) */}
          {viewPhase === 'MENU' && (
            <div className="relative w-full h-full flex flex-col justify-between overflow-hidden">
              <div className="absolute inset-0">
                <SheepMenuFullBackdrop />
              </div>

              <div className="relative z-10 flex items-center justify-between px-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsHelpOpen(true)}
                  aria-label="Help & Sheep Weights"
                  className="w-8 h-8 rounded-full bg-gradient-to-b from-[#FBBF24] to-[#EA580C] border-2 border-[#FEF3C7] shadow flex items-center justify-center text-white cursor-pointer"
                >
                  <HelpCircle className="w-4.5 h-4.5" />
                </button>
                <span
                  className="text-[11.5px] font-black text-white tracking-tight"
                  style={{ textShadow: '0 1.5px 3px rgba(0,0,0,0.45)' }}
                >
                  {onlinePlayersCount} Players Online
                </span>
              </div>

              {/* Big Puffy "Sheep FIGHT" Title Logo */}
              <div className="relative z-10 flex flex-col items-center">
                <div
                  className="text-[46px] font-black leading-[0.88] tracking-tight"
                  style={{
                    background: 'linear-gradient(180deg, #FFFFFF 35%, #BAE6FD 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    WebkitTextStroke: '2.5px #475569',
                    filter: 'drop-shadow(0 3px 0 #334155)',
                    fontFamily: "'Fredoka', 'Plus Jakarta Sans', sans-serif",
                  }}
                >
                  Sheep
                </div>
                <div
                  className="text-[28px] font-black leading-none tracking-wider -mt-1"
                  style={{
                    color: '#FB923C',
                    WebkitTextStroke: '1.8px #FFFFFF',
                    filter: 'drop-shadow(0 3px 0 #C2410C)',
                    fontFamily: "'Fredoka', 'Plus Jakarta Sans', sans-serif",
                  }}
                >
                  FIGHT
                </div>
              </div>

              {/* Center Avatar Selector + Nameplate + Stake Selection */}
              <div className="relative z-10 flex flex-col items-center gap-2 my-auto">
                <div className="flex items-center gap-3.5">
                  <button
                    type="button"
                    aria-label="Previous Avatar"
                    onClick={() => {
                      playSheepSfx('tap', soundEnabled);
                      setSelectedAvatarIdx(
                        (prev) => (prev - 1 + CARTOON_AVATARS.length) % CARTOON_AVATARS.length
                      );
                    }}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-2xl font-black drop-shadow cursor-pointer"
                  >
                    ‹
                  </button>

                  <div className="w-[72px] h-[72px] rounded-xl p-1 bg-gradient-to-b from-[#B45309] to-[#78350F] border-2 border-[#FDE047] shadow-lg">
                    <AvatarPortrait
                      avatar={currentUser.avatar}
                      presetId={myPresetAvatarId}
                      name={currentUser.name}
                      className="w-full h-full"
                    />
                  </div>

                  <button
                    type="button"
                    aria-label="Next Avatar"
                    onClick={() => {
                      playSheepSfx('tap', soundEnabled);
                      setSelectedAvatarIdx((prev) => (prev + 1) % CARTOON_AVATARS.length);
                    }}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-2xl font-black drop-shadow cursor-pointer"
                  >
                    ›
                  </button>
                </div>

                <div className="w-[195px] py-1 px-3 rounded-xl bg-[#78350F] border-2 border-[#BAE6FD] shadow text-center">
                  <span className="text-xs font-black text-white truncate block">
                    {currentUser.name || 'Player'}
                  </span>
                </div>

                <div className="flex items-center justify-center gap-1.5 flex-wrap px-3">
                  {SHEEP_FIGHT_STAKES.map((stk) => {
                    const active = selectedStake === stk;
                    return (
                      <button
                        key={stk}
                        type="button"
                        onClick={() => {
                          playSheepSfx('tap', soundEnabled);
                          setSelectedStake(stk);
                          setStatusNotice(null);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black border transition cursor-pointer active:scale-95 ${
                          active
                            ? 'bg-[#FEF08A] text-[#78350F] border-white shadow-md scale-105'
                            : 'bg-black/35 text-white/95 border-white/40 hover:bg-black/45'
                        }`}
                      >
                        {stk === 0 ? 'Free' : `${stk} 💎`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Yellow Menu Buttons */}
              <div className="relative z-10 flex flex-col items-center gap-2 px-10 pb-3.5">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleCreateWaitingLobby()}
                  className="w-full py-2 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#FACC15] to-[#EAB308] border-2 border-[#FEF9C3] shadow-[0_4px_0_#CA8A04] text-[#B45309] text-[17px] font-black tracking-wider hover:brightness-105 active:translate-y-[1px] transition cursor-pointer disabled:opacity-60"
                >
                  {actionBusy ? 'OPENING LOBBY...' : 'PLAY (OPEN ROOM 1v1)'}
                </button>

                <div className="w-full grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    className="py-2 rounded-xl bg-gradient-to-b from-[#FDE047] to-[#EAB308] border-2 border-[#FEF9C3] shadow-[0_3px_0_#CA8A04] text-[#B45309] text-xs font-black tracking-wider cursor-pointer"
                  >
                    SETTINGS
                  </button>
                  <button
                    type="button"
                    onClick={openLeaderboard}
                    className="py-2 rounded-xl bg-gradient-to-b from-[#FDE047] to-[#EAB308] border-2 border-[#FEF9C3] shadow-[0_3px_0_#CA8A04] text-[#B45309] text-xs font-black tracking-wider cursor-pointer"
                  >
                    LEADERBOARD
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SCREEN B: LIVE ROOM WAITING LOBBY (Visible to BOTH Players & ALL Spectators) */}
          {viewPhase === 'LOBBY' && activeMatch && (
            <div className="relative w-full h-full flex flex-col justify-between overflow-hidden">
              <div className="absolute inset-0">
                <SheepMenuFullBackdrop />
              </div>

              <div className="relative z-10 flex items-center justify-between px-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsHelpOpen(true)}
                  className="w-8 h-8 rounded-full bg-gradient-to-b from-[#FBBF24] to-[#EA580C] border-2 border-[#FEF3C7] shadow flex items-center justify-center text-white cursor-pointer"
                >
                  <HelpCircle className="w-4.5 h-4.5" />
                </button>

                <div className="px-3 py-1 rounded-full bg-[#78350F]/95 border-2 border-[#FDE047] text-[#FEF08A] text-[11px] font-black shadow flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5" />
                  <span>
                    {activeMatch.stake > 0
                      ? `${activeMatch.stake.toLocaleString()} 💎 Entry • Win Pot ${(activeMatch.stake * 2).toLocaleString()} 💎`
                      : 'Free Fun Room Match'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="w-8 h-8 rounded-full bg-gradient-to-b from-[#FBBF24] to-[#EA580C] border-2 border-[#FEF3C7] shadow flex items-center justify-center text-white cursor-pointer"
                >
                  <Settings className="w-4.5 h-4.5" />
                </button>
              </div>

              {/* Center VS Matchup Card */}
              <div className="relative z-10 mx-4 my-auto rounded-2xl bg-[#B46927]/95 border-[3px] border-[#FDE047] p-4 shadow-2xl space-y-3">
                <div className="text-center">
                  <span className="px-3 py-0.5 rounded-full bg-[#78350F] border border-[#BAE6FD] text-[10px] font-black text-[#BAE6FD] uppercase tracking-wider">
                    Live Room Lobby • Waiting for Opponent
                  </span>
                </div>

                <div className="flex items-center justify-around gap-2 pt-1">
                  {/* Player 1 */}
                  <div className="flex flex-col items-center gap-1.5 w-[110px]">
                    <div className="w-16 h-16 rounded-xl p-1 bg-[#78350F] border-2 border-[#38BDF8] shadow-lg">
                      <AvatarPortrait
                        avatar={activeMatch.player1.avatar}
                        name={activeMatch.player1.name}
                        className="w-full h-full"
                      />
                    </div>
                    <span className="text-xs font-black text-white truncate max-w-full">
                      {activeMatch.player1.name}
                    </span>
                    <span className="text-[9.5px] font-bold text-sky-200">Player 1 Ready</span>
                  </div>

                  <div className="flex flex-col items-center">
                    <div className="text-2xl font-black text-[#FEF08A] drop-shadow">VS</div>
                  </div>

                  {/* Player 2 Open Challenger Slot */}
                  <div className="flex flex-col items-center gap-1.5 w-[110px]">
                    <div className="w-16 h-16 rounded-xl p-1 bg-[#78350F] border-2 border-dashed border-[#FB7185] shadow-lg flex items-center justify-center">
                      <Swords className="w-7 h-7 text-[#FDA4AF] animate-pulse" />
                    </div>
                    <span className="text-xs font-black text-[#FEF08A]">Open Slot</span>
                    <span className="text-[9.5px] font-bold text-amber-100">Tap Join Match</span>
                  </div>
                </div>

                {/* Role-Specific Lobby Actions */}
                {isPlayer1 ? (
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleStartLobbyVsBot()}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#FDE047] to-[#EAB308] border-2 border-[#FEF9C3] shadow-[0_4px_0_#CA8A04] text-[#78350F] text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer active:translate-y-[1px] disabled:opacity-60"
                    >
                      <Bot className="w-4 h-4" />
                      <span>
                        {actionBusy ? 'STARTING...' : 'Start vs Bot'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleCancelWaitingLobby()}
                      className="w-full py-1.5 rounded-xl bg-black/35 border border-white/40 text-white text-xs font-bold cursor-pointer"
                    >
                      Cancel Lobby
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5 pt-1 text-center">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleJoinRoomMatch()}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#4ADE80] to-[#16A34A] border-2 border-[#DCFCE7] shadow-[0_4px_0_#15803D] text-white text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer active:translate-y-[1px] disabled:opacity-60"
                    >
                      <Swords className="w-4 h-4" />
                      <span>
                        {actionBusy
                          ? 'JOINING...'
                          : `Join Match ${
                              activeMatch.stake > 0
                                ? `(${activeMatch.stake.toLocaleString()} 💎)`
                                : '(Free)'
                            }`}
                      </span>
                    </button>
                    <p className="text-[10px] font-bold text-amber-100/90">
                      {activeMatch.stake > 0
                        ? `Deducts ${activeMatch.stake.toLocaleString()} 💎 from both players atomically`
                        : 'Or stay as Spectator — you will watch live automatically!'}
                    </p>
                  </div>
                )}
              </div>

              <div className="relative z-10 pb-2 text-center text-[10.5px] font-bold text-white/95 drop-shadow">
                👁️ Everyone in {roomTitle} sees this live lobby
              </div>
            </div>
          )}

          {/* SCREEN C: LIVE 5-LANE ARENA (Players play; Spectators watch live read-only) */}
          {viewPhase === 'PLAYING' && (
            <div className="relative w-full h-full flex flex-col overflow-hidden bg-[#5BB318]">
              {/* 1. TOP SKY & FARM BACKDROP */}
              <div className="relative w-full h-[13.5%] shrink-0 overflow-hidden">
                <SheepFarmBackdrop showDaisies={false} />

                <button
                  type="button"
                  aria-label="Help & Sheep Weights"
                  onClick={() => {
                    playSheepSfx('tap', soundEnabled);
                    setIsHelpOpen(true);
                  }}
                  className="absolute top-1.5 left-2 w-8 h-8 rounded-full bg-gradient-to-b from-[#FBBF24] to-[#EA580C] border-2 border-[#FEF3C7] shadow flex items-center justify-center text-white cursor-pointer z-20"
                >
                  <HelpCircle className="w-4.5 h-4.5" />
                </button>

                {activeStake > 0 && (
                  <div className="absolute top-1.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black/50 border border-[#FDE047]/85 text-[#FEF08A] text-[10px] font-black shadow flex items-center gap-1 z-20">
                    <Coins className="w-3 h-3" />
                    <span>Pot: {activePot.toLocaleString()} 💎</span>
                  </div>
                )}

                <button
                  type="button"
                  aria-label="Game Settings"
                  onClick={() => {
                    playSheepSfx('tap', soundEnabled);
                    setIsSettingsOpen(true);
                  }}
                  className="absolute top-1.5 right-2 w-8 h-8 rounded-full bg-gradient-to-b from-[#FBBF24] to-[#EA580C] border-2 border-[#FEF3C7] shadow flex items-center justify-center text-white cursor-pointer z-20"
                >
                  <Settings className="w-4.5 h-4.5" />
                </button>
              </div>

              {/* 2. OPPONENT TOP HUD */}
              <div className="relative z-20 -mt-2.5 px-2 pb-1 flex items-end gap-2 shrink-0">
                <div className="w-[42px] h-[42px] rounded-xl p-[2.5px] bg-gradient-to-b from-[#B45309] to-[#78350F] border-2 border-[#FDE047] shadow-md shrink-0">
                  <AvatarPortrait
                    avatar={topOpponent.avatar === 'bot_girl' ? undefined : topOpponent.avatar}
                    presetId={topOpponent.avatar === 'bot_girl' ? 'bot_girl' : undefined}
                    name={topOpponent.name}
                    className="w-full h-full"
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <div className="flex items-center justify-between">
                    <div
                      className="inline-flex items-center px-3 py-[1.5px] bg-[#F43F5E] text-white text-[10.5px] font-black tracking-wide shadow-sm"
                      style={{
                        clipPath: 'polygon(0 0, 100% 0, 92% 50%, 100% 100%, 0 100%)',
                        minWidth: '88px',
                      }}
                    >
                      <span className="truncate max-w-[125px] pr-2">{topOpponent.name}</span>
                    </div>
                  </div>
                  <GrassyHpBar hp={topHp} />
                </div>

                {emojiBubbles
                  .filter((eb) => eb.side === 'black')
                  .map((eb) => (
                    <div
                      key={eb.id}
                      className="absolute left-14 top-9 z-40 px-2.5 py-0.5 rounded-2xl bg-white border-2 border-[#F43F5E] shadow-lg text-lg animate-bounce text-slate-900"
                    >
                      {eb.emoji}
                    </div>
                  ))}
              </div>

              {/* 3. ARENA STAGE: LEFT VERTICAL QUEUE PANEL + CENTER 5-LANE GRASS FIELD */}
              <div className="relative flex-1 min-h-0 flex items-stretch px-1.5 gap-1.5">
                {/* LEFT VERTICAL QUEUE SIDEBAR */}
                <div className="w-[15%] shrink-0 rounded-xl border-2 border-white/85 bg-[#469A12]/80 shadow-inner py-1.5 px-1 flex flex-col items-center justify-between">
                  <div className="flex flex-col items-center gap-0.5">
                    <div className="relative w-11 h-11 flex items-center justify-center">
                      <svg viewBox="0 0 48 48" className="w-full h-full -rotate-90">
                        <circle cx="24" cy="24" r="20" fill="#5C2D0C" stroke="#3E1E07" strokeWidth="2.5" />
                        <circle
                          cx="24"
                          cy="24"
                          r="20"
                          fill="none"
                          stroke="#A3E635"
                          strokeWidth="3.5"
                          strokeDasharray={125.6}
                          strokeDashoffset={125.6 * (1 - opponentCooldownProgress)}
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <SheepSprite side="black" tier={opponentReadyTier} size={28} />
                      </div>
                    </div>
                    <span className="text-[8px] font-black text-white/90 leading-none tabular-nums">
                      {SHEEP_TIER_SPECS[opponentReadyTier].weightKg}kg
                    </span>
                  </div>

                  <div className="w-full px-0.5 flex flex-col items-center">
                    <WhitePicketFenceIcon />
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <div className="w-7 h-7 rounded-full bg-[#684512]/85 border border-[#A16207] flex items-center justify-center opacity-80">
                      <SheepSprite side="white" tier={playerQueue[2]} size={21} />
                    </div>
                    <div className="w-8 h-8 rounded-full bg-[#784E12]/90 border border-[#CA8A04] flex items-center justify-center opacity-90">
                      <SheepSprite side="white" tier={playerQueue[1]} size={25} />
                    </div>
                    <div className="flex flex-col items-center gap-0.5">
                      <div
                        className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-transform ${
                          playerCooldownProgress >= 1
                            ? 'shadow-[0_0_14px_rgba(250,204,21,0.95)] scale-105'
                            : 'opacity-85'
                        }`}
                      >
                        <svg viewBox="0 0 48 48" className="w-full h-full -rotate-90">
                          <circle cx="24" cy="24" r="21" fill="#854D0E" stroke="#FACC15" strokeWidth="2.5" />
                          <circle
                            cx="24"
                            cy="24"
                            r="21"
                            fill="none"
                            stroke="#FEF08A"
                            strokeWidth="3.5"
                            strokeDasharray={131.9}
                            strokeDashoffset={131.9 * (1 - playerCooldownProgress)}
                            strokeLinecap="round"
                          />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <SheepSprite side="white" tier={playerQueue[0]} size={31} />
                        </div>
                      </div>
                      <span className="text-[8.5px] font-black text-[#FEF08A] leading-none tabular-nums">
                        {isSpectator ? 'LIVE' : `${SHEEP_TIER_SPECS[playerQueue[0]].weightKg}kg`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* CENTER 5-LANE GRASS FIELD */}
                <div className="relative flex-1 min-w-0 rounded-lg overflow-hidden border-y-2 border-[#3E8A0D] grid grid-cols-5 bg-[#469B12]">
                  {Array.from({ length: LANE_COUNT }).map((_, laneIdx) => {
                    const laneUnits = lanesSheep.filter((s) => s.lane === laneIdx);
                    const laneBoosters = boosters.filter((b) => b.lane === laneIdx);
                    const laneImpacts = impacts.filter((im) => im.lane === laneIdx);
                    const isJustTapped = lastDeployedLane === laneIdx;

                    return (
                      <button
                        key={laneIdx}
                        type="button"
                        onClick={() => handleDeployToLane(laneIdx)}
                        aria-label={
                          isSpectator
                            ? `Spectating lane ${laneIdx + 1}`
                            : `Deploy sheep to lane ${laneIdx + 1}`
                        }
                        className={`relative h-full w-full overflow-visible transition-colors ${
                          isSpectator
                            ? 'cursor-default'
                            : isJustTapped
                            ? 'bg-[#7CE328]/35 cursor-pointer'
                            : 'hover:bg-white/5 active:bg-white/15 cursor-pointer'
                        }`}
                      >
                        <div
                          className="absolute inset-y-0 inset-x-[3px] rounded-xs"
                          style={{
                            background:
                              'linear-gradient(180deg, #5BB318 0%, #66C41C 50%, #58AF17 100%)',
                          }}
                        />

                        {/* Jagged Dark-Green Grass Borders */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-0 w-[6px]"
                          style={{
                            backgroundImage:
                              'repeating-linear-gradient(135deg, #3A820C 0 5px, transparent 5px 10px), repeating-linear-gradient(45deg, #439310 0 5px, transparent 5px 10px)',
                          }}
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 right-0 w-[6px]"
                          style={{
                            backgroundImage:
                              'repeating-linear-gradient(-135deg, #3A820C 0 5px, transparent 5px 10px), repeating-linear-gradient(-45deg, #439310 0 5px, transparent 5px 10px)',
                          }}
                        />

                        {showTapHint && laneIdx === 2 && !isSpectator && (
                          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30">
                            <div className="animate-bounce text-3xl drop-shadow">👆</div>
                          </div>
                        )}

                        {/* Special Brown Booster Flag Rams */}
                        {laneBoosters.map((b) => (
                          <div
                            key={b.id}
                            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 ${
                              !isPlayer1 ? 'transition-[top] duration-300 ease-linear' : ''
                            }`}
                            style={{ top: `${b.y}%` }}
                          >
                            <BoosterFlagRamSprite size={46} />
                          </div>
                        ))}

                        {/* Active Sheep Sprites */}
                        {laneUnits.map((unit) => (
                          <div
                            key={unit.id}
                            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 ${
                              !isPlayer1 ? 'transition-[top] duration-300 ease-linear' : ''
                            } ${unit.isClashing ? 'animate-pulse' : ''}`}
                            style={{ top: `${unit.y}%` }}
                          >
                            <SheepSprite
                              side={unit.side}
                              tier={unit.tier}
                              direction={unit.side === 'white' ? 'up' : 'down'}
                            />
                          </div>
                        ))}

                        {/* Floating HP Impacts */}
                        {laneImpacts.map((im) => (
                          <div
                            key={im.id}
                            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 px-1.5 py-0.5 rounded-full text-[11px] font-black border shadow-md animate-bounce ${im.colorClass}`}
                            style={{ top: `${im.y}%` }}
                          >
                            {im.text}
                          </div>
                        ))}
                      </button>
                    );
                  })}

                  {/* Spectator Cheer Emoji Bubbles */}
                  {emojiBubbles
                    .filter((eb) => eb.side === 'spectator')
                    .map((eb) => (
                      <div
                        key={eb.id}
                        className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 z-40 px-2.5 py-1 rounded-full bg-white/95 border-2 border-amber-400 shadow-lg flex items-center gap-1 text-slate-900 animate-bounce"
                      >
                        <span className="text-base">{eb.emoji}</span>
                        {eb.senderName && (
                          <span className="text-[10px] font-black">{eb.senderName}</span>
                        )}
                      </div>
                    ))}
                </div>
              </div>

              {/* 4. PLAYER BOTTOM HUD */}
              <div className="relative z-20 px-2 pt-1 pb-0.5 flex items-start gap-2 shrink-0">
                <div className="w-[42px] h-[42px] rounded-xl p-[2.5px] bg-gradient-to-b from-[#B45309] to-[#78350F] border-2 border-[#FDE047] shadow-md shrink-0">
                  <AvatarPortrait
                    avatar={bottomPlayer.avatar}
                    presetId={isPlayer1 ? myPresetAvatarId : undefined}
                    name={bottomPlayer.name}
                    className="w-full h-full"
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <GrassyHpBar hp={bottomHp} />
                  <div className="flex items-center justify-between">
                    <div
                      className="inline-flex items-center px-3 py-[1.5px] bg-[#0EA5E9] text-white text-[10.5px] font-black tracking-wide shadow-sm"
                      style={{
                        clipPath: 'polygon(0 0, 100% 0, 92% 50%, 100% 100%, 0 100%)',
                        minWidth: '88px',
                      }}
                    >
                      <span className="truncate max-w-[125px] pr-2">{bottomPlayer.name}</span>
                    </div>
                    <span className="text-[9px] font-black text-white/95">
                      {isSpectator ? '👁️ Watching Live (Read-Only)' : 'Tap any lane to deploy!'}
                    </span>
                  </div>
                </div>

                {emojiBubbles
                  .filter((eb) => eb.side === 'white')
                  .map((eb) => (
                    <div
                      key={eb.id}
                      className="absolute left-14 -top-7 z-40 px-2.5 py-0.5 rounded-2xl bg-white border-2 border-[#0EA5E9] shadow-lg text-lg animate-bounce text-slate-900"
                    >
                      {eb.emoji}
                    </div>
                  ))}
              </div>

              {/* 5. REACTION EMOJI BAR */}
              <div className="relative z-20 px-2 pb-1.5 pt-0.5 flex items-center justify-end gap-1.5 shrink-0">
                <span className="mr-auto pl-1.5 text-base leading-none opacity-90" aria-hidden="true">
                  🌼
                </span>
                {SHEEP_REACTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleSendReactionEmoji(emoji)}
                    aria-label={`Send ${emoji} reaction`}
                    className="w-8.5 h-8.5 rounded-full bg-gradient-to-b from-[#FDE047] to-[#F59E0B] border-2 border-[#FEF9C3] shadow-[0_2px_0_#B45309] flex items-center justify-center text-[18px] leading-none hover:scale-110 active:scale-90 transition cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Non-blocking status toast */}
          {statusNotice && (
            <div className="pointer-events-none absolute top-3 inset-x-4 z-40 py-1.5 px-3 rounded-full bg-rose-600/95 border border-white text-white text-[11px] font-black text-center shadow-lg">
              {statusNotice}
            </div>
          )}

          {/* HELP MODAL */}
          {isHelpOpen && (
            <div
              className="absolute inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex flex-col items-center justify-center p-4"
              onClick={() => setIsHelpOpen(false)}
            >
              <div
                className="relative w-full max-w-[310px] rounded-2xl bg-[#B46927] border-[4px] border-[#96531A] p-3 pt-6 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-[56%] py-1 rounded-lg bg-[#78350F] border-[2.5px] border-[#BAE6FD] shadow-md text-center">
                  <span className="text-base font-black text-white tracking-wider">HELP</span>
                </div>

                <div className="border-2 border-white rounded-md overflow-hidden bg-[#AA6122]">
                  {SHEEP_TIERS_LIST.map((spec, idx) => (
                    <div
                      key={spec.tier}
                      className={`grid grid-cols-3 items-center h-[52px] ${
                        idx < SHEEP_TIERS_LIST.length - 1 ? 'border-b-2 border-white' : ''
                      }`}
                    >
                      <div className="h-full border-r-2 border-white flex items-center justify-center">
                        <SheepSprite side="white" tier={spec.tier} size={Math.min(44, spec.sizePx)} />
                      </div>
                      <div className="h-full border-r-2 border-white flex items-center justify-center gap-1.5 px-1">
                        <span className="text-[16px] font-black text-white tabular-nums">
                          {spec.weightKg}
                        </span>
                        <WeightKettlebellIcon size={24} />
                      </div>
                      <div className="h-full flex items-center justify-center gap-1.5 px-1">
                        <span className="text-[16px] font-black text-white tabular-nums">
                          {spec.hayForkLabel}
                        </span>
                        <HayForkEnergyIcon size={22} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playSheepSfx('tap', soundEnabled);
                  setIsHelpOpen(false);
                }}
                className="mt-3 w-[195px] py-2 rounded-xl bg-gradient-to-b from-[#FDE047] to-[#EAB308] border-2 border-[#FEF9C3] shadow-[0_4px_0_#CA8A04] text-[#B45309] text-base font-black cursor-pointer"
              >
                GOT IT!
              </button>
            </div>
          )}

          {/* SETTINGS MODAL */}
          {isSettingsOpen && (
            <div
              className="absolute inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-5"
              onClick={() => setIsSettingsOpen(false)}
            >
              <div
                className="w-full max-w-[295px] rounded-2xl bg-[#B46927] border-[4px] border-[#FDE047] p-4 shadow-2xl space-y-3 text-white"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-white/25 pb-2">
                  <h3 className="text-sm font-black uppercase tracking-wider text-[#FEF08A]">
                    Settings
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(false)}
                    className="w-7 h-7 rounded-full bg-black/25 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setSoundEnabled((prev) => !prev)}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#78350F] border border-[#BAE6FD]/70 flex items-center justify-between text-xs font-black cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    {soundEnabled ? (
                      <Volume2 className="w-4 h-4 text-[#FDE047]" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-rose-300" />
                    )}
                    <span>Sound Effects</span>
                  </span>
                  <span className={soundEnabled ? 'text-lime-300' : 'text-rose-300'}>
                    {soundEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                {canEndForAll && onEndForAll && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingsOpen(false);
                      void onEndForAll();
                      onClose();
                    }}
                    className="w-full py-2 rounded-xl bg-rose-600 border border-white/60 text-xs font-black cursor-pointer"
                  >
                    End Room Match for All
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  className="w-full py-2 rounded-xl bg-gradient-to-b from-[#FDE047] to-[#EAB308] text-[#78350F] text-sm font-black shadow-[0_3px_0_#CA8A04] cursor-pointer"
                >
                  DONE
                </button>
              </div>
            </div>
          )}

          {/* LEADERBOARD MODAL */}
          {isLeaderboardOpen && (
            <div
              className="absolute inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setIsLeaderboardOpen(false)}
            >
              <div
                className="w-full max-w-[320px] max-h-[80%] flex flex-col rounded-2xl bg-[#B46927] border-[4px] border-[#FDE047] p-4 shadow-2xl text-white"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-white/25 pb-2 mb-2.5 shrink-0">
                  <h3 className="text-sm font-black uppercase tracking-wider text-[#FEF08A] flex items-center gap-1.5">
                    <Trophy className="w-4 h-4" />
                    <span>Sheep Fight Leaderboard</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsLeaderboardOpen(false)}
                    className="w-7 h-7 rounded-full bg-black/25 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                  {leaderboard.length === 0 ? (
                    <div className="py-8 text-center text-xs font-bold text-amber-100/90">
                      No ranked battles recorded yet — be the first Champion!
                    </div>
                  ) : (
                    leaderboard.map((entry, idx) => (
                      <div
                        key={entry.uid}
                        className="p-2 rounded-xl bg-[#78350F]/90 border border-[#FDE047]/50 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 text-center text-xs font-black text-[#FEF08A] tabular-nums">
                            #{idx + 1}
                          </span>
                          <AvatarPortrait avatar={entry.avatar} name={entry.name} className="w-8 h-8 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-black truncate">{entry.name}</div>
                            <div className="text-[10px] text-amber-200 tabular-nums">
                              {entry.wins} Wins • {entry.matches} Matches
                            </div>
                          </div>
                        </div>
                        <span className="text-xs font-black text-[#FDE047] tabular-nums shrink-0">
                          💎 {(entry.diamondsWon || 0).toLocaleString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* VICTORY / MATCH RESULT OVERLAY */}
          {resultModal && (
            <div className="absolute inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-5">
              <div className="w-full max-w-[300px] rounded-2xl bg-[#B46927] border-[4px] border-[#FDE047] p-5 shadow-2xl text-center space-y-3 text-white">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-[#78350F] border-2 border-[#FDE047] flex items-center justify-center shadow-lg">
                  <Crown
                    className={`w-8 h-8 ${
                      resultModal.won || resultModal.isSpectatorView
                        ? 'text-[#FDE047]'
                        : 'text-slate-300'
                    }`}
                  />
                </div>

                <div>
                  <h3 className="text-xl font-black tracking-wide text-[#FEF08A]">
                    {resultModal.isSpectatorView
                      ? `${resultModal.winnerName.toUpperCase()} WINS!`
                      : resultModal.won
                      ? 'VICTORY!'
                      : 'DEFEAT'}
                  </h3>
                  <p className="text-xs font-bold text-amber-100 mt-0.5">
                    {resultModal.isSpectatorView
                      ? `${resultModal.winnerName} crushed the rival pasture!`
                      : resultModal.won
                      ? 'Your herd crushed the opponent pasture!'
                      : `${resultModal.winnerName} broke through your fence!`}
                  </p>
                </div>

                {activeStake > 0 && (
                  <div className="py-2 px-3 rounded-xl bg-[#78350F] border border-[#BAE6FD]/60 text-xs font-black">
                    {resultModal.isSpectatorView ? (
                      <span className="text-[#FEF08A]">
                        Prize Won: +{resultModal.reward.toLocaleString()} 💎
                      </span>
                    ) : resultModal.won ? (
                      <span className="text-lime-300">
                        +{resultModal.reward.toLocaleString()} 💎 Credited to Wallet
                      </span>
                    ) : (
                      <span className="text-rose-300">
                        -{activeStake.toLocaleString()} 💎 Entry Settled
                      </span>
                    )}
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-1">
                  {(isPlayer1 || canEndForAll) && (
                    <button
                      type="button"
                      onClick={() => void handleCreateWaitingLobby()}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#FDE047] to-[#EAB308] border-2 border-[#FEF9C3] shadow-[0_4px_0_#CA8A04] text-[#78350F] text-sm font-black cursor-pointer"
                    >
                      OPEN NEW ROOM MATCH
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setResultModal(null);
                      if (isPlayer1 || canEndForAll) {
                        void closeRoomSheepFightMatch(roomId, currentUser.id);
                      } else {
                        onClose();
                      }
                    }}
                    className="w-full py-2 rounded-xl bg-[#78350F] border border-white/60 text-white text-xs font-black cursor-pointer"
                  >
                    {isPlayer1 || canEndForAll ? 'BACK TO MENU' : 'MINIMIZE TO ROOM'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ================================================================
            4. COMPACT BOTTOM CHAT / GIFT / SPECTATOR COUNT STRIP
           ================================================================ */}
        <div className="shrink-0 px-2 py-1.5 bg-[#122D0B] border-t border-[#FACC15]/35 space-y-1">
          {/* Live Room Chat Preview + Spectator Counter */}
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <div className="min-w-0 flex-1 truncate text-lime-100/90">
              {latestMsgs.length > 0 ? (
                <span>
                  <strong className="text-[#FEF08A]">
                    {latestMsgs[latestMsgs.length - 1].senderName}:
                  </strong>{' '}
                  {latestMsgs[latestMsgs.length - 1].text}
                </span>
              ) : (
                <span className="text-lime-200/75">
                  💬 Live Room Chat synced — say hello!
                </span>
              )}
            </div>

            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/35 border border-[#FDE047]/40 text-[#FEF08A] font-black shrink-0 tabular-nums">
              <Eye className="w-3 h-3" />
              <span>{Math.max(0, spectatorCount)} Watching</span>
            </span>
          </div>

          {/* Inline Chat Send + Gift + Mic Bar */}
          <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5">
            {onToggleMic && (
              <button
                type="button"
                onClick={onToggleMic}
                aria-label="Toggle Mic"
                className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition ${
                  isMicOn
                    ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                    : 'bg-slate-800/75 border-slate-500/60 text-slate-300'
                }`}
              >
                {isMicOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              </button>
            )}

            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Chat with room..."
              maxLength={140}
              className="flex-1 min-w-0 h-8 px-3 rounded-full bg-black/35 border border-white/20 text-xs text-white placeholder:text-lime-200/50 focus:outline-none focus:border-[#FDE047]"
            />

            <button
              type="submit"
              disabled={!chatInput.trim()}
              aria-label="Send Message"
              className="w-8 h-8 rounded-full bg-[#0EA5E9] text-white flex items-center justify-center shrink-0 disabled:opacity-45 cursor-pointer active:scale-95 transition"
            >
              <Send className="w-3.5 h-3.5" />
            </button>

            {onOpenGiftModal && (
              <button
                type="button"
                onClick={onOpenGiftModal}
                className="h-8 px-2.5 rounded-full bg-gradient-to-r from-amber-400/25 to-orange-500/25 border border-amber-300/75 text-amber-200 text-[10.5px] font-black inline-flex items-center gap-1 shrink-0 cursor-pointer active:scale-95 transition"
              >
                <Gift className="w-3.5 h-3.5 text-amber-300" />
                <span>Gift</span>
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};

export default SheepFightGameModal;
