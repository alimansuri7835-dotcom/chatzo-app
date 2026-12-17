import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Crown, X, CheckCircle2, ChevronRight, Sparkles, Lock } from 'lucide-react';
import {
  VIP_MATRIX,
  VIP_TIER_BADGE_GROUPS,
  VipTierGroupKey,
} from '../../config/vipMatrix';
import { calculateVipProgress } from '../../utils/vipHelper';
import { VipTierEmblem } from '../common/VipTierEmblem';
import { soundEngine } from '../../utils/soundEffects';

interface VipPrivilegeCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalRechargeDiamonds: number;
  userSpendInr?: number;
  onRechargeClick: () => void;
}

export const VipPrivilegeCenterModal: React.FC<VipPrivilegeCenterModalProps> = ({
  isOpen,
  onClose,
  totalRechargeDiamonds,
  onRechargeClick,
}) => {
  const [selectedTierFilter, setSelectedTierFilter] = useState<'all' | VipTierGroupKey>('all');
  const [expandedLevel, setExpandedLevel] = useState<number | null>(1);
  const [showTierGallery, setShowTierGallery] = useState<boolean>(true);

  if (!isOpen) return null;

  const safeDiamonds = Math.max(0, Math.floor(Number(totalRechargeDiamonds) || 0));
  const vipProg = calculateVipProgress(safeDiamonds);

  const filteredLevels =
    selectedTierFilter === 'all'
      ? VIP_MATRIX
      : VIP_MATRIX.filter((c) => c.tierKey === selectedTierFilter);

  const tierFilters: Array<{ id: 'all' | VipTierGroupKey; label: string }> = [
    { id: 'all', label: 'All 50' },
    ...VIP_TIER_BADGE_GROUPS.map((g) => ({
      id: g.key,
      label: `${g.shortName} ${g.minLevel}–${g.maxLevel}`,
    })),
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/50 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 20 }}
          className="w-full max-w-xl bg-[#FFFFFF] border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.22)] overflow-hidden my-auto max-h-[92vh] flex flex-col text-[#0F172A]"
        >
          {/* Header */}
          <div
            className="p-4 sm:p-5 border-b border-[#E2E8F0] flex items-center justify-between shrink-0"
            style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #FEF3C7 100%)' }}
          >
            <div className="flex items-center space-x-3">
              <div className="w-11 h-11 rounded-2xl bg-slate-900 border border-amber-400/60 flex items-center justify-center shadow-md shrink-0">
                <VipTierEmblem level={vipProg.currentLevel} size={38} />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-base sm:text-lg font-black text-[#0F172A]">
                    VIP 1 – 50 Privilege Center
                  </h3>
                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-800 font-black uppercase">
                    10 Luxury Tiers
                  </span>
                </div>
                <p className="text-xs text-[#64748B]">
                  Cumulative Recharged Diamonds unlock Lv.1 (15,000 💎) up to Lv.50 (535M 💎)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Current VIP Status Card (Left-Aligned Full-Height Badge) */}
          <div className="p-4 bg-gradient-to-r from-[#FEF3C7]/75 via-[#FFFBEB] to-[#EEF2FF]/70 border-b border-[#E2E8F0] shrink-0 flex items-stretch gap-3.5">
            <div className="w-15 rounded-2xl bg-slate-900 border border-amber-400/50 flex items-center justify-center shrink-0 shadow-md">
              <VipTierEmblem level={vipProg.currentLevel} size={52} />
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-black text-amber-900 px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 truncate">
                    {vipProg.currentLevel === 0
                      ? 'LV.0 • Member'
                      : `LV.${vipProg.currentLevel} • ${vipProg.currentTierName}`}
                  </span>
                </div>
                <span className="text-xs font-black text-indigo-700 tabular-nums shrink-0">
                  💎 {safeDiamonds.toLocaleString()}
                </span>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#475569] font-semibold">
                  <span className="tabular-nums">
                    {vipProg.currentLevel >= 50
                      ? 'MAX VIP Lv.50 Emperor Legend Reached!'
                      : `Next: VIP Lv.${vipProg.nextLevel} (${vipProg.nextLevelDiamonds.toLocaleString()} 💎)`}
                  </span>
                  <span className="font-mono font-bold text-amber-800 tabular-nums">
                    {vipProg.currentLevel >= 50
                      ? '100%'
                      : `${vipProg.diamondsRemaining.toLocaleString()} 💎 left`}
                  </span>
                </div>

                <div className="w-full h-2.5 rounded-full bg-amber-200/70 overflow-hidden border border-amber-300/60 p-[1px]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-[#F59E0B] transition-all duration-500"
                    style={{ width: `${vipProg.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="p-2 sm:px-4 bg-white border-b border-[#E2E8F0] flex items-center space-x-1.5 overflow-x-auto scrollbar-none shrink-0">
            {tierFilters.map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedTierFilter(tf.id);
                }}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                  selectedTierFilter === tf.id
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0]'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          {/* Scrollable Content */}
          <div className="p-3 sm:p-4 overflow-y-auto space-y-3 flex-1 bg-[#F8FAFC]">
            {/* 10 Luxury Tier Badges Showcase (Collapsible) */}
            {selectedTierFilter === 'all' && (
              <div className="rounded-2xl bg-slate-950 border border-amber-400/35 p-3 text-white shadow-md">
                <button
                  type="button"
                  onClick={() => setShowTierGallery((v) => !v)}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <div>
                      <div className="text-xs font-black tracking-wide text-amber-200 uppercase">
                        Chatzo VIP Level Badges (New Badge Every 5 Levels)
                      </div>
                      <div className="text-[10px] text-slate-300">
                        Tap any tier to filter its 5 levels
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 text-amber-300 transition-transform ${
                      showTierGallery ? 'rotate-90' : ''
                    }`}
                  />
                </button>

                {showTierGallery && (
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {VIP_TIER_BADGE_GROUPS.map((group) => {
                      const isTierActive =
                        vipProg.currentLevel >= group.minLevel &&
                        vipProg.currentLevel <= group.maxLevel;
                      const isTierUnlocked = vipProg.currentLevel >= group.minLevel;
                      return (
                        <button
                          key={group.key}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setSelectedTierFilter(group.key);
                          }}
                          className={`flex items-center gap-2 p-2 rounded-xl border text-left transition cursor-pointer active:scale-98 ${
                            isTierActive
                              ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.22)]'
                              : isTierUnlocked
                              ? 'bg-slate-900/90 border-indigo-400/45'
                              : 'bg-slate-900/70 border-slate-700/80 hover:border-amber-400/40'
                          }`}
                        >
                          <VipTierEmblem tierIndex={group.tierIndex} size={36} />
                          <div className="min-w-0 flex-1">
                            <div className="text-[10.5px] font-black text-amber-100 truncate">
                              {group.name}
                            </div>
                            <div className="text-[9.5px] font-bold text-slate-300 tabular-nums">
                              {group.levelRangeLabel}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* 50-Level Progression List */}
            <div className="space-y-2">
              {filteredLevels.map((lvl) => {
                const isUnlocked = safeDiamonds >= lvl.requiredDiamonds;
                const isCurrent = vipProg.currentLevel === lvl.level;
                const isExpanded = expandedLevel === lvl.level;

                return (
                  <div
                    key={lvl.level}
                    className={`rounded-2xl border transition overflow-hidden ${
                      isCurrent
                        ? 'bg-amber-50/85 border-amber-400 shadow-sm'
                        : isUnlocked
                        ? 'bg-white border-indigo-200'
                        : 'bg-white border-[#E2E8F0]'
                    }`}
                  >
                    <div
                      onClick={() => {
                        soundEngine.playClick();
                        setExpandedLevel(isExpanded ? null : lvl.level);
                      }}
                      className="p-3 flex items-center justify-between cursor-pointer hover:bg-slate-50/80 transition"
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-slate-900 border border-amber-400/35 flex items-center justify-center shrink-0 shadow-xs">
                          <VipTierEmblem tierIndex={lvl.tierIndex} size={36} />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center space-x-1.5 flex-wrap gap-y-0.5">
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-md font-black bg-gradient-to-r ${lvl.badgeGradient} ${lvl.textColor}`}
                            >
                              LV.{lvl.level}
                            </span>
                            <h4 className="text-xs sm:text-sm font-black text-[#0F172A] truncate">
                              {lvl.title}
                            </h4>
                            {isCurrent && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#F59E0B] text-white font-black">
                                CURRENT
                              </span>
                            )}
                            {isUnlocked && !isCurrent && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">
                                UNLOCKED
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-indigo-700 font-mono font-bold block tabular-nums mt-0.5">
                            💎 {lvl.requiredDiamonds.toLocaleString()} Recharged Diamonds
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        {!isUnlocked && <Lock className="w-3.5 h-3.5 text-slate-400" />}
                        <ChevronRight
                          className={`w-4 h-4 text-[#64748B] transition-transform ${
                            isExpanded ? 'rotate-90 text-[#6366F1]' : ''
                          }`}
                        />
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="p-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] space-y-2">
                        <div className="text-[10px] uppercase font-bold text-[#64748B]">
                          {lvl.tierGroup} Privileges at VIP Lv.{lvl.level}:
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-[#0F172A]">
                          {lvl.privileges.map((p, idx) => (
                            <div key={idx} className="flex items-start gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span className="leading-tight">{p}</span>
                            </div>
                          ))}
                        </div>

                        {lvl.entranceEffect && (
                          <div className="pt-1.5 text-[11px] text-[#6366F1] font-semibold">
                            ✨ <strong>Entrance FX:</strong> {lvl.entranceEffect}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer Action */}
          <div className="p-3.5 sm:p-4 bg-white border-t border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0">
            <div className="text-xs text-[#64748B]">
              <span className="font-bold text-amber-800">VIP Lv.1 starts at 15,000 💎</span> • Auto-upgrades on recharge
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playSuccess();
                onClose();
                onRechargeClick();
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-md shadow-indigo-500/20 hover:brightness-105 cursor-pointer transition active:scale-95 shrink-0 flex items-center gap-1.5"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Recharge Diamonds</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
