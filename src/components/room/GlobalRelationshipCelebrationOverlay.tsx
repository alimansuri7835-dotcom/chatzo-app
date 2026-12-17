import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { GlobalRelationshipCelebrationEvent } from '../../types';
import { getRelationshipCardByType } from '../../config/relationshipSystemConfig';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { soundEngine } from '../../utils/soundEffects';
import { RelationshipCardArtwork } from '../relationship/RelationshipCardArtwork';

interface GlobalRelationshipCelebrationOverlayProps {
  event: GlobalRelationshipCelebrationEvent | null;
  onDismiss: () => void;
}

const CELEBRATION_AUDIO_URL = '/assets/aistudio/relationship_celebration_sfx.mp3';

// Phase 1 -> Phase 4 metallic gold confetti strips
const GOLD_CONFETTI = [
  { id: 1, left: '6%', delay: 0.05, duration: 4.8, w: 11, h: 6, drift: 26, rot: 320 },
  { id: 2, left: '14%', delay: 0.45, duration: 5.2, w: 14, h: 7, drift: -22, rot: -280 },
  { id: 3, left: '22%', delay: 0.2, duration: 4.5, w: 10, h: 6, drift: 18, rot: 410 },
  { id: 4, left: '31%', delay: 0.85, duration: 5.5, w: 13, h: 6, drift: -28, rot: 260 },
  { id: 5, left: '40%', delay: 0.3, duration: 4.7, w: 12, h: 7, drift: 24, rot: -340 },
  { id: 6, left: '52%', delay: 0.65, duration: 5.1, w: 15, h: 7, drift: -18, rot: 390 },
  { id: 7, left: '61%', delay: 0.15, duration: 4.9, w: 11, h: 6, drift: 30, rot: -310 },
  { id: 8, left: '70%', delay: 0.95, duration: 5.4, w: 14, h: 6, drift: -25, rot: 290 },
  { id: 9, left: '79%', delay: 0.35, duration: 4.6, w: 12, h: 7, drift: 20, rot: -370 },
  { id: 10, left: '88%', delay: 0.7, duration: 5.3, w: 13, h: 6, drift: -24, rot: 350 },
  { id: 11, left: '94%', delay: 0.1, duration: 4.8, w: 10, h: 6, drift: -18, rot: -260 },
  { id: 12, left: '19%', delay: 1.5, duration: 5.0, w: 13, h: 6, drift: 22, rot: 310 },
  { id: 13, left: '46%', delay: 1.8, duration: 4.9, w: 11, h: 6, drift: -20, rot: -330 },
  { id: 14, left: '75%', delay: 1.3, duration: 5.2, w: 14, h: 7, drift: 25, rot: 380 },
  { id: 15, left: '35%', delay: 2.3, duration: 4.7, w: 12, h: 6, drift: -16, rot: 270 },
  { id: 16, left: '66%', delay: 2.6, duration: 5.1, w: 13, h: 7, drift: 22, rot: -350 },
];

// Phase 3 -> Phase 4 drifting crimson rose petals
const ROSE_PETALS = [
  { id: 1, left: '8%', delay: 3.05, duration: 5.6, size: 18, sway: 32, rot: 240 },
  { id: 2, left: '18%', delay: 3.45, duration: 6.1, size: 15, sway: -28, rot: -210 },
  { id: 3, left: '29%', delay: 3.15, duration: 5.4, size: 20, sway: 24, rot: 290 },
  { id: 4, left: '43%', delay: 3.75, duration: 5.9, size: 16, sway: -34, rot: -260 },
  { id: 5, left: '58%', delay: 3.2, duration: 5.7, size: 19, sway: 28, rot: 220 },
  { id: 6, left: '71%', delay: 3.55, duration: 6.0, size: 17, sway: -24, rot: -290 },
  { id: 7, left: '83%', delay: 3.1, duration: 5.5, size: 21, sway: 26, rot: 250 },
  { id: 8, left: '92%', delay: 3.65, duration: 5.8, size: 16, sway: -30, rot: -230 },
  { id: 9, left: '12%', delay: 4.6, duration: 5.3, size: 17, sway: 25, rot: 210 },
  { id: 10, left: '50%', delay: 4.9, duration: 5.6, size: 19, sway: -26, rot: -240 },
  { id: 11, left: '86%', delay: 4.4, duration: 5.4, size: 18, sway: -22, rot: 270 },
];

// Phase 3 -> Phase 4 drifting sparkling blue diamonds
const FLOATING_DIAMONDS = [
  { id: 1, left: '74%', top: '42%', delay: 3.2, size: 26 },
  { id: 2, left: '16%', top: '48%', delay: 3.55, size: 20 },
  { id: 3, left: '84%', top: '61%', delay: 3.8, size: 18 },
  { id: 4, left: '22%', top: '66%', delay: 4.1, size: 22 },
  { id: 5, left: '68%', top: '26%', delay: 3.9, size: 16 },
];

