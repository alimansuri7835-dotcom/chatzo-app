import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { BAG_CATEGORIES, INITIAL_BAG_ITEMS, addCustomBagItem } from '../../data/bagItems';
import { appendReceivedMedal } from '../../utils/medalWallHelper';
import {
  RELATIONSHIP_CARDS_CONFIG,
  RelationshipCardDefinition,
} from '../../config/relationshipSystemConfig';
import { SendRelationshipCardModal } from '../relationship/SendRelationshipCardModal';
import { RelationshipCardArtwork } from '../relationship/RelationshipCardArtwork';
import { BagCategory, BagItem, CinematicArrivalAnimationId } from '../../types';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import {
  ChevronLeft,
  ShoppingBag,
  Sparkles,
  Crown,
  Search,
  Check,
  Play,
  Volume2,
  Mic,
  Gem,
  ArrowRight,
  ShieldCheck,
  Gift,
  X,
  Flame,
  Clock,
  Layers,
  Palette,
  Heart,
  MessageSquare,
  Zap,
} from 'lucide-react';

type DurationOption = '7days' | '30days' | 'permanent';

export const StoreScreen: React.FC = () => {
  const { user, updateUser, showToast, navigateBack, setCurrentScreen } = useApp();

  // Active Category & Filtering
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterType, setFilterType] = useState<'all' | 'diamonds' | 'animated' | 'vip'>('all');

  // Purchase Modal State
  const [purchaseModalItem, setPurchaseModalItem] = useState<BagItem | null>(null);
  const [selectedRelationshipCard, setSelectedRelationshipCard] =
    useState<RelationshipCardDefinition | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<DurationOption>('7days');
  const [payCurrency] = useState<'diamonds'>('diamonds');
  const [autoEquipAfterBuy, setAutoEquipAfterBuy] = useState<boolean>(true);
  const [isPurchasing, setIsPurchasing] = useState<boolean>(false);

  // Success Celebration Overlay
  const [purchasedSuccessItem, setPurchasedSuccessItem] = useState<{
    item: BagItem;
    duration: DurationOption;
    cost: number;
    currency: 'diamonds' | 'coins';
  } | null>(null);

  const [, setStoreRefreshCounter] = useState(0);

  // Listen for admin deployed frame updates in real-time
  useEffect(() => {
    const handleUpdate = () => setStoreRefreshCounter((c) => c + 1);
    window.addEventListener('chatzo-bag-items-updated', handleUpdate);
    return () => window.removeEventListener('chatzo-bag-items-updated', handleUpdate);
  }, []);

  // Filter items from INITIAL_BAG_ITEMS
  const storeItems = useMemo(() => {
    return INITIAL_BAG_ITEMS.filter((item) => {
      // Category match
      if (activeCategory !== 'all' && item.category !== activeCategory) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesDesc = (item.description || '').toLowerCase().includes(q);
        const matchesRarity = item.rarity.toLowerCase().includes(q);
        if (!matchesName && !matchesDesc && !matchesRarity) return false;
      }
      // Filter type
      if (filterType === 'diamonds') {
        // Items priced or diamond-oriented
        return (item.price || 0) <= 20000;
      }
      if (filterType === 'animated') {
        return !!item.isAnimated || item.frameType === 'animated' || !!item.customIconUrl;
      }
      if (filterType === 'vip') {
        return item.rarity === 'SVIP' || item.rarity === 'Legend' || item.frameType === 'vip';
      }
      return true;
    });
  }, [activeCategory, searchQuery, filterType]);

  // Calculate pricing based on item and duration
  const calculatePrice = (item: BagItem, duration: DurationOption, currency: 'diamonds' | 'coins') => {
    const baseCoins = item.price || 15000;
    const baseDiamonds = Math.max(50, Math.round(baseCoins / 10));

    let multiplier = 1;
    if (duration === '7days') multiplier = 0.4;
    else if (duration === '30days') multiplier = 1.0;
    else if (duration === 'permanent') multiplier = 2.5;

    if (currency === 'diamonds') {
      return Math.round(baseDiamonds * multiplier);
    } else {
      return Math.round(baseCoins * multiplier);
    }
  };

  // Check if item is already equipped
  const isItemEquipped = (item: BagItem): boolean => {
    switch (item.category) {
      case 'avatar-frame':
        return user.avatarFrame === item.id;
      case 'medal-wear':
        return (user.wornMedals || []).includes(item.id);
      case 'entrance-effect':
        return user.entranceEffect === item.id;
      case 'chat-bubble':
        return user.chatBubble === item.id;
      case 'sound-wave':
        return user.soundWave === item.id;
      case 'couple-entrance':
        return user.coupleEntrance === item.id;
      case 'profile-decoration':
        return user.profileDecoration === item.id;
      case 'unique-id':
        return user.uniqueId === item.id;
      case 'name-plate':
        return user.namePlate === item.id;
      default:
        return false;
    }
  };

  // Check if user already owns this item
  const isItemOwned = (item: BagItem): boolean => {
    if (isItemEquipped(item)) return true;
    if (user.unlockedItems?.includes(item.id)) return true;
    if (item.category === 'avatar-frame' && user.unlockedFrames?.includes(item.id)) return true;
    return false;
  };

  // Equip item to user profile
  const equipItemToUser = (item: BagItem) => {
    switch (item.category) {
      case 'avatar-frame':
        updateUser({ avatarFrame: item.id });
        break;
      case 'entrance-effect': {
        let arrivalAnim: CinematicArrivalAnimationId = 'dragon-chariot';
        if (item.id === 'ent-golden-dragon') arrivalAnim = 'dragon-chariot';
        else if (item.id === 'ent-private-jet') arrivalAnim = 'cyber-jet';
        else if (item.id === 'ent-cyber-car') arrivalAnim = 'aurora-supercar';
        else if (item.id === 'ent-royal-carriage') arrivalAnim = 'golden-phoenix';
        updateUser({
          entranceEffect: item.id,
          customArrivalAnimation: arrivalAnim,
        });
        break;
      }
      case 'chat-bubble':
        updateUser({ chatBubble: item.id });
        break;
      case 'sound-wave':
        updateUser({ soundWave: item.id });
        break;
      case 'couple-entrance':
        updateUser({ coupleEntrance: item.id });
        break;
      case 'profile-decoration':
        updateUser({ profileDecoration: item.id });
        break;
      case 'unique-id':
        updateUser({ uniqueId: item.id });
        break;
      case 'name-plate':
        updateUser({ namePlate: item.id });
        break;
      case 'medal-wear': {
        const current = user.wornMedals || [];
        if (!current.includes(item.id)) {
          updateUser({ wornMedals: [...current.slice(-2), item.id] });
        }
        break;
      }
    }
  };

  // Execute purchase
  const handleExecutePurchase = () => {
    if (!purchaseModalItem) return;

    const cost = calculatePrice(purchaseModalItem, selectedDuration, payCurrency);

    if (user.diamonds < cost) {
      soundEngine.playError();
      showToast(`Not enough Diamonds! Need ${cost.toLocaleString()} 💎. Please top up in Wallet.`, 'error');
      return;
    }

    setIsPurchasing(true);

    setTimeout(() => {
      // Deduct balance in Diamonds
      updateUser({ diamonds: Math.max(0, user.diamonds - cost) });

      // Add to unlocked items
      const currentUnlocked = user.unlockedItems || [];
      const updatedUnlocked = currentUnlocked.includes(purchaseModalItem.id)
        ? currentUnlocked
        : [...currentUnlocked, purchaseModalItem.id];

      const currentUnlockedFrames = user.unlockedFrames || [];
      const updatedUnlockedFrames =
        purchaseModalItem.category === 'avatar-frame' && !currentUnlockedFrames.includes(purchaseModalItem.id)
          ? [...currentUnlockedFrames, purchaseModalItem.id]
          : currentUnlockedFrames;

      const nextMedalWall =
        purchaseModalItem.category === 'medal-wear'
          ? appendReceivedMedal(user.medalWall, {
              id: purchaseModalItem.id,
              name: purchaseModalItem.name,
              icon: purchaseModalItem.icon || '🏅',
              imageUrl: purchaseModalItem.previewImage,
              source: 'Store',
              expiresAt:
                selectedDuration === '7days'
                  ? Date.now() + 7 * 24 * 60 * 60 * 1000
                  : selectedDuration === '30days'
                  ? Date.now() + 30 * 24 * 60 * 60 * 1000
                  : null,
            })
          : undefined;

      updateUser({
        unlockedItems: updatedUnlocked,
        unlockedFrames: updatedUnlockedFrames,
        ...(nextMedalWall ? { medalWall: nextMedalWall } : {}),
      });

      // Also ensure item is in INITIAL_BAG_ITEMS
      addCustomBagItem(purchaseModalItem);

      // Auto-equip if checked
      if (autoEquipAfterBuy) {
        equipItemToUser(purchaseModalItem);
      }

      soundEngine.playPurchaseSuccess();
      setIsPurchasing(false);

      const boughtItem = purchaseModalItem;
      const boughtDuration = selectedDuration;
      const boughtCost = cost;
      const boughtCurrency = payCurrency;

      setPurchaseModalItem(null);
      setPurchasedSuccessItem({
        item: boughtItem,
        duration: boughtDuration,
        cost: boughtCost,
        currency: boughtCurrency,
      });

      showToast(`🎉 Congratulations! ${boughtItem.name} purchased successfully!`, 'success');
    }, 400);
  };

  return (
    <div
      id="screen-store"
      className="min-h-screen bg-[#F8FAFC] text-[#0F172A] pb-28 max-w-md mx-auto flex flex-col font-sans select-none relative overflow-x-hidden"
    >
      {/* 1. TOP STICKY HEADER */}
      <header
        className="sticky top-0 z-40 px-3.5 py-2.5 backdrop-blur-md border-b border-[#E2E8F0] flex items-center justify-between shadow-sm"
        style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
      >
        {/* Left: Back button & Title */}
        <div className="flex items-center space-x-2.5">
          <button
            id="btn-store-back"
            onClick={() => {
              soundEngine.playClick();
              navigateBack();
            }}
            className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] shadow-xs transition active:scale-95 cursor-pointer"
            title="Back"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center space-x-1.5">
              <h1 className="text-base font-black text-[#0F172A] tracking-tight flex items-center space-x-1">
                <span>Chatzo Store</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black tracking-wide">
                  MALL 💎
                </span>
              </h1>
            </div>
            <p className="text-[10px] text-[#64748B]">Frames, Rides, Mic Waves &amp; Themes</p>
          </div>
        </div>

        {/* Right: Balance pills & Flo Bag Link */}
        <div className="flex items-center space-x-1.5">
          {/* Diamonds balance pill */}
          <button
            onClick={() => {
              soundEngine.playClick();
              setCurrentScreen('wallet');
            }}
            className="flex items-center space-x-1 px-2.5 py-1 rounded-full bg-white border border-sky-200 text-xs font-bold text-sky-700 hover:border-sky-400 shadow-xs transition active:scale-95 cursor-pointer tabular-nums"
            title="Diamonds Balance & Top Up"
          >
            <Gem className="w-3 h-3 text-sky-500" />
            <span className="text-[11px] font-black">{user.diamonds.toLocaleString()}</span>
          </button>

          {/* Flo Bag shortcut button */}
          <button
            id="btn-store-to-bag"
            onClick={() => {
              soundEngine.playClick();
              setCurrentScreen('bag');
            }}
            className="flex items-center space-x-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black shadow-sm active:scale-95 transition cursor-pointer"
            title="Go to My Bag / Wardrobe"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Bag</span>
          </button>
        </div>
      </header>

      {/* 2. CATEGORY SCROLL TABS (Starts right at the top below Header) */}
      <nav className="px-3.5 pt-3 pb-2">
        <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar py-1">
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveCategory('all');
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-black whitespace-nowrap transition cursor-pointer active:scale-95 border flex items-center space-x-1 ${
              activeCategory === 'all'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-transparent shadow-sm'
                : 'bg-white text-[#1E293B] border-[#E2E8F0] hover:bg-[#F1F5F9]'
            }`}
          >
            <span>🌟</span>
            <span>All Store Items</span>
          </button>

          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveCategory('relationship-cards');
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-black whitespace-nowrap transition cursor-pointer active:scale-95 border flex items-center space-x-1.5 ${
              activeCategory === 'relationship-cards'
                ? 'bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white border-transparent shadow-sm'
                : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
            }`}
          >
            <span>💌</span>
            <span>Relationship Cards</span>
            <span className="text-[8px] px-1.5 py-0.2 rounded-full bg-amber-300 text-amber-950 font-extrabold">
              CP
            </span>
          </button>

          {BAG_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                soundEngine.playClick();
                setActiveCategory(cat.id);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-black whitespace-nowrap transition cursor-pointer active:scale-95 border flex items-center space-x-1.5 ${
                activeCategory === cat.id
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-transparent shadow-sm'
                  : 'bg-white text-[#1E293B] border-[#E2E8F0] hover:bg-[#F1F5F9]'
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.name}</span>
              {cat.badge && (
                <span className="text-[8px] px-1 py-0.2 rounded-full bg-amber-400 text-black font-extrabold">
                  {cat.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>

      {/* 4. SEARCH & FILTER CHIPS */}
      <section className="px-3.5 pb-3 space-y-2">
        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search frames, rides, bubbles or mic rings..."
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1] shadow-xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-[#64748B] hover:text-[#0F172A]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Chips */}
        <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'All Items' },
            { id: 'diamonds', label: '💎 Budget' },
            { id: 'animated', label: '🎬 Animated / GIF' },
            { id: 'vip', label: '👑 SVIP & Legend' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => {
                soundEngine.playClick();
                setFilterType(f.id as any);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap transition cursor-pointer active:scale-95 ${
                filterType === f.id
                  ? 'bg-[#F59E0B] text-white font-black shadow-xs'
                  : 'bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0] hover:bg-slate-200/70'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {/* 4B. RELATIONSHIP CARDS SHOWCASE (COUPLE 45K • BESTU 25K • HOMIE 15K • BROTHER 15K • SISTER 15K) */}
      {(activeCategory === 'all' || activeCategory === 'relationship-cards') && (
        <section className="px-3.5 mb-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-1.5">
              <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
              <span className="text-xs font-black text-[#0F172A]">
                Relationship Cards (Send Gift)
              </span>
            </div>
            <span className="text-[10px] font-bold text-rose-600">
              Global Celebration ✨
            </span>
          </div>

          {(() => {
            const matchedCards = RELATIONSHIP_CARDS_CONFIG.filter((card) => {
              if (!searchQuery.trim()) return true;
              const q = searchQuery.toLowerCase();
              return (
                card.label.toLowerCase().includes(q) ||
                card.cardName.toLowerCase().includes(q) ||
                card.tagline.toLowerCase().includes(q)
              );
            });
            const topRowCards = matchedCards.filter(
              (c) => c.relationshipType === 'cp' || c.relationshipType === 'bestu'
            );
            const bottomRowCards = matchedCards.filter(
              (c) => c.relationshipType !== 'cp' && c.relationshipType !== 'bestu'
            );

            return (
              <div className="space-y-2.5">
                {/* Top Row: CP & BESTU side-by-side */}
                {topRowCards.length > 0 && (
                  <div className="flex items-stretch justify-center gap-2.5">
                    {topRowCards.map((card) => (
                      <div
                        key={card.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setSelectedRelationshipCard(card);
                        }}
                        className="w-[108px] rounded-xl p-1 border border-amber-300/80 bg-gradient-to-b from-[#2b0f2a] to-[#14081a] shadow-[0_4px_14px_rgba(244,63,94,0.2)] flex flex-col justify-between cursor-pointer active:scale-95 transition overflow-hidden group"
                      >
                        <div className="relative w-full aspect-[3/4] rounded-lg overflow-hidden bg-black/40 border border-amber-200/40">
                          <RelationshipCardArtwork
                            card={card}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 select-none"
                            loading="lazy"
                          />
                          <span className="absolute top-1 right-1 px-1 py-0.2 rounded-full bg-black/75 border border-amber-300/80 text-amber-200 text-[7.5px] font-black tabular-nums leading-tight">
                            +{(card.cpPoints / 1000).toFixed(0)}K CP
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            soundEngine.playClick();
                            setSelectedRelationshipCard(card);
                          }}
                          className={`mt-1 w-full py-1 rounded-lg bg-gradient-to-r ${card.gradient} text-white text-[9px] font-black shadow-xs flex items-center justify-center space-x-0.5 cursor-pointer hover:brightness-110`}
                        >
                          <Gift className="w-2.5 h-2.5" />
                          <span>Send {card.shortTitle}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Bottom Row: 3 Cards (HOMIE • BROTHER • SISTER) */}
                {bottomRowCards.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 max-w-[332px] mx-auto">
                    {bottomRowCards.map((card) => (
                      <div
                        key={card.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setSelectedRelationshipCard(card);
                        }}
                        className="rounded-xl p-1 border border-amber-300/75 bg-gradient-to-b from-[#1e1030] to-[#12091f] shadow-sm flex flex-col justify-between cursor-pointer active:scale-95 transition overflow-hidden group"
                      >
                        <div className="relative w-full aspect-[3/4] rounded-lg overflow-hidden bg-black/40 border border-amber-200/35">
                          <RelationshipCardArtwork
                            card={card}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 select-none"
                            loading="lazy"
                          />
                          <span className="absolute top-1 right-1 px-1 py-0.2 rounded-full bg-black/75 border border-amber-300/70 text-amber-200 text-[7px] font-black tabular-nums leading-tight">
                            +{(card.cpPoints / 1000).toFixed(0)}K CP
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            soundEngine.playClick();
                            setSelectedRelationshipCard(card);
                          }}
                          className={`mt-1 w-full py-1 rounded-lg bg-gradient-to-r ${card.gradient} text-white text-[8.5px] font-black shadow-xs flex items-center justify-center space-x-0.5 cursor-pointer hover:brightness-110`}
                        >
                          <Gift className="w-2.5 h-2.5" />
                          <span>Send</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      )}

      {/* 5. STORE ITEMS GRID */}
      {activeCategory !== 'relationship-cards' && (
      <section className="px-3.5 flex-1">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-black text-[#0F172A]">
            Available Store Items ({storeItems.length})
          </span>
          <span className="text-[10px] text-[#64748B]">Tap item to preview or buy</span>
        </div>

        {storeItems.length === 0 ? (
          <div className="py-12 text-center space-y-2 bg-white rounded-2xl border border-dashed border-[#E2E8F0] p-4 shadow-xs">
            <ShoppingBag className="w-10 h-10 text-[#64748B]/50 mx-auto" />
            <p className="text-xs font-bold text-[#0F172A]">No items match your search or filter</p>
            <button
              onClick={() => {
                setSearchQuery('');
                setFilterType('all');
                setActiveCategory('all');
              }}
              className="text-[11px] text-[#6366F1] font-bold underline"
            >
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {storeItems.map((item) => {
              const isEquipped = isItemEquipped(item);
              const isOwned = isItemOwned(item);
              const diamond7DayPrice = calculatePrice(item, '7days', 'diamonds');

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    soundEngine.playClick();
                    if (!isEquipped && !isOwned) {
                      setPurchaseModalItem(item);
                    } else if (isOwned && !isEquipped) {
                      equipItemToUser(item);
                      showToast(`✨ Equipped: ${item.name}!`, 'success');
                    }
                  }}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer relative flex flex-col justify-between active:scale-98 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.06)] ${
                    isEquipped
                      ? 'border-[#10B981]'
                      : 'border-[#E2E8F0] hover:border-indigo-300'
                  }`}
                >
                  {/* Top Badges */}
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`text-[8px] font-black px-1.5 py-0.2 rounded-full uppercase tracking-wider text-white shadow-xs ${
                        item.rarity === 'SVIP'
                          ? 'bg-gradient-to-r from-amber-500 to-red-600'
                          : item.rarity === 'Legend'
                          ? 'bg-gradient-to-r from-purple-600 to-pink-600'
                          : item.rarity === 'Mythic'
                          ? 'bg-gradient-to-r from-yellow-500 to-orange-500'
                          : 'bg-gradient-to-r from-blue-600 to-indigo-600'
                      }`}
                    >
                      {item.rarity}
                    </span>

                    {isEquipped ? (
                      <span className="px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 text-[8px] font-black border border-emerald-200 flex items-center space-x-0.5">
                        <Check className="w-2.5 h-2.5" />
                        <span>Equipped</span>
                      </span>
                    ) : isOwned ? (
                      <span className="px-1.5 py-0.2 rounded-full bg-sky-50 text-sky-700 text-[8px] font-black border border-sky-200">
                        In Bag
                      </span>
                    ) : item.isAnimated ? (
                      <span className="px-1.5 py-0.2 rounded-full bg-indigo-50 text-[#6366F1] text-[8px] font-black border border-indigo-200">
                        🎬 Animated
                      </span>
                    ) : null}
                  </div>

                  {/* Thumbnail / Mini Preview */}
                  <div className="py-2 flex items-center justify-center">
                    {item.category === 'avatar-frame' ? (
                      <div className="w-16 h-16 rounded-full bg-slate-900/90 relative flex items-center justify-center shadow-xs">
                        <AvatarWithFrame
                          size="sm"
                          avatarUrl={user.avatar}
                          name={user.name}
                          frameItem={item}
                          showBadge={false}
                          removeBlackBg={item.removeBlackBg ?? true}
                          blendMode={item.blendMode ?? 'screen'}
                          cutoutCenter={item.cutoutCenter ?? true}
                        />
                      </div>
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-3xl">
                        <span>{item.icon}</span>
                      </div>
                    )}
                  </div>

                  {/* Item Details */}
                  <div className="mt-1 space-y-1">
                    <h4 className="text-xs font-bold text-[#0F172A] truncate">{item.name}</h4>
                    <p className="text-[10px] text-[#64748B] line-clamp-1">
                      {item.description || 'Luxury boutique item'}
                    </p>

                    {/* Pricing & Buy Button */}
                    <div className="pt-1.5">
                      {isEquipped ? (
                        <div className="w-full py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black text-center">
                          Active Now
                        </div>
                      ) : isOwned ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            equipItemToUser(item);
                            showToast(`✨ Equipped: ${item.name}!`, 'success');
                          }}
                          className="w-full py-1.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-[10px] font-black shadow-xs transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>Equip</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPurchaseModalItem(item);
                          }}
                          className="w-full py-1.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-amber-500 hover:brightness-105 text-white text-[10px] font-black shadow-xs transition active:scale-95 cursor-pointer flex items-center justify-between px-2 tabular-nums"
                        >
                          <div className="flex items-center space-x-1">
                            <span>💎</span>
                            <span>{diamond7DayPrice.toLocaleString()}</span>
                          </div>
                          <span className="text-[9px] uppercase font-black bg-black/15 px-1.5 py-0.2 rounded">
                            Buy
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* 6. PURCHASE DURATION & CONFIRMATION MODAL */}
      {purchaseModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-[#E2E8F0] p-4 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto text-[#0F172A]">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center space-x-2">
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-xl">
                  {purchaseModalItem.icon}
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#0F172A]">{purchaseModalItem.name}</h3>
                  <span className="text-[10px] text-[#64748B]">
                    Category: <span className="capitalize">{purchaseModalItem.category.replace('-', ' ')}</span>
                  </span>
                </div>
              </div>
              <button
                onClick={() => setPurchaseModalItem(null)}
                className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-slate-200 text-[#64748B] hover:text-[#0F172A] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Item Showcase Preview */}
            <div
              className="py-2 flex items-center justify-center rounded-2xl border border-[#E2E8F0] p-3"
              style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
            >
              {purchaseModalItem.category === 'avatar-frame' ? (
                <div className="w-22 h-22 rounded-full bg-slate-900/90 relative flex items-center justify-center shadow-md">
                  <AvatarWithFrame
                    size="lg"
                    avatarUrl={user.avatar}
                    name={user.name}
                    frameItem={purchaseModalItem}
                    showBadge={false}
                    removeBlackBg={purchaseModalItem.removeBlackBg ?? true}
                    blendMode={purchaseModalItem.blendMode ?? 'screen'}
                    cutoutCenter={purchaseModalItem.cutoutCenter ?? true}
                  />
                </div>
              ) : (
                <div className="text-5xl">{purchaseModalItem.icon}</div>
              )}
            </div>

            {/* Select Duration */}
            <div className="space-y-1.5">
              <label className="text-xs font-black text-[#0F172A] block">Select Duration (अवधि चुनें)</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: '7days', label: '7 Days', badge: 'TRIAL' },
                  { id: '30days', label: '30 Days', badge: 'POPULAR' },
                  { id: 'permanent', label: 'Permanent', badge: 'LIFETIME' },
                ].map((d) => {
                  const priceDiam = calculatePrice(purchaseModalItem, d.id as DurationOption, 'diamonds');
                  const isCur = selectedDuration === d.id;

                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedDuration(d.id as DurationOption);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition relative cursor-pointer active:scale-95 flex flex-col justify-between ${
                        isCur
                          ? 'bg-indigo-50 border-[#6366F1] shadow-sm ring-1 ring-[#6366F1]'
                          : 'bg-[#F1F5F9] border-[#E2E8F0] hover:border-indigo-300'
                      }`}
                    >
                      <span className="text-[8px] font-black uppercase text-[#F59E0B] block mb-0.5">
                        {d.badge}
                      </span>
                      <span className="text-xs font-black text-[#0F172A]">{d.label}</span>
                      <div className="mt-1 flex items-center space-x-1 text-[11px] font-bold text-[#6366F1] tabular-nums">
                        <span>💎</span>
                        <span>{priceDiam.toLocaleString()}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Payment Method (Diamonds Only) */}
            <div className="space-y-1.5">
              <label className="text-xs font-black text-[#0F172A] block">Payment Method (भुगतान का प्रकार)</label>
              <div className="p-2.5 rounded-xl border bg-sky-50 border-sky-500 text-sky-900 ring-1 ring-sky-400 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Gem className="w-4 h-4 text-sky-500" />
                  <div className="text-left">
                    <span className="text-xs font-black text-[#0F172A] block">Diamonds</span>
                    <span className="text-[10px] text-sky-700 tabular-nums">Bal: {(user.diamonds ?? 0).toLocaleString()}</span>
                  </div>
                </div>
                <span className="text-xs font-black text-sky-700 tabular-nums">
                  {calculatePrice(purchaseModalItem, selectedDuration, 'diamonds').toLocaleString()} 💎
                </span>
              </div>
            </div>

            {/* Auto-equip Checkbox */}
            <label className="flex items-center space-x-2.5 p-2.5 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] cursor-pointer">
              <input
                type="checkbox"
                checked={autoEquipAfterBuy}
                onChange={(e) => setAutoEquipAfterBuy(e.target.checked)}
                className="w-4 h-4 text-[#6366F1] rounded border-[#E2E8F0] focus:ring-[#6366F1] cursor-pointer"
              />
              <span className="text-xs text-[#1E293B] font-semibold">
                Auto-equip immediately on my profile after purchase
              </span>
            </label>

            {/* Price Summary & Submit Button */}
            <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#64748B] font-bold">Total Payable:</span>
                <span className="text-sm font-black text-[#0F172A] tabular-nums">
                  {calculatePrice(purchaseModalItem, selectedDuration, 'diamonds').toLocaleString()}{' '}
                  💎 Diamonds
                </span>
              </div>

              {/* Insufficient balance warning if applicable */}
              {(user.diamonds ?? 0) < calculatePrice(purchaseModalItem, selectedDuration, 'diamonds') && (
                <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between">
                  <span className="text-[11px] text-rose-700 font-bold">
                    Insufficient Diamonds! Top up in Wallet.
                  </span>
                  <button
                    onClick={() => {
                      setPurchaseModalItem(null);
                      setCurrentScreen('wallet');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#F43F5E] text-white text-[10px] font-black cursor-pointer"
                  >
                    Recharge
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={
                  isPurchasing ||
                  (user.diamonds ?? 0) < calculatePrice(purchaseModalItem, selectedDuration, 'diamonds')
                }
                onClick={handleExecutePurchase}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-black shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center space-x-2"
              >
                {isPurchasing ? (
                  <span>Processing Payment...</span>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-200" />
                    <span>Confirm Purchase &amp; Collect Item</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. PURCHASE CELEBRATION MODAL */}
      {purchasedSuccessItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in zoom-in-95">
          <div className="w-full max-w-sm bg-white rounded-3xl border border-amber-300 p-5 shadow-2xl text-center space-y-4 relative overflow-hidden text-[#0F172A]">
            {/* Gold particle glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-32 bg-amber-300/20 rounded-full blur-2xl pointer-events-none" />

            <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#F59E0B] to-amber-300 border-2 border-white mx-auto flex items-center justify-center shadow-lg text-white">
              <Sparkles className="w-8 h-8" />
            </div>

            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 block mb-0.5">
                🎉 Purchase Successful!
              </span>
              <h2 className="text-lg font-black text-[#0F172A]">{purchasedSuccessItem.item.name}</h2>
              <p className="text-xs text-[#64748B] mt-1">
                Duration: <span className="font-bold text-[#6366F1] uppercase">{purchasedSuccessItem.duration}</span>
              </p>
            </div>

            {/* Item Preview */}
            <div className="py-2 flex items-center justify-center">
              {purchasedSuccessItem.item.category === 'avatar-frame' ? (
                <div className="p-2.5 rounded-full bg-slate-900/90 shadow-md">
                  <AvatarWithFrame
                    size="xl"
                    avatarUrl={user.avatar}
                    name={user.name}
                    frameItem={purchasedSuccessItem.item}
                    showBadge={false}
                    removeBlackBg={purchasedSuccessItem.item.removeBlackBg ?? true}
                    blendMode={purchasedSuccessItem.item.blendMode ?? 'screen'}
                    cutoutCenter={purchasedSuccessItem.item.cutoutCenter ?? true}
                  />
                </div>
              ) : (
                <div className="text-6xl">{purchasedSuccessItem.item.icon}</div>
              )}
            </div>

            <div className="text-[11px] text-[#64748B] bg-[#F1F5F9] p-2.5 rounded-xl border border-[#E2E8F0]">
              Paid{' '}
              <span className="font-bold text-[#0F172A] tabular-nums">
                {purchasedSuccessItem.cost.toLocaleString()} 💎
              </span>
              . Item safely placed in your Flo Bag wardrobe!
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  equipItemToUser(purchasedSuccessItem.item);
                  showToast(`✨ Equipped ${purchasedSuccessItem.item.name}!`, 'success');
                  setPurchasedSuccessItem(null);
                }}
                className="w-full py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-black shadow-sm transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Equip to Profile Now</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setPurchasedSuccessItem(null);
                    setCurrentScreen('bag');
                  }}
                  className="py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#6366F1] border border-indigo-200 text-xs font-bold transition active:scale-95 cursor-pointer"
                >
                  🎒 View in Bag
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setPurchasedSuccessItem(null);
                  }}
                  className="py-2 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-[#1E293B] border border-[#E2E8F0] text-xs font-bold transition active:scale-95 cursor-pointer"
                >
                  🛍️ Keep Shopping
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. SEND RELATIONSHIP CARD GIFT MODAL */}
      <SendRelationshipCardModal
        card={selectedRelationshipCard}
        onClose={() => setSelectedRelationshipCard(null)}
      />
    </div>
  );
};
