import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { ArrowRight, Gem, X, Flame } from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

export const LuckyBagGlobalBroadcast: React.FC = () => {
  const {
    activeLuckyBagEvent,
    activeRoom,
    rooms,
    enterRoom,
    openClaimLuckyBagModal,
    dismissLuckyBagEvent,
  } = useApp();

  const [timeLeftStr, setTimeLeftStr] = useState<string>('15:00');

  useEffect(() => {
    if (!activeLuckyBagEvent) return;

    const updateTimer = () => {
      const diff = Math.max(0, activeLuckyBagEvent.expiresAt - Date.now());
      if (diff <= 0) {
        dismissLuckyBagEvent();
        return;
      }
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setTimeLeftStr(`${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [activeLuckyBagEvent, dismissLuckyBagEvent]);

  if (!activeLuckyBagEvent) return null;

  const {
    senderName,
    senderAvatar,
    senderVipTier,
    roomId,
    roomTitle,
    totalCoins,
    remainingPackets,
    totalPackets,
  } = activeLuckyBagEvent;

  const isInThisRoom = activeRoom?.id === roomId;

  const handleAction = () => {
    soundEngine.playClick();
    if (!isInThisRoom) {
      // Find room and enter it
      const targetRoom = rooms.find((r) => r.id === roomId) || rooms[0];
      if (targetRoom) {
        enterRoom(targetRoom);
      }
    }
    // Open the claim modal immediately
    openClaimLuckyBagModal(activeLuckyBagEvent);
  };

  return (
    <div
      id="lucky-bag-global-broadcast"
      className="fixed top-14 sm:top-16 inset-x-2 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-50 max-w-lg pointer-events-auto animate-in slide-in-from-top-4 duration-300"
    >
      <div className="relative rounded-2xl p-[1.5px] bg-gradient-to-r from-red-500 via-amber-400 to-rose-600 shadow-2xl shadow-red-950/70 overflow-hidden">
        {/* Shimmer light effect */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full animate-[shimmer_2.5s_infinite]" />

        <div className="relative px-3 py-2 rounded-[14px] bg-gradient-to-r from-[#1f060c] via-[#2a0815] to-[#1a0510] backdrop-blur-xl flex items-center justify-between gap-2">
          {/* Sender & Bag Info */}
          <div className="flex items-center space-x-2.5 min-w-0 flex-1">
            <div className="relative shrink-0">
              <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-amber-400 shadow-md p-0.5 bg-gradient-to-tr from-amber-500 to-red-600">
                <img
                  src={senderAvatar}
                  alt={senderName}
                  className="w-full h-full rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <span className="absolute -bottom-1 -right-1 text-sm drop-shadow animate-bounce">
                🧧
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center space-x-1.5 truncate">
                <span className="text-xs font-black text-white truncate">{senderName}</span>
                {senderVipTier && senderVipTier !== 'none' && (
                  <span className="text-[8px] px-1 py-0.2 rounded font-black bg-amber-500/25 text-amber-300 border border-amber-400/40 shrink-0">
                    {senderVipTier}
                  </span>
                )}
                <span className="text-[9px] px-1.5 py-0.2 rounded-full font-black bg-red-600/70 text-amber-200 border border-red-400/40 shrink-0 flex items-center space-x-0.5">
                  <Flame className="w-2.5 h-2.5 text-amber-300" />
                  <span>LUCKY BAG</span>
                </span>
              </div>

              <div className="text-[11px] text-amber-200/90 truncate flex items-center space-x-1 mt-0.5">
                <div className="flex items-center space-x-0.5 text-sky-300 font-extrabold">
                  <Gem className="w-3 h-3 text-sky-400" />
                  <span>{totalCoins.toLocaleString()}</span>
                </div>
                <span className="text-purple-300/70">in</span>
                <span className="text-white font-bold truncate max-w-[90px] sm:max-w-[120px]">
                  {roomTitle}
                </span>
                <span className="text-amber-400/70 font-bold">•</span>
                <span className="text-red-300 font-bold shrink-0">
                  {remainingPackets}/{totalPackets} left
                </span>
              </div>
            </div>
          </div>

          {/* Action Button & Dismiss */}
          <div className="flex items-center space-x-1 shrink-0">
            <button
              id="lucky-bag-join-grab-btn"
              onClick={handleAction}
              className={`px-3 py-1.5 rounded-xl font-black text-xs flex items-center space-x-1 shadow-lg cursor-pointer active:scale-95 transition-all ${
                isInThisRoom
                  ? 'bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 text-black shadow-amber-500/40 hover:brightness-110'
                  : 'bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 text-white shadow-rose-950/60 hover:brightness-110 ring-1 ring-amber-300/40'
              }`}
            >
              <span className="text-sm">🧧</span>
              <span>{isInThisRoom ? 'Grab Diamonds! 💎' : 'Join & Grab 💎'}</span>
              {!isInThisRoom && <ArrowRight className="w-3 h-3 ml-0.5" />}
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                dismissLuckyBagEvent();
              }}
              className="p-1 rounded-full text-gray-400 hover:text-white hover:bg-white/10 transition"
              title="Close broadcast"
              aria-label="Close lucky bag broadcast"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
