import React from 'react';
import { X, Crown, Gift, Sparkles, Clock } from 'lucide-react';
import { RoomDailyGiftContributor } from '../../types';
import { VipBadge } from '../common/VipBadge';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { soundEngine } from '../../utils/soundEffects';

interface RoomDailyContributorsModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomTitle: string;
  dailyGiftDiamonds: number;
  contributors: RoomDailyGiftContributor[];
  onOpenGiftModal?: () => void;
  onSelectUser?: (contributor: RoomDailyGiftContributor) => void;
}

export const RoomDailyContributorsModal: React.FC<RoomDailyContributorsModalProps> = ({
  isOpen,
  onClose,
  roomTitle,
  dailyGiftDiamonds,
  contributors,
  onOpenGiftModal,
  onSelectUser,
}) => {
  if (!isOpen) return null;

  const sortedContributors = [...contributors].sort(
    (a, b) => (b.diamondsGifted || 0) - (a.diamondsGifted || 0)
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/25 animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[82%] max-w-[292px] max-h-[58vh] bg-white/98 rounded-2xl border border-[#E2E8F0] shadow-[0_14px_38px_rgba(15,23,42,0.28)] flex flex-col overflow-hidden text-[#0F172A] select-none animate-slide-up"
      >
        {/* Top Accent */}
        <div className="h-1 w-full bg-gradient-to-r from-[#0EA5E9] via-[#6366F1] to-[#F59E0B]" />

        {/* Header */}
        <div className="px-3 pt-2.5 pb-2 border-b border-[#E2E8F0] bg-gradient-to-r from-[#F0F9FF] via-[#EEF2FF] to-[#FFFBEB] flex items-center justify-between">
          <div className="flex items-center space-x-2 min-w-0">
            <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-600 flex items-center justify-center shadow-xs shrink-0">
              <span className="text-sm">💎</span>
            </div>
            <div className="min-w-0">
              <h2 className="text-xs font-black text-[#0F172A] truncate leading-tight">
                Today&apos;s Contributors
              </h2>
              <p className="text-[10px] font-semibold text-[#64748B] truncate leading-tight">
                {roomTitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="w-6 h-6 rounded-full bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] flex items-center justify-center transition active:scale-90 cursor-pointer shrink-0"
            aria-label="Close contributors list"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Today's Total Banner */}
        <div className="px-3 py-2 bg-slate-50/85 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
          <div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-[#64748B]">
              Room Gifts Today
            </div>
            <div className="flex items-center space-x-1 mt-0.5">
              <span className="text-xs">💎</span>
              <span className="text-base font-black text-[#0F172A] tabular-nums leading-none">
                {dailyGiftDiamonds.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="text-right">
            <div className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[9px] font-bold text-[#475569]">
              <Clock className="w-2.5 h-2.5 text-[#6366F1]" />
              <span>Resets 24h</span>
            </div>
            <div className="text-[9.5px] text-[#64748B] mt-0.5 font-semibold">
              {sortedContributors.length}{' '}
              {sortedContributors.length === 1 ? 'user' : 'users'}
            </div>
          </div>
        </div>

        {/* Contributors List */}
        <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1.5 no-scrollbar bg-white">
          {sortedContributors.length === 0 ? (
            <div className="py-5 px-2.5 text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 mx-auto flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-sky-500" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-black text-[#0F172A]">No gifts sent today yet</p>
                <p className="text-[10.5px] text-[#64748B] leading-snug">
                  Send a diamond gift to claim #1 on today&apos;s room board!
                </p>
              </div>
              {onOpenGiftModal && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onClose();
                    onOpenGiftModal();
                  }}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[11px] font-black shadow-xs active:scale-95 transition cursor-pointer"
                >
                  <Gift className="w-3 h-3" />
                  <span>Send Gift</span>
                </button>
              )}
            </div>
          ) : (
            sortedContributors.map((contributor, idx) => {
              const rank = idx + 1;
              const isTop1 = rank === 1;
              const isTop2 = rank === 2;
              const isTop3 = rank === 3;

              return (
                <div
                  key={contributor.userId}
                  onClick={() => {
                    if (onSelectUser) {
                      soundEngine.playClick();
                      onSelectUser(contributor);
                    }
                  }}
                  className={`flex items-center justify-between p-2 rounded-xl border transition ${
                    isTop1
                      ? 'bg-gradient-to-r from-amber-50/90 via-yellow-50/70 to-white border-amber-200 shadow-2xs'
                      : isTop2
                      ? 'bg-gradient-to-r from-slate-100/90 via-slate-50 to-white border-slate-200'
                      : isTop3
                      ? 'bg-gradient-to-r from-orange-50/80 via-amber-50/40 to-white border-orange-200'
                      : 'bg-white border-[#E2E8F0] hover:bg-slate-50/70'
                  } ${onSelectUser ? 'cursor-pointer active:scale-[0.99]' : ''}`}
                >
                  <div className="flex items-center space-x-2 min-w-0 flex-1 pr-1.5">
                    {/* Rank Number / Crown */}
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 tabular-nums ${
                        isTop1
                          ? 'bg-gradient-to-br from-amber-400 to-yellow-500 text-white shadow-xs'
                          : isTop2
                          ? 'bg-gradient-to-br from-slate-400 to-slate-500 text-white shadow-xs'
                          : isTop3
                          ? 'bg-gradient-to-br from-amber-600 to-orange-500 text-white shadow-xs'
                          : 'bg-slate-100 text-[#475569]'
                      }`}
                    >
                      {isTop1 ? <Crown className="w-3 h-3 fill-white" /> : rank}
                    </div>

                    {/* Avatar */}
                    <div className="w-8 h-8 rounded-full overflow-hidden border border-white ring-1 ring-slate-200 bg-slate-100 shrink-0">
                      <img
                        src={contributor.avatar || DEFAULT_AVATAR_DATA_URI}
                        alt={contributor.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    {/* Name, VIP Badge, ID */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center space-x-1">
                        <span className="text-[11px] font-black text-[#0F172A] truncate">
                          {contributor.name}
                        </span>
                        <VipBadge level={contributor.vipLevel || 0} size="xs" variant="compact" />
                      </div>
                      <div className="text-[9px] font-semibold text-[#64748B] tabular-nums">
                        ID: {contributor.uniqueId || contributor.userId.slice(0, 8)}
                      </div>
                    </div>
                  </div>

                  {/* Diamonds Gifted */}
                  <div className="shrink-0 text-right">
                    <div className="inline-flex items-center space-x-0.5 px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-[10.5px] font-black text-[#0369A1] tabular-nums">
                      <span>💎</span>
                      <span>{(contributor.diamondsGifted || 0).toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer CTA */}
        <div className="px-3 py-2 border-t border-[#E2E8F0] bg-slate-50/85 flex items-center justify-between gap-2">
          <p className="text-[9px] text-[#64748B] font-medium leading-tight flex-1">
            Resets every 24h. Room Level never resets.
          </p>
          {onOpenGiftModal && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
                onOpenGiftModal();
              }}
              className="px-2.5 py-1.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white text-[10.5px] font-black shadow-xs active:scale-95 transition cursor-pointer shrink-0 flex items-center space-x-1"
            >
              <Gift className="w-3 h-3" />
              <span>Gift</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
