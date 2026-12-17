import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AnimatedEmojiItem, User } from '../../types';
import { BigAnimatedEmoji } from './BigAnimatedEmoji';
import { soundEngine } from '../../utils/soundEffects';

export interface FloatingEmojiEvent {
  id: string;
  emoji: AnimatedEmojiItem;
  sender: {
    id: string;
    name: string;
    avatar: string;
    vipTier?: string;
  };
}

interface BigEmojiFloatOverlayProps {
  currentEvent: FloatingEmojiEvent | null;
  onComplete: () => void;
}

export const BigEmojiFloatOverlay: React.FC<BigEmojiFloatOverlayProps> = ({
  currentEvent,
  onComplete,
}) => {
  useEffect(() => {
    if (currentEvent) {
      soundEngine.playEmojiSound(currentEvent.emoji.soundType || 'pop');
      const timer = setTimeout(() => {
        onComplete();
      }, 2600);
      return () => clearTimeout(timer);
    }
  }, [currentEvent, onComplete]);

  if (!currentEvent) return null;

  return (
    <div className="fixed inset-0 z-40 pointer-events-none flex flex-col items-center justify-center">
      <AnimatePresence>
        <motion.div
          key={currentEvent.id}
          initial={{ opacity: 0, scale: 0.3, y: 120 }}
          animate={{
            opacity: [0, 1, 1, 0.95, 0],
            scale: [0.3, 1.25, 1.05, 1, 0.85],
            y: [120, 0, -40, -90, -140],
          }}
          transition={{
            duration: 2.5,
            times: [0, 0.2, 0.45, 0.8, 1],
            ease: 'easeOut',
          }}
          className="flex flex-col items-center justify-center"
        >
          {/* Center User DP Avatar with Animated Emoji Overlaid */}
          <div className="relative flex flex-col items-center justify-center">
            {/* Glowing Aura Ring */}
            <motion.div
              className="absolute -inset-10 rounded-full bg-gradient-to-tr from-amber-400/50 via-pink-500/50 to-purple-500/50 blur-2xl pointer-events-none"
              animate={{ rotate: 360, scale: [1, 1.25, 1] }}
              transition={{ repeat: Infinity, duration: 2.5, ease: 'linear' }}
            />

            {/* User Center DP Avatar with animated glowing border */}
            <div className="relative w-32 h-32 rounded-full p-1 bg-gradient-to-tr from-pink-500 via-purple-500 to-amber-400 shadow-[0_0_35px_rgba(236,72,153,0.9)] overflow-hidden">
              <img
                src={currentEvent.sender.avatar}
                alt={currentEvent.sender.name}
                className="w-full h-full rounded-full object-cover"
              />

              {/* Big Animated Emoji right on Center of DP */}
              <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px] rounded-full flex items-center justify-center">
                <div className="filter drop-shadow-[0_0_20px_rgba(255,255,255,0.95)]">
                  <BigAnimatedEmoji emoji={currentEvent.emoji} size="xl" isFloating />
                </div>
              </div>
            </div>

            {/* Floating Star / Sparkle Particles */}
            <motion.span
              className="absolute -top-3 -left-3 text-2xl"
              animate={{ y: [-4, -18], opacity: [1, 0], scale: [0.8, 1.4] }}
              transition={{ duration: 1.2, repeat: Infinity }}
            >
              ✨
            </motion.span>
            <motion.span
              className="absolute -top-4 right-1 text-2xl"
              animate={{ y: [-4, -20], opacity: [1, 0], scale: [0.8, 1.4] }}
              transition={{ duration: 1.3, repeat: Infinity, delay: 0.2 }}
            >
              💖
            </motion.span>
            <motion.span
              className="absolute bottom-1 -right-4 text-2xl"
              animate={{ y: [0, -16], opacity: [1, 0], scale: [0.8, 1.4] }}
              transition={{ duration: 1.4, repeat: Infinity, delay: 0.3 }}
            >
              🌟
            </motion.span>
          </div>

          {/* Sender Pill Card */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 px-3.5 py-1.5 rounded-full bg-black/75 border border-purple-400/40 backdrop-blur-xl shadow-2xl flex items-center space-x-2"
          >
            <img
              src={currentEvent.sender.avatar}
              alt={currentEvent.sender.name}
              className="w-5 h-5 rounded-full object-cover border border-amber-300"
            />
            <span className="text-xs font-black text-amber-200">
              {currentEvent.sender.name}
            </span>
            <span className="text-[11px] font-bold text-white/90">
              sent {currentEvent.emoji.name}
            </span>
            <span className="px-1.5 py-0.5 rounded-md bg-gradient-to-r from-pink-500 to-purple-500 text-[9px] font-black text-white">
              {currentEvent.emoji.tag || 'BIG EMOJI'}
            </span>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
