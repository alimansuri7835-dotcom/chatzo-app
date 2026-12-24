import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  REMOVED_NORMAL_GIFT_IDS,
  CHATZO_SPECIAL_GIFT_IDS,
  CHATZO_SPECIAL_GIFTS,
} from '../../data/mockData';
import { normalizeGiftData } from '../../services/giftService';
import { User, ManagedGift, BackpackInventoryItem } from '../../types';
import {
  X,
  ChevronRight,
  Gem,
  Gift as GiftIcon,
  Plus,
  Minus,
  Users,
  Check,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { GiftVisualIcon } from './GiftVisualIcon';
import { AlphaKeyGiftMedia } from '../common/AlphaKeyGiftMedia';
import { shouldDefaultRemoveBlackBg } from '../../utils/giftLumaMatte';
import { isCouplePair } from '../../utils/giftTypes';
import {
  RELATIONSHIP_CARDS_CONFIG,
  RelationshipCardDefinition,
} from '../../config/relationshipSystemConfig';
import { RelationshipCardArtwork } from '../relationship/RelationshipCardArtwork';
import { SendRelationshipCardModal } from '../relationship/SendRelationshipCardModal';
import { getAllVaultEntries, getAllVaultFrames } from '../../config/adminFrameVault';
import { getRemainingDaysLabel, isInventoryItemExpired } from '../../utils/inventoryHelper';
import { resolveBagFlowType, resolveBagItemMedia } from '../../utils/bagFlowHelper';

interface GiftModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUser?: User | null;
}

interface CategoryTabDef {
  key: string;
  label: string;
  badge?: string;
  icon?: string;
}

interface RecipientOption {
  user: User;
  seatNumber: number; // 1, 2, 3...
  isSelf: boolean;
  label: string;
}

const isValidImageUrl = (url?: string): boolean => {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.length < 5) return false;
  if (trimmed.includes('.mp4') || trimmed.includes('.webm') || trimmed.startsWith('data:video')) return false;
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/assets/') ||
    (trimmed.startsWith('/') && trimmed.includes('.'))
  );
};

const isValidVideoUrl = (url?: string): boolean => {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.includes('.mp4') ||
    trimmed.includes('.webm') ||
    trimmed.startsWith('data:video')
  );
};

