import React from 'react';
import { motion } from 'framer-motion';
import { Check, Heart, Sparkles } from 'lucide-react';
import { User, PickMeHeartTier } from '../../../types';
import { soundEngine } from '../../../utils/soundEffects';

interface PickMeSeatBadgeProps {
  isPickMeMode: boolean;
  currentUser: User;
  targetUser: User;
  isCurrentUser: boolean;
  isTargetPickedByMe: boolean;
  isMatched: boolean;
  matchedTier?: PickMeHeartTier;
  onPick: (targetUser: User) => void;
  onCancelPick?: (targetUser: User) => void;
  genderRuleEnabled?: boolean;
}

export const PickMeSeatBadge: React.FC<PickMeSeatBadgeProps> = ({
  isPickMeMode,
  currentUser,
  targetUser,
  isCurrentUser,
  isTargetPickedByMe,
  isMatched,
  matchedTier = 'luxury_pink',
  onPick,
  onCancelPick,
  genderRuleEnabled = true,
}) => {
  // If user is matched, display the PickMe Match badge (Panel 8 & 10)
  if (isMatched) {
    const isBlue = matchedTier === 'blue' || matchedTier === 'premium_blue';
    const isPurple = matchedTier === 'purple';

    return (
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className={`mt-0.5 px-2 py-0.5 rounded-full border text-[7.5px] font-black uppercase flex items-center space-x-1 shadow-sm whitespace-nowrap z-25 ${
          isBlue
            ? 'bg-cyan-50 border-cyan-300 text-cyan-700'
            : isPurple
            ? 'bg-violet-50 border-violet-300 text-violet-700'
            : 'bg-pink-50 border-pink-300 text-pink-600 animate-pulse'
        }`}
      >
        <Heart className="w-2 h-2 fill-current" />
        <span>PickMe Match</span>
      </motion.div>
    );
  }

  // If PickMe Mode is not on, nothing to render
  if (!isPickMeMode) return null;

  // Cannot pick yourself
  if (isCurrentUser) return null;

  // Gender Rule verification:
  // Male can only pick Female, Female can only pick Male
  if (genderRuleEnabled) {
    const currentGender = currentUser.gender || 'male';
    const targetGender = targetUser.gender || 'female';

    if (currentGender === 'male' && targetGender !== 'female') {
      return null;
    }
    if (currentGender === 'female' && targetGender !== 'male') {
      return null;
    }
  }

  // Already Picked state: (Section 3: Display below Neha: ✓ Picked)
  if (isTargetPickedByMe) {
    return (
      <motion.button
        type="button"
        initial={{ scale: 0.85 }}
        animate={{ scale: 1 }}
        whileTap={{ scale: 0.9 }}
        onClick={(e) => {
          e.stopPropagation();
          soundEngine.playClick();
          if (onCancelPick) {
            onCancelPick(targetUser);
          }
        }}
        className="mt-0.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 border border-emerald-200 text-[8px] font-black text-white flex items-center space-x-1 shadow-sm cursor-pointer active:scale-95 transition z-25"
        title="✓ You picked this user (Click to unpick or change)"
      >
        <Check className="w-2.5 h-2.5 stroke-[3]" />
        <span>Picked</span>
      </motion.button>
    );
  }

  // Normal Glowing Pick Button (Section 2: Neon pink/purple glowing button)
  return (
    <motion.button
      type="button"
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.9 }}
      onClick={(e) => {
        e.stopPropagation();
        soundEngine.playClick();
        onPick(targetUser);
      }}
      className="mt-0.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-[#6366F1] hover:brightness-110 border border-pink-200 text-[8px] font-black text-white flex items-center space-x-1 shadow-sm cursor-pointer active:scale-95 transition animate-pulse z-25"
      title={`Send Pick to ${targetUser.name}`}
    >
      <Heart className="w-2 h-2 fill-white text-white" />
      <span>Pick</span>
    </motion.button>
  );
};

export const GenderIndicator: React.FC<{ gender?: 'male' | 'female' | 'other' }> = ({ gender }) => {
  if (gender === 'female') {
    return (
      <span className="text-[9px] text-pink-500 font-bold ml-0.5 inline-block" title="Female">
        ♀
      </span>
    );
  }
  if (gender === 'male') {
    return (
      <span className="text-[9px] text-sky-600 font-bold ml-0.5 inline-block" title="Male">
        ♂
      </span>
    );
  }
  return null;
};
