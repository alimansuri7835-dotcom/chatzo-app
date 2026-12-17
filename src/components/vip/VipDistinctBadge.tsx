import React from 'react';
import { Crown, Sparkles, Shield, Zap, Award, Star, Check } from 'lucide-react';
import { VipSubscriptionTier } from '../../types';

export interface VipDistinctBadgeProps {
  tier: VipSubscriptionTier;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'badge' | 'shield' | 'card';
  isActive?: boolean;
  statusLabel?: string;
  className?: string;
  onClick?: () => void;
}

export interface VipTierMetadata {
  id: VipSubscriptionTier;
  name: string;
  tagline: string;
  monthlyPrice: number;
  perks: string[];
  gradient: string;
  border: string;
  glow: string;
  textColor: string;
  accentBg: string;
  icon: string;
}

export const VIP_TIER_DETAILS: Record<VipSubscriptionTier, VipTierMetadata> = {
  bronze: {
    id: 'bronze',
    name: 'Bronze VIP',
    tagline: 'Noble Copper Knight',
    monthlyPrice: 299,
    perks: [
      'Bronze Chat Emblem & Name Style',
      'Basic Room Entry Welcome Notice',
      '1.1x Room Experience Points (EXP)',
      'Bronze Stage Visitor Recognition',
    ],
    gradient: 'from-[#572408] via-[#a34b15] via-[#df8543] to-[#572408]',
    border: 'border-[#f6ad55]',
    glow: 'shadow-[0_0_15px_rgba(217,119,6,0.6)]',
    textColor: 'text-amber-100',
    accentBg: 'bg-amber-950/80',
    icon: '🥉',
  },
  silver: {
    id: 'silver',
    name: 'Silver VIP',
    tagline: 'Sterling Chrome Guardian',
    monthlyPrice: 799,
    perks: [
      'Chrome Metallic Nickname Plate',
      'Silver Seat Glowing Aura',
      '1.2x EXP & Level Boost',
      'Stage Priority Guest Pass',
      '2x Silver Gift Multipliers',
    ],
    gradient: 'from-[#1e293b] via-[#475569] via-[#e2e8f0] to-[#334155]',
    border: 'border-slate-200',
    glow: 'shadow-[0_0_15px_rgba(226,232,240,0.65)]',
    textColor: 'text-slate-900',
    accentBg: 'bg-slate-900/80',
    icon: '⚔️',
  },
  gold: {
    id: 'gold',
    name: 'Gold VIP',
    tagline: '24K Imperial Monarch',
    monthlyPrice: 1999,
    perks: [
      '24K Golden Aura Ring & Avatar Frame',
      'Imperial Dragon Chariot Arrival Stinger',
      'Full-Screen Golden Gift Access',
      '1.35x Level Multiplier & Room EXP',
      'VIP Mic Priority in All Voice Rooms',
    ],
    gradient: 'from-[#78350f] via-[#d97706] via-[#fef08a] via-[#eab308] to-[#78350f]',
    border: 'border-yellow-200',
    glow: 'shadow-[0_0_20px_rgba(245,158,11,0.75)]',
    textColor: 'text-amber-950',
    accentBg: 'bg-amber-950/90',
    icon: '👑',
  },
  platinum: {
    id: 'platinum',
    name: 'Platinum VIP',
    tagline: 'Celestial Sapphire Sovereign',
    monthlyPrice: 4999,
    perks: [
      'Glowing Border Reveal on Room Entry',
      'Prismatic Cyber Jet Warp Animation',
      'Sapphire Crystal Holographic Chat Plate',
      '1.5x Tournament & Event Boost',
      'Exclusive SVIP Crown & Diamond Combos',
      'VIP Support Concierge 24/7',
    ],
    gradient: 'from-[#082f49] via-[#0284c7] via-[#e0f2fe] via-[#38bdf8] to-[#0369a1]',
    border: 'border-cyan-200',
    glow: 'shadow-[0_0_25px_rgba(56,189,248,0.85)]',
    textColor: 'text-sky-950',
    accentBg: 'bg-sky-950/90',
    icon: '⚡',
  },
};

