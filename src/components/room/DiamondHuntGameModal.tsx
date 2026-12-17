import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { SafeAssetImage } from '../../utils/chatzoStabilityGuard';
import { runExclusiveWalletAction } from '../../utils/chatzoWalletSync';
import {
  X,
  Trophy,
  Crown,
  Maximize2,
  Minimize2,
  Move,
  Music,
  HelpCircle,
  Plus,
  Menu,
  Sliders,
  Check,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import confetti from 'canvas-confetti';
import {
  clampPayoutToRoundCap,
  ensureGameWinControllerSubscribed,
  getSharedRoomRoundId,
  lockAndResolveDiamondHuntRound,
  preloadUserDailyGameStats,
  RealGameWinnerEntry,
  recordGameRoundSettlement,
  submitSharedRoundBet,
  subscribeToRealDailyGameWinners,
  subscribeToRoomGameBroadcast,
} from '../../services/gameWinControllerService';

interface DiamondHuntGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenRecharge?: () => void;
}

interface AnimalBetItem {
  id: number;
  name: string;
  multiplier: number;
  ratioText: string;
  image: string;
  bgPosition: string;
  imageScale: string;
}

const DIAMOND_ANIMALS: AnimalBetItem[] = [
  { id: 0, name: 'Rabbit', multiplier: 5, ratioText: '1:5', image: '/assets/aistudio/rabbit_e60af9cb.png', bgPosition: 'center', imageScale: 'scale-[1.24]' },
  { id: 1, name: 'Cat', multiplier: 5, ratioText: '1:5', image: '/assets/aistudio/cat_df0b331e.png', bgPosition: 'center', imageScale: 'scale-[1.26]' },
  { id: 2, name: 'Dog', multiplier: 5, ratioText: '1:5', image: '/assets/aistudio/dog_e64789c8.png', bgPosition: 'center', imageScale: 'scale-[1.22]' },
  { id: 3, name: 'Sheep', multiplier: 5, ratioText: '1:5', image: '/assets/aistudio/sheep_b4cf6345.png', bgPosition: 'center', imageScale: 'scale-[1.22]' },
  { id: 4, name: 'Dolphin', multiplier: 10, ratioText: '1:10', image: '/assets/aistudio/dolphin_f93d3c46.png', bgPosition: 'center', imageScale: 'scale-[1.18]' },
  { id: 5, name: 'Panda', multiplier: 15, ratioText: '1:15', image: '/assets/aistudio/panda_dbe18dd1.png', bgPosition: 'center', imageScale: 'scale-[1.24]' },
  { id: 6, name: 'Eagle', multiplier: 25, ratioText: '1:25', image: '/assets/aistudio/eagle_262323b8.png', bgPosition: 'center', imageScale: 'scale-[1.16]' },
  { id: 7, name: 'Lion', multiplier: 45, ratioText: '1:45', image: '/assets/aistudio/lion_5c4cfccc.png', bgPosition: 'center', imageScale: 'scale-[1.12]' },
];

const STANDARD_DIAMOND_CHIPS = [10, 500, 5000];
const DIAMOND_CHIPS = [10, 500, 5000];

const DiamondGemIcon: React.FC<{ cluster?: boolean; size?: number }> = ({ cluster = false, size = 16 }) => {
  if (cluster) {
    return (
      <svg width={size + 6} height={size + 2} viewBox="0 0 28 20" fill="none" className="shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]">
        <polygon points="7,3 12,3 14,7 9.5,14 5,7" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1" />
        <polygon points="16,2 22,2 24.5,6.5 19,14 13.5,6.5" fill="#0EA5E9" stroke="#E0F2FE" strokeWidth="1" />
        <polygon points="11,8 17,8 19.5,12 14,19 8.5,12" fill="#7DD3FC" stroke="#FFFFFF" strokeWidth="1.1" />
        <polygon points="11,8 17,8 14,12" fill="#BAE6FD" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" className="shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
      <polygon points="5,3 15,3 19,8 10,18 1,8" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.2" />
      <polygon points="5,3 15,3 13,8 7,8" fill="#BAE6FD" />
      <polygon points="7,8 13,8 10,18" fill="#0284C7" opacity="0.6" />
    </svg>
  );
};

const TreasureChestIcon: React.FC = () => (
  <svg width="34" height="30" viewBox="0 0 40 34" fill="none" className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
    <path d="M5 12C5 7.5 9.5 4 20 4C30.5 4 35 7.5 35 12V15H5V12Z" fill="url(#chestTop)" stroke="#FDE68A" strokeWidth="1.5" />
    <rect x="4" y="14" width="32" height="16" rx="3" fill="url(#chestBody)" stroke="#FDE68A" strokeWidth="1.5" />
    <rect x="11" y="5" width="3.5" height="25" fill="#FBBF24" />
    <rect x="25.5" y="5" width="3.5" height="25" fill="#FBBF24" />
    <rect x="4" y="13" width="32" height="3.2" fill="#F59E0B" />
    <rect x="16.5" y="12.5" width="7" height="7" rx="1.5" fill="#FEF08A" stroke="#B45309" strokeWidth="1.2" />
    <circle cx="20" cy="16" r="1.4" fill="#B45309" />
    <defs>
      <linearGradient id="chestTop" x1="20" y1="4" x2="20" y2="15" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FDE047" />
        <stop offset="1" stopColor="#D97706" />
      </linearGradient>
      <linearGradient id="chestBody" x1="20" y1="14" x2="20" y2="30" gradientUnits="userSpaceOnUse">
        <stop stopColor="#F59E0B" />
        <stop offset="1" stopColor="#92400E" />
      </linearGradient>
    </defs>
  </svg>
);

const TransparentAnimalIcon: React.FC<{ src: string; alt: string; className?: string }> = ({ src, alt, className }) => {
  const [processedSrc, setProcessedSrc] = useState<string>(src);

  useEffect(() => {
    if (!src) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = src;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const w = img.width || 200;
      const h = img.height || 200;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      try {
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;
        const visited = new Uint8Array(w * h);
        const queue: [number, number][] = [];

        const isBg = (x: number, y: number) => {
          const idx = (y * w + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const a = data[idx + 3];
          if (a < 10) return true;
          return (r > 225 && g > 225 && b > 225) || (Math.abs(r - g) < 12 && Math.abs(g - b) < 12 && r > 190);
        };

        for (let x = 0; x < w; x++) {
          if (isBg(x, 0)) { queue.push([x, 0]); visited[0 * w + x] = 1; }
          if (isBg(x, h - 1)) { queue.push([x, h - 1]); visited[(h - 1) * w + x] = 1; }
        }
        for (let y = 0; y < h; y++) {
          if (isBg(0, y)) { queue.push([0, y]); visited[y * w + 0] = 1; }
          if (isBg(w - 1, y)) { queue.push([w - 1, y]); visited[y * w + (w - 1)] = 1; }
        }

        let head = 0;
        while (head < queue.length) {
          const [cx, cy] = queue[head++];
          const idx = (cy * w + cx) * 4;
          data[idx + 3] = 0;

          const neighbors = [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]];
          for (const [nx, ny] of neighbors) {
            if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
              const nPos = ny * w + nx;
              if (!visited[nPos]) {
                visited[nPos] = 1;
                if (isBg(nx, ny)) {
                  queue.push([nx, ny]);
                }
              }
            }
          }
        }

        ctx.putImageData(imgData, 0, 0);
        setProcessedSrc(canvas.toDataURL('image/png'));
      } catch {
        setProcessedSrc(src);
      }
    };
    img.onerror = () => {
      setProcessedSrc(src);
    };
  }, [src]);

  return <img src={processedSrc} alt={alt} className={className} draggable={false} referrerPolicy="no-referrer" />;
};

