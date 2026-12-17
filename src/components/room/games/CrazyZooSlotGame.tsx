import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, Volume2, VolumeX, HelpCircle, Trophy, History, Sparkles } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import {
  CRAZY_ZOO_SYMBOL_ASSETS,
  SafeAssetImage,
  preloadChatzoAssets,
} from '../../../utils/chatzoStabilityGuard';
import { runExclusiveWalletAction } from '../../../utils/chatzoWalletSync';

export interface CrazyZooProps {
  isOpen?: boolean;
  onClose?: () => void;
  userDiamonds?: number;
  onUpdateDiamonds?: (newBalance: number, delta: number, reason: string) => void | boolean;
  onHouseMarginCredit?: (amount: number, gameName: string) => void;
  rtpTarget?: number;
  soundMuted?: boolean;
  onToggleSound?: () => void;
  onOpenRecharge?: () => void;
}

type SymbolId =
  | 'cat'
  | 'dog'
  | 'rabbit'
  | 'sheep'
  | 'dolphin'
  | 'lion'
  | 'eagle'
  | 'panda'
  | 'wild'
  | 'scatter'
  | 'bonus'
  | 'super';

interface SymbolConfig {
  id: SymbolId;
  label: string;
  payouts: Partial<Record<2 | 3 | 4 | 5, number>>;
  weight: number;
}

const SYMBOLS: Record<SymbolId, SymbolConfig> = {
  cat: { id: 'cat', label: 'CAT', payouts: { 5: 36, 4: 12, 3: 6, 2: 1 }, weight: 22 },
  dog: { id: 'dog', label: 'DOG', payouts: { 5: 60, 4: 20, 3: 10, 2: 2 }, weight: 20 },
  rabbit: { id: 'rabbit', label: 'RABBIT', payouts: { 5: 72, 4: 24, 3: 12, 2: 3 }, weight: 18 },
  sheep: { id: 'sheep', label: 'SHEEP', payouts: { 5: 90, 4: 30, 3: 15, 2: 5 }, weight: 16 },
  dolphin: { id: 'dolphin', label: 'DOLPHIN', payouts: { 5: 120, 4: 40, 3: 20, 2: 6 }, weight: 14 },
  lion: { id: 'lion', label: 'LION', payouts: { 5: 150, 4: 50, 3: 25 }, weight: 11 },
  eagle: { id: 'eagle', label: 'EAGLE', payouts: { 5: 240, 4: 80, 3: 40 }, weight: 9 },
  panda: { id: 'panda', label: 'PANDA', payouts: { 5: 360, 4: 120, 3: 60 }, weight: 7 },
  wild: { id: 'wild', label: 'WILD', payouts: { 5: 600, 4: 200, 3: 100 }, weight: 5 },
  scatter: { id: 'scatter', label: 'SCATTER', payouts: { 5: 36, 4: 12, 3: 6 }, weight: 5 },
  bonus: { id: 'bonus', label: 'BONUS', payouts: {}, weight: 5 },
  super: { id: 'super', label: 'SUPER', payouts: {}, weight: 4 },
};

const PAYLINES: number[][] = [
  [1, 1, 1, 1, 1], // Line 1: Middle horizontal
  [0, 0, 0, 0, 0], // Line 2: Top horizontal
  [2, 2, 2, 2, 2], // Line 3: Bottom horizontal
  [0, 1, 2, 1, 0], // Line 4: V shape
  [2, 1, 0, 1, 2], // Line 5: Inverted V shape
  [1, 0, 0, 0, 1], // Line 6: Top cap
  [1, 2, 2, 2, 1], // Line 7: Bottom cup
  [0, 0, 1, 2, 2], // Line 8: Descending step
  [2, 2, 1, 0, 0], // Line 9: Ascending step
];

const LINE_COLORS = [
  '#ff4d94',
  '#38bdf8',
  '#facc15',
  '#a855f7',
  '#4ade80',
  '#fb923c',
  '#f43f5e',
  '#22d3ee',
  '#e879f9',
];

const COST_OPTIONS = [10, 30, 100, 300, 1000];
const LINES_OPTIONS = [1, 3, 5, 8, 9];

const SYMBOL_IMAGES: Record<SymbolId, string> = {
  cat: '/assets/games/crazy-zoo/cat.png',
  dog: '/assets/games/crazy-zoo/dog.png',
  rabbit: '/assets/games/crazy-zoo/rabbit.png',
  sheep: '/assets/games/crazy-zoo/sheep.png',
  dolphin: '/assets/games/crazy-zoo/dolphin.png',
  lion: '/assets/games/crazy-zoo/lion.png',
  eagle: '/assets/games/crazy-zoo/eagle.png',
  panda: '/assets/games/crazy-zoo/panda.png',
  wild: '/assets/games/crazy-zoo/wild.png',
  scatter: '/assets/games/crazy-zoo/scatter.png',
  bonus: '/assets/games/crazy-zoo/bonus.png',
  super: '/assets/games/crazy-zoo/super.png',
};

const SYMBOL_FALLBACK_IMAGES: Record<SymbolId, string> = {
  cat: '/assets/aistudio/CAT_e6f079c6.png',
  dog: '/assets/aistudio/DOG_4ff2fb0a.png',
  rabbit: '/assets/aistudio/RABBIT_f4baa04a.png',
  sheep: '/assets/aistudio/SHEEP_2ac57312.png',
  dolphin: '/assets/aistudio/DOLPHIN_eab5cbe9.png',
  lion: '/assets/aistudio/LION_59d04c05.png',
  eagle: '/assets/aistudio/EAGLE_a23aaac1.png',
  panda: '/assets/aistudio/PANDA_59682f26.png',
  wild: '/assets/aistudio/WILD_c5b91034.png',
  scatter: '/assets/aistudio/SCATTER_1f35cdcd.png',
  bonus: '/assets/aistudio/BONUS__1__482346de.png',
  super: '/assets/aistudio/SUPER_9fa6ac26.png',
};

