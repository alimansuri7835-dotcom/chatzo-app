import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Crown, Sparkles, X, Flame } from 'lucide-react';
import { User, PickMeHeartTier } from '../../../types';
import { AvatarWithFrame } from '../../common/AvatarWithFrame';
import { soundEngine } from '../../../utils/soundEffects';

export interface PickMeMatchAnimationProps {
  user1: User;
  user2: User;
  giftValue: number;
  tier?: PickMeHeartTier;
  isOpen?: boolean;
  onClose?: () => void;
  onComplete?: () => void;
  durationSeconds?: number;
  autoDismiss?: boolean;
  showContinueButton?: boolean;
}

// Particle definition for cinematic Framer Motion effects
interface ParticleItem {
  id: number;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  icon: string;
  glow: string;
  rotation: number;
}

export const PickMeMatchAnimation: React.FC<PickMeMatchAnimationProps> = ({
  user1,
  user2,
  giftValue,
  tier: explicitTier,
  isOpen = true,
  onClose,
  onComplete,
  durationSeconds = 7,
  autoDismiss = true,
  showContinueButton = true,
}) => {
  // 1. Determine Tier based on giftValue prop or explicit tier
  // Tier 1 (Blue): <= 10,000 Coins
  // Tier 2 (Premium Blue): 10,001 - 50,000 Coins
  // Tier 3 (Purple): 50,001 - 99,999 Coins
  // Tier 4 (Luxury Pink): 100,000+ Coins
  const resolvedTier: PickMeHeartTier = useMemo(() => {
    if (explicitTier) return explicitTier;
    if (giftValue >= 100000) return 'luxury_pink';
    if (giftValue >= 50000) return 'purple';
    if (giftValue >= 10000) return 'premium_blue';
    return 'blue';
  }, [giftValue, explicitTier]);

  const isTier1 = resolvedTier === 'blue';
  const isTier2 = resolvedTier === 'premium_blue';
  const isTier3 = resolvedTier === 'purple';
  const isTier4 = resolvedTier === 'luxury_pink';

  const [timeLeft, setTimeLeft] = useState(durationSeconds);

  // 2. Play tier celebration sound effects
  useEffect(() => {
    if (!isOpen) return;

    if (isTier4) {
      soundEngine.playGiftFanfare();
      setTimeout(() => soundEngine.playRomanticChime(), 600);
    } else if (isTier3) {
      soundEngine.playLevelUp();
      setTimeout(() => soundEngine.playSparkle(), 400);
    } else if (isTier2) {
      soundEngine.playHarpChime();
    } else {
      soundEngine.playLoveMatch();
    }
  }, [isOpen, isTier4, isTier3, isTier2]);

  // 3. Auto-dismiss timer
  useEffect(() => {
    if (!isOpen || !autoDismiss) return;
    setTimeLeft(durationSeconds);

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (onComplete) onComplete();
          if (onClose) onClose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isOpen, autoDismiss, durationSeconds, onClose, onComplete]);

  const handleDismiss = () => {
    soundEngine.playClick();
    if (onComplete) onComplete();
    if (onClose) onClose();
  };

  // 4. Visual configuration for each tier
  const tierConfig = useMemo(() => {
    switch (resolvedTier) {
      case 'luxury_pink':
        return {
          title: 'ULTIMATE PICKME 💗',
          subtitle: 'Major Chatzo Room Event',
          themeColor: '#f43f5e',
          accentColor: '#fbbf24',
          glowColor: 'rgba(244, 63, 94, 0.95)',
          badgeBg: 'bg-gradient-to-r from-pink-600 via-rose-500 to-amber-500',
          badgeBorder: 'border-pink-300',
          badgeText: 'text-white',
          cardBorder: 'border-pink-500/70 shadow-[0_0_55px_rgba(244,63,94,0.7)]',
          cardBg: 'from-[#320826] via-[#1a041f] to-[#0c0112]',
          heartGradient: 'linear-gradient(135deg, #f43f5e 0%, #ec4899 50%, #fbbf24 100%)',
          dpRing: 'bg-gradient-to-tr from-pink-500 via-rose-400 to-amber-400 shadow-[0_0_24px_rgba(244,63,94,0.95)]',
          tierLabel: '100,000+ DIAMONDS',
        };
      case 'purple':
        return {
          title: 'PREMIUM PICKME 💜',
          subtitle: 'Luxury Romance Experience',
          themeColor: '#a855f7',
          accentColor: '#d946ef',
          glowColor: 'rgba(168, 85, 247, 0.9)',
          badgeBg: 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600',
          badgeBorder: 'border-purple-300',
          badgeText: 'text-white',
          cardBorder: 'border-purple-500/60 shadow-[0_0_45px_rgba(168,85,247,0.6)]',
          cardBg: 'from-[#25093d] via-[#140426] to-[#090216]',
          heartGradient: 'linear-gradient(135deg, #a855f7 0%, #d946ef 50%, #6366f1 100%)',
          dpRing: 'bg-gradient-to-tr from-purple-500 via-fuchsia-400 to-indigo-400 shadow-[0_0_18px_rgba(168,85,247,0.9)]',
          tierLabel: '50,000 - 99,999 DIAMONDS',
        };
      case 'premium_blue':
        return {
          title: 'PREMIUM PICKME 💙✨',
          subtitle: 'Radiant Resonance',
          themeColor: '#06b6d4',
          accentColor: '#38bdf8',
          glowColor: 'rgba(6, 182, 212, 0.9)',
          badgeBg: 'bg-gradient-to-r from-cyan-600 via-sky-500 to-blue-600',
          badgeBorder: 'border-cyan-300',
          badgeText: 'text-white',
          cardBorder: 'border-cyan-400/60 shadow-[0_0_35px_rgba(6,182,212,0.55)]',
          cardBg: 'from-[#0b2344] via-[#06142a] to-[#030917]',
          heartGradient: 'linear-gradient(135deg, #06b6d4 0%, #38bdf8 50%, #3b82f6 100%)',
          dpRing: 'bg-gradient-to-tr from-cyan-400 via-sky-300 to-blue-500 shadow-[0_0_16px_rgba(6,182,212,0.85)]',
          tierLabel: '10,001 - 50,000 DIAMONDS',
        };
      case 'blue':
      default:
        return {
          title: 'PICKME MATCH 💙',
          subtitle: 'Sweet Connection',
          themeColor: '#3b82f6',
          accentColor: '#60a5fa',
          glowColor: 'rgba(59, 130, 246, 0.8)',
          badgeBg: 'bg-gradient-to-r from-blue-600 to-indigo-600',
          badgeBorder: 'border-blue-400/50',
          badgeText: 'text-white',
          cardBorder: 'border-blue-500/50 shadow-[0_0_25px_rgba(59,130,246,0.45)]',
          cardBg: 'from-[#0c1d3f] via-[#071126] to-[#030917]',
          heartGradient: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
          dpRing: 'bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.7)]',
          tierLabel: 'UP TO 10,000 DIAMONDS',
        };
    }
  }, [resolvedTier]);

  // 5. Dynamic particle generation using Framer Motion
  const particles: ParticleItem[] = useMemo(() => {
    const count = isTier4 ? 36 : isTier3 ? 24 : isTier2 ? 18 : 12;
    const items: ParticleItem[] = [];

    const iconPool = isTier4
      ? ['🌹', '💖', '✨', '⭐', '💎', '💗', '👑']
      : isTier3
      ? ['💜', '✨', '⭐', '💎', '💫']
      : isTier2
      ? ['💙', '✨', '✦', '💎']
      : ['💙', '✨', '✦'];

    for (let i = 0; i < count; i++) {
      items.push({
        id: i,
        x: (Math.random() - 0.5) * 360,
        y: (Math.random() - 0.5) * 420,
        size: Math.random() * 12 + 10,
        duration: 2.2 + Math.random() * 1.8,
        delay: Math.random() * 1.4,
        icon: iconPool[i % iconPool.length],
        glow: tierConfig.glowColor,
        rotation: (Math.random() - 0.5) * 90,
      });
    }
    return items;
  }, [isTier4, isTier3, isTier2, tierConfig]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 pointer-events-auto bg-black/80 backdrop-blur-md select-none overflow-hidden">
        {/* ======================================================== */}
        {/* CINEMATIC ENTRANCE FLASH (TIER 4 ULTIMATE PINK) */}
        {/* ======================================================== */}
        {isTier4 && (
          <motion.div
            initial={{ opacity: 0.75, scale: 1.1 }}
            animate={{ opacity: 0, scale: 1 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-pink-500/40 via-amber-300/30 to-rose-500/40 z-10"
          />
        )}

        {/* Ambient Radial Lighting Aura */}
        <motion.div
          animate={{
            scale: [1, 1.18, 1],
            opacity: [0.55, 0.8, 0.55],
          }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-0 pointer-events-none transition-all duration-700"
          style={{
            background: isTier4
              ? 'radial-gradient(circle at center, rgba(244, 63, 94, 0.45) 0%, rgba(168, 85, 247, 0.25) 45%, transparent 75%)'
              : isTier3
              ? 'radial-gradient(circle at center, rgba(168, 85, 247, 0.4) 0%, rgba(99, 102, 241, 0.2) 45%, transparent 70%)'
              : isTier2
              ? 'radial-gradient(circle at center, rgba(6, 182, 212, 0.35) 0%, rgba(59, 130, 246, 0.2) 45%, transparent 68%)'
              : 'radial-gradient(circle at center, rgba(59, 130, 246, 0.3) 0%, transparent 65%)',
          }}
        />

        {/* ======================================================== */}
        {/* FRAMER MOTION FLOATING PARTICLES */}
        {/* ======================================================== */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center">
          {particles.map((p) => (
            <motion.div
              key={p.id}
              initial={{
                x: p.x,
                y: p.y,
                scale: 0,
                opacity: 0,
              }}
              animate={{
                y: [p.y, p.y - 140 - Math.random() * 80],
                x: [p.x, p.x + (Math.random() * 50 - 25)],
                scale: [0.4, 1.15, 0],
                opacity: [0, 0.95, 0],
                rotate: [0, p.rotation],
              }}
              transition={{
                duration: p.duration,
                repeat: Infinity,
                delay: p.delay,
                ease: 'easeOut',
              }}
              className="absolute text-sm select-none"
              style={{
                filter: `drop-shadow(0 0 10px ${p.glow})`,
              }}
            >
              <span>{p.icon}</span>
            </motion.div>
          ))}
        </div>

        {/* ======================================================== */}
        {/* MAIN OVERLAY CARD (CINEMATIC SPRING ENTRANCE & EXIT) */}
        {/* ======================================================== */}
        <motion.div
          initial={{ scale: 0.55, opacity: 0, y: 45, rotateX: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0, rotateX: 0 }}
          exit={{ scale: 0.75, opacity: 0, y: -35, filter: 'blur(8px)' }}
          transition={{ type: 'spring', damping: 18, stiffness: 240 }}
          className={`relative w-full max-w-sm rounded-3xl p-5 border text-center shadow-2xl overflow-hidden backdrop-blur-2xl bg-gradient-to-b ${tierConfig.cardBg} ${tierConfig.cardBorder}`}
        >
          {/* Close Button */}
          <button
            type="button"
            onClick={handleDismiss}
            className="absolute top-3.5 right-3.5 w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white flex items-center justify-center transition active:scale-95 cursor-pointer z-30"
            title="Dismiss Announcement"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Crown & Tier Header Badge */}
          <div className="relative flex flex-col items-center justify-center pt-1 mb-2">
            {/* Crown Icon per tier */}
            <motion.div
              initial={{ y: -25, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.15, type: 'spring', damping: 12 }}
              className="flex items-center justify-center mb-1"
            >
              <div
                className={`p-1.5 rounded-full ${
                  isTier4
                    ? 'bg-gradient-to-tr from-amber-400 via-pink-500 to-amber-300 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.95)] animate-pulse'
                    : isTier3
                    ? 'bg-gradient-to-tr from-purple-400 via-fuchsia-400 to-indigo-400 text-white shadow-[0_0_15px_rgba(192,132,252,0.85)]'
                    : isTier2
                    ? 'bg-gradient-to-tr from-cyan-400 to-blue-500 text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.8)]'
                    : 'bg-blue-600/80 text-white shadow-[0_0_8px_rgba(59,130,246,0.5)]'
                }`}
              >
                <Crown className="w-4 h-4 stroke-[2.5]" />
              </div>
            </motion.div>

            {/* Glowing Tier Title Pill */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, type: 'spring' }}
              className={`px-4 py-1 rounded-full text-xs font-black uppercase tracking-wider shadow-lg flex items-center space-x-1.5 border ${tierConfig.badgeBg} ${tierConfig.badgeBorder} ${tierConfig.badgeText}`}
            >
              <Sparkles className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} />
              <span>{tierConfig.title}</span>
              <Sparkles className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} />
            </motion.div>

            {/* Gift Coins Indicator */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.25 }}
              className="mt-1 flex items-center space-x-1 text-[10px] font-bold text-amber-300/90"
            >
              <Flame className="w-3 h-3 text-amber-400 fill-amber-400 animate-pulse" />
              <span>
                Gift Energy: {giftValue.toLocaleString()} Diamonds ({tierConfig.tierLabel})
              </span>
            </motion.div>
          </div>

          {/* ======================================================== */}
          {/* PROFILE AVATARS SIDE-BY-SIDE + ANIMATED CENTER HEART */}
          {/* ======================================================== */}
          <div className="relative py-4 my-1 flex items-center justify-center">
            {/* Tier 4 Feathered Angel Wings Backdrop */}
            {isTier4 && (
              <motion.div
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{
                  scale: [1, 1.05, 1],
                  opacity: [0.85, 1, 0.85],
                }}
                transition={{
                  duration: 2.2,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className="absolute inset-0 flex items-center justify-between pointer-events-none px-1"
              >
                <span className="text-5xl filter drop-shadow-[0_0_15px_rgba(244,63,94,0.95)] transform -scale-x-100">
                  🪽
                </span>
                <span className="text-5xl filter drop-shadow-[0_0_15px_rgba(244,63,94,0.95)]">
                  🪽
                </span>
              </motion.div>
            )}

            {/* Tier 3 Decorative Wings Backdrop */}
            {isTier3 && (
              <motion.div
                animate={{
                  scale: [0.95, 1.04, 0.95],
                  opacity: [0.75, 0.95, 0.75],
                }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-0 flex items-center justify-between pointer-events-none px-3"
              >
                <span className="text-4xl filter drop-shadow-[0_0_12px_rgba(168,85,247,0.9)] transform -scale-x-100">
                  ✨
                </span>
                <span className="text-4xl filter drop-shadow-[0_0_12px_rgba(168,85,247,0.9)]">
                  ✨
                </span>
              </motion.div>
            )}

            {/* Side-by-side DPs with center animated heart */}
            <div className="flex items-center justify-center space-x-3 sm:space-x-5 relative z-10">
              {/* User 1 DP (Enters from Left) */}
              <motion.div
                initial={{ x: -55, opacity: 0, scale: 0.75 }}
                animate={{ x: 0, opacity: 1, scale: 1 }}
                transition={{ type: 'spring', damping: 14, stiffness: 200 }}
                className="flex flex-col items-center"
              >
                <div className={`p-1 rounded-full transition-all duration-300 relative ${tierConfig.dpRing}`}>
                  <AvatarWithFrame
                    avatarUrl={user1.avatar}
                    name={user1.name}
                    frameId={user1.avatarFrame}
                    badgeId={user1.equippedBadge}
                    size="lg"
                    showBadge={true}
                    className="relative"
                  />
                  {/* Gender indicator badge */}
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-black/80 border border-white/20 text-[7px] font-black text-pink-300">
                    {user1.gender === 'female' ? '♀' : '♂'}
                  </div>
                </div>
                <span className="text-xs font-black text-white mt-2 truncate max-w-[85px]">
                  {user1.name}
                </span>
                <div className="flex items-center space-x-1 mt-0.5">
                  <span className="text-[9px] font-bold text-gray-300">
                    Lv.{user1.level || user1.chatzoLevel || 25}
                  </span>
                  {user1.vipTier && user1.vipTier !== 'none' && (
                    <span className="px-1 py-0.2 rounded-md bg-amber-500 text-black text-[7.5px] font-black uppercase shadow-xs">
                      {user1.vipTier}
                    </span>
                  )}
                </div>
              </motion.div>

              {/* ======================================================== */}
              {/* ANIMATED CENTER HEART COMPONENT */}
              {/* ======================================================== */}
              <div className="relative flex items-center justify-center shrink-0 z-20">
                {/* Expanding Shockwave Waves for Tiers 2, 3, 4 */}
                {(isTier2 || isTier3 || isTier4) && (
                  <motion.div
                    animate={{
                      scale: [0.85, 1.5, 0.85],
                      opacity: [0.75, 0, 0.75],
                    }}
                    transition={{
                      duration: isTier4 ? 1.3 : 1.7,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="absolute w-16 h-16 rounded-full border-2"
                    style={{
                      borderColor: tierConfig.themeColor,
                      boxShadow: `0 0 16px ${tierConfig.glowColor}`,
                    }}
                  />
                )}

                {/* Rotating Dashed Energy Ring */}
                {(isTier2 || isTier3 || isTier4) && (
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{
                      duration: isTier4 ? 5 : 8,
                      repeat: Infinity,
                      ease: 'linear',
                    }}
                    className="absolute w-16 h-16 rounded-full border border-dashed opacity-75"
                    style={{ borderColor: tierConfig.themeColor }}
                  />
                )}

                {/* Pulsing Central Heart Sphere */}
                <motion.div
                  initial={{ scale: 0.2, rotate: -20 }}
                  animate={{
                    scale: isTier4 ? [1, 1.28, 1] : isTier3 ? [1, 1.22, 1] : [1, 1.15, 1],
                    rotate: 0,
                  }}
                  transition={{
                    scale: {
                      duration: isTier4 ? 1.1 : 1.3,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    },
                    rotate: { duration: 0.4 },
                  }}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center relative cursor-pointer active:scale-95 transition"
                  style={{
                    background: tierConfig.heartGradient,
                    boxShadow: `0 0 30px ${tierConfig.glowColor}`,
                  }}
                >
                  <Heart
                    className={`w-8 h-8 sm:w-9 sm:h-9 fill-white text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)] ${
                      isTier4 ? 'animate-bounce' : ''
                    }`}
                  />

                  {/* Sparkle on Heart */}
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
                    className="absolute -top-1 -right-1 text-amber-300 text-xs pointer-events-none"
                  >
                    ✨
                  </motion.div>
                </motion.div>
              </div>

              {/* User 2 DP (Enters from Right) */}
              <motion.div
                initial={{ x: 55, opacity: 0, scale: 0.75 }}
                animate={{ x: 0, opacity: 1, scale: 1 }}
                transition={{ type: 'spring', damping: 14, stiffness: 200 }}
                className="flex flex-col items-center"
              >
                <div className={`p-1 rounded-full transition-all duration-300 relative ${tierConfig.dpRing}`}>
                  <AvatarWithFrame
                    avatarUrl={user2.avatar}
                    name={user2.name}
                    frameId={user2.avatarFrame}
                    badgeId={user2.equippedBadge}
                    size="lg"
                    showBadge={true}
                    className="relative"
                  />
                  {/* Gender indicator badge */}
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-black/80 border border-white/20 text-[7px] font-black text-pink-300">
                    {user2.gender === 'female' ? '♀' : '♂'}
                  </div>
                </div>
                <span className="text-xs font-black text-white mt-2 truncate max-w-[85px]">
                  {user2.name}
                </span>
                <div className="flex items-center space-x-1 mt-0.5">
                  <span className="text-[9px] font-bold text-gray-300">
                    Lv.{user2.level || user2.chatzoLevel || 25}
                  </span>
                  {user2.vipTier && user2.vipTier !== 'none' && (
                    <span className="px-1 py-0.2 rounded-md bg-amber-500 text-black text-[7.5px] font-black uppercase shadow-xs">
                      {user2.vipTier}
                    </span>
                  )}
                </div>
              </motion.div>
            </div>
          </div>

          {/* Names Couple Banner */}
          <div className="mt-1 text-center">
            <h4 className="text-sm sm:text-base font-black text-white flex items-center justify-center space-x-2 tracking-wide">
              <span>{user1.name}</span>
              <span className="text-pink-400 animate-pulse text-lg">❤️</span>
              <span>{user2.name}</span>
            </h4>
            <p className="text-xs text-pink-200/90 font-medium mt-0.5">
              "Congratulations! You both picked each other! 💕"
            </p>
          </div>

          {/* Dismissal / Continue Bar */}
          {showContinueButton && (
            <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] text-gray-400">
              <div className="flex items-center space-x-1.5 text-pink-300 font-bold">
                <span>💗</span>
                <span>PickMe Match Verified ({timeLeft}s)</span>
              </div>
              <button
                type="button"
                onClick={handleDismiss}
                className="px-3 py-1 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 hover:brightness-110 text-white font-bold transition active:scale-95 cursor-pointer shadow-md"
              >
                Continue
              </button>
            </div>
          )}

          {/* Linear countdown bar */}
          {autoDismiss && (
            <div className="w-full h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
              <motion.div
                initial={{ width: '100%' }}
                animate={{ width: '0%' }}
                transition={{ duration: durationSeconds, ease: 'linear' }}
                className="h-full rounded-full"
                style={{ backgroundColor: tierConfig.themeColor }}
              />
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
