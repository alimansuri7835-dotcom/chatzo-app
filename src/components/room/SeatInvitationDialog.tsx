import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User } from '../../types';
import { soundEngine } from '../../utils/soundEffects';

interface SeatInvitationDialogProps {
  isOpen: boolean;
  inviter: User;
  seatIndex: number;
  invitedUser: User;
  onAccept: () => void;
  onReject: () => void;
}

export const SeatInvitationDialog: React.FC<SeatInvitationDialogProps> = ({
  isOpen,
  inviter,
  seatIndex,
  onAccept,
  onReject,
}) => {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Dim Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onReject}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-md select-none"
        />

        {/* Invitation Card */}
        <motion.div
          initial={{ scale: 0.85, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.85, opacity: 0, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 350 }}
          className="relative w-full max-w-[310px] rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.18)] overflow-visible z-10 select-none text-center pt-0 pb-5 px-6"
        >
          {/* Top soft pastel header background */}
          <div className="absolute top-0 inset-x-0 h-28 rounded-t-3xl bg-gradient-to-b from-[#EEF2FF] via-[#F5F3FF] to-white pointer-events-none" />

          {/* Overlapping Round Avatar DP at top center */}
          <div className="relative -top-10 mx-auto w-20 h-20 rounded-full border-4 border-white shadow-lg overflow-hidden bg-[#F1F5F9] z-20">
            <img
              src={inviter.avatar}
              alt={inviter.name}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>

          {/* Inviter Name & Stylized decorations */}
          <div className="relative -mt-6 z-10">
            <h3 className="text-base font-black text-[#0F172A] tracking-tight flex items-center justify-center space-x-1">
              <span>{inviter.name}</span>
            </h3>

            {/* Badges: Gender/Age + Level */}
            <div className="flex items-center justify-center space-x-1.5 mt-1.5">
              {/* Gender + Age Badge */}
              <div className="px-2 py-0.5 rounded-full bg-sky-500 text-white text-[10px] font-black flex items-center space-x-1 shadow-xs tabular-nums">
                <span>{inviter.gender === 'female' ? '♀' : '♂'}</span>
                <span>{inviter.age || 25}</span>
              </div>

              {/* Level Badge */}
              <div className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[10px] font-black flex items-center space-x-1 shadow-xs tabular-nums">
                <span className="text-[9px]">🍷</span>
                <span>Lv.{inviter.level || 13}</span>
              </div>
            </div>

            {/* Invitation Message Text */}
            <p className="text-sm font-semibold text-[#1E293B] mt-4 leading-snug">
              Let&apos;s live chat together!
            </p>

            <p className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
              Invited you to mic Seat NO.{seatIndex + 1}
            </p>

            {/* Action Buttons */}
            <div className="mt-5 space-y-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSuccess();
                  onAccept();
                }}
                className="w-full py-3 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 active:scale-95 text-white font-black text-sm tracking-wide shadow-md shadow-indigo-500/25 transition cursor-pointer"
              >
                Take a seat now
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onReject();
                }}
                className="w-full py-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] transition active:scale-95 cursor-pointer"
              >
                Maybe next time
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
