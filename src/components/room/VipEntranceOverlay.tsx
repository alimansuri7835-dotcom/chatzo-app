import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Volume2, VolumeX } from 'lucide-react';
import { User, CinematicArrivalAnimationId } from '../../types';
import { VipTierName } from '../common/VipBadge';

export const FIRST_RECHARGE_ENTRY_VIDEO_URL =
  '/assets/aistudio/1st-recharge-entry_8sW6y6B1_f251da4e.mp4';

export const DEFAULT_ID_ENTRY_VIDEO_URL = FIRST_RECHARGE_ENTRY_VIDEO_URL;

export interface VipEntranceEvent {
  id: string;
  user: User;
  tier: VipTierName;
  roomId: string;
  roomTitle: string;
  timestamp: number;
  videoUrl?: string;
  /** Optional playback cutoff in seconds (e.g. 15.2s for Lion, 14.5s for Eagle) */
  maxDurationSec?: number;
  /** Optional role-specific entry subtitle shown beneath user name */
  entryLabel?: string;
}

interface VipEntranceOverlayProps {
  entrance: VipEntranceEvent | null;
  onDismiss: () => void;
}

export interface CinematicArrivalConfig {
  id: CinematicArrivalAnimationId;
  name: string;
  title: string;
  badge: string;
  vehicleIcon: string;
  vehicleName: string;
  gradient: string;
  cardBorder: string;
  beamColor: string;
  particleColors: string[];
  bgAura: string;
  flyStyle: 'dragon' | 'cyber' | 'aurora' | 'phoenix' | 'vortex' | 'celestial';
  description: string;
  soundPresetHint: string;
  videoUrl?: string;
}

export const CINEMATIC_ANIMATIONS: Record<
  Exclude<CinematicArrivalAnimationId, 'default'>,
  CinematicArrivalConfig
