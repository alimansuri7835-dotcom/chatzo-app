import React, { useEffect, useState } from 'react';
import { Gem, Gift, Loader2 } from 'lucide-react';
import {
  FirestoreGiftWallItem,
  subscribeToRoomGiftWall,
  subscribeToUserGiftWall,
} from '../../services/giftWallService';

interface GiftWallGridProps {
  scope: 'room' | 'user';
  targetId: string;
  emptyText?: string;
}

export const GiftWallGrid: React.FC<GiftWallGridProps> = ({
  scope,
  targetId,
  emptyText,
}) => {
  const [items, setItems] = useState<FirestoreGiftWallItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!targetId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const onData = (list: FirestoreGiftWallItem[]) => {
      setItems(list);
      setLoading(false);
    };
    const onErr = () => {
      setLoading(false);
    };
    const unsub =
      scope === 'room'
        ? subscribeToRoomGiftWall(targetId, onData, onErr)
        : subscribeToUserGiftWall(targetId, onData, onErr);
    return () => unsub();
  }, [scope, targetId]);

  if (loading) {
    return (
      <div className="py-8 flex items-center justify-center gap-2 text-xs font-semibold text-purple-700">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Loading Gift Wall...</span>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="py-8 px-4 rounded-2xl border border-dashed border-purple-200 bg-white text-center space-y-1.5">
        <Gift className="w-6 h-6 text-purple-400 mx-auto" />
        <p className="text-xs font-bold text-[#2E1065]">
          {emptyText || 'No gifts unlocked on this Gift Wall yet'}
        </p>
        <p className="text-[11px] text-slate-500">
          Received gifts with Gift Wall enabled appear here automatically.
        </p>
      </div>
    );
  }

  const totalCount = items.reduce((acc, g) => acc + g.count, 0);
  const totalDiamonds = items.reduce((acc, g) => acc + g.totalDiamonds, 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-gradient-to-r from-purple-50 via-amber-50/70 to-purple-50 border border-amber-200/80 text-[11px]">
        <span className="font-black text-[#2E1065]">
          {items.length} Unlocked • {totalCount.toLocaleString()} Received
        </span>
        <span className="font-black text-amber-700 flex items-center gap-1 tabular-nums">
          <Gem className="w-3 h-3" />
          {totalDiamonds.toLocaleString()}
        </span>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {items.map((item) => {
          const showImg = item.iconUrl && !brokenIds[item.giftId];
          return (
            <div
              key={item.giftId}
              className="relative p-2 rounded-xl bg-white border border-purple-100 hover:border-amber-300/80 shadow-xs flex flex-col items-center text-center gap-1 transition"
            >
              <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#4C1D95] to-[#D97706] text-white text-[9px] font-black leading-none tabular-nums shadow-xs">
                x{item.count}
              </span>

              <div className="w-12 h-12 rounded-xl bg-purple-50/70 border border-amber-200/60 flex items-center justify-center overflow-hidden mt-1">
                {showImg ? (
                  <img
                    src={item.iconUrl}
                    alt={item.name}
                    onError={() =>
                      setBrokenIds((prev) =>
                        prev[item.giftId] ? prev : { ...prev, [item.giftId]: true }
                      )
                    }
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Gift className="w-5 h-5 text-purple-500" />
                )}
              </div>

              <span className="text-[10.5px] font-extrabold text-[#2E1065] line-clamp-1 w-full">
                {item.name}
              </span>
              <span className="text-[9px] font-bold text-amber-700 flex items-center gap-0.5 tabular-nums">
                <Gem className="w-2.5 h-2.5" />
                {item.totalDiamonds.toLocaleString()}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
