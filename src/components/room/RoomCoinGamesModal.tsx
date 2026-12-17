import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Sparkles,
  Gem,
  Trophy,
  Dices,
  RotateCcw,
  Info,
  ChevronRight,
  Flame,
  Volume2,
  VolumeX,
  Plus,
  Crown,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { AnimalSafariGame } from './games/AnimalSafariGame';
import { RocketCrashGame } from './games/RocketCrashGame';
import { DiamondHuntGameModal } from './DiamondHuntGameModal';
import { CrazyZooSlotGame } from './games/CrazyZooSlotGame';
import { ChatzoModuleGuard, SafeAssetImage } from '../../utils/chatzoStabilityGuard';
import { runExclusiveWalletAction } from '../../utils/chatzoWalletSync';

interface RoomCoinGamesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialGameTab?: GameTab;
  onOpenRecharge?: () => void;
}

type GameTab = 'crazy_zoo' | 'animal' | 'rocket' | 'diamond_hunt' | 'slots' | 'dice' | 'wheel' | 'cards';

// Slot Symbols Configuration
interface SlotSymbol {
  id: string;
  emoji: string;
  name: string;
  threeMatchMultiplier: number;
  twoMatchMultiplier: number;
  color: string;
}

const SLOT_SYMBOLS: SlotSymbol[] = [
  { id: 'cherry', emoji: '🍒', name: 'Cherry', threeMatchMultiplier: 2, twoMatchMultiplier: 1.2, color: 'text-rose-600' },
  { id: 'lemon', emoji: '🍋', name: 'Lemon', threeMatchMultiplier: 3, twoMatchMultiplier: 1.5, color: 'text-amber-600' },
  { id: 'grape', emoji: '🍇', name: 'Grape', threeMatchMultiplier: 5, twoMatchMultiplier: 2, color: 'text-purple-600' },
  { id: 'bell', emoji: '🔔', name: 'Bell', threeMatchMultiplier: 10, twoMatchMultiplier: 3, color: 'text-amber-700' },
  { id: 'diamond', emoji: '💎', name: 'Diamond', threeMatchMultiplier: 25, twoMatchMultiplier: 5, color: 'text-cyan-600' },
  { id: 'crown', emoji: '👑', name: 'Crown', threeMatchMultiplier: 50, twoMatchMultiplier: 10, color: 'text-amber-600' },
  { id: 'jackpot7', emoji: '7️⃣', name: 'Lucky 7', threeMatchMultiplier: 100, twoMatchMultiplier: 15, color: 'text-rose-600' },
];

// Wheel Segments Configuration
interface WheelSegment {
  multiplier: number;
  label: string;
  color: string;
  probabilityWeight: number;
}

const WHEEL_SEGMENTS: WheelSegment[] = [
  { multiplier: 0, label: '0x', color: '#334155', probabilityWeight: 20 },
  { multiplier: 1.5, label: '1.5x', color: '#0284c7', probabilityWeight: 22 },
  { multiplier: 2, label: '2x', color: '#16a34a', probabilityWeight: 18 },
  { multiplier: 0, label: '0x', color: '#1e293b', probabilityWeight: 15 },
  { multiplier: 3, label: '3x', color: '#9333ea', probabilityWeight: 12 },
  { multiplier: 5, label: '5x', color: '#ea580c', probabilityWeight: 6 },
  { multiplier: 0, label: '0x', color: '#334155', probabilityWeight: 15 },
  { multiplier: 10, label: '10x', color: '#e11d48', probabilityWeight: 4 },
  { multiplier: 2, label: '2x', color: '#10b981', probabilityWeight: 16 },
  { multiplier: 20, label: '20x', color: '#d97706', probabilityWeight: 2 },
  { multiplier: 0, label: '0x', color: '#1e293b', probabilityWeight: 15 },
  { multiplier: 50, label: '50x 👑', color: '#f59e0b', probabilityWeight: 1 },
];

const BET_PRESETS = [100, 500, 1000, 5000, 10000, 25000];

// Simulated Live Recent Room Winners
const RECENT_WINNERS = [
  { user: 'Aarav Kumar', game: 'Fortune Slots', amount: 15000, multiplier: '10x' },
  { user: 'Priya Patel', game: 'Lucky Dice', amount: 30000, multiplier: '30x Triple' },
  { user: 'Sameer Khan', game: 'Mega Wheel', amount: 20000, multiplier: '20x' },
  { user: 'Zoya Star', game: 'Mystery Cards', amount: 25000, multiplier: '25x' },
  { user: 'Rohan Sharma', game: 'Fortune Slots', amount: 50000, multiplier: '50x Crown' },
];

