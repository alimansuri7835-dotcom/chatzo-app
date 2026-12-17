import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GlobalChestBroadcast } from '../../types';
import { getChestTierConfig } from '../../utils/chestBoxConfig';

interface GlobalChestBroadcastBannerProps {
  broadcast: GlobalChestBroadcast | null;
  currentRoomId?: string | null;
  onEnterAndClaim: (broadcast: GlobalChestBroadcast) => void;
  onDismiss: () => void;
  hasGiftBannerAbove?: boolean;
}

export const GlobalChestBroadcastBanner: React.FC<GlobalChestBroadcastBannerProps> = ({
  broadcast,
  currentRoomId,
  onEnterAndClaim,
  onDismiss,
  hasGiftBannerAbove = false,
}) => {
  // Never render outside a chatroom or inside the source room itself
  const isSourceRoom = Boolean(
    broadcast?.roomId && currentRoomId && broadcast.roomId === currentRoomId
  );
  const visibleBroadcast = !currentRoomId || !broadcast || isSourceRoom ? null : broadcast;
  const tierCfg = visibleBroadcast ? getChestTierConfig(visibleBroadcast.tier) : null;

  useEffect(() => {
    if (!visibleBroadcast) return;
    const timer = setTimeout(() => {
      onDismiss();
    }, 5500);
    return () => clearTimeout(timer);
  }, [visibleBroadcast, onDismiss]);

  const senderDisplay =
    (visibleBroadcast as any)?.senderName ||
    (visibleBroadcast as any)?.ownerName ||
    (visibleBroadcast as any)?.roomTitle ||
    'THE FLORIT';
  const chestLabel = tierCfg?.name || 'Diamond Chest';

  return (
    <div
      className={`fixed left-0 right-0 z-[89] pointer-events-none flex flex-col items-center px-1.5 transition-all duration-300 ${
        hasGiftBannerAbove ? 'top-[76px]' : 'top-[14px]'
      }`}
    >
      <AnimatePresence mode="wait">
        {visibleBroadcast && tierCfg && (
          <motion.div
            key={(visibleBroadcast as any).id || `${visibleBroadcast.roomId}-${visibleBroadcast.tier}`}
            initial={{ x: '105%', opacity: 0, scale: 0.92 }}
            animate={{ x: 0, opacity: 1, scale: 1 }}
            exit={{ x: '-105%', opacity: 0, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 270, damping: 24 }}
            className="pointer-events-none relative w-[min(96vw,380px)] aspect-[616/280] select-none"
          >
            <img
              src="/assets/banners/chest_broadcast_banner.webp"
              alt={chestLabel}
              draggable={false}
              className="pointer-events-none w-full h-full object-contain drop-shadow-[0_6px_18px_rgba(88,28,135,0.55)]"
            />

            {/* Interactive Bar Hitbox (keeps transparent sunburst top/bottom non-blocking) */}
            <div
              onClick={() => onEnterAndClaim(visibleBroadcast)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onEnterAndClaim(visibleBroadcast);
                }
              }}
              aria-label={`${senderDisplay} unlocked ${chestLabel}`}
              className="pointer-events-auto cursor-pointer absolute left-[7%] right-[3%] top-[33%] bottom-[31%] rounded-full"
            />

            {/* Center Announcement Text aligned inside purple frame */}
            <div
              onClick={() => onEnterAndClaim(visibleBroadcast)}
              className="pointer-events-auto cursor-pointer absolute left-[34.2%] top-[37.5%] w-[41.5%] h-[27.5%] flex flex-col items-center justify-center text-center px-1 overflow-hidden"
            >
              <div className="w-full truncate text-[clamp(9.5px,2.8vw,11.5px)] font-extrabold leading-tight tracking-wide text-amber-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                {senderDisplay}
              </div>
              <div className="w-full truncate text-[clamp(8.5px,2.4vw,10.5px)] leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                <span className="text-white font-semibold">unlocked </span>
                <span className="font-extrabold text-amber-300">{chestLabel}</span>
              </div>
              <div className="w-full truncate text-[clamp(8px,2.2vw,9.5px)] font-medium leading-tight text-purple-100/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                and found a surprise gift!
              </div>
            </div>

            {/* Explicit GO > button hitbox */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEnterAndClaim(visibleBroadcast);
              }}
              aria-label="Go to chest room"
              className="pointer-events-auto cursor-pointer absolute left-[76%] top-[36%] w-[21%] h-[30%] rounded-full bg-transparent"
            />
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};