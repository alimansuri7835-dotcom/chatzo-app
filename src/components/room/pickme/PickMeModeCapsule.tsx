import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, X } from 'lucide-react';
import { soundEngine } from '../../../utils/soundEffects';

interface PickMeModeCapsuleProps {
  isOpen: boolean;
  onClose: () => void;
  pickedCount?: number;
}

export const PickMeModeCapsule: React.FC<PickMeModeCapsuleProps> = ({
  isOpen,
  onClose,
  pickedCount = 0,
}) => {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 20, opacity: 0, scale: 0.9 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 20, opacity: 0, scale: 0.9 }}
        className="w-full max-w-xs mx-auto px-4 py-2 my-1 rounded-full bg-gradient-to-r from-pink-600/90 via-purple-700/90 to-pink-600/90 border border-pink-300/60 shadow-lg shadow-pink-950/80 backdrop-blur-md flex items-center justify-between text-white select-none z-30"
      >
        <div className="flex items-center space-x-2">
          <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center animate-pulse">
            <Heart className="w-3.5 h-3.5 fill-white text-white" />
          </div>
          <div>
            <h5 className="text-[11px] font-black leading-tight flex items-center space-x-1">
              <span>PickMe Mode On</span>
              {pickedCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-white text-pink-700 text-[8px] font-black">
                  {pickedCount} Picked
                </span>
              )}
            </h5>
            <p className="text-[9px] text-pink-200/90 font-medium">
              Tap on a user to send Pick
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition active:scale-95 cursor-pointer shrink-0"
          title="Exit PickMe Mode"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </motion.div>
    </AnimatePresence>
  );
};
