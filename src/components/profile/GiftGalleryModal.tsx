import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { ReceivedGift, GiftRarity, GiftItem } from '../../types';
import { fetchRecentGifts, getGiftRarity } from '../../data/recentGiftsService';
import { mockGifts } from '../../data/mockData';
import { soundEngine } from '../../utils/soundEffects';
import { AvatarCustomizationModal } from './AvatarCustomizationModal';
import {
  ChevronLeft,
  Search,
  Sparkles,
  Crown,
  RotateCw,
  Play,
  Volume2,
  Heart,
  Send,
  Trophy,
  Star,
  Info,
  Sliders,
  Maximize2,
  Minimize2,
  Layers,
  Flame,
  Zap,
  Gem,
  Award,
  CheckCircle2,
  Filter,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Clock,
  User,
  RotateCcw,
  X,
  Check,
} from 'lucide-react';

interface GiftGalleryModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  initialSelectedGiftId?: string;
}

interface RarityConfig {
  label: GiftRarity;
  stars: number;
  colorName: string;
  badgeBg: string;
  borderClass: string;
  glowClass: string;
  cardGlow: string;
  pedestalGlow: string;
  lightSheen: string;
  textClass: string;
  bgGradient: string;
  icon: React.ReactNode;
}

const RARITY_CONFIGS: Record<GiftRarity, RarityConfig> = {
  Mythic: {
    label: 'Mythic',
    stars: 5,
    colorName: 'Solar Gold',
    badgeBg: 'bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 text-amber-950',
    borderClass: 'border-amber-300',
    glowClass: 'shadow-[0_6px_25px_rgba(245,158,11,0.22)]',
    cardGlow: 'hover:border-amber-300 hover:shadow-[0_8px_22px_-3px_rgba(245,158,11,0.22)]',
    pedestalGlow: 'from-amber-400/35 via-yellow-300/20 to-transparent',
    lightSheen: 'radial-gradient(circle, rgba(251,191,36,0.22) 0%, rgba(245,158,11,0.06) 50%, transparent 75%)',
    textClass: 'text-amber-700',
    bgGradient: 'from-amber-100 via-yellow-50 to-white',
    icon: <Flame className="w-3.5 h-3.5 text-amber-800" />,
  },
  Legendary: {
    label: 'Legendary',
    stars: 4,
    colorName: 'Cosmic Violet',
    badgeBg: 'bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-fuchsia-500 text-white',
    borderClass: 'border-violet-300',
    glowClass: 'shadow-[0_6px_25px_rgba(139,92,246,0.2)]',
    cardGlow: 'hover:border-violet-300 hover:shadow-[0_8px_22px_-3px_rgba(139,92,246,0.2)]',
    pedestalGlow: 'from-violet-400/35 via-fuchsia-300/20 to-transparent',
    lightSheen: 'radial-gradient(circle, rgba(167,139,250,0.2) 0%, rgba(139,92,246,0.06) 50%, transparent 75%)',
    textClass: 'text-violet-700',
    bgGradient: 'from-violet-100 via-indigo-50 to-white',
    icon: <Crown className="w-3.5 h-3.5 text-white" />,
  },
  Epic: {
    label: 'Epic',
    stars: 3,
    colorName: 'Azure Sky',
    badgeBg: 'bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 text-white',
    borderClass: 'border-sky-300',
    glowClass: 'shadow-[0_6px_25px_rgba(14,165,233,0.18)]',
    cardGlow: 'hover:border-sky-300 hover:shadow-[0_8px_22px_-3px_rgba(14,165,233,0.2)]',
    pedestalGlow: 'from-sky-400/35 via-blue-300/20 to-transparent',
    lightSheen: 'radial-gradient(circle, rgba(56,189,248,0.2) 0%, rgba(14,165,233,0.06) 50%, transparent 75%)',
    textClass: 'text-sky-700',
    bgGradient: 'from-sky-100 via-cyan-50 to-white',
    icon: <Zap className="w-3.5 h-3.5 text-white" />,
  },
  Rare: {
    label: 'Rare',
    stars: 2,
    colorName: 'Vibrant Rose',
    badgeBg: 'bg-gradient-to-r from-rose-500 via-pink-500 to-red-400 text-white',
    borderClass: 'border-rose-300',
    glowClass: 'shadow-[0_6px_22px_rgba(244,63,94,0.18)]',
    cardGlow: 'hover:border-rose-300 hover:shadow-[0_8px_22px_-3px_rgba(244,63,94,0.2)]',
    pedestalGlow: 'from-rose-400/35 via-pink-300/20 to-transparent',
    lightSheen: 'radial-gradient(circle, rgba(251,113,133,0.2) 0%, rgba(244,63,94,0.06) 50%, transparent 75%)',
    textClass: 'text-rose-600',
    bgGradient: 'from-rose-100 via-pink-50 to-white',
    icon: <Gem className="w-3.5 h-3.5 text-white" />,
  },
  Common: {
    label: 'Common',
    stars: 1,
    colorName: 'Jade Emerald',
    badgeBg: 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white',
    borderClass: 'border-emerald-300',
    glowClass: 'shadow-[0_6px_20px_rgba(16,185,129,0.16)]',
    cardGlow: 'hover:border-emerald-300 hover:shadow-[0_8px_22px_-3px_rgba(16,185,129,0.18)]',
    pedestalGlow: 'from-emerald-400/30 via-teal-300/15 to-transparent',
    lightSheen: 'radial-gradient(circle, rgba(52,211,153,0.18) 0%, rgba(16,185,129,0.05) 50%, transparent 75%)',
    textClass: 'text-emerald-700',
    bgGradient: 'from-emerald-100 via-teal-50 to-white',
    icon: <Award className="w-3.5 h-3.5 text-white" />,
  },
};

