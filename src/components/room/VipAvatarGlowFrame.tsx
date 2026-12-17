import React, { useMemo } from 'react';
import { getVipLevelConfig, VipLevelConfig } from '../../data/vipLevelData';
import { Crown, Sparkles, Shield, Flame, Gem, Zap, Star } from 'lucide-react';

export interface VipAvatarGlowFrameProps {
  vipLevel?: number; // 0 to 40
  vipTier?: 'none' | 'VIP' | 'SVIP' | string;
  isSpeaking?: boolean;
  speakingVolume?: number; // 0 to 1
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  fixedDpSizePx?: number;
  showBadgePill?: boolean;
  className?: string;
  avatarClassName?: string;
  onClick?: () => void;
  children: React.ReactNode;
}

export interface TierVisualTheme {
  primary: string;
  secondary: string;
  accent: string;
  glowRgba: string;
  glowRgbaHigh: string;
  svgGradient: [string, string, string];
  innerBorder: string;
  particleChar: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  ringStyle: string;
  pulseDuration: string;
  spinDuration: string;
}

/**
 * Returns tailored visual theme properties for the 8 authoritative VIP tiers (VIP 1 - 40)
 */
export const getTierVisualTheme = (config: VipLevelConfig | null, level: number): TierVisualTheme => {
  if (!config || level < 1) {
    return {
      primary: '#9ca3af',
      secondary: '#4b5563',
      accent: '#d1d5db',
      glowRgba: 'rgba(156, 163, 175, 0.25)',
      glowRgbaHigh: 'rgba(156, 163, 175, 0.45)',
      svgGradient: ['#9ca3af', '#6b7280', '#4b5563'],
      innerBorder: 'rgba(156, 163, 175, 0.3)',
      particleChar: '✦',
      badgeBg: 'bg-gray-800/90',
      badgeText: 'text-gray-300',
      badgeBorder: 'border-gray-600',
      ringStyle: 'border-gray-500/30',
      pulseDuration: '3s',
      spinDuration: '16s',
    };
  }

  const group = config.tierGroup;

  switch (group) {
    case 'bronze': // VIP 1 - 5
      return {
        primary: '#f97316',
        secondary: '#ea580c',
        accent: '#fdba74',
        glowRgba: 'rgba(249, 115, 22, 0.55)',
        glowRgbaHigh: 'rgba(251, 146, 60, 0.85)',
        svgGradient: ['#fb923c', '#ea580c', '#9a3412'],
        innerBorder: 'rgba(249, 115, 22, 0.5)',
        particleChar: '✦',
        badgeBg: 'bg-gradient-to-r from-[#7c2d12] to-[#b45309]',
        badgeText: 'text-amber-100',
        badgeBorder: 'border-amber-500/80',
        ringStyle: 'border-amber-500/60',
        pulseDuration: '2.4s',
        spinDuration: '12s',
      };

    case 'silver': // VIP 6 - 10
      return {
        primary: '#e2e8f0',
        secondary: '#38bdf8',
        accent: '#ffffff',
        glowRgba: 'rgba(56, 189, 248, 0.65)',
        glowRgbaHigh: 'rgba(226, 232, 240, 0.95)',
        svgGradient: ['#ffffff', '#38bdf8', '#94a3b8'],
        innerBorder: 'rgba(56, 189, 248, 0.6)',
        particleChar: '✧',
        badgeBg: 'bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900',
        badgeText: 'text-sky-200',
        badgeBorder: 'border-sky-300/80',
        ringStyle: 'border-sky-400/70',
        pulseDuration: '2.1s',
        spinDuration: '10s',
      };

    case 'gold': // VIP 11 - 15
      return {
        primary: '#f59e0b',
        secondary: '#ffd700',
        accent: '#fef08a',
        glowRgba: 'rgba(245, 158, 11, 0.75)',
        glowRgbaHigh: 'rgba(255, 215, 0, 0.95)',
        svgGradient: ['#fde047', '#eab308', '#ca8a04'],
        innerBorder: 'rgba(234, 179, 8, 0.7)',
        particleChar: '★',
        badgeBg: 'bg-gradient-to-r from-[#78350f] via-[#b45309] to-[#78350f]',
        badgeText: 'text-yellow-100',
        badgeBorder: 'border-yellow-400',
        ringStyle: 'border-yellow-400/80',
        pulseDuration: '1.8s',
        spinDuration: '8s',
      };

    case 'platinum': // VIP 16 - 20
      return {
        primary: '#06b6d4',
        secondary: '#3b82f6',
        accent: '#a5f3fc',
        glowRgba: 'rgba(6, 182, 212, 0.8)',
        glowRgbaHigh: 'rgba(96, 165, 250, 0.98)',
        svgGradient: ['#67e8f9', '#06b6d4', '#2563eb'],
        innerBorder: 'rgba(6, 182, 212, 0.75)',
        particleChar: '💠',
        badgeBg: 'bg-gradient-to-r from-[#082f49] via-[#0369a1] to-[#082f49]',
        badgeText: 'text-cyan-100',
        badgeBorder: 'border-cyan-300',
        ringStyle: 'border-cyan-400/90',
        pulseDuration: '1.6s',
        spinDuration: '7s',
      };

    case 'ruby': // VIP 21 - 25
      return {
        primary: '#ef4444',
        secondary: '#ec4899',
        accent: '#fecdd3',
        glowRgba: 'rgba(239, 68, 68, 0.85)',
        glowRgbaHigh: 'rgba(244, 63, 94, 1)',
        svgGradient: ['#fda4af', '#f43f5e', '#b91c1c'],
        innerBorder: 'rgba(244, 63, 94, 0.8)',
        particleChar: '🔥',
        badgeBg: 'bg-gradient-to-r from-[#4c0519] via-[#881337] to-[#4c0519]',
        badgeText: 'text-rose-100',
        badgeBorder: 'border-rose-400',
        ringStyle: 'border-rose-500/90',
        pulseDuration: '1.4s',
        spinDuration: '6s',
      };

    case 'amethyst': // VIP 26 - 30
      return {
        primary: '#a855f7',
        secondary: '#d946ef',
        accent: '#f5d0fe',
        glowRgba: 'rgba(168, 85, 247, 0.85)',
        glowRgbaHigh: 'rgba(217, 70, 239, 1)',
        svgGradient: ['#f0abfc', '#c026d3', '#6b21a8'],
        innerBorder: 'rgba(192, 38, 211, 0.8)',
        particleChar: '🔮',
        badgeBg: 'bg-gradient-to-r from-[#3b0764] via-[#701a75] to-[#3b0764]',
        badgeText: 'text-fuchsia-100',
        badgeBorder: 'border-fuchsia-400',
        ringStyle: 'border-fuchsia-500/90',
        pulseDuration: '1.3s',
        spinDuration: '5.5s',
      };

    case 'crown': // VIP 31 - 35
      return {
        primary: '#fbbf24',
        secondary: '#f43f5e',
        accent: '#ffd700',
        glowRgba: 'rgba(251, 191, 36, 0.9)',
        glowRgbaHigh: 'rgba(244, 63, 94, 1)',
        svgGradient: ['#fde047', '#f43f5e', '#d946ef'],
        innerBorder: 'rgba(251, 191, 36, 0.9)',
        particleChar: '👑',
        badgeBg: 'bg-gradient-to-r from-[#450a0a] via-[#831843] to-[#450a0a]',
        badgeText: 'text-amber-100',
        badgeBorder: 'border-amber-300',
        ringStyle: 'border-amber-300',
        pulseDuration: '1.2s',
        spinDuration: '5s',
      };

    case 'celestial': // VIP 36 - 40
      return {
        primary: '#38bdf8',
        secondary: '#a855f7',
        accent: '#fef08a',
        glowRgba: 'rgba(56, 189, 248, 0.95)',
        glowRgbaHigh: 'rgba(244, 63, 94, 1)',
        svgGradient: ['#38bdf8', '#c084fc', '#f43f5e'],
        innerBorder: 'rgba(255, 255, 255, 0.95)',
        particleChar: '🌟',
        badgeBg: 'bg-gradient-to-r from-indigo-950 via-purple-900 to-pink-950',
        badgeText: 'text-white',
        badgeBorder: 'border-white',
        ringStyle: 'border-white',
        pulseDuration: '1s',
        spinDuration: '4s',
      };

    default:
      return {
        primary: '#eab308',
        secondary: '#f59e0b',
        accent: '#fef08a',
        glowRgba: 'rgba(234, 179, 8, 0.65)',
        glowRgbaHigh: 'rgba(250, 204, 21, 0.9)',
        svgGradient: ['#fef08a', '#eab308', '#ca8a04'],
        innerBorder: 'rgba(234, 179, 8, 0.6)',
        particleChar: '✦',
        badgeBg: 'bg-gray-900',
        badgeText: 'text-amber-200',
        badgeBorder: 'border-amber-400',
        ringStyle: 'border-amber-400',
        pulseDuration: '2s',
        spinDuration: '8s',
      };
  }
};

