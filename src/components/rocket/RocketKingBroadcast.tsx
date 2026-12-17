import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { Rocket, Sparkles, Crown } from 'lucide-react';

export const RocketKingBroadcast: React.FC = () => {
  const { rocketBroadcast, dismissRocketBroadcast } = useApp();

  useEffect(() => {
    if (!rocketBroadcast) return;
    const timer = setTimeout(() => {
      dismissRocketBroadcast();
    }, 6000);
    return () => clearTimeout(timer);
  }, [rocketBroadcast, dismissRocketBroadcast]);

  if (!rocketBroadcast) return null;

  const { launcherName, launcherAvatar, rocketLevel, pointsAdded, tierName } = rocketBroadcast;

  return (
    <AnimatePresence>
      <div className="fixed top-14 left-0 right-0 z-50 pointer-events-none flex justify-center px-3">
        <motion.div
          initial={{ opacity: 0, y: -25, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ type: 'spring', damping: 20, stiffness: 300 }}
          className="pointer-events-auto relative max-w-md w-full rounded-2xl p-0.5 bg-gradient-to-r from-amber-400 via-[#6366F1] to-cyan-400 shadow-[0_12px_32px_rgba(15,23,42,0.16)] backdrop-blur-md"
        >
          <div className="rounded-[14px] bg-white/95 px-3.5 py-2.5 flex items-center justify-between">
            {/* Left side: Animated Rocket & Sender Avatar */}
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="relative shrink-0">
                <div className="w-10 h-10 rounded-full p-0.5 bg-gradient-to-tr from-amber-400 to-rose-500 shadow-sm">
                  <img
                    src={launcherAvatar}
                    alt={launcherName}
                    className="w-full h-full rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-amber-400 text-white flex items-center justify-center font-black text-[9px] shadow-sm border border-white">
                  <Rocket className="w-3 h-3 text-white fill-white" />
                </div>
              </div>

              <div className="min-w-0">
                <div className="flex items-center space-x-1.5">
                  <span className="px-1.5 py-0.2 rounded bg-amber-50 text-[#D97706] text-[9px] font-black tracking-wider uppercase border border-amber-200 flex items-center space-x-0.5">
                    <Crown className="w-2.5 h-2.5" />
                    <span>ROCKET KING</span>
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-indigo-50 text-[#6366F1] text-[9px] font-extrabold border border-indigo-200">
                    LV.{rocketLevel}
                  </span>
                </div>
                <div className="text-xs font-black text-[#0F172A] truncate">
                  <span className="text-[#D97706]">{launcherName}</span>
                  <span className="text-[#64748B] font-normal ml-1">sent</span>{' '}
                  <span className="text-[#6366F1] font-bold">{tierName}</span>
                </div>
              </div>
            </div>

            {/* Right side: Points badge & Sparkles */}
            <div className="shrink-0 text-right pl-2">
              <div className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 flex items-center space-x-1 shadow-xs">
                <Sparkles className="w-3 h-3 text-amber-500 animate-spin" style={{ animationDuration: '4s' }} />
                <span className="text-[11px] font-black text-[#D97706] tabular-nums">
                  +{pointsAdded.toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