const RARITY_WEIGHT: Record<GiftRarity, number> = {
  Mythic: 5,
  Legendary: 4,
  Epic: 3,
  Rare: 2,
  Common: 1,
};

export type SortOption = 'rarity' | 'date' | 'sender' | 'value';
export type SortDirection = 'asc' | 'desc';

/**
 * Parses relative time descriptions (e.g. "Just now", "1m ago", "2h ago", "1d ago") or ISO strings to numeric timestamps.
 */
function parseReceivedAtToTimestamp(dateStr: string): number {
  if (!dateStr) return 0;
  const now = Date.now();
  const lower = dateStr.toLowerCase().trim();
  if (lower === 'just now' || lower.includes('right now') || lower.includes('moment')) {
    return now;
  }
  const minMatch = lower.match(/^(\d+)\s*m(?:in(?:ute)?s?)?\s*(?:ago)?$/);
  if (minMatch) {
    return now - parseInt(minMatch[1], 10) * 60 * 1000;
  }
  const hrMatch = lower.match(/^(\d+)\s*h(?:our(?:s)?)?\s*(?:ago)?$/);
  if (hrMatch) {
    return now - parseInt(hrMatch[1], 10) * 3600 * 1000;
  }
  const dayMatch = lower.match(/^(\d+)\s*d(?:ay(?:s)?)?\s*(?:ago)?$/);
  if (dayMatch) {
    return now - parseInt(dayMatch[1], 10) * 86400 * 1000;
  }
  const secMatch = lower.match(/^(\d+)\s*s(?:ec(?:ond)?s?)?\s*(?:ago)?$/);
  if (secMatch) {
    return now - parseInt(secMatch[1], 10) * 1000;
  }
  const parsed = Date.parse(dateStr);
  if (!isNaN(parsed)) return parsed;
  return 0;
}

