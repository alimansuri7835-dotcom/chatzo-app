import React from 'react';
import { Crown, Sparkles, ChevronRight, Zap, CheckCircle2, Shield, Calendar } from 'lucide-react';
import { User, VipSubscriptionTier } from '../../types';
import { VipDistinctBadge, VIP_TIER_DETAILS } from './VipDistinctBadge';
import { soundEngine } from '../../utils/soundEffects';

interface VipSubscriptionCardProps {
  user: User;
  onOpenTierModal: () => void;
  onSelectTier?: (tier: VipSubscriptionTier) => void;
}

export const VipSubscriptionCard: React.FC<VipSubscriptionCardProps> = ({
  user,
  onOpenTierModal,
  onSelectTier,
}) => {
  // Determine user's active tier (from vipSubscription, or fallback to vipLevel / vipTier)
  const activeTier: VipSubscriptionTier =
    user.vipSubscription?.tier ||
    (user.vipTier === 'SVIP' || (user.vipLevel && user.vipLevel >= 8)
      ? 'platinum'
      : user.vipLevel && user.vipLevel >= 5
      ? 'gold'
      : user.vipLevel && user.vipLevel >= 2
      ? 'silver'
      : 'bronze');

  const meta = VIP_TIER_DETAILS[activeTier];
  const isSubscribed = user.vipSubscription?.status === 'active' || user.vipTier === 'VIP' || user.vipTier === 'SVIP';

  return (
    <div
      onClick={() => {
        soundEngine.playClick();
        onOpenTierModal();
      }}
      className={`relative rounded-3xl p-4 overflow-hidden border cursor-pointer transition-all active:scale-[0.99] group shadow-[0_4px_20px_rgba(15,23,42,0.06)] ${
        activeTier === 'platinum'
          ? 'bg-gradient-to-r from-[#ECFEFF] via-[#E0F2FE] to-[#EEF2FF] border-sky-300 text-[#0F172A]'
          : activeTier === 'gold'
          ? 'bg-gradient-to-r from-[#FFFBEB] via-[#FEF3C7] to-[#FFEDD5] border-amber-300 text-[#0F172A]'
          : activeTier === 'silver'
          ? 'bg-gradient-to-r from-[#F8FAFC] via-[#F1F5F9] to-[#E2E8F0] border-slate-300 text-[#0F172A]'
          : 'bg-gradient-to-r from-[#FFF7ED] via-[#FFEDD5] to-[#FEF3C7] border-orange-300 text-[#0F172A]'
      }`}
    >
      {/* Specular Ambient Glow Sweep */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 pointer-events-none" />

      {/* Top Bar: VIP Tier Tag & Status Indicator */}
      <div className="flex items-center justify-between relative z-10">
        <div className="flex items-center space-x-2">
          <div className="w-6 h-6 rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center text-sm shadow-xs">
            {meta.icon}
          </div>
          <span className="text-xs font-black uppercase tracking-wider text-[#6366F1]">
            CHATZO VIP MEMBERSHIP
          </span>
        </div>

        {/* Subscription Status Pill */}
        <div className="flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-white/90 border border-emerald-200 text-[10px] font-bold shadow-xs">
          <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
          <span className="text-emerald-700 font-extrabold uppercase">
            {user.vipSubscription?.status ? `${user.vipSubscription.status} VIP` : 'ACTIVE VIP'}
          </span>
        </div>
      </div>

      {/* Middle Section: Distinct Badge + Name & Perks Preview */}
      <div className="mt-3.5 flex items-center justify-between relative z-10">
        <div className="flex items-center space-x-3.5 min-w-0">
          {/* Distinct Visual Shield Crest */}
          <div className="shrink-0 scale-90 -ml-1">
            <VipDistinctBadge tier={activeTier} variant="shield" size="md" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <h2 className="text-lg font-black tracking-tight text-[#0F172A]">
                {meta.name}
              </h2>
              <span className="text-[10px] text-amber-800 font-bold px-2 py-0.5 rounded-full bg-white/80 border border-amber-200">
                {meta.tagline}
              </span>
            </div>

            <p className="text-[11px] text-[#475569] font-medium mt-0.5 line-clamp-1">
              {meta.perks[0]} • {meta.perks[1]}
            </p>

            <div className="flex items-center space-x-2 mt-1.5 text-[10px] text-[#64748B]">
              <Calendar className="w-3 h-3 text-[#F59E0B]" />
              <span>
                {user.vipSubscription?.expiresAt
                  ? `Renews on: ${new Date(user.vipSubscription.expiresAt).toLocaleDateString()}`
                  : 'Subscription active with full benefits'}
              </span>
            </div>
          </div>
        </div>

        {/* Action Button: Upgrade / Manage */}
        <div className="flex items-center space-x-1 pl-2 text-xs font-bold text-[#6366F1] shrink-0 group-hover:text-indigo-700 transition-colors">
          <span className="hidden xs:inline">Privileges</span>
          <ChevronRight className="w-4 h-4 stroke-[2.5]" />
        </div>
      </div>

      {/* Bottom Visual Tier Switcher / Preview Bar */}
      <div className="mt-3.5 pt-2.5 border-t border-slate-900/10 flex items-center justify-between gap-1.5 relative z-10">
        <span className="text-[10px] text-[#64748B] font-bold hidden sm:inline">Visual Tiers:</span>
        <div className="flex items-center space-x-1.5 w-full sm:w-auto justify-between sm:justify-start">
          {(['bronze', 'silver', 'gold', 'platinum'] as VipSubscriptionTier[]).map((t) => {
            const isCurrent = activeTier === t;
            return (
              <button
                key={t}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundEngine.playClick();
                  if (onSelectTier) {
                    onSelectTier(t);
                  } else {
                    onOpenTierModal();
                  }
                }}
                className={`px-2.5 py-1 rounded-xl text-[9px] font-black uppercase tracking-wider flex items-center space-x-1 transition active:scale-95 cursor-pointer ${
                  isCurrent
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black shadow-sm shadow-indigo-500/20'
                    : 'bg-white/80 hover:bg-white text-[#475569] border border-[#E2E8F0]'
                }`}
                title={`Switch / Preview ${t.toUpperCase()} VIP Tier`}
              >
                <span>{VIP_TIER_DETAILS[t].icon}</span>
                <span>{t}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
