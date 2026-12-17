import React from 'react';
import { motion } from 'framer-motion';
import { WaveformColorDef, getWaveformColorForVolume } from '../../hooks/useVoiceActivity';

export interface SpeakingWaveformProps {
  isSpeaking: boolean;
  volume?: number; // 0 to 1 real-time voice volume
  intensity?: number; // 0 to 1 intensity scale
  frequencyBars?: [number, number, number, number, number] | number[];
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  variant?: 'full' | 'rings-only' | 'bars-only' | 'badge-only';
  className?: string;
  theme?: 'emerald' | 'cyan' | 'purple' | 'golden' | 'dynamic';
  colorDef?: WaveformColorDef;
  showBadge?: boolean;
}

const FALLBACK_THEME_STYLES = {
  emerald: {
    tier: 'normal' as const,
    label: 'Speaking',
    primaryColor: '#10b981',
    glowColor: 'rgba(52, 211, 153, 0.65)',
    ringBorder: 'border-emerald-400',
    ringGlow: 'rgba(52, 211, 153, 0.5)',
    barGradient: 'from-emerald-400 via-teal-300 to-cyan-400',
    badgeBg: 'bg-emerald-950/90 border-emerald-400/80 text-emerald-300',
    badgeText: 'text-emerald-300',
    arcStroke: '#34d399',
    hue: 150,
  },
  cyan: {
    tier: 'whisper' as const,
    label: 'Soft',
    primaryColor: '#06b6d4',
    glowColor: 'rgba(34, 211, 238, 0.6)',
    ringBorder: 'border-cyan-400',
    ringGlow: 'rgba(34, 211, 238, 0.5)',
    barGradient: 'from-cyan-400 via-sky-300 to-indigo-400',
    badgeBg: 'bg-cyan-950/90 border-cyan-400/80 text-cyan-300',
    badgeText: 'text-cyan-300',
    arcStroke: '#22d3ee',
    hue: 185,
  },
  purple: {
    tier: 'normal' as const,
    label: 'Speaking',
    primaryColor: '#c084fc',
    glowColor: 'rgba(192, 132, 252, 0.65)',
    ringBorder: 'border-purple-400',
    ringGlow: 'rgba(192, 132, 252, 0.5)',
    barGradient: 'from-purple-400 via-fuchsia-300 to-pink-400',
    badgeBg: 'bg-purple-950/90 border-purple-400/80 text-purple-300',
    badgeText: 'text-purple-300',
    arcStroke: '#c084fc',
    hue: 280,
  },
  golden: {
    tier: 'loud' as const,
    label: 'Loud',
    primaryColor: '#fbbf24',
    glowColor: 'rgba(251, 191, 36, 0.75)',
    ringBorder: 'border-amber-400',
    ringGlow: 'rgba(251, 191, 36, 0.65)',
    barGradient: 'from-amber-400 via-yellow-300 to-orange-400',
    badgeBg: 'bg-amber-950/90 border-amber-400/80 text-amber-300',
    badgeText: 'text-amber-300',
    arcStroke: '#fbbf24',
    hue: 45,
  },
};

/**
 * 1. Concentric Acoustic Sound Wave Rings that radiate outward from behind the avatar.
 * Dynamic scaling, expansion distance, pulse duration, and color all react to voice volume.
 */