export const VipDistinctBadge: React.FC<VipDistinctBadgeProps> = ({
  tier,
  size = 'md',
  variant = 'badge',
  isActive = false,
  statusLabel,
  className = '',
  onClick,
}) => {
  const meta = VIP_TIER_DETAILS[tier] || VIP_TIER_DETAILS.bronze;

  // 1. COMPACT / PILL EMBLEM BADGE
  if (variant === 'badge') {
    const sizeClasses = {
      xs: 'px-1.5 py-0.5 text-[8.5px]',
      sm: 'px-2 py-0.5 text-[9.5px]',
      md: 'px-2.5 py-1 text-[11px]',
      lg: 'px-3.5 py-1.5 text-xs',
      xl: 'px-4 py-2 text-sm',
    }[size];

    return (
      <div
        onClick={onClick}
        className={`inline-flex items-center space-x-1 rounded-full font-black tracking-wide border shadow-md relative overflow-hidden transition active:scale-95 ${
          meta.border
        } ${meta.glow} bg-gradient-to-r ${meta.gradient} ${
          tier === 'silver' ? 'text-slate-900' : tier === 'gold' ? 'text-amber-950' : tier === 'platinum' ? 'text-sky-950' : 'text-amber-100'
        } ${sizeClasses} ${onClick ? 'cursor-pointer hover:brightness-110' : ''} ${className}`}
      >
        {/* Specular sheen sweep */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full animate-[shimmer_2.5s_infinite] pointer-events-none" />

        <span className="text-xs select-none drop-shadow-xs">{meta.icon}</span>
        <span className="uppercase font-black tracking-wider leading-none drop-shadow-xs">
          {tier.toUpperCase()} VIP
        </span>
        {isActive && (
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_6px_#34d399]" />
        )}
      </div>
    );
  }

  // 2. ORNATE SHIELD / CREST DESIGN (Exquisite 3D Metallic SVG Artwork)
  if (variant === 'shield') {
    return (
      <div
        onClick={onClick}
        className={`relative flex flex-col items-center select-none ${
          onClick ? 'cursor-pointer group' : ''
        } ${className}`}
      >
        {/* Outer Aura Glow */}
        <div
          className={`w-20 h-20 rounded-3xl p-1 bg-gradient-to-b ${meta.gradient} ${meta.border} border-2 ${meta.glow} flex items-center justify-center relative overflow-hidden transition-all duration-300 ${
            onClick ? 'group-hover:scale-105 group-hover:shadow-2xl' : ''
          }`}
        >
          {/* Internal Shimmer Angle Sweep */}
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/30 to-transparent pointer-events-none" />

          {/* Tier Specific Metallic Artwork */}
          {tier === 'bronze' && (
            <svg viewBox="0 0 100 100" className="w-16 h-16 drop-shadow-md">
              <defs>
                <linearGradient id="bronze-shield-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#df8543" />
                  <stop offset="50%" stopColor="#b45309" />
                  <stop offset="100%" stopColor="#572408" />
                </linearGradient>
              </defs>
              {/* Bronze Shield Body */}
              <path
                d="M50 8 L85 24 V52 C85 74 50 92 50 92 C50 92 15 74 15 52 V24 Z"
                fill="url(#bronze-shield-grad)"
                stroke="#fed7aa"
                strokeWidth="3.5"
              />
              {/* Laurel Leaves Pattern */}
              <circle cx="50" cy="48" r="20" fill="#78350f" opacity="0.6" />
              {/* Roman Gladius / Star */}
              <path d="M50 30 L55 42 L68 44 L58 53 L61 66 L50 59 L39 66 L42 53 L32 44 L45 42 Z" fill="#ffedd5" />
            </svg>
          )}

          {tier === 'silver' && (
            <svg viewBox="0 0 100 100" className="w-16 h-16 drop-shadow-md">
              <defs>
                <linearGradient id="silver-shield-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f8fafc" />
                  <stop offset="40%" stopColor="#cbd5e1" />
                  <stop offset="70%" stopColor="#64748b" />
                  <stop offset="100%" stopColor="#1e293b" />
                </linearGradient>
              </defs>
              {/* Chrome Crest Shape */}
              <path
                d="M50 6 L88 22 C88 56 68 84 50 94 C32 84 12 56 12 22 Z"
                fill="url(#silver-shield-grad)"
                stroke="#ffffff"
                strokeWidth="4"
              />
              {/* Dual Silver Swords Cross */}
              <path d="M34 32 L66 64 M66 32 L34 64" stroke="#0f172a" strokeWidth="5" strokeLinecap="round" />
              <path d="M34 32 L66 64 M66 32 L34 64" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="50" cy="48" r="9" fill="#0284c7" stroke="#ffffff" strokeWidth="2" />
            </svg>
          )}

          {tier === 'gold' && (
            <svg viewBox="0 0 100 100" className="w-16 h-16 drop-shadow-md">
              <defs>
                <linearGradient id="gold-shield-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="35%" stopColor="#f59e0b" />
                  <stop offset="70%" stopColor="#d97706" />
                  <stop offset="100%" stopColor="#78350f" />
                </linearGradient>
              </defs>
              {/* Royal Gold Crest */}
              <path
                d="M50 6 L88 20 C88 58 66 86 50 94 C34 86 12 58 12 20 Z"
                fill="url(#gold-shield-grad)"
                stroke="#fef9c3"
                strokeWidth="4"
              />
              {/* Imperial Crown Emblem */}
              <path
                d="M32 60 L32 46 L41 53 L50 36 L59 53 L68 46 L68 60 Z"
                fill="#fffbeb"
                stroke="#b45309"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {/* Crown Jewels */}
              <circle cx="50" cy="36" r="3" fill="#ef4444" stroke="#fff" strokeWidth="1" />
              <circle cx="32" cy="46" r="2.5" fill="#3b82f6" stroke="#fff" strokeWidth="1" />
              <circle cx="68" cy="46" r="2.5" fill="#3b82f6" stroke="#fff" strokeWidth="1" />
            </svg>
          )}

          {tier === 'platinum' && (
            <svg viewBox="0 0 100 100" className="w-16 h-16 drop-shadow-md">
              <defs>
                <linearGradient id="plat-shield-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#e0f2fe" />
                  <stop offset="30%" stopColor="#38bdf8" />
                  <stop offset="70%" stopColor="#0284c7" />
                  <stop offset="100%" stopColor="#082f49" />
                </linearGradient>
              </defs>
              {/* Cyber Crystal Shield */}
              <polygon
                points="50,4 92,24 82,78 50,96 18,78 8,24"
                fill="url(#plat-shield-grad)"
                stroke="#e0f2fe"
                strokeWidth="3.5"
              />
              {/* Quantum Core Wing */}
              <polygon points="50,18 76,38 68,70 50,84 32,70 24,38" fill="#0369a1" opacity="0.6" />
              {/* Electric Bolt Insignia */}
              <path
                d="M52 28 L40 48 L49 48 L46 68 L60 46 L51 46 Z"
                fill="#ffffff"
                stroke="#38bdf8"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </div>

        {/* Ribbon Title Bar */}
        <div
          className={`-mt-2.5 px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border shadow-md z-10 bg-gradient-to-r ${
            meta.gradient
          } ${meta.border} ${
            tier === 'silver' ? 'text-slate-900' : tier === 'gold' ? 'text-amber-950' : tier === 'platinum' ? 'text-sky-950' : 'text-amber-100'
          }`}
        >
          {meta.name}
        </div>

        {/* Active Tag */}
        {isActive && (
          <span className="mt-1 text-[9px] font-black text-emerald-600 bg-emerald-100 px-2 py-0.2 rounded-full border border-emerald-300">
            {statusLabel || 'ACTIVE TIER'}
          </span>
        )}
      </div>
    );
  }

  // 3. FULL TIER SUBSCRIPTION SHOWCASE CARD
  return (
    <div
      onClick={onClick}
      className={`rounded-2xl p-4 border-2 transition-all relative overflow-hidden ${
        isActive
          ? `${meta.border} ${meta.glow} bg-gradient-to-b from-white via-amber-50/30 to-white shadow-lg`
          : 'border-gray-200 bg-white hover:border-gray-300 shadow-xs'
      } ${onClick ? 'cursor-pointer active:scale-[0.99]' : ''} ${className}`}
    >
      {/* Top Banner Tag */}
      {isActive && (
        <div className="absolute top-0 right-0 bg-gradient-to-l from-emerald-600 to-teal-500 text-white text-[9px] font-black px-3 py-0.5 rounded-bl-xl shadow-xs">
          CURRENT ACTIVE TIER
        </div>
      )}

      <div className="flex items-start justify-between">
        <div className="flex items-center space-x-3.5">
          <div
            className={`w-14 h-14 rounded-2xl p-1 bg-gradient-to-br ${meta.gradient} ${meta.border} border shadow-md flex items-center justify-center shrink-0 text-3xl`}
          >
            <span className="drop-shadow-md select-none">{meta.icon}</span>
          </div>

          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-base font-black text-gray-900 tracking-tight">{meta.name}</h3>
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${meta.border} bg-white text-gray-700`}>
                {meta.tagline}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5 font-medium">
              ₹{(meta.monthlyPrice / 10).toFixed(0)} / mo ({meta.monthlyPrice.toLocaleString()} Diamonds)
            </p>
          </div>
        </div>
      </div>

      {/* Perks List */}
      <div className="mt-3.5 pt-3 border-t border-gray-100 space-y-1.5">
        {meta.perks.map((perk, idx) => (
          <div key={idx} className="flex items-center space-x-2 text-xs text-gray-700">
            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 stroke-[2.5]" />
            <span className="font-medium">{perk}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
