import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RoomMusicPlayer } from './RoomMusicPlayer';

interface RoomMusicPlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RoomMusicPlayerModal: React.FC<RoomMusicPlayerModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop: Clicking backdrop closes modal without stopping playback */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-900/45 backdrop-blur-md"
        />

        {/* Modal Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="relative w-full max-w-md max-h-[90vh] overflow-y-auto bg-white border border-[#E2E8F0] rounded-3xl p-5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] z-10 no-scrollbar"
        >
          <RoomMusicPlayer onClose={onClose} />
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