// Golden 4-point starlight sparkles twinkling around crown, wings & card
const GOLDEN_SPARKLES = [
  { id: 1, left: '18%', top: '22%', delay: 2.1, size: 18 },
  { id: 2, left: '81%', top: '21%', delay: 2.35, size: 20 },
  { id: 3, left: '34%', top: '16%', delay: 3.1, size: 15 },
  { id: 4, left: '66%', top: '16%', delay: 3.3, size: 15 },
  { id: 5, left: '11%', top: '44%', delay: 2.5, size: 22 },
  { id: 6, left: '88%', top: '46%', delay: 2.7, size: 22 },
  { id: 7, left: '23%', top: '58%', delay: 2.85, size: 16 },
  { id: 8, left: '77%', top: '57%', delay: 3.0, size: 18 },
  { id: 9, left: '14%', top: '72%', delay: 3.45, size: 16 },
  { id: 10, left: '85%', top: '73%', delay: 3.6, size: 17 },
  { id: 11, left: '50%', top: '11%', delay: 3.05, size: 20 },
  { id: 12, left: '46%', top: '68%', delay: 3.7, size: 15 },
];

/** Detailed Multi-Feathered Metallic Golden Wing SVG (mirrors cleanly for left/right) */
const OrnateGoldenWingSvg: React.FC<{ side: 'left' | 'right'; className?: string; variant?: 'gold' | 'pearl' }> = ({
  side,
  className = '',
  variant = 'gold',
}) => {
  const gradId = `rel-wing-${variant}-${side}`;
  const highlightId = `rel-wing-hi-${variant}-${side}`;
  const isLeft = side === 'left';

  return (
    <svg
      viewBox="0 0 180 140"
      className={className}
      style={{ transform: isLeft ? 'scaleX(-1)' : undefined }}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          {variant === 'pearl' ? (
            <>
              <stop offset="0%" stopColor="#fffbeb" />
              <stop offset="38%" stopColor="#fef3c7" />
              <stop offset="72%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="30%" stopColor="#facc15" />
              <stop offset="68%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#78350f" />
            </>
          )}
        </linearGradient>
        <linearGradient id={highlightId} x1="0%" y1="0%" x2="100%" y2="20%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#fde68a" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.15" />
        </linearGradient>
      </defs>

      {/* Outer Primary Long Feathers (Top sweep to bottom tip) */}
      <path
        d="M8 62 C36 30, 96 10, 174 14 C146 34, 118 45, 76 58 Z"
        fill={`url(#${gradId})`}
        stroke="#fef08a"
        strokeWidth="1.2"
      />
      <path
        d="M10 68 C46 42, 108 26, 166 34 C136 52, 102 60, 62 68 Z"
        fill={`url(#${gradId})`}
        stroke="#fef08a"
        strokeWidth="1.1"
      />
      <path
        d="M12 75 C52 54, 106 46, 152 56 C122 72, 92 76, 52 78 Z"
        fill={`url(#${gradId})`}
        stroke="#fde047"
        strokeWidth="1"
      />
      <path
        d="M12 82 C46 68, 94 66, 134 78 C106 90, 78 90, 44 88 Z"
        fill={`url(#${gradId})`}
        stroke="#fde047"
        strokeWidth="1"
      />
      <path
        d="M10 90 C40 82, 78 86, 112 98 C86 108, 60 105, 34 98 Z"
        fill={`url(#${gradId})`}
        stroke="#fbbf24"
        strokeWidth="0.9"
      />
      <path
        d="M8 96 C30 96, 58 102, 86 116 C64 122, 42 116, 22 106 Z"
        fill={`url(#${gradId})`}
        stroke="#f59e0b"
        strokeWidth="0.9"
      />

      {/* Inner Layered Specular Plumes */}
      <path
        d="M12 64 C44 40, 88 26, 146 24 C118 40, 84 48, 46 62 Z"
        fill={`url(#${highlightId})`}
      />
      <path
        d="M14 74 C46 58, 84 52, 124 58 C96 70, 66 74, 34 78 Z"
        fill={`url(#${highlightId})`}
        opacity="0.85"
      />
      <path
        d="M12 86 C38 78, 68 80, 96 90 C70 98, 48 96, 24 92 Z"
        fill={`url(#${highlightId})`}
        opacity="0.7"
      />
    </svg>
  );
};

/** Jeweled Crimson-and-Gold Royal Crown SVG */
const RoyalCrownSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 120 82" className={className} fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="relCrownGold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fef9c3" />
        <stop offset="35%" stopColor="#facc15" />
        <stop offset="75%" stopColor="#d97706" />
        <stop offset="100%" stopColor="#92400e" />
      </linearGradient>
      <radialGradient id="relCrownVelvet" cx="50%" cy="40%" r="60%">
        <stop offset="0%" stopColor="#e11d48" />
        <stop offset="70%" stopColor="#9f1239" />
        <stop offset="100%" stopColor="#4c0519" />
      </radialGradient>
    </defs>
    {/* Inner crimson royal velvet cap */}
    <path d="M24 58 C24 30, 42 20, 60 20 C78 20, 96 30, 96 58 Z" fill="url(#relCrownVelvet)" />
    {/* Crown arches & spires */}
    <path
      d="M18 62 L10 30 L34 44 L60 16 L86 44 L110 30 L102 62 Z"
      fill="url(#relCrownGold)"
      stroke="#fef08a"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    {/* Top orb & cross */}
    <circle cx="60" cy="11" r="5" fill="url(#relCrownGold)" stroke="#fffbeb" strokeWidth="1.2" />
    <path d="M60 1 V7 M57 4 H63" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
    {/* Side pearl tips */}
    <circle cx="10" cy="27" r="4" fill="#fef9c3" stroke="#d97706" strokeWidth="1.2" />
    <circle cx="110" cy="27" r="4" fill="#fef9c3" stroke="#d97706" strokeWidth="1.2" />
    <circle cx="34" cy="40" r="3.2" fill="#fef9c3" stroke="#d97706" strokeWidth="1" />
    <circle cx="86" cy="40" r="3.2" fill="#fef9c3" stroke="#d97706" strokeWidth="1" />
    {/* Base jeweled rim */}
    <rect x="16" y="59" width="88" height="14" rx="5" fill="url(#relCrownGold)" stroke="#fef08a" strokeWidth="1.6" />
    {/* Embedded ruby, sapphire & emerald jewels */}
    <circle cx="60" cy="66" r="4.2" fill="#f43f5e" stroke="#fef9c3" strokeWidth="1.2" />
    <circle cx="38" cy="66" r="3.4" fill="#38bdf8" stroke="#fef9c3" strokeWidth="1" />
    <circle cx="82" cy="66" r="3.4" fill="#38bdf8" stroke="#fef9c3" strokeWidth="1" />
    <circle cx="24" cy="66" r="2.6" fill="#34d399" stroke="#fef9c3" strokeWidth="0.9" />
    <circle cx="96" cy="66" r="2.6" fill="#34d399" stroke="#fef9c3" strokeWidth="0.9" />
  </svg>
);

