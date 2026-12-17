import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Heart, Flame, ThumbsUp, PartyPopper, Smile, Star, Rocket, Gem, ChevronDown, ChevronUp, Zap } from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

export interface TransientFloatingReaction {
  id: string;
  emoji: string;
  label: string;
  soundType?: string;
  senderName?: string;
  senderAvatar?: string;
  startX: number; // percentage (10% to 90%)
  swayDistance: number; // px horizontal sway (-35 to +35)
  scale: number; // 0.85 to 1.35
  rotate: number; // -20 to 20
  duration: number; // 2.2 to 3.0s
  glowColor: string;
}

export interface QuickReactionItemDef {
  id: string;
  emoji: string;
  label: string;
  sound: string;
  glow: string;
  badgeColor?: string;
}

export const DEFAULT_QUICK_REACTIONS: QuickReactionItemDef[] = [
  { id: 'heart', emoji: '❤️', label: 'Love', sound: 'heart', glow: 'rgba(244,63,94,0.85)', badgeColor: 'bg-rose-500' },
  { id: 'thumbsup', emoji: '👍', label: 'Like', sound: 'pop', glow: 'rgba(234,179,8,0.85)', badgeColor: 'bg-amber-500' },
  { id: 'fire', emoji: '🔥', label: 'Fire', sound: 'fire', glow: 'rgba(249,115,22,0.85)', badgeColor: 'bg-orange-500' },
  { id: 'clap', emoji: '👏', label: 'Clap', sound: 'cheer', glow: 'rgba(168,85,247,0.85)', badgeColor: 'bg-purple-500' },
  { id: 'party', emoji: '🎉', label: 'Party', sound: 'party', glow: 'rgba(236,72,153,0.85)', badgeColor: 'bg-pink-500' },
  { id: 'laugh', emoji: '😂', label: 'Laugh', sound: 'laugh', glow: 'rgba(250,204,21,0.85)', badgeColor: 'bg-yellow-500' },
  { id: 'star', emoji: '🌟', label: 'Star', sound: 'sparkle', glow: 'rgba(56,189,248,0.85)', badgeColor: 'bg-cyan-500' },
  { id: 'rocket', emoji: '🚀', label: 'Rocket', sound: 'rocket', glow: 'rgba(147,51,234,0.85)', badgeColor: 'bg-indigo-500' },
  { id: 'diamond', emoji: '💎', label: 'Gem', sound: 'bell', glow: 'rgba(34,211,238,0.85)', badgeColor: 'bg-teal-500' },
];

/**
 * Layer overlaid directly over the stage seats that animates floating emojis floating upwards
 */
interface StageFloatingReactionsLayerProps {
  reactions: TransientFloatingReaction[];
  onRemoveReaction: (id: string) => void;
}