export const SpeakingWaveformRings: React.FC<{
  isSpeaking: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  theme?: 'emerald' | 'cyan' | 'purple' | 'golden' | 'dynamic';
  colorDef?: WaveformColorDef;
  volume?: number;
}> = ({ isSpeaking, theme = 'dynamic', colorDef, volume = 0.5 }) => {
  if (!isSpeaking) return null;

  // Resolve color definition dynamically from volume or fallback theme
  const activeColor: WaveformColorDef =
    colorDef || (theme === 'dynamic' ? getWaveformColorForVolume(volume) : (FALLBACK_THEME_STYLES[theme] || FALLBACK_THEME_STYLES.emerald));

  // Intensity multipliers derived from voice volume
  const volNorm = Math.max(0.1, Math.min(1.0, volume));
  const scaleWave1 = 1.35 + volNorm * 0.85; // Scales from 1.45 up to 2.20
  const scaleWave2 = 1.20 + volNorm * 0.65; // Scales from 1.25 up to 1.85
  const scaleWave3 = 1.10 + volNorm * 0.50; // Supercharged 3rd shockwave at higher volumes
  const pulseDuration = Math.max(0.65, 1.5 - volNorm * 0.75); // Pulses much faster at high volume
  const glowRadius = Math.round(12 + volNorm * 26);

  return (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-10 overflow-visible">
      {/* Outer Pulse Wave 1 */}
      <motion.div
        key={`wave-1-${activeColor.tier}`}
        initial={{ scale: 0.92, opacity: 0.8 }}
        animate={{
          scale: [0.95, scaleWave1 * 0.8, scaleWave1],
          opacity: [0.85, 0.45 + volNorm * 0.25, 0],
        }}
        transition={{
          duration: pulseDuration,
          repeat: Infinity,
          ease: 'easeOut',
        }}
        className={`absolute inset-[-4px] rounded-full border-2 ${activeColor.ringBorder}`}
        style={{
          boxShadow: `0 0 ${glowRadius}px ${activeColor.ringGlow}`,
          borderColor: activeColor.primaryColor,
        }}
      />

      {/* Mid Pulse Wave 2 (Staggered by 30% of cycle) */}
      <motion.div
        key={`wave-2-${activeColor.tier}`}
        initial={{ scale: 0.92, opacity: 0.7 }}
        animate={{
          scale: [0.95, scaleWave2 * 0.85, scaleWave2],
          opacity: [0.8, 0.35 + volNorm * 0.3, 0],
        }}
        transition={{
          duration: pulseDuration,
          delay: pulseDuration * 0.28,
          repeat: Infinity,
          ease: 'easeOut',
        }}
        className={`absolute inset-[-2px] rounded-full border ${activeColor.ringBorder}`}
        style={{
          boxShadow: `0 0 ${Math.round(glowRadius * 0.8)}px ${activeColor.ringGlow}`,
          borderColor: activeColor.primaryColor,
        }}
      />

      {/* High-Volume Shockwave Ring (Appears when voice is elevated/loud) */}
      {volNorm > 0.55 && (
        <motion.div
          key={`wave-3-${activeColor.tier}`}
          initial={{ scale: 0.9, opacity: 0.9 }}
          animate={{
            scale: [0.95, scaleWave3 * 0.9, scaleWave3],
            opacity: [0.9, 0.5, 0],
          }}
          transition={{
            duration: pulseDuration * 0.85,
            delay: pulseDuration * 0.55,
            repeat: Infinity,
            ease: 'easeOut',
          }}
          className="absolute inset-[-6px] rounded-full border-2 border-dashed"
          style={{
            borderColor: activeColor.primaryColor,
            boxShadow: `0 0 ${glowRadius + 8}px ${activeColor.glowColor}`,
          }}
        />
      )}

      {/* Inner Glowing Breathing Aura around Avatar DP */}
      <motion.div
        animate={{
          scale: [1, 1.08 + volNorm * 0.12, 1],
          opacity: [0.65, 0.95, 0.65],
        }}
        transition={{
          duration: Math.max(0.4, pulseDuration * 0.5),
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute inset-0 rounded-full"
        style={{
          boxShadow: `0 0 ${Math.round(14 + volNorm * 18)}px 3px ${activeColor.ringGlow}, inset 0 0 10px ${activeColor.ringGlow}`,
        }}
      />
    </div>
  );
};

/**
 * 2. Left & Right Acoustic Wave Arcs flanking the avatar.
 * Amplitude, stroke width, and color react to voice volume.
 */
export const SpeakingSoundArcs: React.FC<{
  isSpeaking: boolean;
  theme?: 'emerald' | 'cyan' | 'purple' | 'golden' | 'dynamic';
  colorDef?: WaveformColorDef;
  volume?: number;
}> = ({ isSpeaking, theme = 'dynamic', colorDef, volume = 0.5 }) => {
  if (!isSpeaking) return null;

  const activeColor: WaveformColorDef =
    colorDef || (theme === 'dynamic' ? getWaveformColorForVolume(volume) : (FALLBACK_THEME_STYLES[theme] || FALLBACK_THEME_STYLES.emerald));

  const volNorm = Math.max(0.1, Math.min(1.0, volume));
  const strokeW1 = Math.min(3.2, 1.5 + volNorm * 1.5);
  const strokeW2 = Math.min(3.6, 1.8 + volNorm * 1.8);
  const arcScale = 0.95 + volNorm * 0.35;

  return (
    <>
      {/* Left Acoustic Wave Arcs */}
      <div className="absolute -left-4 top-1/2 -translate-y-1/2 pointer-events-none flex items-center z-30 select-none">
        <svg width="14" height="26" viewBox="0 0 14 26" fill="none" className="overflow-visible">
          {/* Inner arc */}
          <motion.path
            d="M 11 6 A 7 7 0 0 0 11 20"
            stroke={activeColor.arcStroke}
            strokeWidth={strokeW1}
            strokeLinecap="round"
            animate={{
              opacity: [0.45, 1, 0.45],
              scale: [0.95, arcScale, 0.95],
            }}
            transition={{ duration: 0.55, repeat: Infinity, ease: 'easeInOut' }}
          />
          {/* Outer arc */}
          <motion.path
            d="M 5 2 A 13 13 0 0 0 5 24"
            stroke={activeColor.arcStroke}
            strokeWidth={strokeW2}
            strokeLinecap="round"
            animate={{
              opacity: [0.25, 0.9, 0.25],
              scale: [0.9, arcScale * 1.15, 0.9],
            }}
            transition={{ duration: 0.65, delay: 0.15, repeat: Infinity, ease: 'easeInOut' }}
          />
        </svg>
      </div>

      {/* Right Acoustic Wave Arcs */}
      <div className="absolute -right-4 top-1/2 -translate-y-1/2 pointer-events-none flex items-center z-30 select-none">
        <svg width="14" height="26" viewBox="0 0 14 26" fill="none" className="overflow-visible">
          {/* Inner arc */}
          <motion.path
            d="M 3 6 A 7 7 0 0 1 3 20"
            stroke={activeColor.arcStroke}
            strokeWidth={strokeW1}
            strokeLinecap="round"
            animate={{
              opacity: [0.45, 1, 0.45],
              scale: [0.95, arcScale, 0.95],
            }}
            transition={{ duration: 0.55, repeat: Infinity, ease: 'easeInOut' }}
          />
          {/* Outer arc */}
          <motion.path
            d="M 9 2 A 13 13 0 0 1 9 24"
            stroke={activeColor.arcStroke}
            strokeWidth={strokeW2}
            strokeLinecap="round"
            animate={{
              opacity: [0.25, 0.9, 0.25],
              scale: [0.9, arcScale * 1.15, 0.9],
            }}
            transition={{ duration: 0.65, delay: 0.15, repeat: Infinity, ease: 'easeInOut' }}
          />
        </svg>
      </div>
    </>
  );
};

/**
 * 3. Dynamic Visual Waveform Bars (Vertical Equalizer Spectrum).
 * Bar heights, bouncing speed, gradient colors, and glowing shadow
 * dynamically modulate based on real-time Web Audio API frequency analysis and voice volume.
 */
export const SpeakingWaveformBars: React.FC<{
  isSpeaking: boolean;
  frequencyBars?: [number, number, number, number, number] | number[];
  theme?: 'emerald' | 'cyan' | 'purple' | 'golden' | 'dynamic';
  colorDef?: WaveformColorDef;
  volume?: number;
  barHeightMax?: number; // in pixels
  className?: string;
}> = ({
  isSpeaking,
  frequencyBars = [0.25, 0.6, 0.9, 0.5, 0.3],
  theme = 'dynamic',
  colorDef,
  volume = 0.5,
  barHeightMax = 18,
  className = '',
}) => {
  const activeColor: WaveformColorDef =
    colorDef || (theme === 'dynamic' ? getWaveformColorForVolume(volume) : (FALLBACK_THEME_STYLES[theme] || FALLBACK_THEME_STYLES.emerald));

  const bars = frequencyBars.length >= 5 ? frequencyBars.slice(0, 5) : [0.2, 0.5, 0.8, 0.6, 0.3];
  const volNorm = Math.max(0.1, Math.min(1.0, volume));

  return (
    <div
      className={`inline-flex items-center justify-center space-x-[2.5px] ${className}`}
      style={{ height: `${barHeightMax}px` }}
      aria-label="Audio Waveform Volume-Reactive Equalizer"
    >
      {bars.map((heightRatio, idx) => {
        // Compute dynamic height reflecting vocal frequency and volume intensity
        const volumeScaledRatio = heightRatio * (0.65 + volNorm * 0.6);
        const activeRatio = isSpeaking ? Math.max(0.18, Math.min(1.0, volumeScaledRatio)) : 0.15;
        const computedHeight = Math.round(activeRatio * barHeightMax);

        return (
          <span
            key={idx}
            className={`w-[2.5px] rounded-full bg-gradient-to-t ${activeColor.barGradient} transition-all duration-75 ease-out`}
            style={{
              height: `${Math.max(2, computedHeight)}px`,
              boxShadow: isSpeaking
                ? `0 0 ${Math.round(4 + volNorm * 8)}px ${activeColor.glowColor}`
                : 'none',
              opacity: isSpeaking ? Math.min(1, 0.7 + volNorm * 0.35) : 0.35,
            }}
          />
        );
      })}
    </div>
  );
};

/**
 * 4. Chic Glassmorphic Floating Waveform Pill Badge
 * Displays directly at the bottom-center of the avatar with volume tier label.
 */
export const SpeakingWaveformBadge: React.FC<{
  isSpeaking: boolean;
  frequencyBars?: [number, number, number, number, number] | number[];
  theme?: 'emerald' | 'cyan' | 'purple' | 'golden' | 'dynamic';
  colorDef?: WaveformColorDef;
  volume?: number;
  label?: string;
  className?: string;
}> = ({
  isSpeaking,
  frequencyBars,
  theme = 'dynamic',
  colorDef,
  volume = 0.5,
  label,
  className = '',
}) => {
  if (!isSpeaking) return null;

  const activeColor: WaveformColorDef =
    colorDef || (theme === 'dynamic' ? getWaveformColorForVolume(volume) : (FALLBACK_THEME_STYLES[theme] || FALLBACK_THEME_STYLES.emerald));

  const displayLabel = label || activeColor.label;

  return (
    <motion.div
      initial={{ scale: 0.6, opacity: 0, y: 4 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{ scale: 0.6, opacity: 0, y: 4 }}
      transition={{ duration: 0.15 }}
      className={`absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full backdrop-blur-md border shadow-lg flex items-center space-x-1 z-30 pointer-events-none whitespace-nowrap transition-colors duration-200 ${activeColor.badgeBg} ${className}`}
      style={{
        boxShadow: `0 2px 10px rgba(0,0,0,0.65), 0 0 12px ${activeColor.glowColor}`,
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full animate-ping inline-block shrink-0"
        style={{ backgroundColor: activeColor.primaryColor }}
      />
      <SpeakingWaveformBars
        isSpeaking={isSpeaking}
        frequencyBars={frequencyBars}
        theme={theme}
        colorDef={activeColor}
        volume={volume}
        barHeightMax={10}
      />
      <span className={`text-[7.5px] font-black uppercase tracking-wider ${activeColor.badgeText}`}>
        {displayLabel}
      </span>
    </motion.div>
  );
};

/**
 * Complete Dynamic Volume-Reactive Avatar Waveform Overlay.
 * Automatically morphs its intensity, ring radius, pulse speed,
 * and neon color spectrum from Soft Cyan -> Electric Emerald -> Solar Amber -> Crimson Peak
 * based on the user's vocal volume measured via Web Audio API.
 */
export const DynamicAvatarWaveform: React.FC<SpeakingWaveformProps> = ({
  isSpeaking,
  volume = 0.5,
  intensity,
  frequencyBars,
  size = 'md',
  variant = 'full',
  className = '',
  theme = 'dynamic',
  colorDef,
  showBadge = false,
}) => {
  if (!isSpeaking) return null;

  const activeColor: WaveformColorDef =
    colorDef || (theme === 'dynamic' ? getWaveformColorForVolume(volume) : (FALLBACK_THEME_STYLES[theme] || FALLBACK_THEME_STYLES.emerald));

  const effectiveVol = intensity ?? volume;

  return (
    <div className={`absolute inset-0 pointer-events-none ${className}`}>
      {/* Radiant concentric acoustic soundwave rings reacting in size & color */}
      {(variant === 'full' || variant === 'rings-only') && (
        <SpeakingWaveformRings
          isSpeaking={isSpeaking}
          size={size}
          theme={theme}
          colorDef={activeColor}
          volume={effectiveVol}
        />
      )}

      {/* Flanking acoustic wave arcs */}
      {variant === 'full' && (
        <SpeakingSoundArcs
          isSpeaking={isSpeaking}
          theme={theme}
          colorDef={activeColor}
          volume={effectiveVol}
        />
      )}

      {/* Equalizer waveform badge with dynamic volume label & equalizer bars */}
      {showBadge && (variant === 'full' || variant === 'badge-only') && (
        <SpeakingWaveformBadge
          isSpeaking={isSpeaking}
          frequencyBars={frequencyBars}
          theme={theme}
          colorDef={activeColor}
          volume={effectiveVol}
        />
      )}
    </div>
  );
};