/** Crisp Faceted Blue Diamond SVG */
const FacetedDiamondSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 40 36" className={className} fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="relDiaTop" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#e0f2fe" />
        <stop offset="50%" stopColor="#38bdf8" />
        <stop offset="100%" stopColor="#0284c7" />
      </linearGradient>
      <linearGradient id="relDiaBot" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#7dd3fc" />
        <stop offset="50%" stopColor="#0ea5e9" />
        <stop offset="100%" stopColor="#0369a1" />
      </linearGradient>
    </defs>
    <polygon points="10,3 30,3 38,13 20,34 2,13" fill="url(#relDiaBot)" stroke="#bae6fd" strokeWidth="1.3" />
    <polygon points="10,3 30,3 26,13 14,13" fill="url(#relDiaTop)" />
    <polygon points="14,13 26,13 20,34" fill="#bae6fd" fillOpacity="0.45" />
    <line x1="2" y1="13" x2="38" y2="13" stroke="#e0f2fe" strokeWidth="1" />
  </svg>
);

/** Curved Crimson Rose Petal SVG */
const RosePetalSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 28 24" className={className} fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="relRosePetal" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fb7185" />
        <stop offset="48%" stopColor="#e11d48" />
        <stop offset="100%" stopColor="#881337" />
      </linearGradient>
    </defs>
    <path
      d="M4 16 C2 7, 11 1, 20 4 C27 6, 28 16, 20 20 C14 23, 6 22, 4 16 Z"
      fill="url(#relRosePetal)"
    />
    <path
      d="M8 13 C10 8, 16 6, 21 8"
      stroke="#fecdd3"
      strokeOpacity="0.45"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  </svg>
);

/** Twinkling 4-Point Golden Star Sparkle SVG */
const FourPointSparkleSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
    <path
      d="M14 1 L16.8 11.2 L27 14 L16.8 16.8 L14 27 L11.2 16.8 L1 14 L11.2 11.2 Z"
      fill="#fef08a"
    />
    <circle cx="14" cy="14" r="3" fill="#ffffff" />
  </svg>
);

export const GlobalRelationshipCelebrationOverlay: React.FC<
  GlobalRelationshipCelebrationOverlayProps
