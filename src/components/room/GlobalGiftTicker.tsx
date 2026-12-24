import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Crown, Gift, Sparkles } from 'lucide-react';
import {
  GlobalGiftFeedRecord,
  subscribeToGlobalGiftFeed,
} from '../../services/globalGiftFeedService';
import { GiftBannerStyle } from '../../services/giftAddStudioService';

interface GlobalGiftTickerProps {
  currentRoomId?: string | null;
  onOpenRoom?: (roomId: string, roomName: string, record: GlobalGiftFeedRecord) => void;
}

const TICKER_STYLE_MAP: Record<
  GiftBannerStyle,
  { container: string; combo: string; iconColor: string }
> = {
  royal_gold: {
    container:
      'from-[#2E1065]/95 via-[#4C1D95]/95 to-[#2E1065]/95 border-amber-300/85 shadow-[0_8px_26px_rgba(245,158,11,0.38)]',
    combo: 'from-amber-200 via-yellow-300 to-amber-500 text-[#2E1065]',
    iconColor: 'text-amber-300',
  },
  cp_neon: {
    container:
      'from-[#3B0764]/95 via-[#831843]/95 to-[#1E1B4B]/95 border-pink-400/85 shadow-[0_8px_26px_rgba(236,72,153,0.42)]',
    combo: 'from-pink-200 via-fuchsia-300 to-cyan-200 text-[#3B0764]',
    iconColor: 'text-pink-300',
  },
  vip_crown: {
    container:
      'from-[#1C1917]/95 via-[#451A03]/95 to-[#2E1065]/95 border-yellow-400/90 shadow-[0_8px_28px_rgba(250,204,21,0.44)]',
    combo: 'from-yellow-100 via-amber-300 to-orange-400 text-[#1C1917]',
    iconColor: 'text-yellow-300',
  },
};

export const GlobalGiftTicker: React.FC<GlobalGiftTickerProps> = ({
  currentRoomId,
  onOpenRoom,
}) => {
  const [activeItem, setActiveItem] = useState<GlobalGiftFeedRecord | null>(null);
  const queueRef = useRef<GlobalGiftFeedRecord[]>([]);
  const timerRef = useRef<number | null>(null);
  const currentRoomIdRef = useRef<string | null>(currentRoomId || null);

  useEffect(() => {
    currentRoomIdRef.current = currentRoomId || null;
  }, [currentRoomId]);

  const showNext = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const next = queueRef.current.shift() || null;
    setActiveItem(next);

    if (next) {
      timerRef.current = window.setTimeout(() => {
        showNext();
      }, 5000);
    }
  };

  useEffect(() => {
    const unsub = subscribeToGlobalGiftFeed((record) => {
      // Skip duplicate pill inside the exact source room (room already shows full overlay)
      if (
        currentRoomIdRef.current &&
        record.roomId &&
        currentRoomIdRef.current === record.roomId
      ) {
        return;
      }

      if (queueRef.current.length >= 8) {
        queueRef.current.shift();
      }
      queueRef.current.push(record);

      setActiveItem((prev) => {
        if (!prev) {
          const first = queueRef.current.shift() || null;
          if (first) {
            if (timerRef.current) window.clearTimeout(timerRef.current);
            timerRef.current = window.setTimeout(() => {
              showNext();
            }, 5000);
          }
          return first;
        }
        return prev;
      });
    });

    return () => {
      unsub();
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const stylePreset =
    TICKER_STYLE_MAP[activeItem?.bannerStyle || 'royal_gold'] ||
    TICKER_STYLE_MAP.royal_gold;

  const canOpenRoom = Boolean(activeItem?.roomId && onOpenRoom);

  return (
    <div className="fixed top-3 left-0 right-0 z-[95] pointer-events-none flex justify-center px-3">
      <AnimatePresence mode="wait">
        {activeItem && (
          <motion.button
            key={activeItem.id || `${activeItem.giftId}-${activeItem.createdAtMs}`}
            type="button"
            initial={{ y: -24, x: '60%', opacity: 0, scale: 0.94 }}
            animate={{ y: 0, x: 0, opacity: 1, scale: 1 }}
            exit={{ x: '-60%', opacity: 0, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            onClick={() => {
              if (canOpenRoom && activeItem.roomId) {
                onOpenRoom?.(activeItem.roomId, activeItem.roomName, activeItem);
              }
            }}
            className={`pointer-events-auto max-w-[min(96vw,440px)] flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r border text-white backdrop-blur-md select-none ${
              stylePreset.container
            } ${canOpenRoom ? 'cursor-pointer active:scale-95 transition' : 'cursor-default'}`}
          >
            {/* Gift HTTPS Icon */}
            <div className="w-7 h-7 rounded-full overflow-hidden bg-black/40 border border-amber-300/60 shrink-0 flex items-center justify-center">
              {activeItem.iconUrl ? (
                <img
                  src={activeItem.iconUrl}
                  alt={activeItem.giftName}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <Gift className={`w-3.5 h-3.5 ${stylePreset.iconColor}`} />
              )}
            </div>

            {/* Text Content */}
            <div className="min-w-0 flex-1 text-left leading-tight">
              <div className="flex items-center gap-1 text-[11px] font-black truncate">
                {activeItem.bannerStyle === 'vip_crown' ? (
                  <Crown className={`w-3 h-3 shrink-0 ${stylePreset.iconColor}`} />
                ) : (
                  <Sparkles className={`w-3 h-3 shrink-0 ${stylePreset.iconColor}`} />
                )}
                <span className="text-amber-100 truncate max-w-[90px]">
                  {activeItem.senderName}
                </span>
                <ArrowRight className="w-2.5 h-2.5 text-amber-300/80 shrink-0" />
                <span className="text-white truncate max-w-[90px]">
                  {activeItem.receiverName}
                </span>
              </div>
              <div className="text-[9.5px] font-semibold text-purple-100/85 truncate">
                {activeItem.giftName}
                {activeItem.roomName ? ` • ${activeItem.roomName}` : ''}
              </div>
            </div>

            {/* Combo Pill */}
            <span
              className={`px-2 py-0.5 rounded-full bg-gradient-to-r text-[10.5px] font-black tabular-nums shrink-0 shadow-sm ${stylePreset.combo}`}
            >
              x{activeItem.comboCount}
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};