> = {
  'dragon-chariot': {
    id: 'dragon-chariot',
    name: 'Blazing Golden Eagle Entry',
    title: 'BLAZING EAGLE ROYAL ENTRY',
    badge: 'Fiery Eagle Descent',
    vehicleIcon: '🦅',
    vehicleName: 'Blazing Golden Eagle',
    gradient: 'from-amber-400 via-yellow-200 to-orange-500',
    cardBorder: 'from-amber-400 via-yellow-300 to-orange-500',
    beamColor: 'rgba(245, 158, 11, 0.65)',
    particleColors: ['#fbbf24', '#fef08a', '#d97706', '#f59e0b', '#ffffff'],
    bgAura: 'from-amber-500/40 via-yellow-950/60 to-transparent',
    flyStyle: 'dragon',
    description: 'Blazing fiery eagle descent across 75% of the broadcast room',
    soundPresetHint: 'Eagle Roar & Fanfare',
    videoUrl: DEFAULT_ID_ENTRY_VIDEO_URL,
  },
  'cyber-jet': {
    id: 'cyber-jet',
    name: 'Sapphire Cyber Jet',
    title: 'SAPPHIRE CYBER JET WARP',
    badge: 'Hyperspace Dive',
    vehicleIcon: '⚡',
    vehicleName: 'Sapphire Quantum Cyber Jet',
    gradient: 'from-cyan-400 via-sky-100 to-blue-600',
    cardBorder: 'from-cyan-400 via-blue-400 to-indigo-500',
    beamColor: 'rgba(56, 189, 248, 0.7)',
    particleColors: ['#38bdf8', '#e0f2fe', '#0284c7', '#818cf8', '#ffffff'],
    bgAura: 'from-cyan-500/40 via-blue-950/60 to-transparent',
    flyStyle: 'cyber',
    description: 'Supersonic dive with quantum speed grid and neon soundwave trail',
    soundPresetHint: 'Cyber Bass Drop',
    videoUrl: DEFAULT_ID_ENTRY_VIDEO_URL,
  },
  'aurora-supercar': {
    id: 'aurora-supercar',
    name: 'Aurora Wings Supercar',
    title: 'PRISMATIC AURORA WINGS',
    badge: 'Crystal Prism Drift',
    vehicleIcon: '💎',
    vehicleName: 'Prismatic Aurora Wings Hypercar',
    gradient: 'from-fuchsia-400 via-pink-200 to-purple-600',
    cardBorder: 'from-fuchsia-400 via-pink-300 to-purple-600',
    beamColor: 'rgba(217, 70, 239, 0.75)',
    particleColors: ['#e879f9', '#f0abfc', '#a855f7', '#38bdf8', '#ffffff'],
    bgAura: 'from-fuchsia-500/40 via-purple-950/60 to-transparent',
    flyStyle: 'aurora',
    description: 'Iridescent crystalline drift trailing diamond starbursts and aurora light',
    soundPresetHint: 'Crystal Cascade',
    videoUrl: DEFAULT_ID_ENTRY_VIDEO_URL,
  },
  'golden-phoenix': {
    id: 'golden-phoenix',
    name: 'Royal Emperor Phoenix',
    title: 'ROYAL EMPEROR PHOENIX REIGN',
    badge: 'Sunburst Descent',
    vehicleIcon: '👑',
    vehicleName: 'Royal Emperor Golden Phoenix',
    gradient: 'from-amber-300 via-yellow-100 to-amber-600',
    cardBorder: 'from-amber-300 via-yellow-200 to-amber-500',
    beamColor: 'rgba(251, 191, 36, 0.8)',
    particleColors: ['#fef08a', '#fbbf24', '#f59e0b', '#fb923c', '#ffffff'],
    bgAura: 'from-amber-400/50 via-purple-950/70 to-transparent',
    flyStyle: 'phoenix',
    description: 'Majestic imperial phoenix descent with radiant sunburst coronation wings',
    soundPresetHint: 'Imperial Anthem',
    videoUrl: DEFAULT_ID_ENTRY_VIDEO_URL,
  },
  'galaxy-vortex': {
    id: 'galaxy-vortex',
    name: 'Cosmic Galaxy Vortex',
    title: 'COSMIC GALAXY VORTEX ENTRY',
    badge: 'Gravitational Singularity',
    vehicleIcon: '🌌',
    vehicleName: 'Starfall Nebula Cosmic Cruiser',
    gradient: 'from-indigo-400 via-purple-200 to-pink-600',
    cardBorder: 'from-indigo-500 via-purple-400 to-pink-500',
    beamColor: 'rgba(129, 140, 248, 0.75)',
    particleColors: ['#818cf8', '#c084fc', '#e879f9', '#60a5fa', '#ffffff'],
    bgAura: 'from-indigo-600/40 via-purple-950/70 to-transparent',
    flyStyle: 'vortex',
    description: 'Interdimensional warp vortex opening a starlit accretion rift in the room',
    soundPresetHint: 'Cosmic Vortex',
    videoUrl: DEFAULT_ID_ENTRY_VIDEO_URL,
  },
  'celestial-portal': {
    id: 'celestial-portal',
    name: 'Celestial Divine Portal',
    title: 'CELESTIAL DIVINE PORTAL',
    badge: 'Angelic Light Pillar',
    vehicleIcon: '🕊️',
    vehicleName: 'Sacred Angelic Light Chariot',
    gradient: 'from-amber-200 via-white to-amber-400',
    cardBorder: 'from-yellow-200 via-amber-300 to-white',
    beamColor: 'rgba(254, 240, 138, 0.8)',
    particleColors: ['#fef9c3', '#fde047', '#fef08a', '#ffffff', '#e0f2fe'],
    bgAura: 'from-yellow-400/40 via-amber-950/60 to-transparent',
    flyStyle: 'celestial',
    description: 'Pure holy light pillar descending from heavens with floating angel feathers',
    soundPresetHint: 'Angelic Bells',
    videoUrl: DEFAULT_ID_ENTRY_VIDEO_URL,
  },
};