export const RoomCoinGamesModal: React.FC<RoomCoinGamesModalProps> = ({
  isOpen,
  onClose,
  initialGameTab = 'animal',
  onOpenRecharge,
}) => {
  const { user, spendCoins, awardGameWin, sendRoomMessage, showToast, setCurrentScreen } = useApp();
  const playableBalance = user.diamonds || 0;

  const [activeTab, setActiveTab] = useState<GameTab>(initialGameTab || 'animal');
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const intervalsRef = useRef<ReturnType<typeof setInterval>[]>([]);
  const isMountedRef = useRef<boolean>(true);

  const registerTimeout = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      if (!isMountedRef.current) return;
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  };

  const registerInterval = (fn: () => void, ms: number) => {
    const id = setInterval(() => {
      if (!isMountedRef.current) return;
      fn();
    }, ms);
    intervalsRef.current.push(id);
    return id;
  };

  const clearAllTimers = () => {
    timersRef.current.forEach((t) => clearTimeout(t));
    intervalsRef.current.forEach((i) => clearInterval(i));
    timersRef.current = [];
    intervalsRef.current = [];
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearAllTimers();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      clearAllTimers();
      setIsPlaying(false);
      setIsDiceRolling(false);
      setIsWheelSpinning(false);
      setSpinningReelIndices([false, false, false]);
      return;
    }
    if (initialGameTab) {
      setActiveTab(initialGameTab);
    }
  }, [isOpen, initialGameTab]);
  const [betAmount, setBetAmount] = useState<number>(500);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [lastWinAmount, setLastWinAmount] = useState<number | null>(null);
  const [lastMultiplier, setLastMultiplier] = useState<string | null>(null);
  const [soundMuted, setSoundMuted] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen || !showRules) return;
    const handleCloseRules = (e: Event) => {
      setShowRules(false);
      e.preventDefault();
    };
    window.addEventListener('chatzo-close-top-modal', handleCloseRules);
    return () => window.removeEventListener('chatzo-close-top-modal', handleCloseRules);
  }, [isOpen, showRules]);

  // 1. Slots Game State
  const [reels, setReels] = useState<[SlotSymbol, SlotSymbol, SlotSymbol]>([
    SLOT_SYMBOLS[0],
    SLOT_SYMBOLS[1],
    SLOT_SYMBOLS[2],
  ]);
  const [spinningReelIndices, setSpinningReelIndices] = useState<boolean[]>([false, false, false]);

  // 2. Lucky Dice Game State
  type DiceBetType = 'low' | 'high' | 'triple' | 'num1' | 'num2' | 'num3' | 'num4' | 'num5' | 'num6';
  const [diceBetType, setDiceBetType] = useState<DiceBetType>('high');
  const [diceResults, setDiceResults] = useState<[number, number, number]>([4, 5, 6]);
  const [isDiceRolling, setIsDiceRolling] = useState<boolean>(false);

  // 3. Mega Wheel Game State
  const [wheelRotation, setWheelRotation] = useState<number>(0);
  const [isWheelSpinning, setIsWheelSpinning] = useState<boolean>(false);

  // 4. Mystery Cards Game State
  interface MysteryCard {
    id: number;
    multiplier: number;
    revealed: boolean;
    isPicked: boolean;
  }
  const [mysteryCards, setMysteryCards] = useState<MysteryCard[]>([
    { id: 1, multiplier: 2, revealed: false, isPicked: false },
    { id: 2, multiplier: 5, revealed: false, isPicked: false },
    { id: 3, multiplier: 1.5, revealed: false, isPicked: false },
    { id: 4, multiplier: 15, revealed: false, isPicked: false },
  ]);
  const [cardsRoundActive, setCardsRoundActive] = useState<boolean>(false);

  // Audio helper using Web Audio API for custom arcade sounds
  const playArcadeTone = (type: 'tick' | 'dice' | 'win' | 'jackpot' | 'card') => {
    if (soundMuted) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      if (type === 'tick') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(650, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.05);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.06);
      } else if (type === 'dice') {
        for (let i = 0; i < 4; i++) {
          const t = ctx.currentTime + i * 0.06;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(280 + Math.random() * 120, t);
          gain.gain.setValueAtTime(0.1, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.06);
        }
      } else if (type === 'card') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.16);
      }
    } catch {
      // Audio sandbox safe
    }
  };

  // Trigger celebratory confetti on big wins
  const triggerWinCelebration = (amount: number, multiplierStr: string, gameName: string) => {
    soundEngine.playCoinWin();
    try {
      confetti({
        particleCount: Math.min(100, Math.max(30, amount / 100)),
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#ffd700', '#f59e0b', '#ec4899', '#a855f7', '#10b981'],
      });
    } catch {}

    setLastWinAmount(amount);
    setLastMultiplier(multiplierStr);

    // If win is high, announce to room chat for community celebration
    if (amount >= 2000) {
      sendRoomMessage(
        `🎉 [LUCKY DIAMOND GAMES] @${user.name} just won +${amount.toLocaleString()} 💎 Diamonds (${multiplierStr}) in ${gameName}! 🎰🔥`
      );
    }
  };

  // ==========================================
  // GAME 1: 🎰 FORTUNE LUCKY SLOTS
  // ==========================================
  const handleSpinSlots = () => {
    if (isPlaying) return;
    void runExclusiveWalletAction(
      'arcade:slots-spin',
      () => {
        if (isPlaying) return;
        if (playableBalance < betAmount) {
          soundEngine.playError();
          showToast(`Need ${betAmount.toLocaleString()} Diamonds to spin! Tap (+) to recharge.`, 'error');
          return;
        }

        const success = spendCoins(betAmount, `🎰 Bet in Fortune Lucky Slots`);
        if (!success) return;

        soundEngine.playClick();
        setIsPlaying(true);
        setLastWinAmount(null);
        setLastMultiplier(null);
        setSpinningReelIndices([true, true, true]);

    // Fast cycling animation for visual suspense
    const interval = registerInterval(() => {
      playArcadeTone('tick');
      setReels([
        SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
        SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
        SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)],
      ]);
    }, 90);

    // Determine final outcome
    const rand = Math.random();
    let finalReels: [SlotSymbol, SlotSymbol, SlotSymbol];

    if (rand < 0.03) {
      // 3% chance for Lucky 7 Jackpot (100x)
      finalReels = [SLOT_SYMBOLS[6], SLOT_SYMBOLS[6], SLOT_SYMBOLS[6]];
    } else if (rand < 0.08) {
      // 5% chance for Crown (50x)
      finalReels = [SLOT_SYMBOLS[5], SLOT_SYMBOLS[5], SLOT_SYMBOLS[5]];
    } else if (rand < 0.16) {
      // 8% chance for Diamond (25x)
      finalReels = [SLOT_SYMBOLS[4], SLOT_SYMBOLS[4], SLOT_SYMBOLS[4]];
    } else if (rand < 0.28) {
      // 12% chance for Bell or Grape (5x - 10x)
      const sym = rand < 0.22 ? SLOT_SYMBOLS[3] : SLOT_SYMBOLS[2];
      finalReels = [sym, sym, sym];
    } else if (rand < 0.50) {
      // 22% chance for 2 matching symbols (1.2x - 5x)
      const matchSym = SLOT_SYMBOLS[Math.floor(Math.random() * (SLOT_SYMBOLS.length - 2))];
      const otherSym = SLOT_SYMBOLS.find((s) => s.id !== matchSym.id) || SLOT_SYMBOLS[0];
      finalReels = [matchSym, matchSym, otherSym];
    } else {
      // Miss
      const s1 = SLOT_SYMBOLS[Math.floor(Math.random() * 4)];
      const s2 = SLOT_SYMBOLS[4 + Math.floor(Math.random() * 2)];
      const s3 = SLOT_SYMBOLS[(s1 === s2 ? 1 : 0)];
      finalReels = [s1, s2, s3];
    }

    // Stop reel 1 at 900ms
    registerTimeout(() => {
      setSpinningReelIndices([false, true, true]);
      setReels((prev) => [finalReels[0], prev[1], prev[2]]);
      playArcadeTone('tick');
    }, 900);

    // Stop reel 2 at 1400ms
    registerTimeout(() => {
      setSpinningReelIndices([false, false, true]);
      setReels((prev) => [finalReels[0], finalReels[1], prev[2]]);
      playArcadeTone('tick');
    }, 1400);

    // Stop reel 3 & compute win at 1900ms
    registerTimeout(() => {
      clearInterval(interval);
      setSpinningReelIndices([false, false, false]);
      setReels(finalReels);
      setIsPlaying(false);

      const [r1, r2, r3] = finalReels;
      let wonCoins = 0;
      let multStr = '';

      if (r1.id === r2.id && r2.id === r3.id) {
        // Triple Match
        wonCoins = Math.floor(betAmount * r1.threeMatchMultiplier);
        multStr = `${r1.threeMatchMultiplier}x ${r1.name.toUpperCase()} TRIPLE!`;
      } else if (r1.id === r2.id || r2.id === r3.id || r1.id === r3.id) {
        // Two Match
        const matchSym = r1.id === r2.id ? r1 : r3;
        wonCoins = Math.floor(betAmount * matchSym.twoMatchMultiplier);
        multStr = `${matchSym.twoMatchMultiplier}x Pair`;
      }

      if (wonCoins > 0) {
        awardGameWin(wonCoins, 'Fortune Lucky Slots');
        triggerWinCelebration(wonCoins, multStr, 'Fortune Lucky Slots');
      } else {
        soundEngine.playClick();
        setLastWinAmount(0);
        setLastMultiplier('No match! Try again!');
      }
    }, 1900);
      },
      { cooldownMs: 220 }
    );
  };

  // ==========================================
  // GAME 2: 🎲 LUCKY DICE ARENA
  // ==========================================
  const handleRollDice = () => {
    if (isPlaying || isDiceRolling) return;
    if (playableBalance < betAmount) {
      soundEngine.playError();
      showToast(`Need ${betAmount.toLocaleString()} Diamonds to roll dice!`, 'error');
      return;
    }

    const success = spendCoins(betAmount, `🎲 Bet in Lucky Dice Arena`);
    if (!success) return;

    soundEngine.playClick();
    setIsPlaying(true);
    setIsDiceRolling(true);
    setLastWinAmount(null);
    setLastMultiplier(null);

    // Shake and roll sound
    playArcadeTone('dice');
    const rollInterval = registerInterval(() => {
      setDiceResults([
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ]);
    }, 80);

    registerTimeout(() => {
      clearInterval(rollInterval);
      setIsDiceRolling(false);
      setIsPlaying(false);

      // Roll final dice
      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      const d3 = Math.floor(Math.random() * 6) + 1;
      const finalDice: [number, number, number] = [d1, d2, d3];
      setDiceResults(finalDice);

      const sum = d1 + d2 + d3;
      const isTriple = d1 === d2 && d2 === d3;

      let won = false;
      let multiplier = 0;
      let title = '';

      if (diceBetType === 'low') {
        // Low: 3-10, except triple
        if (sum >= 3 && sum <= 10 && !isTriple) {
          won = true;
          multiplier = 2;
          title = `2x Low (Sum ${sum})`;
        }
      } else if (diceBetType === 'high') {
        // High: 11-18, except triple
        if (sum >= 11 && sum <= 18 && !isTriple) {
          won = true;
          multiplier = 2;
          title = `2x High (Sum ${sum})`;
        }
      } else if (diceBetType === 'triple') {
        // Any Triple
        if (isTriple) {
          won = true;
          multiplier = 30;
          title = `30x MEGA TRIPLE (${d1}-${d2}-${d3})!`;
        }
      } else if (diceBetType.startsWith('num')) {
        // Specific Number bet (1 to 6)
        const targetNum = parseInt(diceBetType.replace('num', ''), 10);
        const matches = finalDice.filter((d) => d === targetNum).length;
        if (matches === 1) {
          won = true;
          multiplier = 2;
          title = `2x Single ${targetNum}`;
        } else if (matches === 2) {
          won = true;
          multiplier = 4;
          title = `4x Double ${targetNum}`;
        } else if (matches === 3) {
          won = true;
          multiplier = 12;
          title = `12x Triple ${targetNum}`;
        }
      }

      if (won) {
        const prize = Math.floor(betAmount * multiplier);
        awardGameWin(prize, 'Lucky Dice Arena');
        triggerWinCelebration(prize, title, 'Lucky Dice Arena');
      } else {
        soundEngine.playClick();
        setLastWinAmount(0);
        setLastMultiplier(`Sum ${sum} - Better luck next roll!`);
      }
    }, 1300);
  };

  // ==========================================
  // GAME 3: 🎡 MEGA WHEEL OF FORTUNE
  // ==========================================
  const handleSpinWheel = () => {
    if (isPlaying || isWheelSpinning) return;
    if (playableBalance < betAmount) {
      soundEngine.playError();
      showToast(`Need ${betAmount.toLocaleString()} Diamonds to spin the Wheel!`, 'error');
      return;
    }

    const success = spendCoins(betAmount, `🎡 Bet in Mega Wheel of Fortune`);
    if (!success) return;

    soundEngine.playClick();
    setIsPlaying(true);
    setIsWheelSpinning(true);
    setLastWinAmount(null);
    setLastMultiplier(null);

    // Pick target segment based on weights
    const totalWeight = WHEEL_SEGMENTS.reduce((sum, s) => sum + s.probabilityWeight, 0);
    let randomWeight = Math.random() * totalWeight;
    let selectedIndex = 0;
    for (let i = 0; i < WHEEL_SEGMENTS.length; i++) {
      if (randomWeight < WHEEL_SEGMENTS[i].probabilityWeight) {
        selectedIndex = i;
        break;
      }
      randomWeight -= WHEEL_SEGMENTS[i].probabilityWeight;
    }

    const segmentAngle = 360 / WHEEL_SEGMENTS.length;
    // Calculate final angle (extra 5 to 7 full rotations + target offset)
    const extraRotations = (5 + Math.floor(Math.random() * 2)) * 360;
    // Segment at top pointer (270 deg or 0 deg offset)
    const targetOffset = 360 - (selectedIndex * segmentAngle + segmentAngle / 2);
    const finalRotation = wheelRotation + extraRotations + targetOffset;

    setWheelRotation(finalRotation);

    // Sound ticking while spinning
    const tickInterval = registerInterval(() => {
      playArcadeTone('tick');
    }, 150);

    registerTimeout(() => {
      clearInterval(tickInterval);
      setIsWheelSpinning(false);
      setIsPlaying(false);

      const seg = WHEEL_SEGMENTS[selectedIndex];
      if (seg.multiplier > 0) {
        const prize = Math.floor(betAmount * seg.multiplier);
        awardGameWin(prize, 'Mega Wheel');
        triggerWinCelebration(prize, `${seg.label} Multiplier!`, 'Mega Wheel');
      } else {
        soundEngine.playClick();
        setLastWinAmount(0);
        setLastMultiplier('0x - Spin again to win big!');
      }
    }, 3800);
  };

  // ==========================================
  // GAME 4: 🃏 LUCKY MYSTERY CARDS
  // ==========================================
  const startCardsRound = () => {
    if (isPlaying) return;
    if (playableBalance < betAmount) {
      soundEngine.playError();
      showToast(`Need ${betAmount.toLocaleString()} Diamonds to play Cards!`, 'error');
      return;
    }

    const success = spendCoins(betAmount, `🃏 Bet in Mystery Cards`);
    if (!success) return;

    soundEngine.playClick();
    setIsPlaying(true);
    setLastWinAmount(null);
    setLastMultiplier(null);

    // Shuffle multipliers: one jackpot (10x-25x), one solid (3x-5x), one medium (1.5x-2x), one low (0.5x)
    const multipliersPool = [0.5, 1.5, 3, 10];
    const jackpotBoost = Math.random() < 0.25 ? 25 : 15;
    multipliersPool[3] = jackpotBoost;

    // Shuffle pool
    const shuffled = [...multipliersPool].sort(() => Math.random() - 0.5);

    setMysteryCards([
      { id: 1, multiplier: shuffled[0], revealed: false, isPicked: false },
      { id: 2, multiplier: shuffled[1], revealed: false, isPicked: false },
      { id: 3, multiplier: shuffled[2], revealed: false, isPicked: false },
      { id: 4, multiplier: shuffled[3], revealed: false, isPicked: false },
    ]);
    setCardsRoundActive(true);
    showToast('Pick any 1 Card to reveal your prize! 🃏✨', 'info');
  };

  const handlePickCard = (cardId: number) => {
    if (!cardsRoundActive) return;

    playArcadeTone('card');
    setCardsRoundActive(false);

    // Reveal picked card first
    setMysteryCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, revealed: true, isPicked: true } : c))
    );

    const picked = mysteryCards.find((c) => c.id === cardId);
    if (!picked) return;

    const prize = Math.floor(betAmount * picked.multiplier);

    // Reveal the rest of cards after 600ms
    registerTimeout(() => {
      setMysteryCards((prev) => prev.map((c) => ({ ...c, revealed: true })));
      setIsPlaying(false);

      if (prize > 0) {
        awardGameWin(prize, 'Mystery Cards');
        triggerWinCelebration(prize, `${picked.multiplier}x Multiplier!`, 'Mystery Cards');
      } else {
        setLastWinAmount(0);
        setLastMultiplier('Tough luck! Try next round!');
      }
    }, 600);
  };

  if (!isOpen) return null;

  if (activeTab === 'crazy_zoo') {
    return (
      <ChatzoModuleGuard moduleName="Crazy Zoo" onClose={onClose}>
        <CrazyZooSlotGame
          isOpen={true}
          soundMuted={soundMuted}
          onClose={onClose}
          onToggleSound={() => setSoundMuted((prev) => !prev)}
          onOpenRecharge={() => {
            onClose();
            if (onOpenRecharge) onOpenRecharge();
            else setCurrentScreen('wallet');
          }}
        />
      </ChatzoModuleGuard>
    );
  }

  if (activeTab === 'diamond_hunt') {
    return (
      <ChatzoModuleGuard moduleName="Diamond Hunt" onClose={onClose}>
        <DiamondHuntGameModal
          isOpen={true}
          onClose={onClose}
          onOpenRecharge={() => {
            onClose();
            if (onOpenRecharge) onOpenRecharge();
            else setCurrentScreen('wallet');
          }}
        />
      </ChatzoModuleGuard>
    );
  }

  if (activeTab === 'animal') {
    const animalModal = (
      <AnimatePresence>
        <div className="fixed inset-0 z-[999] isolate flex items-end sm:items-center justify-center p-0 sm:p-4 pointer-events-auto">
          {/* Translucent scrim so the Party Room seats & live chat stay cleanly behind the game sheet */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
          />

          {/* Full-Bleed Golden Savanna Bottom Sheet Container */}
          <motion.div
            initial={{ y: '100%', opacity: 0.7 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative w-full sm:max-w-[430px] rounded-t-[26px] sm:rounded-[26px] border-t border-x sm:border border-[#F7D786]/65 shadow-[0_-12px_40px_rgba(0,0,0,0.6)] overflow-y-auto no-scrollbar max-h-[88vh] z-10"
          >
            <ChatzoModuleGuard moduleName="Animal Safari" fallbackMode="inline" onClose={onClose}>
              <AnimalSafariGame
                soundMuted={soundMuted}
                onClose={onClose}
                onToggleSound={() => setSoundMuted((prev) => !prev)}
                onOpenRecharge={() => {
                  if (onOpenRecharge) {
                    onClose();
                    onOpenRecharge();
                  } else {
                    onClose();
                    setCurrentScreen('wallet');
                  }
                }}
                onOpenOtherGames={() => setActiveTab('crazy_zoo')}
              />
            </ChatzoModuleGuard>
          </motion.div>
        </div>
      </AnimatePresence>
    );

    return typeof document !== 'undefined' ? createPortal(animalModal, document.body) : animalModal;
  }

  const arcadeModal = (
    <AnimatePresence>
      <div className="fixed inset-0 z-[999] isolate flex items-end sm:items-center justify-center p-0 sm:p-4 pointer-events-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            if (!isPlaying) onClose();
          }}
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-md"
        />

        {/* Modal Window Container */}
        <motion.div
          initial={{ y: '100%', opacity: 0.5 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 26, stiffness: 260 }}
          className="relative w-full sm:max-w-md bg-white border-t sm:border border-[#E2E8F0] rounded-t-3xl sm:rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] overflow-hidden flex flex-col max-h-[92vh] z-10"
        >
          {/* Top Header Glow Bar */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-amber-400" />

          {/* Modal Header */}
          <div className="px-4 py-3 flex items-center justify-between border-b border-[#E2E8F0] bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF]">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
                <Dices className="w-4 h-4 text-white stroke-[2.5]" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                  <span className="text-[#0F172A]">
                    CHATZO DIAMOND ARCADE
                  </span>
                  <span className="px-1.5 py-0.2 rounded-full text-[9px] font-black bg-rose-500 text-white tracking-wider animate-pulse">
                    LIVE
                  </span>
                </h3>
                <p className="text-[10px] text-[#64748B]">Win huge diamond multipliers in chatroom games</p>
              </div>
            </div>

            <div className="flex items-center space-x-1.5">
              {/* Rules Button */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowRules((prev) => !prev);
                }}
                className={`p-1.5 rounded-full border transition cursor-pointer ${
                  showRules
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-transparent shadow-sm'
                    : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
                title="Payout Rules"
              >
                <Info className="w-4 h-4" />
              </button>

              {/* Sound Toggle */}
              <button
                type="button"
                onClick={() => {
                  setSoundMuted((prev) => !prev);
                  soundEngine.playClick();
                }}
                className="p-1.5 rounded-full bg-white border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC] transition cursor-pointer"
                title={soundMuted ? 'Unmute Sound' : 'Mute Sound'}
              >
                {soundMuted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4 text-[#10B981]" />}
              </button>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => {
                  if (!isPlaying) onClose();
                }}
                disabled={isPlaying}
                className="p-1.5 rounded-full bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* User Wallet Balance & Quick Recharge Strip */}
          <div className="px-4 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="text-[11px] text-[#64748B] font-medium">Wallet:</span>
              <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200">
                <span className="text-xs">💎</span>
                <span className="text-xs font-black text-[#D97706] tracking-wide tabular-nums">
                  {playableBalance.toLocaleString()}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                if (onOpenRecharge) {
                  onClose();
                  onOpenRecharge();
                } else {
                  onClose();
                  setCurrentScreen('wallet');
                }
              }}
              className="px-2.5 py-1 rounded-full bg-gradient-to-r from-[#F59E0B] to-amber-500 hover:brightness-105 text-white text-[11px] font-black flex items-center space-x-1 shadow-sm transition cursor-pointer active:scale-95"
              title="Recharge Real Diamonds"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              <span>Recharge</span>
            </button>
          </div>

          {/* Recent Winners Marquee Ticker */}
          <div className="px-3 py-1 bg-amber-50/70 border-b border-amber-100 overflow-hidden whitespace-nowrap flex items-center space-x-2">
            <Flame className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 animate-bounce" />
            <div className="text-[10px] text-[#92400E] font-medium animate-pulse flex items-center space-x-4">
              <span>🎉 {RECENT_WINNERS[0].user} won +{RECENT_WINNERS[0].amount.toLocaleString()} ({RECENT_WINNERS[0].multiplier}) in {RECENT_WINNERS[0].game}!</span>
              <span>•</span>
              <span>🔥 {RECENT_WINNERS[1].user} won +{RECENT_WINNERS[1].amount.toLocaleString()} in {RECENT_WINNERS[1].game}!</span>
            </div>
          </div>

          {/* Game Tabs Selector */}
          <div className="flex items-center space-x-1.5 p-2 bg-white border-b border-[#E2E8F0] overflow-x-auto no-scrollbar">
            {[
              { id: 'crazy_zoo', label: 'Crazy Zoo', iconSrc: '/assets/games/crazy_zoo_icon.png', fallback: '🐾', sub: 'Slots & Cowboy' },
              { id: 'diamond_hunt', label: 'Diamond Hunt', iconSrc: '/assets/games/diamond_hunt_icon.png', fallback: '💎', sub: 'Up to 45x Arena' },
              { id: 'animal', label: 'Animal Safari', iconSrc: '/assets/games/animal_safari_icon.png', fallback: '🦁', sub: 'Countdown 15x' },
              { id: 'rocket', label: 'Rocket Crash', iconSrc: '/assets/games/rocket_crash_icon.png', fallback: '🚀', sub: 'Cashout 50x' },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  disabled={isPlaying}
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveTab(tab.id as GameTab);
                    setLastWinAmount(null);
                    setLastMultiplier(null);
                  }}
                  className={`py-1.5 px-2.5 rounded-xl text-left transition flex items-center gap-2 cursor-pointer shrink-0 relative ${
                    isActive
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] border border-transparent text-white shadow-md shadow-indigo-500/20'
                      : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] hover:bg-[#EEF2FF]'
                  } ${isPlaying ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <SafeAssetImage
                    src={tab.iconSrc}
                    fallbackGradient="linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)"
                    alt={tab.label}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-lg object-cover shrink-0 ring-1 ring-[#E2E8F0]"
                  />
                  <div className="flex flex-col leading-tight">
                    <span className="text-[11px] font-black whitespace-nowrap">{tab.label}</span>
                    <span className={`text-[9px] font-semibold whitespace-nowrap ${isActive ? 'text-indigo-100' : 'text-[#64748B]'}`}>{tab.sub}</span>
                  </div>
                  {isActive && (
                    <motion.div
                      layoutId="activeTabGlow"
                      className="absolute inset-0 rounded-xl border border-indigo-300/60 pointer-events-none"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Main Game Stage Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F8FAFC]">
            {/* Rules Overlay Sheet */}
            <AnimatePresence>
              {showRules && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="p-3 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm text-xs text-[#1E293B] space-y-2 mb-2"
                >
                  <div className="flex items-center justify-between font-black text-[#6366F1]">
                    <span className="flex items-center space-x-1">
                      <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
                      <span>{activeTab.toUpperCase()} PAYTABLE & RULES</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowRules(false)}
                      className="text-[#64748B] hover:text-[#0F172A]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {activeTab === 'rocket' && (
                    <div className="space-y-1 text-[10px]">
                      <div>• <b>Turbo Rocket Crash</b>: Place bet during countdown, rocket launches and multiplier rises.</div>
                      <div>• <b>Cash Out</b>: Tap CASH OUT before the rocket crashes to lock in your winnings!</div>
                    </div>
                  )}
                  {activeTab === 'slots' && (
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <div>7️⃣ Lucky 7: 100x Triple / 15x Pair</div>
                      <div>👑 Royal Crown: 50x Triple / 10x Pair</div>
                      <div>💎 Diamond: 25x Triple / 5x Pair</div>
                      <div>🔔 Golden Bell: 10x Triple / 3x Pair</div>
                      <div>🍇 Grape: 5x Triple / 2x Pair</div>
                      <div>🍋 Lemon: 3x / 🍒 Cherry: 2x</div>
                    </div>
                  )}
                  {activeTab === 'dice' && (
                    <div className="space-y-1 text-[10px]">
                      <div>• <b>High (11-18)</b>: 2x Payout (excludes triples)</div>
                      <div>• <b>Low (3-10)</b>: 2x Payout (excludes triples)</div>
                      <div>• <b>Any Triple (1-1-1 to 6-6-6)</b>: 30x Jackpot Payout!</div>
                      <div>• <b>Single Number (1-6)</b>: 1 Match = 2x, 2 Matches = 4x, 3 Matches = 12x</div>
                    </div>
                  )}
                  {activeTab === 'wheel' && (
                    <div className="text-[10px]">
                      Spin the 12-segment wheel for instant multipliers up to <b>50x GRAND JACKPOT</b>!
                    </div>
                  )}
                  {activeTab === 'cards' && (
                    <div className="text-[10px]">
                      Pick 1 out of 4 golden mystery cards to reveal hidden multipliers from <b>1.5x up to 25x</b>!
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* TAB 0B: 🚀 TURBO ROCKET CRASH (AUTO-COUNTDOWN) */}
            {activeTab === 'rocket' && (
              <RocketCrashGame soundMuted={soundMuted} />
            )}

            {/* TAB 1: FORTUNE LUCKY SLOTS */}
            {activeTab === 'slots' && (
              <div className="flex flex-col items-center space-y-4">
                {/* 3D-styled Slot Machine Cabinet */}
                <div className="w-full rounded-2xl bg-gradient-to-b from-[#EEF2FF] via-white to-[#F5F3FF] p-3 border-2 border-amber-300 shadow-[0_4px_20px_rgba(15,23,42,0.08)] relative">
                  {/* Top Marquee */}
                  <div className="text-center py-1 bg-amber-50 rounded-lg border border-amber-200 mb-3 flex items-center justify-center space-x-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#F59E0B] animate-spin" />
                    <span className="text-xs font-black tracking-widest text-[#D97706] uppercase">
                      ⭐ 777 LUCKY JACKPOT ⭐
                    </span>
                    <Sparkles className="w-3.5 h-3.5 text-[#F59E0B] animate-spin" />
                  </div>

                  {/* 3 Slot Reels */}
                  <div className="grid grid-cols-3 gap-2 bg-[#F8FAFC] p-3 rounded-xl border border-[#E2E8F0] relative overflow-hidden">
                    {/* Payline indicator line */}
                    <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent pointer-events-none z-10 opacity-80" />

                    {reels.map((symbol, idx) => {
                      const isSpinning = spinningReelIndices[idx];
                      return (
                        <div
                          key={idx}
                          className="h-24 rounded-lg bg-white border border-[#E2E8F0] flex flex-col items-center justify-center shadow-sm relative overflow-hidden group"
                        >
                          <motion.div
                            key={symbol.id + idx + (isSpinning ? '-spin' : '')}
                            animate={
                              isSpinning
                                ? { y: [-20, 20, -20] }
                                : { scale: [1.2, 1], y: 0 }
                            }
                            transition={{
                              repeat: isSpinning ? Infinity : 0,
                              duration: 0.15,
                            }}
                            className="flex flex-col items-center"
                          >
                            <span className="text-4xl select-none">
                              {symbol.emoji}
                            </span>
                            <span className={`text-[10px] font-black uppercase tracking-wider mt-1 ${symbol.color}`}>
                              {symbol.name}
                            </span>
                          </motion.div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Machine Lights Footer */}
                  <div className="flex items-center justify-around mt-3 px-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] animate-pulse" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#10B981] animate-ping" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#6366F1] animate-pulse" />
                  </div>
                </div>

                {/* Spin Button */}
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  disabled={isPlaying}
                  onClick={handleSpinSlots}
                  className={`w-full py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider flex items-center justify-center space-x-2 shadow-lg cursor-pointer transition ${
                    isPlaying
                      ? 'bg-[#E2E8F0] text-[#94A3B8] border border-[#CBD5E1] cursor-not-allowed'
                      : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border border-transparent shadow-indigo-500/25 hover:brightness-105 active:scale-95'
                  }`}
                >
                  <RotateCcw className={`w-4 h-4 ${isPlaying ? 'animate-spin' : ''}`} />
                  <span>{isPlaying ? 'SPINNING REELS...' : `SPIN FOR ${betAmount.toLocaleString()} DIAMONDS`}</span>
                </motion.button>
              </div>
            )}

            {/* TAB 2: LUCKY DICE ARENA */}
            {activeTab === 'dice' && (
              <div className="flex flex-col items-center space-y-4">
                {/* Dice Arena Board */}
                <div className="w-full rounded-2xl bg-gradient-to-b from-emerald-50 via-white to-[#EEF2FF] p-4 border border-emerald-200 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
                  {/* 3 Animated Dice */}
                  <div className="flex items-center justify-center space-x-4 py-3">
                    {diceResults.map((diceVal, idx) => (
                      <motion.div
                        key={idx}
                        animate={
                          isDiceRolling
                            ? { rotate: [0, 90, 180, 270, 360], scale: [1, 1.15, 0.9, 1] }
                            : { rotate: 0, scale: 1 }
                        }
                        transition={{ repeat: isDiceRolling ? Infinity : 0, duration: 0.2 }}
                        className="w-16 h-16 rounded-2xl bg-white border-2 border-[#E2E8F0] shadow-md flex items-center justify-center text-[#0F172A] font-black relative overflow-hidden"
                      >
                        {/* Dot Representation */}
                        <div className="grid grid-cols-3 gap-1 p-2 w-full h-full items-center justify-items-center">
                          {diceVal === 1 && (
                            <div className="col-start-2 row-start-2 w-3.5 h-3.5 rounded-full bg-red-600 shadow-sm" />
                          )}
                          {diceVal === 2 && (
                            <>
                              <div className="col-start-1 row-start-1 w-2.5 h-2.5 rounded-full bg-slate-900" />
                              <div className="col-start-3 row-start-3 w-2.5 h-2.5 rounded-full bg-slate-900" />
                            </>
                          )}
                          {diceVal === 3 && (
                            <>
                              <div className="col-start-1 row-start-1 w-2.5 h-2.5 rounded-full bg-slate-900" />
                              <div className="col-start-2 row-start-2 w-2.5 h-2.5 rounded-full bg-slate-900" />
                              <div className="col-start-3 row-start-3 w-2.5 h-2.5 rounded-full bg-slate-900" />
                            </>
                          )}
                          {diceVal === 4 && (
                            <>
                              <div className="col-start-1 row-start-1 w-2.5 h-2.5 rounded-full bg-red-600" />
                              <div className="col-start-3 row-start-1 w-2.5 h-2.5 rounded-full bg-red-600" />
                              <div className="col-start-1 row-start-3 w-2.5 h-2.5 rounded-full bg-red-600" />
                              <div className="col-start-3 row-start-3 w-2.5 h-2.5 rounded-full bg-red-600" />
                            </>
                          )}
                          {diceVal === 5 && (
                            <>
                              <div className="col-start-1 row-start-1 w-2.5 h-2.5 rounded-full bg-slate-900" />
                              <div className="col-start-3 row-start-1 w-2.5 h-2.5 rounded-full bg-slate-900" />
                              <div className="col-start-2 row-start-2 w-2.5 h-2.5 rounded-full bg-red-600" />
                              <div className="col-start-1 row-start-3 w-2.5 h-2.5 rounded-full bg-slate-900" />
                              <div className="col-start-3 row-start-3 w-2.5 h-2.5 rounded-full bg-slate-900" />
                            </>
                          )}
                          {diceVal === 6 && (
                            <>
                              <div className="col-start-1 row-start-1 w-2.5 h-2.5 rounded-full bg-slate-900" />
                              <div className="col-start-3 row-start-1 w-2.5 h-2.5 rounded-full bg-slate-900" />
                              <div className="col-start-1 row-start-2 w-2.5 h-2.5 rounded-full bg-slate-900" />
                              <div className="col-start-3 row-start-2 w-2.5 h-2.5 rounded-full bg-slate-900" />
                              <div className="col-start-1 row-start-3 w-2.5 h-2.5 rounded-full bg-slate-900" />
                              <div className="col-start-3 row-start-3 w-2.5 h-2.5 rounded-full bg-slate-900" />
                            </>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>

                  {/* Sum indicator */}
                  <div className="text-center mt-1">
                    <span className="text-xs font-bold text-[#059669]">
                      Total Sum: <span className="font-black text-[#0F172A] text-sm tabular-nums">{diceResults[0] + diceResults[1] + diceResults[2]}</span>
                    </span>
                  </div>
                </div>

                {/* Bet Target Options */}
                <div className="w-full space-y-2">
                  <div className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                    Select Your Bet Category:
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setDiceBetType('low')}
                      className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                        diceBetType === 'low'
                          ? 'bg-blue-50 border-blue-400 text-[#0F172A] shadow-sm ring-1 ring-blue-300 font-black'
                          : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="text-xs font-bold text-blue-600">LOW (3-10)</div>
                      <div className="text-[10px] text-[#64748B]">Pays 2x</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDiceBetType('high')}
                      className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                        diceBetType === 'high'
                          ? 'bg-rose-50 border-rose-400 text-[#0F172A] shadow-sm ring-1 ring-rose-300 font-black'
                          : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="text-xs font-bold text-rose-600">HIGH (11-18)</div>
                      <div className="text-[10px] text-[#64748B]">Pays 2x</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDiceBetType('triple')}
                      className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                        diceBetType === 'triple'
                          ? 'bg-amber-50 border-amber-400 text-[#0F172A] shadow-sm ring-1 ring-amber-300 font-black'
                          : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="text-xs font-bold text-[#D97706]">ANY TRIPLE</div>
                      <div className="text-[10px] text-[#F59E0B] font-bold">Pays 30x 🔥</div>
                    </button>
                  </div>

                  {/* Specific Single Number Bets */}
                  <div className="grid grid-cols-6 gap-1 pt-1">
                    {[1, 2, 3, 4, 5, 6].map((num) => {
                      const isSel = diceBetType === `num${num}`;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setDiceBetType(`num${num}` as DiceBetType)}
                          className={`py-1.5 rounded-lg border text-center transition cursor-pointer ${
                            isSel
                              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] border-transparent text-white font-black shadow-sm'
                              : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="text-xs font-black">🎲 {num}</div>
                          <div className={`text-[8px] ${isSel ? 'text-indigo-100' : 'text-[#64748B]'}`}>Up to 12x</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Roll Dice Button */}
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  disabled={isPlaying}
                  onClick={handleRollDice}
                  className={`w-full py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider flex items-center justify-center space-x-2 shadow-lg cursor-pointer transition ${
                    isPlaying
                      ? 'bg-[#E2E8F0] text-[#94A3B8] border border-[#CBD5E1] cursor-not-allowed'
                      : 'bg-gradient-to-r from-[#10B981] to-teal-500 text-white border border-transparent shadow-emerald-500/25 hover:brightness-105 active:scale-95'
                  }`}
                >
                  <Dices className={`w-4 h-4 ${isDiceRolling ? 'animate-spin' : ''}`} />
                  <span>{isDiceRolling ? 'ROLLING DICE...' : `ROLL FOR ${betAmount.toLocaleString()} DIAMONDS`}</span>
                </motion.button>
              </div>
            )}

            {/* TAB 3: MEGA WHEEL OF FORTUNE */}
            {activeTab === 'wheel' && (
              <div className="flex flex-col items-center space-y-4">
                {/* Radial Spinning Wheel Container */}
                <div className="relative w-56 h-56 flex items-center justify-center">
                  {/* Top Needle Indicator */}
                  <div className="absolute -top-3 z-20 flex flex-col items-center">
                    <div className="w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-t-[18px] border-t-[#F59E0B] filter drop-shadow-[0_2px_4px_rgba(15,23,42,0.3)]" />
                  </div>

                  {/* Wheel Disk with Framer Motion Rotation */}
                  <motion.div
                    animate={{ rotate: wheelRotation }}
                    transition={{ duration: 3.8, ease: [0.15, 0.9, 0.25, 1] }}
                    className="w-52 h-52 rounded-full border-4 border-[#F59E0B] shadow-[0_8px_28px_rgba(245,158,11,0.3)] overflow-hidden relative"
                    style={{
                      background: `conic-gradient(
                        ${WHEEL_SEGMENTS.map(
                          (seg, i) =>
                            `${seg.color} ${(i * 360) / WHEEL_SEGMENTS.length}deg ${
                              ((i + 1) * 360) / WHEEL_SEGMENTS.length
                            }deg`
                        ).join(', ')}
                      )`,
                    }}
                  >
                    {/* Multiplier Labels inside Wheel */}
                    {WHEEL_SEGMENTS.map((seg, i) => {
                      const angle = (i * 360) / WHEEL_SEGMENTS.length + 360 / WHEEL_SEGMENTS.length / 2;
                      return (
                        <div
                          key={i}
                          className="absolute inset-0 flex items-start justify-center pt-2.5 pointer-events-none"
                          style={{
                            transform: `rotate(${angle}deg)`,
                          }}
                        >
                          <span className="text-[10px] font-black text-white filter drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] tracking-tighter">
                            {seg.label}
                          </span>
                        </div>
                      );
                    })}

                    {/* Wheel Center Hub */}
                    <div className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-gradient-to-tr from-[#F59E0B] to-amber-300 border-2 border-white shadow-md flex items-center justify-center text-[#0F172A] font-black text-xs z-10">
                      SPIN
                    </div>
                  </motion.div>
                </div>

                {/* Spin Wheel Button */}
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  disabled={isPlaying}
                  onClick={handleSpinWheel}
                  className={`w-full py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider flex items-center justify-center space-x-2 shadow-lg cursor-pointer transition ${
                    isPlaying
                      ? 'bg-[#E2E8F0] text-[#94A3B8] border border-[#CBD5E1] cursor-not-allowed'
                      : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border border-transparent shadow-indigo-500/25 hover:brightness-105 active:scale-95'
                  }`}
                >
                  <Sparkles className={`w-4 h-4 ${isWheelSpinning ? 'animate-spin' : ''}`} />
                  <span>{isWheelSpinning ? 'SPINNING WHEEL...' : `SPIN FOR ${betAmount.toLocaleString()} DIAMONDS`}</span>
                </motion.button>
              </div>
            )}

            {/* TAB 4: LUCKY MYSTERY CARDS */}
            {activeTab === 'cards' && (
              <div className="flex flex-col items-center space-y-4">
                {/* 4 Mystery Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
                  {mysteryCards.map((card) => {
                    return (
                      <motion.button
                        key={card.id}
                        type="button"
                        whileHover={cardsRoundActive ? { scale: 1.05 } : {}}
                        whileTap={cardsRoundActive ? { scale: 0.95 } : {}}
                        disabled={!cardsRoundActive}
                        onClick={() => handlePickCard(card.id)}
                        className={`h-32 rounded-2xl border-2 flex flex-col items-center justify-center p-2 relative transition cursor-pointer shadow-sm ${
                          card.revealed
                            ? card.isPicked
                              ? 'bg-gradient-to-b from-amber-400 to-[#F59E0B] border-amber-300 shadow-amber-500/30'
                              : 'bg-white border-[#E2E8F0] opacity-75'
                            : cardsRoundActive
                            ? 'bg-gradient-to-b from-[#6366F1] to-[#8B5CF6] border-indigo-300 hover:border-amber-300 shadow-indigo-500/20 animate-pulse'
                            : 'bg-white border-[#E2E8F0]'
                        }`}
                      >
                        {card.revealed ? (
                          <motion.div
                            initial={{ rotateY: 90 }}
                            animate={{ rotateY: 0 }}
                            className="flex flex-col items-center"
                          >
                            <span className="text-3xl mb-1">
                              {card.multiplier >= 10 ? '👑' : card.multiplier >= 3 ? '💎' : '⭐'}
                            </span>
                            <span className={`text-base font-black ${card.isPicked ? 'text-white' : 'text-[#0F172A]'}`}>
                              {card.multiplier}x
                            </span>
                            <span className={`text-[9px] font-bold ${card.isPicked ? 'text-amber-50' : 'text-[#64748B]'}`}>
                              {card.isPicked ? 'YOUR PICK!' : 'Multiplier'}
                            </span>
                          </motion.div>
                        ) : (
                          <div className="flex flex-col items-center">
                            <span className="text-3xl mb-1">🃏</span>
                            <span className={`text-xs font-black ${cardsRoundActive ? 'text-amber-200' : 'text-[#D97706]'}`}>
                              #{card.id}
                            </span>
                            <span className={`text-[8px] ${cardsRoundActive ? 'text-indigo-100' : 'text-[#64748B]'}`}>
                              {cardsRoundActive ? 'TAP TO PICK' : 'MYSTERY'}
                            </span>
                          </div>
                        )}
                      </motion.button>
                    );
                  })}
                </div>

                {/* Cards Action Button */}
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  disabled={cardsRoundActive || isPlaying}
                  onClick={startCardsRound}
                  className={`w-full py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider flex items-center justify-center space-x-2 shadow-lg cursor-pointer transition ${
                    cardsRoundActive || isPlaying
                      ? 'bg-[#EEF2FF] text-[#6366F1] border border-indigo-200'
                      : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border border-transparent shadow-indigo-500/25 hover:brightness-105 active:scale-95'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  <span>
                    {cardsRoundActive
                      ? 'CHOOSE A CARD ABOVE!'
                      : `SHUFFLE & PLAY FOR ${betAmount.toLocaleString()} DIAMONDS`}
                  </span>
                </motion.button>
              </div>
            )}

            {/* Victory / Result Celebration Banner (for Slots, Dice, Wheel, Cards) */}
            {activeTab !== 'rocket' && (
              <AnimatePresence>
                {lastWinAmount !== null && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    className={`p-3 rounded-2xl border text-center flex items-center justify-between ${
                      lastWinAmount > 0
                        ? 'bg-amber-50 border-amber-300 shadow-sm'
                        : 'bg-white border-[#E2E8F0] text-[#64748B]'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <span className="text-2xl">{lastWinAmount > 0 ? '🏆' : '💨'}</span>
                      <div className="text-left">
                        <div className="text-xs font-black text-[#0F172A]">
                          {lastWinAmount > 0 ? 'YOU WON!' : 'ROUND RESULT'}
                        </div>
                        <div className={`text-[10px] font-bold ${lastWinAmount > 0 ? 'text-[#D97706]' : 'text-[#64748B]'}`}>
                          {lastMultiplier}
                        </div>
                      </div>
                    </div>

                    {lastWinAmount > 0 && (
                      <div className="flex items-center space-x-1.5 px-3 py-1 rounded-full bg-[#0EA5E9] text-white font-black text-xs shadow-sm tabular-nums">
                        <Gem className="w-3.5 h-3.5" />
                        <span>+{lastWinAmount.toLocaleString()}</span>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            )}

            {/* Bet Chip Selectors (for Slots, Dice, Wheel, Cards) */}
            {activeTab !== 'rocket' && (
              <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                    Bet Amount (Diamonds):
                  </span>
                  <span className="text-xs font-black text-[#0284C7] tabular-nums">
                    {betAmount.toLocaleString()} Diamonds
                  </span>
                </div>

                {/* Quick Chips Row */}
                <div className="grid grid-cols-6 gap-1.5">
                  {BET_PRESETS.map((amount) => {
                    const isSelected = betAmount === amount;
                    const canAfford = playableBalance >= amount;
                    return (
                      <button
                        key={amount}
                        type="button"
                        disabled={isPlaying}
                        onClick={() => {
                          soundEngine.playClick();
                          setBetAmount(amount);
                        }}
                        className={`py-2 px-1 rounded-xl text-center border text-[11px] font-black transition cursor-pointer tabular-nums ${
                          isSelected
                            ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-transparent shadow-sm'
                            : canAfford
                            ? 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#EEF2FF]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] opacity-60'
                        }`}
                      >
                        {amount >= 1000 ? `${amount / 1000}K` : amount}
                      </button>
                    );
                  })}
                </div>

                {/* Multiplier / Bet Modifiers */}
                <div className="flex items-center space-x-2 pt-1">
                  <button
                    type="button"
                    disabled={isPlaying}
                    onClick={() => {
                      soundEngine.playClick();
                      setBetAmount((prev) => Math.max(100, Math.floor(prev / 2)));
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[10px] font-bold text-[#0F172A] cursor-pointer active:scale-95 transition"
                  >
                    1/2 Bet
                  </button>
                  <button
                    type="button"
                    disabled={isPlaying}
                    onClick={() => {
                      soundEngine.playClick();
                      setBetAmount((prev) => Math.min(Math.min(playableBalance, 100000), prev * 2));
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[10px] font-bold text-[#0F172A] cursor-pointer active:scale-95 transition"
                  >
                    2X Double
                  </button>
                  <button
                    type="button"
                    disabled={isPlaying}
                    onClick={() => {
                      soundEngine.playClick();
                      setBetAmount(Math.max(100, Math.min(50000, playableBalance)));
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-amber-50 border border-amber-200 hover:bg-amber-100 text-[10px] font-black text-[#D97706] cursor-pointer active:scale-95 transition"
                  >
                    MAX BET
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );

  const guardedArcade = (
    <ChatzoModuleGuard moduleName="Chatzo Diamond Arcade" onClose={onClose}>
      {arcadeModal}
    </ChatzoModuleGuard>
  );

  return typeof document !== 'undefined' ? createPortal(guardedArcade, document.body) : guardedArcade;
};