/**
 * Dimensions map per size variant
 */
const SIZE_CONFIGS = {
  xs: {
    avatarSize: 44,
    frameSize: 54,
    svgViewBox: 60,
    strokeWidth: 2,
    badgeTextSize: 'text-[7px]',
    badgeOffset: '-bottom-1.5',
    pillPadding: 'px-1 py-0',
  },
  sm: {
    avatarSize: 54,
    frameSize: 66,
    svgViewBox: 72,
    strokeWidth: 2.5,
    badgeTextSize: 'text-[8px]',
    badgeOffset: '-bottom-2',
    pillPadding: 'px-1.5 py-0.2',
  },
  md: {
    avatarSize: 56,
    frameSize: 72,
    svgViewBox: 78,
    strokeWidth: 3,
    badgeTextSize: 'text-[9px]',
    badgeOffset: '-bottom-2',
    pillPadding: 'px-1.5 py-0.5',
  },
  lg: {
    avatarSize: 72,
    frameSize: 92,
    svgViewBox: 98,
    strokeWidth: 3.5,
    badgeTextSize: 'text-[10px]',
    badgeOffset: '-bottom-2.5',
    pillPadding: 'px-2 py-0.5',
  },
  xl: {
    avatarSize: 96,
    frameSize: 122,
    svgViewBox: 128,
    strokeWidth: 4,
    badgeTextSize: 'text-xs',
    badgeOffset: '-bottom-3',
    pillPadding: 'px-2.5 py-0.5',
  },
};