export const VipEntranceOverlay: React.FC<VipEntranceOverlayProps> = ({
  entrance,
  onDismiss,
}) => {
  const [isMuted, setIsMuted] = useState(false);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const entranceId = entrance?.id;
  const effectiveMaxDurationSec = entrance?.maxDurationSec || 15;

  useEffect(() => {
    if (!entranceId) return;

    // Auto-hide at 5 seconds for all room entry effects
    const fallbackMs = Math.round(effectiveMaxDurationSec * 1000);
    const timer = setTimeout(() => {
      onDismissRef.current();
    }, fallbackMs);

    return () => {
      clearTimeout(timer);
    };
  }, [entranceId, effectiveMaxDurationSec]);

  useEffect(() => {
    const el = videoRef.current;
    if (!entranceId || !el) return;
    el.volume = 0.95;
    el.currentTime = 0;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (!videoRef.current) return;
        videoRef.current.muted = true;
        setIsMuted(true);
        videoRef.current.play().catch(() => {});
      });
    }
  }, [entranceId]);

  if (!entrance) return null;

  const entryVideoSrc = entrance.videoUrl || DEFAULT_ID_ENTRY_VIDEO_URL;
  const userAvatar = entrance.user.avatar || '';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 overflow-hidden select-none pointer-events-none">
        {/* 75% Broadcast Container with 4-Side Soft Feathered Fade */}
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="relative flex items-center justify-center w-[92vw] max-w-[400px] h-[75vh] max-h-[660px] pointer-events-none"
        >
          {/* Top-Right Audio Mute Control (No manual close/skip button; auto-closes on completion) */}
          <div className="pointer-events-auto absolute top-3 right-3 z-30 flex items-center">
            <button
              type="button"
              onClick={() => setIsMuted((prev) => !prev)}
              className="p-1.5 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-amber-400/40 text-white transition active:scale-95 cursor-pointer"
              title={isMuted ? 'Unmute Entry' : 'Mute Entry'}
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-gray-300" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-amber-300" />
              )}
            </button>
          </div>

          {/* 4-Side Feathered Fade Video Stage (75% Broad Height) */}
          <div
            className="relative w-full h-full rounded-[30px] overflow-hidden"
            style={{
              WebkitMaskImage:
                'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.5) 5%, black 12%, black 88%, rgba(0,0,0,0.5) 95%, transparent 100%), linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.5) 5%, black 12%, black 88%, rgba(0,0,0,0.5) 95%, transparent 100%)',
              WebkitMaskComposite: 'source-in',
              maskImage:
                'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.5) 5%, black 12%, black 88%, rgba(0,0,0,0.5) 95%, transparent 100%), linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.5) 5%, black 12%, black 88%, rgba(0,0,0,0.5) 95%, transparent 100%)',
              maskComposite: 'intersect',
            }}
          >
            <video
              key={entrance.id}
              ref={videoRef}
              src={entryVideoSrc}
              autoPlay
              playsInline
              loop={false}
              onEnded={() => onDismissRef.current()}
              onError={() => onDismissRef.current()}
              className="w-full h-full object-cover opacity-95"
            />
          </div>

          {/* Center Overlay: Only User DP in center + User Name directly below (no banner box) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.15, type: 'spring', stiffness: 240, damping: 20 }}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none px-4"
          >
            {/* User DP */}
            <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-full p-[2.5px] bg-gradient-to-tr from-amber-400 via-orange-500 to-yellow-200 shadow-[0_0_22px_rgba(251,191,36,0.9)]">
              {userAvatar ? (
                <img
                  src={userAvatar}
                  alt={entrance.user.name}
                  className="w-full h-full rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-full h-full rounded-full bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white font-black text-xl">
                  {(entrance.user.name || 'U').charAt(0).toUpperCase()}
                </div>
              )}
            </div>

            {/* User Name directly below DP */}
            <span
              className="mt-2 text-base sm:text-lg font-black text-white text-center truncate max-w-[220px] px-2"
              style={{
                textShadow: '0 2px 8px rgba(0,0,0,0.95), 0 0 12px rgba(251,191,36,0.65)',
              }}
            >
              {entrance.user.name}
            </span>
          </motion.div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