const SYMBOL_FALLBACK_STYLE: Record<SymbolId, { primary: string; accent: string; glyph: string }> = {
  cat: { primary: '#fb923c', accent: '#fef3c7', glyph: 'CAT' },
  dog: { primary: '#d97706', accent: '#fde68a', glyph: 'DOG' },
  rabbit: { primary: '#a8a29e', accent: '#fce7f3', glyph: 'RBT' },
  sheep: { primary: '#e2e8f0', accent: '#fde68a', glyph: 'SHP' },
  dolphin: { primary: '#38bdf8', accent: '#e0f2fe', glyph: 'DLP' },
  lion: { primary: '#f59e0b', accent: '#7c2d12', glyph: 'LION' },
  eagle: { primary: '#92400e', accent: '#fef08a', glyph: 'EGL' },
  panda: { primary: '#334155', accent: '#f8fafc', glyph: 'PND' },
  wild: { primary: '#22c55e', accent: '#fef08a', glyph: 'WILD' },
  scatter: { primary: '#a855f7', accent: '#fde047', glyph: 'SCT' },
  bonus: { primary: '#ec4899', accent: '#fef08a', glyph: 'BNS' },
  super: { primary: '#eab308', accent: '#7e22ce', glyph: 'SUP' },
};

const ALL_SYMBOL_IDS = Object.keys(SYMBOLS) as SymbolId[];
const REEL_STOP_DELAYS = [480, 660, 840, 1020, 1200];
const REEL_SCROLL_DURATIONS = ['0.25s', '0.28s', '0.30s', '0.27s', '0.32s'];

const buildSpinStrip = (seed: number): SymbolId[] =>
  Array.from({ length: 6 }, (_, idx) => {
    const pick = (seed * 5 + idx * 3 + Math.floor(Math.random() * ALL_SYMBOL_IDS.length)) % ALL_SYMBOL_IDS.length;
    return ALL_SYMBOL_IDS[pick];
  });

const SymbolFallbackSvg: React.FC<{ id: SymbolId; size: number }> = ({ id, size }) => {
  const palette = SYMBOL_FALLBACK_STYLE[id];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className="bg-transparent select-none pointer-events-none drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
      aria-label={SYMBOLS[id].label}
    >
      <circle cx="32" cy="32" r="27" fill={palette.primary} stroke={palette.accent} strokeWidth="3.5" />
      <circle cx="32" cy="32" r="21" fill="rgba(15,23,42,0.22)" />
      <text
        x="32"
        y="37"
        textAnchor="middle"
        fill={palette.accent}
        fontSize="13"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
      >
        {palette.glyph}
      </text>
    </svg>
  );
};

const SymbolArtwork: React.FC<{ id: SymbolId; size?: number }> = ({ id, size = 54 }) => {
  return (
    <SafeAssetImage
      src={SYMBOL_IMAGES[id]}
      fallbackSrc={SYMBOL_FALLBACK_IMAGES[id]}
      fallbackNode={<SymbolFallbackSvg id={id} size={size} />}
      alt={SYMBOLS[id].label}
      draggable={false}
      style={{ width: size, height: size }}
      className="bg-transparent object-contain select-none pointer-events-none drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
    />
  );
};

