import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export type WaveformTheme = 'emerald' | 'gold' | 'rgb' | 'heart' | 'cyber';

interface DynamicVoiceWaveformProps {
  isSpeaking: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  theme?: WaveformTheme | string;
  voiceLevel?: number; // 0.0 to 1.0
  variant?: 'both' | 'ripples' | 'bars';
  className?: string;
}

// Color palettes and gradients for the waveform themes
const THEME_CONFIGS: Record<
  string,
  {
    primaryColor: string;
    secondaryColor: string;
    glowColor: string;
    barGradient: string;
    rippleBorder: string;
    rippleBg: string;
    ringAura: string;
  }
> = {
  emerald: {
    primaryColor: '#10b981',
    secondaryColor: '#06b6d4',
    glowColor: 'rgba(16,185,129,0.75)',
    barGradient: 'from-emerald-400 via-teal-300 to-cyan-400',
    rippleBorder: 'border-emerald-400/60',
    rippleBg: 'bg-emerald-500/15',
    ringAura: 'rgba(16,185,129,0.6)',
  },
  gold: {
    primaryColor: '#fbbf24',
    secondaryColor: '#f97316',
    glowColor: 'rgba(245,158,11,0.85)',
    barGradient: 'from-amber-300 via-yellow-400 to-orange-500',
    rippleBorder: 'border-amber-400/70',
    rippleBg: 'bg-amber-500/20',
    ringAura: 'rgba(245,158,11,0.7)',
  },
  rgb: {
    primaryColor: '#ec4899',
    secondaryColor: '#38bdf8',
    glowColor: 'rgba(236,72,153,0.85)',
    barGradient: 'from-pink-500 via-amber-400 to-cyan-400',
    rippleBorder: 'border-pink-400/70',
    rippleBg: 'bg-gradient-to-r from-pink-500/15 via-purple-500/15 to-cyan-500/15',
    ringAura: 'rgba(168,85,247,0.7)',
  },
  heart: {
    primaryColor: '#f43f5e',
    secondaryColor: '#ec4899',
    glowColor: 'rgba(244,63,94,0.8)',
    barGradient: 'from-rose-400 via-pink-400 to-red-500',
    rippleBorder: 'border-rose-400/70',
    rippleBg: 'bg-rose-500/20',
    ringAura: 'rgba(244,63,94,0.65)',
  },
  cyber: {
    primaryColor: '#00f2fe',
    secondaryColor: '#4facfe',
    glowColor: 'rgba(6,182,212,0.85)',
    barGradient: 'from-cyan-400 via-sky-400 to-blue-500',
    rippleBorder: 'border-cyan-400/70',
    rippleBg: 'bg-cyan-500/20',
    ringAura: 'rgba(6,182,212,0.7)',
  },
};

