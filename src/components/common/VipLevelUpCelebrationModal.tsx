import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Crown, Sparkles, Gem, ArrowRight, X, Shield, Star, Flame, Award, CheckCircle2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { soundEngine } from '../../utils/soundEffects';
import { getVipLevelConfig, VipLevelConfig } from '../../data/vipLevelData';
import { VipTierEmblem } from './VipTierEmblem';

export interface VipLevelUpData {
  oldLevel: number;
  newLevel: number;
  config: VipLevelConfig;
  spendAmount: number;
}

interface VipLevelUpCelebrationModalProps {
  data: VipLevelUpData | null;
  onClose: () => void;
}

export const VipLevelUpCelebrationModal: React.FC<VipLevelUpCelebrationModalProps> = ({
  data,
  onClose,
}) => {
  useEffect(() => {
    if (data) {
      soundEngine.playLevelUp();
      try {
        confetti({
          particleCount: 120,
          spread: 90,
          origin: { y: 0.4 },
          colors: ['#ffd700', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#10b981'],
        });
      } catch {
        // Fallback if canvas is blocked
      }
    }
  }, [data]);

  if (!data) return null;

  const { oldLevel, newLevel, config, spendAmount } = data;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.85, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.85, y: 30 }}
          className="w-full max-w-md bg-[#FFFFFF] border-2 border-amber-300 rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] overflow-hidden my-auto relative text-[#0F172A]"
        >
          {/* Pastel & Gold Ambient Header Wash */}
          <div
            style={{ background: 'linear-gradient(135deg, #FEF3C7 0%, #EEF2FF 55%, #ECFEFF 100%)' }}
            className="absolute top-0 inset-x-0 h-44 pointer-events-none"
          />

          {/* Close button */}
          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="absolute top-3.5 right-3.5 z-20 w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer shadow-2xs"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Header Banner */}
          <div className="pt-7 pb-4 px-6 text-center relative z-10">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', damping: 12, stiffness: 200, delay: 0.1 }}
              className="w-22 h-22 mx-auto rounded-3xl bg-slate-950 border-2 border-amber-400 shadow-lg shadow-amber-500/30 mb-3 flex items-center justify-center"
            >
              <VipTierEmblem level={newLevel} size={68} />
            </motion.div>

            <span className="inline-block px-3 py-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[10px] font-black uppercase tracking-wider shadow-sm mb-1.5">
              👑 RECHARGE VIP LEVEL UP!
            </span>

            <h3 className="text-2xl font-black text-[#0F172A] tracking-wide">
              CONGRATULATIONS!
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
              Recharge of ₹{spendAmount.toLocaleString()} unlocked your new VIP Status!
            </p>
          </div>

          {/* Level Transition Pill */}
          <div className="px-6 relative z-10">
            <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-around">
              <div className="text-center">
                <span className="text-[10px] text-[#64748B] uppercase font-bold block">Previous</span>
                <span className="text-sm font-black text-[#475569] tabular-nums">
                  {oldLevel === 0 ? 'VIP 0' : `VIP ${oldLevel}`}
                </span>
              </div>

              <div className="flex items-center space-x-1 text-[#6366F1]">
                <ArrowRight className="w-5 h-5 animate-pulse" />
              </div>

              <div className="text-center">
                <span className="text-[10px] text-amber-600 uppercase font-black block">New Unlocked</span>
                <span className="text-lg font-black text-amber-600 tabular-nums">
                  VIP {newLevel}
                </span>
              </div>
            </div>
          </div>

          {/* Title & Badge Spotlight */}
          <div className="p-6 space-y-4 relative z-10">
            <div className={`p-4 rounded-2xl bg-gradient-to-r ${config.badgeGradient} border ${config.borderClass} shadow-md flex items-center justify-between`}>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-100 block">
                  {config.tierLabel}
                </span>
                <h4 className="text-base font-black text-white">{config.title}</h4>
                <span className="text-[11px] text-white/90 font-medium tabular-nums">
                  Requirement: ₹{config.requiredRechargeInr.toLocaleString()} Total Spend
                </span>
              </div>

              <div className="px-3.5 py-1.5 rounded-xl bg-white/95 border border-white text-[#0F172A] font-black text-sm flex items-center gap-1.5 shadow-sm tabular-nums">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Lv.{newLevel}</span>
              </div>
            </div>

            {/* Unlocked Perks List */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <span className="text-[11px] font-black text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-500" /> Unlocked VIP Privileges
              </span>

              <div className="space-y-1.5 text-xs text-[#1E293B]">
                {config.perks.map((perk, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span className="leading-tight">{perk}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Button */}
            <button
              onClick={() => {
                soundEngine.playSuccess();
                onClose();
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-sm shadow-lg shadow-indigo-500/25 hover:brightness-110 active:scale-98 transition flex items-center justify-center space-x-2 cursor-pointer"
            >
              <span>Claim Privileges &amp; Enter Rooms</span>
              <ArrowRight className="w-4 h-4 text-white" />
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
