import React, { useState, useEffect, useRef } from 'react';
import { GiftEffectSettings } from '../../types';

interface GiftEffectLayerProps {
  effectSettings?: GiftEffectSettings | null;
  isPlaying?: boolean;
  onEffectComplete?: () => void;
  className?: string;
  isInteractivePreview?: boolean;
}

export const GiftEffectLayer: React.FC<GiftEffectLayerProps> = ({
  effectSettings,
  isPlaying = true,
  onEffectComplete,
  className = '',
  isInteractivePreview = false,
}) => {
  const hasActiveEffect = Boolean(effectSettings && effectSettings.effectType !== 'None');
  const effectType = effectSettings?.effectType ?? 'None';
  const customAssetUrl = effectSettings?.customAssetUrl;
  const sizePercent = effectSettings?.sizePercent ?? 100;
  const position = effectSettings?.position ?? 'center';
  const entryAnimation = effectSettings?.entryAnimation ?? 'burst';
  const exitAnimation = effectSettings?.exitAnimation ?? 'fade_out';
  const duration = effectSettings?.duration ?? 3;
  const delay = effectSettings?.delay ?? 0.5;
  const opacity = effectSettings?.opacity ?? 100;
  const blendMode = effectSettings?.blendMode ?? 'screen';
  const loop = effectSettings?.loop ?? false;

  const [phase, setPhase] = useState<'waiting_delay' | 'active_entry' | 'active_running' | 'active_exiting' | 'finished'>('waiting_delay');
  const delayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const entryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const durationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Exit transition duration in milliseconds (0.4s for smooth dissolve)
  const exitDurationMs = exitAnimation === 'instant' ? 50 : 400;

  useEffect(() => {
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    if (entryTimerRef.current) clearTimeout(entryTimerRef.current);
    if (durationTimerRef.current) clearTimeout(durationTimerRef.current);
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);

    // Reset state whenever play state triggers or settings change
    if (!hasActiveEffect || !isPlaying) {
      setPhase('finished');
      return;
    }

    setPhase('waiting_delay');

    const delayMs = Math.max(0, (delay || 0) * 1000);
    const durationMs = Math.max(0.5, (duration || 3) * 1000);

    const startRunning = () => {
      setPhase('active_entry');

      // After entry completes (350ms), transition to steady running
      if (entryTimerRef.current) clearTimeout(entryTimerRef.current);
      entryTimerRef.current = setTimeout(() => {
        setPhase('active_running');
      }, 350);

      // Total active run time before exit begins
      const activeRunningTime = Math.max(100, durationMs - exitDurationMs);

      durationTimerRef.current = setTimeout(() => {
        if (loop) {
          // If loop is on, cycle back to entry without disappearing
          startRunning();
        } else {
          // Trigger exit animation
          setPhase('active_exiting');

          exitTimerRef.current = setTimeout(() => {
            // Cleanly finish: never get stuck on screen
            setPhase('finished');
            if (onEffectComplete) {
              onEffectComplete();
            }
          }, exitDurationMs);
        }
      }, activeRunningTime);
    };

    if (delayMs > 0) {
      delayTimerRef.current = setTimeout(() => {
        startRunning();
      }, delayMs);
    } else {
      startRunning();
    }

    return () => {
      if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
      if (entryTimerRef.current) clearTimeout(entryTimerRef.current);
      if (durationTimerRef.current) clearTimeout(durationTimerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    };
  }, [hasActiveEffect, isPlaying, effectType, sizePercent, position, entryAnimation, exitAnimation, duration, delay, opacity, blendMode, loop, exitDurationMs]);

  // If no effect, or cleanly unmounted once finished / during pre-delay
  if (!hasActiveEffect || phase === 'waiting_delay' || phase === 'finished') {
    return null;
  }

  // Derive positioning classes & styles
  let positionClass = 'inset-0 flex items-center justify-center';
  let zIndex = 'z-20';

  if (position === 'around') {
    positionClass = 'inset-[-15%] flex items-center justify-center';
    zIndex = 'z-10';
  } else if (position === 'top') {
    positionClass = 'top-[-20%] left-0 right-0 flex items-center justify-center';
    zIndex = 'z-20';
  } else if (position === 'bottom') {
    positionClass = 'bottom-[-20%] left-0 right-0 flex items-center justify-center';
    zIndex = 'z-20';
  } else if (position === 'behind') {
    positionClass = 'inset-0 flex items-center justify-center';
    zIndex = 'z-0';
  } else if (position === 'in_front') {
    positionClass = 'inset-0 flex items-center justify-center';
    zIndex = 'z-30';
  }

  // Derive Animation classes for Entry and Exit
  let animClass = '';
  if (phase === 'active_entry') {
    switch (entryAnimation) {
      case 'burst':
        animClass = 'animate-in zoom-in-50 duration-300 ease-out';
        break;
      case 'fade_in':
        animClass = 'animate-in fade-in duration-400 ease-out';
        break;
      case 'zoom_in':
        animClass = 'animate-in zoom-in-0 duration-350 ease-out';
        break;
      case 'drop_in':
        animClass = 'animate-in slide-in-from-top-12 fade-in duration-350 ease-out';
        break;
      case 'instant':
      default:
        animClass = '';
    }
  } else if (phase === 'active_exiting') {
    switch (exitAnimation) {
      case 'fade_out':
        animClass = 'animate-out fade-out duration-400 ease-in fill-mode-forwards opacity-0 transition-opacity';
        break;
      case 'shrink_out':
        animClass = 'animate-out zoom-out-0 fade-out duration-350 ease-in fill-mode-forwards opacity-0 transition-all';
        break;
      case 'explode':
        animClass = 'animate-out zoom-out-150 fade-out duration-350 ease-in fill-mode-forwards opacity-0 transition-all';
        break;
      case 'instant':
      default:
        animClass = 'opacity-0';
    }
  }

  const containerStyle: React.CSSProperties = {
    transform: `scale(${(sizePercent || 100) / 100})`,
    opacity: (opacity || 100) / 100,
    mixBlendMode: blendMode as any,
  };

  // Render specific effect visuals
  const renderVisualEffect = () => {
    switch (effectType) {
      case 'Light Burst':
        return (
          <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center pointer-events-none select-none">
            {/* Blinding radial light flash core */}
            <div className="absolute w-44 h-44 rounded-full bg-gradient-to-tr from-amber-300 via-yellow-100 to-white blur-xl opacity-90 animate-pulse" />
            
            {/* Expanding shockwave ring */}
            <div className="absolute w-56 h-56 rounded-full border-4 border-amber-300/80 shadow-[0_0_40px_rgba(251,191,36,0.9)] animate-ping duration-1000" />
            <div className="absolute w-64 h-64 rounded-full border-2 border-white/90 shadow-[0_0_60px_rgba(255,255,255,1)] animate-pulse duration-700" />

            {/* Sun flare optical rays */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-full h-2 bg-gradient-to-r from-transparent via-amber-200 to-transparent blur-xs rotate-0 scale-x-125" />
              <div className="w-full h-2 bg-gradient-to-r from-transparent via-amber-200 to-transparent blur-xs rotate-45 scale-x-125" />
              <div className="w-full h-2 bg-gradient-to-r from-transparent via-white to-transparent blur-xs rotate-90 scale-x-125" />
              <div className="w-full h-2 bg-gradient-to-r from-transparent via-amber-200 to-transparent blur-xs rotate-135 scale-x-125" />
            </div>

            {/* Orbiting celestial sparkles */}
            <div className="absolute inset-0 flex items-center justify-center animate-spin duration-3000">
              <span className="absolute -top-4 text-3xl filter drop-shadow-[0_0_12px_#fde047]">✨</span>
              <span className="absolute -bottom-4 text-3xl filter drop-shadow-[0_0_12px_#fde047]">⭐</span>
              <span className="absolute -left-4 text-3xl filter drop-shadow-[0_0_12px_#fff]">✨</span>
              <span className="absolute -right-4 text-3xl filter drop-shadow-[0_0_12px_#f59e0b]">⚡</span>
            </div>
          </div>
        );

      case 'Glow':
        return (
          <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center pointer-events-none select-none">
            <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-fuchsia-500/50 via-purple-500/40 to-amber-400/50 blur-3xl animate-pulse" />
            <div className="absolute w-48 h-48 rounded-full bg-gradient-to-tr from-fuchsia-400/60 via-pink-400/50 to-white blur-2xl animate-pulse duration-1000" />
            <div className="absolute w-56 h-56 rounded-full border border-fuchsia-300/40 animate-ping duration-1500" />
          </div>
        );

      case 'Sparkle':
        return (
          <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center pointer-events-none select-none">
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="absolute top-2 left-6 text-3xl animate-ping duration-800 drop-shadow-[0_0_10px_#fde047]">✨</span>
              <span className="absolute top-4 right-8 text-4xl animate-bounce duration-600 drop-shadow-[0_0_15px_#f43f5e]">💎</span>
              <span className="absolute bottom-6 left-10 text-3xl animate-pulse duration-700 drop-shadow-[0_0_10px_#a855f7]">⭐</span>
              <span className="absolute bottom-8 right-6 text-3xl animate-ping duration-900 drop-shadow-[0_0_12px_#38bdf8]">✨</span>
              <span className="absolute top-1/2 left-0 text-2xl animate-bounce duration-500 drop-shadow-[0_0_10px_#fde047]">🌟</span>
              <span className="absolute top-1/2 right-0 text-2xl animate-pulse duration-600 drop-shadow-[0_0_10px_#ec4899]">✨</span>
            </div>
            <div className="w-36 h-36 rounded-full bg-gradient-to-tr from-pink-400/30 to-amber-300/30 blur-2xl animate-pulse" />
          </div>
        );

      case 'Heart Burst':
        return (
          <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center pointer-events-none select-none">
            <div className="absolute w-44 h-44 rounded-full bg-pink-600/35 blur-2xl animate-pulse" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="absolute top-2 left-10 text-3xl animate-bounce duration-700 filter drop-shadow-[0_0_15px_#f43f5e]">💖</span>
              <span className="absolute top-6 right-10 text-4xl animate-ping duration-1000 filter drop-shadow-[0_0_15px_#ec4899]">💘</span>
              <span className="absolute bottom-8 left-8 text-3xl animate-pulse duration-600 filter drop-shadow-[0_0_15px_#f43f5e]">❤️</span>
              <span className="absolute bottom-6 right-12 text-3xl animate-bounce duration-800 filter drop-shadow-[0_0_15px_#fb7185]">💓</span>
              <span className="absolute -top-3 text-3xl animate-ping duration-700 filter drop-shadow-[0_0_15px_#fda4af]">✨</span>
            </div>
            <div className="w-52 h-52 rounded-full border-2 border-pink-400/60 shadow-[0_0_30px_rgba(244,63,94,0.8)] animate-ping duration-1000" />
          </div>
        );

      case 'Fireworks':
        return (
          <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center pointer-events-none select-none">
            <div className="absolute w-48 h-48 rounded-full bg-gradient-to-tr from-amber-500/30 via-red-500/30 to-cyan-400/30 blur-2xl animate-pulse" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="absolute top-0 left-12 text-4xl animate-ping duration-700 drop-shadow-[0_0_15px_#f59e0b]">🎆</span>
              <span className="absolute top-8 right-8 text-4xl animate-bounce duration-500 drop-shadow-[0_0_15px_#ef4444]">🎇</span>
              <span className="absolute bottom-4 left-6 text-3xl animate-ping duration-900 drop-shadow-[0_0_15px_#06b6d4]">✨</span>
              <span className="absolute bottom-10 right-10 text-4xl animate-bounce duration-800 drop-shadow-[0_0_15px_#eab308]">💥</span>
            </div>
            <div className="w-60 h-60 rounded-full border border-amber-400/80 shadow-[0_0_40px_rgba(245,158,11,0.9)] animate-ping duration-800" />
          </div>
        );

      case 'Confetti':
        return (
          <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center pointer-events-none select-none overflow-hidden">
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="absolute -top-2 left-4 text-3xl animate-bounce duration-600">🎉</span>
              <span className="absolute top-4 right-6 text-3xl animate-ping duration-700">🎊</span>
              <span className="absolute bottom-4 left-10 text-2xl animate-bounce duration-500">🎈</span>
              <span className="absolute bottom-8 right-8 text-3xl animate-pulse duration-600">✨</span>
              <span className="absolute top-1/2 left-2 text-2xl animate-ping duration-800">🎗️</span>
              <span className="absolute top-1/2 right-2 text-2xl animate-bounce duration-700">🎉</span>
            </div>
            <div className="absolute inset-0 flex justify-around">
              <div className="w-2 h-6 bg-pink-500 rotate-12 animate-pulse mt-4 rounded-full shadow-md" />
              <div className="w-2.5 h-7 bg-amber-400 -rotate-45 animate-bounce mt-10 rounded-full shadow-md" />
              <div className="w-2 h-5 bg-cyan-400 rotate-45 animate-pulse mt-6 rounded-full shadow-md" />
              <div className="w-3 h-8 bg-purple-500 -rotate-12 animate-bounce mt-14 rounded-full shadow-md" />
            </div>
          </div>
        );

      case 'Smoke':
        return (
          <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center pointer-events-none select-none">
            <div className="absolute w-52 h-52 rounded-full bg-gradient-to-tr from-gray-300/40 via-purple-300/30 to-blue-200/40 blur-3xl animate-pulse duration-1500" />
            <div className="absolute w-40 h-40 rounded-full bg-white/30 blur-2xl animate-ping duration-2000" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="absolute top-6 left-12 text-4xl opacity-75 animate-pulse">💨</span>
              <span className="absolute bottom-8 right-12 text-4xl opacity-75 animate-bounce">🌫️</span>
              <span className="absolute top-12 right-8 text-3xl opacity-60 animate-ping">☁️</span>
            </div>
          </div>
        );

      case 'Golden Particles':
        return (
          <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center pointer-events-none select-none">
            <div className="absolute w-48 h-48 rounded-full bg-amber-400/35 blur-2xl animate-pulse" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="absolute top-2 left-8 text-3xl animate-bounce duration-700 filter drop-shadow-[0_0_12px_#38bdf8]">💎</span>
              <span className="absolute top-6 right-6 text-3xl animate-ping duration-1000 filter drop-shadow-[0_0_12px_#fbbf24]">✨</span>
              <span className="absolute bottom-6 left-12 text-3xl animate-pulse duration-500 filter drop-shadow-[0_0_12px_#f59e0b]">⭐</span>
              <span className="absolute bottom-8 right-10 text-3xl animate-bounce duration-900 filter drop-shadow-[0_0_12px_#38bdf8]">💎</span>
              <span className="absolute top-1/2 left-2 text-2xl animate-ping duration-800 filter drop-shadow-[0_0_12px_#f59e0b]">✨</span>
            </div>
            <div className="w-56 h-56 rounded-full border-2 border-amber-300/60 shadow-[0_0_35px_rgba(245,158,11,0.8)] animate-pulse" />
          </div>
        );

      case 'Magic Ring':
        return (
          <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center pointer-events-none select-none">
            {/* Glowing magic summoning circle with runes */}
            <div className="absolute w-56 h-56 rounded-full border-4 border-dashed border-cyan-400/80 shadow-[0_0_40px_rgba(6,182,212,0.9)] animate-spin duration-3000" />
            <div className="absolute w-44 h-44 rounded-full border-2 border-fuchsia-400/80 shadow-[0_0_30px_rgba(217,70,239,0.8)] animate-spin duration-2000" style={{ animationDirection: 'reverse' }} />
            <div className="absolute w-32 h-32 rounded-full border border-amber-300/90 shadow-[0_0_20px_rgba(252,211,77,0.9)] animate-pulse" />
            
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="absolute -top-3 text-2xl text-cyan-300 filter drop-shadow-[0_0_8px_#06b6d4]">💠</span>
              <span className="absolute -bottom-3 text-2xl text-fuchsia-300 filter drop-shadow-[0_0_8px_#d946ef]">🔯</span>
              <span className="absolute -left-3 text-2xl text-amber-300 filter drop-shadow-[0_0_8px_#fde047]">✦</span>
              <span className="absolute -right-3 text-2xl text-cyan-300 filter drop-shadow-[0_0_8px_#06b6d4]">✦</span>
            </div>
          </div>
        );

      case 'Energy Wave':
        return (
          <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center pointer-events-none select-none">
            <div className="absolute w-52 h-52 rounded-full bg-gradient-to-tr from-cyan-500/40 via-blue-600/30 to-fuchsia-600/40 blur-2xl animate-pulse" />
            <div className="absolute w-60 h-60 rounded-full border-4 border-cyan-300/80 shadow-[0_0_50px_rgba(6,182,212,1)] animate-ping duration-700" />
            <div className="absolute w-48 h-48 rounded-full border-2 border-fuchsia-400/90 shadow-[0_0_30px_rgba(217,70,239,0.9)] animate-pulse duration-500" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="absolute top-4 left-8 text-4xl animate-bounce text-cyan-300 filter drop-shadow-[0_0_12px_#22d3ee]">⚡</span>
              <span className="absolute bottom-6 right-8 text-4xl animate-ping text-amber-300 filter drop-shadow-[0_0_12px_#fde047]">⚡</span>
              <span className="absolute top-8 right-6 text-3xl animate-pulse text-fuchsia-300 filter drop-shadow-[0_0_12px_#e879f9]">✨</span>
            </div>
          </div>
        );

      case 'Custom Effect':
      default:
        if (!customAssetUrl) {
          // If no custom URL provided, fallback to elegant light aura
          return (
            <div className="relative w-64 h-64 flex items-center justify-center pointer-events-none">
              <div className="w-48 h-48 rounded-full bg-gradient-to-tr from-amber-400/40 via-fuchsia-500/30 to-cyan-400/40 blur-2xl animate-pulse" />
            </div>
          );
        }

        // Determine if video/webm or image/gif/lottie
        const isVideoAsset =
          customAssetUrl.endsWith('.mp4') ||
          customAssetUrl.endsWith('.webm') ||
          customAssetUrl.includes('video/') ||
          customAssetUrl.startsWith('data:video/');

        if (isVideoAsset) {
          return (
            <div className="relative w-full h-full flex items-center justify-center bg-transparent pointer-events-none">
              <video
                src={customAssetUrl}
                autoPlay
                playsInline
                webkit-playsinline="true"
                muted
                loop={loop}
                className="w-full h-full object-contain pointer-events-none"
                style={{ background: 'transparent' }}
              />
            </div>
          );
        }

        // Image / GIF / WebP / SVG
        return (
          <div className="relative w-full h-full flex items-center justify-center bg-transparent pointer-events-none">
            <img
              src={customAssetUrl}
              alt="Custom Gift Effect"
              className="max-w-full max-h-full object-contain pointer-events-none drop-shadow-[0_0_30px_rgba(255,255,255,0.7)]"
              style={{ background: 'transparent' }}
            />
          </div>
        );
    }
  };

  return (
    <div
      className={`absolute ${positionClass} ${zIndex} pointer-events-none overflow-visible ${animClass} ${className}`}
      style={containerStyle}
    >
      {renderVisualEffect()}
    </div>
  );
};
