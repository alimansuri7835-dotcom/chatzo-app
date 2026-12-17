import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { Rocket, ChevronRight, X, Flame, Crown } from 'lucide-react';

export const GlobalRocketNotificationBanner: React.FC = () => {
  const {
    globalRocketNotifications,
    dismissGlobalRocketNotification,
    enterRoom,
    rooms,
  } = useApp();

  if (globalRocketNotifications.length === 0) return null;

  const currentNotif = globalRocketNotifications[0];

  const handleTap = () => {
    soundEngine.playClick();
    const targetRoom = rooms.find((r) => r.id === currentNotif.roomId) || rooms[0];
    if (targetRoom) {
      enterRoom(targetRoom);
    }
  };

  return (
    <div className="w-full mb-3 px-1">
      <motion.div
        initial={{ y: -20, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: -20, opacity: 0 }}
        onClick={handleTap}
        className="relative w-full rounded-2xl border border-indigo-200 p-2.5 shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex items-center justify-between cursor-pointer group hover:border-[#6366F1] transition"
        style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
      >
        <div className="flex items-center space-x-2.5 min-w-0 z-10">
          {/* Avatar with pulsing halo & crown */}
          <div className="relative shrink-0 pt-1">
            <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-20">
              <Crown className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B] animate-bounce" />
            </div>
            <div className="w-9 h-9 rounded-full p-0.5 bg-gradient-to-tr from-[#F59E0B] via-[#6366F1] to-[#8B5CF6] shadow-sm">
              <img
                src={currentNotif.gifterAvatar}
                alt={currentNotif.gifterName}
                className="w-full h-full rounded-full object-cover"
              />
            </div>
            <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-white border border-amber-300 flex items-center justify-center shadow-xs">
              <Rocket className="w-2.5 h-2.5 text-[#6366F1] animate-pulse" />
            </div>
          </div>

          {/* Ticker message */}
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 flex items-center space-x-1">
                <Crown className="w-2.5 h-2.5 text-[#F59E0B] fill-[#F59E0B]" />
                <span>TOP SENDER ROCKET</span>
              </span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-50 text-[#0284C7] border border-sky-200 font-bold tabular-nums">
                💎 {currentNotif.coinValue.toLocaleString()}
              </span>
            </div>

            <p className="text-xs font-black text-[#0F172A] truncate">
              <span className="text-[#6366F1] font-extrabold">{currentNotif.gifterName}</span> launched a{' '}
              <span className="text-sky-600 font-extrabold">{currentNotif.rocketTierName}</span> in{' '}
              <span className="text-amber-700 underline font-extrabold">{currentNotif.roomName}</span>!
            </p>
          </div>
        </div>

        {/* Action Button & Dismiss */}
        <div className="flex items-center space-x-1.5 shrink-0 ml-2 z-10">
          <div className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] group-hover:brightness-105 text-white font-black text-[10px] flex items-center space-x-0.5 shadow-sm transition">
            <span>ENTER</span>
            <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition" />
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              dismissGlobalRocketNotification(currentNotif.id);
            }}
            className="p-1 rounded-full text-[#64748B] hover:text-[#0F172A] hover:bg-white/60 transition cursor-pointer"
            title="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </motion.div>
    </div>
  );
};