/**
 * Dynamic, animated glowing frame component for party room avatars based on VIP level (VIP 1 - 40)
 */
export const VipAvatarGlowFrame: React.FC<VipAvatarGlowFrameProps> = ({
  vipLevel = 0,
  vipTier,
  isSpeaking = false,
  speakingVolume = 0.5,
  size = 'sm',
  fixedDpSizePx,
  showBadgePill = true,
  className = '',
  avatarClassName = '',
  onClick,
  children,
}) => {
  // Resolve effective VIP level: if not explicitly supplied, check vipTier
  const effectiveVipLevel = useMemo(() => {
    if (typeof vipLevel === 'number' && vipLevel > 0) return Math.min(40, vipLevel);
    if (vipTier === 'SVIP') return 25;
    if (vipTier === 'VIP') return 5;
    return 0;
  }, [vipLevel, vipTier]);

  const vipConfig = useMemo(() => {
    return effectiveVipLevel > 0 ? getVipLevelConfig(effectiveVipLevel) : null;
  }, [effectiveVipLevel]);

  const theme = useMemo(() => {
    return getTierVisualTheme(vipConfig, effectiveVipLevel);
  }, [vipConfig, effectiveVipLevel]);

  const sizeCfg = SIZE_CONFIGS[size] || SIZE_CONFIGS.sm;

  // If user has no VIP level (VIP 0), simply render children with basic container
  if (effectiveVipLevel <= 0) {
    return (
      <div className={`relative inline-flex items-center justify-center ${className}`} onClick={onClick}>
        {children}
      </div>
    );
  }

  // Calculate dynamic glow spread and scale multiplier based on speaking state
  const speakingIntensity = isSpeaking ? Math.max(0.3, speakingVolume) : 0;
  const currentGlowSpread = isSpeaking
    ? 14 + speakingIntensity * 12
    : 8 + (effectiveVipLevel / 40) * 8;

  const currentGlowColor = isSpeaking ? theme.glowRgbaHigh : theme.glowRgba;

  const isCelestialOrCrown = effectiveVipLevel >= 31;
  const isHighTier = effectiveVipLevel >= 21;

  // Unique IDs for SVG gradients to prevent clash
  const gradId = `vip-grad-${effectiveVipLevel}-${size}`;
  const gradId2 = `vip-grad2-${effectiveVipLevel}-${size}`;

  const hasFixedDpSize = typeof fixedDpSizePx === 'number' && fixedDpSizePx > 0;
  const effectiveOuterSize = hasFixedDpSize ? fixedDpSizePx : sizeCfg.frameSize;
  const effectiveInnerSize = hasFixedDpSize ? fixedDpSizePx : sizeCfg.avatarSize;
  const ringExpandPx = hasFixedDpSize ? (size === 'xs' ? 5 : 6) : 0;

  return (
    <div
      onClick={onClick}
      className={`relative inline-flex items-center justify-center select-none group ${className}`}
      style={{
        width: `${effectiveOuterSize}px`,
        height: `${effectiveOuterSize}px`,
      }}
    >
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* 1. AMBIENT RADIAL GLOW & VOICE-REACTIVE SHOCKWAVE PULSE             */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div
        className="absolute rounded-full pointer-events-none transition-opacity duration-200"
        style={{
          inset: hasFixedDpSize ? `-${ringExpandPx}px` : '0px',
          boxShadow: isSpeaking
            ? `0 0 ${Math.min(14, currentGlowSpread)}px ${currentGlowColor}`
            : `0 0 8px ${currentGlowColor}`,
          opacity: isSpeaking ? 1 : 0.78,
        }}
      />

      {/* Voice-reactive expanding soundwave shockwave ring when speaking on mic */}
      {isSpeaking && (
        <div
          className="absolute rounded-full pointer-events-none animate-ping opacity-55"
          style={{
            inset: hasFixedDpSize ? `-${ringExpandPx}px` : '0px',
            border: `2px solid ${theme.primary}`,
            animationDuration: '1.1s',
          }}
        />
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* 2. DYNAMIC ROTATING SVG ENERGY RINGS                                 */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <svg
        className="absolute pointer-events-none z-10 overflow-visible"
        style={
          hasFixedDpSize
            ? {
                left: `-${ringExpandPx}px`,
                top: `-${ringExpandPx}px`,
                width: `calc(100% + ${ringExpandPx * 2}px)`,
                height: `calc(100% + ${ringExpandPx * 2}px)`,
              }
            : { inset: 0, width: '100%', height: '100%' }
        }
        viewBox={`0 0 ${sizeCfg.svgViewBox} ${sizeCfg.svgViewBox}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.svgGradient[0]} />
            <stop offset="50%" stopColor={theme.svgGradient[1]} />
            <stop offset="100%" stopColor={theme.svgGradient[2]} />
          </linearGradient>

          <linearGradient id={gradId2} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={theme.accent} />
            <stop offset="100%" stopColor={theme.secondary} />
          </linearGradient>
        </defs>

        {/* Outer orbital decorative ring: Dashed & Rotating */}
        <circle
          cx={sizeCfg.svgViewBox / 2}
          cy={sizeCfg.svgViewBox / 2}
          r={sizeCfg.svgViewBox / 2 - 3}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={sizeCfg.strokeWidth}
          strokeDasharray={
            isCelestialOrCrown
              ? '6 4 2 4'
              : isHighTier
              ? '10 6 3 6'
              : '8 6'
          }
          style={{
            transformOrigin: '50% 50%',
            animation: `vip-spin ${isSpeaking ? '3s' : theme.spinDuration} linear infinite`,
          }}
        />

        {/* Middle counter-rotating accent ring for VIP 16+ */}
        {effectiveVipLevel >= 11 && (
          <circle
            cx={sizeCfg.svgViewBox / 2}
            cy={sizeCfg.svgViewBox / 2}
            r={sizeCfg.svgViewBox / 2 - 5.5}
            fill="none"
            stroke={`url(#${gradId2})`}
            strokeWidth={sizeCfg.strokeWidth * 0.75}
            strokeDasharray="14 12"
            opacity={0.85}
            style={{
              transformOrigin: '50% 50%',
              animation: `vip-spin-reverse ${isSpeaking ? '4s' : '14s'} linear infinite`,
            }}
          />
        )}

        {/* Inner high-luminosity border rim */}
        <circle
          cx={sizeCfg.svgViewBox / 2}
          cy={sizeCfg.svgViewBox / 2}
          r={sizeCfg.svgViewBox / 2 - 7}
          fill="none"
          stroke={theme.innerBorder}
          strokeWidth={1}
          opacity={0.9}
        />

        {/* Orbiting Starlight Nodes / Jewels at cardinal positions for VIP 21+ */}
        {isHighTier && (
          <g
            style={{
              transformOrigin: '50% 50%',
              animation: `vip-spin ${isSpeaking ? '5s' : '18s'} linear infinite`,
            }}
          >
            {/* Top Node */}
            <circle
              cx={sizeCfg.svgViewBox / 2}
              cy={3}
              r={sizeCfg.strokeWidth + 0.5}
              fill={theme.accent}
            />
            {/* Bottom Node */}
            <circle
              cx={sizeCfg.svgViewBox / 2}
              cy={sizeCfg.svgViewBox - 3}
              r={sizeCfg.strokeWidth + 0.5}
              fill={theme.primary}
            />
            {/* Left Node (Crown/Celestial) */}
            {isCelestialOrCrown && (
              <>
                <circle
                  cx={3}
                  cy={sizeCfg.svgViewBox / 2}
                  r={sizeCfg.strokeWidth}
                  fill={theme.secondary}
                />
                <circle
                  cx={sizeCfg.svgViewBox - 3}
                  cy={sizeCfg.svgViewBox / 2}
                  r={sizeCfg.strokeWidth}
                  fill={theme.accent}
                />
              </>
            )}
          </g>
        )}
      </svg>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* 3. INNER AVATAR CONTENT SLOT (User DP + Avatar Frame)                */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div
        className={`relative z-20 rounded-full flex items-center justify-center overflow-visible ${avatarClassName}`}
        style={{
          width: `${effectiveInnerSize}px`,
          height: `${effectiveInnerSize}px`,
        }}
      >
        {children}
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* 4. DYNAMIC VIP LEVEL BADGE PILL (Centered beneath Avatar)           */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {showBadgePill && (
        <div
          className={`absolute ${sizeCfg.badgeOffset} left-1/2 -translate-x-1/2 z-30 flex items-center space-x-0.5 rounded-full ${theme.badgeBg} border ${theme.badgeBorder} ${sizeCfg.pillPadding} shadow-lg shadow-black/80 transition-transform duration-150 group-hover:scale-110 pointer-events-none whitespace-nowrap`}
          style={{
            boxShadow: `0 0 8px ${theme.glowRgba}`,
          }}
        >
          {/* Tier Icon */}
          <span className="shrink-0 flex items-center justify-center">
            {effectiveVipLevel >= 36 ? (
              <Star className="w-2.5 h-2.5 text-amber-300 fill-amber-300 animate-spin-slow" />
            ) : effectiveVipLevel >= 31 ? (
              <Crown className="w-2.5 h-2.5 text-amber-300 fill-amber-300 animate-pulse" />
            ) : effectiveVipLevel >= 26 ? (
              <Gem className="w-2.5 h-2.5 text-fuchsia-300" />
            ) : effectiveVipLevel >= 21 ? (
              <Flame className="w-2.5 h-2.5 text-rose-400 fill-rose-400 animate-bounce" />
            ) : effectiveVipLevel >= 16 ? (
              <Zap className="w-2.5 h-2.5 text-cyan-300 fill-cyan-300" />
            ) : effectiveVipLevel >= 11 ? (
              <Crown className="w-2 h-2 text-yellow-300" />
            ) : effectiveVipLevel >= 6 ? (
              <Sparkles className="w-2 h-2 text-sky-200" />
            ) : (
              <Shield className="w-2 h-2 text-amber-400" />
            )}
          </span>

          {/* Level Label: e.g. V1, V15, V40 */}
          <span
            className={`font-black tracking-tighter leading-none ${sizeCfg.badgeTextSize} ${theme.badgeText}`}
          >
            V{effectiveVipLevel}
          </span>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {/* 5. EMBEDDED KEYFRAME STYLES FOR FLUID 60FPS ROTATION & PULSE        */}
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <style>{`
        @keyframes vip-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes vip-spin-reverse {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
      `}</style>
    </div>
  );
};
