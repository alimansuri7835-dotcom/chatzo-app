import React, { useState } from 'react';
import { Crown, Sparkles, X, Shield, Gem, Award, Star, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { soundEngine } from '../../utils/soundEffects';
import {
  VIP_TIER_BADGE_GROUPS,
  VIP_STARTER_GROUP,
  getVipTierGroupByLevel,
  VipTierGroupKey,
} from '../../config/vipMatrix';
import { VipTierEmblem } from './VipTierEmblem';

export type VipTierName =
  | 'starter'
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'golden_star'
  | 'platinum'
  | 'amethyst'
  | 'ruby'
  | 'emerald'
  | 'royal_sapphire'
  | 'diamond'
  | 'diamond_crown'
  | 'crown'
  | 'emperor_legend';

export interface VipBadgeProps {
  /** Explicit VIP tier key; auto-resolved from vipLevel/level when omitted */
  tier?: VipTierName;
  /** Account or VIP level (0-50) */
  level?: number;
  /** Explicit VIP level (takes priority over level when provided) */
  vipLevel?: number;
  /** Size preset */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Display mode: 'compact' renders `LV.x` pill with mini tier emblem */
  variant?: 'pill' | 'compact' | 'icon-only' | 'full';
  /** Optional click handler; if omitted and interactive=true, opens tier showcase modal */
  onClick?: () => void;
  /** Enable click-to-preview VIP Tier Showcase Modal */
  interactive?: boolean;
  /** Custom className */
  className?: string;
}

export interface VipTierVisualConfig {
  id: VipTierName;
  tierIndex: number;
  name: string;
  shortName: string;
  levelRange: string;
  minLevel: number;
  maxLevel: number;
  gradientClass: string;
  borderClass: string;
  glowStyle: string;
  textColorClass: string;
  iconColorClass: string;
  accentHex: string;
  shimmerColor: string;
  particleColor: string;
  description: string;
  perks: string[];
}

const buildTierConfig = (
  id: VipTierName,
  tierIndex: number,
  name: string,
  shortName: string,
  levelRange: string,
  minLevel: number,
  maxLevel: number,
  gradientClass: string,
  borderClass: string,
  glowStyle: string,
  textColorClass: string,
  iconColorClass: string,
  accentHex: string,
  shimmerColor: string,
  particleColor: string,
  description: string,
  perks: string[]
): VipTierVisualConfig => ({
  id,
  tierIndex,
  name,
  shortName,
  levelRange,
  minLevel,
  maxLevel,
  gradientClass,
  borderClass,
  glowStyle,
  textColorClass,
  iconColorClass,
  accentHex,
  shimmerColor,
  particleColor,
  description,
  perks,
});

const STARTER_CFG = buildTierConfig(
  'starter',
  0,
  'Member',
  'Member',
  'LV.0',
  0,
  0,
  'from-slate-500 via-slate-600 to-slate-700',
  'border-slate-300/80',
  '0 2px 8px rgba(71,85,105,0.28)',
  'text-white',
  'text-slate-100',
  '#64748B',
  'rgba(241,245,249,0.28)',
  '#94A3B8',
  'Recharge 15,000 Diamonds to unlock VIP Lv.1 (Bronze Tier).',
  ['Chatzo Member Badge', 'Recharge 15,000 💎 for Bronze Tier Lv.1']
);

const BRONZE_CFG = buildTierConfig(
  'bronze',
  1,
  'Bronze Tier',
  'Bronze',
  'LV.1–5',
  1,
  5,
  'from-[#CD7F32] via-[#B87333] to-[#7C4716]',
  'border-amber-500/80',
  '0 2px 10px rgba(184,115,51,0.45)',
  'text-amber-50',
  'text-amber-100',
  '#CD7F32',
  'rgba(255,215,170,0.42)',
  '#F59E0B',
  'Lv.1–5 • Starts at 15,000 recharged diamonds.',
  ['Bronze Shield Emblem', 'LV.1–5 Profile & Room Tag', 'Silver Wing Frame at Lv.4']
);

const SILVER_CFG = buildTierConfig(
  'silver',
  2,
  'Silver Tier',
  'Silver',
  'LV.6–10',
  6,
  10,
  'from-[#CBD5E1] via-[#94A3B8] to-[#475569]',
  'border-slate-200/90',
  '0 2px 11px rgba(148,163,184,0.48)',
  'text-white',
  'text-sky-100',
  '#94A3B8',
  'rgba(255,255,255,0.52)',
  '#E2E8F0',
  'Lv.6–10 • Starts at 225,000 recharged diamonds.',
  ['Silver Winged Sapphire Badge', 'Kick Shield at Lv.7', 'SVIP & Sports Car Entry at Lv.10']
);

const GOLDEN_STAR_CFG = buildTierConfig(
  'golden_star',
  3,
  'Golden Star Tier',
  'Golden Star',
  'LV.11–15',
  11,
  15,
  'from-[#FDE047] via-[#F59E0B] to-[#B45309]',
  'border-amber-300',
  '0 2px 12px rgba(245,158,11,0.52)',
  'text-amber-950',
  'text-amber-900',
  '#F59E0B',
  'rgba(254,249,195,0.65)',
  '#FACC15',
  'Lv.11–15 • Starts at 900,000 recharged diamonds.',
  ['Golden Star Laurel Badge', 'Full Admin Kick Shield at Lv.15', 'Golden Chariot Arrival FX']
);

const PLATINUM_CFG = buildTierConfig(
  'platinum',
  4,
  'Platinum Tier',
  'Platinum',
  'LV.16–20',
  16,
  20,
  'from-[#E0F2FE] via-[#38BDF8] to-[#0284C7]',
  'border-cyan-200',
  '0 2px 12px rgba(14,165,233,0.48)',
  'text-slate-950',
  'text-sky-900',
  '#0EA5E9',
  'rgba(224,242,254,0.72)',
  '#38BDF8',
  'Lv.16–20 • Starts at 2,950,000 recharged diamonds.',
  ['Platinum Winged Diamond Badge', 'Frost Cyan Name Glow', 'Private Jet Arrival FX at Lv.20']
);

const AMETHYST_CFG = buildTierConfig(
  'amethyst',
  5,
  'Amethyst Tier',
  'Amethyst',
  'LV.21–25',
  21,
  25,
  'from-[#C084FC] via-[#9333EA] to-[#581C87]',
  'border-purple-300',
  '0 2px 13px rgba(147,51,234,0.52)',
  'text-white',
  'text-purple-100',
  '#A855F7',
  'rgba(233,213,255,0.55)',
  '#C084FC',
  'Lv.21–25 • Starts at 8,700,000 recharged diamonds.',
  ['Crowned Amethyst Badge', 'Royal Violet Chat Glow', 'Royal Yacht Arrival FX at Lv.25']
);

const RUBY_CFG = buildTierConfig(
  'ruby',
  6,
  'Ruby Tier',
  'Ruby',
  'LV.26–30',
  26,
  30,
  'from-[#FB7185] via-[#E11D48] to-[#881337]',
  'border-rose-300',
  '0 2px 14px rgba(225,29,72,0.52)',
  'text-white',
  'text-rose-100',
  '#E11D48',
  'rgba(255,228,230,0.55)',
  '#FB7185',
  'Lv.26–30 • Starts at 22,000,000 recharged diamonds.',
  ['Ruby Winged Heart Badge', 'Crimson Flame Name Glow', 'Crimson Phoenix Entry at Lv.30']
);

const EMERALD_CFG = buildTierConfig(
  'emerald',
  7,
  'Emerald Tier',
  'Emerald',
  'LV.31–35',
  31,
  35,
  'from-[#34D399] via-[#059669] to-[#064E3B]',
  'border-emerald-300',
  '0 2px 14px rgba(16,185,129,0.5)',
  'text-white',
  'text-emerald-100',
  '#10B981',
  'rgba(209,250,229,0.55)',
  '#34D399',
  'Lv.31–35 • Starts at 48,500,000 recharged diamonds.',
  ['Emerald Winged Gem Badge', 'Sovereign Green Mic Wave', 'Emerald Dragon Entry at Lv.35']
);

const ROYAL_SAPPHIRE_CFG = buildTierConfig(
  'royal_sapphire',
  8,
  'Royal Sapphire Tier',
  'Royal Sapphire',
  'LV.36–40',
  36,
  40,
  'from-[#60A5FA] via-[#2563EB] to-[#1E3A8A]',
  'border-blue-300',
  '0 2px 15px rgba(37,99,235,0.55)',
  'text-white',
  'text-blue-100',
  '#2563EB',
  'rgba(219,234,254,0.6)',
  '#60A5FA',
  'Lv.36–40 • Starts at 100,000,000 recharged diamonds.',
  ['Royal Sapphire Crown Badge', 'Prismatic Diamond Chat Bubble', 'Solar Phoenix Wings Frame at Lv.40']
);

const DIAMOND_CROWN_CFG = buildTierConfig(
  'diamond_crown',
  9,
  'Diamond Crown Tier',
  'Diamond Crown',
  'LV.41–45',
  41,
  45,
  'from-[#E0F2FE] via-[#6366F1] to-[#3730A3]',
  'border-sky-200',
  '0 3px 16px rgba(99,102,241,0.58)',
  'text-white',
  'text-sky-100',
  '#6366F1',
  'rgba(224,242,254,0.72)',
  '#38BDF8',
  'Lv.41–45 • Starts at 191,000,000 recharged diamonds.',
  ['Diamond Crown Winged Badge', 'Complete Host Kick Immunity at Lv.45', 'Diamond Sovereign Arrival']
);

const EMPEROR_LEGEND_CFG = buildTierConfig(
  'emperor_legend',
  10,
  'Emperor Legend Tier',
  'Emperor Legend',
  'LV.46–50',
  46,
  50,
  'from-[#FDE047] via-[#9333EA] to-[#D97706]',
  'border-amber-300',
  '0 3px 18px rgba(245,158,11,0.62)',
  'text-white',
  'text-amber-100',
  '#F59E0B',
  'rgba(254,249,195,0.75)',
  '#FDE047',
  'Lv.46–50 • Starts at 344,500,000 recharged diamonds (Max Lv.50 at 535M 💎).',
  ['Emperor Legend Winged Crown', 'Supreme Imperial Global Entrance', 'Permanent Hall of Fame Status']
);

export const VIP_TIER_CONFIG: Record<VipTierName, VipTierVisualConfig> = {
  starter: STARTER_CFG,
  bronze: BRONZE_CFG,
  silver: SILVER_CFG,
  gold: GOLDEN_STAR_CFG,
  golden_star: GOLDEN_STAR_CFG,
  platinum: PLATINUM_CFG,
  amethyst: AMETHYST_CFG,
  ruby: RUBY_CFG,
  emerald: EMERALD_CFG,
  royal_sapphire: ROYAL_SAPPHIRE_CFG,
  diamond: DIAMOND_CROWN_CFG,
  diamond_crown: DIAMOND_CROWN_CFG,
  crown: EMPEROR_LEGEND_CFG,
  emperor_legend: EMPEROR_LEGEND_CFG,
};

/**
 * Resolves exact VIP tier key from numeric VIP level (0-50).
 */
export function getVipTierFromLevel(level?: number): VipTierName {
  if (!level || level <= 0) return 'starter';
  const group = getVipTierGroupByLevel(level);
  return group.key as VipTierName;
}

export const VipBadge: React.FC<VipBadgeProps> = ({
  tier,
  level,
  vipLevel,
  size = 'sm',
  variant = 'pill',
  onClick,
  interactive = false,
  className = '',
}) => {
  const [showModal, setShowModal] = useState(false);

  const effectiveLevel = Math.max(
    0,
    Math.min(50, Math.floor(Number(vipLevel !== undefined ? vipLevel : level ?? 0) || 0))
  );
  const resolvedTier: VipTierName = tier || getVipTierFromLevel(effectiveLevel);
  const config = VIP_TIER_CONFIG[resolvedTier] || STARTER_CFG;

  const sizeMap = {
    xs: {
      container: 'h-[18px] pl-[2px] pr-1.5 text-[9px] gap-[3px]',
      emblem: 15,
      iconBox: 'w-5 h-5',
    },
    sm: {
      container: 'h-[22px] pl-[3px] pr-2 text-[10px] gap-1',
      emblem: 18,
      iconBox: 'w-6 h-6',
    },
    md: {
      container: 'h-[26px] pl-1 pr-2.5 text-[11px] gap-1.5',
      emblem: 22,
      iconBox: 'w-8 h-8',
    },
    lg: {
      container: 'h-[32px] pl-1.5 pr-3.5 text-xs gap-2',
      emblem: 26,
      iconBox: 'w-10 h-10',
    },
  };

  const s = sizeMap[size];

  const handleClick = (e: React.MouseEvent) => {
    if (onClick) {
      e.stopPropagation();
      soundEngine.playClick();
      onClick();
    } else if (interactive) {
      e.stopPropagation();
      soundEngine.playClick();
      setShowModal(true);
    }
  };

  if (variant === 'icon-only') {
    return (
      <>
        <span
          onClick={handleClick}
          className={`inline-flex items-center justify-center shrink-0 select-none ${
            interactive || onClick ? 'cursor-pointer active:scale-90 transition-transform' : ''
          } ${className}`}
          title={`LV.${effectiveLevel} • ${config.name}`}
        >
          <VipTierEmblem tierIndex={config.tierIndex} size={s.emblem + 4} />
        </span>
        {showModal && (
          <VipTierDetailModal
            currentTier={resolvedTier}
            level={effectiveLevel}
            onClose={() => setShowModal(false)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <span
        onClick={handleClick}
        className={`relative inline-flex items-center justify-center rounded-full bg-gradient-to-r ${config.gradientClass} border ${config.borderClass} ${s.container} font-black tracking-tight ${config.textColorClass} select-none overflow-hidden shrink-0 ${
          interactive || onClick ? 'cursor-pointer hover:brightness-110 active:scale-95 transition-all' : ''
        } ${className}`}
        style={{
          boxShadow: config.glowStyle,
        }}
        title={`LV.${effectiveLevel} • ${config.name}`}
      >
        <span
          className="absolute inset-0 pointer-events-none opacity-45"
          style={{
            background: `linear-gradient(110deg, transparent 22%, ${config.shimmerColor} 48%, transparent 72%)`,
          }}
        />
        <span className="relative z-10 inline-flex items-center justify-center shrink-0">
          <VipTierEmblem tierIndex={config.tierIndex} size={s.emblem} />
        </span>
        <span className="relative z-10 leading-none tabular-nums whitespace-nowrap">
          {variant === 'compact'
            ? `LV.${effectiveLevel}`
            : variant === 'full'
            ? `LV.${effectiveLevel} · ${config.shortName}`
            : `LV.${effectiveLevel}`}
        </span>
      </span>

      {showModal && (
        <VipTierDetailModal
          currentTier={resolvedTier}
          level={effectiveLevel}
          onClose={() => setShowModal(false)}
        />
      )}
    </>
  );
};

interface VipTierDetailModalProps {
  currentTier: VipTierName;
  level?: number;
  onClose: () => void;
}

export const VipTierDetailModal: React.FC<VipTierDetailModalProps> = ({
  currentTier,
  level = 0,
  onClose,
}) => {
  const activeCfg = VIP_TIER_CONFIG[currentTier] || STARTER_CFG;
  const activeGroupKey: VipTierGroupKey = getVipTierGroupByLevel(level).key;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-md"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 16 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-2xl max-h-[88vh] flex flex-col"
        >
          {/* Header Showcase */}
          <div className={`relative p-5 bg-gradient-to-br ${activeCfg.gradientClass} shrink-0`}>
            <button
              type="button"
              onClick={onClose}
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 text-white flex items-center justify-center cursor-pointer transition"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 flex items-center justify-center shadow-lg shrink-0">
                <VipTierEmblem tierIndex={activeCfg.tierIndex} size={56} />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/25 text-white text-[10px] font-black uppercase tracking-wider mb-1">
                  <Crown className="w-3 h-3" />
                  <span>{activeCfg.levelRange}</span>
                </div>
                <h3 className="text-lg font-black text-white leading-tight truncate">
                  {activeCfg.name}
                </h3>
                <p className="text-xs text-white/90 font-semibold mt-0.5">
                  Current Level: LV.{level}
                </p>
              </div>
            </div>
          </div>

          {/* All 10 Luxury VIP Tiers */}
          <div className="p-4 overflow-y-auto space-y-2 bg-slate-50 flex-1">
            <div className="flex items-center justify-between px-1 mb-1">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                10 Luxury VIP Badges (Lv.1–50)
              </span>
              <span className="text-[10px] font-bold text-indigo-600">New badge every 5 levels</span>
            </div>

            {VIP_TIER_BADGE_GROUPS.map((group) => {
              const isCurrent = group.key === activeGroupKey;
              const isUnlocked = level >= group.minLevel;
              return (
                <div
                  key={group.key}
                  className={`flex items-center justify-between gap-3 p-2.5 rounded-2xl border transition ${
                    isCurrent
                      ? 'bg-amber-50/90 border-amber-400 shadow-sm'
                      : isUnlocked
                      ? 'bg-white border-indigo-200'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-slate-900/95 border border-amber-400/35 flex items-center justify-center shrink-0">
                      <VipTierEmblem tierIndex={group.tierIndex} size={38} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-slate-900 truncate">
                          {group.name}
                        </span>
                        {isCurrent && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500 text-white font-black">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="text-[10.5px] font-bold text-slate-500 tabular-nums">
                        {group.levelRangeLabel} • {group.minDiamonds.toLocaleString()}–
                        {group.maxDiamonds.toLocaleString()} 💎
                      </p>
                    </div>
                  </div>
                  {isUnlocked ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <Star className="w-4 h-4 text-slate-300 shrink-0" />
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-3.5 bg-white border-t border-slate-200 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-black cursor-pointer active:scale-98 transition"
            >
              Close VIP Badge Showcase
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default VipBadge;
