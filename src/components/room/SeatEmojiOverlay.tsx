import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, Rocket, Heart, Smile, Flame, ChevronRight } from 'lucide-react';
import { ActiveSeatEmoji, AnimatedEmojiItem, User } from '../../types';
import { ANIMATED_EMOJIS } from '../../data/animatedEmojis';
import { BigAnimatedEmoji } from './BigAnimatedEmoji';
import { soundEngine } from '../../utils/soundEffects';

interface SeatEmojiBubbleProps {
  activeEmoji?: ActiveSeatEmoji | null;
  seatIndex: number;
}

/**
 * Bubble displayed directly above a user's seat when an emoji is triggered
 * Displays as a floating reaction above their specific seat avatar
 */
export const SeatEmojiBubble: React.FC<SeatEmojiBubbleProps> = ({
  activeEmoji,
  seatIndex,
}) => {
  if (!activeEmoji || activeEmoji.seatIndex !== seatIndex) return null;

  // If this emoji is a traveling animation across screen, let SeatTravelingEmojiLayer handle the flight!
  if (activeEmoji.animationStyle === 'travel' || activeEmoji.direction === 'travel') {
    return null;
  }

  const getReactionTag = (emoji: AnimatedEmojiItem, direction?: string) => {
    if (direction === 'both') return '💋 Left-Right Kiss!';
    if (direction === 'left') return '💋 Kiss Left!';
    if (direction === 'right') return 'Kiss Right! 💋';

    switch (emoji.animationType) {
      case 'laugh':
        return '😂 Bwahaha!';
      case 'fire':
        return '🔥 On Fire!';
      case 'kiss':
        return '💋 Smooch!';
      case 'heart':
        return '💖 So Much Love!';
      case 'party':
        return '🎉 Let\'s Party!';
      case 'cool':
        return '😎 Chill Vibes!';
      case 'devil':
        return '😈 Mischief!';
      case 'dance':
        return '💃 Party On!';
      case 'money':
        return '💰 Jackpot!';
      case 'mindblown':
        return '🤯 Mind Blown!';
      case 'shock':
        return '😱 OMG!';
      case 'blush':
        return '🥰 Sweet!';
      case 'cry':
        return '😭 Sobbing!';
      case 'thumbsup':
        return '👍 Respect!';
      case 'rose':
        return '🌹 For You!';
      case 'sleep':
        return '😴 Zzz...';
      default:
        return emoji.name;
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        key={activeEmoji.id}
        initial={{ opacity: 0, scale: 0.2, y: 15 }}
        animate={{
          opacity: 1,
          scale: [0.8, 1.25, 1],
          y: [-4, -14, -8],
        }}
        exit={{ opacity: 0, scale: 0.4, y: -26, transition: { duration: 0.35 } }}
        transition={{
          duration: 0.45,
          y: { repeat: Infinity, repeatType: 'reverse', duration: 1.1, ease: 'easeInOut' },
        }}
        className="absolute -top-14 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex flex-col items-center select-none"
      >
        {/* Glow backdrop behind emoji */}
        <div className="absolute inset-0 -m-3 rounded-full bg-radial from-pink-500/50 via-purple-500/30 to-transparent blur-md pointer-events-none animate-pulse" />

        {/* Animated Emoji on Seat (Transparent, Larger Size) */}
        <div className="relative filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.7)]">
          <BigAnimatedEmoji emoji={activeEmoji.emoji} size="md" />
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

interface SeatKissFlightLayerProps {
  activeKissEvents: ActiveSeatEmoji[];
}

/**
 * Handles directional "left right kiss" flight animations between neighbor seats
 */
export const SeatKissFlightLayer: React.FC<SeatKissFlightLayerProps> = ({
  activeKissEvents,
}) => {
  const [leftExplosions, setLeftExplosions] = useState<{ id: string }[]>([]);
  const [rightExplosions, setRightExplosions] = useState<{ id: string }[]>([]);

  useEffect(() => {
    activeKissEvents.forEach((ev) => {
      if (ev.direction === 'left' || ev.direction === 'both') {
        const t = setTimeout(() => {
          setLeftExplosions((prev) => [...prev, { id: `${ev.id}-left` }]);
          soundEngine.playEmojiSound('kiss');
          setTimeout(() => {
            setLeftExplosions((prev) => prev.filter((x) => x.id !== `${ev.id}-left`));
          }, 2500);
        }, 450);
        return () => clearTimeout(t);
      }
    });

    activeKissEvents.forEach((ev) => {
      if (ev.direction === 'right' || ev.direction === 'both') {
        const t = setTimeout(() => {
          setRightExplosions((prev) => [...prev, { id: `${ev.id}-right` }]);
          soundEngine.playEmojiSound('kiss');
          setTimeout(() => {
            setRightExplosions((prev) => prev.filter((x) => x.id !== `${ev.id}-right`));
          }, 2500);
        }, 450);
        return () => clearTimeout(t);
      }
    });
  }, [activeKissEvents]);

  return (
    <div className="absolute inset-0 pointer-events-none z-40 overflow-visible">
      {/* 1. Flying Kiss Projectiles from Seat 6 */}
      <AnimatePresence>
        {activeKissEvents.map((ev) => {
          const isLeft = ev.direction === 'left' || ev.direction === 'both';
          const isRight = ev.direction === 'right' || ev.direction === 'both';

          return (
            <React.Fragment key={ev.id}>
              {/* LEFT FLYING KISS (Flies from Seat 6 to Seat 5) */}
              {isLeft && (
                <motion.div
                  initial={{
                    left: '37.5%',
                    top: '72%',
                    scale: 0.5,
                    opacity: 0,
                  }}
                  animate={{
                    left: ['37.5%', '25%', '12.5%'],
                    top: ['72%', '65%', '72%'],
                    scale: [0.6, 1.4, 1.1],
                    opacity: [0, 1, 1],
                  }}
                  exit={{ opacity: 0, scale: 0.2 }}
                  transition={{
                    duration: 0.55,
                    ease: 'easeOut',
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none"
                >
                  <div className="relative">
                    {/* Pink Heart Trail */}
                    <div className="absolute top-1/2 right-0 w-16 h-2 bg-gradient-to-r from-transparent via-pink-500/60 to-rose-500 rounded-full blur-[2px]" />
                    <span className="text-3xl filter drop-shadow-[0_0_12px_rgba(244,63,94,0.9)] animate-pulse">
                      💋
                    </span>
                    <span className="absolute -top-2 left-0 text-sm animate-ping">
                      💖
                    </span>
                  </div>
                </motion.div>
              )}

              {/* RIGHT FLYING KISS (Flies from Seat 6 to Seat 7) */}
              {isRight && (
                <motion.div
                  initial={{
                    left: '37.5%',
                    top: '72%',
                    scale: 0.5,
                    opacity: 0,
                  }}
                  animate={{
                    left: ['37.5%', '50%', '62.5%'],
                    top: ['72%', '65%', '72%'],
                    scale: [0.6, 1.4, 1.1],
                    opacity: [0, 1, 1],
                  }}
                  exit={{ opacity: 0, scale: 0.2 }}
                  transition={{
                    duration: 0.55,
                    ease: 'easeOut',
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none"
                >
                  <div className="relative">
                    {/* Pink Heart Trail */}
                    <div className="absolute top-1/2 left-0 w-16 h-2 bg-gradient-to-l from-transparent via-pink-500/60 to-rose-500 rounded-full blur-[2px]" />
                    <span className="text-3xl filter drop-shadow-[0_0_12px_rgba(244,63,94,0.9)] animate-pulse">
                      💋
                    </span>
                    <span className="absolute -top-2 right-0 text-sm animate-ping">
                      💖
                    </span>
                  </div>
                </motion.div>
              )}
            </React.Fragment>
          );
        })}
      </AnimatePresence>

      {/* 2. Impact Explosion on Left Seat (Seat 5) */}
      <AnimatePresence>
        {leftExplosions.map((exp) => (
          <motion.div
            key={exp.id}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            className="absolute left-[12.5%] top-[72%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
          >
            {/* Glowing Romantic Ring */}
            <div className="w-16 h-16 rounded-full bg-radial from-rose-500/60 via-pink-500/40 to-transparent animate-ping" />

            {/* Heart burst */}
            <div className="absolute -top-8 flex flex-col items-center">
              <motion.div
                initial={{ y: 0, scale: 0.6 }}
                animate={{ y: -10, scale: 1.15 }}
                className="px-2 py-0.5 rounded-full bg-gradient-to-r from-rose-600 to-pink-600 text-white font-black text-[9px] shadow-lg border border-pink-300"
              >
                SMOOCH! 💋💖
              </motion.div>
              <div className="flex space-x-1 mt-1 text-sm">
                <span className="animate-bounce">💖</span>
                <span className="animate-bounce delay-100">💋</span>
                <span className="animate-bounce delay-200">✨</span>
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* 3. Impact Explosion on Right Seat (Seat 7) */}
      <AnimatePresence>
        {rightExplosions.map((exp) => (
          <motion.div
            key={exp.id}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            className="absolute left-[62.5%] top-[72%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
          >
            {/* Glowing Romantic Ring */}
            <div className="w-16 h-16 rounded-full bg-radial from-rose-500/60 via-pink-500/40 to-transparent animate-ping" />

            {/* Heart burst */}
            <div className="absolute -top-8 flex flex-col items-center">
              <motion.div
                initial={{ y: 0, scale: 0.6 }}
                animate={{ y: -10, scale: 1.15 }}
                className="px-2 py-0.5 rounded-full bg-gradient-to-r from-rose-600 to-pink-600 text-white font-black text-[9px] shadow-lg border border-pink-300"
              >
                SMOOCH! 💋💖
              </motion.div>
              <div className="flex space-x-1 mt-1 text-sm">
                <span className="animate-bounce">💖</span>
                <span className="animate-bounce delay-100">💋</span>
                <span className="animate-bounce delay-200">✨</span>
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

interface SeatTravelingEmojiLayerProps {
  activeEmojis: ActiveSeatEmoji[];
}

/**
 * Animates emojis traveling dynamically across the screen from the user's specific seat!
 */
export const SeatTravelingEmojiLayer: React.FC<SeatTravelingEmojiLayerProps> = ({
  activeEmojis,
}) => {
  const [impactBursts, setImpactBursts] = useState<
    { id: string; x: string; y: string; emoji: AnimatedEmojiItem; senderName: string }[]
  >([]);

  // Filter for emojis configured for traveling across screen
  const travelingEvents = activeEmojis.filter(
    (e) => e.animationStyle === 'travel' || e.direction === 'travel'
  );

  useEffect(() => {
    travelingEvents.forEach((ev) => {
      // Trigger arrival impact burst after flight duration (~950ms)
      const flightDurationMs = 950;
      const t = setTimeout(() => {
        const col = ev.seatIndex % 4;
        const targetX = col <= 1 ? '82%' : '18%';
        const targetY = '66%';

        setImpactBursts((prev) => [
          ...prev,
          {
            id: `burst-${ev.id}`,
            x: targetX,
            y: targetY,
            emoji: ev.emoji,
            senderName: ev.senderName,
          },
        ]);
        soundEngine.playCoinReward();

        setTimeout(() => {
          setImpactBursts((prev) => prev.filter((b) => b.id !== `burst-${ev.id}`));
        }, 2200);
      }, flightDurationMs);

      return () => clearTimeout(t);
    });
  }, [travelingEvents.map((e) => e.id).join(',')]);

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {/* 1. Traveling Emoji Projectile Across Screen */}
      <AnimatePresence>
        {travelingEvents.map((ev) => {
          // Compute accurate sender seat coordinates across viewport
          const col = ev.seatIndex % 4;
          const row = Math.floor(ev.seatIndex / 4);
          const colPercentages = [14, 38, 62, 86];
          const startX = colPercentages[col] ?? 38;
          const startY = row === 0 ? 18 : 28;

          // Trajectory: Arch across the screen towards opposite lower corner
          const targetX = col <= 1 ? 82 : 18;
          const midX = (startX + targetX) / 2;
          const targetY = 66;
          const midY = (startY + targetY) / 2 - 10;

          return (
            <motion.div
              key={ev.id}
              initial={{
                left: `${startX}%`,
                top: `${startY}%`,
                scale: 0.35,
                opacity: 0,
                rotate: 0,
              }}
              animate={{
                left: [`${startX}%`, `${midX}%`, `${targetX}%`],
                top: [`${startY}%`, `${midY}%`, `${targetY}%`],
                scale: [0.35, 1.55, 1.2],
                opacity: [0, 1, 1],
                rotate: col <= 1 ? [0, -22, 14] : [0, 22, -14],
              }}
              exit={{ opacity: 0, scale: 0.3, transition: { duration: 0.25 } }}
              transition={{
                duration: 1.05,
                ease: 'easeInOut',
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
            >
              {/* Glowing Comet Particle Tail */}
              <div
                className={`absolute w-36 h-8 rounded-full blur-[4px] pointer-events-none ${
                  col <= 1
                    ? 'bg-gradient-to-r from-transparent via-amber-400/80 to-fuchsia-500'
                    : 'bg-gradient-to-l from-transparent via-cyan-400/80 to-purple-500'
                }`}
                style={{
                  transform: `translate(${col <= 1 ? '-40%' : '40%'}, 14px) rotate(${
                    col <= 1 ? '30deg' : '-30deg'
                  })`,
                }}
              />

              {/* Radiant Glow Behind Emoji */}
              <div className="absolute inset-0 -m-4 rounded-full bg-radial from-amber-400/60 via-purple-500/35 to-transparent blur-xl animate-pulse" />

              {/* Small Animated Emoji Traveling (No Emoji Name Pill) */}
              <div className="relative filter drop-shadow-[0_10px_25px_rgba(0,0,0,0.85)]">
                <BigAnimatedEmoji emoji={ev.emoji} size="sm" />
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* 2. Destination Arrival Impact Bursts */}
      <AnimatePresence>
        {impactBursts.map((b) => (
          <motion.div
            key={b.id}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            style={{ left: b.x, top: b.y }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
          >
            {/* Shockwave expanding ring */}
            <motion.div
              initial={{ scale: 0.2, opacity: 1 }}
              animate={{ scale: 2.2, opacity: 0 }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
              className="w-24 h-24 rounded-full border-2 border-amber-300 bg-radial from-amber-400/40 via-purple-500/20 to-transparent"
            />

            {/* Starburst mini particles flying outward */}
            <div className="absolute inset-0 flex items-center justify-center">
              <motion.span
                animate={{ x: [-10, -35], y: [-10, -35], opacity: [1, 0] }}
                transition={{ duration: 0.7 }}
                className="absolute text-sm"
              >
                ✨
              </motion.span>
              <motion.span
                animate={{ x: [10, 35], y: [-10, -35], opacity: [1, 0] }}
                transition={{ duration: 0.7 }}
                className="absolute text-sm"
              >
                💖
              </motion.span>
              <motion.span
                animate={{ x: [-10, -35], y: [10, 35], opacity: [1, 0] }}
                transition={{ duration: 0.7 }}
                className="absolute text-sm"
              >
                ⭐
              </motion.span>
              <motion.span
                animate={{ x: [10, 35], y: [10, 35], opacity: [1, 0] }}
                transition={{ duration: 0.7 }}
                className="absolute text-sm"
              >
                🔥
              </motion.span>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

interface SeatQuickEmojiMenuProps {
  isOpen: boolean;
  onClose: () => void;
  seatIndex: number;
  onTriggerEmoji: (
    emoji: AnimatedEmojiItem,
    direction?: 'center' | 'left' | 'right' | 'both' | 'travel',
    optionalText?: string,
    animationStyle?: 'floating' | 'travel' | 'kiss'
  ) => void;
  onOpenMoreEmojis?: () => void;
  user: User;
}

/**
 * Dedicated Quick-Action Emoji Reaction Menu attached directly to the user seat
 */
export const SeatQuickEmojiMenu: React.FC<SeatQuickEmojiMenuProps> = ({
  isOpen,
  onClose,
  seatIndex,
  onTriggerEmoji,
  onOpenMoreEmojis,
  user,
}) => {
  const [animationMode, setAnimationMode] = useState<'floating' | 'travel'>('floating');

  if (!isOpen) return null;

  // Curated quick reaction emojis
  const quickEmojis = ANIMATED_EMOJIS.slice(0, 12);

  const handleSelectEmoji = (emoji: AnimatedEmojiItem) => {
    soundEngine.playEmojiSound(emoji.soundType || 'pop');
    if (animationMode === 'travel') {
      onTriggerEmoji(emoji, 'travel', undefined, 'travel');
    } else {
      onTriggerEmoji(emoji, 'center', undefined, 'floating');
    }
    onClose();
  };

  const handleTriggerKiss = (direction: 'left' | 'right' | 'both') => {
    soundEngine.playEmojiSound('kiss');
    const kissEmoji = ANIMATED_EMOJIS.find((e) => e.animationType === 'kiss') || ANIMATED_EMOJIS[2];
    onTriggerEmoji(kissEmoji, direction, undefined, 'kiss');
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 pointer-events-auto">
        {/* Backdrop to dismiss */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/70 backdrop-blur-xs cursor-pointer z-0"
        />

        {/* Menu Dialog anchored in view */}
        <motion.div
          initial={{ opacity: 0, scale: 0.85, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.85, y: 15 }}
          transition={{ type: 'spring', damping: 25, stiffness: 350 }}
          className="relative z-10 w-full max-w-xs rounded-3xl bg-gradient-to-b from-[#1c1135] via-[#140a26] to-[#0c051a] border border-purple-500/40 p-4 shadow-2xl shadow-purple-950/80 space-y-3"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <div className="flex items-center space-x-1.5">
              <span className="text-base">😃</span>
              <div>
                <h4 className="text-xs font-black text-white flex items-center space-x-1">
                  <span>Seat #{seatIndex + 1} Reactions</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-pink-500/30 text-pink-300 text-[8px] border border-pink-400/40">
                    Live
                  </span>
                </h4>
                <p className="text-[9px] text-purple-200/60">React from your microphone seat</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Animation Action Selector Toggle */}
          <div className="p-1 rounded-2xl bg-black/60 border border-white/10 flex items-center">
            <button
              onClick={() => {
                soundEngine.playClick();
                setAnimationMode('floating');
              }}
              className={`flex-1 py-1.5 px-2 rounded-xl text-[10px] font-black flex items-center justify-center space-x-1 transition cursor-pointer ${
                animationMode === 'floating'
                  ? 'bg-gradient-to-r from-pink-600 to-purple-600 text-white shadow-md shadow-pink-950/80 border border-pink-300/40'
                  : 'text-purple-300/70 hover:text-white'
              }`}
            >
              <Sparkles className="w-3 h-3 text-pink-300" />
              <span>✨ Float on Seat</span>
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                setAnimationMode('travel');
              }}
              className={`flex-1 py-1.5 px-2 rounded-xl text-[10px] font-black flex items-center justify-center space-x-1 transition cursor-pointer ${
                animationMode === 'travel'
                  ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white shadow-md shadow-amber-950/80 border border-amber-300/40'
                  : 'text-purple-300/70 hover:text-white'
              }`}
            >
              <Rocket className="w-3 h-3 text-amber-300" />
              <span>🚀 Travel Screen</span>
            </button>
          </div>

          {/* Quick Reaction Emojis Grid (4 columns x 3 rows) */}
          <div className="grid grid-cols-4 gap-2 pt-1">
            {quickEmojis.map((emoji) => (
              <button
                key={emoji.id}
                onClick={() => handleSelectEmoji(emoji)}
                className="p-2 rounded-2xl bg-[#23153f]/70 hover:bg-[#2e1d52] active:scale-95 border border-purple-400/20 hover:border-pink-400/60 flex flex-col items-center justify-center transition group cursor-pointer shadow-sm shadow-black/40"
              >
                <div className="w-8 h-8 flex items-center justify-center group-hover:scale-115 transition-transform">
                  <BigAnimatedEmoji emoji={emoji} size="sm" />
                </div>
                <span className="text-[9px] font-bold text-purple-200 mt-1 truncate max-w-full">
                  {emoji.emojiChar} {emoji.name.split(' ')[0]}
                </span>
              </button>
            ))}
          </div>

          {/* Quick Directional Neighbor Kisses */}
          <div className="pt-2 border-t border-white/10 space-y-1">
            <span className="text-[9px] font-black uppercase tracking-wider text-purple-300/80 block">
              💋 Neighbor Seat Interactions:
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={() => handleTriggerKiss('left')}
                className="py-1.5 px-2 rounded-xl bg-gradient-to-r from-rose-950/80 to-pink-950/80 border border-rose-500/40 hover:border-rose-400 text-rose-200 text-[10px] font-black flex items-center justify-center space-x-1 active:scale-95 cursor-pointer shadow-xs"
              >
                <span>⬅️ Kiss Left</span>
              </button>
              <button
                onClick={() => handleTriggerKiss('both')}
                className="py-1.5 px-2 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 border border-pink-300 text-white text-[10px] font-black flex items-center justify-center space-x-1 active:scale-95 cursor-pointer shadow-md shadow-pink-950/80"
              >
                <span>💋 Both!</span>
              </button>
              <button
                onClick={() => handleTriggerKiss('right')}
                className="py-1.5 px-2 rounded-xl bg-gradient-to-r from-pink-950/80 to-rose-950/80 border border-rose-500/40 hover:border-rose-400 text-rose-200 text-[10px] font-black flex items-center justify-center space-x-1 active:scale-95 cursor-pointer shadow-xs"
              >
                <span>Kiss Right ➡️</span>
              </button>
            </div>
          </div>

          {/* Open full picker footer */}
          {onOpenMoreEmojis && (
            <button
              onClick={() => {
                onClose();
                onOpenMoreEmojis();
              }}
              className="w-full py-2 rounded-xl bg-purple-900/40 hover:bg-purple-900/60 border border-purple-400/30 text-xs font-black text-purple-200 flex items-center justify-center space-x-1.5 transition active:scale-95 cursor-pointer"
            >
              <span>★ More Animated Emojis in Drawer</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
