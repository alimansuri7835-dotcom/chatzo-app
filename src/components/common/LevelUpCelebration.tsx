import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Trophy,
  Sparkles,
  Award,
  Crown,
  Zap,
  ArrowRight,
  Gift,
  Gem,
  X,
  Flame,
  CheckCircle2,
} from 'lucide-react';
import confetti from 'canvas-confetti';

export const LevelUpCelebration: React.FC = () => {
  const {
    levelUpEvent,
    dismissLevelUpEvent,
    levelUpToast,
    dismissLevelUpToast,
  } = useApp();

  // Progress bar animation state for modal
  const [animatedProgress, setAnimatedProgress] = useState(0);
  const [showRewards, setShowRewards] = useState(false);

  useEffect(() => {
    if (levelUpEvent) {
      setAnimatedProgress(15);
      const timer1 = setTimeout(() => setAnimatedProgress(100), 200);
      const timer2 = setTimeout(() => setShowRewards(true), 800);

      // Trigger celebratory confetti burst
      try {
        confetti({
          particleCount: 100,
          spread: 80,
          origin: { y: 0.4 },
          colors: ['#ffd700', '#ec4899', '#a855f7', '#3b82f6', '#10b981'],
        });
      } catch {
        // Fallback
      }

      return () => {
        clearTimeout(timer1);
        clearTimeout(timer2);
      };
    } else {
      setAnimatedProgress(0);
      setShowRewards(false);
    }
  }, [levelUpEvent]);

  // USER SPECIFICATION: "DO NOT SHOW LEVEL ACHIEVED AFTER SENDING GIFT"
  if (levelUpEvent?.reason === 'gifting') {
    return null;
  }

  return (
    <>
      {/* 1. Celebratory Level-Up Toast (Top notification) */}
      {levelUpToast && !levelUpEvent && (
        <div
          id="level-up-toast"
          className="fixed top-3 inset-x-3 max-w-md mx-auto z-50 animate-in slide-in-from-top-4 fade-in duration-300 pointer-events-auto"
        >
          <div className="relative overflow-hidden p-3 rounded-2xl bg-[#FFFFFF] border-2 border-amber-300 shadow-[0_12px_30px_rgba(15,23,42,0.12)] text-[#0F172A]">
            {/* Ambient Pastel Wash */}
            <div
              style={{ background: 'linear-gradient(135deg, #FEF3C7 0%, #EEF2FF 55%, #ECFEFF 100%)' }}
              className="absolute inset-0 opacity-60 pointer-events-none"
            />

            <div className="relative flex items-center justify-between gap-2.5">
              <div className="flex items-center space-x-3">
                <div className="relative flex-shrink-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-400 p-0.5 shadow-md shadow-amber-500/20 flex items-center justify-center font-black">
                    <Trophy className="w-5 h-5 text-white" />
                  </div>
                  <span className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full bg-rose-500 text-[8px] font-black text-white border border-white uppercase tracking-wider">
                    UP!
                  </span>
                </div>

                <div>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[11px] font-black text-amber-700 uppercase tracking-wider">
                      Level Up Celebration
                    </span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-amber-100 text-amber-800 font-bold border border-amber-300 tabular-nums">
                      Lv.{levelUpToast.level}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#1E293B] truncate max-w-[190px] sm:max-w-[220px]">
                    {levelUpToast.perk}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-1">
                <button
                  id="btn-dismiss-level-toast"
                  onClick={dismissLevelUpToast}
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition cursor-pointer"
                  aria-label="Dismiss toast"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Mini Progress Bar */}
            <div className="relative mt-2 w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden p-0.5">
              <div className="h-full rounded-full bg-gradient-to-r from-amber-400 via-[#6366F1] to-[#8B5CF6] animate-pulse w-full"></div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Full Celebratory Level-Up Modal Overlay */}
      {levelUpEvent && (
        <div
          id="level-up-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in duration-300"
        >
          <div className="relative w-full max-w-sm rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-[#0F172A] overflow-hidden text-center">
            {/* Pastel Celebration Header Wash */}
            <div
              style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
              className="absolute top-0 inset-x-0 h-40 pointer-events-none"
            />

            {/* Close Button */}
            <button
              id="btn-close-level-up-celebration"
              onClick={dismissLevelUpEvent}
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition z-10 cursor-pointer shadow-2xs"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Header Banner */}
            <div className="relative z-10 pt-2">
              <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-black uppercase tracking-widest mb-3 shadow-2xs">
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>Level Achieved</span>
              </div>

              {/* Central Level Badge Transformation */}
              <div className="flex items-center justify-center my-3">
                <div className="relative flex items-center space-x-4">
                  {/* Previous Level */}
                  <div className="w-14 h-14 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col items-center justify-center scale-95">
                    <span className="text-[10px] text-[#64748B] font-bold uppercase">Before</span>
                    <span className="text-base font-black text-[#475569] tabular-nums">
                      Lv.{levelUpEvent.oldLevel}
                    </span>
                  </div>

                  <ArrowRight className="w-5 h-5 text-[#6366F1] animate-pulse" />

                  {/* New Level Glory Box */}
                  <div className="relative">
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-400 to-[#6366F1] p-0.5 shadow-lg shadow-amber-500/25 animate-bounce">
                      <div className="w-full h-full bg-white rounded-[14px] flex flex-col items-center justify-center">
                        <Crown className="w-5 h-5 text-amber-500 -mt-1" />
                        <span className="text-lg font-black text-transparent bg-clip-text bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] tabular-nums">
                          Lv.{levelUpEvent.newLevel}
                        </span>
                        <span className="text-[9px] font-extrabold text-amber-600 uppercase tracking-wider">
                          VIP Tier
                        </span>
                      </div>
                    </div>

                    <span className="absolute -top-2 -right-2 px-2 py-0.5 rounded-full bg-emerald-500 text-[9px] font-black text-white shadow-sm uppercase">
                      NEW!
                    </span>
                  </div>
                </div>
              </div>

              <h3 className="text-xl font-black text-[#0F172A] tracking-wide mt-1">
                Level Up Celebration!
              </h3>
              <p className="text-xs text-[#64748B] mt-1 max-w-xs mx-auto">
                Your live party room activity boosted your experience!
              </p>
            </div>

            {/* EXP Progress Bar Animation */}
            <div className="relative z-10 mt-4 p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-left">
              <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                <span className="text-[#1E293B] flex items-center space-x-1">
                  <Flame className="w-3.5 h-3.5 text-amber-500" />
                  <span>Experience Progress</span>
                </span>
                <span className="text-[#6366F1] font-extrabold">100% COMPLETE</span>
              </div>

              <div className="relative w-full h-3 bg-[#E2E8F0] rounded-full overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-[#6366F1] to-[#8B5CF6] transition-all duration-1000 ease-out"
                  style={{ width: `${animatedProgress}%` }}
                ></div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-[#64748B] mt-1.5 font-medium tabular-nums">
                <span>Lv.{levelUpEvent.oldLevel} Maxed</span>
                <span>Next Milestone: Lv.{levelUpEvent.newLevel + 1}</span>
              </div>
            </div>

            {/* Unlocked Perks List */}
            <div className="relative z-10 mt-3.5 space-y-1.5 text-left">
              <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block px-1">
                Unlocked Privileges
              </span>
              <div className="p-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                {levelUpEvent.unlockedPerks.map((perk, i) => (
                  <div key={i} className="flex items-center space-x-2 text-xs">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span className="text-[#1E293B] font-medium truncate">{perk}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Rewards Strip */}
            <div className="relative z-10 mt-3.5 grid grid-cols-2 gap-2 tabular-nums">
              <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 flex items-center space-x-2 justify-center">
                <Gem className="w-4 h-4 text-sky-600" />
                <div className="text-left">
                  <span className="text-[9px] text-sky-700/80 block uppercase font-bold">Reward</span>
                  <span className="text-xs font-black text-sky-700">+{levelUpEvent.rewardCoins} Diamonds</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-cyan-50 border border-cyan-200 flex items-center space-x-2 justify-center">
                <Gem className="w-4 h-4 text-cyan-600" />
                <div className="text-left">
                  <span className="text-[9px] text-cyan-700/80 block uppercase font-bold">Bonus</span>
                  <span className="text-xs font-black text-cyan-700">+{levelUpEvent.rewardDiamonds} Diamonds</span>
                </div>
              </div>
            </div>

            {/* Claim / Continue Button */}
            <div className="relative z-10 mt-4">
              <button
                id="btn-claim-level-rewards"
                onClick={dismissLevelUpEvent}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-sm shadow-lg shadow-indigo-500/25 hover:brightness-110 active:scale-98 transition flex items-center justify-center space-x-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-white" />
                <span>Claim Rewards &amp; Continue</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
