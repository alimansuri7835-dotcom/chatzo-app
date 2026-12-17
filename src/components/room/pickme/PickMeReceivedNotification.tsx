import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, X, Clock, Heart } from 'lucide-react';
import { User } from '../../../types';
import { AvatarWithFrame } from '../../common/AvatarWithFrame';
import { soundEngine } from '../../../utils/soundEffects';

interface PickMeReceivedNotificationProps {
  senderUser: User | null;
  note?: string;
  onAccept: (senderUser: User) => void;
  onReject: (senderUser: User) => void;
  onIgnore: () => void;
}

export const PickMeReceivedNotification: React.FC<PickMeReceivedNotificationProps> = ({
  senderUser,
  note = 'Come join me! 💕',
  onAccept,
  onReject,
  onIgnore,
}) => {
  if (!senderUser) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-fade-in select-none">
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 25 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.8, opacity: 0, y: 20 }}
          className="relative w-full max-w-xs rounded-3xl p-5 bg-white border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-center text-[#0F172A] overflow-hidden"
        >
          {/* Pastel Top Ambient Strip */}
          <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-r from-[#FDF2F8] via-[#EEF2FF] to-[#F5F3FF] pointer-events-none" />

          {/* Top Close Button */}
          <button
            type="button"
            onClick={onIgnore}
            className="absolute top-3.5 right-3.5 w-7 h-7 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition active:scale-95 cursor-pointer z-20"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Sender Avatar with Animated Floating Hearts Ring */}
          <div className="relative z-10 flex flex-col items-center pt-2">
            <div className="relative p-1 rounded-full bg-gradient-to-tr from-pink-500 via-rose-500 to-indigo-500 shadow-[0_8px_20px_rgba(244,63,94,0.28)] animate-pulse">
              <AvatarWithFrame
                avatarUrl={senderUser.avatar}
                name={senderUser.name}
                frameId={senderUser.avatarFrame}
                badgeId={senderUser.equippedBadge}
                size="lg"
                showBadge={true}
              />
              <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-pink-500 border-2 border-white text-white flex items-center justify-center shadow-sm animate-bounce">
                <Heart className="w-3.5 h-3.5 fill-white" />
              </div>
            </div>

            {/* Notification Title */}
            <h3 className="text-base font-black text-[#0F172A] mt-3">
              {senderUser.name} has picked you! 💕
            </h3>

            {/* Note text */}
            <p className="text-xs text-rose-600 italic font-medium mt-1 px-3 line-clamp-2">
              "{note || 'Come join me! 💕'}"
            </p>

            {/* Level & VIP Badge */}
            <div className="flex items-center space-x-1.5 mt-2">
              <span className="text-[10px] font-bold text-[#64748B]">
                Lv.{senderUser.level || senderUser.chatzoLevel || 20}
              </span>
              {senderUser.vipTier && senderUser.vipTier !== 'none' && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-100 border border-amber-300 text-[#D97706] text-[8px] font-black uppercase shadow-xs">
                  {senderUser.vipTier}
                </span>
              )}
            </div>
          </div>

          {/* Action Buttons: Accept / Reject / Ignore */}
          <div className="grid grid-cols-3 gap-2 mt-5">
            {/* Accept Button */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playSuccess();
                onAccept(senderUser);
              }}
              className="py-2 px-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-105 active:scale-95 transition text-white font-black text-xs flex items-center justify-center space-x-1 shadow-sm cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              <span>Accept</span>
            </button>

            {/* Reject Button */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onReject(senderUser);
              }}
              className="py-2 px-1 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 hover:brightness-105 active:scale-95 transition text-white font-black text-xs flex items-center justify-center space-x-1 shadow-sm cursor-pointer"
            >
              <X className="w-3.5 h-3.5 stroke-[3]" />
              <span>Reject</span>
            </button>

            {/* Ignore Button */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onIgnore();
              }}
              className="py-2 px-1 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] active:scale-95 transition text-[#475569] font-bold text-xs flex items-center justify-center space-x-1 cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Ignore</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
