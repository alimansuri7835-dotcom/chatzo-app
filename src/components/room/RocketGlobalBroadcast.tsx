import React from 'react';
import { useApp } from '../../context/AppContext';
import { Rocket, Gem, ArrowRight, CheckCircle2, X, Crown } from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

export const RocketGlobalBroadcast: React.FC = () => {
  const {
    activeRocketEvent,
    activeRoom,
    rooms,
    enterRoom,
    claimRocketDiamonds,
    dismissRocketEvent,
    user,
  } = useApp();

  if (!activeRocketEvent) return null;

  const {
    id: eventId,
    launcherName,
    launcherAvatar,
    roomId,
    roomTitle,
    tier,
    tierName,
    coinCost,
    diamondPool,
    diamondsPerUser,
    claimedUserIds = [],
  } = activeRocketEvent;

  const isInThisRoom = activeRoom?.id === roomId;
  const hasClaimed = claimedUserIds.includes(user.id);

  // Lakh display label
  const lakhLabel =
    coinCost >= 5000000
      ? '50 LAKH MEGA'
      : coinCost >= 2500000
      ? '25 LAKH'
      : coinCost >= 1000000
      ? '10 LAKH'
      : coinCost >= 500000
      ? '5 LAKH'
      : '2 LAKH';

  const handleEnterAndClaim = (e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.playClick();

    // 1. Enter the launching room if not already inside
    const targetRoom = rooms.find((r) => r.id === roomId) || rooms[0];
    if (targetRoom && (!activeRoom || activeRoom.id !== roomId)) {
      enterRoom(targetRoom);
    }

    // 2. Claim reward diamonds!
    if (!hasClaimed) {
      setTimeout(() => {
        claimRocketDiamonds(eventId);
      }, 400);
    }
  };

  return (
    <div
      onClick={handleEnterAndClaim}
      className="fixed top-2.5 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-50 max-w-lg pointer-events-auto cursor-pointer animate-in slide-in-from-top duration-300"
    >
      <div className="rounded-2xl p-[1.5px] bg-gradient-to-r from-amber-400 via-rose-500 via-[#6366F1] to-cyan-400 shadow-[0_12px_32px_rgba(15,23,42,0.18)] hover:scale-[1.01] transition-transform">
        <div className="px-3 py-2 rounded-[14px] bg-white/95 backdrop-blur-md flex items-center justify-between space-x-2">
          {/* Top Sender & Rocket info */}
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="relative shrink-0 pt-1">
              <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 z-20">
                <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-400 filter drop-shadow-[0_1px_2px_rgba(245,158,11,0.5)] animate-bounce" />
              </div>
              <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-amber-400 shadow-sm">
                <img
                  src={launcherAvatar}
                  alt={launcherName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="absolute -bottom-1 -right-1 text-xs">🚀</span>
            </div>

            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="text-[9px] px-1 py-0.2 rounded bg-amber-50 text-[#D97706] font-black border border-amber-200 uppercase tracking-tight flex items-center space-x-0.5">
                  <Crown className="w-2.5 h-2.5 text-amber-500 fill-amber-400" />
                  <span>TOP SENDER</span>
                </span>
                <span className="text-xs font-black text-[#0F172A] truncate max-w-[90px] sm:max-w-[120px]">
                  {launcherName}
                </span>
                <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-indigo-50 text-[#6366F1] font-black border border-indigo-200 uppercase tracking-wider">
                  {lakhLabel}
                </span>
              </div>
              <div className="text-[10.5px] text-[#64748B] truncate flex items-center space-x-1">
                <span className="text-[#6366F1] font-bold">{tierName}</span>
                <span className="text-[#94A3B8]">• Broad:</span>
                <span className="text-[#0F172A] font-semibold truncate max-w-[85px] sm:max-w-[110px]">
                  {roomTitle}
                </span>
              </div>
            </div>
          </div>

          {/* Action button */}
          <div className="flex items-center space-x-1.5 shrink-0">
            {!hasClaimed ? (
              <button
                type="button"
                onClick={handleEnterAndClaim}
                className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-xs flex items-center space-x-1 shrink-0 active:scale-95 transition cursor-pointer shadow-md shadow-indigo-500/25 animate-pulse"
              >
                <Gem className="w-3.5 h-3.5 text-cyan-200" />
                <span>{!isInThisRoom ? 'Join & Claim' : 'Claim'} +{diamondsPerUser.toLocaleString()} 💎</span>
                <ArrowRight className="w-3 h-3 ml-0.5" />
              </button>
            ) : (
              <div className="flex items-center space-x-1 px-2 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-black shrink-0 tabular-nums">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Claimed (+{diamondsPerUser.toLocaleString()} 💎)</span>
              </div>
            )}

            {/* Dismiss button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                dismissRocketEvent();
              }}
              className="p-1 rounded-full text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 transition"
              title="Dismiss Broadcast"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