export const StageFloatingReactionsLayer: React.FC<StageFloatingReactionsLayerProps> = ({
  reactions,
  onRemoveReaction,
}) => {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-25">
      <AnimatePresence>
        {reactions.map((r) => (
          <motion.div
            key={r.id}
            initial={{
              opacity: 0,
              scale: 0.25,
              y: 20,
              x: 0,
              rotate: 0,
            }}
            animate={{
              opacity: [0, 1, 1, 0.85, 0],
              scale: [0.25, r.scale * 1.35, r.scale, r.scale * 0.95, r.scale * 0.75],
              y: [20, -60, -140, -220, -320],
              x: [0, r.swayDistance, -r.swayDistance * 0.7, r.swayDistance * 0.4, 0],
              rotate: [0, r.rotate, -r.rotate * 0.6, r.rotate * 0.4, 0],
            }}
            exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.2 } }}
            transition={{
              duration: r.duration,
              times: [0, 0.15, 0.45, 0.8, 1],
              ease: 'easeOut',
            }}
            onAnimationComplete={() => onRemoveReaction(r.id)}
            style={{
              position: 'absolute',
              bottom: '10px',
              left: `${r.startX}%`,
            }}
            className="flex flex-col items-center select-none"
          >
            {/* Ambient Glowing Aura */}
            <div
              className="absolute -inset-2 rounded-full blur-md opacity-60 pointer-events-none animate-pulse"
              style={{ backgroundColor: r.glowColor }}
            />

            {/* Floating Emoji Graphic */}
            <div
              className="relative text-3xl sm:text-4xl filter transform transition-transform"
              style={{
                filter: `drop-shadow(0 0 10px ${r.glowColor}) drop-shadow(0 4px 8px rgba(0,0,0,0.8))`,
              }}
            >
              {r.emoji}
            </div>

            {/* Sender DP Badge if provided */}
            {r.senderAvatar && (
              <div className="mt-0.5 flex items-center space-x-0.5 bg-black/70 backdrop-blur-xs px-1.5 py-0.5 rounded-full border border-white/20 shadow-md transform scale-80">
                <img
                  src={r.senderAvatar}
                  alt={r.senderName || 'User'}
                  className="w-3.5 h-3.5 rounded-full object-cover"
                />
                {r.senderName && (
                  <span className="text-[7.5px] font-bold text-white max-w-[45px] truncate">
                    {r.senderName}
                  </span>
                )}
              </div>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

/**
 * Floating 'Quick Reaction' Bar docked inside the PartyRoom
 * Allows users to tap emojis that float up over the stage in real-time
 */
interface QuickReactionFloatingBarProps {
  onSendReaction: (reaction: QuickReactionItemDef) => void;
  currentUserId?: string;
  userName?: string;
  userAvatar?: string;
}

export const QuickReactionFloatingBar: React.FC<QuickReactionFloatingBarProps> = ({
  onSendReaction,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [activeComboEmoji, setActiveComboEmoji] = useState<string | null>(null);
  const [comboCount, setComboCount] = useState<number>(0);
  const comboTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleTap = (reaction: QuickReactionItemDef) => {
    // Play audio effect
    soundEngine.playEmojiSound(reaction.sound || 'pop');

    // Trigger parent callback to create transient floating reaction
    onSendReaction(reaction);

    // Track combo burst multiplier for rapid tapping
    if (activeComboEmoji === reaction.emoji) {
      setComboCount((prev) => prev + 1);
    } else {
      setActiveComboEmoji(reaction.emoji);
      setComboCount(1);
    }

    if (comboTimerRef.current) clearTimeout(comboTimerRef.current);
    comboTimerRef.current = setTimeout(() => {
      setActiveComboEmoji(null);
      setComboCount(0);
    }, 1400);
  };

  useEffect(() => {
    return () => {
      if (comboTimerRef.current) clearTimeout(comboTimerRef.current);
    };
  }, []);

  return (
    <div className="relative z-30 flex items-center justify-end select-none">
      {/* Combo Multiplier Bubble Indicator */}
      <AnimatePresence>
        {activeComboEmoji && comboCount > 1 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.4, y: 10 }}
            animate={{
              opacity: 1,
              scale: [1, 1.35, 1.15],
              y: -14,
            }}
            exit={{ opacity: 0, scale: 0.6, y: -24, transition: { duration: 0.25 } }}
            className="absolute -top-7 right-6 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-amber-400 text-white text-[10px] font-black shadow-lg shadow-pink-950/80 border border-white/40 flex items-center gap-1 pointer-events-none"
          >
            <span>{activeComboEmoji}</span>
            <span>x{comboCount} Cheer!</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Floating Capsule */}
      <motion.div
        layout
        className="flex items-center rounded-full p-1 bg-[#130728]/85 hover:bg-[#1a0a38]/95 border border-purple-500/30 hover:border-pink-500/50 backdrop-blur-md shadow-xl shadow-purple-950/80 transition"
      >
        {/* Toggle Collapse/Expand Button */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setIsExpanded((prev) => !prev);
          }}
          className="w-8 h-8 rounded-full bg-gradient-to-tr from-pink-600 via-purple-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white flex items-center justify-center shadow-md active:scale-90 transition cursor-pointer shrink-0"
          title={isExpanded ? 'Minimize Quick Reactions' : 'Expand Quick Reactions'}
        >
          {isExpanded ? (
            <ChevronDown className="w-4 h-4 stroke-[2.5]" />
          ) : (
            <Heart className="w-4 h-4 fill-white text-white animate-pulse" />
          )}
        </button>

        {/* Reaction Buttons */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 'auto', opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="flex items-center space-x-1 pl-1.5 pr-1 overflow-hidden"
            >
              {DEFAULT_QUICK_REACTIONS.map((item) => (
                <motion.button
                  key={item.id}
                  type="button"
                  whileHover={{ scale: 1.22, y: -2 }}
                  whileTap={{ scale: 0.8 }}
                  onClick={() => handleTap(item)}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-lg sm:text-xl transition-colors cursor-pointer select-none active:scale-75 relative group"
                  title={`Send floating ${item.label} (${item.emoji})`}
                >
                  <span className="filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] group-hover:scale-110 transition-transform">
                    {item.emoji}
                  </span>
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
