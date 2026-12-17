import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Sparkles, RotateCcw, X, Heart } from 'lucide-react';
import { soundEngine } from '../../../utils/soundEffects';

interface PickMeRightEdgeDrawerProps {
  isPickMeActive: boolean;
  canManage: boolean;
  onAnnounce: () => void;
  onRestart: () => void;
  onCloseActivity: () => void;
}

export const PickMeRightEdgeDrawer: React.FC<PickMeRightEdgeDrawerProps> = ({
  isPickMeActive,
  canManage,
  onAnnounce,
  onRestart,
  onCloseActivity,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);

  if (!isPickMeActive || !canManage) return null;

  return (
    <div className="fixed right-0 top-1/2 -translate-y-1/2 z-40 flex items-center select-none">
      <AnimatePresence mode="wait">
        {isExpanded ? (
          /* Expanded Control Panel */
          <motion.div
            key="expanded"
            initial={{ x: 80, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 80, opacity: 0 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            className="relative bg-white/95 backdrop-blur-md border-y border-l border-pink-200 rounded-l-2xl p-2.5 shadow-[0_10px_30px_rgba(15,23,42,0.18)] flex flex-col space-y-2.5 w-32 text-center"
          >
            {/* Header & Collapse Handle */}
            <div className="flex items-center justify-between pb-1.5 border-b border-[#E2E8F0]">
              <div className="flex items-center space-x-1">
                <Heart className="w-3 h-3 text-rose-500 fill-rose-500 animate-pulse" />
                <span className="text-[10px] font-black text-[#0F172A]">PickMe</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsExpanded(false);
                }}
                className="w-5 h-5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#64748B] cursor-pointer transition active:scale-90"
                title="Collapse Drawer"
              >
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            {/* Exactly Three Buttons: Announce, Restart, Close */}
            <div className="flex flex-col space-y-2">
              {/* Announce Button */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSuccess();
                  onAnnounce();
                }}
                className="w-full py-2 px-1 rounded-xl bg-gradient-to-r from-pink-500 via-rose-500 to-[#6366F1] hover:brightness-105 text-white text-[11px] font-black flex items-center justify-center space-x-1 shadow-sm active:scale-95 transition cursor-pointer animate-pulse"
                title="Announce mutual matches & trigger celebration"
              >
                <Sparkles className="w-3 h-3" />
                <span>Announce</span>
              </button>

              {/* Restart Button */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onRestart();
                }}
                className="w-full py-1.5 px-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-[10.5px] font-black flex items-center justify-center space-x-1 active:scale-95 transition cursor-pointer"
                title="Restart fresh PickMe round"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restart</span>
              </button>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onCloseActivity();
                }}
                className="w-full py-1.5 px-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-[10.5px] font-black flex items-center justify-center space-x-1 active:scale-95 transition cursor-pointer"
                title="End PickMe activity and hide controls"
              >
                <X className="w-3 h-3" />
                <span>Close</span>
              </button>
            </div>
          </motion.div>
        ) : (
          /* Collapsed Arrow Handle */
          <motion.button
            key="collapsed"
            initial={{ x: 20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 20, opacity: 0 }}
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setIsExpanded(true);
            }}
            className="py-3 px-1 rounded-l-xl bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-[0_4px_16px_rgba(244,63,94,0.4)] flex flex-col items-center justify-center space-y-1 cursor-pointer active:scale-95 transition"
            title="Expand PickMe Host Controls"
          >
            <ChevronLeft className="w-4 h-4 animate-pulse" />
            <span className="text-[9px] font-black uppercase tracking-wider [writing-mode:vertical-rl] rotate-180">
              PickMe
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};
