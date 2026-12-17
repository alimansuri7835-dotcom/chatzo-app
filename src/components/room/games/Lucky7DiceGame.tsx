import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { DEFAULT_AVATAR_DATA_URI } from '../../../utils/freshPlaceholders';
import {
  X,
  Gem,
  Dices,
  Trophy,
  Flame,
  Volume2,
  Clock,
  Sparkles,
  Users,
  ShieldAlert,
  ArrowRight,
  PlusCircle,
} from 'lucide-react';
import {
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  increment,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import { useApp } from '../../../context/AppContext';
import { User } from '../../../types';
import { soundEngine } from '../../../utils/soundEffects';
import { runExclusiveWalletAction } from '../../../utils/chatzoWalletSync';
import confetti from 'canvas-confetti';

export type Lucky7Choice = 'low' | 'seven' | 'high';

export interface Lucky7Bet {
  userId: string;
  userName: string;
  userAvatar: string;
  amount: number;
  choice: Lucky7Choice;
  timestamp: number;
}

export interface Lucky7Winner {
  userId: string;
  userName: string;
  payout: number;
}

export interface Lucky7GameState {
  status: 'betting' | 'rolling' | 'settled';
  roundId: number;
  countdown: number;
  dice1: number;
  dice2: number;
  sum: number;
  outcome: Lucky7Choice | null;
  bets: Lucky7Bet[];
  winners: Lucky7Winner[];
  lastUpdated: number;
}

interface Lucky7DiceGameProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  user: User;
  isHost?: boolean;
  onOpenRecharge?: () => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const CHIP_VALUES = [100, 500, 1000, 5000];

// Visual 3D Dice Face component
const DiceFace: React.FC<{ value: number; rolling?: boolean }> = ({ value, rolling }) => {
  const dotsMap: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };

  const activeDots = dotsMap[value] || [4];

  return (
    <div
      className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-white via-slate-50 to-slate-200 border-2 border-[#E2E8F0] shadow-[0_8px_20px_rgba(15,23,42,0.12)] p-2.5 grid grid-cols-3 grid-rows-3 gap-1 select-none transition-transform duration-300 ${
        rolling ? 'animate-spin' : 'hover:scale-105'
      }`}
    >
      {Array.from({ length: 9 }).map((_, i) => (
        <div key={i} className="flex items-center justify-center">
          {activeDots.includes(i) && (
            <div
              className={`rounded-full shadow-inner ${
                value === 1 ? 'w-3 h-3 bg-rose-600' : 'w-2.5 h-2.5 bg-slate-900'
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
};

export const Lucky7DiceGame: React.FC<Lucky7DiceGameProps> = ({
  isOpen,
  onClose,
  roomId,
  user,
  isHost = false,
  onOpenRecharge,
  showToast,
}) => {
  const { spendCoins, awardGameWin } = useApp();
  const playableBalance = user.diamonds ?? 0;
  const [selectedChip, setSelectedChip] = useState<number>(100);
  const [isPlacingBet, setIsPlacingBet] = useState(false);
  const [gameState, setGameState] = useState<Lucky7GameState>({
    status: 'betting',
    roundId: 1,
    countdown: 15,
    dice1: 3,
    dice2: 4,
    sum: 7,
    outcome: null,
    bets: [],
    winners: [],
    lastUpdated: Date.now(),
  });

  const rollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextRoundTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (rollTimeoutRef.current) clearTimeout(rollTimeoutRef.current);
      if (nextRoundTimeoutRef.current) clearTimeout(nextRoundTimeoutRef.current);
    };
  }, []);

  // Real-time synchronization to Firestore doc: rooms/{roomId}/game_state/lucky7
  useEffect(() => {
    if (!isOpen || !roomId) return;

    const gameDocRef = doc(db, 'rooms', roomId, 'game_state', 'lucky7');

    const unsubscribe = onSnapshot(
      gameDocRef,
      async (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data() as Lucky7GameState;
          setGameState(data);
        } else {
          // Initialize game state in Cloud Firestore
          const initialData: Lucky7GameState = {
            status: 'betting',
            roundId: 1,
            countdown: 15,
            dice1: 3,
            dice2: 4,
            sum: 7,
            outcome: null,
            bets: [],
            winners: [],
            lastUpdated: Date.now(),
          };
          await setDoc(gameDocRef, initialData).catch(console.warn);
        }
      },
      (err) => {
        console.warn('Lucky7 game listener notice:', err);
      }
    );

    return () => {
      unsubscribe();
      if (rollTimeoutRef.current) clearTimeout(rollTimeoutRef.current);
      if (nextRoundTimeoutRef.current) clearTimeout(nextRoundTimeoutRef.current);
    };
  }, [isOpen, roomId]);

  // Host/Client countdown timer driver
  useEffect(() => {
    if (!isOpen || !roomId || gameState.status !== 'betting') return;

    const timer = setInterval(async () => {
      const gameDocRef = doc(db, 'rooms', roomId, 'game_state', 'lucky7');

      if (gameState.countdown > 1) {
        // Decrease countdown locally or in doc
        if (isHost || Date.now() - gameState.lastUpdated > 1500) {
          updateDoc(gameDocRef, {
            countdown: increment(-1),
            lastUpdated: Date.now(),
          }).catch(() => {});
        }
      } else {
        // Trigger roll
        clearInterval(timer);
        triggerRollResult();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, roomId, gameState.status, gameState.countdown, isHost]);

  // Execute Dice Roll and Atomic Payout Calculation
  const triggerRollResult = async () => {
    const gameDocRef = doc(db, 'rooms', roomId, 'game_state', 'lucky7');

    try {
      // Atomic guard: only 1 client transitions 'betting' -> 'rolling'
      const claimedRoll = await runTransaction(db, async (tx) => {
        const snap = await tx.get(gameDocRef);
        if (!snap.exists()) return false;
        const data = snap.data() as Lucky7GameState;
        if (data.status !== 'betting') return false;
        tx.update(gameDocRef, {
          status: 'rolling',
          lastUpdated: Date.now(),
        });
        return true;
      });
      if (!claimedRoll) return;

      soundEngine.playCoinReward();

      // After 2.5s dice roll tumble animation, calculate winners from fresh snapshot
      if (rollTimeoutRef.current) clearTimeout(rollTimeoutRef.current);
      rollTimeoutRef.current = setTimeout(async () => {
        if (!isMountedRef.current) return;
        const d1 = Math.floor(Math.random() * 6) + 1;
        const d2 = Math.floor(Math.random() * 6) + 1;
        const sum = d1 + d2;
        const outcome: Lucky7Choice = sum < 7 ? 'low' : sum === 7 ? 'seven' : 'high';

        const freshSnap = await getDoc(gameDocRef);
        const currentBets: Lucky7Bet[] = freshSnap.exists()
          ? (Array.isArray(freshSnap.data()?.bets) ? freshSnap.data().bets : [])
          : [];
        const winnersList: Lucky7Winner[] = [];

        for (const b of currentBets) {
          if (b.choice === outcome) {
            const mult = outcome === 'seven' ? 5 : 2;
            const payout = b.amount * mult;
            winnersList.push({
              userId: b.userId,
              userName: b.userName,
              payout,
            });

            // Atomically credit winner Diamonds in Firestore
            try {
              const winnerUserRef = doc(db, 'users', b.userId);
              await updateDoc(winnerUserRef, {
                diamonds: increment(payout),
                updatedAt: serverTimestamp(),
              });
            } catch (payoutErr) {
              console.warn('Payout error for winner:', payoutErr);
            }
          }
        }

        // Update settled state
        await updateDoc(gameDocRef, {
          status: 'settled',
          dice1: d1,
          dice2: d2,
          sum,
          outcome,
          winners: winnersList,
          lastUpdated: Date.now(),
        });

        // Trigger celebratory sound & confetti if current user won
        const myWin = winnersList.find((w) => w.userId === user.id);
        if (myWin && isMountedRef.current) {
          soundEngine.playLevelUp();
          try {
            confetti({ particleCount: 60, spread: 80, origin: { y: 0.5 } });
          } catch {}
          showToast(`🏆 YOU WON +${myWin.payout.toLocaleString()} 💎 DIAMONDS! (Dice sum: ${sum})`, 'success');
        }

        // Auto-restart next round after 5 seconds
        if (nextRoundTimeoutRef.current) clearTimeout(nextRoundTimeoutRef.current);
        nextRoundTimeoutRef.current = setTimeout(async () => {
          if (!isMountedRef.current) return;
          await updateDoc(gameDocRef, {
            status: 'betting',
            roundId: increment(1),
            countdown: 15,
            bets: [],
            winners: [],
            outcome: null,
            lastUpdated: Date.now(),
          }).catch(() => {});
        }, 5000);
      }, 2500);
    } catch (e) {
      console.warn('Roll error:', e);
    }
  };

  // Place Bet with Atomic Coin Deduction from Cloud Firestore
  const handlePlaceBet = async (choice: Lucky7Choice) => {
    if (gameState.status !== 'betting') {
      showToast('Betting is closed for this round! Wait for next roll.', 'info');
      return;
    }

    await runExclusiveWalletAction(
      `lucky7:bet:${choice}`,
      async () => {
        if (playableBalance < selectedChip) {
          soundEngine.playError();
          showToast('Insufficient Diamonds! Recharge your wallet to bet.', 'error');
          onOpenRecharge?.();
          return;
        }

        setIsPlacingBet(true);
        soundEngine.playClick();

        const gameDocRef = doc(db, 'rooms', roomId, 'game_state', 'lucky7');
        let betDeducted = false;

    try {
      // 1. Deduct bet atomically from Diamonds (updates state + localStorage + Firestore)
      betDeducted = spendCoins(selectedChip, '🎲 Bet in Lucky 7 Dice');
      if (!betDeducted) {
        soundEngine.playError();
        showToast('Insufficient Diamonds! Recharge your wallet to bet.', 'error');
        onOpenRecharge?.();
        return;
      }

      // 2. Append bet to Firestore room game state
      const newBet: Lucky7Bet = {
        userId: user.id,
        userName: user.name || 'Player',
        userAvatar: user.avatar || '',
        amount: selectedChip,
        choice,
        timestamp: Date.now(),
      };

      await runTransaction(db, async (transaction) => {
        const gameSnap = await transaction.get(gameDocRef);
        if (!gameSnap.exists()) return;
        const currentData = gameSnap.data() as Lucky7GameState;
        const prevBets = Array.isArray(currentData.bets) ? currentData.bets : [];
        transaction.update(gameDocRef, {
          bets: [...prevBets, newBet],
          lastUpdated: Date.now(),
        });
      });

      showToast(`Placed ${selectedChip.toLocaleString()} 💎 bet on ${choice.toUpperCase()}! 🎲`, 'success');
    } catch (err: any) {
      if (betDeducted) {
        awardGameWin(selectedChip, 'Lucky 7 Dice Bet Refund');
      }
      console.error('Error placing Lucky7 bet:', err);
      showToast('Error placing bet. Please retry.', 'error');
        } finally {
          setIsPlacingBet(false);
        }
      },
      { cooldownMs: 180 }
    );
  };

  if (!isOpen) return null;

  // Calculate current total pool for choices
  const bets = gameState.bets || [];
  const lowTotal = bets.filter((b) => b.choice === 'low').reduce((s, b) => s + b.amount, 0);
  const sevenTotal = bets.filter((b) => b.choice === 'seven').reduce((s, b) => s + b.amount, 0);
  const highTotal = bets.filter((b) => b.choice === 'high').reduce((s, b) => s + b.amount, 0);

  const myBets = bets.filter((b) => b.userId === user.id);
  const myTotalBet = myBets.reduce((s, b) => s + b.amount, 0);

  const modalNode = (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[999] isolate pointer-events-auto flex items-center justify-center p-3 sm:p-4 bg-slate-900/55 backdrop-blur-md animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] overflow-hidden text-[#0F172A] flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="p-3.5 border-b border-[#E2E8F0] flex items-center justify-between bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF]">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#F59E0B] to-amber-500 flex items-center justify-center shadow-sm">
              <Dices className="w-5 h-5 text-white stroke-[2.4]" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <h3 className="text-sm font-black text-[#0F172A]">Lucky 7 • Dice Roll</h3>
                <span className="px-1.5 py-0.2 rounded-full bg-rose-50 border border-rose-200 text-[8px] font-black text-rose-600 uppercase animate-pulse">
                  LIVE
                </span>
              </div>
              <p className="text-[10px] text-[#64748B]">Round #{gameState.roundId} • Multi-Device Synced</p>
            </div>
          </div>

          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="p-2 rounded-full bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition active:scale-95 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Dice Arena & Status Bar */}
        <div className="p-4 flex flex-col items-center bg-[#F8FAFC] border-b border-[#E2E8F0]">
          {/* Status & Countdown */}
          <div className="flex items-center space-x-2 mb-3">
            {gameState.status === 'betting' && (
              <div className="flex items-center space-x-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-[#D97706] text-xs font-black tabular-nums">
                <Clock className="w-3.5 h-3.5 animate-spin" />
                <span>Betting Closes in {gameState.countdown}s</span>
              </div>
            )}
            {gameState.status === 'rolling' && (
              <div className="flex items-center space-x-1.5 px-3 py-1 rounded-full bg-[#EEF2FF] border border-[#6366F1]/30 text-[#6366F1] text-xs font-black animate-pulse">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Rolling Dice Now...</span>
              </div>
            )}
            {gameState.status === 'settled' && (
              <div className="flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#10B981] text-xs font-black tabular-nums">
                <Trophy className="w-3.5 h-3.5" />
                <span>
                  Result: {gameState.sum} ({gameState.outcome?.toUpperCase()})
                </span>
              </div>
            )}
          </div>

          {/* 3D Dice Display */}
          <div className="flex items-center space-x-5 py-2">
            <DiceFace value={gameState.dice1} rolling={gameState.status === 'rolling'} />
            <div className="text-xl font-black text-[#6366F1]">+</div>
            <DiceFace value={gameState.dice2} rolling={gameState.status === 'rolling'} />
            <div className="text-xl font-black text-[#64748B]">=</div>
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#F59E0B] to-amber-500 text-white font-black text-xl flex items-center justify-center shadow-md tabular-nums">
              {gameState.status === 'rolling' ? '?' : gameState.sum}
            </div>
          </div>
        </div>

        {/* 3 Betting Choices: LOW (2x) | LUCKY 7 (5x) | HIGH (2x) */}
        <div className="p-3.5 grid grid-cols-3 gap-2">
          {/* Choice 1: LOW (2-6) */}
          <button
            type="button"
            disabled={gameState.status !== 'betting' || isPlacingBet}
            onClick={() => handlePlaceBet('low')}
            className={`p-3 rounded-2xl border-2 flex flex-col items-center justify-between transition-all active:scale-95 cursor-pointer disabled:opacity-50 ${
              gameState.outcome === 'low'
                ? 'bg-emerald-50 border-[#10B981] ring-2 ring-[#10B981]/30'
                : 'bg-[#F8FAFC] hover:bg-[#EEF2FF] border-[#E2E8F0] hover:border-[#6366F1]/50'
            }`}
          >
            <span className="text-[10px] font-bold text-[#6366F1] uppercase">2 to 6</span>
            <span className="text-lg font-black text-[#0F172A] my-1">LOW</span>
            <span className="px-1.5 py-0.2 rounded-full bg-[#EEF2FF] text-[#6366F1] text-[9px] font-black border border-[#6366F1]/20">
              2.0x Payout
            </span>
            <span className="text-[10px] text-[#0284C7] font-bold mt-2 tabular-nums">
              💎 {lowTotal.toLocaleString()}
            </span>
          </button>

          {/* Choice 2: LUCKY 7 (Exact 7) */}
          <button
            type="button"
            disabled={gameState.status !== 'betting' || isPlacingBet}
            onClick={() => handlePlaceBet('seven')}
            className={`p-3 rounded-2xl border-2 flex flex-col items-center justify-between transition-all active:scale-95 cursor-pointer disabled:opacity-50 relative overflow-hidden ${
              gameState.outcome === 'seven'
                ? 'bg-amber-100 border-[#F59E0B] ring-4 ring-amber-300/60 animate-bounce'
                : 'bg-amber-50 hover:bg-amber-100/80 border-amber-300 shadow-sm'
            }`}
          >
            <span className="text-[10px] font-bold text-[#D97706] uppercase">Exact 7</span>
            <div className="flex items-center space-x-1 my-0.5">
              <span className="text-xl font-black text-[#D97706]">★ 7 ★</span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-amber-500 text-white text-[9px] font-black shadow-xs">
              5.0x MEGA
            </span>
            <span className="text-[10px] text-[#0284C7] font-black mt-2 tabular-nums">
              💎 {sevenTotal.toLocaleString()}
            </span>
          </button>

          {/* Choice 3: HIGH (8-12) */}
          <button
            type="button"
            disabled={gameState.status !== 'betting' || isPlacingBet}
            onClick={() => handlePlaceBet('high')}
            className={`p-3 rounded-2xl border-2 flex flex-col items-center justify-between transition-all active:scale-95 cursor-pointer disabled:opacity-50 ${
              gameState.outcome === 'high'
                ? 'bg-emerald-50 border-[#10B981] ring-2 ring-[#10B981]/30'
                : 'bg-[#F8FAFC] hover:bg-[#F5F3FF] border-[#E2E8F0] hover:border-[#8B5CF6]/50'
            }`}
          >
            <span className="text-[10px] font-bold text-[#8B5CF6] uppercase">8 to 12</span>
            <span className="text-lg font-black text-[#0F172A] my-1">HIGH</span>
            <span className="px-1.5 py-0.2 rounded-full bg-[#F5F3FF] text-[#8B5CF6] text-[9px] font-black border border-[#8B5CF6]/20">
              2.0x Payout
            </span>
            <span className="text-[10px] text-[#0284C7] font-bold mt-2 tabular-nums">
              💎 {highTotal.toLocaleString()}
            </span>
          </button>
        </div>

        {/* Live Bets Feed & User Bets */}
        <div className="px-3.5 py-2 flex-1 overflow-y-auto space-y-1.5 no-scrollbar max-h-36 border-t border-[#E2E8F0]">
          <div className="flex items-center justify-between text-[10px] text-[#64748B] font-bold">
            <span className="flex items-center space-x-1">
              <Users className="w-3 h-3 text-[#6366F1]" />
              <span>Room Bets ({bets.length} placed)</span>
            </span>
            {myTotalBet > 0 && (
              <span className="text-[#0284C7] tabular-nums">My Bet: {myTotalBet.toLocaleString()} Diamonds</span>
            )}
          </div>

          {bets.length === 0 ? (
            <div className="text-center py-4 text-xs text-[#64748B]">
              No bets placed yet. Pick a chip value & tap LOW, 7, or HIGH!
            </div>
          ) : (
            <div className="space-y-1">
              {bets.slice(-6).map((b, idx) => (
                <div
                  key={`${b.userId}-${b.timestamp}-${idx}`}
                  className="px-2.5 py-1 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs"
                >
                  <div className="flex items-center space-x-2">
                    <img
                      src={b.userAvatar || DEFAULT_AVATAR_DATA_URI}
                      alt={b.userName}
                      className="w-5 h-5 rounded-full object-cover border border-[#E2E8F0]"
                      referrerPolicy="no-referrer"
                    />
                    <span className="font-bold text-[#0F172A] text-[11px] truncate max-w-[120px]">
                      {b.userName}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span
                      className={`px-1.5 py-0.2 rounded-md font-black text-[9px] uppercase ${
                        b.choice === 'seven'
                          ? 'bg-[#F59E0B] text-white'
                          : b.choice === 'low'
                          ? 'bg-[#EEF2FF] text-[#6366F1]'
                          : 'bg-[#F5F3FF] text-[#8B5CF6]'
                      }`}
                    >
                      {b.choice}
                    </span>
                    <span className="font-black text-[#0284C7] text-[11px] tabular-nums">
                      💎 {b.amount.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Chip Selector & Wallet Controls */}
        <div className="p-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-col space-y-2">
          {/* Chip Buttons */}
          <div className="flex items-center justify-between gap-1.5">
            {CHIP_VALUES.map((val) => {
              const isSelected = selectedChip === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedChip(val);
                  }}
                  className={`flex-1 py-1.5 rounded-xl border text-xs font-black transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1 tabular-nums ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] text-white border-sky-400 shadow-sm ring-1 ring-sky-300'
                      : 'bg-white hover:bg-[#EEF2FF] border-[#E2E8F0] text-[#0F172A]'
                  }`}
                >
                  <Gem className="w-3 h-3 shrink-0" />
                  <span>{val >= 1000 ? `${val / 1000}k` : val}</span>
                </button>
              );
            })}
          </div>

          {/* User Live Wallet Balance + Recharge Button */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center space-x-1.5">
              <span className="text-xs">💎</span>
              <span className="text-xs text-[#64748B]">Balance:</span>
              <span className="text-sm font-black text-[#0284C7] tabular-nums">
                {playableBalance.toLocaleString('en-IN')}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenRecharge?.();
              }}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-black flex items-center space-x-1 shadow-sm active:scale-95 transition cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Add Diamonds</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
