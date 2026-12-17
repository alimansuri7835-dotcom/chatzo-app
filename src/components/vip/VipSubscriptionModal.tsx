import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, Crown, Sparkles, Shield, Zap, Gem, CheckCircle2 } from 'lucide-react';
import { User, VipSubscriptionTier } from '../../types';
import { VipDistinctBadge, VIP_TIER_DETAILS } from './VipDistinctBadge';
import { soundEngine } from '../../utils/soundEffects';

interface VipSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User;
  onSelectTier: (tier: VipSubscriptionTier) => void;
}

export const VipSubscriptionModal: React.FC<VipSubscriptionModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onSelectTier,
}) => {
  const currentTier: VipSubscriptionTier =
    currentUser.vipSubscription?.tier ||
    (currentUser.vipTier === 'SVIP' || (currentUser.vipLevel && currentUser.vipLevel >= 8)
      ? 'platinum'
      : currentUser.vipLevel && currentUser.vipLevel >= 5
      ? 'gold'
      : currentUser.vipLevel && currentUser.vipLevel >= 2
      ? 'silver'
      : 'bronze');

  const [selectedTier, setSelectedTier] = useState<VipSubscriptionTier>(currentTier);

  if (!isOpen) return null;

  const selectedMeta = VIP_TIER_DETAILS[selectedTier];
  const isSelectedActive = currentTier === selectedTier;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/45 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-lg bg-[#FFFFFF] border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-[#0F172A] overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Top Header */}
          <div
            className="p-4 sm:p-5 border-b border-[#E2E8F0] flex items-center justify-between"
            style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
          >
            <div className="flex items-center space-x-2.5">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#F59E0B] to-amber-400 flex items-center justify-center text-white shadow-md shadow-amber-500/20">
                <Crown className="w-5 h-5 fill-white" />
              </div>
              <div>
                <h2 className="text-base font-black text-[#0F172A] tracking-tight flex items-center gap-1.5">
                  <span>VIP Subscription Tiers</span>
                  <Sparkles className="w-4 h-4 text-[#F59E0B] animate-spin" style={{ animationDuration: '8s' }} />
                </h2>
                <p className="text-xs text-[#64748B] font-medium">
                  Distinct badges, entrance fanfares &amp; exclusive stage privileges
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition active:scale-95 cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>

          {/* Modal Body: Scrollable */}
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 bg-[#F8FAFC]">
            {/* 4 Distinct Tiers Selector Bar */}
            <div className="grid grid-cols-4 gap-2">
              {(['bronze', 'silver', 'gold', 'platinum'] as VipSubscriptionTier[]).map((tierKey) => {
                const isSelected = selectedTier === tierKey;
                const isCurrentActive = currentTier === tierKey;
                const meta = VIP_TIER_DETAILS[tierKey];

                return (
                  <button
                    key={tierKey}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedTier(tierKey);
                    }}
                    className={`relative rounded-2xl p-2.5 flex flex-col items-center justify-between text-center border-2 transition active:scale-95 cursor-pointer ${
                      isSelected
                        ? 'border-[#6366F1] bg-indigo-50/80 shadow-md shadow-indigo-500/10'
                        : 'border-[#E2E8F0] bg-white hover:border-indigo-200'
                    }`}
                  >
                    {/* Active Ribbon */}
                    {isCurrentActive && (
                      <span className="absolute -top-1.5 -right-1 px-1.5 py-0.5 rounded-full text-[7.5px] font-black bg-[#10B981] text-white shadow-xs">
                        CURRENT
                      </span>
                    )}

                    <span className="text-2xl mb-1 select-none">{meta.icon}</span>
                    <span className="text-[11px] font-black text-[#0F172A] capitalize leading-tight">
                      {tierKey}
                    </span>
                    <span className="text-[9px] text-amber-700 font-mono font-bold mt-0.5 tabular-nums">
                      {meta.monthlyPrice} 💎
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Tier Spotlight & Distinct Badge Presentation */}
            <div className="p-4 rounded-3xl border border-[#E2E8F0] bg-white shadow-[0_4px_20px_rgba(15,23,42,0.06)] relative overflow-hidden space-y-4">
              {/* Spotlight Badge Artwork */}
              <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-4">
                <div className="flex flex-col items-center sm:items-start text-center sm:text-left">
                  <div className="inline-flex items-center space-x-1.5 px-3 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-700 mb-1.5">
                    <span>{selectedMeta.icon}</span>
                    <span className="uppercase tracking-wider">{selectedMeta.tagline}</span>
                  </div>

                  <h3 className="text-xl font-black text-[#0F172A] tracking-wide">
                    {selectedMeta.name}
                  </h3>

                  <p className="text-xs text-[#64748B] mt-1 max-w-xs tabular-nums">
                    ₹{(selectedMeta.monthlyPrice / 10).toFixed(0)} / month ({selectedMeta.monthlyPrice.toLocaleString()} Diamonds)
                  </p>
                </div>

                {/* 3D Crest Badge Display */}
                <div className="shrink-0">
                  <VipDistinctBadge
                    tier={selectedTier}
                    variant="shield"
                    size="lg"
                    isActive={isSelectedActive}
                    statusLabel="EQUIPPED"
                  />
                </div>
              </div>

              {/* Distinct Badge Perks Breakdown */}
              <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-[#6366F1]">
                  Tier Privileges &amp; Visual Rewards:
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {selectedMeta.perks.map((perk, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center space-x-2"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="text-[11px] font-medium text-[#0F172A]">{perk}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Action Footer */}
          <div className="p-4 border-t border-[#E2E8F0] bg-white flex items-center justify-between gap-3">
            <div className="text-xs text-[#64748B]">
              <span>Selected Tier: </span>
              <span className="font-bold text-[#0F172A] capitalize">{selectedTier} VIP</span>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playSuccess();
                onSelectTier(selectedTier);
                onClose();
              }}
              className={`px-5 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition active:scale-95 shadow-lg flex items-center space-x-1.5 cursor-pointer ${
                isSelectedActive
                  ? 'bg-[#10B981] hover:bg-emerald-600 text-white shadow-emerald-500/20'
                  : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white shadow-indigo-500/20'
              }`}
            >
              <Crown className="w-4 h-4" />
              <span>{isSelectedActive ? 'Equipped (Active)' : `Activate ${selectedTier.toUpperCase()} VIP`}</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