export const DynamicVoiceWaveform: React.FC<DynamicVoiceWaveformProps> = ({
  isSpeaking,
  size = 'md',
  theme = 'emerald',
  voiceLevel,
  variant = 'both',
  className = '',
}) => {
  // Normalize theme
  let resolvedThemeKey = 'emerald';
  if (theme) {
    if (theme.includes('gold')) resolvedThemeKey = 'gold';
    else if (theme.includes('rgb')) resolvedThemeKey = 'rgb';
    else if (theme.includes('heart')) resolvedThemeKey = 'heart';
    else if (theme.includes('electric') || theme.includes('cyber')) resolvedThemeKey = 'cyber';
    else if (THEME_CONFIGS[theme]) resolvedThemeKey = theme;
  }
  const config = THEME_CONFIGS[resolvedThemeKey] || THEME_CONFIGS.emerald;

  // Real-time animated fluctuating bar heights for realistic sound visualization
  const [internalFrequencies, setInternalFrequencies] = useState<number[]>([
    0.3, 0.7, 1.0, 0.85, 0.5,
  ]);

  useEffect(() => {
    if (!isSpeaking) return;

    let animFrame: number;
    let tick = 0;

    const updateFrequencies = () => {
      tick += 0.18;
      // Natural speech cadence with 5 or 7 dynamic equalizer bars
      const baseLevel = voiceLevel !== undefined ? voiceLevel : 0.75 + 0.25 * Math.sin(tick * 1.5);
      
      const b0 = Math.max(0.2, (0.4 + 0.35 * Math.sin(tick * 2.1 + 0.5)) * baseLevel);
      const b1 = Math.max(0.3, (0.7 + 0.3 * Math.sin(tick * 2.8 + 1.2)) * baseLevel);
      const b2 = Math.max(0.4, (0.95 + 0.25 * Math.sin(tick * 3.4 + 2.1)) * baseLevel);
      const b3 = Math.max(0.3, (0.8 + 0.3 * Math.sin(tick * 2.5 + 3.0)) * baseLevel);
      const b4 = Math.max(0.2, (0.5 + 0.35 * Math.sin(tick * 1.9 + 4.2)) * baseLevel);

      setInternalFrequencies([b0, b1, b2, b3, b4]);
      animFrame = requestAnimationFrame(updateFrequencies);
    };

    animFrame = requestAnimationFrame(updateFrequencies);
    return () => cancelAnimationFrame(animFrame);
  }, [isSpeaking, voiceLevel]);

  if (!isSpeaking) return null;

  // Size adaptations for bar heights and ripples
  const sizeMap = {
    xs: {
      barWidth: 'w-0.5',
      maxBarHeight: 10,
      gap: 'gap-0.5',
      rippleScaleMax: 1.35,
      barContainer: '-bottom-1.5',
    },
    sm: {
      barWidth: 'w-0.5 sm:w-1',
      maxBarHeight: 14,
      gap: 'gap-0.5',
      rippleScaleMax: 1.45,
      barContainer: '-bottom-2',
    },
    md: {
      barWidth: 'w-1',
      maxBarHeight: 18,
      gap: 'gap-1',
      rippleScaleMax: 1.55,
      barContainer: '-bottom-2.5',
    },
    lg: {
      barWidth: 'w-1.5',
      maxBarHeight: 24,
      gap: 'gap-1',
      rippleScaleMax: 1.6,
      barContainer: '-bottom-3',
    },
    xl: {
      barWidth: 'w-1.5',
      maxBarHeight: 28,
      gap: 'gap-1.5',
      rippleScaleMax: 1.65,
      barContainer: '-bottom-3.5',
    },
    '2xl': {
      barWidth: 'w-2',
      maxBarHeight: 36,
      gap: 'gap-1.5',
      rippleScaleMax: 1.7,
      barContainer: '-bottom-4',
    },
  };

  const currentSizeConfig = sizeMap[size] || sizeMap.md;

  return (
    <div
      className={`absolute inset-0 pointer-events-none flex items-center justify-center overflow-visible select-none z-0 ${className}`}
      style={{ background: 'transparent' }}
    >
      {/* ━━━━━━━━━━━━━━━━━━━━ 1. EXPANDING ACOUSTIC SOUNDWAVE RIPPLES ━━━━━━━━━━━━━━━━━━━━ */}
      {(variant === 'both' || variant === 'ripples') && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-0">
          {/* Ripple Wave 1 (Inner energetic burst) */}
          <motion.div
            initial={{ scale: 0.95, opacity: 0.85 }}
            animate={{
              scale: [1.0, currentSizeConfig.rippleScaleMax],
              opacity: [0.85, 0.45, 0],
            }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              ease: 'easeOut',
            }}
            className={`absolute inset-0 rounded-full border-2 ${config.rippleBorder} ${config.rippleBg}`}
            style={{
              boxShadow: `0 0 16px ${config.glowColor}, inset 0 0 12px ${config.glowColor}`,
            }}
          />

          {/* Ripple Wave 2 (Mid acoustic wave) */}
          <motion.div
            initial={{ scale: 0.95, opacity: 0.65 }}
            animate={{
              scale: [1.0, currentSizeConfig.rippleScaleMax * 1.15],
              opacity: [0.7, 0.35, 0],
            }}
            transition={{
              duration: 1.5,
              delay: 0.5,
              repeat: Infinity,
              ease: 'easeOut',
            }}
            className={`absolute inset-0 rounded-full border ${config.rippleBorder}`}
            style={{
              boxShadow: `0 0 20px ${config.glowColor}`,
            }}
          />

          {/* Ripple Wave 3 (Wide ambient resonance ring) */}
          <motion.div
            initial={{ scale: 0.95, opacity: 0.45 }}
            animate={{
              scale: [1.0, currentSizeConfig.rippleScaleMax * 1.3],
              opacity: [0.5, 0.2, 0],
            }}
            transition={{
              duration: 1.5,
              delay: 1.0,
              repeat: Infinity,
              ease: 'easeOut',
            }}
            className={`absolute inset-0 rounded-full border border-dashed ${config.rippleBorder}`}
            style={{
              boxShadow: `0 0 24px ${config.glowColor}`,
            }}
          />

          {/* Lateral Acoustic Wave Arcs (Sound radiating horizontally) */}
          {size !== 'xs' && (
            <>
              {/* Left Acoustic Arc Waves */}
              <motion.div
                animate={{
                  opacity: [0.4, 0.95, 0.4],
                  x: [-2, -6, -2],
                }}
                transition={{ duration: 0.8, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -left-3 sm:-left-4 flex items-center justify-center text-xs pointer-events-none"
                style={{ color: config.primaryColor, filter: `drop-shadow(0 0 6px ${config.glowColor})` }}
              >
                <svg width="12" height="28" viewBox="0 0 12 28" fill="none">
                  <path
                    d="M 10 2 C 2 8 2 20 10 26"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 6 6 C 0 10 0 18 6 22"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    opacity="0.75"
                  />
                </svg>
              </motion.div>

              {/* Right Acoustic Arc Waves */}
              <motion.div
                animate={{
                  opacity: [0.4, 0.95, 0.4],
                  x: [2, 6, 2],
                }}
                transition={{ duration: 0.8, repeat: Infinity, ease: 'easeInOut', delay: 0.15 }}
                className="absolute -right-3 sm:-right-4 flex items-center justify-center text-xs pointer-events-none"
                style={{ color: config.primaryColor, filter: `drop-shadow(0 0 6px ${config.glowColor})` }}
              >
                <svg width="12" height="28" viewBox="0 0 12 28" fill="none">
                  <path
                    d="M 2 2 C 10 8 10 20 2 26"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 6 6 C 12 10 12 18 6 22"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    opacity="0.75"
                  />
                </svg>
              </motion.div>
            </>
          )}
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ 2. DYNAMIC EQUALIZER FREQUENCY BARS ━━━━━━━━━━━━━━━━━━━━ */}
      {(variant === 'both' || variant === 'bars') && (
        <div
          className={`absolute ${currentSizeConfig.barContainer} left-1/2 -translate-x-1/2 z-40 flex items-end justify-center ${currentSizeConfig.gap} px-2 py-0.5 rounded-full bg-black/75 backdrop-blur-md border border-white/20 shadow-lg pointer-events-none`}
          style={{
            boxShadow: `0 2px 10px rgba(0,0,0,0.8), 0 0 12px ${config.glowColor}`,
          }}
        >
          {internalFrequencies.map((freq, idx) => {
            const barHeight = Math.max(3, Math.round(freq * currentSizeConfig.maxBarHeight));
            return (
              <motion.div
                key={idx}
                animate={{ height: barHeight }}
                transition={{ duration: 0.08, ease: 'linear' }}
                className={`${currentSizeConfig.barWidth} rounded-full bg-gradient-to-t ${config.barGradient} shrink-0`}
                style={{
                  height: `${barHeight}px`,
                  boxShadow: `0 0 6px ${config.primaryColor}`,
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
