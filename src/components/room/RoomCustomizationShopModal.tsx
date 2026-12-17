import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Sparkles,
  Gem,
  Check,
  Eye,
  Sliders,
  Crown,
  Zap,
  ShoppingBag,
  Palette,
  Heart,
  Music,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  RoomBackgroundItem,
  getAvailableRoomBackgrounds,
  getRoomBackgroundFallbackGradient,
} from '../../data/roomBackgroundsData';
import { isChatzoOfficialChatroom, isMainOfficialRoomAdmin } from '../../config/officialChatroom';
import { soundEngine } from '../../utils/soundEffects';
import { SafeAssetImage } from '../../utils/chatzoStabilityGuard';
import { runExclusiveWalletAction } from '../../utils/chatzoWalletSync';

interface RoomCustomizationShopModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyBackground?: (background: RoomBackgroundItem) => void;
}

export const RoomCustomizationShopModal: React.FC<RoomCustomizationShopModalProps> = ({
  isOpen,
  onClose,
  onApplyBackground,
}) => {
  const {
    user,
    spendCoins,
    activeRoom,
    setActiveRoom,
    setRoomTheme,
    showToast,
    setCurrentScreen,
  } = useApp();

  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [previewingBg, setPreviewingBg] = useState<RoomBackgroundItem | null>(null);

  const isOfficialRoomAndMainAdmin =
    isChatzoOfficialChatroom(activeRoom) && isMainOfficialRoomAdmin(user);
  const availableCatalog = getAvailableRoomBackgrounds(
    isChatzoOfficialChatroom(activeRoom),
    isMainOfficialRoomAdmin(user)
  );

  // Load owned backgrounds from localStorage (all free backgrounds are automatically unlocked)
  const [ownedBackgroundIds, setOwnedBackgroundIds] = useState<string[]>(() => {
    const freeIds = getAvailableRoomBackgrounds(true, true)
      .filter((b) => b.price === 0)
      .map((b) => b.id);
    try {
      const saved = localStorage.getItem('chatzo_owned_room_backgrounds');
      if (saved) {
        const parsed: string[] = JSON.parse(saved);
        return Array.from(new Set([...freeIds, ...parsed]));
      }
    } catch {}
    return freeIds;
  });

  const categories = [
    'All',
    'Luxury & Royal',
    'Romantic & Dreamy',
    'Dynamic Animated',
    'Sci-Fi & Cyber',
    'Party & Club',
  ];

  const filteredBackgrounds = availableCatalog.filter((bg) => {
    if (bg.officialOnly && !isOfficialRoomAndMainAdmin) return false;
    if (activeCategory === 'All') return true;
    return bg.category === activeCategory;
  });

  const currentEquippedId =
    availableCatalog.find(
      (bg) =>
        bg.thumbnail === activeRoom?.wallpaper ||
        bg.id === (activeRoom as any)?.dynamicBackgroundId ||
        bg.effectType === activeRoom?.theme
    )?.id || '';

  const playableBalance = user.diamonds || 0;

  const handleBuy = (bg: RoomBackgroundItem) => {
    void runExclusiveWalletAction(
      `room-bg-shop:buy:${bg.id}`,
      async () => {
        soundEngine.playClick();

        if (playableBalance < bg.price) {
          soundEngine.playError();
          showToast(
            `Insufficient Diamonds! Need ${bg.price.toLocaleString()} 💎 for ${bg.name}. (Current: ${playableBalance.toLocaleString()})`,
            'error'
          );
          return;
        }

        const ok = spendCoins(bg.price, `Room Wallpaper: ${bg.name}`);
        if (!ok) {
          soundEngine.playError();
          return;
        }

        const updatedOwned = [...ownedBackgroundIds, bg.id];
        setOwnedBackgroundIds(updatedOwned);
        try {
          localStorage.setItem('chatzo_owned_room_backgrounds', JSON.stringify(updatedOwned));
        } catch {}

        // Automatically apply to active room
        applyBackgroundToRoom(bg);
        soundEngine.playPurchaseSuccess();
        showToast(`🎉 Purchased & Applied "${bg.name}" to your Party Room!`, 'success');
      },
      { cooldownMs: 300 }
    );
  };

  const handleApply = (bg: RoomBackgroundItem) => {
    soundEngine.playClick();
    applyBackgroundToRoom(bg);
    soundEngine.playSuccess();
    showToast(`✨ Equipped "${bg.name}" to Room!`, 'success');
  };

  const applyBackgroundToRoom = (bg: RoomBackgroundItem) => {
    if (bg.officialOnly && !isOfficialRoomAndMainAdmin) {
      showToast('Yeh background sirf Chatzo Official Chatroom (ID: 78350001) ke liye hai!', 'error');
      return;
    }
    if (activeRoom) {
      setActiveRoom({
        ...activeRoom,
        wallpaper: bg.thumbnail,
        theme: bg.effectType,
        ...({
          dynamicBackgroundId: bg.id,
          dynamicBackgroundEffect: bg.effectType,
        } as any),
      });
      setRoomTheme(bg.effectType, bg.thumbnail);
    }
    if (onApplyBackground) {
      onApplyBackground(bg);
    }
  };

  if (!isOpen) return null;

  const modalNode = (
    <div
      id="room-customization-shop-backdrop"
      className="fixed inset-0 z-[999] isolate pointer-events-auto flex items-center justify-center p-3 sm:p-4 bg-slate-900/55 backdrop-blur-md animate-in fade-in duration-200 select-none"
      onClick={onClose}
    >
      <div
        id="room-customization-shop-card"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl bg-white border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] overflow-hidden flex flex-col max-h-[90vh] text-[#0F172A]"
      >
        {/* Modal Header */}
        <div className="relative z-10 flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0] bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF]">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
              <Palette className="w-5 h-5 text-white stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-black text-[#0F172A]">Room Customization Shop</h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-[#4F46E5] border border-indigo-200">
                  Dynamic Wallpapers
                </span>
              </div>
              <p className="text-[11px] text-[#64748B]">
                Purchase and apply live animated backgrounds using your diamond balance
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {/* User Diamonds Balance Pill */}
            <div
              onClick={() => {
                onClose();
                setCurrentScreen('wallet');
              }}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-[#0284C7] shadow-xs cursor-pointer hover:bg-sky-100 transition active:scale-95 tabular-nums"
              title="Tap to Recharge Diamonds"
            >
              <Gem className="w-4 h-4 text-[#0EA5E9] animate-pulse" />
              <span className="text-xs font-black">{playableBalance.toLocaleString()}</span>
              <span className="text-[10px] font-black text-white bg-[#0EA5E9] px-1 rounded-sm">
                +
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Navigation Pills */}
        <div className="relative z-10 px-5 py-2.5 flex items-center space-x-2 overflow-x-auto no-scrollbar border-b border-[#E2E8F0] bg-[#F8FAFC]">
          {categories.map((cat) => {
            const isSelected = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveCategory(cat);
                }}
                className={`px-3 py-1 rounded-full text-xs font-black whitespace-nowrap transition cursor-pointer ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                    : 'bg-white hover:bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A] border border-[#E2E8F0]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Live Preview Modal Overlay if preview active */}
        <AnimatePresence>
          {previewingBg && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="absolute inset-0 z-30 bg-white flex flex-col"
            >
              <div
                className="relative flex-1 overflow-hidden"
                style={{ background: getRoomBackgroundFallbackGradient(previewingBg.colors) }}
              >
                <SafeAssetImage
                  src={previewingBg.thumbnail}
                  alt=""
                  fallbackGradient={getRoomBackgroundFallbackGradient(previewingBg.colors)}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

                {/* Animated Preview Effect Overlay */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="flex flex-col items-center space-y-2 text-center p-4">
                    <span className="text-4xl animate-bounce">✨</span>
                    <span className="text-lg font-black text-white drop-shadow-md">
                      {previewingBg.name}
                    </span>
                    <p className="text-xs text-white/90 max-w-md drop-shadow">
                      {previewingBg.description}
                    </p>
                  </div>
                </div>

                {/* Close Preview Button */}
                <button
                  type="button"
                  onClick={() => setPreviewingBg(null)}
                  className="absolute top-4 right-4 px-3 py-1.5 rounded-full bg-white/90 hover:bg-white text-[#0F172A] text-xs font-bold border border-[#E2E8F0] shadow-md flex items-center space-x-1 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Exit Preview</span>
                </button>
              </div>

              {/* Bottom Preview Controls */}
              <div className="p-4 bg-white border-t border-[#E2E8F0] flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-[#0F172A]">{previewingBg.name}</h3>
                  <div className="flex items-center space-x-2 text-xs text-emerald-600 font-bold mt-0.5 tabular-nums">
                    <span>{previewingBg.price === 0 ? 'Free Room Background' : `${previewingBg.price.toLocaleString()} 💎 Diamonds`}</span>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  {ownedBackgroundIds.includes(previewingBg.id) ? (
                    <button
                      type="button"
                      onClick={() => {
                        handleApply(previewingBg);
                        setPreviewingBg(null);
                      }}
                      className="px-5 py-2 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-black shadow-md flex items-center space-x-1.5 transition active:scale-95 cursor-pointer"
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>Equip This Background</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        handleBuy(previewingBg);
                        setPreviewingBg(null);
                      }}
                      className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] hover:brightness-105 text-white text-xs font-black shadow-md flex items-center space-x-1.5 transition active:scale-95 cursor-pointer tabular-nums"
                    >
                      <Gem className="w-4 h-4 stroke-[2.5]" />
                      <span>Buy for {previewingBg.price.toLocaleString()} Diamonds</span>
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Backgrounds Catalog Grid */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8FAFC]">
          {filteredBackgrounds.map((bg) => {
            const isOwned = ownedBackgroundIds.includes(bg.id);
            const isEquipped = currentEquippedId === bg.id;

            return (
              <div
                key={bg.id}
                className={`relative flex flex-col rounded-2xl overflow-hidden border transition-all duration-200 group shadow-xs ${
                  isEquipped
                    ? 'border-[#10B981] bg-emerald-50/40 shadow-sm ring-1 ring-[#10B981]/30'
                    : isOwned
                    ? 'border-indigo-200 bg-white hover:border-[#6366F1]'
                    : 'border-[#E2E8F0] bg-white hover:border-[#6366F1]/60'
                }`}
              >
                {/* Thumbnail & Preview Action */}
                <div
                  className="relative h-36 w-full overflow-hidden"
                  style={{ background: getRoomBackgroundFallbackGradient(bg.colors) }}
                >
                  <SafeAssetImage
                    src={bg.thumbnail}
                    alt=""
                    fallbackGradient={getRoomBackgroundFallbackGradient(bg.colors)}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/25 pointer-events-none" />

                  {/* Badge */}
                  {bg.badge && (
                    <div className="absolute top-2.5 left-2.5 z-10 max-w-[calc(100%-3.25rem)] truncate px-2 py-0.5 rounded-full text-[9px] font-black bg-white/90 text-[#0F172A] backdrop-blur-md border border-[#E2E8F0] shadow-xs">
                      {bg.badge}
                    </div>
                  )}

                  {/* Live Preview Button */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setPreviewingBg(bg);
                    }}
                    className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/90 hover:bg-white text-[#0F172A] flex items-center justify-center backdrop-blur-md border border-[#E2E8F0] shadow-sm transition cursor-pointer"
                    title="Live Preview"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>

                  {/* Equipped Checkmark Marker */}
                  {isEquipped && (
                    <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-[#10B981] text-white text-[10px] font-black flex items-center space-x-1 shadow-md">
                      <Check className="w-3 h-3 stroke-[3]" />
                      <span>EQUIPPED</span>
                    </div>
                  )}
                </div>

                {/* Details & Action */}
                <div className="p-3.5 flex flex-col flex-1 justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black text-[#0F172A] truncate max-w-[170px]">
                        {bg.name}
                      </h3>
                      {!isOwned && (
                        <div className="flex items-center space-x-1 text-[#0284C7] font-black text-xs shrink-0 tabular-nums">
                          <Gem className="w-3 h-3 text-[#0EA5E9]" />
                          <span>{bg.price.toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                    {bg.nameHindi && (
                      <p className="text-[10px] text-[#4F46E5] font-medium">{bg.nameHindi}</p>
                    )}
                    <p className="text-[11px] text-[#64748B] line-clamp-2 mt-1 leading-snug">
                      {bg.description}
                    </p>
                  </div>

                  {/* Button Actions */}
                  <div className="mt-3 pt-2.5 border-t border-[#E2E8F0] flex items-center space-x-2">
                    {isEquipped ? (
                      <div className="w-full py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#059669] text-[11px] font-black text-center flex items-center justify-center space-x-1">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>Active in Room</span>
                      </div>
                    ) : isOwned ? (
                      <button
                        type="button"
                        onClick={() => handleApply(bg)}
                        className="w-full py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-[11px] font-black shadow-sm flex items-center justify-center space-x-1 transition active:scale-95 cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5 fill-current" />
                        <span>Apply / Equip</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleBuy(bg)}
                        className="w-full py-1.5 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#2563EB] hover:brightness-105 text-white text-[11px] font-black shadow-sm flex items-center justify-center space-x-1.5 transition active:scale-95 cursor-pointer tabular-nums"
                      >
                        <Gem className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Buy with Diamonds ({bg.price.toLocaleString()})</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Modal Footer Note */}
        <div className="px-5 py-3 border-t border-[#E2E8F0] bg-white flex items-center justify-between text-[11px] text-[#64748B]">
          <span>🌟 All backgrounds include live particle shaders &amp; dynamic lighting.</span>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-black text-[#4F46E5] hover:underline cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
