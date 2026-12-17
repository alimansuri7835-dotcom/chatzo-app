import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Crown, Radio, Sparkles, X, ChevronRight, Volume2 } from 'lucide-react';
import { VipEntranceEvent } from './VipEntranceOverlay';
import { VipBadge, VIP_TIER_CONFIG } from '../common/VipBadge';
import { soundEngine } from '../../utils/soundEffects';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

interface VipGlobalBroadcastProps {
  announcement: VipEntranceEvent | null;
  onJoinRoom: (roomId: string) => void;
  onDismiss: () => void;
}

export const VipGlobalBroadcast: React.FC<VipGlobalBroadcastProps> = ({
  announcement,
  onJoinRoom,
  onDismiss,
}) => {
  if (!announcement) return null;

  const config = VIP_TIER_CONFIG[announcement.tier] || VIP_TIER_CONFIG.gold;

  const handleJoin = () => {
    soundEngine.playClick();
    onJoinRoom(announcement.roomId);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: -60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -60, opacity: 0 }}
        transition={{ type: 'spring', damping: 22, stiffness: 280 }}
        className="fixed top-2 inset-x-2 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[490px] z-50 pointer-events-auto"
      >
        <div
          className={`relative rounded-2xl border-2 p-2.5 text-white shadow-2xl overflow-hidden flex items-center justify-between gap-2.5 backdrop-blur-md ${
            announcement.tier === 'crown'
              ? 'bg-gradient-to-r from-zinc-950 via-amber-950/90 to-zinc-950 border-amber-400/90 shadow-amber-900/60'
              : announcement.tier === 'diamond'
              ? 'bg-gradient-to-r from-purple-950 via-fuchsia-950/90 to-indigo-950 border-fuchsia-300 shadow-fuchsia-950/70'
              : announcement.tier === 'platinum'
              ? 'bg-gradient-to-r from-slate-950 via-cyan-950/90 to-blue-950 border-cyan-300 shadow-cyan-950/70'
              : 'bg-gradient-to-r from-[#381604] via-[#78350f] to-[#381604] border-amber-300 shadow-amber-950/80'
          }`}
        >
          {/* Shimmer sweep effect */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full animate-[shimmer_2.5s_infinite] pointer-events-none" />

          {/* Left: User Avatar + Details */}
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="relative shrink-0">
              <div className="w-10 h-10 rounded-full p-[2px] bg-gradient-to-tr from-amber-300 via-yellow-200 to-amber-500 shadow-md">
                <img
                  src={
                    announcement.user.avatar ||
                    DEFAULT_AVATAR_DATA_URI
                  }
                  alt={announcement.user.name}
                  className="w-full h-full rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <span className="absolute -bottom-1 -right-1 text-xs">👑</span>
            </div>

            <div className="min-w-0">
              {/* Top broadcast tag */}
              <div className="flex items-center space-x-1.5 text-[9px] font-black uppercase text-amber-300">
                <Radio className="w-3 h-3 text-red-400 animate-pulse" />
                <span className="tracking-wider">VIP ARRIVAL BROADCAST</span>
                <Sparkles className="w-2.5 h-2.5 text-yellow-300" />
              </div>

              {/* User Name & Metallic Badge */}
              <div className="flex items-center space-x-1.5 mt-0.5 truncate">
                <span className="text-xs font-black text-white truncate max-w-[110px]">
                  {announcement.user.name}
                </span>
                <VipBadge
                  tier={announcement.tier}
                  level={announcement.user.level || 18}
                  vipLevel={announcement.user.vipLevel}
                  size="xs"
                  variant="compact"
                />
              </div>

              {/* Room name */}
              <p className="text-[10px] text-purple-200/90 truncate max-w-[190px]">
                has entered <span className="font-bold text-amber-200">"{announcement.roomTitle}"</span>!
              </p>
            </div>
          </div>

          {/* Right: Join Room Button & Close */}
          <div className="flex items-center space-x-1.5 shrink-0">
            <button
              onClick={handleJoin}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 text-[10px] font-black shrink-0 shadow-lg shadow-amber-500/30 transition active:scale-95 flex items-center space-x-1 cursor-pointer"
            >
              <span>JOIN STAGE</span>
              <ChevronRight className="w-3 h-3 stroke-[3]" />
            </button>

            <button
              onClick={onDismiss}
              className="p-1 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