export const GiftModal: React.FC<GiftModalProps> = ({ isOpen, onClose, targetUser }) => {
  const {
    user,
    updateUser,
    sendGift,
    activeRoom,
    setCurrentScreen,
    liveGifts,
    mySeatIndex,
    showToast,
  } = useApp();

  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [bagSubFilter, setBagSubFilter] = useState<
    'all' | 'gift' | 'frame' | 'entry' | 'bonus' | 'chest-bonus' | 'lucky-gift'
  >('all');
  const [selectedBagItemId, setSelectedBagItemId] = useState<string>('');
  const [selectedRelCard, setSelectedRelCard] = useState<RelationshipCardDefinition | null>(null);
  const [showFadeStudio, setShowFadeStudio] = useState<boolean>(false);

  // Normalize gift category to match standard tabs
  const normalizeCategory = (cat?: string): string => {
    if (!cat) return 'Classic';
    const c = cat.trim().toLowerCase();
    if (c === 'chatzo special' || c === 'chatzo_special' || c.includes('chatzo special')) {
      return 'Chatzo Special';
    }
    if (c.includes('official') || c.includes('cinematic') || c.includes('ai creation')) {
      return 'Chatzo Official Gifts';
    }
    if (c === 'activity' || c === 'event' || c === 'special') return 'Activity';
    if (
      c === 'classic' ||
      c === 'class' ||
      c === 'class gift' ||
      c === 'popular' ||
      c === 'hot' ||
      c === 'luxury' ||
      c === 'vip' ||
      c === 'svip' ||
      c === 'exclusive'
    )
      return 'Classic';
    if (c === 'interaction' || c === 'fun' || c === 'game' || c === 'mini') return 'Interaction';
    if (c === 'intimate' || c === 'friendship') return 'Intimate';
    if (c === 'cp gifting' || c === 'cp' || c === 'couple' || c === 'love' || c === 'romantic') return 'CP Gifting';
    if (c === 'event' || c === 'activity') return 'Activity';
    if (c === 'bag' || c === 'backpack') return 'Bag';
    return cat.trim();
  };

  // Load gifts strictly from liveGifts (Firestore-synced), filtering out Ready: OFF / deleted gifts
  const allGifts: ManagedGift[] = useMemo(() => {
    const rawSource = Array.isArray(liveGifts) ? [...liveGifts] : [];
    return rawSource.filter(
      (g) =>
        g &&
        g.id &&
        !REMOVED_NORMAL_GIFT_IDS.has(g.id) &&
        !g.deleted &&
        g.active !== false &&
        g.isActive !== false
    );
  }, [liveGifts]);

  // Unified real-time User Bag entries:
  // Master Admin entries, frames, gifts, bonuses + Chest Box bonuses + Lucky / Received gifts
  const userBagItems = useMemo<BackpackInventoryItem[]>(() => {
    const items: BackpackInventoryItem[] = [];
    const seenKeys = new Set<string>();
    const rawBag = Array.isArray(user?.backpackItems) ? user.backpackItems : [];

    for (const entry of rawBag) {
      if (!entry || !entry.id) continue;
      if (isInventoryItemExpired(entry)) continue;
      if (entry.quantity !== undefined && Number(entry.quantity) <= 0) continue;
      items.push(entry);
      seenKeys.add(entry.id);
      if (entry.itemId) seenKeys.add(entry.itemId);
      if (entry.giftId) seenKeys.add(`gift:${entry.giftId}`);
    }

    // Backfill any owned/equipped vault Avatar Frames not already in backpackItems
    const ownedFrameIds = new Set<string>();
    (user?.unlockedFrames || []).forEach((id) => id && ownedFrameIds.add(id));
    if (user?.activeAvatarFrame) ownedFrameIds.add(user.activeAvatarFrame);
    if (user?.avatarFrame) ownedFrameIds.add(user.avatarFrame);

    getAllVaultFrames().forEach((vf) => {
      if (ownedFrameIds.has(vf.id) && !seenKeys.has(vf.id)) {
        seenKeys.add(vf.id);
        items.push({
          id: vf.id,
          itemId: vf.id,
          name: vf.name,
          category: 'avatar-frame',
          bagType: 'frame',
          icon: '🖼️',
          imageUrl: vf.imageUrl,
          thumbnailUrl: vf.imageUrl,
          videoUrl: vf.videoUrl,
          obtainedAt: Date.now() - 1000,
          expiresAt: null,
          status: 'active',
          source: 'Master Admin Frame',
        });
      }
    });

    // Backfill any equipped vault Entry Effects not already in backpackItems
    const ownedEntryIds = new Set<string>();
    if (user?.activeEntryEffect) ownedEntryIds.add(user.activeEntryEffect);
    if (user?.entranceEffect) ownedEntryIds.add(user.entranceEffect);

    getAllVaultEntries().forEach((ve) => {
      if (ownedEntryIds.has(ve.id) && !seenKeys.has(ve.id)) {
        seenKeys.add(ve.id);
        items.push({
          id: ve.id,
          itemId: ve.id,
          name: ve.name,
          category: 'entrance-effect',
          bagType: 'entry',
          icon: '',
          videoUrl: ve.videoUrl,
          animationUrl: ve.videoUrl,
          obtainedAt: Date.now() - 1000,
          expiresAt: null,
          status: 'active',
          source: 'Master Admin Entry',
        });
      }
    });

    // Backfill any previously received Gift Wall entries if not already present in backpackItems
    const wallEntries = Array.isArray(user?.giftWall) ? user.giftWall : [];
    for (const w of wallEntries) {
      const wallGiftId = w?.giftId || w?.id;
      if (!w || !wallGiftId || seenKeys.has(`gift:${wallGiftId}`)) continue;
      seenKeys.add(`gift:${wallGiftId}`);
      const senderLabel = w.lightUpSenderName || w.senderName;
      items.push({
        id: `received-wall-${wallGiftId}`,
        itemId: wallGiftId,
        giftId: wallGiftId,
        name: w.name || 'Received Gift',
        category: 'received-gift',
        bagType: 'received-gift',
        icon: w.icon || '🎁',
        thumbnailUrl: w.imageUrl || '',
        imageUrl: w.imageUrl || '',
        videoUrl: w.videoUrl || '',
        coinPrice: Number(w.coinPrice || 100),
        quantity: Math.max(1, Number(w.count || 1)),
        isSendable: false,
        obtainedAt: Number(w.sentAt || w.lightUpSentAt || Date.now() - 2000),
        expiresAt: null,
        status: 'active',
        source: senderLabel ? `Received • ${senderLabel}` : 'Received Gift',
        senderName: senderLabel,
      });
    }

    return items.sort((a, b) => Number(b.obtainedAt || 0) - Number(a.obtainedAt || 0));
  }, [
    user?.backpackItems,
    user?.unlockedFrames,
    user?.activeAvatarFrame,
    user?.avatarFrame,
    user?.activeEntryEffect,
    user?.entranceEffect,
    user?.giftWall,
  ]);

  const filteredBagItems = useMemo(() => {
    if (bagSubFilter === 'all') return userBagItems;
    return userBagItems.filter((item) => {
      const flowType = resolveBagFlowType(item);
      if (bagSubFilter === 'gift') return flowType === 'gift' || flowType === 'received-gift';
      if (bagSubFilter === 'frame') return flowType === 'frame' || flowType === 'medal';
      return flowType === bagSubFilter;
    });
  }, [userBagItems, bagSubFilter]);

  const selectedBagItem: BackpackInventoryItem | null =
    filteredBagItems.find((b) => b.id === selectedBagItemId) || filteredBagItems[0] || null;

  // Category tabs
  const categories = useMemo<CategoryTabDef[]>(() => {
    const standardKeys = [
      'Activity',
      'Classic',
      'Interaction',
      'Intimate',
      'CP Gifting',
      'Popular',
      'Luxury',
      'Couple',
      'Event',
      'VIP',
      'Chatzo Special',
    ];
    const customList: CategoryTabDef[] = [];

    allGifts.forEach((g) => {
      const norm = normalizeCategory(g.category);
      if (!standardKeys.includes(norm) && norm !== 'Bag') {
        if (!customList.some((c) => c.key.toLowerCase() === norm.toLowerCase())) {
          customList.push({
            key: norm,
            label: norm,
            badge: 'NEW',
          });
        }
      }
    });

    return [
      { key: 'All', label: 'All' },
      { key: 'Chatzo Special', label: 'Chatzo Special', badge: 'SPECIAL', icon: '👑' },
      { key: 'CP Cards', label: 'CP Cards', icon: '💍', badge: 'CP' },
      { key: 'Popular', label: 'Popular', badge: 'HOT' },
      { key: 'Luxury', label: 'Luxury', badge: '3D' },
      { key: 'Couple', label: 'Couple', icon: '💕' },
      { key: 'Event', label: 'Event', icon: '🏆' },
      { key: 'VIP', label: 'VIP', icon: '👑' },
      { key: 'Activity', label: 'Activity' },
      { key: 'Classic', label: 'Classic', badge: 'NEW' },
      { key: 'Interaction', label: 'Interaction', badge: 'NEW' },
      { key: 'Intimate', label: 'Intimate', badge: 'NEW' },
      { key: 'CP Gifting', label: 'CP Gifting', badge: 'NEW' },
      ...customList.filter((c) => c.key !== 'Chatzo Special'),
      {
        key: 'Bag',
        label: 'Bag',
        icon: '🎒',
        badge: userBagItems.length > 0 ? String(userBagItems.length) : 'NEW',
      },
    ];
  }, [allGifts, userBagItems.length]);

  const chatzoSpecialGifts = useMemo<ManagedGift[]>(() => {
    const byId = new Map(allGifts.map((g) => [g.id, g]));
    const core = CHATZO_SPECIAL_GIFT_IDS.map((id) => {
      const liveMatch = byId.get(id);
      if (liveMatch) return liveMatch;
      const bundled = CHATZO_SPECIAL_GIFTS.find((g) => g.id === id);
      return bundled ? normalizeGiftData(bundled) : null;
    }).filter((g): g is ManagedGift => g !== null);

    const coreIds = new Set(core.map((g) => g.id));
    const extras = allGifts.filter(
      (g) => !coreIds.has(g.id) && normalizeCategory(g.category) === 'Chatzo Special'
    );
    return [...core, ...extras];
  }, [allGifts]);

  const categoryGifts = useMemo(() => {
    if (activeCategory === 'Chatzo Special') {
      return chatzoSpecialGifts;
    }
    if (activeCategory === 'All') {
      return [...allGifts].sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
    }
    const activeLower = activeCategory.toLowerCase();
    const filtered = allGifts.filter((g) => {
      const isChatzoSpecial = CHATZO_SPECIAL_GIFT_IDS.includes(g.id);
      const rawCat = String(g.category || '').trim().toLowerCase();
      const norm = normalizeCategory(g.category).toLowerCase();
      const rawCats = Array.isArray(g.categories) ? g.categories.map((c) => String(c).toLowerCase()) : [];

      if (activeLower === 'popular') {
        return !isChatzoSpecial && (rawCat === 'popular' || rawCats.includes('popular') || norm === 'classic');
      }
      if (activeLower === 'luxury') {
        return (
          !isChatzoSpecial &&
          (rawCat === 'luxury' ||
            rawCats.includes('luxury') ||
            Boolean(g.svgaUrl || g.videoUrl || g.animationUrl) ||
            (g.coinPrice || 0) >= 5000)
        );
      }
      if (activeLower === 'couple') {
        return !isChatzoSpecial && (rawCat === 'couple' || rawCats.includes('couple') || norm === 'cp gifting' || Boolean(g.cpOnly));
      }
      if (activeLower === 'event') {
        return !isChatzoSpecial && (rawCat === 'event' || rawCats.includes('event') || norm === 'activity');
      }
      if (activeLower === 'vip') {
        return !isChatzoSpecial && (rawCat === 'vip' || rawCats.includes('vip') || (g.coinPrice || 0) >= 10000);
      }

      return (
        norm === activeLower ||
        rawCat === activeLower ||
        rawCats.includes(activeLower) ||
        (g.categories && g.categories.some((c) => normalizeCategory(c).toLowerCase() === activeLower))
      );
    });
    if (activeCategory.toLowerCase() === 'chatzo official gifts') {
      const officialPriority = [
        'gift-official-holy-kaaba-150k',
        'gift-official-golden-temple-150k',
        'gift-official-ram-mandir-150k',
        'gift-official-sacred-cathedral-150k',
      ];
      return [...filtered].sort((a, b) => {
        const ia = officialPriority.indexOf(a.id);
        const ib = officialPriority.indexOf(b.id);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return 0;
      });
    }
    // Put Classic 4-side fade video gifts & pack2 gifts in clean order
    if (activeCategory.toLowerCase() === 'classic') {
      const priorityOrder = [
        'gift-royal-love-story-100k',
        'gift-sunset-rider-love-85k',
        'gift-rainy-bike-romance-80k',
        'gift-aurora-santa-sleigh-75k',
        'gift-moonlight-campfire-70k',
        'gift-merry-santa-dance-60k',
        'gift-starlight-santa-ride-55k',
        'gift-midnight-bouquet-love-40k',
        'gift-royal-palace-waltz-90k',
        'gift-golden-kingdom-2027-65k',
        'gift-birthday-ship-fiesta-50k',
        'gift-airoplain-heart-45k',
        'gift-christmas-merry-45k-diamonds',
        'gift-phoenix-fire-eagle-35k',
        'gift-fire-eagle-30k',
        'gift-black-panther-25k',
        'gift-red-saree-queen-20k',
        'gift-magic-genie-lamp-15k',
        'gift-pack2-ring-100000',
        'gift-pack2-necklace-70000',
        'gift-pack2-chest-50000',
        'gift-pack2-keys-10000',
        'gift-pack2-cake-5000',
        'gift-pack2-cigar-5000',
        'gift-pack2-axe-2000',
        'gift-pack2-bomb-2000',
        'gift-pack2-clock-1500',
        'gift-pack2-wilted-rose-1500',
        'gift-pack2-cat-1500',
        'gift-pack2-dog-1500',
        'gift-pack2-arrow-heart-1000',
        'gift-pack2-cocktail-800',
        'gift-pack2-teddy-800',
        'gift-pack2-flowers-600',
        'gift-pack2-ice-cream-500',
        'gift-pack2-beer-400',
        'gift-pack2-burger-400',
        'gift-pack2-shot-300',
        'gift-pack2-tea-coffee-200',
        'gift-pack2-glass-100',
        'gift-wow-banana-400',
        'gift-red-kiss-400',
        'gift-pack-gift-box-10',
        'gift-pack-gold-coin-100',
        'gift-pack-crown-heart-150',
        'gift-pack-pink-rose-200',
        'gift-pack-love-hug-200',
        'gift-pack-love-hug-duo-200',
        'gift-pack-finger-heart-300',
        'gift-pack-finger-heart-purple-300',
        'gift-pack-red-rose-400',
        'gift-pack-i-love-u-400',
        'gift-pack-i-love-u-glow-400',
        'gift-pack-hand-heart-500',
        'gift-pack-hand-heart-glow-500',
        'gift-pack-treasure-chest-700',
        'gift-pack-planet-heart-850',
        'gift-pack-golden-pyramid-1000',
      ];
      filtered.sort((a, b) => {
        const idxA = priorityOrder.indexOf(a.id);
        const idxB = priorityOrder.indexOf(b.id);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return 0;
      });
    } else if (activeCategory.toLowerCase() === 'cp gifting') {
      const cpPriorityOrder = [
        'gift-cp-candle-love-200k',
        'gift-cp-true-love-150k',
      ];
      filtered.sort((a, b) => {
        const idxA = cpPriorityOrder.indexOf(a.id);
        const idxB = cpPriorityOrder.indexOf(b.id);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return 0;
      });
    }
    return filtered;
  }, [allGifts, activeCategory]);

  const [selectedGiftId, setSelectedGiftId] = useState<string>(
    categoryGifts[0]?.id || allGifts[0]?.id || ''
  );

  const selectedGift: ManagedGift | null =
    categoryGifts.find((g) => g.id === selectedGiftId) ||
    categoryGifts[0] ||
    allGifts[0] ||
    null;

  const [combo, setCombo] = useState<number>(1);
  const [isComboMenuOpen, setIsComboMenuOpen] = useState<boolean>(false);

  // Build Seated Recipient List (STRICTLY seated mic users only)
  const roomRecipients = useMemo<RecipientOption[]>(() => {
    const list: RecipientOption[] = [];
    const seenUserIds = new Set<string>();

    const seats = activeRoom?.seats || [];
    const foundUserSeatIdx = seats.findIndex(
      (s) => s?.user?.id === user.id || (user.uniqueId && s?.user?.uniqueId === user.uniqueId)
    );
    const effectiveMySeatIndex =
      mySeatIndex !== null && mySeatIndex !== undefined && mySeatIndex >= 0
        ? mySeatIndex
        : foundUserSeatIdx !== undefined && foundUserSeatIdx >= 0
        ? foundUserSeatIdx
        : null;

    seats.forEach((seat, idx) => {
      const isMyEffectiveSeat = effectiveMySeatIndex !== null && idx === effectiveMySeatIndex;
      const occupant = isMyEffectiveSeat
        ? user
        : seat?.user && seat.user.id !== user.id
        ? seat.user
        : null;

      if (occupant && !seenUserIds.has(occupant.id)) {
        seenUserIds.add(occupant.id);
        const isMe = occupant.id === user.id;
        const displayId = occupant.uniqueId || occupant.username || occupant.name;
        list.push({
          user: occupant,
          seatNumber: idx + 1,
          isSelf: isMe,
          label: isMe ? `${displayId} (Me)` : `${displayId}`,
        });
      }
    });

    return list;
  }, [activeRoom?.seats, user, mySeatIndex]);

  // Selected recipient user IDs
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>(() => {
    if (targetUser && roomRecipients.some((r) => r.user.id === targetUser.id)) {
      return [targetUser.id];
    }
    const otherSeated = roomRecipients.find((r) => !r.isSelf);
    if (otherSeated) {
      return [otherSeated.user.id];
    }
    if (roomRecipients.length > 0) {
      return [roomRecipients[0].user.id];
    }
    return [];
  });

  // Sync selection whenever modal opens or seated users change
  useEffect(() => {
    if (!isOpen) return;
    const validSeatedIds = new Set(roomRecipients.map((r) => r.user.id));

    if (targetUser && validSeatedIds.has(targetUser.id)) {
      setSelectedUserIds([targetUser.id]);
      return;
    }

    setSelectedUserIds((prev) => {
      const stillSeated = prev.filter((id) => validSeatedIds.has(id));
      if (stillSeated.length > 0) return stillSeated;
      const otherSeated = roomRecipients.find((r) => !r.isSelf);
      if (otherSeated) return [otherSeated.user.id];
      return roomRecipients.length > 0 ? [roomRecipients[0].user.id] : [];
    });
  }, [isOpen, targetUser, roomRecipients]);

  const isAllSelected =
    roomRecipients.length > 0 &&
    roomRecipients.every((r) => selectedUserIds.includes(r.user.id));

  // Toggle individual seated user DP/ID
  const handleToggleUser = (uid: string) => {
    soundEngine.playClick();
    setSelectedUserIds((prev) => {
      if (prev.includes(uid)) {
        const next = prev.filter((id) => id !== uid);
        return next.length === 0 ? [uid] : next;
      } else {
        return [...prev, uid];
      }
    });
  };

  // Toggle ALL seated users at once
  const handleToggleAll = () => {
    soundEngine.playClick();
    if (roomRecipients.length === 0) return;
    const allIds = roomRecipients.map((r) => r.user.id);
    if (isAllSelected) {
      setSelectedUserIds([allIds[0]]);
    } else {
      setSelectedUserIds(allIds);
    }
  };

  const preselectedCardRecipient = useMemo(() => {
    const selectedNonSelf = roomRecipients.find(
      (r) => !r.isSelf && selectedUserIds.includes(r.user.id)
    );
    if (selectedNonSelf) return selectedNonSelf.user;
    return roomRecipients.find((r) => !r.isSelf)?.user || null;
  }, [roomRecipients, selectedUserIds]);

  if (!isOpen) return null;

  const isCpCardTab = activeCategory === 'CP Cards';
  const recipientCount = Math.max(1, selectedUserIds.length);
  const singleDiamondPrice = selectedGift?.coinPrice || selectedGift?.diamondPrice || 100;
  const totalDiamondCost = singleDiamondPrice * combo * recipientCount;

  const handleSelectGift = (gift: ManagedGift) => {
    soundEngine.playClick();
    setSelectedGiftId(gift.id);
  };

  const handleSelectCategory = (catKey: string) => {
    soundEngine.playClick();
    setActiveCategory(catKey);
    setIsComboMenuOpen(false);
    if (catKey === 'Chatzo Special') {
      if (chatzoSpecialGifts.length > 0) {
        setSelectedGiftId(chatzoSpecialGifts[0].id);
      }
      return;
    }
    const activeLower = catKey.toLowerCase();
    const inCat = allGifts.filter((g) => {
      if (catKey === 'All') return true;
      const isChatzoSpecial = CHATZO_SPECIAL_GIFT_IDS.includes(g.id);
      const rawCat = String(g.category || '').trim().toLowerCase();
      const norm = normalizeCategory(g.category).toLowerCase();
      const rawCats = Array.isArray(g.categories) ? g.categories.map((c) => String(c).toLowerCase()) : [];

      if (activeLower === 'popular') {
        return !isChatzoSpecial && (rawCat === 'popular' || rawCats.includes('popular') || norm === 'classic');
      }
      if (activeLower === 'luxury') {
        return (
          !isChatzoSpecial &&
          (rawCat === 'luxury' ||
            rawCats.includes('luxury') ||
            Boolean(g.svgaUrl || g.videoUrl || g.animationUrl) ||
            (g.coinPrice || 0) >= 5000)
        );
      }
      if (activeLower === 'couple') {
        return !isChatzoSpecial && (rawCat === 'couple' || rawCats.includes('couple') || norm === 'cp gifting' || Boolean(g.cpOnly));
      }
      if (activeLower === 'event') {
        return !isChatzoSpecial && (rawCat === 'event' || rawCats.includes('event') || norm === 'activity');
      }
      if (activeLower === 'vip') {
        return !isChatzoSpecial && (rawCat === 'vip' || rawCats.includes('vip') || (g.coinPrice || 0) >= 10000);
      }

      return (
        norm === activeLower ||
        rawCat === activeLower ||
        rawCats.includes(activeLower) ||
        (g.categories && g.categories.some((c) => normalizeCategory(c).toLowerCase() === activeLower))
      );
    });
    if (inCat.length > 0) {
      setSelectedGiftId(inCat[0].id);
    }
  };

  const isBagTab = activeCategory === 'Bag';
  const selectedBagFlowType = selectedBagItem ? resolveBagFlowType(selectedBagItem) : null;
  const isSelectedBagSendableGift = Boolean(
    isBagTab &&
      selectedBagItem &&
      selectedBagItem.isSendable &&
      (selectedBagFlowType === 'gift' ||
        selectedBagFlowType === 'lucky-gift' ||
        (selectedBagFlowType === 'chest-bonus' && selectedBagItem.giftId))
  );
  const isSelectedBagEquippable = Boolean(
    isBagTab &&
      selectedBagItem &&
      (selectedBagFlowType === 'frame' ||
        selectedBagFlowType === 'entry' ||
        selectedBagFlowType === 'medal')
  );

  const isBagItemEquipped = (item: BackpackInventoryItem): boolean => {
    const flowType = resolveBagFlowType(item);
    const key = item.itemId || item.id;
    if (flowType === 'frame') {
      return (user.activeAvatarFrame || user.avatarFrame) === key;
    }
    if (flowType === 'entry') {
      return (user.activeEntryEffect || user.entranceEffect) === key;
    }
    if (flowType === 'medal') {
      return (user.wornMedals || []).includes(key);
    }
    return false;
  };

  const handleEquipBagItem = async (item: BackpackInventoryItem) => {
    soundEngine.playClick();
    const flowType = resolveBagFlowType(item);
    const key = item.itemId || item.id;
    const alreadyEquipped = isBagItemEquipped(item);

    if (flowType === 'frame') {
      if (alreadyEquipped) {
        await updateUser({ avatarFrame: undefined, activeAvatarFrame: undefined });
        showToast(`Frame "${item.name}" unequipped.`, 'info');
      } else {
        await updateUser({ avatarFrame: key, activeAvatarFrame: key });
        soundEngine.playSuccess();
        showToast(`🖼️ Frame "${item.name}" equipped!`, 'success');
      }
      return;
    }

    if (flowType === 'entry') {
      if (alreadyEquipped) {
        await updateUser({
          entranceEffect: undefined,
          activeEntryEffect: undefined,
          customArrivalAnimation: undefined,
        });
        showToast(`Entry "${item.name}" removed.`, 'info');
      } else {
        await updateUser({ entranceEffect: key, activeEntryEffect: key });
        soundEngine.playSuccess();
        showToast(`🚀 Entry "${item.name}" equipped!`, 'success');
      }
      return;
    }

    if (flowType === 'medal') {
      const currentMedals = Array.isArray(user.wornMedals) ? user.wornMedals : [];
      if (alreadyEquipped) {
        await updateUser({ wornMedals: currentMedals.filter((m) => m !== key) });
        showToast(`Medal "${item.name}" removed.`, 'info');
      } else {
        if (currentMedals.length >= 3) {
          showToast('Maximum 3 medals wear kar sakte hain!', 'info');
          return;
        }
        await updateUser({ wornMedals: [...currentMedals, key] });
        soundEngine.playSuccess();
        showToast(`🏅 Medal "${item.name}" equipped!`, 'success');
      }
    }
  };

  const handleSendFromBag = () => {
    if (!selectedBagItem || !isSelectedBagSendableGift) return;

    const targetsToSend = roomRecipients.filter((r) => selectedUserIds.includes(r.user.id));
    if (targetsToSend.length === 0) {
      showToast('Koi seated user select nahi hai! Seat par baithe user ko select karein.', 'error');
      return;
    }

    const ownedQty = Math.max(1, Number(selectedBagItem.quantity || 1));
    const totalNeededQty = combo * targetsToSend.length;
    if (ownedQty < totalNeededQty) {
      showToast(
        `Bag me sirf ${ownedQty}x ${selectedBagItem.name} hai (${totalNeededQty}x chahiye).`,
        'error'
      );
      return;
    }

    const media = resolveBagItemMedia(selectedBagItem, allGifts);
    const baseGift: ManagedGift = media.matchedGift || {
      id: selectedBagItem.giftId || selectedBagItem.itemId,
      name: selectedBagItem.name,
      category: selectedBagItem.category || 'Popular',
      categories: [selectedBagItem.category || 'Popular'],
      price: Number(selectedBagItem.coinPrice || 100),
      diamondPrice: Number(selectedBagItem.coinPrice || 100),
      coinPrice: Number(selectedBagItem.coinPrice || 100),
      icon: selectedBagItem.icon || '🎁',
      thumbnailUrl: media.imageUrl || '',
      imageUrl: media.imageUrl || '',
      videoUrl: media.videoUrl || '',
      animationUrl: media.videoUrl || media.svgaUrl || '',
      svgaUrl: media.svgaUrl || '',
      assetType: media.svgaUrl ? 'svga' : media.videoUrl ? 'video' : 'image',
      animationType: 'sparkle',
      soundEffect: 'fanfare',
      currency: 'Diamonds',
      description: selectedBagItem.source || 'Bag Gift',
      effectType: media.videoUrl ? 'MP4 Full-Screen Animation' : 'Static Image',
      position: media.videoUrl ? 'full_screen' : 'center',
      duration: 8,
      animationDuration: 8,
      active: true,
      isActive: true,
      sortOrder: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: 'Bag',
      isLuckyGift: selectedBagFlowType === 'lucky-gift',
    };

    soundEngine.playClick();
    targetsToSend.forEach(({ user: recipient, seatNumber }) => {
      sendGift(recipient.id, baseGift, combo, Math.max(0, seatNumber - 1), {
        fromBag: true,
        bagItemId: selectedBagItem.id,
      });
    });

    showToast(
      `🎒 Bag se ${selectedBagItem.name} x${combo} send kar diya gaya (0 💎)!`,
      'success'
    );
    onClose();
  };

  const handleSend = () => {
    if (isBagTab) {
      if (isSelectedBagEquippable && selectedBagItem) {
        void handleEquipBagItem(selectedBagItem);
        return;
      }
      if (isSelectedBagSendableGift) {
        handleSendFromBag();
        return;
      }
      if (selectedBagItem) {
        showToast(
          `${selectedBagItem.name}${
            selectedBagItem.diamondAmount
              ? ` (+${Number(selectedBagItem.diamondAmount).toLocaleString()} 💎 Credited)`
              : ''
          } • ${selectedBagItem.source || 'Bag Item'}`,
          'info'
        );
      }
      return;
    }

    if (!selectedGift) return;

    const targetsToSend = roomRecipients.filter((r) => selectedUserIds.includes(r.user.id));

    if (targetsToSend.length === 0) {
      showToast('Koi seated user select nahi hai! Seat par baithe user ko select karein.', 'error');
      return;
    }

    // Strict Couple-to-Couple (CP) only check for exclusive CP video gifts
    if (selectedGift.cpOnly) {
      if (targetsToSend.length !== 1) {
        showToast('💕 Yeh CP Gift sirf apne Couple (CP) partner ko (single user) send hoga!', 'error');
        return;
      }
      const targetRecipient = targetsToSend[0].user;
      if (!isCouplePair(user, targetRecipient)) {
        showToast('💕 Yeh CP Gift sirf Couple-to-Couple (CP Partner) ko hi send ho sakta hai!', 'error');
        return;
      }
    }

    const neededDiamonds = singleDiamondPrice * combo * targetsToSend.length;
    const availDiamonds = Math.max(0, Number(user.diamonds) || 0);

    if (availDiamonds < neededDiamonds) {
      showToast(
        `Insufficient Diamonds! Need ${neededDiamonds.toLocaleString()} 💎 for ${targetsToSend.length} user${
          targetsToSend.length > 1 ? 's' : ''
        }.`,
        'error'
      );
      onClose();
      setCurrentScreen('wallet');
      return;
    }

    soundEngine.playClick();

    // Send gift to each selected seated user with their exact seat index (0-based)
    targetsToSend.forEach(({ user: recipient, seatNumber }) => {
      sendGift(recipient.id, selectedGift, combo, Math.max(0, seatNumber - 1));
    });

    if (targetsToSend.length > 1) {
      showToast(
        `🎁 Sent ${selectedGift.name} x${combo} to ${targetsToSend.length} seated users!`,
        'success'
      );
    }

    onClose();
  };

  const formatBalance = (val: number = 0) => {
    if (val >= 1000000) return (val / 1000000).toFixed(1) + 'M';
    if (val >= 1000) return (val / 1000).toFixed(1) + 'K';
    return val.toLocaleString();
  };

  const comboOptions = [1, 5, 10, 66, 99, 520, 1314];

  return (
    <div
      id="gift-modal-backdrop"
      className="fixed inset-0 z-[130] flex items-end justify-center bg-slate-900/45 backdrop-blur-xs select-none animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        id="gift-modal-card"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-white border-t border-[#E2E8F0] rounded-t-3xl p-3.5 pb-4 shadow-[0_-10px_40px_rgba(15,23,42,0.14)] flex flex-col overflow-hidden text-[#0F172A]"
      >
        {/* Subtle Ambient Top Header Accent */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-10 bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] blur-xl rounded-full pointer-events-none" />

        {/* Top Header: Clean Title & Seated User Count */}
        <div className="relative z-10 flex items-center justify-between pb-2.5 border-b border-[#E2E8F0]">
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
              <GiftIcon className="w-4 h-4 text-white" />
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-black text-[#0F172A] tracking-wide">Send Gift</span>
              <span className="text-[10px] text-[#6366F1] font-black px-2 py-0.5 rounded-full bg-[#EEF2FF] border border-indigo-200 tabular-nums">
                {roomRecipients.length === 0
                  ? '0 Seated'
                  : isAllSelected && roomRecipients.length > 1
                  ? `ALL (${roomRecipients.length} Seated)`
                  : `${selectedUserIds.length} / ${roomRecipients.length} Selected`}
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowFadeStudio(true);
              }}
              className="px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-500/15 to-rose-500/15 border border-amber-300/60 text-amber-900 font-black text-[10px] flex items-center space-x-1 shadow-xs transition active:scale-95 cursor-pointer"
              title="Open Gift Animation Fade & Feather Studio (Test Preview)"
            >
              <span>✨ Fade Studio</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer"
              title="Close Send Gift"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ================================================================= */}
        {/* SEATED USERS ONLY DP & ID BAR (Top of Gift Box) */}
        {/* ================================================================= */}
        <div className="relative z-10 py-2.5 border-b border-[#E2E8F0]">
          {roomRecipients.length === 0 ? (
            <div className="py-2 px-3 rounded-xl bg-amber-50 border border-amber-200 text-center text-[11px] text-amber-800 font-bold">
              Abhi seat par koi user nahi baitha hai. Gift sirf mic seat par baithe user ko hi send hoga!
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              {/* Seated Users DPs & IDs Row */}
              <div className="flex items-center space-x-3 overflow-x-auto no-scrollbar py-0.5 px-1 flex-1">
                {roomRecipients.map(({ user: rUser, seatNumber, isSelf }) => {
                  const isSelected = selectedUserIds.includes(rUser.id);
                  const userIdText = rUser.uniqueId ? `ID:${rUser.uniqueId}` : rUser.name;
                  return (
                    <button
                      key={rUser.id}
                      type="button"
                      onClick={() => handleToggleUser(rUser.id)}
                      className="relative flex flex-col items-center shrink-0 cursor-pointer group active:scale-95 transition"
                      title={`Seat #${seatNumber} • ${rUser.name} (${userIdText})`}
                    >
                      {/* Seat Number Badge (1, 2, 3...) */}
                      <span
                        className={`absolute -top-1 -left-1 z-20 min-w-[16px] h-4 px-1 rounded-full text-[8.5px] font-black flex items-center justify-center border shadow-xs tabular-nums ${
                          isSelected
                            ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-white'
                            : 'bg-white text-[#64748B] border-[#E2E8F0]'
                        }`}
                      >
                        {seatNumber}
                      </span>

                      {/* Seated User DP */}
                      <div
                        className={`relative w-10 h-10 rounded-full p-[1.5px] transition-all ${
                          isSelected
                            ? isSelf
                              ? 'bg-gradient-to-tr from-pink-500 via-rose-400 to-amber-400 ring-2 ring-pink-300 shadow-sm scale-105'
                              : 'bg-gradient-to-tr from-[#6366F1] via-[#8B5CF6] to-cyan-400 ring-2 ring-indigo-300 shadow-sm scale-105'
                            : 'bg-[#E2E8F0] opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={rUser.avatar}
                          alt={rUser.name}
                          className="w-full h-full rounded-full object-cover"
                          referrerPolicy="no-referrer"
                        />

                        {/* Selected Checkmark */}
                        {isSelected && (
                          <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#10B981] text-white flex items-center justify-center shadow-xs border border-white">
                            <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                          </div>
                        )}
                      </div>

                      {/* Seated User Name & ID */}
                      <span
                        className={`text-[9px] font-black mt-1 max-w-[62px] truncate leading-tight ${
                          isSelected
                            ? isSelf
                              ? 'text-rose-600'
                              : 'text-[#6366F1]'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {isSelf ? `${rUser.name} (Me)` : rUser.name}
                      </span>
                      <span
                        className={`text-[8px] font-bold max-w-[62px] truncate leading-tight tabular-nums ${
                          isSelected ? 'text-[#D97706]' : 'text-[#94A3B8]'
                        }`}
                      >
                        {userIdText}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* ALL Seated Users Toggle Button */}
              <button
                type="button"
                onClick={handleToggleAll}
                className="relative flex flex-col items-center shrink-0 cursor-pointer group active:scale-95 transition pl-2 border-l border-[#E2E8F0]"
                title="Select All Seated Users"
              >
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-[10px] font-black tracking-tight transition-all ${
                    isAllSelected
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white ring-2 ring-indigo-300 shadow-md scale-105'
                      : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] hover:border-[#6366F1]'
                  }`}
                >
                  <span>ALL</span>
                </div>
                <span
                  className={`text-[9px] font-black mt-1 tabular-nums ${
                    isAllSelected ? 'text-[#6366F1]' : 'text-[#64748B]'
                  }`}
                >
                  All ({roomRecipients.length})
                </span>
              </button>
            </div>
          )}
        </div>

        {/* CATEGORY TABS ROW */}
        <div
          id="gift-categories-tabs"
          className="relative z-10 flex items-center justify-between space-x-1 pt-2 pb-2 overflow-x-auto no-scrollbar"
        >
          {categories.map((cat) => {
            const isActive = activeCategory.toLowerCase() === cat.key.toLowerCase();
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => handleSelectCategory(cat.key)}
                className={`relative px-2.5 py-1 flex items-center space-x-1 text-xs font-black transition cursor-pointer shrink-0 rounded-lg ${
                  isActive ? 'text-[#6366F1] bg-[#EEF2FF]' : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {cat.icon && <span className="text-xs">{cat.icon}</span>}
                <span className="whitespace-nowrap">{cat.label}</span>

                {cat.badge && (
                  <span
                    className={`absolute -top-1 -right-1 px-1 py-0.1 rounded-full text-[6.5px] font-black shadow-xs ${
                      cat.badge === 'VIP' ? 'bg-[#F59E0B] text-white' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {cat.badge}
                  </span>
                )}

                {isActive && (
                  <span className="absolute -bottom-1 left-2 right-2 h-[2px] rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]" />
                )}
              </button>
            );
          })}
        </div>

        {/* GIFTS 4-COLUMN GRID */}
        <div className="relative z-10 my-1 max-h-[230px] min-h-[190px] overflow-y-auto no-scrollbar">
          {isCpCardTab && (
            <div className={categoryGifts.length > 0 ? 'mb-3' : ''}>
              <div className="flex items-center justify-between px-1 mb-1.5">
                <span className="text-[10.5px] font-black text-rose-600 uppercase tracking-wide">
                  💍 Relationship &amp; CP Cards
                </span>
                <span className="text-[9.5px] font-bold text-[#64748B]">
                  Tap card to send &amp; link bond
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 w-full">
                {RELATIONSHIP_CARDS_CONFIG.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedRelCard(card);
                    }}
                    className="rounded-xl p-1 border border-amber-300/85 bg-gradient-to-b from-[#2b0f2a] to-[#14081a] shadow-sm flex flex-col justify-between cursor-pointer active:scale-95 transition overflow-hidden group text-left"
                  >
                    <div className="relative w-full aspect-[3/4] rounded-lg overflow-hidden bg-black/40 border border-amber-200/40">
                      <RelationshipCardArtwork
                        card={card}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 select-none"
                      />
                      <span className="absolute top-0.5 right-0.5 px-1 py-0.2 rounded-full bg-black/75 border border-amber-300/80 text-amber-200 text-[6.5px] font-black tabular-nums leading-tight">
                        +{(card.cpPoints / 1000).toFixed(0)}K
                      </span>
                    </div>
                    <div className="mt-1 w-full text-center">
                      <div className="text-[8.5px] font-black text-white truncate leading-tight">
                        {card.shortTitle}
                      </div>
                      <div className="text-[8px] font-black text-cyan-300 tabular-nums leading-tight">
                        💎 {(card.coinCost / 1000).toFixed(0)}K
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {isBagTab ? (
            <div className="space-y-2">
              {/* Bag Sub-Filter Bar: All, Gifts, Frames, Entry, Bonus, Chest, Lucky */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                {(
                  [
                    { id: 'all', label: `All (${userBagItems.length})` },
                    { id: 'gift', label: '🎁 Gifts' },
                    { id: 'frame', label: '🖼️ Frame' },
                    { id: 'entry', label: '🚀 Entry' },
                    { id: 'bonus', label: '💎 Bonus' },
                    { id: 'chest-bonus', label: '🧰 Chest' },
                    { id: 'lucky-gift', label: '🍀 Lucky' },
                  ] as const
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setBagSubFilter(sub.id);
                    }}
                    className={`px-2 py-0.5 rounded-lg text-[9.5px] font-black whitespace-nowrap transition cursor-pointer shrink-0 border ${
                      bagSubFilter === sub.id
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                        : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:border-indigo-200'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>

              {filteredBagItems.length === 0 ? (
                <div className="py-7 flex flex-col items-center justify-center text-center px-4">
                  <span className="text-3xl mb-1.5 opacity-60">🎒</span>
                  <p className="text-xs text-[#64748B] font-bold">
                    {userBagItems.length === 0
                      ? 'Your Bag is empty'
                      : 'No items in this Bag filter'}
                  </p>
                  <p className="text-[10px] text-[#94A3B8] mt-1">
                    Admin grants (Entry, Frame, Gift, Bonus), Chest Box &amp; Lucky Gifts yahin show honge.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2 w-full">
                  {filteredBagItems.map((bagItem) => {
                    const isSelected = selectedBagItem?.id === bagItem.id;
                    const flowType = resolveBagFlowType(bagItem);
                    const media = resolveBagItemMedia(bagItem, allGifts);
                    const equipped = isBagItemEquipped(bagItem);
                    const qty = Math.max(1, Number(bagItem.quantity || 1));

                    const topBadgeText =
                      flowType === 'frame'
                        ? equipped
                          ? 'ON'
                          : 'FRAME'
                        : flowType === 'entry'
                        ? equipped
                          ? 'ON'
                          : 'ENTRY'
                        : flowType === 'medal'
                        ? equipped
                          ? 'ON'
                          : 'MEDAL'
                        : flowType === 'chest-bonus'
                        ? bagItem.giftId
                          ? `CHEST x${qty}`
                          : 'CHEST'
                        : flowType === 'lucky-gift'
                        ? `LUCKY x${qty}`
                        : flowType === 'bonus'
                        ? 'BONUS'
                        : flowType === 'received-gift'
                        ? `RECV x${qty}`
                        : `x${qty}`;

                    const topBadgeClass =
                      equipped
                        ? 'bg-emerald-500 text-white'
                        : flowType === 'chest-bonus'
                        ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white'
                        : flowType === 'lucky-gift'
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white'
                        : flowType === 'bonus'
                        ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-white'
                        : flowType === 'entry' || flowType === 'frame'
                        ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white'
                        : 'bg-gradient-to-r from-rose-500 to-amber-500 text-white';

                    const subLabel =
                      bagItem.diamondAmount && !bagItem.giftId
                        ? `+${Number(bagItem.diamondAmount).toLocaleString()}`
                        : flowType === 'frame' || flowType === 'entry' || flowType === 'medal'
                        ? equipped
                          ? 'Equipped'
                          : getRemainingDaysLabel(bagItem.expiresAt)
                        : bagItem.isSendable
                        ? `Bag • x${qty}`
                        : `Recvd • x${qty}`;

                    return (
                      <div
                        key={bagItem.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          soundEngine.playClick();
                          setSelectedBagItemId(bagItem.id);
                          setCombo(1);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            soundEngine.playClick();
                            setSelectedBagItemId(bagItem.id);
                            setCombo(1);
                          }
                        }}
                        className={`relative rounded-2xl p-1.5 pb-2 flex flex-col items-center justify-between text-center transition active:scale-95 cursor-pointer select-none ${
                          isSelected
                            ? 'bg-[#EEF2FF] border border-[#6366F1] ring-2 ring-indigo-300 shadow-sm'
                            : 'bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] hover:border-indigo-200'
                        }`}
                      >
                        <span
                          className={`absolute top-1 right-1 px-1 py-0.2 rounded-full text-[6.5px] font-black shadow-xs z-10 truncate max-w-[60px] ${topBadgeClass}`}
                        >
                          {topBadgeText}
                        </span>

                        <div className="w-13 h-13 my-0.5 flex items-center justify-center overflow-hidden relative bg-transparent">
                          {isValidImageUrl(media.imageUrl) ? (
                            <AlphaKeyGiftMedia
                              src={media.imageUrl || ''}
                              isVideo={false}
                              enabled={
                                typeof (media.matchedGift as any)?.removeBlackBg === 'boolean'
                                  ? (media.matchedGift as any).removeBlackBg
                                  : shouldDefaultRemoveBlackBg(
                                      (media.matchedGift as any)?.mediaType ||
                                        (/\.gif(\?|$)/i.test(media.imageUrl || '') ? 'gif' : 'png')
                                    )
                              }
                              threshold={(media.matchedGift as any)?.lumaThreshold}
                              softness={(media.matchedGift as any)?.lumaSoftness}
                              thumbnailMode
                              alt={bagItem.name}
                              debugContext={`bag-img:${bagItem.name}`}
                              className="w-11 h-11 rounded-lg bg-transparent object-contain"
                            />
                          ) : isValidVideoUrl(media.videoUrl) ? (
                            <div className="w-11 h-11 rounded-xl overflow-hidden bg-transparent flex items-center justify-center">
                              <AlphaKeyGiftMedia
                                src={media.videoUrl || ''}
                                isVideo
                                enabled={
                                  typeof (media.matchedGift as any)?.removeBlackBg === 'boolean'
                                    ? (media.matchedGift as any).removeBlackBg
                                    : shouldDefaultRemoveBlackBg(
                                        (media.matchedGift as any)?.mediaType || 'mp4'
                                      )
                                }
                                threshold={(media.matchedGift as any)?.lumaThreshold}
                                softness={(media.matchedGift as any)?.lumaSoftness}
                                thumbnailMode
                                alt={bagItem.name}
                                debugContext={`bag-video:${bagItem.name}`}
                                className="w-full h-full bg-transparent object-contain pointer-events-none"
                              />
                            </div>
                          ) : flowType === 'bonus' || (flowType === 'chest-bonus' && !bagItem.giftId) ? (
                            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-100 via-cyan-50 to-indigo-100 border border-amber-200 flex items-center justify-center text-xl shadow-2xs">
                              {bagItem.icon || (flowType === 'chest-bonus' ? '🧰' : '💎')}
                            </div>
                          ) : (
                            <GiftVisualIcon
                              id={bagItem.giftId || bagItem.itemId}
                              name={bagItem.name}
                              icon={bagItem.icon}
                              size={44}
                            />
                          )}
                        </div>

                        <span className="text-[9.5px] font-bold text-[#0F172A] truncate w-full px-0.5 mt-0.5 leading-tight">
                          {bagItem.name}
                        </span>

                        <div className="flex items-center justify-center space-x-0.5 text-[9.5px] font-black mt-0.5 tabular-nums truncate w-full px-0.5">
                          {bagItem.diamondAmount && !bagItem.giftId ? (
                            <span className="text-cyan-600 flex items-center gap-0.5">
                              <Gem className="w-2.5 h-2.5 text-cyan-500 stroke-[2.5]" />
                              {subLabel}
                            </span>
                          ) : equipped ? (
                            <span className="text-emerald-600">{subLabel}</span>
                          ) : bagItem.isSendable ? (
                            <span className="text-indigo-600">{subLabel}</span>
                          ) : (
                            <span className="text-[#64748B]">{subLabel}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : categoryGifts.length === 0 ? (
            !isCpCardTab && (
              <div className="py-9 flex flex-col items-center justify-center text-center px-4">
                <span className="text-3xl mb-2 opacity-60">🎁</span>
                <p className="text-xs text-[#64748B] font-bold">
                  {allGifts.length === 0
                    ? 'No gifts added yet'
                    : `No gifts in ${activeCategory}`}
                </p>
                {allGifts.length === 0 && (
                  <>
                    <p className="text-[10.5px] text-[#94A3B8] mt-1">
                      Add new gifts from Master Gift Studio to show them here.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setActiveCategory('CP Cards');
                      }}
                      className="mt-2.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 text-white text-[10.5px] font-black shadow-sm active:scale-95 transition cursor-pointer"
                    >
                      💍 Send Royal CP Card (+45K CP)
                    </button>
                  </>
                )}
              </div>
            )
          ) : (
            <div className="grid grid-cols-4 gap-2 w-full">
              {categoryGifts.map((gift) => {
                const isSelected = selectedGift?.id === gift.id;

                return (
                  <div
                    key={gift.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectGift(gift)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectGift(gift);
                      }
                    }}
                    className={`relative rounded-2xl p-1.5 pb-2 flex flex-col items-center justify-between text-center transition active:scale-95 cursor-pointer select-none ${
                      isSelected
                        ? 'bg-[#EEF2FF] border border-[#6366F1] ring-2 ring-indigo-300 shadow-sm'
                        : 'bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] hover:border-indigo-200'
                    }`}
                  >
                    {(gift.badge || gift.isNew) && (
                      <span className="absolute top-1 right-1 px-1 py-0.2 rounded-full text-[6.5px] font-black bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-xs z-10 truncate max-w-[55px]">
                        {gift.badge || 'NEW'}
                      </span>
                    )}

                    <div className="w-13 h-13 my-0.5 flex items-center justify-center overflow-hidden relative bg-transparent">
                      {isValidImageUrl(gift.iconUrl || gift.thumbnailUrl) ? (
                        (() => {
                          const thumbUrl = gift.iconUrl || gift.thumbnailUrl || '';
                          const inferType =
                            (gift as any).mediaType ||
                            (/\.gif(\?|$)/i.test(thumbUrl)
                              ? 'gif'
                              : /\.webp(\?|$)/i.test(thumbUrl)
                              ? 'webp'
                              : /\.png(\?|$)/i.test(thumbUrl)
                              ? 'png'
                              : '');
                          const enableKey =
                            typeof (gift as any).removeBlackBg === 'boolean'
                              ? (gift as any).removeBlackBg
                              : shouldDefaultRemoveBlackBg(inferType);
                          return (
                            <>
                              <AlphaKeyGiftMedia
                                src={thumbUrl}
                                isVideo={false}
                                enabled={enableKey}
                                threshold={(gift as any).lumaThreshold}
                                softness={(gift as any).lumaSoftness}
                                thumbnailMode
                                fallbackIconUrl={
                                  gift.thumbnailUrl && gift.thumbnailUrl !== thumbUrl
                                    ? gift.thumbnailUrl
                                    : undefined
                                }
                                alt={gift.name}
                                debugContext={`tray-img:${gift.name}`}
                                onError={() => {}}
                                className="w-11 h-11 rounded-lg bg-transparent object-contain"
                              />
                              <div style={{ display: 'none' }} className="items-center justify-center">
                                <GiftVisualIcon id={gift.id} name={gift.name} icon={gift.icon} size={48} />
                              </div>
                            </>
                          );
                        })()
                      ) : isValidVideoUrl(gift.videoUrl || gift.animationUrl) ? (
                        (() => {
                          const vidUrl = gift.videoUrl || gift.animationUrl || '';
                          const enableKey =
                            typeof (gift as any).removeBlackBg === 'boolean'
                              ? (gift as any).removeBlackBg
                              : shouldDefaultRemoveBlackBg((gift as any).mediaType || 'mp4');
                          const cleanIcon =
                            isValidImageUrl(gift.iconUrl)
                              ? gift.iconUrl
                              : isValidImageUrl(gift.thumbnailUrl)
                              ? gift.thumbnailUrl
                              : undefined;
                          return (
                            <div className="w-11 h-11 rounded-xl overflow-hidden bg-transparent flex items-center justify-center">
                              <AlphaKeyGiftMedia
                                src={vidUrl}
                                isVideo
                                enabled={enableKey}
                                threshold={(gift as any).lumaThreshold}
                                softness={(gift as any).lumaSoftness}
                                thumbnailMode
                                fallbackIconUrl={cleanIcon}
                                alt={gift.name}
                                debugContext={`tray-video:${gift.name}`}
                                className="w-full h-full bg-transparent object-contain pointer-events-none"
                              />
                            </div>
                          );
                        })()
                      ) : (
                        <GiftVisualIcon id={gift.id} name={gift.name} icon={gift.icon} size={48} />
                      )}
                    </div>

                    <span className="text-[10px] font-bold text-[#0F172A] truncate w-full px-0.5 mt-0.5 leading-tight">
                      {gift.name}
                    </span>

                    <div className="flex items-center space-x-1 text-cyan-600 text-[10.5px] font-black mt-0.5 tabular-nums">
                      <Gem className="w-2.5 h-2.5 text-cyan-500 stroke-[2.5]" />
                      <span>
                        {(gift.coinPrice || gift.diamondPrice || 100).toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* BOTTOM ACTION BAR: Diamonds Balance + Quantity + Multi-User Send Button */}
        <div className="relative z-10 pt-2.5 mt-1 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
          {/* Left: Diamonds + Recharge */}
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                setCurrentScreen('wallet');
              }}
              className="flex items-center space-x-1 px-2.5 py-1 rounded-full bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-xs font-black text-cyan-700 transition cursor-pointer tabular-nums"
              title="Diamonds Balance"
            >
              <Gem className="w-3.5 h-3.5 text-cyan-500 stroke-[2.5]" />
              <span>{formatBalance(user.diamonds || 0)}</span>
              <ChevronRight className="w-3 h-3 text-cyan-500" />
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                setCurrentScreen('wallet');
              }}
              className="px-2.5 py-1 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-[10px] flex items-center space-x-1 shadow-sm transition active:scale-95 cursor-pointer"
              title="Recharge Diamonds"
            >
              <Gem className="w-3 h-3 text-white" />
              <span>Recharge</span>
            </button>
          </div>

          {/* Right: Quantity Combo Picker + Send Gift Button */}
          <div className="relative flex items-center space-x-2">
            <div className="relative flex items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-0.5 shadow-xs">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setCombo((prev) => Math.max(1, prev - 1));
                }}
                disabled={combo <= 1}
                className="w-5 h-5 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
                title="Decrease Quantity (-)"
              >
                <Minus className="w-2.5 h-2.5 stroke-[2.5]" />
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsComboMenuOpen((prev) => !prev);
                }}
                className="px-2 py-0.5 text-[#0F172A] font-black text-xs hover:text-[#6366F1] transition cursor-pointer select-none tabular-nums"
                title="Select Combo Quantity"
              >
                <span>{combo}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setCombo((prev) => prev + 1);
                }}
                className="w-5 h-5 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-white transition cursor-pointer"
                title="Increase Quantity (+)"
              >
                <Plus className="w-2.5 h-2.5 stroke-[2.5]" />
              </button>

              {isComboMenuOpen && (
                <div className="absolute bottom-full right-0 mb-2 p-1.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl flex flex-col space-y-1 z-30 min-w-[70px]">
                  {comboOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setCombo(opt);
                        setIsComboMenuOpen(false);
                      }}
                      className={`px-2 py-1 rounded-lg text-xs font-black transition cursor-pointer text-center tabular-nums ${
                        combo === opt
                          ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                          : 'text-[#0F172A] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {opt}x
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Send / Equip / Bag Info Button */}
            {isBagTab ? (
              <button
                type="button"
                id="gift-send-btn"
                onClick={handleSend}
                disabled={
                  !selectedBagItem ||
                  (isSelectedBagSendableGift && selectedUserIds.length === 0)
                }
                className={`px-4 py-1.5 rounded-full font-black text-xs transition active:scale-95 cursor-pointer shadow-md flex items-center space-x-1 ${
                  selectedBagItem &&
                  (!isSelectedBagSendableGift || selectedUserIds.length > 0)
                    ? isSelectedBagEquippable && isBagItemEquipped(selectedBagItem)
                      ? 'bg-slate-700 hover:bg-slate-800 text-white'
                      : isSelectedBagEquippable
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-105 text-white'
                      : isSelectedBagSendableGift
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white shadow-indigo-500/20'
                      : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                    : 'bg-[#E2E8F0] text-[#94A3B8] cursor-not-allowed border border-[#CBD5E1]'
                }`}
                title={selectedBagItem?.source || 'Bag Item'}
              >
                <span>
                  {!selectedBagItem
                    ? 'Bag Empty'
                    : isSelectedBagEquippable
                    ? isBagItemEquipped(selectedBagItem)
                      ? 'Unequip'
                      : selectedBagFlowType === 'entry'
                      ? 'Equip Entry'
                      : selectedBagFlowType === 'medal'
                      ? 'Wear Medal'
                      : 'Equip Frame'
                    : isSelectedBagSendableGift
                    ? isAllSelected
                      ? `Send Bag All (${roomRecipients.length})`
                      : 'Send Bag Gift'
                    : selectedBagItem.diamondAmount
                    ? 'Credited ✓'
                    : 'View Info'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                id="gift-send-btn"
                onClick={handleSend}
                disabled={categoryGifts.length === 0 || selectedUserIds.length === 0}
                className={`px-4 py-1.5 rounded-full font-black text-xs transition active:scale-95 cursor-pointer shadow-md flex items-center space-x-1 ${
                  categoryGifts.length > 0 && selectedUserIds.length > 0
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white shadow-indigo-500/20'
                    : 'bg-[#E2E8F0] text-[#94A3B8] cursor-not-allowed border border-[#CBD5E1]'
                }`}
                title={`Total Cost: ${totalDiamondCost.toLocaleString()} Diamonds`}
              >
                <span>
                  {isAllSelected
                    ? `Send All (${roomRecipients.length})`
                    : selectedUserIds.length === 1 && selectedUserIds[0] === user.id
                    ? 'Send Self'
                    : selectedUserIds.length > 1
                    ? `Send (${selectedUserIds.length})`
                    : 'Send Gift'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      <SendRelationshipCardModal
        card={selectedRelCard}
        initialRecipient={preselectedCardRecipient}
        onClose={() => setSelectedRelCard(null)}
      />

      <GiftFadeStudioModal
        isOpen={showFadeStudio}
        onClose={() => setShowFadeStudio(false)}
        showToast={showToast}
      />
    </div>
  );
};

interface GiftFadeStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const GiftFadeStudioModal: React.FC<GiftFadeStudioModalProps> = ({ isOpen, onClose, showToast }) => {
  const [edgeFadePx, setEdgeFadePx] = useState<number>(16);
  const [fadeInSec, setFadeInSec] = useState<number>(0.6);
  const [fadeOutSec, setFadeOutSec] = useState<number>(0.6);
  const [isTestPlaying, setIsTestPlaying] = useState<boolean>(true);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div
        className="w-full max-w-md bg-white rounded-3xl border border-indigo-200 shadow-2xl overflow-hidden flex flex-col p-5 space-y-4 text-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 font-bold">
              ✨
            </div>
            <div>
              <h3 className="text-sm font-black text-[#0F172A]">Gift Fade & Feather Studio</h3>
              <p className="text-[10px] text-[#64748B]">Test & preview edge fade before saving/uploading</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Test Preview Box */}
        <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 text-white relative overflow-hidden shadow-inner">
          <div className="absolute top-2 left-3 text-[10px] font-bold text-indigo-300 uppercase tracking-wider">
            Live Test Preview
          </div>
          <div className="my-3 relative w-24 h-24 flex items-center justify-center">
            <div
              className={`w-full h-full rounded-2xl overflow-hidden shadow-lg transition-all`}
              style={{
                borderRadius: `${edgeFadePx}px`,
                boxShadow: `0 0 ${edgeFadePx * 1.5}px rgba(99, 102, 241, 0.4)`,
                transition: `all ${fadeInSec}s ease-in-out`,
                opacity: isTestPlaying ? 1 : 0.2,
              }}
            >
              <img
                src="https://images.unsplash.com/photo-1513151233558-d860c5398176?w=300"
                alt="Test Preview Gift"
                className="w-full h-full object-cover select-none"
                style={{
                  maskImage: `radial-gradient(circle, black ${Math.max(40, 100 - edgeFadePx * 1.2)}%, transparent 100%)`,
                  WebkitMaskImage: `radial-gradient(circle, black ${Math.max(40, 100 - edgeFadePx * 1.2)}%, transparent 100%)`,
                }}
              />
            </div>
          </div>
          <div className="flex items-center space-x-2 text-[11px] font-semibold text-indigo-200">
            <span>Fade-In: {fadeInSec}s</span>
            <span>•</span>
            <span>Edge Fade: {edgeFadePx}px</span>
            <span>•</span>
            <span>Fade-Out: {fadeOutSec}s</span>
          </div>
        </div>

        {/* Adjustable Sliders */}
        <div className="space-y-3.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-black text-[#0F172A]">
              <span>Edge Fade / Feather Radius</span>
              <span className="text-indigo-600 tabular-nums">{edgeFadePx} px</span>
            </div>
            <input
              type="range"
              min="0"
              max="50"
              step="1"
              value={edgeFadePx}
              onChange={(e) => setEdgeFadePx(Number(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-black text-[#0F172A]">
              <span>Fade-In Timing</span>
              <span className="text-indigo-600 tabular-nums">{fadeInSec} s</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="3.0"
              step="0.1"
              value={fadeInSec}
              onChange={(e) => setFadeInSec(Number(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-black text-[#0F172A]">
              <span>Fade-Out Timing</span>
              <span className="text-indigo-600 tabular-nums">{fadeOutSec} s</span>
            </div>
            <input
              type="range"
              min="0.1"
              max="3.0"
              step="0.1"
              value={fadeOutSec}
              onChange={(e) => setFadeOutSec(Number(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center space-x-2 pt-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setIsTestPlaying((prev) => !prev);
            }}
            className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition cursor-pointer"
          >
            {isTestPlaying ? 'Pause Animation' : 'Play Test Animation'}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playSuccess();
              showToast(`✨ Fade settings saved: Edge ${edgeFadePx}px, In ${fadeInSec}s, Out ${fadeOutSec}s!`, 'success');
              onClose();
            }}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs shadow-md transition cursor-pointer"
          >
            Apply & Save Test
          </button>
        </div>
      </div>
    </div>
  );
};