export const GiftGalleryModal: React.FC<GiftGalleryModalProps> = ({
  isOpen = true,
  onClose,
  initialSelectedGiftId,
}) => {
  const { previewGift, showToast, setCurrentScreen, navigateBack } = useApp();

  const [gifts, setGifts] = useState<ReceivedGift[]>([]);
  const [selectedGift, setSelectedGift] = useState<ReceivedGift | null>(null);
  const [selectedRarity, setSelectedRarity] = useState<string>('all');
  const [selectedSender, setSelectedSender] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('rarity');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isAvatarCustomizationOpen, setIsAvatarCustomizationOpen] = useState<boolean>(false);
  const [isAutoSpin, setIsAutoSpin] = useState<boolean>(true);
  const [rotationY, setRotationY] = useState<number>(0);
  const [rotationX, setRotationX] = useState<number>(10);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [startRot, setStartRot] = useState<{ x: number; y: number }>({ x: 10, y: 0 });

  const stageRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Load received gifts
  useEffect(() => {
    fetchRecentGifts().then((data) => {
      const normalized = data.map((g) => ({
        ...g,
        rarity: g.rarity || getGiftRarity(g),
      }));
      setGifts(normalized);

      if (initialSelectedGiftId) {
        const found = normalized.find((g) => g.id === initialSelectedGiftId || g.giftId === initialSelectedGiftId);
        if (found) {
          setSelectedGift(found);
          return;
        }
      }
      if (normalized.length > 0) {
        setSelectedGift(normalized[0]);
      }
    });
  }, [initialSelectedGiftId]);

  // Smooth Auto-rotation loop
  useEffect(() => {
    if (!isAutoSpin || isDragging) return;

    let lastTime = performance.now();
    const spinLoop = (time: number) => {
      const delta = time - lastTime;
      lastTime = time;
      setRotationY((prev) => (prev + (delta * 0.045)) % 360);
      animationFrameRef.current = requestAnimationFrame(spinLoop);
    };

    animationFrameRef.current = requestAnimationFrame(spinLoop);

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isAutoSpin, isDragging]);

  // Mouse & Touch 3D Drag Rotation handlers
  const handlePointerDown = (clientX: number, clientY: number) => {
    setIsDragging(true);
    setDragStart({ x: clientX, y: clientY });
    setStartRot({ x: rotationX, y: rotationY });
  };

  const handlePointerMove = (clientX: number, clientY: number) => {
    if (!isDragging) return;
    const deltaX = clientX - dragStart.x;
    const deltaY = clientY - dragStart.y;
    setRotationY(startRot.y + deltaX * 0.7);
    setRotationX(Math.max(-30, Math.min(45, startRot.x - deltaY * 0.4)));
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  // Distinct senders list for filter dropdown
  const uniqueSenders = useMemo(() => {
    const map = new Map<string, { name: string; avatar: string; count: number }>();
    gifts.forEach((g) => {
      const existing = map.get(g.senderName);
      if (existing) {
        existing.count += (g.count || 1);
      } else {
        map.set(g.senderName, { name: g.senderName, avatar: g.senderAvatar, count: g.count || 1 });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [gifts]);

  // Filtered and Sorted gift items
  const filteredAndSortedGifts = useMemo(() => {
    const filtered = gifts.filter((gift) => {
      const giftRarity = gift.rarity || getGiftRarity(gift);
      const matchesRarity = selectedRarity === 'all' || giftRarity.toLowerCase() === selectedRarity.toLowerCase();
      const matchesSender = selectedSender === 'all' || gift.senderName.toLowerCase() === selectedSender.toLowerCase();
      const matchesSearch =
        searchQuery.trim() === '' ||
        gift.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        gift.senderName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        gift.roomName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        gift.category?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        gift.badge?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesRarity && matchesSender && matchesSearch;
    });

    return filtered.sort((a, b) => {
      const rarityA = RARITY_WEIGHT[a.rarity || getGiftRarity(a)] || 1;
      const rarityB = RARITY_WEIGHT[b.rarity || getGiftRarity(b)] || 1;
      const dateA = parseReceivedAtToTimestamp(a.receivedAt);
      const dateB = parseReceivedAtToTimestamp(b.receivedAt);
      const senderA = a.senderName.toLowerCase();
      const senderB = b.senderName.toLowerCase();
      const valueA = (a.coinPrice || 0) * (a.count || 1);
      const valueB = (b.coinPrice || 0) * (b.count || 1);

      let comparison = 0;

      switch (sortBy) {
        case 'rarity':
          // Primary sort by rarity weight, secondary by coin value
          comparison = rarityA - rarityB;
          if (comparison === 0) comparison = valueA - valueB;
          break;
        case 'date':
          // Primary sort by timestamp, secondary by coin value
          comparison = dateA - dateB;
          if (comparison === 0) comparison = valueA - valueB;
          break;
        case 'sender':
          // Primary sort alphabetically by sender, secondary by timestamp
          comparison = senderA.localeCompare(senderB);
          if (comparison === 0) comparison = dateA - dateB;
          break;
        case 'value':
          comparison = valueA - valueB;
          break;
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [gifts, selectedRarity, selectedSender, searchQuery, sortBy, sortDirection]);

  // Keep selected gift synchronized when list re-sorts or filters change
  useEffect(() => {
    if (filteredAndSortedGifts.length > 0) {
      if (!selectedGift || !filteredAndSortedGifts.some((g) => g.id === selectedGift.id)) {
        setSelectedGift(filteredAndSortedGifts[0]);
      }
    } else {
      setSelectedGift(null);
    }
  }, [filteredAndSortedGifts]);

  const handleSortChange = (field: SortOption) => {
    soundEngine.playClick();
    if (sortBy === field) {
      // Toggle direction when re-selecting active sort
      setSortDirection((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(field);
      // Sensible defaults when switching:
      // sender: 'asc' (A to Z)
      // rarity, date, value: 'desc' (Highest / Newest / Most valuable)
      setSortDirection(field === 'sender' ? 'asc' : 'desc');
    }
  };

  const handleToggleDirection = () => {
    soundEngine.playClick();
    setSortDirection((prev) => (prev === 'desc' ? 'asc' : 'desc'));
  };

  const handleResetFilters = () => {
    soundEngine.playClick();
    setSelectedRarity('all');
    setSelectedSender('all');
    setSearchQuery('');
    setSortBy('rarity');
    setSortDirection('desc');
    showToast('Filters and sorting reset to default', 'info');
  };

  const hasActiveFilters =
    selectedRarity !== 'all' ||
    selectedSender !== 'all' ||
    searchQuery.trim() !== '' ||
    sortBy !== 'rarity' ||
    sortDirection !== 'desc';

  // Calculate high-level stats
  const totalGiftsCount = gifts.reduce((acc, g) => acc + (g.count || 1), 0);
  const totalCoinsValue = gifts.reduce((acc, g) => acc + (g.coinPrice || 0) * (g.count || 1), 0);
  const rarityCounts = gifts.reduce(
    (acc, g) => {
      const r = g.rarity || getGiftRarity(g);
      acc[r] = (acc[r] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const currentRarityConfig = selectedGift
    ? RARITY_CONFIGS[selectedGift.rarity || getGiftRarity(selectedGift)]
    : RARITY_CONFIGS.Common;

  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      navigateBack();
    }
  };

  const handleTriggerCinematicPreview = () => {
    if (!selectedGift) return;
    soundEngine.playGiftFanfare();

    const giftMatch = mockGifts.find((g) => g.id === selectedGift.giftId || g.name === selectedGift.name);
    const giftItem: GiftItem = giftMatch || {
      id: selectedGift.giftId || selectedGift.id,
      name: selectedGift.name,
      category: selectedGift.category || 'Animated FX',
      coinPrice: selectedGift.coinPrice,
      icon: selectedGift.icon,
      animationType: selectedGift.animationType || 'rocket',
      isAnimated: true,
      badge: selectedGift.badge,
    };

    previewGift(giftItem, true);
    showToast(`Triggering Full Screen 3D Gifting for ${selectedGift.name}! 🎬✨`, 'info');
  };

  const handlePlayAudio = () => {
    soundEngine.playCoinWin();
    showToast(`Playing 3D audio chime for ${selectedGift?.name}`, 'success');
  };

  const handleSayThanks = () => {
    if (!selectedGift) return;
    showToast(`Sent thank-you appreciation card to ${selectedGift.senderName}! 💌`, 'success');
  };

  const handleJumpToRoom = () => {
    setCurrentScreen('room');
    showToast(`Entering party room to shower gifts back! 🎁`, 'info');
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#F8FAFC] text-[#0F172A] flex flex-col select-none overflow-hidden animate-in fade-in duration-200">
      {/* ━━━━━━━━━━━━━━━━━━━━ TOP HEADER ━━━━━━━━━━━━━━━━━━━━ */}
      <header className="shrink-0 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#E2E8F0] px-4 py-3 flex items-center justify-between z-20 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
        <div className="flex items-center space-x-3">
          <button
            onClick={handleClose}
            className="w-9 h-9 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] active:scale-95 transition flex items-center justify-center text-[#0F172A]"
            title="Close Gallery"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-base font-black text-[#0F172A] tracking-tight flex items-center">
                <Trophy className="w-4 h-4 mr-1.5 text-amber-500 inline" />
                3D Virtual Gift Gallery
              </h1>
              <span className="bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                Elite Lit
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Interactive 3D models & rarity breakdown of all received gifts
            </p>
          </div>
        </div>

        {/* Aggregate Stats Badges & Avatar Customization Link */}
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setIsAvatarCustomizationOpen(true);
            }}
            className="flex items-center space-x-1 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2.5 py-1 rounded-full text-xs font-bold text-[#6366F1] transition active:scale-95 cursor-pointer shadow-xs"
            title="Equip unlocked frames and badges from Gift Gallery"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#6366F1] animate-pulse" />
            <span className="hidden sm:inline">Frames & Badges</span>
            <span className="sm:hidden">Frames</span>
          </button>

          <div className="hidden sm:flex items-center space-x-1.5 bg-[#F1F5F9] border border-[#E2E8F0] px-2.5 py-1 rounded-full text-xs font-semibold text-[#64748B] tabular-nums">
            <span>Total:</span>
            <span className="text-[#6366F1] font-bold">{totalGiftsCount}</span>
          </div>

          <div className="flex items-center space-x-1 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-full text-xs font-bold text-sky-700 tabular-nums">
            <Gem className="w-3.5 h-3.5 text-sky-500" />
            <span>{totalCoinsValue.toLocaleString()}</span>
          </div>
        </div>
      </header>

      {/* ━━━━━━━━━━━━━━━━━━━━ MAIN CONTENT CONTAINER ━━━━━━━━━━━━━━━━━━━━ */}
      <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col md:flex-row">
        {/* ──────────────── LEFT / TOP: 3D INTERACTIVE SHOWCASE STAGE ──────────────── */}
        <div
          className="w-full md:w-7/12 lg:w-3/5 shrink-0 p-4 md:p-6 flex flex-col justify-between border-b md:border-b-0 md:border-r border-[#E2E8F0] relative overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)',
          }}
        >
          {/* Ambient Lighting Background Sheen */}
          <div
            className="absolute inset-0 pointer-events-none transition-all duration-700 opacity-80"
            style={{
              background: currentRarityConfig.lightSheen,
            }}
          />

          {/* Top Stage Bar: Selected Rarity Badge + Interactive Controls */}
          <div className="relative z-10 flex items-center justify-between mb-2">
            {selectedGift && (
              <div className="flex items-center space-x-2">
                <span
                  className={`inline-flex items-center space-x-1 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider shadow-sm ${currentRarityConfig.badgeBg}`}
                >
                  {currentRarityConfig.icon}
                  <span>{currentRarityConfig.label}</span>
                </span>
                <div className="flex items-center text-amber-500 text-xs">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < currentRarityConfig.stars ? 'fill-amber-400 text-amber-500' : 'text-[#CBD5E1]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Stage Viewport Controls */}
            <div className="flex items-center space-x-1.5 bg-[#FFFFFF]/90 backdrop-blur-md border border-[#E2E8F0] rounded-full p-1 shadow-sm">
              <button
                onClick={() => setIsAutoSpin(!isAutoSpin)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center space-x-1 transition ${
                  isAutoSpin
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
                title="Toggle Auto Spin"
              >
                <RotateCw className={`w-3 h-3 ${isAutoSpin ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }} />
                <span>{isAutoSpin ? 'Spinning' : 'Spin 360°'}</span>
              </button>

              <button
                onClick={() => setZoomLevel((z) => (z >= 1.3 ? 0.9 : z + 0.15))}
                className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] active:scale-95 text-[#0F172A] flex items-center justify-center text-xs font-bold"
                title="Zoom Model"
              >
                {zoomLevel >= 1.3 ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>

              <button
                onClick={() => {
                  setRotationX(10);
                  setRotationY(0);
                  setZoomLevel(1);
                }}
                className="px-2 py-1 rounded-full text-[10px] font-semibold text-[#64748B] hover:text-[#0F172A]"
                title="Reset Stage Angle"
              >
                Reset
              </button>
            </div>
          </div>

          {/* 3D ROTATABLE CANVAS STAGE */}
          <div
            ref={stageRef}
            onMouseDown={(e) => handlePointerDown(e.clientX, e.clientY)}
            onMouseMove={(e) => handlePointerMove(e.clientX, e.clientY)}
            onMouseUp={handlePointerUp}
            onMouseLeave={handlePointerUp}
            onTouchStart={(e) => handlePointerDown(e.touches[0].clientX, e.touches[0].clientY)}
            onTouchMove={(e) => handlePointerMove(e.touches[0].clientX, e.touches[0].clientY)}
            onTouchEnd={handlePointerUp}
            className="relative h-64 sm:h-76 md:h-84 flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
            style={{ perspective: 1000 }}
          >
            {/* Concentric Holographic Pedestal Base */}
            <div className="absolute bottom-6 flex flex-col items-center justify-center pointer-events-none">
              <div
                className={`w-48 sm:w-60 h-12 rounded-full border-2 ${currentRarityConfig.borderClass} bg-gradient-to-t ${currentRarityConfig.pedestalGlow} transform -rotate-x-60 filter blur-xs`}
              />
              <div
                className="w-36 sm:w-44 h-8 rounded-full border border-indigo-200 bg-white/60 transform -rotate-x-60 -mt-6"
              />
              {/* Radial reflection ring */}
              <div className="w-24 h-4 rounded-full bg-indigo-200/60 blur-md -mt-3" />
            </div>

            {/* 3D Model Object */}
            {selectedGift ? (
              <div
                className="relative transition-transform duration-75 flex flex-col items-center justify-center"
                style={{
                  transform: `scale(${zoomLevel}) rotateX(${rotationX}deg) rotateY(${rotationY}deg)`,
                  transformStyle: 'preserve-3d',
                }}
              >
                {/* 3D Deep Backplate Halo Disc */}
                <div
                  className={`absolute w-44 h-44 rounded-full border border-white/80 blur-sm opacity-90 pointer-events-none bg-gradient-to-tr ${currentRarityConfig.bgGradient}`}
                  style={{ transform: 'translateZ(-40px)' }}
                />

                {/* 3D Rotating Gyroscopic Orbital Ring */}
                <div
                  className="absolute w-48 h-48 rounded-full border border-dashed border-indigo-400/50 pointer-events-none animate-spin duration-10000"
                  style={{ transform: 'rotateX(65deg) translateZ(-10px)' }}
                />

                {/* 3D Floating Aura Background */}
                <div
                  className={`absolute w-36 h-36 rounded-full blur-2xl opacity-45 animate-pulse pointer-events-none bg-gradient-to-tr ${currentRarityConfig.badgeBg}`}
                  style={{ transform: 'translateZ(-15px)' }}
                />

                {/* Primary 3D Gift Icon with high-contrast depth */}
                <div
                  className="relative text-8xl sm:text-9xl filter drop-shadow-[0_18px_24px_rgba(15,23,42,0.22)] select-none transition-transform"
                  style={{ transform: 'translateZ(45px)' }}
                >
                  <span role="img" aria-label={selectedGift.name}>
                    {selectedGift.icon}
                  </span>
                </div>

                {/* Foreground 3D Floating Sparkle & Star Orbs */}
                <div
                  className="absolute -top-3 -left-4 text-xl animate-bounce pointer-events-none"
                  style={{ transform: 'translateZ(75px)' }}
                >
                  ✨
                </div>
                <div
                  className="absolute -bottom-2 -right-3 text-lg animate-pulse pointer-events-none"
                  style={{ transform: 'translateZ(65px)' }}
                >
                  💫
                </div>

                {/* Multiplier Tag badge in 3D space */}
                {selectedGift.count > 1 && (
                  <div
                    className="absolute -top-2 -right-4 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-600 text-white font-black text-xs shadow-lg border border-white animate-bounce duration-1000"
                    style={{ transform: 'translateZ(85px)' }}
                  >
                    x{selectedGift.count}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-[#64748B] text-sm font-medium">Select a virtual gift below to preview in 3D</div>
            )}

            {/* Drag to rotate hint */}
            <div className="absolute bottom-1 text-[10px] text-[#64748B] font-medium tracking-wide pointer-events-none flex items-center space-x-1.5 bg-[#FFFFFF]/90 px-3 py-1 rounded-full border border-[#E2E8F0] shadow-xs">
              <RotateCw className="w-3 h-3 text-[#6366F1]" />
              <span>Drag or swipe in any direction to inspect 3D model</span>
            </div>
          </div>

          {/* Model Spec & Quick Action Bar */}
          {selectedGift && (
            <div className="relative z-10 bg-[#FFFFFF]/95 backdrop-blur-md rounded-2xl p-4 border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] mt-2 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <h2 className="text-lg font-black text-[#0F172A] tracking-tight">{selectedGift.name}</h2>
                    {selectedGift.badge && (
                      <span className="bg-indigo-50 text-[#6366F1] border border-indigo-200 text-[9px] font-black px-1.5 py-0.5 rounded">
                        {selectedGift.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Category:{' '}
                    <span className="text-[#0F172A] font-semibold">{selectedGift.category || 'Virtual Gift'}</span> ·
                    Rarity: <span className={`${currentRarityConfig.textClass} font-bold`}>{currentRarityConfig.label}</span>
                  </p>
                </div>

                <div className="text-right tabular-nums">
                  <div className="flex items-center justify-end space-x-1 text-sky-600 font-black text-base">
                    <Gem className="w-4 h-4 text-sky-500" />
                    <span>{(selectedGift.coinPrice * (selectedGift.count || 1)).toLocaleString()}</span>
                  </div>
                  <span className="text-[10px] text-[#64748B]">
                    {selectedGift.coinPrice.toLocaleString()} diamonds each
                  </span>
                </div>
              </div>

              {/* Action Buttons: Cinematic Full Preview & Sound */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  onClick={handleTriggerCinematicPreview}
                  className="flex-1 min-w-[150px] py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-black shadow-md shadow-indigo-500/20 hover:brightness-110 active:scale-95 transition flex items-center justify-center space-x-1.5"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Full Screen 3D Gifting</span>
                </button>

                <button
                  onClick={handlePlayAudio}
                  className="py-2.5 px-3 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] active:scale-95 border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] transition flex items-center space-x-1.5"
                  title="Play 3D Audio Chime"
                >
                  <Volume2 className="w-3.5 h-3.5 text-amber-500" />
                  <span>Chime</span>
                </button>

                <button
                  onClick={handleSayThanks}
                  className="py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 active:scale-95 border border-rose-200 text-xs font-semibold text-rose-600 transition flex items-center space-x-1.5"
                >
                  <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                  <span>Say Thanks</span>
                </button>

                <button
                  onClick={handleJumpToRoom}
                  className="py-2.5 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 active:scale-95 border border-indigo-200 text-xs font-semibold text-[#6366F1] transition flex items-center space-x-1.5"
                >
                  <Send className="w-3.5 h-3.5 text-[#6366F1]" />
                  <span>Send in Room</span>
                </button>
              </div>

              {/* Patron / Gifting Context Info Pill */}
              <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
                <div className="flex items-center space-x-2">
                  <img
                    src={selectedGift.senderAvatar}
                    alt={selectedGift.senderName}
                    className="w-5 h-5 rounded-full object-cover border border-[#E2E8F0]"
                  />
                  <span>
                    Gifted by <strong className="text-[#0F172A]">{selectedGift.senderName}</strong>
                    {selectedGift.senderVipTier && selectedGift.senderVipTier !== 'none' && (
                      <span className="ml-1 bg-amber-400 text-amber-950 text-[9px] font-black px-1 rounded">
                        {selectedGift.senderVipTier}
                      </span>
                    )}
                  </span>
                </div>
                <span className="text-[#64748B]">{selectedGift.receivedAt}</span>
              </div>
            </div>
          )}
        </div>

        {/* ──────────────── RIGHT / BOTTOM: COLLECTION GRID & FILTERS ──────────────── */}
        <div className="flex-1 bg-[#F8FAFC] p-4 md:p-6 flex flex-col space-y-3.5 overflow-y-auto">
          {/* Search bar, Sender Filter & Reset Row */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {/* Search bar */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 3D gifts, patrons, room..."
                className="w-full bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl pl-9 pr-8 py-2 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#6366F1] transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A] p-0.5"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Sender Dropdown Selector */}
            <div className="relative shrink-0">
              <select
                value={selectedSender}
                onChange={(e) => {
                  setSelectedSender(e.target.value);
                  soundEngine.playClick();
                }}
                className="w-full sm:w-auto bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#CBD5E1] rounded-xl px-3 py-2 text-xs text-[#0F172A] appearance-none pr-8 cursor-pointer focus:outline-hidden focus:border-[#6366F1] transition font-medium"
                title="Filter by sender"
              >
                <option value="all">👤 All Senders ({uniqueSenders.length})</option>
                {uniqueSenders.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name} ({s.count})
                  </option>
                ))}
              </select>
              <User className="w-3.5 h-3.5 text-[#94A3B8] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Quick Reset Filters button if any filter or custom sort is applied */}
            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="shrink-0 px-2.5 py-2 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A] text-xs font-semibold flex items-center justify-center space-x-1 transition active:scale-95 border border-[#E2E8F0]"
                title="Reset all filters and sorting"
              >
                <RotateCcw className="w-3 h-3 text-[#6366F1]" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* ──────── SORTING SYSTEM CONTROLS BAR ──────── */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
            <div className="flex items-center space-x-1.5 text-xs text-[#64748B]">
              <Sliders className="w-3.5 h-3.5 text-[#6366F1] shrink-0" />
              <span className="font-bold text-[11px] text-[#64748B] uppercase tracking-wider">Sort by:</span>
            </div>

            {/* Sort Options Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Sort by Rarity */}
              <button
                onClick={() => handleSortChange('rarity')}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition active:scale-95 border ${
                  sortBy === 'rarity'
                    ? 'bg-amber-50 text-amber-800 border-amber-300 shadow-xs'
                    : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F172A] border-[#E2E8F0]'
                }`}
                title="Sort by rarity tier (Click to reverse order)"
              >
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>Rarity</span>
                {sortBy === 'rarity' && (
                  <span className="text-[10px] font-black text-amber-700">
                    {sortDirection === 'desc' ? 'High ↓' : 'Low ↑'}
                  </span>
                )}
              </button>

              {/* Sort by Date Received */}
              <button
                onClick={() => handleSortChange('date')}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition active:scale-95 border ${
                  sortBy === 'date'
                    ? 'bg-indigo-50 text-[#6366F1] border-indigo-300 shadow-xs'
                    : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F172A] border-[#E2E8F0]'
                }`}
                title="Sort by date received (Click to reverse order)"
              >
                <Clock className="w-3 h-3 text-[#6366F1]" />
                <span>Date Received</span>
                {sortBy === 'date' && (
                  <span className="text-[10px] font-black text-[#6366F1]">
                    {sortDirection === 'desc' ? 'Newest' : 'Oldest'}
                  </span>
                )}
              </button>

              {/* Sort by Sender Name */}
              <button
                onClick={() => handleSortChange('sender')}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition active:scale-95 border ${
                  sortBy === 'sender'
                    ? 'bg-sky-50 text-sky-700 border-sky-300 shadow-xs'
                    : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F172A] border-[#E2E8F0]'
                }`}
                title="Sort alphabetically by sender name (Click to reverse order)"
              >
                <User className="w-3 h-3 text-sky-600" />
                <span>Sender Name</span>
                {sortBy === 'sender' && (
                  <span className="text-[10px] font-black text-sky-700">
                    {sortDirection === 'asc' ? 'A → Z' : 'Z → A'}
                  </span>
                )}
              </button>

              {/* Sort by Value */}
              <button
                onClick={() => handleSortChange('value')}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition active:scale-95 border ${
                  sortBy === 'value'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 shadow-xs'
                    : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#0F172A] border-[#E2E8F0]'
                }`}
                title="Sort by diamond price"
              >
                <Gem className="w-3 h-3 text-emerald-600" />
                <span>Value</span>
                {sortBy === 'value' && (
                  <span className="text-[10px] font-black text-emerald-700">
                    {sortDirection === 'desc' ? 'High ↓' : 'Low ↑'}
                  </span>
                )}
              </button>

              {/* Direction Toggle Button */}
              <button
                onClick={handleToggleDirection}
                className="px-2 py-1.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] text-xs font-bold flex items-center space-x-1 transition active:scale-95 border border-[#E2E8F0]"
                title={`Toggle sort order: currently ${sortDirection === 'desc' ? 'Descending' : 'Ascending'}`}
              >
                {sortDirection === 'desc' ? (
                  <>
                    <ArrowDown className="w-3.5 h-3.5 text-[#6366F1]" />
                    <span className="text-[10px] text-[#0F172A]">Desc</span>
                  </>
                ) : (
                  <>
                    <ArrowUp className="w-3.5 h-3.5 text-[#6366F1]" />
                    <span className="text-[10px] text-[#0F172A]">Asc</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Rarity Filter Tabs with Counts */}
          <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              onClick={() => setSelectedRarity('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition flex items-center space-x-1.5 ${
                selectedRarity === 'all'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm font-black'
                  : 'bg-[#FFFFFF] text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0]'
              }`}
            >
              <span>All Gifts</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  selectedRarity === 'all' ? 'bg-white/20 text-white' : 'bg-[#F1F5F9] text-[#64748B]'
                }`}
              >
                {gifts.length}
              </span>
            </button>

            {(['Mythic', 'Legendary', 'Epic', 'Rare', 'Common'] as GiftRarity[]).map((rarity) => {
              const config = RARITY_CONFIGS[rarity];
              const count = rarityCounts[rarity] || 0;
              const isSelected = selectedRarity.toLowerCase() === rarity.toLowerCase();

              return (
                <button
                  key={rarity}
                  onClick={() => setSelectedRarity(rarity)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition flex items-center space-x-1.5 border ${
                    isSelected
                      ? `${config.badgeBg} border-transparent font-black shadow-sm`
                      : 'bg-[#FFFFFF] text-[#64748B] hover:text-[#0F172A] border-[#E2E8F0]'
                  }`}
                >
                  {isSelected && config.icon}
                  <span>{rarity}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      isSelected ? 'bg-black/15 text-current font-black' : 'bg-[#F1F5F9] text-[#64748B]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Filter & Sorting Status Strip */}
          <div className="flex items-center justify-between text-[11px] text-[#64748B] px-1">
            <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
              <span>
                Showing <strong className="text-[#0F172A] font-bold">{filteredAndSortedGifts.length}</strong> of{' '}
                {gifts.length} gifts
              </span>
              <span className="text-[#CBD5E1]">•</span>
              <span className="text-[#6366F1] font-semibold">
                Sorted by {sortBy === 'rarity' ? 'Rarity' : sortBy === 'date' ? 'Date Received' : sortBy === 'sender' ? 'Sender Name' : 'Value'}{' '}
                ({sortDirection === 'desc' ? 'Desc' : 'Asc'})
              </span>
              {selectedSender !== 'all' && (
                <>
                  <span className="text-[#CBD5E1]">•</span>
                  <span className="bg-sky-50 text-sky-700 border border-sky-200 px-1.5 py-0.2 rounded-md font-semibold flex items-center space-x-1">
                    <span>From: {selectedSender}</span>
                    <button onClick={() => setSelectedSender('all')} className="hover:text-[#0F172A] ml-0.5">
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                </>
              )}
              {selectedRarity !== 'all' && (
                <>
                  <span className="text-[#CBD5E1]">•</span>
                  <span className="bg-indigo-50 text-[#6366F1] border border-indigo-200 px-1.5 py-0.2 rounded-md font-semibold flex items-center space-x-1">
                    <span>Tier: {selectedRarity}</span>
                    <button onClick={() => setSelectedRarity('all')} className="hover:text-[#0F172A] ml-0.5">
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Rarity Level Visual Progress Bar */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-3 space-y-1.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A]">
              <span className="flex items-center">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 mr-1.5" />
                Collection Rarity Distribution
              </span>
              <span className="text-[11px] text-[#64748B]">{gifts.length} Unique Gifts</span>
            </div>

            {/* Segmented color bar */}
            <div className="h-2 w-full bg-[#F1F5F9] rounded-full overflow-hidden flex">
              {(['Mythic', 'Legendary', 'Epic', 'Rare', 'Common'] as GiftRarity[]).map((r) => {
                const count = rarityCounts[r] || 0;
                if (count === 0) return null;
                const pct = (count / (gifts.length || 1)) * 100;
                const colors: Record<GiftRarity, string> = {
                  Mythic: 'bg-amber-400',
                  Legendary: 'bg-[#8B5CF6]',
                  Epic: 'bg-sky-500',
                  Rare: 'bg-rose-500',
                  Common: 'bg-emerald-500',
                };
                return (
                  <div
                    key={r}
                    style={{ width: `${pct}%` }}
                    className={`${colors[r]} transition-all duration-500`}
                    title={`${r}: ${count}`}
                  />
                );
              })}
            </div>
          </div>

          {/* Collection Grid */}
          <div className="flex-1">
            {filteredAndSortedGifts.length === 0 ? (
              <div className="py-12 text-center bg-[#FFFFFF] rounded-2xl border border-dashed border-[#CBD5E1] p-6">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mb-2">
                  <Filter className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-[#0F172A]">No gifts match your filter criteria</p>
                <p className="text-xs text-[#64748B] mt-1">Try resetting filters or adjusting search parameters</p>
                <button
                  onClick={handleResetFilters}
                  className="mt-3 px-3 py-1.5 rounded-xl bg-indigo-50 text-[#6366F1] border border-indigo-200 text-xs font-bold hover:bg-indigo-100 transition"
                >
                  Reset Filters & Sorting
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredAndSortedGifts.map((gift) => {
                  const rarity = gift.rarity || getGiftRarity(gift);
                  const config = RARITY_CONFIGS[rarity];
                  const isCurrent = selectedGift?.id === gift.id;

                  return (
                    <div
                      key={gift.id}
                      onClick={() => {
                        setSelectedGift(gift);
                        soundEngine.playClick();
                      }}
                      className={`group relative bg-[#FFFFFF] rounded-2xl p-3 border transition-all duration-300 cursor-pointer flex flex-col items-center justify-between text-center shadow-[0_4px_14px_rgba(15,23,42,0.04)] ${
                        isCurrent
                          ? `${config.borderClass} ${config.glowClass} ring-2 ring-[#6366F1]/25 scale-[1.02]`
                          : `border-[#E2E8F0] ${config.cardGlow} hover:-translate-y-1 hover:scale-[1.03] active:scale-95`
                      }`}
                    >
                      {/* Top Rarity Badge & Multiplier */}
                      <div className="w-full flex items-center justify-between">
                        <span
                          className={`text-[9px] font-black px-1.5 py-0.2 rounded-md uppercase tracking-wider ${config.badgeBg}`}
                        >
                          {rarity}
                        </span>

                        {gift.count > 1 && (
                          <span className="bg-gradient-to-r from-rose-500 to-pink-600 text-white text-[9px] font-black px-1.5 py-0.2 rounded-full shadow-xs">
                            x{gift.count}
                          </span>
                        )}
                      </div>

                      {/* 3D Icon Preview */}
                      <div className="relative my-2.5 w-14 h-14 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-3xl group-hover:scale-115 transition-transform duration-300 shadow-xs">
                        <span role="img" aria-label={gift.name}>
                          {gift.icon}
                        </span>
                        {isCurrent && (
                          <div className="absolute -inset-1 rounded-2xl border-2 border-[#6366F1]/50 animate-ping opacity-30 pointer-events-none" />
                        )}
                      </div>

                      {/* Gift Name */}
                      <span className="block text-xs font-bold text-[#0F172A] truncate w-full transition-colors">
                        {gift.name}
                      </span>

                      {/* Benefactor & Date Received Tag */}
                      <div className="mt-1 flex items-center justify-between w-full text-[10px] text-[#64748B]">
                        <div className="flex items-center space-x-1 min-w-0 max-w-[62%]">
                          <img
                            src={gift.senderAvatar}
                            alt={gift.senderName}
                            className="w-3.5 h-3.5 rounded-full object-cover shrink-0 border border-[#E2E8F0]"
                          />
                          <span className="truncate font-medium">{gift.senderName.split(' ')[0]}</span>
                        </div>
                        <div
                          className="flex items-center space-x-0.5 text-[#64748B] shrink-0 font-medium"
                          title={`Received: ${gift.receivedAt}`}
                        >
                          <Clock className="w-2.5 h-2.5 text-[#94A3B8]" />
                          <span>{gift.receivedAt}</span>
                        </div>
                      </div>

                      {/* Diamond Value Footer */}
                      <div className="mt-2 pt-1.5 border-t border-[#E2E8F0] w-full flex items-center justify-between text-[10px] tabular-nums">
                        <span className="text-[#64748B] font-medium">Value</span>
                        <div className="flex items-center space-x-0.5 text-sky-600 font-bold">
                          <Gem className="w-3 h-3 text-sky-500 inline" />
                          <span>{(gift.coinPrice * (gift.count || 1)).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Avatar Customization Modal (Unlock and equip frames & badges) */}
      <AvatarCustomizationModal
        isOpen={isAvatarCustomizationOpen}
        onClose={() => setIsAvatarCustomizationOpen(false)}
        initialTab="gallery"
      />
    </div>
  );
};