export const DiamondHuntGameModal: React.FC<DiamondHuntGameModalProps> = ({
  isOpen,
  onClose,
  onOpenRecharge,
}) => {
  const { user, activeRoom, spendCoins, awardGameWin, setCurrentScreen, showToast } = useApp();
  const roomId = activeRoom?.id || 'global_lobby';

  const [timeLeft, setTimeLeft] = useState<number>(25);
  const [gameState, setGameState] = useState<'betting' | 'spinning' | 'result'>('betting');
  const [customChip, setCustomChip] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('diamond_hunt_custom_chip');
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
      }
    } catch {}
    return 100;
  });
  const [selectedChip, setSelectedChip] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('diamond_hunt_custom_chip');
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
      }
    } catch {}
    return 100;
  });
  const [isCustomModalOpen, setIsCustomModalOpen] = useState<boolean>(false);
  const [customInputText, setCustomInputText] = useState<string>('100');
  const [bets, setBets] = useState<Record<number, number>>({});
  const [winningIndex, setWinningIndex] = useState<number | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [roundEarnings, setRoundEarnings] = useState<number>(0);
  const [todayWin, setTodayWin] = useState<number>(0);
  const [history, setHistory] = useState<number[]>([0, 0, 1, 1, 2]);
  const [roundWinners, setRoundWinners] = useState<RealGameWinnerEntry[]>([]);
  const [dailyWinners, setDailyWinners] = useState<RealGameWinnerEntry[]>([]);

  // UI & Controls state
  const [hotMap, setHotMap] = useState<Record<number, string>>({});
  const [showPodium, setShowPodium] = useState<boolean>(false);
  const [showDailyLeaderboard, setShowDailyLeaderboard] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [isSoundMuted, setIsSoundMuted] = useState<boolean>(false);
  const [isAutoBet, setIsAutoBet] = useState<boolean>(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cycleRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const podiumDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextRoundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isOpenRef = useRef<boolean>(isOpen);
  const betsRef = useRef<Record<number, number>>(bets);
  const lastRoundBetsRef = useRef<Record<number, number>>({});
  const isAutoBetRef = useRef<boolean>(isAutoBet);
  const isSoundMutedRef = useRef<boolean>(isSoundMuted);
  const gameStateRef = useRef<'betting' | 'spinning' | 'result'>(gameState);
  const currentRoundIdRef = useRef<string>('');
  const roomIdRef = useRef<string>(roomId);

  isOpenRef.current = isOpen;
  betsRef.current = bets;
  isAutoBetRef.current = isAutoBet;
  isSoundMutedRef.current = isSoundMuted;
  gameStateRef.current = gameState;
  roomIdRef.current = roomId;

  const playableBalance = user.diamonds || 0;
  const playableBalanceRef = useRef<number>(playableBalance);
  playableBalanceRef.current = playableBalance;

  const playSfx = useCallback((type: 'click' | 'success' | 'win') => {
    if (isSoundMutedRef.current) return;
    if (type === 'click') soundEngine.playClick();
    else if (type === 'success') soundEngine.playSuccess();
    else soundEngine.playMegaWinFanfare();
  }, []);

  const randomizeHotBadges = () => {
    const hotLabels = ['Hot1', 'Hot2', 'Hot3', 'Hot4'].sort(() => Math.random() - 0.5);
    const isTopGroup = Math.random() < 0.5;
    const baseIndices = isTopGroup ? [0, 1, 2, 3] : [4, 5, 6, 7];
    const shuffledIndices = [...baseIndices].sort(() => Math.random() - 0.5);
    const newMap: Record<number, string> = {};
    shuffledIndices.forEach((idx, i) => {
      newMap[idx] = hotLabels[i];
    });
    setHotMap(newMap);
  };

  useEffect(() => {
    if (!isOpen) {
      if (timerRef.current) clearInterval(timerRef.current);
      if (cycleRef.current) clearInterval(cycleRef.current);
      if (podiumDelayTimerRef.current) clearTimeout(podiumDelayTimerRef.current);
      if (nextRoundTimerRef.current) clearTimeout(nextRoundTimerRef.current);
      return;
    }

    ensureGameWinControllerSubscribed();
    void preloadUserDailyGameStats(user?.id);
    currentRoundIdRef.current = getSharedRoomRoundId(roomIdRef.current, 'diamond_hunt', 30000);
    const unsubDaily = subscribeToRealDailyGameWinners('diamond_hunt', (winners) => {
      if (!isOpenRef.current) return;
      setDailyWinners(winners);
      const myEntry = winners.find((w) => w.userId === user?.id);
      if (myEntry && myEntry.winnings > 0) {
        setTodayWin((prev) => Math.max(prev, myEntry.winnings));
      }
    });

    const unsubBroadcast = subscribeToRoomGameBroadcast(
      roomIdRef.current,
      'diamond_hunt',
      (broadcast) => {
        if (!isOpenRef.current) return;
        const parsed = Number(broadcast.winningOptionId);
        if (
          broadcast.roundId === currentRoundIdRef.current &&
          Number.isInteger(parsed) &&
          parsed >= 0 &&
          parsed < DIAMOND_ANIMALS.length
        ) {
          setWinningIndex(parsed);
          setCurrentIndex(parsed);
          if (Array.isArray(broadcast.roundWinners) && broadcast.roundWinners.length > 0) {
            setRoundWinners((prev) => {
              const map = new Map<string, RealGameWinnerEntry>();
              prev.forEach((w) => map.set(w.userId, w));
              broadcast.roundWinners?.forEach((w) => {
                const existing = map.get(w.userId);
                if (!existing || w.winnings > existing.winnings) {
                  map.set(w.userId, w);
                }
              });
              return Array.from(map.values()).sort((a, b) => b.winnings - a.winnings);
            });
          }
        }
      }
    );

    randomizeHotBadges();
    setTimeLeft(25);
    setGameState('betting');
    setShowPodium(false);
    setShowDailyLeaderboard(false);
    setShowRulesModal(false);
    setIsMinimized(false);
    setWinningIndex(null);
    setRoundWinners([]);
    setBets({});

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      unsubDaily();
      unsubBroadcast();
      if (timerRef.current) clearInterval(timerRef.current);
      if (podiumDelayTimerRef.current) clearTimeout(podiumDelayTimerRef.current);
      if (nextRoundTimerRef.current) clearTimeout(nextRoundTimerRef.current);
    };
  }, [isOpen, user?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleCloseTop = (e: Event) => {
      if (showRulesModal) {
        setShowRulesModal(false);
        e.preventDefault();
      } else if (showDailyLeaderboard) {
        setShowDailyLeaderboard(false);
        e.preventDefault();
      } else if (showPodium) {
        setShowPodium(false);
        e.preventDefault();
      }
    };
    window.addEventListener('chatzo-close-top-modal', handleCloseTop);
    return () => window.removeEventListener('chatzo-close-top-modal', handleCloseTop);
  }, [isOpen, showDailyLeaderboard, showPodium, showRulesModal]);

  useEffect(() => {
    if (!isOpen) return;

    if (timeLeft === 5 && gameState === 'betting') {
      const timer = setTimeout(() => {
        setGameState('spinning');
        playSfx('success');
      }, 0);
      return () => clearTimeout(timer);
    } else if (timeLeft === 0 && gameState !== 'result') {
      const timer = setTimeout(() => {
        handleRoundComplete();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [timeLeft, gameState, isOpen, playSfx]);

  const isSpinPhase = timeLeft <= 5;
  useEffect(() => {
    if (!isOpen) return;
    // Stop cycling immediately when the round enters 'result' so the selector stays locked on the winning animal
    if (gameState === 'result') {
      if (cycleRef.current) {
        clearInterval(cycleRef.current);
        cycleRef.current = null;
      }
      return;
    }

    const intervalTime = isSpinPhase ? 70 : 400;

    cycleRef.current = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % DIAMOND_ANIMALS.length);
    }, intervalTime);

    return () => {
      if (cycleRef.current) {
        clearInterval(cycleRef.current);
        cycleRef.current = null;
      }
    };
  }, [isOpen, isSpinPhase, gameState]);

  const applyAutoBetsForNewRound = () => {
    if (!isAutoBetRef.current) return;
    const template = lastRoundBetsRef.current;
    const entries = Object.entries(template).filter(([, amt]) => amt > 0);
    if (entries.length === 0) return;

    const totalCost = entries.reduce((sum, [, amt]) => sum + amt, 0);
    void runExclusiveWalletAction(
      `diamond-hunt:auto-bet:${currentRoundIdRef.current}`,
      () => {
        if (playableBalanceRef.current < totalCost) {
          setIsAutoBet(false);
          showToast('Auto-bet paused: Insufficient Diamonds in wallet.', 'error');
          return;
        }

        const ok = spendCoins(totalCost, 'Diamond Hunt Auto Bet');
        if (!ok) {
          setIsAutoBet(false);
          return;
        }

        const nextBets: Record<number, number> = {};
        const betsDelta: Record<string, number> = {};
        entries.forEach(([id, amt]) => {
          nextBets[Number(id)] = amt;
          betsDelta[String(id)] = amt;
        });
        betsRef.current = nextBets;
        setBets(nextBets);
        void submitSharedRoundBet({
          roomId: roomIdRef.current,
          gameId: 'diamond_hunt',
          roundId: currentRoundIdRef.current,
          userId: user?.id,
          userName: user?.name,
          userAvatar: user?.avatar,
          betsDelta,
        });
      },
      { cooldownMs: 300 }
    );
  };

  const handleRoundComplete = async () => {
    if (gameStateRef.current === 'result') return;
    gameStateRef.current = 'result';
    setGameState('result');
    if (cycleRef.current) {
      clearInterval(cycleRef.current);
      cycleRef.current = null;
    }

    if (Object.keys(betsRef.current).length > 0) {
      lastRoundBetsRef.current = { ...betsRef.current };
    }

    const roundBets = { ...betsRef.current };
    const totalRoundBet = Object.values(roundBets).reduce((sum, amt) => sum + (amt || 0), 0);
    const locked = await lockAndResolveDiamondHuntRound({
      roomId: roomIdRef.current,
      roundId: currentRoundIdRef.current,
      userId: user?.id,
      userName: user?.name,
      userAvatar: user?.avatar,
      options: DIAMOND_ANIMALS.map((animal) => ({
        id: animal.id,
        multiplier: animal.multiplier,
      })),
      localBets: roundBets,
    });

    if (!isOpenRef.current) return;

    const winner =
      Number.isInteger(locked.winningIndex) &&
      locked.winningIndex >= 0 &&
      locked.winningIndex < DIAMOND_ANIMALS.length
        ? locked.winningIndex
        : 0;

    // 1) Stop selector directly on the winning animal and hold stationary so user clearly sees which animal won
    setWinningIndex(winner);
    setCurrentIndex(winner);
    setHistory((prev) => [winner, ...prev.slice(0, 9)]);

    const winningBet = roundBets[winner] || 0;
    const multiplier = DIAMOND_ANIMALS[winner].multiplier;
    const rawPayout = winningBet * multiplier;
    const payout =
      totalRoundBet > 0 ? clampPayoutToRoundCap(rawPayout, locked.maxRoundPayoutCap) : 0;

    if (totalRoundBet > 0) {
      recordGameRoundSettlement({
        gameId: 'diamond_hunt',
        userId: user?.id,
        userName: user?.name,
        userAvatar: user?.avatar,
        totalBet: totalRoundBet,
        totalPayout: payout,
      });
    }

    if (payout > 0) {
      awardGameWin(payout, 'Diamond Hunt Win');
      setTodayWin((prev) => prev + payout);
    }

    // Build real round winners list (zero fake users)
    const winnersMap = new Map<string, RealGameWinnerEntry>();
    (locked.roundWinners || []).forEach((w) => {
      if (w && w.userId && w.winnings > 0) {
        winnersMap.set(w.userId, w);
      }
    });
    if (payout > 0 && user?.id) {
      winnersMap.set(user.id, {
        userId: user.id,
        name: user.name || 'Player',
        avatar: user.avatar || '',
        winnings: payout,
      });
    }
    const finalRoundWinners = Array.from(winnersMap.values()).sort(
      (a, b) => b.winnings - a.winnings
    );
    setRoundWinners(finalRoundWinners);
    setRoundEarnings(payout);
    playSfx('success');

    // 2) Hold stationary on the winning animal card for 1.4 seconds BEFORE popping up the Round Result modal
    if (podiumDelayTimerRef.current) clearTimeout(podiumDelayTimerRef.current);
    podiumDelayTimerRef.current = setTimeout(() => {
      if (!isOpenRef.current) return;
      if (payout > 0) {
        playSfx('win');
        confetti({
          particleCount: 120,
          spread: 90,
          origin: { y: 0.5 },
        });
      }
      setShowPodium(true);
    }, 1400);

    if (nextRoundTimerRef.current) clearTimeout(nextRoundTimerRef.current);
    nextRoundTimerRef.current = setTimeout(() => {
      if (!isOpenRef.current) return;
      currentRoundIdRef.current = getSharedRoomRoundId(roomIdRef.current, 'diamond_hunt', 30000);
      setShowPodium(false);
      betsRef.current = {};
      setBets({});
      setWinningIndex(null);
      setRoundWinners([]);
      setRoundEarnings(0);
      setGameState('betting');
      setTimeLeft(25);
      randomizeHotBadges();
      applyAutoBetsForNewRound();
    }, 5900);
  };

  const placeBet = (animalId: number) => {
    if (timeLeft <= 5 || gameState !== 'betting') {
      showToast('Betting is closed for this round (Last 5s fast spin)!', 'info');
      return;
    }

    void runExclusiveWalletAction(
      `diamond-hunt:bet:${animalId}`,
      () => {
        if (playableBalance < selectedChip) {
          showToast('Insufficient Diamonds in wallet! Recharge to continue.', 'error');
          return;
        }

        const ok = spendCoins(selectedChip, 'Diamond Hunt Bet');
        if (!ok) return;
        playSfx('click');

        const updated = {
          ...betsRef.current,
          [animalId]: (betsRef.current[animalId] || 0) + selectedChip,
        };
        betsRef.current = updated;
        lastRoundBetsRef.current = updated;
        setBets(updated);

        void submitSharedRoundBet({
          roomId: roomIdRef.current,
          gameId: 'diamond_hunt',
          roundId: currentRoundIdRef.current,
          userId: user?.id,
          userName: user?.name,
          userAvatar: user?.avatar,
          betsDelta: { [String(animalId)]: selectedChip },
        });
      },
      { cooldownMs: 120 }
    );
  };

  const handleToggleAutoBet = () => {
    playSfx('click');
    const nextState = !isAutoBet;
    setIsAutoBet(nextState);
    if (nextState) {
      if (Object.keys(bets).length > 0) {
        lastRoundBetsRef.current = { ...bets };
        showToast('Auto-bet ON: Current animal bets will repeat every round.', 'success');
      } else if (Object.keys(lastRoundBetsRef.current).length > 0) {
        showToast('Auto-bet ON: Previous round bets will repeat next round.', 'success');
      } else {
        showToast('Auto-bet armed! Tap any animal to repeat it automatically.', 'info');
      }
    } else {
      showToast('Auto-bet turned OFF.', 'info');
    }
  };

  if (!isOpen) return null;

  // Minimized compact floating pill in matching purple arcade theme
  if (isMinimized) {
    const minimizedPill = (
      <div className="fixed bottom-24 right-4 z-[998] animate-bounce pointer-events-auto">
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="bg-gradient-to-r from-[#4c1d95] via-[#6d28d9] to-[#4c1d95] text-white px-3.5 py-2 rounded-2xl shadow-[0_8px_24px_rgba(76,29,149,0.55)] border-2 border-[#fde047] flex items-center space-x-2.5 cursor-pointer hover:scale-105 transition"
        >
          <DiamondGemIcon size={18} />
          <div className="text-left">
            <div className="text-[11px] font-black tracking-tight text-white">Diamond Hunt</div>
            <div className={`text-[10px] font-bold tabular-nums ${timeLeft <= 5 ? 'text-amber-300 animate-pulse' : 'text-purple-200'}`}>
              ⏱ {timeLeft}s Left (Open)
            </div>
          </div>
          <Maximize2 className="w-3.5 h-3.5 text-[#fde047]" />
        </button>
      </div>
    );
    return typeof document !== 'undefined' ? createPortal(minimizedPill, document.body) : minimizedPill;
  }

  const totalBetAmount = Object.values(bets).reduce((a, b) => a + b, 0);
  const isBettingLocked = timeLeft <= 5 || gameState !== 'betting';

  const modalContent = (
    <div
      className="fixed inset-0 z-[999] isolate flex items-center justify-center p-2.5 bg-slate-950/60 backdrop-blur-[2px] select-none animate-in fade-in pointer-events-auto"
      onClick={onClose}
    >
      {/* Fixed 1901:2144 Cabinet Frame Anchored Directly to /assets/aistudio/1796723217743_70de12b7.png */}
      <div
        className="relative rounded-2xl overflow-hidden shadow-[0_24px_60px_rgba(15,5,40,0.85)]"
        style={{
          width: 'min(96vw, 412px, calc(89vh * 1901 / 2144))',
          aspectRatio: '1901 / 2144',
          background: 'linear-gradient(180deg, #3b0764 0%, #581c87 48%, #1e1b4b 100%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Exact Provided Arcade Background Image */}
        <SafeAssetImage
          src="/assets/aistudio/WhatsApp_Image_2026-12-11_at_20.02.56_4b18421c.jpeg"
          fallbackGradient="linear-gradient(180deg, #3b0764 0%, #581c87 48%, #1e1b4b 100%)"
          alt=""
          className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
          draggable={false}
        />

        {/* =====================================================================
            TOP DARK STRIP (0% - 11.4%): Title Emblem + Active Bet Summary
           ===================================================================== */}
        <div
          className="absolute left-0 right-0 flex items-center justify-between px-3.5"
          style={{ top: '0%', height: '11.3%' }}
        >
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-b from-[#a855f7] to-[#5b21b6] border border-[#e9d5ff]/50 flex items-center justify-center shadow-md">
              <DiamondGemIcon size={18} />
            </div>
            <div>
              <h2 className="text-[13px] font-black tracking-wide text-white leading-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
                DIAMOND HUNT
              </h2>
              <span className="text-[9px] font-bold text-purple-200/85 block leading-none">
                Animal Arena • 1:5 to 1:45
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-1.5">
            {totalBetAmount > 0 && (
              <div className="px-2 py-0.5 rounded-full bg-purple-950/90 border border-amber-300/60 flex items-center space-x-1 shadow-sm">
                <span className="text-[9px] font-bold text-amber-200">Bet:</span>
                <span className="text-[10px] font-black text-[#fde047] tabular-nums">{totalBetAmount.toLocaleString()}</span>
                <DiamondGemIcon size={11} />
              </div>
            )}
            <div className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[9px] font-bold text-purple-100">
              {isBettingLocked ? 'Spinning' : 'Bet Open'}
            </div>
          </div>
        </div>

        {/* =====================================================================
            HEADER BAR (12.2% - 20.0%): Move Left | Remaining Center | 4 Icons Right
           ===================================================================== */}
        {/* Left Pill Button (Minimize/Move) */}
        <button
          type="button"
          onClick={() => {
            playSfx('click');
            setIsMinimized(true);
          }}
          title="Collapse to Floating Bar"
          className="absolute flex items-center justify-start pl-1.5 cursor-pointer group"
          style={{ left: '2.8%', top: '13.0%', width: '18.6%', height: '5.6%' }}
        >
          <span className="w-6 h-6 rounded-full bg-white/25 border border-white/30 flex items-center justify-center text-white shadow-inner group-hover:scale-105 group-hover:bg-white/35 transition">
            <Move className="w-3.5 h-3.5" />
          </span>
        </button>

        {/* Center Trapezoid Countdown */}
        <div
          className="absolute flex flex-col items-center justify-center pointer-events-none"
          style={{ left: '34.5%', top: '12.3%', width: '31%', height: '7.4%' }}
        >
          <span className="text-[10px] font-semibold text-white/95 leading-none tracking-tight drop-shadow-sm">
            Remaining
          </span>
          <span
            className={`text-[18px] font-black tabular-nums leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)] ${
              timeLeft <= 5 ? 'text-[#fde047] animate-pulse scale-110' : 'text-white'
            }`}
          >
            {timeLeft}
          </span>
        </div>

        {/* Right Pill: 4 Circular Control Icons (Sound, Minimize, Help ?, Close X) */}
        <div
          className="absolute flex items-center justify-between px-1"
          style={{ left: '69.8%', top: '13.0%', width: '27.6%', height: '5.6%' }}
        >
          <button
            type="button"
            onClick={() => setIsSoundMuted((prev) => !prev)}
            title={isSoundMuted ? 'Unmute Sound' : 'Mute Sound'}
            className="relative w-6 h-6 rounded-full bg-white/25 border border-white/30 flex items-center justify-center text-white hover:bg-white/40 transition cursor-pointer"
          >
            <Music className="w-3.5 h-3.5" />
            {isSoundMuted && (
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 border border-white flex items-center justify-center text-[7px] font-black leading-none">
                /
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playSfx('click');
              setIsMinimized(true);
            }}
            title="Minimize Game"
            className="w-6 h-6 rounded-full bg-white/25 border border-white/30 flex items-center justify-center text-white hover:bg-white/40 transition cursor-pointer"
          >
            <Minimize2 className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => {
              playSfx('click');
              setShowRulesModal(true);
            }}
            title="How to Play"
            className="w-6 h-6 rounded-full bg-white/25 border border-white/30 flex items-center justify-center text-white hover:bg-white/40 transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            title="Close Game"
            className="w-6 h-6 rounded-full bg-white/25 border border-white/30 flex items-center justify-center text-white hover:bg-rose-500/80 transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* =====================================================================
            SUB-HEADER ROW (23.0% - 28.6%): Trophy | Balance + Today | History + Menu
           ===================================================================== */}
        {/* Left Trophy Square Button */}
        <button
          type="button"
          onClick={() => {
            playSfx('click');
            setShowDailyLeaderboard(true);
          }}
          title="Daily Winner Rankings"
          className="absolute flex items-center justify-center text-white/95 hover:scale-105 transition cursor-pointer"
          style={{ left: '2.3%', top: '23.0%', width: '6.2%', height: '5.6%' }}
        >
          <Trophy className="w-3.5 h-3.5 drop-shadow" />
        </button>

        {/* Wallet Balance Section */}
        <div
          className="absolute flex items-center justify-start pl-1.5 space-x-1 overflow-hidden"
          style={{ left: '10.0%', top: '23.1%', width: '19.8%', height: '5.5%' }}
        >
          <DiamondGemIcon size={14} />
          <span className="text-[11px] font-black text-white tabular-nums truncate drop-shadow-sm">
            {playableBalance.toLocaleString()}
          </span>
        </div>

        {/* Lavender '+' Recharge Square Button */}
        <button
          type="button"
          onClick={() => {
            playSfx('click');
            if (onOpenRecharge) {
              onOpenRecharge();
            } else {
              onClose();
              setCurrentScreen('wallet');
            }
          }}
          title="Recharge Diamonds"
          className="absolute flex items-center justify-center text-white hover:scale-110 transition cursor-pointer"
          style={{ left: '29.8%', top: '23.1%', width: '5.3%', height: '5.5%' }}
        >
          <Plus className="w-3.5 h-3.5 stroke-[3]" />
        </button>

        {/* Today Win Display */}
        <div
          className="absolute flex flex-col items-center justify-center px-1 overflow-hidden"
          style={{ left: '35.2%', top: '23.1%', width: '18.9%', height: '5.5%' }}
        >
          <span className="text-[8px] font-semibold text-purple-200 leading-none">Today</span>
          <span className="text-[10px] font-black text-white tabular-nums leading-tight truncate max-w-full">
            +{todayWin.toLocaleString()}
          </span>
        </div>

        {/* Recent 5 Winning Animals Ticker */}
        <div
          className="absolute flex items-center justify-around px-1"
          style={{ left: '55.8%', top: '23.1%', width: '37.2%', height: '5.5%' }}
        >
          {history.slice(0, 5).map((hId, i) => (
            <div
              key={`${hId}-${i}`}
              className={`flex-1 flex items-center justify-center h-4/5 ${
                i < 4 ? 'border-r border-white/15' : ''
              }`}
            >
              <TransparentAnimalIcon
                src={DIAMOND_ANIMALS[hId]?.image || ''}
                alt={DIAMOND_ANIMALS[hId]?.name || 'animal'}
                className="w-5 h-5 object-contain drop-shadow-sm"
              />
            </div>
          ))}
        </div>

        {/* Right Lavender Menu/Leaderboard Button */}
        <button
          type="button"
          onClick={() => {
            playSfx('click');
            setShowDailyLeaderboard(true);
          }}
          title="View Leaderboard & History"
          className="absolute flex items-center justify-center text-white hover:scale-110 transition cursor-pointer"
          style={{ left: '93.0%', top: '23.1%', width: '5.1%', height: '5.5%' }}
        >
          <Menu className="w-3.5 h-3.5 stroke-[2.6]" />
        </button>

        {/* Floating Golden DAILY Treasure Chest Badge (Top-Right of Board Rim) */}
        <button
          type="button"
          onClick={() => {
            playSfx('click');
            setShowDailyLeaderboard(true);
          }}
          title="Daily Winner Rewards"
          className="absolute z-20 flex flex-col items-center cursor-pointer hover:scale-105 transition"
          style={{ right: '1.6%', top: '29.0%' }}
        >
          <TreasureChestIcon />
          <span className="-mt-1.5 px-1.5 py-[1px] rounded text-[9px] font-black tracking-wider text-[#fde047] bg-[#2e1065]/90 border border-amber-400/50 shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
            DAILY
          </span>
        </button>

        {/* =====================================================================
            CENTRAL NEON STAGE (35.8% - 81.4%): Instructions + 4x2 Animal Grid
           ===================================================================== */}
        <div
          className="absolute flex flex-col justify-between min-h-0"
          style={{ left: '5.2%', right: '5.2%', top: '36.4%', bottom: '20.2%' }}
        >
          {/* Instruction Row */}
          <div className="shrink-0 flex items-center justify-center space-x-5 pt-0.5 pb-1">
            {gameState === 'result' && winningIndex !== null ? (
              <span className="text-[11px] font-black text-[#fde047] tracking-wide animate-bounce drop-shadow">
                🏆 {DIAMOND_ANIMALS[winningIndex]?.name} Won ({DIAMOND_ANIMALS[winningIndex]?.ratioText})!
              </span>
            ) : isBettingLocked ? (
              <span className="text-[11px] font-black text-[#fde047] tracking-wide animate-pulse drop-shadow">
                ⚡ Fast Spin Active — Betting Locked ({timeLeft}s)
              </span>
            ) : (
              <>
                <span className="text-[11px] font-bold text-white/95 drop-shadow-sm">
                  <span className="font-black text-white">1.</span> Select amount
                </span>
                <span className="text-[11px] font-bold text-white/95 drop-shadow-sm">
                  <span className="font-black text-white">2.</span> Select animal
                </span>
              </>
            )}
          </div>

          {/* 4x2 Grid of 8 Animal Cards (Strictly Locked Inside Neon Frame) */}
          <div className="grid grid-cols-4 grid-rows-2 gap-x-2 gap-y-2 flex-1 min-h-0 w-full">
            {DIAMOND_ANIMALS.map((item, idx) => {
              const isCurrentHighlight = currentIndex === idx;
              const isWinner = gameState === 'result' && winningIndex === idx;
              const myBet = bets[item.id] || 0;
              const activeHot = hotMap[item.id];

              const isHighlighted = isWinner || isCurrentHighlight;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => placeBet(item.id)}
                  disabled={isBettingLocked}
                  className={`relative h-full w-full min-h-0 rounded-[10px] flex flex-col items-center justify-between pt-1 pb-0.5 px-1 transition-all duration-100 cursor-pointer ${
                    isWinner
                      ? 'border-2 border-[#fef08a] scale-[1.06] z-30'
                      : isCurrentHighlight
                      ? 'border-2 border-[#fef08a] scale-[1.02] z-10'
                      : 'border border-[#2e1065]/95 hover:brightness-110'
                  }`}
                  style={
                    isHighlighted
                      ? {
                          background:
                            'linear-gradient(180deg, rgba(168,85,247,0.82) 0%, rgba(107,33,168,0.88) 55%, rgba(59,7,100,0.92) 100%)',
                          boxShadow: isWinner
                            ? '0 0 24px rgba(253,224,71,1), 0 0 8px rgba(254,249,195,0.98), inset 0 2px 2px rgba(255,255,255,0.85), inset 0 0 14px rgba(253,224,71,0.75)'
                            : '0 0 15px rgba(253,224,71,0.9), 0 0 4px rgba(254,249,195,0.9), inset 0 2px 2px rgba(255,255,255,0.72), inset 0 0 10px rgba(253,224,71,0.5)',
                        }
                      : {
                          background:
                            'linear-gradient(180deg, rgba(167,139,250,0.42) 0%, rgba(109,40,217,0.54) 48%, rgba(59,7,100,0.8) 100%)',
                          boxShadow:
                            'inset 0 2px 1px rgba(243,232,255,0.68), inset 2px 0 2px rgba(216,180,254,0.38), inset -2px 0 2px rgba(46,16,101,0.6), inset 0 -3px 5px rgba(28,7,68,0.85), 0 4px 10px rgba(10,2,28,0.65)',
                        }
                  }
                >
                  {/* 3D Chiseled Inner Bevel Rim */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-[3px] rounded-[7px] ${
                      isHighlighted ? 'border-[1.5px] border-[#fef08a]/85' : 'border border-[#d8b4fe]/40'
                    }`}
                    style={
                      isHighlighted
                        ? {
                            background: 'radial-gradient(circle at 50% 44%, rgba(254,240,138,0.22) 0%, transparent 72%)',
                            boxShadow: 'inset 0 0 8px rgba(254,240,138,0.5)',
                          }
                        : {
                            background: 'radial-gradient(circle at 50% 44%, rgba(196,181,253,0.24) 0%, transparent 72%)',
                            boxShadow:
                              'inset 0 1px 2px rgba(255,255,255,0.4), inset 0 -2px 4px rgba(30,7,70,0.72), 0 1px 0 rgba(255,255,255,0.12)',
                          }
                    }
                  />

                  {/* Winner Crown Banner or Orange Hot1-Hot4 Ribbon Badge */}
                  {isWinner ? (
                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-gradient-to-r from-[#fde047] via-[#f59e0b] to-[#fde047] text-[#1e0b36] text-[8px] font-black px-2 py-[1.5px] rounded-full shadow-[0_0_10px_rgba(253,224,71,0.9)] border border-white tracking-tight z-30 whitespace-nowrap animate-bounce">
                      🏆 WINNER
                    </span>
                  ) : activeHot ? (
                    <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 bg-gradient-to-b from-[#fbbf24] to-[#ea580c] text-white text-[8px] font-black px-2 py-[1px] rounded-full shadow-md border border-[#fef08a]/60 tracking-tight z-20 whitespace-nowrap">
                      {activeHot}
                    </span>
                  ) : null}

                  {/* Active Placed Bet Badge */}
                  {myBet > 0 && (
                    <span className="absolute top-0.5 right-0.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-[11px] sm:text-[12px] leading-none font-black px-2 py-1 rounded-full shadow-[0_2px_8px_rgba(16,185,129,0.75)] border-[1.5px] border-white/90 z-30 tabular-nums flex items-center gap-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                      <span>{myBet >= 1000 ? `${(myBet / 1000).toFixed(myBet % 1000 === 0 ? 0 : 1)}k` : myBet}</span>
                      <span className="text-[10px] sm:text-[11px] leading-none">💎</span>
                    </span>
                  )}

                  {/* Full-Fit Animal Graphic Strictly Contained Inside Beveled Square Box */}
                  <div className="relative z-10 flex-1 w-full min-h-0 overflow-hidden flex items-center justify-center">
                    <TransparentAnimalIcon
                      src={item.image}
                      alt={item.name}
                      className={`w-full h-full object-contain ${item.imageScale} drop-shadow-[0_3px_5px_rgba(0,0,0,0.58)]`}
                    />
                  </div>

                  {/* Chamfered Purple Multiplier Ribbon (• 1:5 •) Anchored on Bottom Bevel */}
                  <div
                    className="relative z-20 -mb-[3px] w-[92%] py-[2.5px] flex items-center justify-center space-x-1 bg-gradient-to-b from-[#c88bff] via-[#9345ff] to-[#6d28d9] border border-[#f3e8ff]/55 text-white shrink-0"
                    style={{
                      clipPath: 'polygon(8% 0%, 92% 0%, 100% 50%, 92% 100%, 8% 100%, 0% 50%)',
                      boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.6), 0 2px 4px rgba(15,5,40,0.6)',
                    }}
                  >
                    <span className="w-1 h-1 rounded-full bg-white/85" />
                    <span className="text-[10px] font-black tracking-tight tabular-nums leading-none drop-shadow-xs">
                      {item.ratioText}
                    </span>
                    <span className="w-1 h-1 rounded-full bg-white/85" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* =====================================================================
            BOTTOM BAR (86.4% - 97.8%): Auto Button + 4 Diamond Chip Pills
           ===================================================================== */}
        {/* Auto Bet Button (Slot 1) */}
        <button
          type="button"
          onClick={handleToggleAutoBet}
          title={isAutoBet ? 'Disable Auto Bet' : 'Enable Auto Repeat Bet'}
          className={`absolute flex flex-col items-center justify-center rounded-full font-black transition-all cursor-pointer border-2 ${
            isAutoBet
              ? 'bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#d97706] text-white border-[#fef08a] shadow-[0_0_14px_rgba(253,224,71,0.85)] scale-105'
              : 'bg-gradient-to-b from-[#7dd3fc] via-[#38bdf8] to-[#0284c7] text-[#082f49] border-[#e0f2fe]/80 shadow-[0_3px_8px_rgba(2,132,199,0.55)] hover:brightness-105'
          }`}
          style={{ left: '2.4%', top: '87.6%', width: '11.4%', height: '8.9%' }}
        >
          <span className="text-[11px] font-black tracking-tight leading-none">Auto</span>
          {isAutoBet && (
            <span className="text-[7px] font-extrabold uppercase tracking-wider leading-none mt-0.5">ON</span>
          )}
        </button>

        {/* 3 Standard Recessed Chip Slots: 10, 500, 5000 */}
        {[
          { chip: DIAMOND_CHIPS[0], left: '17.2%', cluster: false },
          { chip: DIAMOND_CHIPS[1], left: '38.2%', cluster: false },
          { chip: DIAMOND_CHIPS[2], left: '59.2%', cluster: true },
        ].map(({ chip, left, cluster }) => {
          const isSelected = selectedChip === chip;
          return (
            <button
              key={chip}
              type="button"
              disabled={isBettingLocked}
              onClick={() => {
                playSfx('click');
                setSelectedChip(chip);
              }}
              className={`absolute rounded-full flex items-center justify-center space-x-1 px-1 transition-all cursor-pointer border-2 ${
                isSelected
                  ? 'bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#d97706] border-[#fef08a] shadow-[0_0_14px_rgba(250,204,21,0.85)] scale-105 z-10'
                  : 'bg-gradient-to-b from-[#7dd3fc] via-[#38bdf8] to-[#0284c7] border-[#bae6fd]/80 shadow-[0_3px_8px_rgba(2,132,199,0.5)] hover:brightness-105'
              } ${isBettingLocked ? 'opacity-65 cursor-not-allowed' : ''}`}
              style={{ left, top: '89.1%', width: '17.4%', height: '7.4%' }}
            >
              <DiamondGemIcon cluster={cluster} size={13} />
              <span className="text-[12px] font-black text-white tabular-nums tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">
                {chip}
              </span>
            </button>
          );
        })}

        {/* Slot 4: Customise Diamond Bet Button (Replaces static 100 chip) */}
        {(() => {
          const isCustomSelected =
            selectedChip === customChip ||
            (selectedChip !== 10 && selectedChip !== 500 && selectedChip !== 5000);
          return (
            <button
              type="button"
              disabled={isBettingLocked}
              onClick={() => {
                playSfx('click');
                setSelectedChip(customChip);
                setCustomInputText(String(customChip));
                setIsCustomModalOpen(true);
              }}
              title="Customise Diamond Bet"
              className={`absolute rounded-full flex flex-col items-center justify-center transition-all cursor-pointer border-2 px-1 ${
                isCustomSelected
                  ? 'bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#d97706] border-[#fef08a] shadow-[0_0_14px_rgba(250,204,21,0.85)] scale-105 z-10'
                  : 'bg-gradient-to-b from-[#7dd3fc] via-[#38bdf8] to-[#0284c7] border-[#bae6fd]/80 shadow-[0_3px_8px_rgba(2,132,199,0.5)] hover:brightness-105'
              } ${isBettingLocked ? 'opacity-65 cursor-not-allowed' : ''}`}
              style={{ left: '80.2%', top: '89.1%', width: '17.4%', height: '7.4%' }}
            >
              <div className="flex items-center gap-0.5 leading-none">
                <Sliders className="w-2.5 h-2.5 text-white/90 drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]" />
                <span className="text-[7.5px] font-black uppercase tracking-tight text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
                  Custom
                </span>
              </div>
              <div className="flex items-center gap-0.5 mt-0.5 leading-none">
                <DiamondGemIcon size={10} />
                <span className="text-[11px] font-black text-white tabular-nums tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                  {customChip >= 1000000
                    ? `${(customChip / 1000000).toFixed(customChip % 1000000 === 0 ? 0 : 1)}M`
                    : customChip >= 10000
                    ? `${(customChip / 1000).toFixed(0)}k`
                    : customChip}
                </span>
              </div>
            </button>
          );
        })()}

        {/* =====================================================================
            TOP 1, 2, 3 WINNER PODIUM OVERLAY
           ===================================================================== */}
        {renderWinnerPodiumModal(
          showPodium,
          roundEarnings,
          winningIndex !== null ? DIAMOND_ANIMALS[winningIndex] : null,
          roundWinners,
          user?.id
        )}

        {/* =====================================================================
            DAILY WINNER LEADERBOARD RANKING MODAL
           ===================================================================== */}
        {renderDailyLeaderboardModal(
          showDailyLeaderboard,
          () => setShowDailyLeaderboard(false),
          dailyWinners,
          user?.id
        )}

        {/* =====================================================================
            GAME RULES HELP MODAL
           ===================================================================== */}
        {renderRulesModal(showRulesModal, () => setShowRulesModal(false))}

        {/* =====================================================================
            CUSTOM DIAMOND BET MODAL
           ===================================================================== */}
        {renderCustomBetModal(
          isCustomModalOpen,
          () => setIsCustomModalOpen(false),
          user?.coins ?? 0,
          customChip,
          customInputText,
          setCustomInputText,
          (amount) => {
            playSfx('click');
            setCustomChip(amount);
            setSelectedChip(amount);
            try {
              localStorage.setItem('diamond_hunt_custom_chip', String(amount));
            } catch {}
            setIsCustomModalOpen(false);
            showToast(`Custom bet set to 💎 ${amount.toLocaleString()}!`, 'success');
          },
          onOpenRecharge
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

function renderWinnerPodiumModal(
  show: boolean,
  earnings: number,
  winnerItem: AnimalBetItem | null,
  roundWinners: RealGameWinnerEntry[],
  currentUserId?: string
) {
  if (!show) return null;

  const top1 = roundWinners[0] || null;
  const top2 = roundWinners[1] || null;
  const top3 = roundWinners[2] || null;

  return (
    <div className="absolute inset-0 z-90 bg-[#1a0b38]/95 backdrop-blur-md p-4 flex flex-col items-center justify-center text-center space-y-3 animate-in fade-in zoom-in-95 text-white">
      <div className="absolute top-3 right-3">
        <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#f59e0b] to-[#fbbf24] text-[#1e0b36] font-black text-[10px] animate-pulse shadow-md">
          🎉 WINNER 🎉
        </span>
      </div>

      <div className="space-y-0.5">
        <h4 className="text-xs font-black text-[#fde047] tracking-wider uppercase">
          {earnings > 0 ? 'Congrats! Rewards Added!' : 'Round Result'}
        </h4>
        <div className="text-2xl font-black text-white flex items-center justify-center space-x-1.5 tabular-nums">
          <span>{earnings > 0 ? '🎁' : '✨'}</span>
          <span className="text-[#fde047]">
            {earnings > 0 ? `+${earnings.toLocaleString()}` : 'Next Round Soon'}
          </span>
          {earnings > 0 && <DiamondGemIcon size={18} />}
        </div>
      </div>

      {winnerItem && (
        <div className="flex items-center space-x-2.5 bg-purple-900/70 px-3.5 py-2 rounded-2xl border border-amber-400/50 shadow-md">
          <img src={winnerItem.image} alt={winnerItem.name} className="w-9 h-9 object-contain" referrerPolicy="no-referrer" />
          <div className="text-left">
            <span className="text-xs font-black text-white block">{winnerItem.name} Won!</span>
            <span className="text-[10px] text-[#fde047] font-bold">{winnerItem.ratioText} Multiplier Payout</span>
          </div>
        </div>
      )}

      {/* Real-Time Top 1, 2, 3 Round Winners Podium (No Fake Users) */}
      {roundWinners.length > 0 ? (
        <div className="w-full flex items-end justify-center space-x-4 pt-3">
          {/* Rank 2 (Only if a real 2nd winner exists in this round) */}
          {top2 && (
            <div className="flex flex-col items-center space-y-0.5 max-w-[82px]">
              <div className="relative">
                <Crown className="w-4 h-4 text-slate-300 absolute -top-3.5 left-1/2 -translate-x-1/2 drop-shadow" />
                {top2.avatar ? (
                  <img
                    src={top2.avatar}
                    alt={top2.name}
                    className="w-10 h-10 rounded-full object-cover border-2 border-slate-300 shadow"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-purple-700 border-2 border-slate-300 flex items-center justify-center font-black text-xs text-white">
                    {top2.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
              </div>
              <span className="text-[9px] font-bold text-purple-100 truncate max-w-full">
                {top2.userId === currentUserId ? `${top2.name} (You)` : top2.name}
              </span>
              <span className="text-[9px] font-black text-sky-300 tabular-nums">
                +{top2.winnings.toLocaleString()}💎
              </span>
            </div>
          )}

          {/* Rank 1 */}
          {top1 && (
            <div className="flex flex-col items-center space-y-0.5 -translate-y-2 max-w-[110px]">
              <div className="relative">
                <Crown className="w-6 h-6 text-[#fde047] absolute -top-4.5 left-1/2 -translate-x-1/2 drop-shadow-md animate-bounce" />
                {top1.avatar ? (
                  <img
                    src={top1.avatar}
                    alt={top1.name}
                    className="w-14 h-14 rounded-full object-cover border-3 border-[#fde047] shadow-[0_0_16px_rgba(253,224,71,0.6)]"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-purple-700 border-3 border-[#fde047] shadow-[0_0_16px_rgba(253,224,71,0.6)] flex items-center justify-center font-black text-base text-white">
                    {top1.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
              </div>
              <span className="text-[11px] font-black text-white truncate max-w-full">
                {top1.userId === currentUserId ? `${top1.name} (You)` : top1.name}
              </span>
              <span className="text-[10px] font-black text-[#fde047] tabular-nums">
                +{top1.winnings.toLocaleString()}💎
              </span>
            </div>
          )}

          {/* Rank 3 (Only if a real 3rd winner exists in this round) */}
          {top3 && (
            <div className="flex flex-col items-center space-y-0.5 max-w-[82px]">
              <div className="relative">
                <Crown className="w-4 h-4 text-amber-500 absolute -top-3.5 left-1/2 -translate-x-1/2 drop-shadow" />
                {top3.avatar ? (
                  <img
                    src={top3.avatar}
                    alt={top3.name}
                    className="w-10 h-10 rounded-full object-cover border-2 border-amber-500 shadow"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-purple-700 border-2 border-amber-500 flex items-center justify-center font-black text-xs text-white">
                    {top3.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
              </div>
              <span className="text-[9px] font-bold text-purple-100 truncate max-w-full">
                {top3.userId === currentUserId ? `${top3.name} (You)` : top3.name}
              </span>
              <span className="text-[9px] font-black text-sky-300 tabular-nums">
                +{top3.winnings.toLocaleString()}💎
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="px-4 py-2.5 rounded-2xl bg-purple-950/75 border border-purple-400/25 text-center">
          <p className="text-[11px] font-bold text-purple-200">
            No player won on {winnerItem?.name || 'this animal'} in this round
          </p>
        </div>
      )}
    </div>
  );
}

function renderDailyLeaderboardModal(
  show: boolean,
  onClose: () => void,
  dailyWinners: RealGameWinnerEntry[],
  currentUserId?: string
) {
  if (!show) return null;

  return (
    <div className="absolute inset-0 z-95 bg-[#1a0b38]/96 backdrop-blur-md p-4 flex flex-col justify-between text-white animate-in fade-in zoom-in-95">
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-purple-400/30">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-full bg-amber-400/20 border border-amber-300/50 flex items-center justify-center text-[#fde047]">
            <Trophy className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-black text-white tracking-wide">Daily Winner Leaderboard</h3>
            <p className="text-[9px] text-purple-200 font-medium">Aaj ke real-time Diamond Winners</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-full bg-white/15 border border-white/25 flex items-center justify-center text-white hover:bg-white/25 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Real Winners List Scrollable */}
      <div className="flex-1 overflow-y-auto space-y-1.5 py-2.5 pr-1">
        {dailyWinners.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-1.5 text-purple-200/80">
            <Trophy className="w-8 h-8 text-amber-300/50" />
            <p className="text-xs font-bold text-white">No winners recorded today yet</p>
            <p className="text-[10px] text-purple-200">
              Win a round in Diamond Hunt to appear on today&apos;s real-time leaderboard!
            </p>
          </div>
        ) : (
          dailyWinners.map((winner, index) => {
            const rank = index + 1;
            const isTop1 = rank === 1;
            const isTop2 = rank === 2;
            const isTop3 = rank === 3;
            const isMe = winner.userId === currentUserId;

            return (
              <div
                key={winner.userId}
                className={`flex items-center justify-between p-2 rounded-2xl border ${
                  isTop1
                    ? 'bg-gradient-to-r from-amber-500/25 via-purple-800/70 to-purple-900/70 border-amber-400/60 shadow-sm'
                    : isTop2
                    ? 'bg-purple-800/55 border-slate-300/40'
                    : isTop3
                    ? 'bg-purple-800/55 border-amber-500/40'
                    : 'bg-purple-900/45 border-purple-400/25'
                }`}
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center font-black text-[11px] shrink-0 ${
                      isTop1
                        ? 'bg-[#fde047] text-[#1e0b36] shadow-xs'
                        : isTop2
                        ? 'bg-slate-300 text-slate-900'
                        : isTop3
                        ? 'bg-amber-600 text-white'
                        : 'bg-purple-700 text-purple-100'
                    }`}
                  >
                    {rank}
                  </div>

                  {winner.avatar ? (
                    <img
                      src={winner.avatar}
                      alt={winner.name}
                      className="w-8 h-8 rounded-full object-cover border border-purple-300/40 shadow-xs shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-purple-700 border border-purple-300/40 flex items-center justify-center font-black text-xs text-white shrink-0">
                      {winner.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <span className="text-[11px] font-black text-white block truncate">
                      {isMe ? `${winner.name} (You)` : winner.name}
                    </span>
                    <span className="text-[8px] text-purple-200 font-medium">
                      {rank === 1 ? '👑 Champion' : `Rank #${rank}`}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="flex items-center space-x-1 justify-end">
                    <span className="text-[11px] font-black text-[#fde047] tabular-nums">
                      +{winner.winnings.toLocaleString()}
                    </span>
                    <DiamondGemIcon size={12} />
                  </div>
                  <span className="text-[7px] text-emerald-300 font-bold">Paid Out</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer info */}
      <div className="pt-2 border-t border-purple-400/30 text-center">
        <span className="text-[9px] text-purple-200">Leaderboard resets daily at 12:00 AM IST.</span>
      </div>
    </div>
  );
}

function renderRulesModal(show: boolean, onClose: () => void) {
  if (!show) return null;

  return (
    <div className="absolute inset-0 z-95 bg-[#1a0b38]/96 backdrop-blur-md p-4 flex flex-col justify-between text-white animate-in fade-in zoom-in-95">
      <div className="flex items-center justify-between pb-2.5 border-b border-purple-400/30">
        <div className="flex items-center space-x-2">
          <HelpCircle className="w-4 h-4 text-[#fde047]" />
          <h3 className="text-xs font-black tracking-wide">Diamond Hunt Rules</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-full bg-white/15 border border-white/25 flex items-center justify-center text-white hover:bg-white/25 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2.5 py-3 text-[11px] text-purple-100 leading-relaxed">
        <div className="bg-purple-900/50 border border-purple-400/25 rounded-xl p-2.5">
          <p className="font-black text-[#fde047] mb-0.5">1. Select Amount &amp; Animal</p>
          <p>Bottom chips (10, 500, 5000) ya Customise button se apni manpasand diamond bet select karein aur kisi bhi animal card pe tap karke bet lagayein.</p>
        </div>
        <div className="bg-purple-900/50 border border-purple-400/25 rounded-xl p-2.5">
          <p className="font-black text-[#fde047] mb-0.5">2. Multipliers (1:5 se 1:45)</p>
          <p>Rabbit, Cat, Dog, Sheep par 5x milta hai. Dolphin 10x, Panda 15x, Eagle 25x aur Lion jeetne par 45x Diamonds milte hain.</p>
        </div>
        <div className="bg-purple-900/50 border border-purple-400/25 rounded-xl p-2.5">
          <p className="font-black text-[#fde047] mb-0.5">3. Countdown &amp; Auto Repeat</p>
          <p>Har round 25s ka hota hai (last 5s fast spin lockdown). Auto button se aapke pichle bets har naye round me khud lag jayenge.</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="w-full py-2 rounded-xl bg-gradient-to-r from-[#f59e0b] to-[#fbbf24] text-[#1e0b36] font-black text-xs cursor-pointer hover:brightness-105 transition"
      >
        Got It
      </button>
    </div>
  );
}

function renderCustomBetModal(
  show: boolean,
  onClose: () => void,
  userDiamonds: number,
  currentValue: number,
  inputText: string,
  setInputText: (val: string) => void,
  onConfirm: (amount: number) => void,
  onOpenRecharge?: () => void
) {
  if (!show) return null;

  const parsedAmount = parseInt(inputText, 10);
  const isValidNumber = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const effectiveAmount = isValidNumber ? parsedAmount : 0;
  const exceedsBalance = effectiveAmount > userDiamonds;

  const handleQuickPreset = (val: number) => {
    setInputText(String(val));
  };

  const handleAdd = (delta: number) => {
    const cur = parseInt(inputText, 10);
    const base = Number.isFinite(cur) && cur > 0 ? cur : 0;
    setInputText(String(base + delta));
  };

  const handleMax = () => {
    if (userDiamonds > 0) {
      setInputText(String(userDiamonds));
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidNumber) return;
    onConfirm(effectiveAmount);
  };

  return (
    <div className="absolute inset-0 z-95 bg-[#140728]/95 backdrop-blur-md p-4 flex flex-col justify-between text-white animate-in fade-in zoom-in-95">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-purple-400/30">
        <div className="flex items-center space-x-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#38bdf8] to-[#0284c7] flex items-center justify-center shadow-md">
            <Sliders className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-xs font-black tracking-wide text-white">Custom Diamond Bet</h3>
            <p className="text-[9.5px] text-purple-200">Apne hisab se diamond bet amount set karein</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 rounded-full bg-white/15 border border-white/25 flex items-center justify-center text-white hover:bg-white/25 cursor-pointer transition"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto space-y-3 py-2.5 min-h-0 no-scrollbar">
        {/* Wallet Balance Indicator */}
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-purple-900/50 border border-purple-400/30 shadow-inner">
          <div className="flex items-center space-x-1.5">
            <DiamondGemIcon size={14} />
            <span className="text-[11px] text-purple-200 font-semibold">Available Diamonds:</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-xs font-black text-[#fde047] tabular-nums">
              {userDiamonds.toLocaleString()}
            </span>
            {onOpenRecharge && (
              <button
                type="button"
                onClick={onOpenRecharge}
                className="px-2 py-0.5 rounded-md bg-gradient-to-r from-[#10b981] to-[#059669] text-white text-[9.5px] font-black active:scale-95 transition cursor-pointer"
              >
                + Add
              </button>
            )}
          </div>
        </div>

        {/* Input Card */}
        <form onSubmit={handleFormSubmit} className="space-y-2">
          <label className="block text-[10.5px] font-bold text-purple-200">
            Enter Bet Amount (Min 💎 1):
          </label>
          <div className="relative flex items-center">
            <div className="absolute left-3 pointer-events-none flex items-center">
              <DiamondGemIcon size={16} />
            </div>
            <input
              type="number"
              min="1"
              max="10000000"
              step="1"
              value={inputText}
              onChange={(e) => {
                const val = e.target.value.replace(/[^0-9]/g, '');
                setInputText(val);
              }}
              placeholder="e.g. 100, 250, 1000"
              autoFocus
              className="w-full bg-[#200940] border-2 border-purple-400/50 focus:border-[#fde047] rounded-xl pl-9 pr-10 py-2.5 text-base font-black text-white tabular-nums outline-none transition shadow-inner placeholder:text-purple-300/40"
            />
            {inputText && (
              <button
                type="button"
                onClick={() => setInputText('')}
                className="absolute right-2.5 w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-purple-200 hover:text-white transition"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Validation Notice */}
          {exceedsBalance ? (
            <p className="text-[10px] text-rose-300 font-bold flex items-center gap-1">
              <span>⚠️</span> Bet amount exceeds your current wallet balance ({userDiamonds.toLocaleString()}).
            </p>
          ) : !isValidNumber && inputText !== '' ? (
            <p className="text-[10px] text-amber-300 font-semibold">
              Please enter a valid amount of at least 1 Diamond.
            </p>
          ) : null}
        </form>

        {/* Quick Presets */}
        <div>
          <span className="text-[10px] font-extrabold text-purple-300 block mb-1.5 uppercase tracking-wider">
            Quick Select
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {[20, 50, 100, 200, 250, 500, 1000, 2500].map((preset) => {
              const isActive = parsedAmount === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleQuickPreset(preset)}
                  className={`py-1.5 px-1 rounded-lg text-[11px] font-black border transition cursor-pointer flex items-center justify-center gap-0.5 tabular-nums ${
                    isActive
                      ? 'bg-gradient-to-r from-[#fde047] to-[#f59e0b] text-[#140728] border-[#fef08a] shadow-sm scale-102'
                      : 'bg-purple-900/60 hover:bg-purple-800/80 text-white border-purple-400/30'
                  }`}
                >
                  <DiamondGemIcon size={10} />
                  <span>{preset >= 1000 ? `${preset / 1000}k` : preset}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Increments */}
        <div>
          <span className="text-[10px] font-extrabold text-purple-300 block mb-1.5 uppercase tracking-wider">
            Quick Add
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {[10, 50, 100, 500, 1000].map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => handleAdd(delta)}
                className="flex-1 min-w-[50px] py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[10.5px] font-black text-purple-100 hover:text-white transition cursor-pointer"
              >
                +{delta}
              </button>
            ))}
            <button
              type="button"
              onClick={handleMax}
              className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#ec4899] to-[#8b5cf6] text-[10.5px] font-black text-white hover:brightness-105 transition cursor-pointer"
            >
              MAX
            </button>
          </div>
        </div>
      </div>

      {/* Footer Controls */}
      <div className="pt-2 border-t border-purple-400/30 flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-bold text-purple-200 transition cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!isValidNumber}
          onClick={() => {
            if (isValidNumber) {
              onConfirm(effectiveAmount);
            }
          }}
          className={`flex-2 py-2.5 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-md ${
            isValidNumber
              ? 'bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#f59e0b] text-[#140728] hover:brightness-105 active:scale-98'
              : 'bg-purple-950/60 text-purple-400/60 border border-purple-500/20 cursor-not-allowed'
          }`}
        >
          <Check className="w-3.5 h-3.5 stroke-[3]" />
          <span>Confirm Bet {effectiveAmount > 0 ? `(💎 ${effectiveAmount.toLocaleString()})` : ''}</span>
        </button>
      </div>
    </div>
  );
}
