import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeftRight, Clock, Heart, X } from 'lucide-react';
import { User } from '../../../types';
import { AvatarWithFrame } from '../../common/AvatarWithFrame';

interface PickMeMutualWaitBannerProps {
  currentUser: User;
  partnerUser: User;
  onDismiss?: () => void;
}

export const PickMeMutualWaitBanner: React.FC<PickMeMutualWaitBannerProps> = ({
  currentUser,
  partnerUser,
  onDismiss,
}) => {
  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: -20, opacity: 0, scale: 0.95 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: -20, opacity: 0, scale: 0.95 }}
        className="w-full max-w-sm mx-auto px-3 py-2.5 my-2 rounded-2xl bg-gradient-to-r from-[#2a0b3f]/95 via-[#18072d]/95 to-[#2a0b3f]/95 border border-pink-500/50 shadow-xl shadow-pink-950/70 backdrop-blur-md relative select-none"
      >
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="absolute top-2 right-2 w-5 h-5 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white flex items-center justify-center transition cursor-pointer"
            title="Dismiss"
          >
            <X className="w-3 h-3" />
          </button>
        )}

        <div className="flex items-center justify-center space-x-4">
          {/* User 1 */}
          <div className="flex flex-col items-center">
            <div className="relative p-0.5 rounded-full bg-gradient-to-tr from-pink-500 to-purple-600 shadow-md">
              <AvatarWithFrame
                avatarUrl={currentUser.avatar}
                name={currentUser.name}
                frameId={currentUser.avatarFrame}
                badgeId={currentUser.equippedBadge}
                size="xs"
                showBadge={false}
              />
              <span className="absolute -bottom-1 -right-1 text-[9px] bg-pink-600 rounded-full px-1 text-white">
                {currentUser.gender === 'female' ? '♀' : '♂'}
              </span>
            </div>
            <span className="text-[10px] font-black text-white mt-1 max-w-[60px] truncate">
              {currentUser.name}
            </span>
            <span className="text-[8px] font-bold text-pink-300 px-1.5 py-0.2 rounded-full bg-pink-950/80 border border-pink-500/40 mt-0.5">
              Picked {partnerUser.name}
            </span>
          </div>

          {/* Interlocking Arrow / Heart Icon */}
          <div className="flex flex-col items-center justify-center">
            <div className="w-8 h-8 rounded-full bg-pink-600/40 border border-pink-400/60 flex items-center justify-center text-pink-300 shadow-md animate-pulse">
              <ArrowLeftRight className="w-4 h-4 stroke-[2.5]" />
            </div>
            <span className="text-[8px] font-black text-amber-300 mt-1 uppercase tracking-tight">
              Mutual Pick
            </span>
          </div>

          {/* User 2 (Partner) */}
          <div className="flex flex-col items-center">
            <div className="relative p-0.5 rounded-full bg-gradient-to-tr from-pink-500 to-purple-600 shadow-md">
              <AvatarWithFrame
                avatarUrl={partnerUser.avatar}
                name={partnerUser.name}
                frameId={partnerUser.avatarFrame}
                badgeId={partnerUser.equippedBadge}
                size="xs"
                showBadge={false}
              />
              <span className="absolute -bottom-1 -right-1 text-[9px] bg-pink-600 rounded-full px-1 text-white">
                {partnerUser.gender === 'female' ? '♀' : '♂'}
              </span>
            </div>
            <span className="text-[10px] font-black text-white mt-1 max-w-[60px] truncate">
              {partnerUser.name}
            </span>
            <span className="text-[8px] font-bold text-pink-300 px-1.5 py-0.2 rounded-full bg-pink-950/80 border border-pink-500/40 mt-0.5">
              Picked {currentUser.name}
            </span>
          </div>
        </div>

        {/* Status Notification Pill (Matching Reference Panel 5) */}
        <div className="mt-2.5 flex items-center justify-center">
          <div className="px-3 py-1 rounded-full bg-gradient-to-r from-purple-900/80 via-indigo-900/80 to-purple-900/80 border border-purple-400/40 text-[10px] font-black text-white flex items-center space-x-1.5 shadow-sm animate-pulse">
            <Clock className="w-3 h-3 text-amber-300" />
            <span>Waiting for Host to Announce...</span>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
