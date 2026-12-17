import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Rocket,
  Flame,
  Gem,
  Trophy,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../../../context/AppContext';
import { soundEngine } from '../../../utils/soundEffects';
import { runExclusiveWalletAction } from '../../../utils/chatzoWalletSync';
import {
  clampPayoutToRoundCap,
  ensureGameWinControllerSubscribed,
  getSharedRoomRoundId,
  lockAndResolveRocketCrashRound,
  preloadUserDailyGameStats,
  recordGameRoundSettlement,
  submitSharedRoundBet,
  subscribeToRoomGameBroadcast,
} from '../../../services/gameWinControllerService';

const BET_PRESETS = [100, 500, 1000, 5000, 10000];

interface RocketCrashGameProps {
  soundMuted: boolean;
}

export const RocketCrashGame: React.FC<RocketCrashGameProps> = ({ soundMuted }) => {
  const { user, activeRoom, spendCoins, awardGameWin, sendRoomMessage, showToast } = useApp();
  const roomId = activeRoom?.id || 'global_lobby';
  const playableBalance = user.diamonds || 0;

  const [phase, setPhase] = useState<'countdown' | 'flying' | 'crashed'>('countdown');
  const [countdown, setCountdown] = useState<number>(5);
  const [betAmount, setBetAmount] = useState<number>(500);
  const [hasPlacedBet, setHasPlacedBet] = useState<boolean>(false);
  const [hasCashedOut, setHasCashedOut] = useState<boolean>(false);
  const [currentMultiplier, setCurrentMultiplier] = useState<number>(1.0);
  const [crashMultiplier, setCrashMultiplier] = useState<number>(2.5);
  const [cashedOutAmount, setCashedOutAmount] = useState<number | null>(null);
  const [crashHistory, setCrashHistory] = useState<number[]>([1.85, 3.42, 1.2, 5.8, 2.15, 12.4]);

  const flightIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const hasPlacedBetRef = useRef<boolean>(hasPlacedBet);
  const betAmountRef = useRef<number>(betAmount);
  const hasCashedOutRef = useRef<boolean>(hasCashedOut);
  const roundSettledRef = useRef<boolean>(false);
  const roomIdRef = useRef<string>(roomId);
  const currentRoundIdRef = useRef<string>('');
  const lockedRoundCapRef = useRef<number>(0);

  hasPlacedBetRef.current = hasPlacedBet;
  betAmountRef.current = betAmount;
  hasCashedOutRef.current = hasCashedOut;
  roomIdRef.current = roomId;

  useEffect(() => {
    ensureGameWinControllerSubscribed();
    void preloadUserDailyGameStats(user?.id);
    currentRoundIdRef.current = getSharedRoomRoundId(roomIdRef.current, 'rocket_crash', 15000);
    const unsub = subscribeToRoomGameBroadcast(roomIdRef.current, 'rocket_crash', (broadcast) => {
      if (!isMountedRef.current) return;
      if (broadcast.roundId === currentRoundIdRef.current && broadcast.maxRoundPayoutCap > 0) {
        lockedRoundCapRef.current = broadcast.maxRoundPayoutCap;
      }
    });
    return () => unsub();
  }, [user?.id, roomId]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (flightIntervalRef.current) clearInterval(flightIntervalRef.current);
    };
  }, []);

  // Auto Countdown loop
  useEffect(() => {
    let timer: NodeJS.Timeout;

    if (phase === 'countdown') {
      if (countdown > 0) {
        timer = setTimeout(() => {
          if (isMountedRef.current) setCountdown((prev) => prev - 1);
        }, 1000);
      } else {
        // Launch flight!
        startFlight();
      }
    } else if (phase === 'crashed') {
      timer = setTimeout(() => {
        if (!isMountedRef.current) return;
        // Reset for next round with fresh shared room round ID
        currentRoundIdRef.current = getSharedRoomRoundId(roomIdRef.current, 'rocket_crash', 15000);
        lockedRoundCapRef.current = 0;
        setPhase('countdown');
        setCountdown(5);
        setHasPlacedBet(false);
        setHasCashedOut(false);
        setCashedOutAmount(null);
        setCurrentMultiplier(1.0);
      }, 3500);
    }

    return () => clearTimeout(timer);
  }, [phase, countdown]);

  const startFlight = async () => {
    if (!isMountedRef.current) return;
    if (flightIntervalRef.current) clearInterval(flightIntervalRef.current);

    roundSettledRef.current = false;
    const flightHasBet = hasPlacedBetRef.current;
    const flightBetAmount = betAmountRef.current;

    const locked = await lockAndResolveRocketCrashRound({
      roomId: roomIdRef.current,
      roundId: currentRoundIdRef.current,
      userId: user?.id,
      hasPlacedBet: flightHasBet,
      betAmount: flightBetAmount,
    });

    if (!isMountedRef.current) return;
    lockedRoundCapRef.current = locked.maxRoundPayoutCap;

    const point = locked.crashMultiplier;
    setCrashMultiplier(point);
    setPhase('flying');
    setCurrentMultiplier(1.0);

    soundEngine.playRocketIgnition();

    const startTime = Date.now();
    const interval = setInterval(() => {
      if (!isMountedRef.current) {
        clearInterval(interval);
        return;
      }
      const elapsed = (Date.now() - startTime) / 1000;
      // Exponential multiplier growth
      const mult = Math.round((1.0 + Math.pow(elapsed * 0.7, 1.8)) * 100) / 100;

      if (mult >= point) {
        // CRASH!
        clearInterval(interval);
        setCurrentMultiplier(point);
        setPhase('crashed');
        setCrashHistory((prev) => [point, ...prev.slice(0, 7)]);
        soundEngine.playError();

        if (flightHasBet && !hasCashedOutRef.current && !roundSettledRef.current) {
          roundSettledRef.current = true;
          recordGameRoundSettlement({
            gameId: 'rocket_crash',
            userId: user?.id,
            userName: user?.name,
            userAvatar: user?.avatar,
            totalBet: flightBetAmount,
            totalPayout: 0,
          });
        }
      } else {
        setCurrentMultiplier(mult);
      }
    }, 60);

    flightIntervalRef.current = interval;
  };

  const handlePlaceBet = () => {
    if (phase !== 'countdown') return;
    if (hasPlacedBet) {
      // Cancel bet
      awardGameWin(betAmount, 'Rocket Bet Refund');
      setHasPlacedBet(false);
      void submitSharedRoundBet({
        roomId: roomIdRef.current,
        gameId: 'rocket_crash',
        roundId: currentRoundIdRef.current,
        userId: user?.id,
        betsDelta: { flight: -betAmount },
      });
      showToast('Bet cancelled and refunded.', 'info');
      return;
    }

    void runExclusiveWalletAction(
      'rocket-crash:bet',
      () => {
        if (playableBalance < betAmount) {
          soundEngine.playError();
          showToast(`Need ${betAmount.toLocaleString()} 💎 Diamonds to place bet!`, 'error');
          return;
        }

        const success = spendCoins(betAmount, '🚀 Bet in Turbo Rocket Crash');
        if (!success) return;

        soundEngine.playClick();
        setHasPlacedBet(true);
        void submitSharedRoundBet({
          roomId: roomIdRef.current,
          gameId: 'rocket_crash',
          roundId: currentRoundIdRef.current,
          userId: user?.id,
          userName: user?.name,
          userAvatar: user?.avatar,
          betsDelta: { flight: betAmount },
        });
        showToast(`Bet placed (${betAmount.toLocaleString()} 💎 Diamonds)! Cash out before it crashes!`, 'success');
      },
      { cooldownMs: 200 }
    );
  };

  const handleCashOut = () => {
    if (phase !== 'flying' || !hasPlacedBet || hasCashedOut) return;

    const rawWon = Math.floor(betAmount * currentMultiplier);
    const won = clampPayoutToRoundCap(rawWon, lockedRoundCapRef.current);
    hasCashedOutRef.current = true;
    setHasCashedOut(true);
    setCashedOutAmount(won);

    if (!roundSettledRef.current) {
      roundSettledRef.current = true;
      recordGameRoundSettlement({
        gameId: 'rocket_crash',
        userId: user?.id,
        userName: user?.name,
        userAvatar: user?.avatar,
        totalBet: betAmount,
        totalPayout: won,
      });
    }

    awardGameWin(won, 'Rocket Crash');
    soundEngine.playCoinWin();
    try {
      confetti({
        particleCount: 70,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#38bdf8', '#f59e0b', '#10b981'],
      });
    } catch {}

    if (won >= 2000) {
      sendRoomMessage(
        `🚀 [ROCKET CRASH] @${user.name} cashed out +${won.toLocaleString()} 💎 Diamonds at ${currentMultiplier}x! 🔥`
      );
    }
  };

  return (
    <div className="flex flex-col items-center space-y-3 w-full">
      {/* Crash History Bar */}
      <div className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 flex items-center justify-between">
        <span className="text-[10px] font-bold text-[#64748B] shrink-0 mr-2">HISTORY:</span>
        <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar">
          {crashHistory.map((val, idx) => (
            <span
              key={idx}
              className={`text-[9.5px] font-black px-1.5 py-0.5 rounded tabular-nums ${
                val >= 5
                  ? 'bg-[#F59E0B] text-white'
                  : val >= 2
                  ? 'bg-emerald-50 text-[#10B981] border border-emerald-200'
                  : 'bg-white text-[#64748B] border border-[#E2E8F0]'
              }`}
            >
              {val.toFixed(2)}x
            </span>
          ))}
        </div>
      </div>

      {/* Flight Canvas Stage */}
      <div className="w-full h-48 rounded-2xl bg-gradient-to-br from-[#EEF2FF] via-[#E0F2FE] to-[#F5F3FF] border border-[#E2E8F0] p-4 relative overflow-hidden flex flex-col items-center justify-center shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
        {/* Subtle grid dots */}
        <div className="absolute inset-0 opacity-40 bg-[radial-gradient(#6366F1_1px,transparent_1px)] [background-size:16px_16px]" />

        {/* Phase Display */}
        {phase === 'countdown' && (
          <div className="flex flex-col items-center z-10 space-y-2">
            <span className="text-4xl animate-bounce">🚀</span>
            <div className="text-xs font-black text-[#6366F1] uppercase tracking-widest">
              NEXT LAUNCH IN
            </div>
            <div className="text-3xl font-black text-[#0F172A] tabular-nums">
              00:0{countdown}s
            </div>
          </div>
        )}

        {phase === 'flying' && (
          <div className="flex flex-col items-center z-10">
            <motion.div
              animate={{ y: [-4, 4, -4], rotate: [-2, 2, -2] }}
              transition={{ repeat: Infinity, duration: 0.5 }}
              className="text-5xl filter drop-shadow-[0_4px_12px_rgba(99,102,241,0.35)]"
            >
              🚀
            </motion.div>
            <div className="text-4xl font-black text-[#6366F1] tracking-tight mt-1 tabular-nums">
              {currentMultiplier.toFixed(2)}x
            </div>
            <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-widest mt-0.5">
              Current Altitude
            </span>
          </div>
        )}

        {phase === 'crashed' && (
          <div className="flex flex-col items-center z-10 animate-in zoom-in-75">
            <span className="text-4xl mb-1">💥</span>
            <div className="text-sm font-black text-rose-600 uppercase tracking-wider">
              CRASHED AT
            </div>
            <div className="text-3xl font-black text-rose-600 tabular-nums">
              {crashMultiplier.toFixed(2)}x
            </div>
            <span className="text-[10px] text-[#64748B] mt-1">Next flight launching soon...</span>
          </div>
        )}

        {/* User Cashout Badge */}
        {hasCashedOut && cashedOutAmount && (
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#10B981] text-white font-black text-xs shadow-md animate-bounce flex items-center space-x-1 tabular-nums">
            <Gem className="w-3.5 h-3.5" />
            <span>CASHED OUT: +{cashedOutAmount.toLocaleString()}</span>
          </div>
        )}
      </div>

      {/* Main Action Button */}
      {phase === 'flying' && hasPlacedBet && !hasCashedOut ? (
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={handleCashOut}
          className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#10B981] to-teal-500 text-white font-black text-base uppercase tracking-wider shadow-lg shadow-emerald-500/30 hover:brightness-110 active:scale-95 cursor-pointer flex items-center justify-center space-x-2 tabular-nums"
        >
          <Gem className="w-5 h-5" />
          <span>CASH OUT (+{Math.floor(betAmount * currentMultiplier).toLocaleString()} 💎)</span>
        </motion.button>
      ) : (
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={handlePlaceBet}
          disabled={phase !== 'countdown'}
          className={`w-full py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider flex items-center justify-center space-x-2 shadow-md transition select-none ${
            phase !== 'countdown'
              ? 'bg-[#F1F5F9] text-[#94A3B8] border border-[#E2E8F0] cursor-not-allowed'
              : hasPlacedBet
              ? 'bg-rose-600 border border-rose-500 text-white cursor-pointer'
              : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-[0_6px_18px_rgba(99,102,241,0.3)] hover:brightness-110 cursor-pointer active:scale-95'
          }`}
        >
          <Rocket className="w-4 h-4" />
          <span className="tabular-nums">
            {phase !== 'countdown'
              ? 'FLIGHT IN PROGRESS'
              : hasPlacedBet
              ? `BET PLACED (TAP TO CANCEL)`
              : `BET FOR ${betAmount.toLocaleString()} 💎`}
          </span>
        </motion.button>
      )}

      {/* Chips Selection Row */}
      <div className="w-full grid grid-cols-5 gap-1.5 pt-2 border-t border-[#E2E8F0]">
        {BET_PRESETS.map((amt) => (
          <button
            key={amt}
            type="button"
            onClick={() => setBetAmount(amt)}
            disabled={hasPlacedBet || phase !== 'countdown'}
            className={`py-2 rounded-xl text-center border text-[11px] font-black transition cursor-pointer tabular-nums ${
              betAmount === amt
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-[#6366F1] shadow-sm'
                : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A] hover:bg-[#EEF2FF]'
            }`}
          >
            {amt >= 1000 ? `${amt / 1000}K` : amt}
          </button>
        ))}
      </div>
    </div>
  );
};