export const CrazyZooGame: React.FC<CrazyZooProps> = ({
  isOpen = true,
  onClose,
  userDiamonds: userDiamondsProp,
  onUpdateDiamonds: onUpdateDiamondsProp,
  onHouseMarginCredit,
  rtpTarget = 0.78,
  soundMuted,
  onToggleSound,
  onOpenRecharge,
}) => {
  const { user, spendCoins, awardGameWin } = useApp();
  const userDiamonds = userDiamondsProp !== undefined ? userDiamondsProp : (user.diamonds || 0);
  const onUpdateDiamonds = onUpdateDiamondsProp || ((newBalance, delta, reason) => {
    if (delta < 0) {
      return spendCoins(Math.abs(delta), reason);
    } else if (delta > 0) {
      awardGameWin(delta, reason);
      return true;
    }
    return true;
  });

  useEffect(() => {
    void preloadChatzoAssets(CRAZY_ZOO_SYMBOL_ASSETS);
  }, []);
  const [lines, setLines] = useState<number>(8);
  const [costPerLine, setCostPerLine] = useState<number>(30);
  const [grid, setGrid] = useState<SymbolId[][]>([
    ['eagle', 'dog', 'sheep'],
    ['panda', 'dog', 'panda'],
    ['super', 'dog', 'rabbit'],
    ['panda', 'super', 'cat'],
    ['super', 'panda', 'bonus'],
  ]);
  const [spinning, setSpinning] = useState<boolean>(false);
  const [reelSpinning, setReelSpinning] = useState<boolean[]>([false, false, false, false, false]);
  const [reelStoppedBounce, setReelStoppedBounce] = useState<boolean[]>([false, false, false, false, false]);
  const [spinStrips, setSpinStrips] = useState<SymbolId[][]>(() =>
    Array.from({ length: 5 }, (_, idx) => buildSpinStrip(idx))
  );
  const [autoSpin, setAutoSpin] = useState<boolean>(false);
  const [freeSpins, setFreeSpins] = useState<number>(0);
  const [jackpotPool, setJackpotPool] = useState<number>(49400);
  const [lastWin, setLastWin] = useState<number>(0);
  const [winPopup, setWinPopup] = useState<{
    amount: number;
    isBig: boolean;
    subtitle: string;
    fading: boolean;
  } | null>(null);
  const [winningLines, setWinningLines] = useState<number[]>([]);
  const [winningCells, setWinningCells] = useState<Set<string>>(new Set());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(soundMuted !== undefined ? !soundMuted : true);
  useEffect(() => {
    if (soundMuted !== undefined) {
      setSoundEnabled(!soundMuted);
    }
  }, [soundMuted]);
  const [showOddsModal, setShowOddsModal] = useState<boolean>(false);
  const [oddsPage, setOddsPage] = useState<number>(0);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [history, setHistory] = useState<{ time: string; bet: number; win: number; note: string }[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const longPressTimerRef = useRef<number | null>(null);
  const spinTimersRef = useRef<number[]>([]);
  const winPopupTimersRef = useRef<number[]>([]);

  const totalCost = lines * costPerLine;

  const clearSpinTimers = useCallback(() => {
    spinTimersRef.current.forEach((id) => window.clearTimeout(id));
    spinTimersRef.current = [];
  }, []);

  const dismissWinPopup = useCallback(() => {
    winPopupTimersRef.current.forEach((id) => window.clearTimeout(id));
    winPopupTimersRef.current = [];
    setWinPopup(null);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const pickWeightedSymbol = useCallback((): SymbolId => {
    const entries = Object.values(SYMBOLS);
    const totalWeight = entries.reduce((acc, s) => acc + s.weight, 0);
    let r = Math.random() * totalWeight;
    for (const sym of entries) {
      r -= sym.weight;
      if (r <= 0) return sym.id;
    }
    return 'cat';
  }, []);

  const evaluateSpin = useCallback(
    (resultGrid: SymbolId[][], activeLines: number, betPerLine: number, currentPool: number) => {
      let totalPayout = 0;
      const matchedLineIndices: number[] = [];
      const highlighted = new Set<string>();
      let triggeredFreeSpins = 0;
      let bonusChestWin = 0;
      let superJackpotWin = 0;

      for (let lineIdx = 0; lineIdx < activeLines; lineIdx++) {
        const pattern = PAYLINES[lineIdx];
        const lineSymbols = pattern.map((row, reel) => resultGrid[reel][row]);

        // 5 SUPER on active payline => 70% of Super Prize Pool
        if (lineSymbols.every((s) => s === 'super')) {
          const share = Math.floor(currentPool * 0.7);
          superJackpotWin += share;
          matchedLineIndices.push(lineIdx);
          pattern.forEach((row, reel) => highlighted.add(`${reel}-${row}`));
          continue;
        }

        // Consecutive BONUS from left (3+ triggers free chest reward)
        let bonusCount = 0;
        for (let r = 0; r < 5; r++) {
          if (lineSymbols[r] === 'bonus') bonusCount++;
          else break;
        }
        if (bonusCount >= 3) {
          const chestMult = bonusCount === 5 ? 80 : bonusCount === 4 ? 30 : 12;
          bonusChestWin += betPerLine * chestMult;
          matchedLineIndices.push(lineIdx);
          for (let r = 0; r < bonusCount; r++) highlighted.add(`${r}-${pattern[r]}`);
        }

        // Consecutive SCATTER from left (3=6 spins, 4=12 spins, 5=36 spins)
        let scatterCount = 0;
        for (let r = 0; r < 5; r++) {
          if (lineSymbols[r] === 'scatter') scatterCount++;
          else break;
        }
        if (scatterCount >= 3) {
          const spinsAwarded = SYMBOLS.scatter.payouts[scatterCount as 3 | 4 | 5] || 0;
          triggeredFreeSpins += spinsAwarded;
          matchedLineIndices.push(lineIdx);
          for (let r = 0; r < scatterCount; r++) highlighted.add(`${r}-${pattern[r]}`);
        }

        // Regular & Wild left-to-right consecutive paylines (Bonus, Scatter, Super excluded from Wild sub)
        const nonSubstitutable: SymbolId[] = ['bonus', 'scatter', 'super'];
        let targetSymbol: SymbolId | null = null;
        for (let r = 0; r < 5; r++) {
          const sym = lineSymbols[r];
          if (nonSubstitutable.includes(sym)) break;
          if (sym !== 'wild') {
            targetSymbol = sym;
            break;
          }
        }
        if (!targetSymbol && !nonSubstitutable.includes(lineSymbols[0])) {
          targetSymbol = 'wild';
        }

        if (targetSymbol) {
          let count = 0;
          for (let r = 0; r < 5; r++) {
            const sym = lineSymbols[r];
            if (sym === targetSymbol || (sym === 'wild' && !nonSubstitutable.includes(targetSymbol))) {
              count++;
            } else {
              break;
            }
          }
          const mult = SYMBOLS[targetSymbol].payouts[count as 2 | 3 | 4 | 5];
          if (mult) {
            totalPayout += betPerLine * mult;
            matchedLineIndices.push(lineIdx);
            for (let r = 0; r < count; r++) highlighted.add(`${r}-${pattern[r]}`);
          }
        }
      }

      totalPayout += bonusChestWin + superJackpotWin;

      return {
        totalPayout,
        matchedLineIndices,
        highlighted,
        triggeredFreeSpins,
        bonusChestWin,
        superJackpotWin,
      };
    },
    []
  );

  const handleSpin = useCallback(() => {
    if (spinning) return;

    void runExclusiveWalletAction(
      'crazy-zoo:spin',
      () => {
        if (spinning) return;

        const isFree = freeSpins > 0;
        const spinCost = isFree ? 0 : totalCost;

        if (!isFree && userDiamonds < spinCost) {
          setAutoSpin(false);
          showToast('Insufficient diamonds! Top up to continue.');
          return;
        }

        let workingBalance = userDiamonds;
        let nextPool = jackpotPool;
        if (!isFree) {
          workingBalance = Math.max(0, userDiamonds - spinCost);
          const deducted = onUpdateDiamonds(workingBalance, -spinCost, 'Crazy Zoo Spin Bet');
          if (deducted === false) {
            setAutoSpin(false);
            showToast('Insufficient diamonds! Top up to continue.');
            return;
          }
          const poolContribution = Math.max(1, Math.floor(spinCost * 0.1));
          nextPool = jackpotPool + poolContribution;
          setJackpotPool(nextPool);
        } else {
          setFreeSpins((prev) => Math.max(0, prev - 1));
        }

        clearSpinTimers();
        dismissWinPopup();

        setSpinning(true);
        setSpinStrips(Array.from({ length: 5 }, (_, idx) => buildSpinStrip(idx + Date.now())));
        setReelSpinning([true, true, true, true, true]);
        setReelStoppedBounce([false, false, false, false, false]);
        setWinningLines([]);
        setWinningCells(new Set());
        setLastWin(0);

    let candidateGrid: SymbolId[][] = Array.from({ length: 5 }, () =>
      Array.from({ length: 3 }, () => pickWeightedSymbol())
    );

    let evalResult = evaluateSpin(candidateGrid, lines, costPerLine, nextPool);

    // Gentle RTP safeguard so payouts stay balanced with configured RTP
    if (spinCost > 0 && evalResult.totalPayout > spinCost * 25 && Math.random() > rtpTarget * 0.35) {
      candidateGrid = Array.from({ length: 5 }, () =>
        Array.from({ length: 3 }, () => pickWeightedSymbol())
      );
      evalResult = evaluateSpin(candidateGrid, lines, costPerLine, nextPool);
    }

    // Sequentially stop reels 1 -> 5 into the final 3x5 symbol grid
    REEL_STOP_DELAYS.forEach((delay, reelIdx) => {
      const stopTimer = window.setTimeout(() => {
        setGrid((prev) => {
          const updated = [...prev];
          updated[reelIdx] = candidateGrid[reelIdx];
          return updated;
        });
        setReelSpinning((prev) => {
          const updated = [...prev];
          updated[reelIdx] = false;
          return updated;
        });
        setReelStoppedBounce((prev) => {
          const updated = [...prev];
          updated[reelIdx] = true;
          return updated;
        });

        const clearBounceTimer = window.setTimeout(() => {
          setReelStoppedBounce((prev) => {
            const updated = [...prev];
            updated[reelIdx] = false;
            return updated;
          });
        }, 230);
        spinTimersRef.current.push(clearBounceTimer);
      }, delay);
      spinTimersRef.current.push(stopTimer);
    });

    // Finalize payout, paylines, and win popup right after Reel 5 locks in
    const finalizeTimer = window.setTimeout(() => {
      setSpinning(false);
      setWinningLines(evalResult.matchedLineIndices);
      setWinningCells(evalResult.highlighted);

      if (evalResult.superJackpotWin > 0) {
        setJackpotPool((prev) => Math.max(10000, prev - evalResult.superJackpotWin));
      }

      if (evalResult.triggeredFreeSpins > 0) {
        setFreeSpins((prev) => prev + evalResult.triggeredFreeSpins);
        showToast(`SCATTER! +${evalResult.triggeredFreeSpins} Free Spins!`);
      } else if (evalResult.bonusChestWin > 0) {
        showToast(`BONUS CHEST! Won ${evalResult.bonusChestWin.toLocaleString()} Diamonds!`);
      } else if (evalResult.superJackpotWin > 0) {
        showToast(`SUPER JACKPOT! Won ${evalResult.superJackpotWin.toLocaleString()} Diamonds!`);
      }

      if (evalResult.totalPayout > 0) {
        const finalBalance = workingBalance + evalResult.totalPayout;
        setLastWin(evalResult.totalPayout);
        onUpdateDiamonds(finalBalance, evalResult.totalPayout, 'Crazy Zoo Win');

        const isBigWin =
          evalResult.superJackpotWin > 0 ||
          evalResult.bonusChestWin > 0 ||
          evalResult.triggeredFreeSpins > 0 ||
          evalResult.totalPayout >= Math.max(spinCost * 4, costPerLine * 25);

        const subtitle =
          evalResult.superJackpotWin > 0
            ? 'SUPER JACKPOT 70%'
            : evalResult.bonusChestWin > 0
            ? 'BONUS CHEST REWARD'
            : evalResult.triggeredFreeSpins > 0
            ? `+${evalResult.triggeredFreeSpins} FREE SPINS`
            : `${Math.max(1, evalResult.matchedLineIndices.length)} WINNING ${
                evalResult.matchedLineIndices.length === 1 ? 'LINE' : 'LINES'
              }`;

        setWinPopup({
          amount: evalResult.totalPayout,
          isBig: isBigWin,
          subtitle,
          fading: false,
        });

        const holdDuration = isBigWin ? 2400 : 1800;
        const fadeTimer = window.setTimeout(() => {
          setWinPopup((prev) => (prev ? { ...prev, fading: true } : null));
        }, holdDuration);
        const removeTimer = window.setTimeout(() => {
          setWinPopup(null);
        }, holdDuration + 320);
        winPopupTimersRef.current = [fadeTimer, removeTimer];
      } else if (spinCost > 0 && onHouseMarginCredit) {
        const margin = Math.max(1, Math.round(spinCost * (1 - rtpTarget)));
        onHouseMarginCredit(margin, 'Crazy Zoo');
      }

      setHistory((prev) => [
        {
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          bet: spinCost,
          win: evalResult.totalPayout,
          note:
            evalResult.superJackpotWin > 0
              ? 'SUPER 70%'
              : evalResult.bonusChestWin > 0
              ? 'BONUS CHEST'
              : evalResult.triggeredFreeSpins > 0
              ? `+${evalResult.triggeredFreeSpins} SPINS`
              : evalResult.totalPayout > 0
              ? 'LINE WIN'
              : 'NO WIN',
        },
        ...prev.slice(0, 29),
      ]);
    }, REEL_STOP_DELAYS[REEL_STOP_DELAYS.length - 1] + 70);
    spinTimersRef.current.push(finalizeTimer);
      },
      { cooldownMs: 220 }
    );
  }, [
    spinning,
    freeSpins,
    totalCost,
    userDiamonds,
    clearSpinTimers,
    dismissWinPopup,
    onUpdateDiamonds,
    pickWeightedSymbol,
    evaluateSpin,
    lines,
    costPerLine,
    jackpotPool,
    rtpTarget,
    onHouseMarginCredit,
    showToast,
  ]);

  useEffect(() => {
    if (!autoSpin || spinning) return;
    const t = window.setTimeout(() => {
      handleSpin();
    }, lastWin > 0 ? 1550 : 850);
    return () => window.clearTimeout(t);
  }, [autoSpin, spinning, lastWin, handleSpin]);

  useEffect(() => {
    return () => {
      clearSpinTimers();
      dismissWinPopup();
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    };
  }, [clearSpinTimers, dismissWinPopup]);

  if (!isOpen) return null;

  const jackpotDigits = String(jackpotPool).padStart(7, '0').slice(-7).split('');

  const modalContent = (
    <div
      className="fixed inset-0 z-[999] isolate bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 overflow-y-auto pointer-events-auto"
      onClick={() => {
        if (!spinning && onClose) onClose();
      }}
    >
      <div
        className="relative z-10 w-full max-w-md max-h-[94vh] overflow-y-auto mx-auto rounded-2xl bg-gradient-to-b from-[#2b0948] via-[#4a1072] to-[#1a052d] text-white shadow-2xl border border-purple-400/30 select-none"
        onClick={(e) => e.stopPropagation()}
      >
      {/* Top Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-black/35 border-b border-white/10">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-pink-500 to-purple-700 flex items-center justify-center shadow">
            <Sparkles className="w-4 h-4 text-yellow-300" />
          </div>
          <span className="font-extrabold tracking-wide text-sm text-amber-300 drop-shadow">
            CRAZY ZOO
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSoundEnabled((s) => !s);
              onToggleSound?.();
            }}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
            title="Sound"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-red-300" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setOddsPage(0);
              setShowOddsModal(true);
            }}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
            title="Odds & Rules"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-red-500/80 hover:bg-red-500 flex items-center justify-center"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Balance & Side Actions */}
      <div className="flex items-center justify-between px-3 pt-2">
        <div className="flex items-center gap-2 bg-black/45 border border-pink-400/40 rounded-full px-3 py-1">
          <span className="text-cyan-300 text-xs">💎</span>
          <span className="font-bold text-xs tracking-wide">{userDiamonds.toLocaleString()}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setOddsPage(0);
              setShowOddsModal(true);
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-bold"
          >
            <Trophy className="w-3 h-3 text-amber-300" />
            ODDS
          </button>
          <button
            type="button"
            onClick={() => setShowHistoryModal(true)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-500/25 border border-purple-400/40 text-purple-100 text-[11px] font-bold"
          >
            <History className="w-3 h-3" />
            Record
          </button>
        </div>
      </div>

      {/* Jackpot Banner */}
      <div className="px-3 pt-2 pb-1 text-center">
        <div className="inline-block px-4 py-0.5 rounded-t-xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-red-950 font-black text-sm tracking-wider shadow">
          ★ JACKPOT ★
        </div>
        <div className="mx-auto max-w-[270px] flex items-center justify-center gap-1 bg-[#2a0c0c] border-2 border-amber-400 rounded-xl px-2.5 py-1 shadow-inner">
          <span className="text-cyan-300 text-sm mr-1">💎</span>
          {jackpotDigits.map((digit, idx) => (
            <span
              key={idx}
              className="w-6 h-7 rounded bg-gradient-to-b from-amber-100 via-white to-amber-200 text-zinc-900 font-black text-base flex items-center justify-center shadow"
            >
              {digit}
            </span>
          ))}
        </div>
      </div>

      {/* 5-Reel x 3-Row Slot Machine Cabinet */}
      <div className="px-3 py-2">
        <div className="relative rounded-2xl p-2 bg-gradient-to-b from-fuchsia-600 via-purple-700 to-indigo-900 border-2 border-pink-400/70 shadow-[0_0_25px_rgba(217,70,239,0.45)]">
          <div className="relative grid grid-cols-5 gap-1.5 bg-[#150424] p-2 rounded-xl border border-purple-400/30 overflow-hidden">
            {grid.map((reel, reelIdx) => {
              const isReelMoving = reelSpinning[reelIdx];
              const isReelBouncing = reelStoppedBounce[reelIdx];
              const stripSymbols = spinStrips[reelIdx] || reel;
              const repeatedStrip = [...stripSymbols, ...stripSymbols];

              return (
                <div
                  key={reelIdx}
                  className="relative h-[224px] overflow-hidden bg-gradient-to-b from-[#240a3d] via-[#180629] to-[#240a3d] rounded-lg p-1 border border-white/10"
                >
                  {isReelMoving ? (
                    <div
                      className="flex flex-col gap-1.5 will-change-transform bg-transparent"
                      style={{
                        animation: `crazyZooReelScroll ${REEL_SCROLL_DURATIONS[reelIdx]} linear infinite`,
                      }}
                    >
                      {repeatedStrip.map((symbolId, stripIdx) => {
                        const showLabel = !['super', 'bonus', 'wild', 'scatter'].includes(symbolId);
                        return (
                          <div
                            key={`${reelIdx}-spin-${stripIdx}`}
                            className="h-[68px] shrink-0 flex flex-col items-center justify-center rounded-md bg-transparent blur-[1px] scale-y-[1.06]"
                          >
                            <SymbolArtwork id={symbolId} size={showLabel ? 48 : 58} />
                            {showLabel && (
                              <span className="text-[9px] font-black tracking-tight text-amber-200/80 leading-none mt-0.5 drop-shadow">
                                {SYMBOLS[symbolId].label}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      className="flex flex-col gap-1.5 bg-transparent"
                      style={
                        isReelBouncing
                          ? { animation: 'crazyZooReelStopBounce 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards' }
                          : undefined
                      }
                    >
                      {reel.map((symbolId, rowIdx) => {
                        const isWinCell = winningCells.has(`${reelIdx}-${rowIdx}`);
                        const showLabel = !['super', 'bonus', 'wild', 'scatter'].includes(symbolId);
                        return (
                          <div
                            key={`${reelIdx}-${rowIdx}`}
                            className={`relative h-[68px] shrink-0 flex flex-col items-center justify-center rounded-md transition-transform duration-200 ${
                              isWinCell
                                ? 'bg-amber-400/20 ring-2 ring-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.75)] scale-[1.03]'
                                : 'bg-transparent scale-100'
                            }`}
                          >
                            <SymbolArtwork id={symbolId} size={showLabel ? 48 : 58} />
                            {showLabel && (
                              <span className="text-[9px] font-black tracking-tight text-amber-200 leading-none mt-0.5 drop-shadow">
                                {SYMBOLS[symbolId].label}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Subtle top/bottom reel cylinder depth shading */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-4 bg-gradient-to-b from-black/55 to-transparent" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-black/55 to-transparent" />
                </div>
              );
            })}

            {/* Neon Payline SVG Overlay */}
            {winningLines.length > 0 && !spinning && (
              <svg
                viewBox="0 0 500 300"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 w-full h-full z-10"
              >
                {winningLines.map((lineIdx) => {
                  const pattern = PAYLINES[lineIdx];
                  const points = pattern
                    .map((row, reel) => `${reel * 100 + 50},${row * 100 + 50}`)
                    .join(' ');
                  return (
                    <polyline
                      key={lineIdx}
                      points={points}
                      fill="none"
                      stroke={LINE_COLORS[lineIdx % LINE_COLORS.length]}
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.88"
                    />
                  );
                })}
              </svg>
            )}

            {/* Centered Win Celebration Popup Overlay (BIG WIN / WIN) */}
            {winPopup && !spinning && (
              <div
                onClick={dismissWinPopup}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') dismissWinPopup();
                }}
                className={`absolute inset-0 z-20 flex items-center justify-center p-3 bg-slate-950/55 backdrop-blur-[2px] cursor-pointer transition-opacity duration-300 ${
                  winPopup.fading ? 'opacity-0' : 'opacity-100'
                }`}
              >
                <div
                  style={{ animation: 'crazyZooWinPop 340ms cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
                  className={`relative w-full max-w-[260px] rounded-2xl px-5 py-4 text-center border-2 shadow-2xl ${
                    winPopup.isBig
                      ? 'bg-gradient-to-b from-amber-400 via-orange-500 to-fuchsia-800 border-yellow-200 shadow-[0_0_38px_rgba(250,204,21,0.75)]'
                      : 'bg-gradient-to-b from-purple-700 via-fuchsia-800 to-[#240740] border-amber-300/90 shadow-[0_0_28px_rgba(217,70,239,0.65)]'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <Sparkles className={`w-4 h-4 ${winPopup.isBig ? 'text-yellow-100' : 'text-amber-300'}`} />
                    <span className="text-[10px] font-black tracking-[0.18em] uppercase text-yellow-100/95">
                      {winPopup.subtitle}
                    </span>
                    <Sparkles className={`w-4 h-4 ${winPopup.isBig ? 'text-yellow-100' : 'text-amber-300'}`} />
                  </div>

                  <div
                    className={`font-black tracking-wider leading-none drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)] ${
                      winPopup.isBig
                        ? 'text-3xl text-yellow-100'
                        : 'text-2xl text-amber-300'
                    }`}
                  >
                    {winPopup.isBig ? 'BIG WIN' : 'WIN'}
                  </div>

                  <div className="mt-2.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-black/45 border border-yellow-300/60 px-4 py-1.5 shadow-inner">
                    <span className="text-lg leading-none">💎</span>
                    <span className="text-xl font-black tracking-wide text-white drop-shadow">
                      {winPopup.amount.toLocaleString()}
                    </span>
                  </div>

                  <div className="mt-2 text-[10px] font-semibold text-white/80">
                    Tap to dismiss
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Win / Status Strip */}
          <div className="mt-1.5 flex items-center justify-between px-2 py-1 rounded-lg bg-black/45 text-xs">
            <span className="text-purple-200 font-semibold">
              {freeSpins > 0 ? `Free Spins: ${freeSpins}` : `Total Bet: 💎 ${totalCost.toLocaleString()}`}
            </span>
            <span className="font-black text-amber-300">
              {lastWin > 0 ? `WIN +💎 ${lastWin.toLocaleString()}` : 'Ready'}
            </span>
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="mx-3 mb-1.5 px-3 py-1 rounded-lg bg-amber-400 text-zinc-950 font-extrabold text-xs text-center shadow">
          {toastMsg}
        </div>
      )}

      {/* Bottom Controls: Lines, Cost, MAX, SPIN */}
      <div className="px-3 pb-3 pt-1 bg-black/40 border-t border-white/10">
        <div className="grid grid-cols-12 gap-1.5 items-center">
          {/* Lines */}
          <button
            type="button"
            disabled={spinning}
            onClick={() =>
              setLines((prev) => LINES_OPTIONS[(LINES_OPTIONS.indexOf(prev) + 1) % LINES_OPTIONS.length])
            }
            className="col-span-3 py-1.5 px-1 rounded-xl bg-purple-800/80 hover:bg-purple-700 border border-purple-400/40 text-center"
          >
            <div className="text-[10px] text-purple-200 font-semibold">Lines</div>
            <div className="text-sm font-black text-white">{lines}</div>
          </button>

          {/* Cost */}
          <button
            type="button"
            disabled={spinning}
            onClick={() =>
              setCostPerLine(
                (prev) => COST_OPTIONS[(COST_OPTIONS.indexOf(prev) + 1) % COST_OPTIONS.length]
              )
            }
            className="col-span-3 py-1.5 px-1 rounded-xl bg-purple-800/80 hover:bg-purple-700 border border-purple-400/40 text-center"
          >
            <div className="text-[10px] text-purple-200 font-semibold">Cost</div>
            <div className="text-sm font-black text-cyan-300">💎 {costPerLine}</div>
          </button>

          {/* MAX */}
          <button
            type="button"
            disabled={spinning}
            onClick={() => {
              setLines(9);
              setCostPerLine(COST_OPTIONS[COST_OPTIONS.length - 1]);
            }}
            className="col-span-2 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-600 border border-indigo-300/40 font-black text-xs tracking-wide"
          >
            MAX
          </button>

          {/* SPIN / Long Press Auto-Spin */}
          <button
            type="button"
            onClick={() => {
              if (autoSpin) {
                setAutoSpin(false);
              } else {
                handleSpin();
              }
            }}
            onMouseDown={() => {
              longPressTimerRef.current = window.setTimeout(() => {
                setAutoSpin(true);
                showToast('Auto-Spin ON (Tap to stop)');
              }, 600);
            }}
            onMouseUp={() => {
              if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
            }}
            onTouchStart={() => {
              longPressTimerRef.current = window.setTimeout(() => {
                setAutoSpin(true);
                showToast('Auto-Spin ON (Tap to stop)');
              }, 600);
            }}
            onTouchEnd={() => {
              if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
            }}
            className={`col-span-4 py-1.5 px-2 rounded-xl font-black text-center shadow-lg border transition ${
              autoSpin
                ? 'bg-gradient-to-b from-amber-400 to-orange-600 text-zinc-950 border-yellow-200'
                : 'bg-gradient-to-b from-cyan-400 to-blue-600 text-white border-cyan-200'
            }`}
          >
            <div className="text-sm leading-tight tracking-wider">
              {autoSpin ? 'STOP' : freeSpins > 0 ? `FREE (${freeSpins})` : 'SPIN'}
            </div>
            <div className="text-[8px] font-semibold opacity-90 leading-tight">
              {autoSpin ? 'Auto-spinning' : 'Long press to auto-spin'}
            </div>
          </button>
        </div>
      </div>

      {/* ODDS & RULES MODAL (4 Pages matching Crazy Zoo) */}
      {showOddsModal && (
        <div className="absolute inset-0 z-30 bg-black/75 flex items-center justify-center p-3">
          <div className="w-full rounded-2xl bg-gradient-to-b from-[#581c87] to-[#2e1065] border-2 border-purple-300/50 p-3 text-white shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <span className="mx-auto px-5 py-1 rounded-full bg-amber-400 text-purple-950 font-black text-base tracking-wider shadow">
                ODDS
              </span>
              <button
                type="button"
                onClick={() => setShowOddsModal(false)}
                className="w-7 h-7 rounded-lg bg-pink-600 hover:bg-pink-500 flex items-center justify-center font-black"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Page 1: 8 Animal Payouts */}
            {oddsPage === 0 && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                {(['cat', 'dog', 'rabbit', 'sheep', 'dolphin', 'lion', 'eagle', 'panda'] as SymbolId[]).map(
                  (symId) => {
                    const cfg = SYMBOLS[symId];
                    return (
                      <div
                        key={symId}
                        className="flex items-center gap-2 bg-black/30 border border-purple-300/20 rounded-xl p-1.5"
                      >
                        <SymbolArtwork id={symId} size={40} />
                        <div className="font-extrabold text-[11px] leading-tight text-amber-200">
                          {cfg.payouts[5] && <div>5 X {cfg.payouts[5]}</div>}
                          {cfg.payouts[4] && <div>4 X {cfg.payouts[4]}</div>}
                          {cfg.payouts[3] && <div>3 X {cfg.payouts[3]}</div>}
                          {cfg.payouts[2] && <div>2 X {cfg.payouts[2]}</div>}
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            )}

            {/* Page 2: WILD & SCATTER */}
            {oddsPage === 1 && (
              <div className="space-y-3 text-xs py-1">
                <div className="bg-black/30 rounded-xl p-3 border border-purple-300/20">
                  <div className="flex items-center justify-around mb-2">
                    <SymbolArtwork id="wild" size={54} />
                    <div className="font-extrabold text-amber-200 text-sm">
                      <div>5 X 600</div>
                      <div>4 X 200</div>
                      <div>3 X 100</div>
                    </div>
                  </div>
                  <p className="text-purple-100 text-[11px] leading-snug">
                    Wild can replace other icons except bonus, scatter, super.
                  </p>
                </div>

                <div className="bg-black/30 rounded-xl p-3 border border-purple-300/20">
                  <div className="flex items-center justify-around mb-2">
                    <SymbolArtwork id="scatter" size={54} />
                    <div className="font-extrabold text-amber-200 text-sm">
                      <div>5 X 36 Spin</div>
                      <div>4 X 12 Spin</div>
                      <div>3 X 6 Spin</div>
                    </div>
                  </div>
                  <p className="text-purple-100 text-[11px] leading-snug">
                    Landing 3 or more of the Scatter symbols anywhere in consecutive paylines triggers the Scatter.
                  </p>
                </div>
              </div>
            )}

            {/* Page 3: BONUS & SUPER */}
            {oddsPage === 2 && (
              <div className="space-y-3 text-xs py-2 text-center">
                <div className="bg-black/30 rounded-xl p-3 border border-purple-300/20 flex flex-col items-center">
                  <SymbolArtwork id="bonus" size={56} />
                  <p className="mt-2 text-purple-100 text-[11px] leading-snug">
                    Landing 3 or more of the Bonus symbols anywhere in consecutive paylines triggers free chests.
                  </p>
                </div>

                <div className="bg-black/30 rounded-xl p-3 border border-purple-300/20 flex flex-col items-center">
                  <SymbolArtwork id="super" size={56} />
                  <p className="mt-2 text-purple-100 text-[11px] leading-snug">
                    5 super icons appear on the payline and you will receive 70% of the diamonds in the super prize pool!
                  </p>
                </div>
              </div>
            )}

            {/* Page 4: 9 Paylines Diagram */}
            {oddsPage === 3 && (
              <div className="py-1">
                <p className="text-center text-[11px] text-purple-100 mb-2">
                  All symbols (Bonus and Scatter excluded) count in consecutive paylines from left to right
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {PAYLINES.map((pattern, idx) => (
                    <div key={idx} className="bg-black/35 rounded-lg p-1.5 border border-purple-300/20">
                      <div className="text-[10px] font-black text-amber-300 mb-1">{idx + 1}</div>
                      <div className="grid grid-cols-5 gap-0.5">
                        {[0, 1, 2].map((r) =>
                          [0, 1, 2, 3, 4].map((c) => (
                            <div
                              key={`${r}-${c}`}
                              className={`h-2 rounded-[2px] ${
                                pattern[c] === r ? 'bg-amber-200' : 'bg-white/15'
                              }`}
                            />
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Page Dots & Switcher */}
            <div className="flex items-center justify-between mt-3 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setOddsPage((p) => (p + 3) % 4)}
                className="px-2.5 py-1 rounded bg-white/15 text-xs font-bold"
              >
                Prev
              </button>
              <div className="flex items-center gap-2">
                {[0, 1, 2, 3].map((dot) => (
                  <button
                    key={dot}
                    type="button"
                    onClick={() => setOddsPage(dot)}
                    className={`w-2.5 h-2.5 rounded-full ${
                      oddsPage === dot ? 'bg-white scale-110' : 'bg-white/35'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setOddsPage((p) => (p + 1) % 4)}
                className="px-2.5 py-1 rounded bg-white/15 text-xs font-bold"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Spin Record Modal */}
      {showHistoryModal && (
        <div className="absolute inset-0 z-30 bg-black/75 flex items-center justify-center p-3">
          <div className="w-full max-h-[80%] flex flex-col rounded-2xl bg-[#2e1065] border border-purple-300/40 p-3 text-white">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="font-extrabold text-sm text-amber-300">Spin Record</span>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="w-6 h-6 rounded bg-pink-600 flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="overflow-y-auto mt-2 space-y-1.5 text-xs">
              {history.length === 0 ? (
                <div className="text-center text-purple-200 py-6">No spins yet</div>
              ) : (
                history.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between bg-black/30 rounded-lg px-2.5 py-1.5"
                  >
                    <span className="text-purple-200">{item.time}</span>
                    <span>Bet: 💎 {item.bet}</span>
                    <span className={item.win > 0 ? 'text-amber-300 font-bold' : 'text-zinc-400'}>
                      {item.win > 0 ? `+💎 ${item.win}` : item.note}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

export const CrazyZooSlotGame = CrazyZooGame;
export default CrazyZooGame;