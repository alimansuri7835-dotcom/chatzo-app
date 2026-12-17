import React, { useEffect, useRef, useState } from 'react';
import { X, Gem, Crown, Gift, Sparkles, Lock, CheckCircle2, RotateCcw, Flame, Play, Clock, Globe } from 'lucide-react';
import { RoomChestState } from '../../types';
import {
  CHEST_BOX_TIERS,
  ChestBoxTierNumber,
  normalizeChestState,
  getNextChestTier,
  getChestCycleRemainingMs,
  formatChestCountdownHMS,
  formatChestOpenCountdownMMSS,
  formatChestTimestampInLocalTimeZone,
  getDetectedUserTimeZone,
  hasChestCycleExpired,
} from '../../utils/chestBoxConfig';

interface RoomChestModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  roomTitle: string;
  chestState?: RoomChestState | null;
  currentUserId: string;
  isRoomHostOrAdmin: boolean;
  onClaimDiamonds: (roomId: string, tier: ChestBoxTierNumber) => void;
  onOpenGiftModal: () => void;
  onResetCycle?: (roomId: string) => void;
  onPreviewOpenAnimation?: (tier: ChestBoxTierNumber) => void;
}

export const RoomChestModal: React.FC<RoomChestModalProps> = ({
  isOpen,
  onClose,
  roomId,
  roomTitle,
  chestState,
  currentUserId,
  isRoomHostOrAdmin,
  onClaimDiamonds,
  onOpenGiftModal,
  onResetCycle,
  onPreviewOpenAnimation,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const lastAutoResetCycleIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !roomId || !chestState || !onResetCycle) return;
    const rawHasActivity =
      Number(chestState.progressCoins || 0) > 0 ||
      (Array.isArray(chestState.openedTiers) && chestState.openedTiers.length > 0);
    if (
      rawHasActivity &&
      hasChestCycleExpired(chestState, nowMs) &&
      lastAutoResetCycleIdRef.current !== chestState.cycleId
    ) {
      lastAutoResetCycleIdRef.current = chestState.cycleId;
      onResetCycle(roomId);
    }
  }, [isOpen, roomId, chestState, nowMs, onResetCycle]);

  if (!isOpen) return null;

  const state = normalizeChestState(chestState, nowMs);
  const remainingCycleMs = getChestCycleRemainingMs(state, nowMs);
  const countdownHMS = formatChestCountdownHMS(remainingCycleMs);
  const userTimeZone = getDetectedUserTimeZone();
  const nextResetLocalTime = formatChestTimestampInLocalTimeZone(state.cycleExpiresAt, {
    includeDate: true,
    includeTimeZoneName: true,
  });
  const nextTier = getNextChestTier(state);
  const openedSorted = [...state.openedTiers].sort((a, b) => a - b);
  const allThreeOpened =
    state.openedTiers.includes(1) &&
    state.openedTiers.includes(2) &&
    state.openedTiers.includes(3);

  const remainingForNext = allThreeOpened
    ? 0
    : Math.max(0, nextTier.targetCoins - state.progressCoins);

  const nextTierPercent = allThreeOpened
    ? 100
    : Math.min(100, Math.round((state.progressCoins / nextTier.targetCoins) * 100));

  const openedSummaryLabel =
    openedSorted.length === 0
      ? 'Abhi 0 / 3 Open'
      : openedSorted.length === 3
      ? 'All 3 Boxes Opened!'
      : `Box #${openedSorted.join(', #')} Opened`;

  const topContributors = [...state.contributors]
    .sort((a, b) => Number(b.totalCoins || 0) - Number(a.totalCoins || 0))
    .slice(0, 5);

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center p-3 bg-slate-900/45 backdrop-blur-md select-none"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl bg-white border border-[#E2E8F0] p-4 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.18)] max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-2.5 border-b border-[#E2E8F0] -mx-4 px-4 pt-1 bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF]">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-300 overflow-hidden shrink-0 shadow-sm">
              <img
                src={nextTier.imageUrl}
                alt={nextTier.name}
                className="w-full h-full object-cover scale-125"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-[#0F172A] leading-tight truncate">
                Chatroom Chest Box Details
              </h3>
              <p className="text-[10px] text-[#64748B] truncate mt-0.5">
                {roomTitle} • Live Box Progress &amp; Free Diamonds 💎
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] shrink-0 cursor-pointer transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Universal 24-Hour Cycle Countdown & Local Time Zone Banner */}
        <div className="mt-2.5 px-3 py-2 rounded-2xl bg-gradient-to-r from-indigo-50 via-purple-50 to-amber-50 border border-indigo-200/80 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-black text-[#4F46E5]">
              <Clock className="w-3.5 h-3.5 text-[#6366F1] shrink-0" />
              <span>24H CYCLE RESET TIMER</span>
            </div>
            <div className="flex items-center gap-1 text-[9.5px] font-semibold text-[#475569] truncate mt-0.5">
              <Globe className="w-3 h-3 text-[#6366F1] shrink-0" />
              <span className="truncate">
                Resets at {nextResetLocalTime} ({userTimeZone})
              </span>
            </div>
          </div>
          <div className="px-2.5 py-1 rounded-xl bg-white border border-indigo-200 shadow-2xs shrink-0 text-right">
            <div className="text-[8px] font-extrabold uppercase tracking-wider text-[#64748B] leading-none">
              Time Left
            </div>
            <div className="text-xs font-black text-[#4F46E5] tabular-nums tracking-tight mt-0.5">
              {countdownHMS}
            </div>
          </div>
        </div>

        {/* Live 4-Card Status Summary (Opened Box #, Next Box #, Gifting Done, Remaining) */}
        <div className="mt-2.5 p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            {/* 1. Konse Number ka Box Open Hua */}
            <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                Box Opened
              </div>
              <div className="text-xs font-black text-[#0F172A] mt-0.5 truncate">
                {openedSummaryLabel}
              </div>
            </div>

            {/* 2. Konsa Box Open Hone Wala Hai */}
            <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-200">
              <div className="text-[9px] font-bold uppercase tracking-wider text-indigo-700">
                Next Open Hone Wala
              </div>
              <div className="text-xs font-black text-[#4F46E5] mt-0.5 truncate">
                {allThreeOpened
                  ? 'All 3 Unlocked 🎉'
                  : `Box #${nextTier.tier} (${nextTier.targetCoins.toLocaleString()})`}
              </div>
            </div>

            {/* 3. Kitna Gifting Ho Gya */}
            <div className="p-2 rounded-xl bg-cyan-50 border border-cyan-200">
              <div className="text-[9px] font-bold uppercase tracking-wider text-cyan-700">
                Gifting Ho Gya
              </div>
              <div className="text-xs font-black text-cyan-800 mt-0.5 tabular-nums flex items-center gap-1">
                <span>💎</span>
                <span>{state.progressCoins.toLocaleString()}</span>
              </div>
            </div>

            {/* 4. Kitna Baki Hai Open Hone Me */}
            <div className="p-2 rounded-xl bg-amber-50 border border-amber-200">
              <div className="text-[9px] font-bold uppercase tracking-wider text-amber-700">
                Open Hone Me Baki
              </div>
              <div className="text-xs font-black text-[#D97706] mt-0.5 tabular-nums flex items-center gap-1">
                {allThreeOpened ? (
                  <span className="text-emerald-600">0 Baki ✓</span>
                ) : (
                  <>
                    <span>💎</span>
                    <span>{remainingForNext.toLocaleString()}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Active Next Box Progress Bar */}
          <div>
            <div className="flex items-center justify-between text-[10px] font-black mb-1">
              <span className="text-[#D97706] flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                {allThreeOpened
                  ? 'All 3 Boxes Completed (500,000)'
                  : `Box #${nextTier.tier} Progress (${nextTierPercent}%)`}
              </span>
              <span className="text-[#0F172A] tabular-nums">
                💎 {state.progressCoins.toLocaleString()} /{' '}
                {(allThreeOpened ? 500000 : nextTier.targetCoins).toLocaleString()}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${nextTier.gradient} transition-all duration-500`}
                style={{ width: `${nextTierPercent}%` }}
              />
            </div>
          </div>

          {/* 3-Box Visual Roadmap Strip */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            {CHEST_BOX_TIERS.map((cfg) => {
              const isOpened = state.openedTiers.includes(cfg.tier);
              const isNext = !allThreeOpened && nextTier.tier === cfg.tier;
              return (
                <div
                  key={`strip-${cfg.tier}`}
                  className={`flex flex-col items-center p-1.5 rounded-xl border text-center transition ${
                    isOpened
                      ? 'bg-emerald-50 border-emerald-300'
                      : isNext
                      ? 'bg-amber-50 border-amber-300 shadow-[0_4px_12px_rgba(245,158,11,0.16)]'
                      : 'bg-white border-[#E2E8F0] opacity-80'
                  }`}
                >
                  <div
                    className={`relative w-12 h-12 rounded-xl bg-white overflow-hidden border ${cfg.borderColor} shadow-sm`}
                  >
                    <img
                      src={cfg.imageUrl}
                      alt={cfg.name}
                      className="w-full h-full object-cover scale-125"
                      referrerPolicy="no-referrer"
                    />
                    {isOpened && (
                      <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[9px] font-black shadow">
                        ✓
                      </span>
                    )}
                  </div>
                  <div className="text-[9.5px] font-black text-[#0F172A] mt-1 leading-tight">
                    Box #{cfg.tier}
                  </div>
                  <div className="text-[8.5px] font-bold text-[#D97706] tabular-nums">
                    {cfg.targetCoins.toLocaleString()}
                  </div>
                  <div
                    className={`mt-0.5 px-1.5 py-[1px] rounded-full text-[7.5px] font-black uppercase ${
                      isOpened
                        ? 'bg-emerald-100 text-emerald-700'
                        : isNext
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-[#F1F5F9] text-[#64748B]'
                    }`}
                  >
                    {isOpened ? 'OPENED' : isNext ? 'NEXT' : 'LOCKED'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content: Detailed 3 Chest Boxes + Top 3 Contributors */}
        <div className="overflow-y-auto pr-0.5 my-3 space-y-2.5 max-h-[45vh]">
          {CHEST_BOX_TIERS.map((cfg) => {
            const isOpened = state.openedTiers.includes(cfg.tier);
            const isNext = !allThreeOpened && nextTier.tier === cfg.tier;
            const claimedList = Array.isArray(state.claimedByTier?.[String(cfg.tier)])
              ? state.claimedByTier[String(cfg.tier)]
              : [];
            const hasClaimed = claimedList.includes(currentUserId);
            const tierPercent = Math.min(
              100,
              Math.round((state.progressCoins / cfg.targetCoins) * 100)
            );
            const tierRemaining = Math.max(0, cfg.targetCoins - state.progressCoins);
            const winners = state.winnersByTier?.[String(cfg.tier)] || [];

            return (
              <div
                key={cfg.tier}
                className={`p-3 rounded-2xl border relative overflow-hidden transition ${
                  isOpened
                    ? `bg-gradient-to-r from-emerald-50 via-indigo-50 to-cyan-50 ${cfg.borderColor} shadow-[0_4px_16px_rgba(16,185,129,0.12)]`
                    : isNext
                    ? `bg-gradient-to-r from-amber-50 via-white to-indigo-50 ${cfg.borderColor}`
                    : 'bg-[#F8FAFC] border-[#E2E8F0]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-14 h-14 rounded-2xl bg-white border-2 ${cfg.borderColor} overflow-hidden flex items-center justify-center shadow-sm shrink-0 ${
                        isOpened && !hasClaimed ? 'animate-bounce' : ''
                      }`}
                    >
                      <img
                        src={cfg.imageUrl}
                        alt={cfg.name}
                        className="w-full h-full object-cover scale-125"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#0F172A] flex items-center gap-1.5 flex-wrap">
                        <span>{cfg.name}</span>
                        {isOpened ? (
                          <span className="px-1.5 py-[1px] rounded-full bg-emerald-100 border border-emerald-300 text-[8.5px] text-emerald-700">
                            OPENED ✓
                          </span>
                        ) : isNext ? (
                          <span className="px-1.5 py-[1px] rounded-full bg-amber-100 border border-amber-300 text-[8.5px] text-amber-800 flex items-center gap-0.5">
                            <Flame className="w-2.5 h-2.5" />
                            NEXT
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[10px] text-[#D97706] font-bold mt-0.5 tabular-nums">
                        Done: 💎 {Math.min(state.progressCoins, cfg.targetCoins).toLocaleString()} /{' '}
                        {cfg.targetCoins.toLocaleString()}
                      </div>
                      <div className="text-[10px] font-extrabold mt-0.5 flex items-center gap-1">
                        {isOpened ? (
                          <span className="text-emerald-700">
                            Unlocked! Visitors get {cfg.visitorDiamondMin}–{cfg.visitorDiamondMax}{' '}
                            💎
                          </span>
                        ) : (
                          <span className="text-cyan-700 tabular-nums">
                            Baki: 💎 {tierRemaining.toLocaleString()} left ({tierPercent}%)
                          </span>
                        )}
                      </div>
                      {!isOpened && (
                        <div className="mt-1 w-32 h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                          <div
                            className={`h-full bg-gradient-to-r ${cfg.gradient}`}
                            style={{ width: `${tierPercent}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Action / Status Button */}
                  <div className="shrink-0 flex flex-col items-end gap-1.5">
                    {isOpened ? (
                      hasClaimed ? (
                        <span className="px-2.5 py-1.5 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-700 text-[10px] font-black flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          CLAIMED
                        </span>
                      ) : (() => {
                        const openedAt = state.openedAtByTier[String(cfg.tier)] || 0;
                        const countdownEndsAt = state.countdownEndsAtByTier?.[String(cfg.tier)] || (openedAt + 120_000);
                        const isCountdownActive = nowMs < countdownEndsAt;
                        const mmss = formatChestOpenCountdownMMSS(countdownEndsAt, nowMs);

                        return isCountdownActive ? (
                          <span
                            className="px-2.5 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-black flex items-center gap-1 cursor-not-allowed opacity-90"
                            title="Claim unlocks after the 2-minute countdown completes"
                          >
                            <span>⏳ {mmss}</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onClaimDiamonds(roomId, cfg.tier)}
                            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:brightness-105 text-white text-[10.5px] font-black shadow-md flex items-center gap-1 active:scale-95 transition cursor-pointer"
                          >
                            <Gem className="w-3.5 h-3.5 text-white" />
                            <span>CLAIM 💎</span>
                          </button>
                        );
                      })()
                    ) : (
                      <span className="px-2 py-1 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] text-[9.5px] font-bold text-[#64748B] flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        LOCKED
                      </span>
                    )}
                    {onPreviewOpenAnimation && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onPreviewOpenAnimation(cfg.tier);
                        }}
                        className="px-2 py-0.5 rounded-full bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[8.5px] font-black text-[#4F46E5] flex items-center gap-0.5 active:scale-95 transition cursor-pointer"
                        title={`View ${cfg.name} Opening Animation`}
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        <span>{isOpened ? 'Replay' : 'Preview'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Top 1 to 3rd Sender Bonus Gift Rewards */}
                <div className="mt-2.5 pt-2 border-t border-[#E2E8F0]">
                  <div className="text-[9.5px] font-black text-[#D97706] mb-1.5 flex items-center justify-between">
                    <span>🏆 Top 1 – 3 Senders Bonus Gift:</span>
                    {isOpened && (
                      <span className="text-[9px] text-emerald-700">
                        {claimedList.length} user{claimedList.length === 1 ? '' : 's'} claimed 💎
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {cfg.topBonuses.map((bonus) => {
                      const winner = winners.find((w) => w.rank === bonus.rank);
                      const medal = bonus.rank === 1 ? '🥇' : bonus.rank === 2 ? '🥈' : '🥉';
                      return (
                        <div
                          key={bonus.rank}
                          className="p-1.5 rounded-xl bg-white border border-[#E2E8F0] text-center shadow-xs"
                        >
                          <div className="text-[9px] font-black text-[#D97706]">
                            {medal} Top #{bonus.rank}
                          </div>
                          <div className="text-base my-0.5 leading-none">{bonus.giftIcon}</div>
                          <div className="text-[9px] font-bold text-[#0F172A] truncate">
                            {bonus.giftName}
                          </div>
                          <div className="text-[8.5px] font-black text-cyan-700">
                            +{bonus.bonusDiamonds} 💎
                          </div>
                          {winner && (
                            <div className="mt-1 pt-1 border-t border-[#E2E8F0] text-[8px] font-black text-emerald-700 truncate">
                              Won: {winner.name}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Live Room Top Senders Leaderboard */}
          <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[11px] font-black text-[#0F172A] mb-2 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Live Top Senders (Current Chest Cycle)</span>
            </div>
            {topContributors.length === 0 ? (
              <p className="text-[11px] text-[#64748B] text-center py-3">
                No gifts sent yet. Be the #1 Top Sender to win Bonus Gifts!
              </p>
            ) : (
              <div className="space-y-1.5">
                {topContributors.map((c, idx) => (
                  <div
                    key={c.userId}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white border border-[#E2E8F0]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-black w-5 text-center shrink-0 text-[#475569]">
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                      </span>
                      {c.avatar ? (
                        <img
                          src={c.avatar}
                          alt={c.name}
                          className="w-6 h-6 rounded-full object-cover border border-amber-400 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-6 h-6 rounded-full bg-indigo-100 text-[#4F46E5] flex items-center justify-center text-[10px] font-black shrink-0">
                          {(c.name || 'U')[0]}
                        </div>
                      )}
                      <span className="text-xs font-bold text-[#0F172A] truncate">{c.name}</span>
                    </div>
                    <span className="text-[11px] font-black text-[#D97706] shrink-0 tabular-nums">
                      💎 {Number(c.totalCoins || 0).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer CTA Buttons */}
        <div className="flex items-center gap-2 pt-2 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenGiftModal();
            }}
            className="flex-1 py-2.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md hover:brightness-105 active:scale-98 transition cursor-pointer"
          >
            <Gift className="w-4 h-4" />
            <span>Send Gift to Open Chest</span>
          </button>

          {allThreeOpened && isRoomHostOrAdmin && onResetCycle && (
            <button
              type="button"
              onClick={() => onResetCycle(roomId)}
              className="px-3.5 py-2.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] text-[#0F172A] font-black text-xs flex items-center gap-1 cursor-pointer shrink-0 transition"
              title="Start Fresh Chest Box Cycle"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>New Cycle</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
