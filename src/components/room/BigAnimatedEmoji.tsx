import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { AnimatedEmojiItem } from '../../types';
import { getAnimatedEmojiFallbackUrl } from '../../data/animatedEmojis';

interface BigAnimatedEmojiProps {
  emoji: AnimatedEmojiItem;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isFloating?: boolean;
  className?: string;
  onClick?: () => void;
}

export const BigAnimatedEmoji: React.FC<BigAnimatedEmojiProps> = ({
  emoji,
  size = 'lg',
  isFloating = false,
  className = '',
  onClick,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [emoji.id, emoji.imageUrl]);

  const sizeMap = {
    sm: 'w-9 h-9',
    md: 'w-14 h-14',
    lg: 'w-20 h-20',
    xl: 'w-36 h-36',
  };

  const containerSize = sizeMap[size];

  // Specific high-fidelity animated vector renderings or WebP assets for each emotion
  const renderAnimationContent = () => {
    if (emoji.imageUrl && !imgFailed) {
      return (
        <motion.div
          className="relative w-full h-full flex items-center justify-center select-none"
          animate={
            isFloating
              ? { y: [-2, 2, -2], scale: [0.96, 1.04, 0.96] }
              : { scale: [0.97, 1.03, 0.97] }
          }
          transition={{ repeat: Infinity, duration: 1.4, ease: 'easeInOut' }}
        >
          <img
            src={emoji.imageUrl}
            alt={emoji.name}
            onError={(e) => {
              const img = e.currentTarget;
              const fallback = getAnimatedEmojiFallbackUrl(emoji.imageUrl, emoji.id);
              if (fallback && img.dataset.fallbackApplied !== '1') {
                img.dataset.fallbackApplied = '1';
                img.src = fallback;
                return;
              }
              setImgFailed(true);
            }}
            className="w-full h-full object-contain select-none pointer-events-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
          />
        </motion.div>
      );
    }

    switch (emoji.animationType) {
      case 'laugh':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              rotate: [-4, 4, -4],
              y: [-2, 2, -2],
            }}
            transition={{ repeat: Infinity, duration: 0.45, ease: 'easeInOut' }}
          >
            {/* Bright 3D Face Base */}
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-300 shadow-[inset_-3px_-4px_10px_rgba(180,83,9,0.5),0_8px_20px_rgba(245,158,11,0.4)] flex flex-col items-center justify-center relative overflow-visible border-2 border-yellow-200/80">
              {/* Laughing Eyebrows & Squeezed Eyes */}
              <div className="flex items-center justify-between w-[64%] mb-1 px-1">
                {/* Left squint eye */}
                <div className="w-3.5 h-2 border-t-[3px] border-r-[3px] border-amber-950 rounded-tr-full -rotate-12" />
                {/* Right squint eye */}
                <div className="w-3.5 h-2 border-t-[3px] border-l-[3px] border-amber-950 rounded-tl-full rotate-12" />
              </div>

              {/* Big Open Laughing Mouth */}
              <motion.div
                className="w-[58%] h-[36%] bg-[#420f0f] rounded-b-full border-t-2 border-amber-950 overflow-hidden relative flex flex-col justify-end items-center"
                animate={{ scaleY: [1, 1.15, 1] }}
                transition={{ repeat: Infinity, duration: 0.35 }}
              >
                {/* Teeth bar */}
                <div className="w-full h-1.5 bg-white/95 rounded-b-sm absolute top-0" />
                {/* Bouncing pink tongue */}
                <div className="w-7 h-4 bg-gradient-to-t from-rose-600 to-pink-400 rounded-t-full shadow-inner" />
              </motion.div>

              {/* Rosy glowing cheeks */}
              <div className="absolute w-[82%] flex justify-between px-1 top-[46%] pointer-events-none">
                <div className="w-3 h-2 rounded-full bg-rose-500/40 blur-[1px]" />
                <div className="w-3 h-2 rounded-full bg-rose-500/40 blur-[1px]" />
              </div>
            </div>

            {/* Left Flying Teardrop stream */}
            <motion.div
              className="absolute -left-3 top-2 text-cyan-400 pointer-events-none drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]"
              animate={{
                x: [-1, -7, -2],
                y: [0, 4, 1],
                scale: [0.85, 1.25, 0.9],
              }}
              transition={{ repeat: Infinity, duration: 0.4 }}
            >
              <svg viewBox="0 0 24 24" className="w-6 h-6 fill-cyan-400">
                <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" transform="rotate(-35 12 12)" />
              </svg>
            </motion.div>

            {/* Right Flying Teardrop stream */}
            <motion.div
              className="absolute -right-3 top-2 text-cyan-400 pointer-events-none drop-shadow-[0_0_8px_rgba(34,211,238,0.8)]"
              animate={{
                x: [1, 7, 2],
                y: [0, 4, 1],
                scale: [0.85, 1.25, 0.9],
              }}
              transition={{ repeat: Infinity, duration: 0.4, delay: 0.1 }}
            >
              <svg viewBox="0 0 24 24" className="w-6 h-6 fill-cyan-400">
                <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" transform="rotate(35 12 12)" />
              </svg>
            </motion.div>
          </motion.div>
        );

      case 'heart':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{ scale: [1, 1.08, 0.98, 1.05, 1] }}
            transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
          >
            {/* Glowing Face */}
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-300 shadow-[inset_-3px_-4px_10px_rgba(180,83,9,0.5),0_8px_25px_rgba(244,63,94,0.4)] flex flex-col items-center justify-center relative border-2 border-yellow-200/80">
              {/* Pulsing Big Heart Eyes */}
              <div className="flex items-center justify-between w-[70%] mb-1 px-1">
                <motion.div
                  animate={{ scale: [1, 1.25, 1] }}
                  transition={{ repeat: Infinity, duration: 0.6 }}
                  className="text-rose-600 drop-shadow-[0_0_8px_rgba(225,29,72,0.8)]"
                >
                  <svg viewBox="0 0 24 24" className="w-6 h-6 fill-rose-600">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                </motion.div>
                <motion.div
                  animate={{ scale: [1, 1.25, 1] }}
                  transition={{ repeat: Infinity, duration: 0.6, delay: 0.15 }}
                  className="text-rose-600 drop-shadow-[0_0_8px_rgba(225,29,72,0.8)]"
                >
                  <svg viewBox="0 0 24 24" className="w-6 h-6 fill-rose-600">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                </motion.div>
              </div>

              {/* Sweet Wide Grin */}
              <div className="w-[45%] h-[22%] bg-[#3d1212] rounded-b-full border-t-2 border-amber-950 overflow-hidden relative flex justify-center">
                <div className="w-4 h-2.5 bg-rose-400 rounded-t-full mt-1" />
              </div>

              {/* Deep blushing cheeks */}
              <div className="absolute w-[80%] flex justify-between px-1 top-[52%] pointer-events-none">
                <div className="w-3.5 h-2.5 rounded-full bg-rose-500/50 blur-[2px]" />
                <div className="w-3.5 h-2.5 rounded-full bg-rose-500/50 blur-[2px]" />
              </div>
            </div>

            {/* Orbiting mini hearts */}
            <motion.div
              className="absolute -top-2 -right-1 text-pink-400 pointer-events-none"
              animate={{ y: [-2, -8, -2], opacity: [0.6, 1, 0.6] }}
              transition={{ repeat: Infinity, duration: 1.2 }}
            >
              💖
            </motion.div>
          </motion.div>
        );

      case 'kiss':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              rotate: [0, 4, -4, 0],
              scale: [1, 1.05, 1],
            }}
            transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }}
          >
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-300 shadow-[inset_-3px_-4px_10px_rgba(180,83,9,0.5),0_8px_20px_rgba(236,72,153,0.4)] flex flex-col items-center justify-center relative border-2 border-yellow-200/80">
              {/* Left Winking Star Eye & Right Round Eye */}
              <div className="flex items-center justify-between w-[64%] mb-1 px-1">
                {/* Winking eye */}
                <div className="w-3.5 h-1.5 border-b-[3px] border-amber-950 rounded-b-full -rotate-6" />
                {/* Round gaze eye */}
                <div className="w-2.5 h-2.5 rounded-full bg-amber-950" />
              </div>

              {/* Puckered Kiss Lips */}
              <motion.div
                className="w-4 h-3 bg-gradient-to-r from-rose-600 to-red-500 rounded-full flex items-center justify-center shadow-md -mr-1"
                animate={{ scaleX: [1, 1.25, 1], scaleY: [1, 0.85, 1] }}
                transition={{ repeat: Infinity, duration: 0.6 }}
              >
                <div className="w-1.5 h-1 bg-amber-950/80 rounded-full" />
              </motion.div>
            </div>

            {/* Flying Kiss Heart floating outward */}
            <motion.div
              className="absolute -right-3 -top-1 text-rose-500 drop-shadow-[0_0_8px_rgba(244,63,94,0.9)]"
              animate={{
                x: [0, 10, 16],
                y: [0, -10, -18],
                scale: [0.6, 1.1, 0],
                opacity: [0, 1, 0],
              }}
              transition={{ repeat: Infinity, duration: 1.1, ease: 'easeOut' }}
            >
              <svg viewBox="0 0 24 24" className="w-7 h-7 fill-rose-500">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </motion.div>
          </motion.div>
        );

      case 'party':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              rotate: [-5, 5, -5],
              y: [-2, 2, -2],
            }}
            transition={{ repeat: Infinity, duration: 0.6 }}
          >
            {/* Colorful Party Conical Hat */}
            <div className="absolute -top-3 left-1 z-10 w-8 h-8 pointer-events-none">
              <svg viewBox="0 0 32 32" className="w-full h-full drop-shadow-md">
                <polygon points="16,2 4,30 28,30" fill="url(#partyHatGrad)" />
                <defs>
                  <linearGradient id="partyHatGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ec4899" />
                    <stop offset="50%" stopColor="#8b5cf6" />
                    <stop offset="100%" stopColor="#3b82f6" />
                  </linearGradient>
                </defs>
              </svg>
              {/* Pom-pom on top */}
              <div className="absolute -top-1 left-2.5 w-2 h-2 rounded-full bg-yellow-300 animate-ping" />
            </div>

            {/* Face */}
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-300 shadow-[inset_-3px_-4px_10px_rgba(180,83,9,0.5),0_8px_20px_rgba(245,158,11,0.4)] flex flex-col items-center justify-center relative border-2 border-yellow-200/80">
              {/* Cheerful squint eyes */}
              <div className="flex items-center justify-between w-[60%] mb-1 px-1">
                <div className="w-3 h-1.5 border-t-[3px] border-amber-950 rounded-t-full" />
                <div className="w-3 h-1.5 border-t-[3px] border-amber-950 rounded-t-full" />
              </div>

              {/* Horn blowing mouth */}
              <div className="w-3 h-3 bg-amber-950 rounded-full mt-0.5" />
            </div>

            {/* Extending Horn / Noisemaker */}
            <motion.div
              className="absolute -bottom-1 -right-4 z-20 pointer-events-none origin-left"
              animate={{ scaleX: [0.7, 1.2, 0.7], rotate: [15, 25, 15] }}
              transition={{ repeat: Infinity, duration: 0.5 }}
            >
              <div className="h-3 w-8 bg-gradient-to-r from-red-500 via-yellow-400 to-cyan-400 rounded-r-full shadow-md border border-white/40" />
            </motion.div>

            {/* Confetti flakes flying around */}
            <div className="absolute -inset-2 pointer-events-none">
              <span className="absolute -top-1 right-1 text-[10px] animate-bounce text-yellow-300">★</span>
              <span className="absolute bottom-1 -left-2 text-[10px] animate-pulse text-pink-400">✦</span>
              <span className="absolute -bottom-2 right-2 text-[9px] text-cyan-400 animate-ping">🎉</span>
            </div>
          </motion.div>
        );

      case 'fire':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              scale: [1, 1.08, 1],
              x: [-1.5, 1.5, -1.5],
            }}
            transition={{ repeat: Infinity, duration: 0.25 }}
          >
            {/* Blazing Flame Aura behind head */}
            <motion.div
              className="absolute -inset-2 rounded-full bg-gradient-to-t from-orange-600 via-red-600 to-amber-400 blur-[8px] opacity-75"
              animate={{ opacity: [0.5, 0.9, 0.5] }}
              transition={{ repeat: Infinity, duration: 0.4 }}
            />

            {/* Fiery Red Face */}
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-red-700 via-red-500 to-orange-400 shadow-[inset_-3px_-4px_10px_rgba(153,27,27,0.8),0_0_25px_rgba(239,68,68,0.7)] flex flex-col items-center justify-center relative border-2 border-orange-300">
              {/* Slanted Aggressive Eyebrows */}
              <div className="flex items-center justify-between w-[68%] mb-1 px-1">
                <div className="w-4 h-1 bg-red-950 rotate-25 rounded-full" />
                <div className="w-4 h-1 bg-red-950 -rotate-25 rounded-full" />
              </div>

              {/* Fierce Staring Eyes */}
              <div className="flex items-center justify-between w-[55%] mb-1 px-1">
                <div className="w-2.5 h-2.5 rounded-full bg-amber-200 border border-red-950 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-black" />
                </div>
                <div className="w-2.5 h-2.5 rounded-full bg-amber-200 border border-red-950 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-black" />
                </div>
              </div>

              {/* Clenched Gritting Teeth Mouth */}
              <div className="w-[50%] h-[20%] bg-white rounded-md border-2 border-red-950 flex items-center justify-evenly overflow-hidden shadow-inner">
                <div className="w-[1px] h-full bg-red-950" />
                <div className="w-[1px] h-full bg-red-950" />
                <div className="w-[1px] h-full bg-red-950" />
              </div>

              {/* Steam puffs blowing from nostrils */}
              <motion.div
                className="absolute -bottom-2 -left-2 text-white/90 text-[10px] pointer-events-none drop-shadow"
                animate={{ y: [-1, -6], opacity: [1, 0] }}
                transition={{ repeat: Infinity, duration: 0.5 }}
              >
                💨
              </motion.div>
              <motion.div
                className="absolute -bottom-2 -right-2 text-white/90 text-[10px] pointer-events-none drop-shadow"
                animate={{ y: [-1, -6], opacity: [1, 0] }}
                transition={{ repeat: Infinity, duration: 0.5, delay: 0.2 }}
              >
                💨
              </motion.div>
            </div>
          </motion.div>
        );

      case 'cry':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              y: [-1, 2, -1],
            }}
            transition={{ repeat: Infinity, duration: 0.35 }}
          >
            {/* Tearful Blue-Yellow Face */}
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-amber-500 via-yellow-400 to-sky-300 shadow-[inset_-3px_-4px_10px_rgba(180,83,9,0.5),0_8px_20px_rgba(14,165,233,0.4)] flex flex-col items-center justify-center relative border-2 border-yellow-200/80">
              {/* Squeezed Shut Eyes */}
              <div className="flex items-center justify-between w-[64%] mb-1 px-1">
                <div className="w-3.5 h-1 bg-amber-950 -rotate-12 rounded-full" />
                <div className="w-3.5 h-1 bg-amber-950 rotate-12 rounded-full" />
              </div>

              {/* Trembling Downward Sobbing Mouth */}
              <motion.div
                className="w-[45%] h-[24%] bg-[#361313] rounded-t-full border-b-2 border-amber-950 overflow-hidden relative"
                animate={{ scaleY: [1, 1.25, 1] }}
                transition={{ repeat: Infinity, duration: 0.3 }}
              >
                <div className="w-full h-2 bg-pink-500/80 absolute bottom-0 rounded-t-md" />
              </motion.div>
            </div>

            {/* Left Waterfall Stream */}
            <motion.div
              className="absolute left-1 top-4 w-3.5 h-12 bg-gradient-to-b from-cyan-400 via-sky-400 to-blue-500 rounded-full opacity-90 shadow-[0_0_12px_rgba(56,189,248,0.8)] pointer-events-none"
              animate={{
                scaleY: [0.85, 1.25, 0.85],
                opacity: [0.75, 1, 0.75],
              }}
              transition={{ repeat: Infinity, duration: 0.4 }}
            />

            {/* Right Waterfall Stream */}
            <motion.div
              className="absolute right-1 top-4 w-3.5 h-12 bg-gradient-to-b from-cyan-400 via-sky-400 to-blue-500 rounded-full opacity-90 shadow-[0_0_12px_rgba(56,189,248,0.8)] pointer-events-none"
              animate={{
                scaleY: [0.85, 1.25, 0.85],
                opacity: [0.75, 1, 0.75],
              }}
              transition={{ repeat: Infinity, duration: 0.4, delay: 0.15 }}
            />
          </motion.div>
        );

      case 'cool':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              rotate: [-2, 2, -2],
              y: [-1, 1, -1],
            }}
            transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
          >
            {/* VIP Crown on Top */}
            <div className="absolute -top-3 z-10 w-7 h-5">
              <svg viewBox="0 0 24 16" className="w-full h-full drop-shadow-md">
                <polygon points="2,14 22,14 20,4 14,9 12,2 10,9 4,4" fill="#fbbf24" stroke="#d97706" strokeWidth="1" />
                <circle cx="12" cy="2" r="1.5" fill="#fef08a" />
                <circle cx="4" cy="4" r="1.2" fill="#fef08a" />
                <circle cx="20" cy="4" r="1.2" fill="#fef08a" />
              </svg>
            </div>

            {/* Face */}
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-300 shadow-[inset_-3px_-4px_10px_rgba(180,83,9,0.5),0_8px_20px_rgba(251,191,36,0.5)] flex flex-col items-center justify-center relative border-2 border-yellow-200/80">
              {/* Dark Cool Sunglasses with Light Gleam */}
              <div className="w-[84%] h-[32%] bg-neutral-950 rounded-xl relative overflow-hidden flex items-center justify-between px-1.5 border border-yellow-300/60 shadow-lg mt-1">
                {/* Left Lens */}
                <div className="w-[45%] h-[80%] bg-neutral-900 rounded-lg relative overflow-hidden">
                  <motion.div
                    className="absolute inset-0 w-2 h-full bg-white/70 skew-x-[-30deg]"
                    animate={{ x: [-10, 40] }}
                    transition={{ repeat: Infinity, duration: 1.8, repeatDelay: 0.8 }}
                  />
                </div>
                {/* Center bridge */}
                <div className="w-2 h-1 bg-yellow-400 rounded-sm" />
                {/* Right Lens */}
                <div className="w-[45%] h-[80%] bg-neutral-900 rounded-lg relative overflow-hidden">
                  <motion.div
                    className="absolute inset-0 w-2 h-full bg-white/70 skew-x-[-30deg]"
                    animate={{ x: [-10, 40] }}
                    transition={{ repeat: Infinity, duration: 1.8, repeatDelay: 0.8 }}
                  />
                </div>
              </div>

              {/* Smug VIP Smile */}
              <div className="w-[36%] h-[15%] border-b-[3px] border-amber-950 rounded-b-full mt-2 self-center rotate-3" />
            </div>

            {/* Sparkle Twinkle */}
            <motion.div
              className="absolute -top-1 -right-2 text-yellow-300 text-sm font-black pointer-events-none"
              animate={{ rotate: [0, 180, 360], scale: [0.8, 1.2, 0.8] }}
              transition={{ repeat: Infinity, duration: 2 }}
            >
              ✨
            </motion.div>
          </motion.div>
        );

      case 'mindblown':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              scale: [1, 1.06, 1],
            }}
            transition={{ repeat: Infinity, duration: 0.5 }}
          >
            {/* Exploding Mushroom Cloud */}
            <motion.div
              className="absolute -top-4 z-10 w-[110%] h-8 bg-gradient-to-t from-red-600 via-amber-500 to-fuchsia-500 rounded-t-full blur-[1px] shadow-[0_0_15px_rgba(236,72,153,0.8)] flex items-center justify-center"
              animate={{
                scale: [0.9, 1.15, 0.9],
              }}
              transition={{ repeat: Infinity, duration: 0.6 }}
            >
              <div className="text-[11px] font-black text-white drop-shadow">💥 🌟 ⚡</div>
            </motion.div>

            {/* Shocked Face Base */}
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-300 shadow-[inset_-3px_-4px_10px_rgba(180,83,9,0.5),0_8px_20px_rgba(245,158,11,0.4)] flex flex-col items-center justify-center relative border-2 border-yellow-200/80 pt-2">
              {/* Giant stunned round eyes */}
              <div className="flex items-center justify-between w-[65%] mb-1 px-1">
                <div className="w-3.5 h-3.5 rounded-full bg-white border border-amber-950 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-black animate-ping" />
                </div>
                <div className="w-3.5 h-3.5 rounded-full bg-white border border-amber-950 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-black animate-ping" />
                </div>
              </div>

              {/* Dropped O mouth */}
              <div className="w-5 h-6 rounded-full bg-[#3b0d0d] border-2 border-amber-950 shadow-inner" />
            </div>
          </motion.div>
        );

      case 'shock':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              x: [-1.5, 1.5, -1.5],
              y: [-1, 1, -1],
            }}
            transition={{ repeat: Infinity, duration: 0.15 }}
          >
            {/* Shocked Pale Cyan-Yellow Face */}
            <div className="w-full h-full rounded-full bg-gradient-to-b from-sky-400 via-amber-300 to-amber-400 shadow-[inset_-3px_-4px_10px_rgba(180,83,9,0.5),0_8px_20px_rgba(56,189,248,0.5)] flex flex-col items-center justify-center relative border-2 border-sky-300">
              {/* Giant Pop Eyes */}
              <div className="flex items-center justify-between w-[70%] mb-1 px-1">
                <div className="w-4 h-4 rounded-full bg-white border-2 border-neutral-900 flex items-center justify-center shadow-md">
                  <div className="w-1.5 h-1.5 rounded-full bg-black" />
                </div>
                <div className="w-4 h-4 rounded-full bg-white border-2 border-neutral-900 flex items-center justify-center shadow-md">
                  <div className="w-1.5 h-1.5 rounded-full bg-black" />
                </div>
              </div>

              {/* Elongated Scream Mouth */}
              <div className="w-5 h-7 rounded-full bg-[#240808] border-2 border-neutral-950 mt-1" />
            </div>

            {/* Hands on cheeks */}
            <div className="absolute -left-1.5 top-6 w-3.5 h-6 bg-cyan-200 rounded-full border border-sky-400 shadow-sm" />
            <div className="absolute -right-1.5 top-6 w-3.5 h-6 bg-cyan-200 rounded-full border border-sky-400 shadow-sm" />
          </motion.div>
        );

      case 'money':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              y: [-2, 2, -2],
              scale: [1, 1.05, 1],
            }}
            transition={{ repeat: Infinity, duration: 0.8 }}
          >
            {/* Greenish Wealth Face */}
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-emerald-500 via-amber-400 to-yellow-300 shadow-[inset_-3px_-4px_10px_rgba(5,150,105,0.6),0_8px_20px_rgba(16,185,129,0.5)] flex flex-col items-center justify-center relative border-2 border-emerald-300">
              {/* Dollar Sign Eyes ($ $) */}
              <div className="flex items-center justify-between w-[66%] mb-1 px-1">
                <span className="text-emerald-950 font-black text-sm drop-shadow">$</span>
                <span className="text-emerald-950 font-black text-sm drop-shadow">$</span>
              </div>

              {/* Green Dollar Bill Tongue Sticking Out */}
              <div className="w-[50%] h-[28%] bg-[#2e1202] rounded-b-full border-t-2 border-emerald-950 relative overflow-visible flex justify-center">
                <motion.div
                  className="w-5 h-7 bg-gradient-to-b from-emerald-400 to-green-600 border border-emerald-300 rounded-b-md shadow-md absolute -bottom-3 flex items-center justify-center"
                  animate={{ scaleY: [1, 1.2, 1] }}
                  transition={{ repeat: Infinity, duration: 0.5 }}
                >
                  <span className="text-[7px] font-black text-white">$</span>
                </motion.div>
              </div>
            </div>

            {/* Falling Gold Coins */}
            <motion.div
              className="absolute -top-3 -left-1 text-xs"
              animate={{ y: [0, 20], opacity: [1, 0] }}
              transition={{ repeat: Infinity, duration: 0.9 }}
            >
              🪙
            </motion.div>
            <motion.div
              className="absolute -top-3 -right-1 text-xs"
              animate={{ y: [0, 20], opacity: [1, 0] }}
              transition={{ repeat: Infinity, duration: 0.9, delay: 0.45 }}
            >
              💰
            </motion.div>
          </motion.div>
        );

      case 'blush':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              rotate: [-4, 4, -4],
            }}
            transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
          >
            {/* Rosy Face */}
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-pink-400 via-amber-300 to-yellow-200 shadow-[inset_-3px_-4px_10px_rgba(244,63,94,0.4),0_8px_20px_rgba(251,113,133,0.4)] flex flex-col items-center justify-center relative border-2 border-pink-200">
              {/* Curved smiling closed eyes */}
              <div className="flex items-center justify-between w-[60%] mb-1 px-1">
                <div className="w-3.5 h-1.5 border-b-[3px] border-amber-950 rounded-b-full" />
                <div className="w-3.5 h-1.5 border-b-[3px] border-amber-950 rounded-b-full" />
              </div>

              {/* Gentle smile */}
              <div className="w-3 h-1.5 border-b-[2px] border-amber-950 rounded-b-full mt-1" />

              {/* Intense Glowing Blushing Cheeks */}
              <div className="absolute w-[80%] flex justify-between px-1 top-[48%] pointer-events-none">
                <motion.div
                  className="w-4 h-3 rounded-full bg-rose-500/60 blur-[1px]"
                  animate={{ opacity: [0.6, 1, 0.6] }}
                  transition={{ repeat: Infinity, duration: 1 }}
                />
                <motion.div
                  className="w-4 h-3 rounded-full bg-rose-500/60 blur-[1px]"
                  animate={{ opacity: [0.6, 1, 0.6] }}
                  transition={{ repeat: Infinity, duration: 1 }}
                />
              </div>
            </div>

            {/* Little cute paws */}
            <div className="absolute -bottom-1 -left-1 w-4 h-4 rounded-full bg-amber-200 border border-amber-400 shadow" />
            <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-amber-200 border border-amber-400 shadow" />
          </motion.div>
        );

      case 'dance':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              y: [-3, 3, -3],
              rotate: [-6, 6, -6],
            }}
            transition={{ repeat: Infinity, duration: 0.5, ease: 'easeInOut' }}
          >
            {/* Big DJ Headphones */}
            <div className="absolute -top-1 w-[108%] flex justify-between pointer-events-none z-10">
              <div className="w-3.5 h-7 rounded-l-xl bg-gradient-to-r from-purple-700 to-indigo-600 border border-cyan-400 shadow-md" />
              <div className="w-3.5 h-7 rounded-r-xl bg-gradient-to-l from-purple-700 to-indigo-600 border border-cyan-400 shadow-md" />
            </div>

            {/* Face */}
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-300 shadow-[inset_-3px_-4px_10px_rgba(180,83,9,0.5),0_8px_20px_rgba(168,85,247,0.5)] flex flex-col items-center justify-center relative border-2 border-yellow-200/80">
              {/* Groovy Sunglasses or Winking Eye */}
              <div className="flex items-center justify-between w-[64%] mb-1 px-1">
                <div className="w-3.5 h-2 bg-indigo-950 rounded-full" />
                <div className="w-3.5 h-2 bg-indigo-950 rounded-full" />
              </div>

              {/* Big Joyful Smile */}
              <div className="w-[45%] h-[24%] bg-[#2e0909] rounded-b-full border-t-2 border-amber-950 overflow-hidden flex justify-center">
                <div className="w-4 h-2 bg-pink-400 rounded-t-full mt-1.5" />
              </div>
            </div>

            {/* Floating Neon Music Notes */}
            <motion.div
              className="absolute -top-3 -right-2 text-cyan-300 font-bold drop-shadow-[0_0_6px_rgba(34,211,238,0.9)]"
              animate={{ y: [-1, -8], opacity: [1, 0] }}
              transition={{ repeat: Infinity, duration: 0.7 }}
            >
              🎵
            </motion.div>
            <motion.div
              className="absolute -top-2 -left-2 text-fuchsia-400 font-bold drop-shadow-[0_0_6px_rgba(232,121,249,0.9)]"
              animate={{ y: [-1, -8], opacity: [1, 0] }}
              transition={{ repeat: Infinity, duration: 0.7, delay: 0.35 }}
            >
              🎶
            </motion.div>
          </motion.div>
        );

      case 'thumbsup':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              scale: [1, 1.12, 1],
              rotate: [0, -5, 5, 0],
            }}
            transition={{ repeat: Infinity, duration: 0.8 }}
          >
            {/* Golden Starburst Rays */}
            <motion.div
              className="absolute -inset-2 text-amber-300/40 text-xl font-black pointer-events-none"
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 6, ease: 'linear' }}
            >
              ✦ ✧ ✦ ✧
            </motion.div>

            {/* 3D Golden Glove Thumbs Up */}
            <div className="text-4xl sm:text-5xl filter drop-shadow-[0_4px_12px_rgba(245,158,11,0.6)]">
              👍
            </div>
          </motion.div>
        );

      case 'rose':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              rotate: [-3, 3, -3],
            }}
            transition={{ repeat: Infinity, duration: 1.2 }}
          >
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-amber-500 via-yellow-400 to-amber-300 shadow-[inset_-3px_-4px_10px_rgba(180,83,9,0.5),0_8px_20px_rgba(244,63,94,0.4)] flex flex-col items-center justify-center relative border-2 border-yellow-200/80">
              <div className="flex items-center justify-between w-[64%] mb-1 px-1">
                <div className="w-3.5 h-1.5 border-b-[3px] border-amber-950 rounded-b-full -rotate-6" />
                <div className="w-2.5 h-2.5 rounded-full bg-amber-950" />
              </div>
              <div className="w-3 h-2 bg-rose-600 rounded-full mt-1" />
            </div>

            {/* Velvety Rose in Mouth */}
            <motion.div
              className="absolute bottom-0 -left-2 text-2xl filter drop-shadow-[0_2px_8px_rgba(225,29,72,0.8)]"
              animate={{ rotate: [-8, 8, -8] }}
              transition={{ repeat: Infinity, duration: 1 }}
            >
              🌹
            </motion.div>
          </motion.div>
        );

      case 'sleep':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{ y: [-1, 1, -1] }}
            transition={{ repeat: Infinity, duration: 1.8 }}
          >
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-indigo-500 via-blue-400 to-sky-300 shadow-[inset_-3px_-4px_10px_rgba(30,58,138,0.5),0_8px_20px_rgba(59,130,246,0.4)] flex flex-col items-center justify-center relative border-2 border-sky-200">
              <div className="flex items-center justify-between w-[60%] mb-1 px-1">
                <div className="w-3 h-1 bg-indigo-950 rounded-full" />
                <div className="w-3 h-1 bg-indigo-950 rounded-full" />
              </div>
              <div className="w-2.5 h-2.5 rounded-full bg-indigo-950 mt-1" />
            </div>

            {/* Snot Bubble */}
            <motion.div
              className="absolute bottom-2 right-1 w-3 h-3 rounded-full bg-cyan-300/80 border border-white shadow"
              animate={{ scale: [0.8, 1.4, 0.8] }}
              transition={{ repeat: Infinity, duration: 1.4 }}
            />

            {/* Floating Zzz */}
            <motion.div
              className="absolute -top-4 right-0 text-cyan-200 text-xs font-black"
              animate={{ y: [0, -10], opacity: [1, 0], scale: [0.8, 1.2] }}
              transition={{ repeat: Infinity, duration: 1.4 }}
            >
              Zzz
            </motion.div>
          </motion.div>
        );

      case 'devil':
        return (
          <motion.div
            className="relative w-full h-full flex items-center justify-center select-none"
            animate={{
              y: [-2, 2, -2],
              scale: [1, 1.05, 1],
            }}
            transition={{ repeat: Infinity, duration: 0.7 }}
          >
            {/* Devil Horns */}
            <div className="absolute -top-2 w-[85%] flex justify-between pointer-events-none z-10">
              <div className="w-3 h-4 bg-purple-900 rounded-tl-full border-t border-l border-fuchsia-400 -rotate-12" />
              <div className="w-3 h-4 bg-purple-900 rounded-tr-full border-t border-r border-fuchsia-400 rotate-12" />
            </div>

            {/* Purple Devil Face */}
            <div className="w-full h-full rounded-full bg-gradient-to-tr from-purple-800 via-purple-600 to-fuchsia-500 shadow-[inset_-3px_-4px_10px_rgba(88,28,135,0.7),0_8px_20px_rgba(168,85,247,0.5)] flex flex-col items-center justify-center relative border-2 border-fuchsia-300">
              {/* Slanted Eyes */}
              <div className="flex items-center justify-between w-[64%] mb-1 px-1">
                <div className="w-3 h-2 bg-amber-300 rounded-full border border-purple-950 flex items-center justify-center rotate-12">
                  <div className="w-1.5 h-1.5 rounded-full bg-black" />
                </div>
                <div className="w-3 h-2 bg-amber-300 rounded-full border border-purple-950 flex items-center justify-center -rotate-12">
                  <div className="w-1.5 h-1.5 rounded-full bg-black" />
                </div>
              </div>

              {/* Wicked Grin with Tiny Fangs */}
              <div className="w-[50%] h-[20%] bg-[#1a052e] rounded-b-full border-t border-fuchsia-300 flex justify-between px-1 relative">
                <div className="w-1 h-1.5 bg-white rounded-b-sm" />
                <div className="w-1 h-1.5 bg-white rounded-b-sm" />
              </div>
            </div>
          </motion.div>
        );

      default:
        return (
          <motion.div
            className="w-full h-full flex items-center justify-center text-4xl"
            animate={{ scale: [1, 1.15, 1] }}
            transition={{ repeat: Infinity, duration: 1 }}
          >
            {emoji.emojiChar}
          </motion.div>
        );
    }
  };

  return (
    <div
      onClick={onClick}
      className={`relative inline-flex items-center justify-center ${containerSize} ${
        onClick ? 'cursor-pointer active:scale-95 transition-transform' : ''
      } ${className}`}
    >
      {renderAnimationContent()}
    </div>
  );
};
