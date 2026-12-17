import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Crown, Heart, Sparkles, X, Flame, Shield, ArrowRight, Star } from 'lucide-react';
import { PickMeMatch, PickMeHeartTier, User } from '../../../types';
import { AvatarWithFrame } from '../../common/AvatarWithFrame';
import { soundEngine } from '../../../utils/soundEffects';

interface PickMeMatchOverlayProps {
  match: PickMeMatch | null;
  onClose: () => void;
  autoDismissSeconds?: number;
  allowTierPreview?: boolean;
}

// Particle interface for Framer Motion particle effects
interface ParticleDef {
  id: number;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  icon: string;
  color: string;
  glow: string;
}

export const PickMeMatchOverlay: React.FC<PickMeMatchOverlayProps> = ({
  match,
  onClose,
  autoDismissSeconds = 7,
  allowTierPreview = true,
}) => {
  // Allow interactive preview of other tiers for testing/demo
  const [selectedTierOverride, setSelectedTierOverride] = useState<PickMeHeartTier | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState(autoDismissSeconds);

  // Compute effective tier based on override or match giftValue/tier
  const effectiveTier: PickMeHeartTier = useMemo(() => {
    if (selectedTierOverride) return selectedTierOverride;
    if (!match) return 'blue';

    // If tier is explicitly provided, use it
    if (match.tier) return match.tier;

    // Otherwise determine dynamically from giftValue:
    // 0 - 10,000: blue
    // 10,001 - 50,000: premium_blue
    // 50,001 - 99,999: purple
    // 100,000+: luxury_pink
    const gift = match.giftValue || 0;
    if (gift >= 100000) return 'luxury_pink';
    if (gift >= 50000) return 'purple';
    if (gift >= 10000) return 'premium_blue';
    return 'blue';
  }, [match, selectedTierOverride]);

  // Audio trigger on mount or tier change
  useEffect(() => {
    if (!match) return;

    if (effectiveTier === 'luxury_pink') {
      soundEngine.playGiftFanfare();
      setTimeout(() => soundEngine.playRomanticChime(), 600);
    } else if (effectiveTier === 'purple') {
      soundEngine.playLevelUp();
    } else if (effectiveTier === 'premium_blue') {
      soundEngine.playHarpChime();
    } else {
      soundEngine.playLoveMatch();
    }
  }, [match, effectiveTier]);

  // Countdown timer
  useEffect(() => {
    if (!match) return;
    setSecondsRemaining(autoDismissSeconds);

    const interval = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onClose();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [match, autoDismissSeconds, onClose]);

  // Tier flags
  const isTier1 = effectiveTier === 'blue';
  const isTier2 = effectiveTier === 'premium_blue';
  const isTier3 = effectiveTier === 'purple';
  const isTier4 = effectiveTier === 'luxury_pink';

  // Tier copy and labels
  const tierConfig = useMemo(() => {
    switch (effectiveTier) {
      case 'luxury_pink':
        return {
          title: 'ULTIMATE PICKME 💗',
          subtitle: 'Major Chatzo Room Event · 100K+ Diamond Energy',
          themeColor: '#f43f5e',
          glowColor: 'rgba(244, 63, 94, 0.95)',
          heartGradient: 'from-pink-500 via-rose-500 to-amber-400',
          badgeBg: 'bg-gradient-to-r from-pink-600 via-rose-500 to-amber-500',
          badgeBorder: 'border-pink-300',
          badgeText: 'text-white',
          cardBorder: 'border-pink-500/70 shadow-[0_0_50px_rgba(244,63,94,0.65)]',
          cardBg: 'from-[#340828] via-[#1c0422] to-[#0c0114]',
          coinThreshold: '100,000+ DIAMONDS',
        };
      case 'purple':
        return {
          title: 'PREMIUM PICKME 💜',
          subtitle: 'Luxury Romance · 50K+ Diamond Energy',
          themeColor: '#a855f7',
          glowColor: 'rgba(168, 85, 247, 0.9)',
          heartGradient: 'from-purple-500 via-fuchsia-500 to-indigo-500',
          badgeBg: 'bg-gradient-to-r from-purple-600 via-fuchsia-600 to-indigo-600',
          badgeBorder: 'border-purple-300',
          badgeText: 'text-white',
          cardBorder: 'border-purple-500/60 shadow-[0_0_40px_rgba(168,85,247,0.55)]',
          cardBg: 'from-[#260940] via-[#150428] to-[#0a0218]',
          coinThreshold: '50,000 - 99,999 DIAMONDS',
        };
      case 'premium_blue':
        return {
          title: 'PREMIUM PICKME 💙',
          subtitle: 'Radiant Resonance · 10K - 50K Energy',
          themeColor: '#06b6d4',
          glowColor: 'rgba(6, 182, 212, 0.9)',
          heartGradient: 'from-cyan-400 via-sky-400 to-blue-600',
          badgeBg: 'bg-gradient-to-r from-cyan-600 via-sky-500 to-blue-600',
          badgeBorder: 'border-cyan-300',
          badgeText: 'text-white',
          cardBorder: 'border-cyan-400/60 shadow-[0_0_35px_rgba(6,182,212,0.5)]',
          cardBg: 'from-[#0b2444] via-[#06142a] to-[#030a17]',
          coinThreshold: '10,001 - 50,000 DIAMONDS',
        };
      case 'blue':
      default:
        return {
          title: 'PICKME MATCH 💙',
          subtitle: 'Sweet Connection · Up to 10K Diamonds',
          themeColor: '#3b82f6',
          glowColor: 'rgba(59, 130, 246, 0.8)',
          heartGradient: 'from-blue-500 to-indigo-600',
          badgeBg: 'bg-gradient-to-r from-blue-600 to-indigo-600',
          badgeBorder: 'border-blue-400/50',
          badgeText: 'text-white',
          cardBorder: 'border-blue-500/50 shadow-[0_0_25px_rgba(59,130,246,0.4)]',
          cardBg: 'from-[#0d1e40] via-[#071126] to-[#030917]',
          coinThreshold: 'UP TO 10,000 DIAMONDS',
        };
    }
  }, [effectiveTier]);

  // Dynamic particle generation based on tier
  const particles: ParticleDef[] = useMemo(() => {
    const count = isTier4 ? 32 : isTier3 ? 22 : isTier2 ? 16 : 10;
    const items: ParticleDef[] = [];

    const icons = isTier4
      ? ['🌹', '💖', '✨', '⭐', '💎', '💗']
      : isTier3
      ? ['💜', '✨', '⭐', '💎']
      : isTier2
      ? ['💙', '✨', '✦', '💎']
      : ['💙', '✨', '✦'];

    for (let i = 0; i < count; i++) {
      items.push({
        id: i,
        x: Math.random() * 340 - 170, // centered dispersion
        y: Math.random() * 400 - 200,
        size: Math.random() * 12 + 10,
        duration: 2.2 + Math.random() * 1.8,
        delay: Math.random() * 1.5,
        icon: icons[i % icons.length],
        color: tierConfig.themeColor,
        glow: tierConfig.glowColor,
      });
    }
    return items;
  }, [isTier4, isTier3, isTier2, tierConfig]);

  if (!match) return null;

  const { user1, user2 } = match;
  const displayCoins =
    match.giftValue ||
    (isTier4 ? 125000 : isTier3 ? 65000 : isTier2 ? 25000 : 5000);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 pointer-events-auto bg-black/80 backdrop-blur-md animate-fade-in select-none overflow-hidden">
        {/* Tier 4 Screen Flash on Entrance */}
        {isTier4 && (
          <motion.div
            initial={{ opacity: 0.65 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-pink-500/40 via-amber-300/30 to-rose-500/40"
          />
        )}

        {/* Ambient Radial Aura based on Tier */}
        <motion.div
          animate={{
            scale: [1, 1.15, 1],
            opacity: [0.55, 0.75, 0.55],
          }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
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

        {/* Floating Animated Particles */}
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
                y: [p.y, p.y - 120 - Math.random() * 80],
                x: [p.x, p.x + (Math.random() * 40 - 20)],
                scale: [0.4, 1.1, 0],
                opacity: [0, 0.95, 0],
                rotate: [0, Math.random() > 0.5 ? 45 : -45],
              }}
              transition={{
                duration: p.duration,
                repeat: Infinity,
                delay: p.delay,
                ease: 'easeOut',
              }}
              className="absolute text-sm select-none"
              style={{
                filter: `drop-shadow(0 0 8px ${p.glow})`,
              }}
            >
              <span>{p.icon}</span>
            </motion.div>
          ))}
        </div>

        {/* ======================================================== */}
        {/* MAIN CENTERPIECE CARD CONTAINER */}
        {/* ======================================================== */}
        <motion.div
          initial={{ scale: 0.6, opacity: 0, y: 35 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.65, opacity: 0, y: -25 }}
          transition={{ type: 'spring', damping: 18, stiffness: 240 }}
          className={`relative w-full max-w-sm rounded-3xl p-5 border text-center shadow-2xl overflow-hidden backdrop-blur-2xl bg-gradient-to-b ${tierConfig.cardBg} ${tierConfig.cardBorder}`}
        >
          {/* Top Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white flex items-center justify-center transition active:scale-95 cursor-pointer z-30"
            title="Dismiss Announcement"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Top Crown & Tier Title Pill */}
          <div className="relative flex flex-col items-center justify-center pt-1 mb-2">
            {/* Crown Effect (Animated for Tier 2, 3, and 4) */}
            <motion.div
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.15, type: 'spring', damping: 12 }}
              className="flex items-center justify-center mb-1"
            >
              <div
                className={`p-1.5 rounded-full ${
                  isTier4
                    ? 'bg-gradient-to-tr from-amber-400 via-pink-500 to-amber-300 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.95)] animate-pulse'
                    : isTier3
                    ? 'bg-gradient-to-tr from-purple-400 via-fuchsia-400 to-indigo-400 text-white shadow-[0_0_14px_rgba(192,132,252,0.85)]'
                    : isTier2
                    ? 'bg-gradient-to-tr from-cyan-400 to-blue-500 text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.8)]'
                    : 'bg-blue-600/80 text-white shadow-[0_0_8px_rgba(59,130,246,0.5)]'
                }`}
              >
                <Crown className="w-4 h-4 stroke-[2.5]" />
              </div>
            </motion.div>

            {/* Glowing Tier Title Pill Banner */}
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, type: 'spring' }}
              className={`px-4 py-1 rounded-full text-xs font-black uppercase tracking-wider shadow-lg flex items-center space-x-1.5 border ${tierConfig.badgeBg} ${tierConfig.badgeBorder} ${tierConfig.badgeText}`}
            >
              <Sparkles className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} />
              <span>{tierConfig.title}</span>
              <Sparkles className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} />
            </motion.div>

            {/* Gift Energy Pill */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.25 }}
              className="mt-1 flex items-center space-x-1 text-[10px] font-bold text-amber-300/90"
            >
              <Flame className="w-3 h-3 text-amber-400 fill-amber-400 animate-pulse" />
              <span>Gift Energy: {displayCoins.toLocaleString()} Diamonds ({tierConfig.coinThreshold})</span>
            </motion.div>
          </div>

          {/* ======================================================== */}
          {/* PROFILE AVATARS + CENTRAL ANIMATED HEART COMPOSITION */}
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

            {/* Avatars + Center Heart */}
            <div className="flex items-center justify-center space-x-3 sm:space-x-5 relative z-10">
              {/* User 1 DP */}
              <motion.div
                initial={{ x: -45, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ type: 'spring', damping: 14 }}
                className="flex flex-col items-center"
              >
                <div
                  className={`p-1 rounded-full transition-all duration-300 relative ${
                    isTier4
                      ? 'bg-gradient-to-tr from-pink-500 via-rose-400 to-amber-400 shadow-[0_0_22px_rgba(244,63,94,0.95)]'
                      : isTier3
                      ? 'bg-gradient-to-tr from-purple-500 via-fuchsia-400 to-indigo-400 shadow-[0_0_18px_rgba(168,85,247,0.9)]'
                      : isTier2
                      ? 'bg-gradient-to-tr from-cyan-400 via-sky-300 to-blue-500 shadow-[0_0_15px_rgba(6,182,212,0.85)]'
                      : 'bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.7)]'
                  }`}
                >
                  <AvatarWithFrame
                    avatarUrl={user1.avatar}
                    name={user1.name}
                    frameId={user1.avatarFrame}
                    badgeId={user1.equippedBadge}
                    size="lg"
                    showBadge={true}
                    className="relative"
                  />
                  {/* Subtle pedestal indicator */}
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
              {/* TIER-SPECIFIC CENTRAL ANIMATED HEART */}
              {/* ======================================================== */}
              <div className="relative flex items-center justify-center shrink-0 z-20">
                {/* Expanding Pulse Shockwave Rings (Tier 2, 3, 4) */}
                {(isTier2 || isTier3 || isTier4) && (
                  <motion.div
                    animate={{
                      scale: [0.85, 1.45, 0.85],
                      opacity: [0.7, 0, 0.7],
                    }}
                    transition={{
                      duration: isTier4 ? 1.4 : 1.8,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="absolute w-16 h-16 rounded-full border-2"
                    style={{
                      borderColor: tierConfig.themeColor,
                      boxShadow: `0 0 15px ${tierConfig.glowColor}`,
                    }}
                  />
                )}

                {/* Rotating Dashed Energy Ring (Tier 2, 3, 4) */}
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

                {/* Central Pulsing Heart Sphere */}
                <motion.div
                  initial={{ scale: 0.3 }}
                  animate={{
                    scale: isTier4 ? [1, 1.28, 1] : isTier3 ? [1, 1.22, 1] : [1, 1.15, 1],
                  }}
                  transition={{
                    duration: isTier4 ? 1.1 : 1.3,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center relative cursor-pointer active:scale-95 transition"
                  style={{
                    background: `linear-gradient(135deg, ${
                      isTier4
                        ? '#f43f5e 0%, #ec4899 50%, #fbbf24 100%'
                        : isTier3
                        ? '#a855f7 0%, #d946ef 50%, #6366f1 100%'
                        : isTier2
                        ? '#06b6d4 0%, #38bdf8 50%, #3b82f6 100%'
                        : '#3b82f6 0%, #2563eb 100%'
                    })`,
                    boxShadow: `0 0 28px ${tierConfig.glowColor}`,
                  }}
                >
                  {/* Heart Icon with drop shadow */}
                  <Heart
                    className={`w-8 h-8 sm:w-9 sm:h-9 fill-white text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)] ${
                      isTier4 ? 'animate-bounce' : ''
                    }`}
                  />

                  {/* Sparkle overlay on heart */}
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
                    className="absolute -top-1 -right-1 text-amber-300 text-xs pointer-events-none"
                  >
                    ✨
                  </motion.div>
                </motion.div>
              </div>

              {/* User 2 DP */}
              <motion.div
                initial={{ x: 45, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ type: 'spring', damping: 14 }}
                className="flex flex-col items-center"
              >
                <div
                  className={`p-1 rounded-full transition-all duration-300 relative ${
                    isTier4
                      ? 'bg-gradient-to-tr from-pink-500 via-rose-400 to-amber-400 shadow-[0_0_22px_rgba(244,63,94,0.95)]'
                      : isTier3
                      ? 'bg-gradient-to-tr from-purple-500 via-fuchsia-400 to-indigo-400 shadow-[0_0_18px_rgba(168,85,247,0.9)]'
                      : isTier2
                      ? 'bg-gradient-to-tr from-cyan-400 via-sky-300 to-blue-500 shadow-[0_0_15px_rgba(6,182,212,0.85)]'
                      : 'bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.7)]'
                  }`}
                >
                  <AvatarWithFrame
                    avatarUrl={user2.avatar}
                    name={user2.name}
                    frameId={user2.avatarFrame}
                    badgeId={user2.equippedBadge}
                    size="lg"
                    showBadge={true}
                    className="relative"
                  />
                  {/* Subtle pedestal indicator */}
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

          {/* Interactive Tier Switcher for Testing/Previewing all 4 tiers */}
          {allowTierPreview && (
            <div className="mt-3 pt-2 border-t border-white/10">
              <span className="text-[9px] font-bold text-gray-400 block mb-1">
                Preview Gifting Animation Tiers:
              </span>
              <div className="grid grid-cols-4 gap-1">
                {[
                  { id: 'blue' as PickMeHeartTier, label: '10K 💙', name: 'Blue' },
                  { id: 'premium_blue' as PickMeHeartTier, label: '50K 💙✨', name: 'Prem Blue' },
                  { id: 'purple' as PickMeHeartTier, label: '100K 💜', name: 'Purple' },
                  { id: 'luxury_pink' as PickMeHeartTier, label: 'Ultimate 💗', name: 'Luxury Pink' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedTierOverride(t.id);
                    }}
                    className={`py-1 rounded-lg text-[9px] font-black transition cursor-pointer active:scale-95 ${
                      effectiveTier === t.id
                        ? 'bg-white text-black shadow-md'
                        : 'bg-white/10 hover:bg-white/20 text-gray-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Bottom Countdown dismissal progress bar */}
          <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] text-gray-400">
            <div className="flex items-center space-x-1.5 text-pink-300 font-bold">
              <span>💗</span>
              <span>PickMe Match Verified ({secondsRemaining}s)</span>
            </div>
            <button
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="px-3 py-1 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 hover:brightness-110 text-white font-bold transition active:scale-95 cursor-pointer shadow-md"
            >
              Continue
            </button>
          </div>

          {/* Smooth Linear Progress Bar */}
          <div className="w-full h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
            <motion.div
              initial={{ width: '100%' }}
              animate={{ width: '0%' }}
              transition={{ duration: autoDismissSeconds, ease: 'linear' }}
              className="h-full rounded-full"
              style={{ backgroundColor: tierConfig.themeColor }}
            />
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
