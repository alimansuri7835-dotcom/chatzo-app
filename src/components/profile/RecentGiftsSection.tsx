import React, { useState, useEffect, useCallback } from 'react';
import { ReceivedGift } from '../../types';
import { fetchRecentGifts, recordReceivedGift } from '../../data/recentGiftsService';
import { useApp } from '../../context/AppContext';
import {
  Gift,
  RotateCw,
  Sparkles,
  Gem,
  Clock,
  ChevronRight,
  X,
  Heart,
  Send,
} from 'lucide-react';

interface RecentGiftsSectionProps {
  /** Optional custom title or subtle styling variant for detail vs overview screen */
  variant?: 'card' | 'flat';
  className?: string;
}

export const RecentGiftsSection: React.FC<RecentGiftsSectionProps> = ({
  variant = 'card',
  className = '',
}) => {
  const { showToast, previewGift, setCurrentScreen } = useApp();
  const [gifts, setGifts] = useState<ReceivedGift[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [selectedGift, setSelectedGift] = useState<ReceivedGift | null>(null);

  const loadGifts = useCallback(async (refreshing = false) => {
    if (refreshing) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const data = await fetchRecentGifts();
      setGifts(data);
    } catch {
      showToast('Failed to load recent gifts', 'error');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadGifts();

    // Listen to real-time gift-received events across the application
    const handleGiftEvent = () => {
      loadGifts(true);
    };

    window.addEventListener('chatzo:gift-received', handleGiftEvent);
    return () => {
      window.removeEventListener('chatzo:gift-received', handleGiftEvent);
    };
  }, [loadGifts]);

  // Calculate total coin value received
  const totalCoinsValue = gifts.reduce(
    (acc, curr) => acc + (curr.coinPrice || 0) * (curr.count || 1),
    0
  );

  const handleGiftClick = (gift: ReceivedGift) => {
    setSelectedGift(gift);
  };

  const handlePreviewAnimation = (gift: ReceivedGift) => {
    previewGift(
      {
        id: gift.giftId,
        name: gift.name,
        category: gift.category || 'Popular',
        coinPrice: gift.coinPrice,
        icon: gift.icon,
        animationType: gift.animationType || 'rocket',
        badge: gift.badge,
      },
      true
    );
  };

  const handleSendThanks = (gift: ReceivedGift) => {
    showToast(`Sent thank-you card to ${gift.senderName}! 💌`, 'success');
    setSelectedGift(null);
  };

  const handleSendBack = (gift: ReceivedGift) => {
    setSelectedGift(null);
    setCurrentScreen('room');
    showToast(`Joining party room to send a gift back to ${gift.senderName}! 🎁`, 'info');
  };

  /** Helper to determine theme, dynamic border glow, and gradient highlight for each gift category */
  const getGiftDynamicGlow = (gift: ReceivedGift) => {
    if (gift.category === 'VIP' || gift.coinPrice >= 5000) {
      return {
        cardBorder: 'border-amber-200/60 hover:border-amber-400',
        glowShadow:
          'hover:shadow-[0_8px_22px_-2px_rgba(245,158,11,0.38),0_0_0_1.5px_rgba(245,158,11,0.3)]',
        sheenGradient: 'from-amber-400/15 via-yellow-300/5 to-transparent',
        badgeBg: 'bg-gradient-to-r from-amber-500 to-yellow-400',
        iconBg: 'bg-gradient-to-b from-amber-50/80 to-yellow-100/50 border-amber-100',
      };
    }
    if (gift.category === 'Animated FX' || gift.badge?.includes('ANIMATED')) {
      return {
        cardBorder: 'border-pink-200/60 hover:border-pink-400',
        glowShadow:
          'hover:shadow-[0_8px_22px_-2px_rgba(244,63,94,0.38),0_0_0_1.5px_rgba(244,63,94,0.3)]',
        sheenGradient: 'from-pink-400/15 via-rose-300/5 to-transparent',
        badgeBg: 'bg-gradient-to-r from-pink-500 to-rose-500',
        iconBg: 'bg-gradient-to-b from-pink-50/80 to-rose-100/50 border-pink-100',
      };
    }
    if (gift.category === 'Romantic') {
      return {
        cardBorder: 'border-rose-200/60 hover:border-rose-400',
        glowShadow:
          'hover:shadow-[0_8px_22px_-2px_rgba(251,113,133,0.38),0_0_0_1.5px_rgba(251,113,133,0.3)]',
        sheenGradient: 'from-rose-400/15 via-pink-300/5 to-transparent',
        badgeBg: 'bg-gradient-to-r from-rose-500 to-pink-400',
        iconBg: 'bg-gradient-to-b from-rose-50/80 to-pink-100/50 border-rose-100',
      };
    }
    if (gift.category === 'Luxury') {
      return {
        cardBorder: 'border-cyan-200/60 hover:border-cyan-400',
        glowShadow:
          'hover:shadow-[0_8px_22px_-2px_rgba(6,182,212,0.38),0_0_0_1.5px_rgba(6,182,212,0.3)]',
        sheenGradient: 'from-cyan-400/15 via-sky-300/5 to-transparent',
        badgeBg: 'bg-gradient-to-r from-cyan-500 to-blue-500',
        iconBg: 'bg-gradient-to-b from-cyan-50/80 to-sky-100/50 border-cyan-100',
      };
    }
    // Default Popular
    return {
      cardBorder: 'border-purple-200/60 hover:border-fuchsia-400',
      glowShadow:
        'hover:shadow-[0_8px_22px_-2px_rgba(217,70,239,0.35),0_0_0_1.5px_rgba(217,70,239,0.3)]',
      sheenGradient: 'from-fuchsia-400/15 via-purple-300/5 to-transparent',
      badgeBg: 'bg-gradient-to-r from-pink-500 to-purple-500',
      iconBg: 'bg-gradient-to-b from-purple-50/80 to-pink-100/50 border-purple-100',
    };
  };

  return (
    <div
      className={`rounded-2xl p-4 transition-all duration-200 ${
        variant === 'card'
          ? 'bg-white shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-gray-100/90'
          : 'bg-gradient-to-r from-[#f0f9ff] via-[#fdf4ff] to-[#fff7ed] border border-blue-100/80 shadow-[0_2px_10px_rgba(0,0,0,0.02)]'
      } ${className}`}
    >
      {/* ━━━━━━━━━━━━━━━━━━━━ HEADER ━━━━━━━━━━━━━━━━━━━━ */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-2.5">
          {/* Distinctive Gift Icon Badge */}
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-500 via-rose-400 to-amber-400 flex items-center justify-center text-white shadow-xs shrink-0">
            <Gift className="w-4 h-4" />
          </div>

          <div>
            <div className="flex items-center space-x-1.5">
              <h3 className="text-sm font-bold text-gray-900 tracking-tight">Recent Gifts</h3>
              {gifts.length > 0 && !isLoading && (
                <span className="bg-pink-100 text-[#ff2f7d] text-[10px] font-black px-2 py-0.5 rounded-full">
                  {gifts.length}
                </span>
              )}
            </div>
            <div className="text-[11px] text-gray-500 font-medium flex items-center space-x-1">
              <span>Recently received gifts</span>
              {totalCoinsValue > 0 && (
                <>
                  <span className="text-gray-300">•</span>
                  <span className="text-sky-600 font-bold flex items-center">
                    <Gem className="w-3 h-3 mr-0.5 inline text-sky-500" />
                    {totalCoinsValue.toLocaleString()}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Action buttons: Refresh */}
        <div className="flex items-center space-x-1.5">
          <button
            onClick={() => loadGifts(true)}
            disabled={isLoading || isRefreshing}
            className="w-7 h-7 rounded-full bg-gray-100/80 hover:bg-gray-200/70 text-gray-600 flex items-center justify-center transition active:scale-90"
            title="Refresh Recent Gifts"
            aria-label="Refresh Recent Gifts"
          >
            <RotateCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-pink-500' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━ HORIZONTAL LIST OF GIFTS ━━━━━━━━━━━━━━━━━━━━ */}
      {isLoading ? (
        // Loading Skeleton State
        <div className="flex space-x-2.5 overflow-x-auto no-scrollbar py-1">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="min-w-[96px] max-w-[96px] h-28 bg-gray-100/80 rounded-xl animate-pulse flex flex-col items-center justify-center p-2.5 space-y-2 shrink-0 border border-gray-100"
            >
              <div className="w-10 h-10 rounded-full bg-gray-200/80" />
              <div className="w-14 h-2.5 bg-gray-200/80 rounded-full" />
              <div className="w-10 h-2 bg-gray-200/60 rounded-full" />
            </div>
          ))}
        </div>
      ) : gifts.length === 0 ? (
        // Empty State
        <div className="text-center py-6 px-4 bg-gray-50/70 rounded-xl border border-dashed border-gray-200">
          <div className="w-10 h-10 mx-auto rounded-full bg-pink-50 text-pink-500 flex items-center justify-center mb-1.5">
            <Gift className="w-5 h-5 stroke-[1.8]" />
          </div>
          <p className="text-xs font-semibold text-gray-700">No gifts received yet</p>
          <p className="text-[11px] text-gray-400 mt-0.5">
            Host or participate in voice rooms to receive virtual gifts!
          </p>
        </div>
      ) : (
        // Small horizontal list with subtle scale-on-hover and dynamic border glows
        <div className="flex space-x-2.5 overflow-x-auto no-scrollbar py-2.5 -mx-1 px-1.5">
          {gifts.map((gift) => {
            const totalValue = (gift.coinPrice || 0) * (gift.count || 1);
            const glowStyles = getGiftDynamicGlow(gift);

            return (
              <div
                key={gift.id}
                onClick={() => handleGiftClick(gift)}
                className={`group relative min-w-[104px] max-w-[104px] bg-white rounded-xl p-2 border ${glowStyles.cardBorder} shadow-2xs ${glowStyles.glowShadow} flex flex-col items-center justify-between text-center shrink-0 cursor-pointer transform transition-all duration-300 ease-out hover:-translate-y-1.5 hover:scale-[1.05] active:scale-[0.97] overflow-hidden`}
                title={`${gift.name} x${gift.count} from ${gift.senderName}`}
              >
                {/* Dynamic Ambient Sheen on Hover */}
                <div
                  className={`absolute inset-0 pointer-events-none rounded-xl bg-gradient-to-b ${glowStyles.sheenGradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}
                />

                {/* Multiplier / Combo Badge */}
                {gift.count > 1 ? (
                  <div
                    className={`absolute top-1.5 right-1.5 z-10 ${glowStyles.badgeBg} text-white font-black text-[9px] px-1.5 py-0.2 rounded-full shadow-xs group-hover:scale-110 group-hover:-translate-y-0.5 transition-transform duration-300`}
                  >
                    x{gift.count}
                  </div>
                ) : (gift.badge || gift.category === 'VIP') ? (
                  <div className="absolute top-1.5 right-1.5 z-10">
                    <span className="text-[8px] font-black tracking-tight text-amber-700 bg-amber-50/90 px-1 py-0.2 rounded border border-amber-200/60 shadow-2xs">
                      {gift.badge || 'VIP'}
                    </span>
                  </div>
                ) : null}

                {/* Gift Icon Thumbnail with Interactive Scale & Tilt on Hover */}
                <div
                  className={`relative z-10 w-11 h-11 rounded-xl ${glowStyles.iconBg} flex items-center justify-center text-2xl group-hover:scale-115 group-hover:rotate-3 transition-transform duration-300 ease-out mt-0.5 shadow-2xs`}
                >
                  <span role="img" aria-label={gift.name}>
                    {gift.icon}
                  </span>
                </div>

                {/* Gift Name */}
                <div className="relative z-10 mt-1.5 w-full">
                  <span className="block text-[11px] font-bold text-gray-800 truncate leading-tight group-hover:text-gray-950 transition-colors">
                    {gift.name}
                  </span>
                </div>

                {/* Sender Pill */}
                <div className="relative z-10 mt-1 flex items-center space-x-1 max-w-full">
                  <img
                    src={gift.senderAvatar}
                    alt={gift.senderName}
                    className="w-3.5 h-3.5 rounded-full object-cover shrink-0 border border-white group-hover:ring-1 group-hover:ring-pink-300 transition-all"
                  />
                  <span className="text-[10px] text-gray-500 font-medium truncate group-hover:text-gray-700 transition-colors">
                    {gift.senderName.split(' ')[0]}
                  </span>
                </div>

                {/* Received Time / Diamonds */}
                <div className="relative z-10 mt-1 pt-1 border-t border-gray-50 group-hover:border-gray-100 w-full flex items-center justify-center space-x-1 text-[9px] text-sky-600 font-bold transition-colors">
                  <Gem className="w-2.5 h-2.5 inline shrink-0 text-sky-500 group-hover:scale-110 transition-transform" />
                  <span>{totalValue.toLocaleString()}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ GIFT DETAIL MODAL / BOTTOM SHEET ━━━━━━━━━━━━━━━━━━━━ */}
      {selectedGift && (
        <div
          onClick={() => setSelectedGift(null)}
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 border border-gray-100 animate-in slide-in-from-bottom-6 duration-200 text-gray-900"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  Received Virtual Gift
                </span>
                {selectedGift.badge && (
                  <span className="bg-pink-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded">
                    {selectedGift.badge}
                  </span>
                )}
              </div>
              <button
                onClick={() => setSelectedGift(null)}
                className="w-7 h-7 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Gift Hero Presentation */}
            <div className="flex items-center space-x-4 bg-gradient-to-r from-pink-50 via-rose-50/60 to-amber-50 p-4 rounded-2xl border border-pink-100/60">
              <div className="w-16 h-16 rounded-2xl bg-white shadow-md border border-white flex items-center justify-center text-4xl shrink-0">
                <span role="img" aria-label={selectedGift.name}>
                  {selectedGift.icon}
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-1.5">
                  <h4 className="text-base font-bold text-gray-900 truncate">
                    {selectedGift.name}
                  </h4>
                  <span className="bg-pink-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                    x{selectedGift.count}
                  </span>
                </div>
                <p className="text-xs text-sky-700 font-bold mt-1 flex items-center">
                  <Gem className="w-3.5 h-3.5 mr-1 inline text-sky-500" />
                  {(selectedGift.coinPrice * selectedGift.count).toLocaleString()} Diamonds
                  <span className="text-gray-400 font-normal ml-1">
                    ({selectedGift.coinPrice} ea)
                  </span>
                </p>
                <div className="flex items-center space-x-1 text-[11px] text-gray-500 mt-0.5">
                  <Clock className="w-3 h-3" />
                  <span>Received {selectedGift.receivedAt}</span>
                </div>
              </div>
            </div>

            {/* Sender Details */}
            <div className="bg-gray-50 rounded-xl p-3 flex items-center justify-between border border-gray-100">
              <div className="flex items-center space-x-2.5">
                <img
                  src={selectedGift.senderAvatar}
                  alt={selectedGift.senderName}
                  className="w-9 h-9 rounded-full object-cover border-2 border-white shadow-2xs"
                />
                <div>
                  <div className="flex items-center space-x-1">
                    <span className="text-xs font-bold text-gray-900">
                      {selectedGift.senderName}
                    </span>
                    {selectedGift.senderVipTier && selectedGift.senderVipTier !== 'none' && (
                      <span className="bg-gradient-to-r from-amber-500 to-yellow-400 text-white font-black text-[9px] px-1.5 py-0.2 rounded-full">
                        {selectedGift.senderVipTier}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-gray-500">
                    {selectedGift.roomName || 'Party Voice Room'}
                  </span>
                </div>
              </div>

              <button
                onClick={() => handlePreviewAnimation(selectedGift)}
                className="bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white text-xs font-bold px-2.5 py-1.5 rounded-lg flex items-center space-x-1 shadow-xs active:scale-95 transition"
                title="Full Screen Gifting FX"
              >
                <Sparkles className="w-3 h-3 text-amber-200" />
                <span>Full Screen FX</span>
              </button>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-0.5">
              <button
                onClick={() => handleSendThanks(selectedGift)}
                className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs py-2.5 px-3 rounded-xl flex items-center justify-center space-x-1.5 active:scale-95 transition"
              >
                <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                <span>Say Thanks</span>
              </button>
              <button
                onClick={() => handleSendBack(selectedGift)}
                className="bg-gradient-to-r from-pink-500 via-rose-500 to-amber-500 hover:opacity-95 text-white font-bold text-xs py-2.5 px-3 rounded-xl flex items-center justify-center space-x-1.5 shadow-xs active:scale-95 transition"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Back</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
