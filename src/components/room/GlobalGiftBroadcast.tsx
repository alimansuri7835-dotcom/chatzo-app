import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ManagedGift } from '../../types';

export interface GlobalGiftAnnouncement {
  id: string;
  senderId?: string;
  senderName: string;
  senderAvatar: string;
  senderVipLevel?: number;
  receiverId?: string;
  receiverName: string;
  receiverAvatar?: string;
  gift: ManagedGift;
  combo: number;
  comboPulseKey?: number;
  roomId?: string;
  roomTitle?: string;
  showSenderReceiverName?: boolean;
  timestamp?: number;
}

interface GlobalGiftBroadcastProps {
  announcement: GlobalGiftAnnouncement | null;
  currentRoomId?: string | null;
  onJoinRoom?: (roomId: string) => void;
  onDismiss?: () => void;
}

export const GlobalGiftBroadcast: React.FC<GlobalGiftBroadcastProps> = ({
  announcement,
  currentRoomId,
  onJoinRoom,
  onDismiss,
}) => {
  const [visibleId, setVisibleId] = useState<string | null>(null);

  const isSourceRoom = Boolean(
    announcement?.roomId && currentRoomId && announcement.roomId === currentRoomId
  );
  const visibleAnnouncement = !announcement || isSourceRoom ? null : announcement;

  useEffect(() => {
    if (!visibleAnnouncement) {
      setVisibleId(null);
      return;
    }
    setVisibleId(visibleAnnouncement.id);

    const timer = setTimeout(() => {
      setVisibleId(null);
      onDismiss?.();
    }, 4500);

    return () => clearTimeout(timer);
  }, [
    visibleAnnouncement?.id,
    visibleAnnouncement?.combo,
    visibleAnnouncement?.comboPulseKey,
    onDismiss,
  ]);

  const showBanner = Boolean(visibleAnnouncement && visibleId === visibleAnnouncement.id);
  const canJoin = Boolean(
    visibleAnnouncement?.roomId &&
      currentRoomId &&
      visibleAnnouncement.roomId !== currentRoomId &&
      onJoinRoom
  );

  return (
    <div className="fixed top-[26px] left-0 right-0 z-[90] pointer-events-none flex flex-col items-center px-1">
      <AnimatePresence mode="wait">
        {showBanner && visibleAnnouncement && (
          <motion.div
            key={visibleAnnouncement.id}
            initial={{ x: '105%', opacity: 0, scale: 0.92 }}
            animate={{ x: 0, opacity: 1, scale: 1 }}
            exit={{ x: '-105%', opacity: 0, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            className="pointer-events-none relative w-[min(98vw,400px)] aspect-[640/204] select-none"
          >
            <img
              src="/assets/banners/gift_broadcast_banner.webp"
              alt={`${visibleAnnouncement.senderName} sent ${visibleAnnouncement.receiverName}`}
              draggable={false}
              className="pointer-events-none w-full h-full object-contain drop-shadow-[0_6px_18px_rgba(88,28,135,0.55)]"
            />

            {/* Interactive bar hitbox */}
            <div
              onClick={() => {
                if (canJoin && visibleAnnouncement.roomId) {
                  onJoinRoom?.(visibleAnnouncement.roomId);
                }
              }}
              className={`pointer-events-auto absolute left-[12%] right-[11%] top-[24%] bottom-[28%] rounded-full ${
                canJoin ? 'cursor-pointer' : ''
              }`}
            />

            {/* Left Circular Gold Avatar Frame Overlay */}
            <div className="pointer-events-none absolute left-[20.78%] top-[44.85%] -translate-x-1/2 -translate-y-1/2 w-[6.6%] aspect-square rounded-full overflow-hidden bg-purple-950">
              <img
                src={
                  visibleAnnouncement.senderAvatar ||
                  'https://ui-avatars.com/api/?name=Chatzo&background=581c87&color=fff'
                }
                alt={visibleAnnouncement.senderName}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Center Dynamic Text: "{Sender} sent {Receiver}" */}
            <div className="pointer-events-none absolute left-[26.3%] top-[33.3%] w-[32.2%] h-[22.1%] flex items-center px-1 overflow-hidden">
              <div className="w-full truncate text-[clamp(10px,2.8vw,13px)] leading-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                <span className="font-extrabold text-white tracking-wide">
                  {visibleAnnouncement.senderName}
                </span>{' '}
                <span className="font-semibold text-amber-300">sent</span>{' '}
                <span className="font-bold text-amber-200">{visibleAnnouncement.receiverName}</span>
              </div>
            </div>

            {/* Right Shield Combo Counter: x{combo} */}
            <motion.div
              key={`${visibleAnnouncement.id}-${visibleAnnouncement.combo}-${visibleAnnouncement.comboPulseKey || 0}`}
              initial={{ scale: 1.45, rotate: -6 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 16 }}
              className="pointer-events-none absolute left-[81.72%] top-[44.1%] -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
            >
              <span
                className="font-black italic text-[clamp(14px,4.1vw,19px)] leading-none tracking-tighter bg-gradient-to-b from-yellow-100 via-amber-300 to-orange-400 bg-clip-text text-transparent"
                style={{
                  WebkitTextStroke: '0.8px #581c87',
                  filter: 'drop-shadow(0 1px 3px rgba(59,7,100,0.95))',
                }}
              >
                x{visibleAnnouncement.combo || 1}
              </span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};