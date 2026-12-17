import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Crown, Sparkles, Star } from 'lucide-react';
import { User } from '../../types';
import { VipTierName, VipBadge, VIP_TIER_CONFIG } from '../common/VipBadge';
import { soundEngine } from '../../utils/soundEffects';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

export interface VipGlowingBorderRevealProps {
  user: User;
  tier?: VipTierName;
  roomTitle?: string;
  vehicleName?: string;
  vehicleIcon?: string;
  onDismiss: () => void;
  autoDismissDuration?: number; // ms, default 5000
}

export const VipGlowingBorderReveal: React.FC<VipGlowingBorderRevealProps> = ({
  user,
  tier = 'crown',
  roomTitle = 'Chatzo Party Room',
  vehicleName = 'Imperial Golden Dragon Chariot',
  vehicleIcon = '🐉',
  onDismiss,
  autoDismissDuration = 5000,
}) => {
  const [particles, setParticles] = useState<
    { id: number; left: number; top: number; size: number; delay: number; duration: number }[]
  >([]);

  const config = VIP_TIER_CONFIG[tier] || VIP_TIER_CONFIG.crown;

  // Tier color mapping for glowing border and toast
  const tierColorPalette: Record<
    VipTierName,
    {
      borderColor: string;
      glowColor: string;
      cornerColor: string;
      toastBg: string;
      nameGradient: string;
      accentBadge: string;
    }
  > = {
    starter: {
      borderColor: 'from-slate-400 via-slate-200 to-slate-500',
      glowColor: 'rgba(148, 163, 184, 0.5)',
      cornerColor: '#94a3b8',
      toastBg: 'from-slate-950 via-slate-900 to-slate-950 border-slate-400 shadow-slate-950/80',
      nameGradient: 'from-white via-slate-100 to-slate-300',
      accentBadge: 'bg-slate-500/20 text-slate-200 border-slate-400/40',
    },
    emperor_legend: {
      borderColor: 'from-amber-400 via-purple-300 to-amber-500',
      glowColor: 'rgba(245, 158, 11, 0.85)',
      cornerColor: '#f59e0b',
      toastBg: 'from-zinc-950 via-[#2a0f3b] to-zinc-950 border-amber-400/90 shadow-amber-950/80',
      nameGradient: 'from-amber-200 via-yellow-100 to-purple-300',
      accentBadge: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    },
    crown: {
      borderColor: 'from-amber-400 via-yellow-200 to-amber-600',
      glowColor: 'rgba(245, 158, 11, 0.75)',
      cornerColor: '#f59e0b',
      toastBg: 'from-zinc-950 via-[#2a1303] to-zinc-950 border-amber-400/90 shadow-amber-950/80',
      nameGradient: 'from-amber-200 via-yellow-100 to-amber-400',
      accentBadge: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    },
    diamond_crown: {
      borderColor: 'from-sky-300 via-white to-indigo-500',
      glowColor: 'rgba(99, 102, 241, 0.82)',
      cornerColor: '#818cf8',
      toastBg: 'from-indigo-950/95 via-[#181242] to-slate-950/95 border-sky-300 shadow-indigo-950/80',
      nameGradient: 'from-sky-100 via-white to-indigo-200',
      accentBadge: 'bg-indigo-500/20 text-sky-200 border-sky-300/40',
    },
    diamond: {
      borderColor: 'from-fuchsia-400 via-pink-200 to-purple-600',
      glowColor: 'rgba(217, 70, 239, 0.8)',
      cornerColor: '#e879f9',
      toastBg: 'from-purple-950/95 via-[#230b3b] to-indigo-950/95 border-fuchsia-300 shadow-fuchsia-950/80',
      nameGradient: 'from-fuchsia-200 via-pink-100 to-purple-300',
      accentBadge: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/40',
    },
    royal_sapphire: {
      borderColor: 'from-blue-400 via-sky-200 to-blue-700',
      glowColor: 'rgba(37, 99, 235, 0.8)',
      cornerColor: '#3b82f6',
      toastBg: 'from-slate-950/95 via-[#0a1d4a] to-blue-950/95 border-blue-300 shadow-blue-950/80',
      nameGradient: 'from-blue-200 via-sky-100 to-blue-300',
      accentBadge: 'bg-blue-500/20 text-blue-200 border-blue-400/40',
    },
    emerald: {
      borderColor: 'from-emerald-400 via-teal-200 to-emerald-700',
      glowColor: 'rgba(16, 185, 129, 0.78)',
      cornerColor: '#10b981',
      toastBg: 'from-emerald-950/95 via-[#052e22] to-slate-950/95 border-emerald-300 shadow-emerald-950/80',
      nameGradient: 'from-emerald-200 via-teal-100 to-emerald-300',
      accentBadge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
    },
    ruby: {
      borderColor: 'from-rose-400 via-pink-200 to-rose-700',
      glowColor: 'rgba(225, 29, 72, 0.78)',
      cornerColor: '#f43f5e',
      toastBg: 'from-rose-950/95 via-[#380817] to-slate-950/95 border-rose-300 shadow-rose-950/80',
      nameGradient: 'from-rose-200 via-pink-100 to-rose-300',
      accentBadge: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
    },
    amethyst: {
      borderColor: 'from-purple-400 via-fuchsia-200 to-purple-700',
      glowColor: 'rgba(147, 51, 234, 0.78)',
      cornerColor: '#a855f7',
      toastBg: 'from-purple-950/95 via-[#250a40] to-slate-950/95 border-purple-300 shadow-purple-950/80',
      nameGradient: 'from-purple-200 via-fuchsia-100 to-purple-300',
      accentBadge: 'bg-purple-500/20 text-purple-200 border-purple-400/40',
    },
    platinum: {
      borderColor: 'from-cyan-400 via-sky-100 to-blue-600',
      glowColor: 'rgba(56, 189, 248, 0.75)',
      cornerColor: '#38bdf8',
      toastBg: 'from-slate-950/95 via-[#081e3a] to-blue-950/95 border-cyan-300 shadow-cyan-950/80',
      nameGradient: 'from-cyan-200 via-sky-100 to-blue-300',
      accentBadge: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40',
    },
    golden_star: {
      borderColor: 'from-amber-300 via-yellow-100 to-amber-500',
      glowColor: 'rgba(245, 158, 11, 0.68)',
      cornerColor: '#fbbf24',
      toastBg: 'from-[#1e1003] via-[#331c05] to-[#1e1003] border-amber-300 shadow-amber-950/80',
      nameGradient: 'from-amber-200 via-yellow-100 to-amber-300',
      accentBadge: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    },
    gold: {
      borderColor: 'from-amber-300 via-yellow-100 to-amber-500',
      glowColor: 'rgba(245, 158, 11, 0.65)',
      cornerColor: '#fbbf24',
      toastBg: 'from-[#1e1003] via-[#331c05] to-[#1e1003] border-amber-300 shadow-amber-950/80',
      nameGradient: 'from-amber-200 via-yellow-100 to-amber-300',
      accentBadge: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    },
    silver: {
      borderColor: 'from-slate-300 via-white to-slate-400',
      glowColor: 'rgba(203, 213, 225, 0.6)',
      cornerColor: '#e2e8f0',
      toastBg: 'from-slate-950 via-slate-900 to-slate-950 border-slate-300 shadow-slate-950/80',
      nameGradient: 'from-white via-slate-100 to-slate-300',
      accentBadge: 'bg-slate-500/20 text-slate-200 border-slate-400/40',
    },
    bronze: {
      borderColor: 'from-amber-700 via-amber-500 to-amber-800',
      glowColor: 'rgba(217, 119, 6, 0.5)',
      cornerColor: '#d97706',
      toastBg: 'from-[#220d04] via-[#3d1808] to-[#220d04] border-amber-600 shadow-amber-950/80',
      nameGradient: 'from-amber-200 via-orange-100 to-amber-400',
      accentBadge: 'bg-amber-700/20 text-amber-400 border-amber-600/40',
    },
  };

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const palette = tierColorPalette[tier] || tierColorPalette.crown;

  useEffect(() => {
    // Play celebratory VIP sound and arrival stinger
    soundEngine.playVipEntranceByTier(tier);
    soundEngine.playVipArrivalStinger();

    // Generate edge sparkler particles
    const sparks = Array.from({ length: 24 }, (_, i) => ({
      id: i,
      left: i % 2 === 0 ? Math.random() * 100 : i % 4 === 1 ? 0 : 100,
      top: i % 2 === 1 ? Math.random() * 100 : i % 4 === 0 ? 0 : 100,
      size: Math.random() * 5 + 3,
      delay: Math.random() * 0.6,
      duration: Math.random() * 1.4 + 1.2,
    }));
    setParticles(sparks);

    // Auto dismiss
    const timer = setTimeout(() => {
      onDismissRef.current();
    }, autoDismissDuration);

    return () => clearTimeout(timer);
  }, [tier, autoDismissDuration]);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 pointer-events-none overflow-hidden">
        {/* ================================================================= */}
        {/* 1. GLOWING BORDER REVEAL PERIMETER */}
        {/* ================================================================= */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="absolute inset-0 pointer-events-none"
        >
          {/* Top Border Light Beam */}
          <motion.div
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className={`absolute top-0 left-0 right-0 h-1 sm:h-1.5 bg-gradient-to-r ${palette.borderColor} shadow-[0_0_25px_${palette.glowColor}] z-30`}
          />

          {/* Bottom Border Light Beam */}
          <motion.div
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: 'easeOut', delay: 0.1 }}
            className={`absolute bottom-0 left-0 right-0 h-1 sm:h-1.5 bg-gradient-to-r ${palette.borderColor} shadow-[0_0_25px_${palette.glowColor}] z-30`}
          />

          {/* Left Border Light Beam */}
          <motion.div
            initial={{ scaleY: 0, opacity: 0 }}
            animate={{ scaleY: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: 'easeOut', delay: 0.15 }}
            className={`absolute top-0 bottom-0 left-0 w-1 sm:w-1.5 bg-gradient-to-b ${palette.borderColor} shadow-[0_0_25px_${palette.glowColor}] z-30`}
          />

          {/* Right Border Light Beam */}
          <motion.div
            initial={{ scaleY: 0, opacity: 0 }}
            animate={{ scaleY: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: 'easeOut', delay: 0.2 }}
            className={`absolute top-0 bottom-0 right-0 w-1 sm:w-1.5 bg-gradient-to-b ${palette.borderColor} shadow-[0_0_25px_${palette.glowColor}] z-30`}
          />

          {/* Inset Perimeter Glow Frame */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              boxShadow: `inset 0 0 50px ${palette.glowColor}, inset 0 0 100px rgba(0,0,0,0.5)`,
            }}
          />

          {/* Four Radiant Corner Starbursts */}
          {/* Top-Left Corner */}
          <motion.div
            initial={{ scale: 0, rotate: -45, opacity: 0 }}
            animate={{ scale: [0, 1.4, 1], rotate: 0, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="absolute top-2 left-2 z-40 text-amber-300 drop-shadow-[0_0_12px_rgba(245,158,11,1)]"
          >
            <Sparkles className="w-6 h-6 animate-spin" style={{ animationDuration: '6s' }} />
          </motion.div>

          {/* Top-Right Corner */}
          <motion.div
            initial={{ scale: 0, rotate: 45, opacity: 0 }}
            animate={{ scale: [0, 1.4, 1], rotate: 0, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="absolute top-2 right-2 z-40 text-amber-300 drop-shadow-[0_0_12px_rgba(245,158,11,1)]"
          >
            <Sparkles className="w-6 h-6 animate-spin" style={{ animationDuration: '6s' }} />
          </motion.div>

          {/* Bottom-Left Corner */}
          <motion.div
            initial={{ scale: 0, rotate: 45, opacity: 0 }}
            animate={{ scale: [0, 1.4, 1], rotate: 0, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="absolute bottom-2 left-2 z-40 text-amber-300 drop-shadow-[0_0_12px_rgba(245,158,11,1)]"
          >
            <Star className="w-5 h-5 fill-amber-300 animate-pulse" />
          </motion.div>

          {/* Bottom-Right Corner */}
          <motion.div
            initial={{ scale: 0, rotate: -45, opacity: 0 }}
            animate={{ scale: [0, 1.4, 1], rotate: 0, opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="absolute bottom-2 right-2 z-40 text-amber-300 drop-shadow-[0_0_12px_rgba(245,158,11,1)]"
          >
            <Star className="w-5 h-5 fill-amber-300 animate-pulse" />
          </motion.div>

          {/* Sparkling Border Particles */}
          {particles.map((p) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, scale: 0 }}
              animate={{
                opacity: [0, 1, 0],
                scale: [0, 1.5, 0],
              }}
              transition={{
                duration: p.duration,
                delay: p.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="absolute rounded-full pointer-events-none"
              style={{
                left: `${p.left}%`,
                top: `${p.top}%`,
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: palette.cornerColor,
                boxShadow: `0 0 12px ${palette.cornerColor}`,
              }}
            />
          ))}
        </motion.div>

        {/* ================================================================= */}
        {/* 2. ENTRANCE TOAST NOTIFICATION WITH DISPLAY NAME */}
        {/* ================================================================= */}
        <motion.div
          initial={{ y: -90, opacity: 0, scale: 0.9 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -90, opacity: 0, scale: 0.95 }}
          transition={{ type: 'spring', damping: 20, stiffness: 280 }}
          className="fixed top-3 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[500px] z-50 pointer-events-none"
        >
          <div
            className={`relative rounded-3xl border-2 p-3 text-white shadow-2xl overflow-hidden flex items-center justify-between gap-3 bg-gradient-to-r ${palette.toastBg} backdrop-blur-md`}
          >
            {/* Ambient Shimmer Sweep Animation */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full animate-[shimmer_2s_infinite] pointer-events-none" />

            {/* Left: User Avatar + Glowing VIP Frame */}
            <div className="flex items-center space-x-3 min-w-0">
              <div className="relative shrink-0">
                {/* Glowing Avatar Ring */}
                <div className={`w-12 h-12 rounded-full p-[2.5px] bg-gradient-to-tr ${palette.borderColor} shadow-[0_0_16px_${palette.glowColor}]`}>
                  <img
                    src={
                      user.avatar ||
                      DEFAULT_AVATAR_DATA_URI
                    }
                    alt={user.name}
                    className="w-full h-full rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <span className="absolute -bottom-1 -right-1 text-sm select-none drop-shadow">
                  👑
                </span>
              </div>

              {/* Center: Prominent VIP Display Name + Tier */}
              <div className="min-w-0">
                {/* Top Label */}
                <div className="flex items-center space-x-1.5 text-[9.5px] font-black uppercase tracking-wider text-amber-300">
                  <Crown className="w-3.5 h-3.5 text-amber-300 animate-bounce" />
                  <span>HIGH-TIER VIP ARRIVAL</span>
                  <Sparkles className="w-3 h-3 text-yellow-200" />
                </div>

                {/* VIP Display Name (Prominently Styled) */}
                <div className="flex items-center space-x-2 mt-0.5 truncate">
                  <h3
                    className={`text-sm sm:text-base font-black truncate max-w-[190px] sm:max-w-[240px] bg-gradient-to-r ${palette.nameGradient} bg-clip-text text-transparent drop-shadow-[0_2px_8px_${palette.glowColor}]`}
                  >
                    {user.name}
                  </h3>
                  <VipBadge
                    tier={tier}
                    level={user.level || 18}
                    vipLevel={user.vipLevel || (user.vipTier === 'SVIP' ? 8 : 4)}
                    size="xs"
                    variant="compact"
                  />
                </div>

                {/* Room Entry Subtitle */}
                <p className="text-[10px] text-purple-200/90 truncate max-w-[280px]">
                  Entered <span className="font-bold text-amber-200">"{roomTitle}"</span> with VIP fanfare!
                </p>
              </div>
            </div>

            {/* Right: Vehicle Mount Badge */}
            <div className="flex items-center space-x-2 shrink-0">
              <div className="hidden xs:flex flex-col items-end">
                <span className="text-xl select-none">{vehicleIcon}</span>
                <span className="text-[8.5px] text-amber-300 font-bold max-w-[80px] truncate text-right">
                  {vehicleName}
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
