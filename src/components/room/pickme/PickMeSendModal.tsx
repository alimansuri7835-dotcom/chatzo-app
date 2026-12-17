import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, X, Send, Sparkles } from 'lucide-react';
import { User } from '../../../types';
import { AvatarWithFrame } from '../../common/AvatarWithFrame';
import { soundEngine } from '../../../utils/soundEffects';

interface PickMeSendModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUser: User | null;
  onConfirmPick: (targetUser: User, note: string) => void;
  existingNote?: string;
  isAlreadyPicked?: boolean;
}

export const PickMeSendModal: React.FC<PickMeSendModalProps> = ({
  isOpen,
  onClose,
  targetUser,
  onConfirmPick,
  existingNote = 'Come join me! 💕',
  isAlreadyPicked = false,
}) => {
  const [note, setNote] = useState(existingNote);

  if (!isOpen || !targetUser) return null;

  const handleSend = () => {
    soundEngine.playClick();
    onConfirmPick(targetUser, note);
    onClose();
  };

  const pronouns = targetUser.gender === 'female' ? 'She' : 'He';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-fade-in select-none">
        <motion.div
          initial={{ scale: 0.85, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.85, opacity: 0, y: 20 }}
          className="relative w-full max-w-xs rounded-3xl p-5 bg-white border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-center text-[#0F172A] overflow-hidden"
        >
          {/* Top Pastel Ambient Header Strip */}
          <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-r from-[#EEF2FF] via-[#FDF2F8] to-[#F5F3FF] pointer-events-none" />

          {/* Top Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 w-7 h-7 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition active:scale-95 cursor-pointer z-20"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Target User Avatar Hero */}
          <div className="relative z-10 flex flex-col items-center pt-2">
            <div className="relative p-1 rounded-full bg-gradient-to-tr from-pink-500 via-rose-500 to-amber-400 shadow-[0_8px_20px_rgba(244,63,94,0.28)]">
              <AvatarWithFrame
                avatarUrl={targetUser.avatar}
                name={targetUser.name}
                frameId={targetUser.avatarFrame}
                badgeId={targetUser.equippedBadge}
                size="lg"
                showBadge={true}
              />
              <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-pink-600 border-2 border-white text-white flex items-center justify-center text-xs shadow-sm">
                {targetUser.gender === 'female' ? '♀' : '♂'}
              </div>
            </div>

            {/* Name & Badge Row */}
            <div className="flex items-center space-x-1.5 mt-2.5">
              <h3 className="text-base font-black text-[#0F172A]">{targetUser.name}</h3>
              {targetUser.vipTier && targetUser.vipTier !== 'none' && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-100 border border-amber-300 text-[#D97706] text-[9px] font-black uppercase shadow-xs">
                  {targetUser.vipTier}
                </span>
              )}
            </div>

            {/* Level & Region Details */}
            <div className="flex items-center space-x-2 text-[10px] text-[#64748B] mt-0.5">
              <span className="font-bold">Lv.{targetUser.level || targetUser.chatzoLevel || 15}</span>
              <span>•</span>
              <span>{targetUser.state || 'India 🇮🇳'}</span>
            </div>
          </div>

          {/* Question / Prompt Text */}
          <div className="my-3">
            <h4 className="text-sm font-black text-rose-600">
              {isAlreadyPicked
                ? `Update PickMe for ${targetUser.name}?`
                : `Send PickMe to ${targetUser.name}?`}
            </h4>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              {pronouns} will be notified in this room.
            </p>
          </div>

          {/* Quick Note Input Field */}
          <div className="relative mb-4">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 50))}
              placeholder="Add a sweet message..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-hidden focus:border-pink-400"
            />
            <span className="absolute right-2.5 bottom-1.5 text-[8.5px] font-bold text-[#94A3B8]">
              {note.length}/50
            </span>
          </div>

          {/* Send PickMe Action Button */}
          <button
            type="button"
            onClick={handleSend}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] via-pink-500 to-rose-500 hover:brightness-105 active:scale-95 transition text-white font-black text-xs flex items-center justify-center space-x-2 shadow-md cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 fill-white" />
            <span>{isAlreadyPicked ? 'Update PickMe' : 'Send PickMe'}</span>
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