> = ({ event, onDismiss }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [stage, setStage] = useState<'flyin' | 'burst' | 'showcase' | 'exit'>('flyin');

  // Synchronized 0s–10s Staged Sequence Controller & Soundtrack Playback
  useEffect(() => {
    if (!event?.id) return;

    setStage('flyin');

    // Play the exact extracted celebration soundtrack (with Web Audio fallback if autoplay blocked)
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      const audio = new Audio(CELEBRATION_AUDIO_URL);
      audio.volume = 0.88;
      audio.preload = 'auto';
      audioRef.current = audio;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          soundEngine.playRelationshipCelebrationFanfare();
        });
      }
    } catch {
      soundEngine.playRelationshipCelebrationFanfare();
    }

    // Phase 2 (1.0s): Card Open & Wing Burst + Radial Golden Rays
    const tBurst = window.setTimeout(() => setStage('burst'), 1000);
    // Phase 3 (1.6s): Winged Twin Partner Avatars, Crown, Heartbeat Line, Headline & Ribbon Banner
    const tShowcase = window.setTimeout(() => setStage('showcase'), 1600);
    // Phase 4 End (4.4s -> 5.0s): Smooth graceful fade-out
    const tExit = window.setTimeout(() => setStage('exit'), 4400);
    // Auto-dismiss at 5.0s
    const tDone = window.setTimeout(() => onDismiss(), 5000);

    return () => {
      window.clearTimeout(tBurst);
      window.clearTimeout(tShowcase);
      window.clearTimeout(tExit);
      window.clearTimeout(tDone);
      if (audioRef.current) {
        try {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
        } catch {}
        audioRef.current = null;
      }
    };
  }, [event?.id, onDismiss]);

  const cardDef = event ? getRelationshipCardByType(event.relationshipType) : null;
  const isBurstOrAfter = stage === 'burst' || stage === 'showcase' || stage === 'exit';
  const isShowcaseOrAfter = stage === 'showcase' || stage === 'exit';

  return (
    <AnimatePresence>
      {event && cardDef && (
        <motion.div
          key={event.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: stage === 'exit' ? 0 : 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: stage === 'exit' ? 0.75 : 0.35, ease: 'easeInOut' }}
          // Strictly pointer-events-none across the full viewport so voice audio, mic seats & room controls are NEVER blocked
          className="fixed inset-0 z-[160] pointer-events-none flex items-center justify-center overflow-hidden"
          style={{ perspective: '1000px' }}
          aria-live="polite"
        >
          {/* 1. Ambient Dark-Gold Cinematic Radial Scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: isBurstOrAfter ? 1 : 0.65 }}
            transition={{ duration: 0.7 }}
            className="absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(251,191,36,0.28)_0%,rgba(217,119,6,0.14)_34%,rgba(8,10,22,0.58)_100%)]"
          />

          {/* Tiny Non-Intrusive Skip Button (Only interactive element; rest of screen is 100% click-through) */}
          <button
            type="button"
            onClick={onDismiss}
            className="pointer-events-auto absolute top-4 right-4 z-50 w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 border border-amber-300/45 flex items-center justify-center text-amber-100/90 transition cursor-pointer backdrop-blur-xs"
            aria-label="Dismiss celebration"
          >
            <X className="w-4 h-4" />
          </button>

          {/* 2. PHASE 1 -> 4: Falling Metallic Gold Confetti Strips (0s - 10s) */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {GOLD_CONFETTI.map((c) => (
              <motion.div
                key={c.id}
                initial={{ y: '-12vh', x: 0, rotateX: 0, rotateZ: 0, opacity: 0 }}
                animate={{
                  y: '112vh',
                  x: [0, c.drift, -c.drift * 0.6, c.drift * 0.5],
                  rotateX: [0, 220, 440, 680],
                  rotateZ: [0, c.rot],
                  opacity: [0, 1, 1, 0.85, 0],
                }}
                transition={{
                  duration: c.duration,
                  delay: c.delay,
                  repeat: Infinity,
                  ease: 'linear',
                }}
                style={{
                  left: c.left,
                  width: c.w,
                  height: c.h,
                  background: 'linear-gradient(135deg, #fef9c3 0%, #facc15 45%, #b45309 100%)',
                  boxShadow: '0 0 6px rgba(253, 224, 71, 0.6)',
                }}
                className="absolute top-0 rounded-[2px]"
              />
            ))}
          </div>

          {/* 3. PHASE 1 (0s - 2s): Luminous Golden Sparkle Comet Trail behind flying card */}
          {stage === 'flyin' && (
            <svg
              viewBox="0 0 400 720"
              className="absolute inset-0 w-full h-full max-w-md mx-auto pointer-events-none z-10 overflow-visible"
              fill="none"
            >
              <defs>
                <linearGradient id="cometTrailGrad" x1="100%" y1="100%" x2="40%" y2="40%">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity="0" />
                  <stop offset="45%" stopColor="#fde047" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0.98" />
                </linearGradient>
                <filter id="cometGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <motion.path
                d="M 340 590 Q 300 440 200 370"
                stroke="url(#cometTrailGrad)"
                strokeWidth="7"
                strokeLinecap="round"
                filter="url(#cometGlow)"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: [0, 1, 1], opacity: [0, 1, 0] }}
                transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
              />
              <motion.path
                d="M 70 570 Q 115 445 200 370"
                stroke="url(#cometTrailGrad)"
                strokeWidth="3.5"
                strokeLinecap="round"
                filter="url(#cometGlow)"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: [0, 1, 1], opacity: [0, 0.75, 0] }}
                transition={{ duration: 0.9, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>
          )}

          {/* 4. PHASE 3 -> 4: Floating Crimson Rose Petals (3s - 10s) */}
          {isShowcaseOrAfter && (
            <div className="absolute inset-0 overflow-hidden pointer-events-none z-30">
              {ROSE_PETALS.map((p) => (
                <motion.div
                  key={p.id}
                  initial={{ y: '-8vh', x: 0, rotate: 0, opacity: 0 }}
                  animate={{
                    y: '108vh',
                    x: [0, p.sway, -p.sway * 0.7, p.sway * 0.4],
                    rotate: [0, p.rot],
                    opacity: [0, 0.95, 0.95, 0],
                  }}
                  transition={{
                    duration: p.duration,
                    delay: Math.max(0, p.delay - 3.0),
                    repeat: Infinity,
                    ease: 'linear',
                  }}
                  style={{ left: p.left, width: p.size, height: p.size }}
                  className="absolute top-0 drop-shadow-[0_2px_6px_rgba(190,18,60,0.55)]"
                >
                  <RosePetalSvg className="w-full h-full" />
                </motion.div>
              ))}
            </div>
          )}

          {/* 5. PHASE 3 -> 4: Drifting Sparkling Blue Diamonds (3s - 10s) */}
          {isShowcaseOrAfter &&
            FLOATING_DIAMONDS.map((d) => (
              <motion.div
                key={d.id}
                initial={{ opacity: 0, scale: 0.3, y: 18 }}
                animate={{
                  opacity: [0, 1, 0.92, 1],
                  scale: [0.4, 1.08, 0.95, 1.05],
                  y: [16, -10, -2, -16],
                  rotate: [-8, 10, -6, 8],
                }}
                transition={{
                  duration: 3.4,
                  delay: Math.max(0, d.delay - 3.0),
                  repeat: Infinity,
                  repeatType: 'mirror',
                  ease: 'easeInOut',
                }}
                style={{ left: d.left, top: d.top, width: d.size, height: d.size }}
                className="absolute z-30 drop-shadow-[0_0_12px_rgba(56,189,248,0.85)]"
              >
                <FacetedDiamondSvg className="w-full h-full" />
              </motion.div>
            ))}

          {/* 6. PHASE 2 -> 4: Twinkling Golden 4-Point Starlight Sparkles */}
          {isBurstOrAfter &&
            GOLDEN_SPARKLES.map((s) => (
              <motion.div
                key={s.id}
                initial={{ opacity: 0, scale: 0 }}
                animate={{
                  opacity: [0, 1, 0.25, 1, 0],
                  scale: [0.3, 1.15, 0.6, 1.1, 0.3],
                  rotate: [0, 45, 90],
                }}
                transition={{
                  duration: 2.2,
                  delay: Math.max(0, s.delay - 2.0),
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                style={{ left: s.left, top: s.top, width: s.size, height: s.size }}
                className="absolute z-30 drop-shadow-[0_0_10px_rgba(254,240,138,0.95)]"
              >
                <FourPointSparkleSvg className="w-full h-full" />
              </motion.div>
            ))}

          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          {/* CENTER STAGE COMPOSITION (Strictly matches the 0s–10s Reference Video!)   */}
          {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
          <div className="relative z-20 w-full max-w-[390px] px-3 flex flex-col items-center justify-center">
            {/* PHASE 2 -> 4: Radial Golden Sunburst Light Rays & Flash Bloom behind Center Card */}
            {isBurstOrAfter && (
              <div className="absolute left-1/2 top-[53%] -translate-x-1/2 -translate-y-1/2 pointer-events-none">
                {/* Initial Burst Impact Flash */}
                <motion.div
                  initial={{ scale: 0.2, opacity: 0.95 }}
                  animate={{ scale: 2.2, opacity: 0 }}
                  transition={{ duration: 0.95, ease: 'easeOut' }}
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full bg-[radial-gradient(circle,rgba(255,251,235,0.95)_0%,rgba(251,191,36,0.55)_42%,transparent_72%)]"
                />

                {/* Continuously Rotating Radiant Golden Sunburst Rays */}
                <motion.div
                  initial={{ scale: 0.3, opacity: 0 }}
                  animate={{ scale: 1, opacity: 0.92, rotate: 360 }}
                  transition={{
                    scale: { duration: 0.75, ease: [0.22, 1, 0.36, 1] },
                    opacity: { duration: 0.5 },
                    rotate: { duration: 24, repeat: Infinity, ease: 'linear' },
                  }}
                  className="w-[430px] h-[430px] flex items-center justify-center"
                >
                  <svg viewBox="0 0 400 400" className="w-full h-full" fill="none">
                    <defs>
                      <radialGradient id="relSunburstRay" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#fffbeb" stopOpacity="0.95" />
                        <stop offset="30%" stopColor="#fde047" stopOpacity="0.62" />
                        <stop offset="68%" stopColor="#f59e0b" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    {Array.from({ length: 16 }).map((_, idx) => {
                      const angle = idx * 22.5;
                      return (
                        <polygon
                          key={idx}
                          points="200,200 186,6 214,6"
                          fill="url(#relSunburstRay)"
                          transform={`rotate(${angle} 200 200)`}
                          opacity={idx % 2 === 0 ? 0.85 : 0.45}
                        />
                      );
                    })}
                    <circle cx="200" cy="200" r="118" fill="url(#relSunburstRay)" opacity="0.65" />
                  </svg>
                </motion.div>
              </div>
            )}

            {/* ── PHASE 3 (3.0s): TOP ROYAL CROWN + WINGED TWIN PARTNER AVATARS + PULSING HEARTBEAT ── */}
            <div className="relative w-full min-h-[126px] flex flex-col items-center justify-end mb-1">
              {isShowcaseOrAfter && (
                <>
                  {/* Top Royal Crown */}
                  <motion.div
                    initial={{ opacity: 0, y: -28, scale: 0.45 }}
                    animate={{ opacity: 1, y: [0, -3, 0], scale: 1 }}
                    transition={{
                      opacity: { duration: 0.45 },
                      scale: { type: 'spring', stiffness: 280, damping: 18 },
                      y: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' },
                    }}
                    className="relative z-30 -mb-2.5 drop-shadow-[0_0_16px_rgba(251,191,36,0.95)]"
                  >
                    <RoyalCrownSvg className="w-[62px] h-[44px]" />
                  </motion.div>

                  {/* Twin Winged Partner Avatars + Center Pink Heartbeat Line */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.72, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                    className="relative z-20 w-full flex items-center justify-center px-1"
                  >
                    {/* LEFT PARTNER (Sender) + Left Angel Wing + Sapphire-Gold Nameplate */}
                    <div className="relative flex flex-col items-center">
                      {/* Left Wing extending outward */}
                      <motion.div
                        initial={{ scaleX: 0, opacity: 0, rotate: 16 }}
                        animate={{
                          scaleX: 1,
                          opacity: 1,
                          rotate: [0, -4, 0],
                        }}
                        transition={{
                          scaleX: { duration: 0.55, delay: 0.16, ease: [0.22, 1, 0.36, 1] },
                          opacity: { duration: 0.35, delay: 0.16 },
                          rotate: { duration: 2.8, delay: 0.7, repeat: Infinity, ease: 'easeInOut' },
                        }}
                        style={{ transformOrigin: 'right center' }}
                        className="absolute right-[44px] top-0 w-[76px] h-[58px] pointer-events-none drop-shadow-[0_0_12px_rgba(254,240,138,0.8)]"
                      >
                        <OrnateGoldenWingSvg side="left" variant="pearl" className="w-full h-full" />
                      </motion.div>

                      {/* Circular Gold-Trimmed Portrait Medallion */}
                      <div className="relative z-10 w-[64px] h-[64px] rounded-full p-[3px] bg-gradient-to-b from-[#fef9c3] via-[#facc15] to-[#b45309] shadow-[0_0_20px_rgba(251,191,36,0.75)]">
                        <div className="w-full h-full rounded-full p-[1.5px] bg-gradient-to-tr from-sky-400 via-amber-200 to-sky-300">
                          <img
                            src={event.senderAvatar || DEFAULT_AVATAR_DATA_URI}
                            alt={event.senderName}
                            className="w-full h-full rounded-full object-cover bg-[#1b1230]"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      </div>

                      {/* Beveled Blue-Gold Nameplate */}
                      <div className="-mt-2 z-20 px-2.5 py-0.5 rounded-full bg-gradient-to-b from-[#2563eb] via-[#1d4ed8] to-[#1e3a8a] border-[1.5px] border-[#fde047] shadow-[0_3px_10px_rgba(0,0,0,0.65)] max-w-[104px]">
                        <span className="block text-[9.5px] font-black uppercase tracking-wide text-[#fef9c3] truncate text-center leading-tight">
                          {event.senderName}
                        </span>
                      </div>
                    </div>

                    {/* CENTER PULSING NEON PINK HEARTBEAT LINE */}
                    <div className="relative w-[78px] h-[44px] -mx-1 flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 92 44" className="w-full h-full overflow-visible" fill="none">
                        <defs>
                          <linearGradient id="relNeonEcg" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#f472b6" stopOpacity="0.65" />
                            <stop offset="50%" stopColor="#ff2e93" />
                            <stop offset="100%" stopColor="#f472b6" stopOpacity="0.65" />
                          </linearGradient>
                          <filter id="relNeonGlow" x="-40%" y="-40%" width="180%" height="180%">
                            <feGaussianBlur stdDeviation="3.2" result="blur" />
                            <feMerge>
                              <feMergeNode in="blur" />
                              <feMergeNode in="SourceGraphic" />
                            </feMerge>
                          </filter>
                        </defs>
                        {/* Outer Neon Pink Halo */}
                        <motion.path
                          d="M 2 22 L 22 22 L 29 22 L 36 7 L 44 37 L 53 11 L 60 28 L 66 22 L 90 22"
                          stroke="#ff2e93"
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          filter="url(#relNeonGlow)"
                          opacity={0.55}
                          animate={{ opacity: [0.35, 0.85, 0.35] }}
                          transition={{ duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}
                        />
                        {/* Crisp Inner Bright Core Trace */}
                        <motion.path
                          d="M 2 22 L 22 22 L 29 22 L 36 7 L 44 37 L 53 11 L 60 28 L 66 22 L 90 22"
                          stroke="url(#relNeonEcg)"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{ duration: 0.65, ease: 'easeOut' }}
                        />
                        <motion.path
                          d="M 2 22 L 22 22 L 29 22 L 36 7 L 44 37 L 53 11 L 60 28 L 66 22 L 90 22"
                          stroke="#fff1f2"
                          strokeWidth="1.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          animate={{ opacity: [0.55, 1, 0.55] }}
                          transition={{ duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}
                        />
                      </svg>
                    </div>

                    {/* RIGHT PARTNER (Receiver) + Right Golden Wing + Rose-Gold Nameplate */}
                    <div className="relative flex flex-col items-center">
                      {/* Right Wing extending outward */}
                      <motion.div
                        initial={{ scaleX: 0, opacity: 0, rotate: -16 }}
                        animate={{
                          scaleX: 1,
                          opacity: 1,
                          rotate: [0, 4, 0],
                        }}
                        transition={{
                          scaleX: { duration: 0.55, delay: 0.16, ease: [0.22, 1, 0.36, 1] },
                          opacity: { duration: 0.35, delay: 0.16 },
                          rotate: { duration: 2.8, delay: 0.7, repeat: Infinity, ease: 'easeInOut' },
                        }}
                        style={{ transformOrigin: 'left center' }}
                        className="absolute left-[44px] top-0 w-[76px] h-[58px] pointer-events-none drop-shadow-[0_0_12px_rgba(254,240,138,0.8)]"
                      >
                        <OrnateGoldenWingSvg side="right" variant="pearl" className="w-full h-full" />
                      </motion.div>

                      {/* Circular Gold-Rose Portrait Medallion */}
                      <div className="relative z-10 w-[64px] h-[64px] rounded-full p-[3px] bg-gradient-to-b from-[#fef9c3] via-[#facc15] to-[#b45309] shadow-[0_0_20px_rgba(244,63,94,0.65)]">
                        <div className="w-full h-full rounded-full p-[1.5px] bg-gradient-to-tr from-rose-400 via-pink-200 to-amber-300">
                          <img
                            src={event.receiverAvatar || DEFAULT_AVATAR_DATA_URI}
                            alt={event.receiverName}
                            className="w-full h-full rounded-full object-cover bg-[#1b1230]"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      </div>

                      {/* Beveled Rose-Gold Nameplate */}
                      <div className="-mt-2 z-20 px-2.5 py-0.5 rounded-full bg-gradient-to-b from-[#ec4899] via-[#db2777] to-[#9d174d] border-[1.5px] border-[#fde047] shadow-[0_3px_10px_rgba(0,0,0,0.65)] max-w-[104px]">
                        <span className="block text-[9.5px] font-black uppercase tracking-wide text-[#fef9c3] truncate text-center leading-tight">
                          {event.receiverName}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                </>
              )}
            </div>

            {/* ── PHASE 3 (3.35s): BOLD 3D METALLIC GOLD HEADLINE ("NEW RELATIONSHIP BOND!") ── */}
            <div className="relative z-30 min-h-[34px] flex items-center justify-center mb-1.5">
              {isShowcaseOrAfter && (
                <motion.h2
                  initial={{ opacity: 0, scale: 0.55, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{
                    duration: 0.55,
                    delay: 0.25,
                    type: 'spring',
                    stiffness: 260,
                    damping: 18,
                  }}
                  className="text-[22px] sm:text-[24px] font-black tracking-wide uppercase text-center leading-none select-none"
                  style={{
                    backgroundImage:
                      'linear-gradient(180deg, #fffbeb 0%, #fde047 38%, #f59e0b 75%, #b45309 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    filter:
                      'drop-shadow(0 2px 0 rgba(78, 30, 6, 0.96)) drop-shadow(0 5px 14px rgba(251, 191, 36, 0.72))',
                  }}
                >
                  NEW RELATIONSHIP BOND!
                </motion.h2>
              )}
            </div>

            {/* ── PHASE 1 -> 4: CENTER FLY-IN RELATIONSHIP CARD + PHASE 2 UNFOLDING GOLDEN WINGS ── */}
            <div className="relative z-20 flex items-center justify-center my-1">
              {/* LEFT UNFOLDING GOLDEN WING (Unfolds at Phase 2: 2.0s) */}
              {isBurstOrAfter && (
                <motion.div
                  initial={{ scaleX: 0, opacity: 0, rotate: 22 }}
                  animate={{
                    scaleX: 1,
                    opacity: 1,
                    rotate: [0, -3.5, 0, -2.5, 0],
                  }}
                  transition={{
                    scaleX: { duration: 0.7, ease: [0.16, 1, 0.3, 1] },
                    opacity: { duration: 0.35 },
                    rotate: { duration: 3.4, delay: 0.8, repeat: Infinity, ease: 'easeInOut' },
                  }}
                  style={{ transformOrigin: 'right center' }}
                  className="absolute right-[122px] top-1/2 -translate-y-1/2 w-[128px] h-[112px] pointer-events-none z-10 drop-shadow-[0_0_18px_rgba(250,204,21,0.85)]"
                >
                  <OrnateGoldenWingSvg side="left" variant="gold" className="w-full h-full" />
                </motion.div>
              )}

              {/* RIGHT UNFOLDING GOLDEN WING (Unfolds at Phase 2: 2.0s) */}
              {isBurstOrAfter && (
                <motion.div
                  initial={{ scaleX: 0, opacity: 0, rotate: -22 }}
                  animate={{
                    scaleX: 1,
                    opacity: 1,
                    rotate: [0, 3.5, 0, 2.5, 0],
                  }}
                  transition={{
                    scaleX: { duration: 0.7, ease: [0.16, 1, 0.3, 1] },
                    opacity: { duration: 0.35 },
                    rotate: { duration: 3.4, delay: 0.8, repeat: Infinity, ease: 'easeInOut' },
                  }}
                  style={{ transformOrigin: 'left center' }}
                  className="absolute left-[122px] top-1/2 -translate-y-1/2 w-[128px] h-[112px] pointer-events-none z-10 drop-shadow-[0_0_18px_rgba(250,204,21,0.85)]"
                >
                  <OrnateGoldenWingSvg side="right" variant="gold" className="w-full h-full" />
                </motion.div>
              )}

              {/* CENTER ORNATE ROYAL RELATIONSHIP CARD (Flies in 0s–2s, bursts open 2s–3s, floats 3s–10s) */}
              <motion.div
                initial={{
                  x: 92,
                  y: 165,
                  scale: 0.34,
                  rotateX: 46,
                  rotateY: -34,
                  rotateZ: -24,
                  opacity: 0,
                }}
                animate={
                  stage === 'flyin'
                    ? {
                        x: [92, 24, 0],
                        y: [165, 58, 0],
                        scale: [0.34, 0.76, 0.94],
                        rotateX: [46, 16, 0],
                        rotateY: [-34, -10, 0],
                        rotateZ: [-24, -6, 0],
                        opacity: [0, 1, 1],
                      }
                    : stage === 'burst'
                    ? {
                        x: 0,
                        y: 0,
                        scale: [0.94, 1.09, 1.02],
                        rotateX: 0,
                        rotateY: 0,
                        rotateZ: 0,
                        opacity: 1,
                      }
                    : {
                        x: 0,
                        y: [0, -5, 0],
                        scale: 1,
                        rotateX: 0,
                        rotateY: 0,
                        rotateZ: 0,
                        opacity: 1,
                      }
                }
                transition={
                  stage === 'flyin'
                    ? { duration: 0.95, ease: [0.22, 1, 0.36, 1] }
                    : stage === 'burst'
                    ? { duration: 0.55, ease: [0.22, 1, 0.36, 1] }
                    : { y: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } }
                }
                className="relative z-20 w-[138px] h-[184px] rounded-[16px] p-[2.5px] bg-gradient-to-b from-[#fef9c3] via-[#facc15] to-[#b45309] shadow-[0_0_38px_rgba(251,191,36,0.8)]"
              >
                <div className="relative w-full h-full rounded-[14px] overflow-hidden bg-[#2b0916]">
                  {/* Ornate Royal Relationship Card Artwork (COUPLE / BESTU / HOMIE / BROTHER / SISTER) */}
                  <RelationshipCardArtwork
                    card={cardDef}
                    loading="eager"
                    className="w-full h-full object-cover select-none"
                  />

                  {/* Diagonal Golden Specular Light Sweep across the card */}
                  <motion.div
                    initial={{ x: '-140%' }}
                    animate={{ x: '220%' }}
                    transition={{
                      duration: 1.5,
                      delay: 1.9,
                      repeat: Infinity,
                      repeatDelay: 2.2,
                      ease: 'easeInOut',
                    }}
                    className="absolute inset-y-0 w-14 -skew-x-24 bg-gradient-to-r from-transparent via-amber-100/55 to-transparent pointer-events-none"
                  />
                </div>
              </motion.div>
            </div>

            {/* ── PHASE 3 (3.55s): 3D CURLED GOLDEN SILK RIBBON BANNER ── */}
            <div className="relative z-30 w-full min-h-[74px] flex items-center justify-center mt-2">
              {isShowcaseOrAfter && (
                <motion.div
                  initial={{ opacity: 0, scaleX: 0.35, y: 18 }}
                  animate={{ opacity: 1, scaleX: 1, y: 0 }}
                  transition={{
                    duration: 0.6,
                    delay: 0.42,
                    type: 'spring',
                    stiffness: 230,
                    damping: 20,
                  }}
                  className="relative w-full max-w-[332px] h-[68px] flex items-center justify-center drop-shadow-[0_8px_22px_rgba(0,0,0,0.65)]"
                >
                  {/* Custom 3D Folded Golden Silk Scroll Ribbon SVG */}
                  <svg
                    viewBox="0 0 360 78"
                    className="absolute inset-0 w-full h-full overflow-visible"
                    fill="none"
                    preserveAspectRatio="none"
                  >
                    <defs>
                      <linearGradient id="relRibbonMain" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#b45309" />
                        <stop offset="14%" stopColor="#f59e0b" />
                        <stop offset="35%" stopColor="#fef08a" />
                        <stop offset="50%" stopColor="#fffbeb" />
                        <stop offset="65%" stopColor="#fde047" />
                        <stop offset="86%" stopColor="#f59e0b" />
                        <stop offset="100%" stopColor="#b45309" />
                      </linearGradient>
                      <linearGradient id="relRibbonTail" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#92400e" />
                        <stop offset="55%" stopColor="#d97706" />
                        <stop offset="100%" stopColor="#78350f" />
                      </linearGradient>
                    </defs>
                    {/* Left & Right Curled Back Ribbon Tails */}
                    <path d="M 6 18 L 46 14 L 46 66 L 4 68 L 18 44 Z" fill="url(#relRibbonTail)" />
                    <path d="M 354 18 L 314 14 L 314 66 L 356 68 L 342 44 Z" fill="url(#relRibbonTail)" />
                    {/* Fold Shadow Triangles */}
                    <polygon points="36,60 54,54 54,68" fill="#451a03" opacity="0.8" />
                    <polygon points="324,60 306,54 306,68" fill="#451a03" opacity="0.8" />
                    {/* Center Arched Golden Silk Scroll Body */}
                    <path
                      d="M 32 10 Q 180 2 328 10 L 322 64 Q 180 56 38 64 Z"
                      fill="url(#relRibbonMain)"
                      stroke="#fef9c3"
                      strokeWidth="1.6"
                    />
                    {/* Subtle Inner Hairline Border */}
                    <path
                      d="M 42 16 Q 180 9 318 16 L 314 58 Q 180 51 46 58 Z"
                      stroke="#b45309"
                      strokeOpacity="0.45"
                      strokeWidth="1"
                      fill="none"
                    />
                  </svg>

                  {/* Dynamic Partner Names + Relationship Title */}
                  <div className="relative z-10 px-9 text-center leading-tight">
                    <div className="text-[12.5px] sm:text-[13.5px] font-black uppercase tracking-wide text-[#451a03] truncate max-w-[260px]">
                      {event.senderName}{' '}
                      <span className="inline-block text-rose-600 drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)]">
                        ❤️
                      </span>{' '}
                      {event.receiverName}
                    </div>
                    <div className="text-[12.5px] sm:text-[13.5px] font-black uppercase tracking-wider text-[#5c2105] mt-0.5">
                      ARE NOW {cardDef.label}!
                    </div>
                  </div>
                </motion.div>
              )}
            </div>

            {/* ── BOTTOM GLOBAL BROADCAST PILL (Matches Video & Reference Footer) ── */}
            <div className="relative z-30 min-h-[28px] mt-1.5 flex items-center justify-center">
              {isShowcaseOrAfter && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.6 }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-black/70 border border-amber-300/55 shadow-[0_4px_16px_rgba(0,0,0,0.55)] backdrop-blur-sm"
                >
                  <span className="text-[11px] font-black text-amber-300 tabular-nums">
                    +{event.cpPointsAdded.toLocaleString()} CP
                  </span>
                  <span className="text-[11px] font-bold text-amber-50/95">
                    Level {event.cpLevel} • Broadcasted to all Global Rooms
                  </span>
                </motion.div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
