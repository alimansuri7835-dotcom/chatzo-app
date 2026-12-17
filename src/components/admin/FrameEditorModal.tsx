import React, { useState, useRef, useMemo } from 'react';
import { BagItem, BagCategory } from '../../types';
import { addCustomBagItem, INITIAL_BAG_ITEMS } from '../../data/bagItems';
import { soundEngine } from '../../utils/soundEffects';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import { processFrameTransparency, removeBlackBackgroundFromImage } from '../../utils/frameTransparency';
import { makeAvatarSvgDataUri } from '../../utils/freshPlaceholders';
import {
  X,
  Sparkles,
  Crown,
  Eye,
  Check,
  Eraser,
  Palette,
  Shield,
  Clock,
  Gem,
  Tag,
  Layers,
  Upload,
  Image as ImageIcon,
  Flame,
  Zap,
  Gift,
  Trophy,
  CreditCard,
  ShoppingBag,
  Wand2,
  RefreshCw,
  Play,
  Volume2,
  Mic,
  Maximize2,
  Minimize2,
  Sliders,
  ChevronRight,
  Star,
  ZoomIn,
  ZoomOut,
  Move,
  RotateCcw,
  Search,
  Filter,
  CheckCircle,
  Crosshair,
} from 'lucide-react';

interface FrameEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublishSuccess?: (frame: BagItem) => void;
}

// Rarity presets
const RARITY_PRESETS = [
  { id: 'SVIP', label: 'SVIP', color: 'from-amber-400 via-orange-500 to-red-500', border: 'border-amber-400' },
  { id: 'Mythic', label: 'Mythic', color: 'from-red-500 via-pink-600 to-rose-400', border: 'border-rose-400' },
  { id: 'Legend', label: 'Legend', color: 'from-yellow-400 via-amber-500 to-orange-400', border: 'border-yellow-400' },
  { id: 'Epic', label: 'Epic', color: 'from-purple-500 via-indigo-500 to-pink-500', border: 'border-purple-400' },
  { id: 'Rare', label: 'Rare', color: 'from-blue-500 via-cyan-400 to-teal-400', border: 'border-blue-400' },
] as const;

// Curated Frame Emblems & Gallery Assets (High Quality Icons)
const GALLERY_EMBLEM_PRESETS = [
  { id: 'gold-dragon', name: 'Golden Dragon Crest', icon: '🐉', color: 'text-amber-400' },
  { id: 'cyber-crown', name: 'Cyber Sovereign Crown', icon: '👑', color: 'text-yellow-300' },
  { id: 'phoenix-fire', name: 'Phoenix Fire Wings', icon: '🦅', color: 'text-orange-500' },
  { id: 'diamond-tiara', name: 'Diamond Royal Tiara', icon: '💎', color: 'text-cyan-300' },
  { id: 'cosmic-star', name: 'Cosmic Nebula Star', icon: '🪐', color: 'text-fuchsia-400' },
  { id: 'thunder-bolt', name: 'Zeus Thunder Crest', icon: '⚡', color: 'text-yellow-400' },
  { id: 'flame-magma', name: 'Inferno Magma Crest', icon: '🔥', color: 'text-red-500' },
  { id: 'sakura-rose', name: 'Princess Sakura Rose', icon: '🌸', color: 'text-pink-400' },
  { id: 'celestial-angel', name: 'Celestial Angel Wing', icon: '🪽', color: 'text-sky-300' },
  { id: 'royal-lion', name: 'Imperial Royal Lion', icon: '🦁', color: 'text-amber-500' },
  { id: 'magic-butterfly', name: 'Magic Mirage Butterfly', icon: '🦋', color: 'text-purple-400' },
  { id: 'frost-ice', name: 'Frostbite Crystal', icon: '❄️', color: 'text-blue-200' },
  { id: 'emerald-serpent', name: 'Mystic Emerald Aura', icon: '🐍', color: 'text-emerald-400' },
  { id: 'neon-skull', name: 'Cyber Shadow Skull', icon: '💀', color: 'text-violet-400' },
  { id: 'starlight-badge', name: 'Superstar Honor Crest', icon: '🌟', color: 'text-amber-300' },
  { id: 'aegis-shield', name: 'Vanguard Aegis Shield', icon: '🛡️', color: 'text-indigo-400' },
];

// Rich Frame Effect Presets
const FRAME_EFFECTS = [
  {
    id: 'celestial-wing-crown',
    name: 'Celestial Sovereign Wing Crown',
    hindiName: 'दिव्य विंग्ड मुकुट फ्रेम (रेफरेंस स्टाइल)',
    theme: 'border-amber-400 ring-4 ring-pink-500 ring-offset-2 ring-offset-black shadow-[0_0_28px_rgba(236,72,153,0.95)] animate-pulse',
    accent: 'from-amber-400 via-pink-500 to-indigo-500',
    particleColor: '#ec4899',
    glowColor: 'rgba(236, 72, 153, 0.45)',
  },
  {
    id: 'gold-dragon',
    name: 'Imperial Golden Dragon Ring',
    hindiName: 'स्वर्ण ड्रैगन आभामंडल',
    theme: 'border-amber-400 ring-4 ring-yellow-400 ring-offset-2 ring-offset-amber-950 shadow-[0_0_24px_rgba(251,191,36,0.95)] animate-pulse',
    accent: 'from-amber-400 via-yellow-300 to-orange-500',
    particleColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.4)',
  },
  {
    id: 'cosmic-nebula',
    name: 'Cosmic Galaxy Vortex',
    hindiName: 'कॉस्मिक गैलेक्सी वोर्टेक्स',
    theme: 'border-fuchsia-400 ring-4 ring-purple-500 ring-offset-2 ring-offset-black shadow-[0_0_26px_rgba(217,70,239,0.9)] animate-pulse',
    accent: 'from-purple-500 via-fuchsia-500 to-pink-500',
    particleColor: '#d946ef',
    glowColor: 'rgba(217, 70, 239, 0.4)',
  },
  {
    id: 'cyber-matrix',
    name: 'Cyber Neon Pulse Circuit',
    hindiName: 'साइबर नियॉन मैट्रिक्स',
    theme: 'border-cyan-400 ring-4 ring-cyan-300 ring-offset-2 ring-offset-slate-950 shadow-[0_0_22px_rgba(34,211,238,0.95)]',
    accent: 'from-cyan-400 via-blue-500 to-fuchsia-500',
    particleColor: '#22d3ee',
    glowColor: 'rgba(34, 211, 238, 0.4)',
  },
  {
    id: 'inferno-blaze',
    name: 'Inferno Magma Firestorm',
    hindiName: 'इन्फर्नो मैग्मा फ्लेम',
    theme: 'border-orange-500 ring-4 ring-red-600 ring-offset-2 ring-offset-red-950 shadow-[0_0_26px_rgba(239,68,68,0.95)] animate-pulse',
    accent: 'from-orange-500 via-red-500 to-yellow-400',
    particleColor: '#ef4444',
    glowColor: 'rgba(239, 68, 68, 0.45)',
  },
  {
    id: 'princess-rose',
    name: 'Princess Rose Gold Velvet',
    hindiName: 'रोज़ गोल्ड वेलवेट',
    theme: 'border-rose-400 ring-4 ring-pink-400 ring-offset-2 ring-offset-rose-950 shadow-[0_0_20px_rgba(244,114,182,0.9)]',
    accent: 'from-rose-400 via-pink-400 to-amber-300',
    particleColor: '#f472b6',
    glowColor: 'rgba(244, 114, 182, 0.4)',
  },
  {
    id: 'diamond-celestial',
    name: 'Celestial Diamond Halo',
    hindiName: 'सेलेस्टियल डायमंड हेलो',
    theme: 'border-white ring-4 ring-sky-300 ring-offset-2 ring-offset-slate-950 shadow-[0_0_28px_rgba(255,255,255,0.95)] animate-pulse',
    accent: 'from-sky-300 via-white to-amber-200',
    particleColor: '#7dd3fc',
    glowColor: 'rgba(125, 211, 252, 0.45)',
  },
  {
    id: 'emerald-aurora',
    name: 'Mystic Emerald Aurora',
    hindiName: 'एमराल्ड ऑरोरा वेव',
    theme: 'border-emerald-400 ring-4 ring-teal-300 ring-offset-2 ring-offset-emerald-950 shadow-[0_0_24px_rgba(52,211,153,0.9)]',
    accent: 'from-emerald-400 via-teal-300 to-cyan-500',
    particleColor: '#34d399',
    glowColor: 'rgba(52, 211, 153, 0.4)',
  },
  {
    id: 'sovereign-crown',
    name: 'Sovereign SVIP Imperial Flare',
    hindiName: 'सॉवरेन एसवीआईपी ताज',
    theme: 'border-amber-300 ring-4 ring-orange-500 ring-offset-2 ring-offset-black shadow-[0_0_30px_rgba(245,158,11,1)] animate-bounce',
    accent: 'from-yellow-300 via-amber-500 to-red-600',
    particleColor: '#fbbf24',
    glowColor: 'rgba(251, 191, 36, 0.5)',
  },
  {
    id: 'void-eclipse',
    name: 'Void Eclipse Dark Matter',
    hindiName: 'वॉयड एक्लिप्स डार्क मैटर',
    theme: 'border-violet-500 ring-4 ring-indigo-900 ring-offset-2 ring-offset-black shadow-[0_0_25px_rgba(139,92,246,0.85)] animate-pulse',
    accent: 'from-violet-600 via-purple-800 to-indigo-950',
    particleColor: '#a78bfa',
    glowColor: 'rgba(167, 139, 250, 0.4)',
  },
  {
    id: 'hyperdrive-laser',
    name: 'Hyperdrive Quantum Laser',
    hindiName: 'हाइपरड्राइव लेज़र पल्स',
    theme: 'border-lime-400 ring-4 ring-emerald-500 ring-offset-2 ring-offset-slate-950 shadow-[0_0_26px_rgba(163,230,53,0.9)]',
    accent: 'from-lime-400 via-emerald-400 to-cyan-400',
    particleColor: '#a3e635',
    glowColor: 'rgba(163, 230, 53, 0.4)',
  },
];

// Badge tag quick options
const TAG_PRESETS = [
  '👑 SVIP Exclusive',
  '💎 Recharge King',
  '🏆 Event Champion',
  '🎁 Gift Bonus Master',
  '🔥 Hot Arrival',
  '⚡ Limited Edition',
  '🌟 Top Gifter',
  '✨ Legendary Pass',
  '🛡️ Chatzo Royal',
];

// Smart Archetypes for Chatzo Auto-Craft
const CHATZO_AUTO_ARCHETYPES = [
  {
    name: 'Imperial Golden Dragon Sovereign',
    category: 'avatar-frame' as BagCategory,
    rarity: 'SVIP' as const,
    icon: '🐉',
    effectIdx: 0,
    price: 35000,
    tag: '👑 SVIP Exclusive',
    distribution: 'recharge' as const,
    bonusRequirement: 'Recharge 50,000 Diamonds Milestone',
    description: 'Ancient golden dragon spiraling with high-frequency imperial energy & royal blessings.',
  },
  {
    name: 'Cosmic Nebula Galactic Titan',
    category: 'avatar-frame' as BagCategory,
    rarity: 'Mythic' as const,
    icon: '🪐',
    effectIdx: 1,
    price: 25000,
    tag: '🏆 Event Champion',
    distribution: 'event' as const,
    bonusRequirement: 'Live Event Tournament Rank 1-3 Winner',
    description: 'Vibrant interstellar stardust swirling with deep magenta and cosmic pulse aura.',
  },
  {
    name: 'Cyberpunk Neon Circuit Matrix',
    category: 'avatar-frame' as BagCategory,
    rarity: 'Legend' as const,
    icon: '⚡',
    effectIdx: 2,
    price: 18000,
    tag: '🎁 Gift Bonus Master',
    distribution: 'gift_bonus' as const,
    bonusRequirement: 'Send 25,000 Diamonds in Chatroom Gifts',
    description: 'Holographic circuit neon scanlines surging with dynamic cyber pulse.',
  },
  {
    name: 'Phoenix Magma Firestorm God',
    category: 'avatar-frame' as BagCategory,
    rarity: 'Mythic' as const,
    icon: '🔥',
    effectIdx: 3,
    price: 28000,
    tag: '💎 Recharge King',
    distribution: 'recharge' as const,
    bonusRequirement: 'Complete Tier 5 Diamond Recharge Bonus',
    description: 'Blazing phoenix magma embers that ignite room stages with crimson starlight.',
  },
  {
    name: 'Princess Rose Velvet Tiara',
    category: 'avatar-frame' as BagCategory,
    rarity: 'Epic' as const,
    icon: '🌸',
    effectIdx: 4,
    price: 12000,
    tag: '🔥 Hot Arrival',
    distribution: 'shop' as const,
    bonusRequirement: 'Available in Flo Bag Direct Diamond Store',
    description: 'Delicate shimmering pink gold velvet halo studded with glittering diamond starlight.',
  },
  {
    name: 'Celestial Diamond Sovereign',
    category: 'avatar-frame' as BagCategory,
    rarity: 'SVIP' as const,
    icon: '💎',
    effectIdx: 5,
    price: 45000,
    tag: '👑 SVIP Exclusive',
    distribution: 'event' as const,
    bonusRequirement: 'State War Supreme MVP Champion Award',
    description: 'Pure diamond crystal halo with prism light reflections and sovereign nobility.',
  },
  {
    name: 'Emerald Leviathan Aurora',
    category: 'avatar-frame' as BagCategory,
    rarity: 'Legend' as const,
    icon: '🐍',
    effectIdx: 6,
    price: 20000,
    tag: '🎁 Gift Bonus Master',
    distribution: 'gift_bonus' as const,
    bonusRequirement: 'Gift Festival Combo 999x Lucky Trigger',
    description: 'Deep ocean emerald aurora waves flowing with mythical starlight energy.',
  },
  {
    name: 'Royal Sun Monarch Crown',
    category: 'avatar-frame' as BagCategory,
    rarity: 'SVIP' as const,
    icon: '👑',
    effectIdx: 7,
    price: 50000,
    tag: '👑 SVIP Exclusive',
    distribution: 'recharge' as const,
    bonusRequirement: 'First-time SVIP Diamond Recharge Pack',
    description: 'Four-tiered imperial crown with rotating golden halo rays and gem flare.',
  },
];

const PREVIEW_AVATARS = [
  { id: 'vip-female', label: 'VIP Hostess', url: makeAvatarSvgDataUri('#EC4899', '#8B5CF6', '#FDE68A', '#FFFFFF') },
  { id: 'vip-male', label: 'High Roller', url: makeAvatarSvgDataUri('#6366F1', '#06B6D4', '#FEF3C7', '#FFFFFF') },
  { id: 'streamer-idol', label: 'Chatzo Idol', url: makeAvatarSvgDataUri('#8B5CF6', '#EC4899', '#FDE68A', '#FFFFFF') },
  { id: 'dj-host', label: 'Party DJ', url: makeAvatarSvgDataUri('#F59E0B', '#EC4899', '#FEF3C7', '#FFFFFF') },
];

export const FrameEditorModal: React.FC<FrameEditorModalProps> = ({
  isOpen,
  onClose,
  onPublishSuccess,
}) => {
  // Core Fields requested by user:
  // (frame name, item category, daimond price, frame icone (add from gallry) , frame effect, badge tag, add frame ( ivent, rechare, gift me bonus ))
  const [name, setName] = useState('First Recharge Royal Treasure Crown');
  const [category, setCategory] = useState<BagCategory>('avatar-frame');
  const [price, setPrice] = useState(50000);
  const [icon, setIcon] = useState('👑');
  const [customIconUrl, setCustomIconUrl] = useState<string | null>(null);
  const [selectedEffectIdx, setSelectedEffectIdx] = useState(0);
  const [customEffectTheme, setCustomEffectTheme] = useState('first-recharge');
  const [tag, setTag] = useState('💎 First Recharge VIP');
  const [rarity, setRarity] = useState<'SVIP' | 'Mythic' | 'Legend' | 'Epic' | 'Rare'>('SVIP');
  const [expiresIn, setExpiresIn] = useState('Permanent');
  const [description, setDescription] = useState(
    'Exact First Recharge royal frame with imperial velvet crown, ruby gems, open treasure chests overflowing with gold, and 5s seamless game UI animations.'
  );

  // Distribution / Bonus Trigger channels:
  // ivent, rechare, gift me bonus, or direct diamond shop
  const [distributionMethod, setDistributionMethod] = useState<'event' | 'recharge' | 'gift_bonus' | 'shop'>('recharge');
  const [bonusTargetRequirement, setBonusTargetRequirement] = useState('First-Time SVIP Diamond Recharge Pack');

  // Preview & UI states
  const [selectedAvatarIdx, setSelectedAvatarIdx] = useState(0);
  const [isMicSpeakingSim, setIsMicSpeakingSim] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isFullscreenCinema, setIsFullscreenCinema] = useState(false);
  const [activeTab, setActiveTab] = useState<'inventory' | 'design' | 'gallery' | 'resize' | 'effects' | 'distribution'>('inventory');

  // Frame Inventory browser states (Animated, Static, VIP, Event category filter system & zoom toggle)
  const [inventoryCategoryFilter, setInventoryCategoryFilter] = useState<'ALL' | 'ANIMATED' | 'STATIC' | 'VIP' | 'EVENT'>('ALL');
  const [inventorySearch, setInventorySearch] = useState('');
  const [isGridZoomed, setIsGridZoomed] = useState(false);
  const [inspectedFrame, setInspectedFrame] = useState<BagItem | null>(null);
  const [inspectZoomLevel, setInspectZoomLevel] = useState<1 | 1.5 | 2>(1);
  const [showInspectCrosshair, setShowInspectCrosshair] = useState(false);
  const [flowFeedbackMessage, setFlowFeedbackMessage] = useState<string | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('frame-first-recharge');

  // Frame Resize & DP Alignment states (custom sizing on user DP)
  const [frameScale, setFrameScale] = useState<number>(1.0);
  const [frameOffsetX, setFrameOffsetX] = useState<number>(0);
  const [frameOffsetY, setFrameOffsetY] = useState<number>(0);
  // Frame Layer Placement: Front vs Behind profile picture
  const [frameLayerPlacement, setFrameLayerPlacement] = useState<'front' | 'behind'>('front');

  // Live Stage Preview Zoom & Expand states
  const [stageZoomLevel, setStageZoomLevel] = useState<1 | 1.5 | 2>(1);
  const [isStageExpanded, setIsStageExpanded] = useState<boolean>(false);
  const [showStageCrosshair, setShowStageCrosshair] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pngFileInputRef = useRef<HTMLInputElement>(null);
  const gifFileInputRef = useRef<HTMLInputElement>(null);
  const [isCustomGif, setIsCustomGif] = useState<boolean>(false);
  const [removeBlackBg, setRemoveBlackBg] = useState<boolean>(true);

  // Category classification helpers
  const isFrameAnimated = (item: BagItem) => {
    if (item.isAnimated !== undefined) return item.isAnimated;
    return !!(
      item.effectTheme &&
      (item.effectTheme.includes('animate-') ||
        item.effectTheme.includes('pulse') ||
        item.effectTheme.includes('bounce') ||
        item.effectTheme.includes('spin'))
    );
  };

  const isFrameVip = (item: BagItem) => {
    return (
      item.frameType === 'vip' ||
      item.rarity === 'SVIP' ||
      (item.tag && (item.tag.includes('VIP') || item.tag.includes('SVIP'))) ||
      item.distributionMethod === 'recharge'
    );
  };

  const isFrameEvent = (item: BagItem) => {
    return (
      item.frameType === 'event' ||
      item.distributionMethod === 'event' ||
      (item.tag &&
        (item.tag.includes('Event') ||
          item.tag.includes('Champion') ||
          item.tag.includes('War') ||
          item.tag.includes('League')))
    );
  };

  const allAvatarFrames = useMemo(() => {
    return INITIAL_BAG_ITEMS.filter((i) => i.category === 'avatar-frame');
  }, []);

  const categoryCounts = useMemo(() => {
    return {
      ALL: allAvatarFrames.length,
      ANIMATED: allAvatarFrames.filter(isFrameAnimated).length,
      STATIC: allAvatarFrames.filter((i) => !isFrameAnimated(i)).length,
      VIP: allAvatarFrames.filter(isFrameVip).length,
      EVENT: allAvatarFrames.filter(isFrameEvent).length,
    };
  }, [allAvatarFrames]);

  const filteredInventoryFrames = useMemo(() => {
    return allAvatarFrames.filter((item) => {
      if (inventorySearch.trim()) {
        const q = inventorySearch.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchTag = (item.tag || '').toLowerCase().includes(q);
        const matchDesc = (item.description || '').toLowerCase().includes(q);
        if (!matchName && !matchTag && !matchDesc) return false;
      }

      if (inventoryCategoryFilter === 'ANIMATED') {
        return isFrameAnimated(item);
      }
      if (inventoryCategoryFilter === 'STATIC') {
        return !isFrameAnimated(item);
      }
      if (inventoryCategoryFilter === 'VIP') {
        return isFrameVip(item);
      }
      if (inventoryCategoryFilter === 'EVENT') {
        return isFrameEvent(item);
      }
      return true;
    });
  }, [allAvatarFrames, inventorySearch, inventoryCategoryFilter]);

  // Load a selected frame template into the editor with flow feedback
  const handleSelectFrameTemplate = (item: BagItem, andSwitchToDesign: boolean = false) => {
    soundEngine.playSuccess();
    setSelectedTemplateId(item.id);
    setName(item.name);
    setCategory(item.category);
    setRarity(item.rarity);
    setIcon(item.icon);
    setCustomIconUrl(item.customIconUrl || null);
    setPrice(item.price || 0);
    setTag(item.tag || '👑 SVIP Exclusive');
    setDistributionMethod(item.distributionMethod || 'recharge');
    setBonusTargetRequirement(item.bonusTargetRequirement || 'Recharge 50,000 Diamonds Milestone');
    setDescription(item.description);
    setExpiresIn(item.expiresIn || 'Permanent');
    setFrameScale(item.frameScale || 1.0);
    setFrameOffsetX(item.frameOffsetX || 0);
    setFrameOffsetY(item.frameOffsetY || 0);
    setFrameLayerPlacement(item.frameLayerPlacement || 'front');

    if (item.effectTheme) {
      setCustomEffectTheme(item.effectTheme);
      const matchIdx = FRAME_EFFECTS.findIndex((fx) => fx.theme === item.effectTheme);
      if (matchIdx !== -1) {
        setSelectedEffectIdx(matchIdx);
      }
    }

    setFlowFeedbackMessage(`✨ "${item.name}" loaded into Studio! Customize effects & badges below.`);
    setTimeout(() => {
      setFlowFeedbackMessage(null);
    }, 4500);

    if (andSwitchToDesign) {
      setActiveTab('design');
    }
  };

  if (!isOpen) return null;

  const currentEffect = FRAME_EFFECTS[selectedEffectIdx];
  const activeEffectTheme = customEffectTheme.trim() || currentEffect.theme;
  const activeAccent = currentEffect.accent;
  const currentAvatarUrl = PREVIEW_AVATARS[selectedAvatarIdx].url;

  // Real-time preview frame item for AvatarWithFrame
  const previewFrameItem: BagItem = {
    id: selectedTemplateId || 'editor-preview-frame',
    name: name || 'Preview Frame',
    category: 'avatar-frame',
    rarity: rarity,
    icon: icon,
    accentColor: activeAccent,
    description: description,
    expiresIn: 'Permanent',
    tag: tag,
    effectTheme: activeEffectTheme,
    frameDesignStyle:
      (name && name.toLowerCase().includes('first recharge')) || selectedTemplateId === 'frame-first-recharge'
        ? 'first-recharge'
        : undefined,
    customIconUrl: customIconUrl || undefined,
    frameScale,
    frameOffsetX,
    frameOffsetY,
    frameLayerPlacement,
    removeBlackBg,
    blendMode: removeBlackBg ? 'screen' : 'normal',
    cutoutCenter: true,
  };

  // Handle Image Upload from Device Gallery (supports PNG and animated GIF)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, explicitFormat?: 'png' | 'gif') => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif') || explicitFormat === 'gif';
    const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png') || explicitFormat === 'png';

    if (!file.type.startsWith('image/')) {
      setFlowFeedbackMessage('⚠️ Please upload a valid image file (PNG, GIF, JPG, WebP)');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        if (isGif) {
          setIsCustomGif(true);
          setCustomIconUrl(dataUrl);
          setRemoveBlackBg(true);
          soundEngine.playSuccess();
        } else {
          setIsCustomGif(false);
          // Automatically make uploaded frame transparent (no black rectangle, clear center aperture)
          const transparentDataUrl = await removeBlackBackgroundFromImage(dataUrl, 45, true);
          setCustomIconUrl(transparentDataUrl);
          setRemoveBlackBg(true);
          soundEngine.playSuccess();
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Smart Chatzo Auto-Craft Frame Generator
  const handleChatzoAutoCraft = () => {
    soundEngine.playGiftFanfare();
    const randomIndex = Math.floor(Math.random() * CHATZO_AUTO_ARCHETYPES.length);
    const archetype = CHATZO_AUTO_ARCHETYPES[randomIndex];

    setName(archetype.name);
    setCategory(archetype.category);
    setRarity(archetype.rarity);
    setIcon(archetype.icon);
    setCustomIconUrl(null);
    setSelectedEffectIdx(archetype.effectIdx);
    setCustomEffectTheme('');
    setPrice(archetype.price);
    setTag(archetype.tag);
    setDistributionMethod(archetype.distribution);
    setBonusTargetRequirement(archetype.bonusRequirement);
    setDescription(archetype.description);
  };

  // Publish Frame
  const handlePublish = () => {
    if (!name.trim()) return;
    setIsPublishing(true);
    soundEngine.playGiftFanfare();

    const newFrameId = `frame-${Date.now()}`;
    const newFrame: BagItem = {
      id: newFrameId,
      name: name.trim(),
      category,
      rarity,
      icon: customIconUrl || icon,
      previewImage: customIconUrl || undefined,
      accentColor: activeAccent,
      description: description.trim() || `${name} exclusive Chatzo creation`,
      expiresIn,
      tag: tag.trim() || 'New Arrival',
      effectTheme: activeEffectTheme,
      price: Number(price) || 0,
      distributionMethod,
      bonusTargetRequirement: bonusTargetRequirement.trim(),
      isCustomUploadedIcon: !!customIconUrl,
      customIconUrl: customIconUrl || undefined,
      frameScale: Number(frameScale.toFixed(2)),
      frameOffsetX: Number(frameOffsetX.toFixed(1)),
      frameOffsetY: Number(frameOffsetY.toFixed(1)),
      frameLayerPlacement,
      removeBlackBg,
      blendMode: removeBlackBg ? 'screen' : 'normal',
      cutoutCenter: true,
      isAnimated: Boolean(customIconUrl && (customIconUrl.startsWith('data:image/gif') || customIconUrl.includes('.gif') || isCustomGif)) || isFrameAnimated({ effectTheme: activeEffectTheme } as any),
      frameType: (customIconUrl && (customIconUrl.startsWith('data:image/gif') || customIconUrl.includes('.gif') || isCustomGif)) ? 'animated' : 'static',
    };

    addCustomBagItem(newFrame);

    setTimeout(() => {
      setIsPublishing(false);
      onPublishSuccess?.(newFrame);
      onClose();
    }, 500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/45 backdrop-blur-md overflow-y-auto animate-in fade-in">
      {/* Hidden File Inputs for Device Gallery upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/gif,image/webp,image/*"
        className="hidden"
        onChange={handleFileUpload}
      />
      <input
        ref={pngFileInputRef}
        type="file"
        accept="image/png,image/webp"
        className="hidden"
        onChange={(e) => handleFileUpload(e, 'png')}
      />
      <input
        ref={gifFileInputRef}
        type="file"
        accept="image/gif"
        className="hidden"
        onChange={(e) => handleFileUpload(e, 'gif')}
      />

      {/* FULLSCREEN CINEMATIC PREVIEW OVERLAY (Dark Cinema Stage intentionally preserved) */}
      {isFullscreenCinema && (
        <div className="fixed inset-0 z-60 bg-slate-950 flex flex-col items-center justify-center p-6 animate-in zoom-in-95 duration-300 overflow-hidden">
          {/* Ambient cosmic lighting beams */}
          <div
            className="absolute inset-0 pointer-events-none opacity-40 blur-3xl"
            style={{
              background: `radial-gradient(circle at 50% 50%, ${currentEffect.glowColor} 0%, rgba(15,23,42,0.95) 75%)`,
            }}
          />

          <div className="relative z-10 flex flex-col items-center text-center max-w-lg w-full space-y-6">
            <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-black tracking-widest uppercase animate-pulse">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>Cinematic Frame Premiere</span>
            </div>

            {/* Giant Preview Avatar with Frame - perfectly centered DP inside frame */}
            <div className="relative my-4 flex items-center justify-center">
              <AvatarWithFrame
                avatarUrl={currentAvatarUrl}
                name="Preview User"
                frameItem={previewFrameItem}
                size="2xl"
              />

              {/* Live Mic Wave Pulse simulation in cinema mode */}
              {isMicSpeakingSim && (
                <div className="absolute -inset-6 rounded-full border-2 border-emerald-400 animate-ping opacity-60 pointer-events-none" />
              )}
            </div>

            {/* Title & Metadata */}
            <div className="space-y-2">
              <div className="flex items-center justify-center space-x-2">
                <span className={`text-xs font-black px-2.5 py-0.5 rounded-full text-white bg-gradient-to-r ${RARITY_PRESETS.find(r => r.id === rarity)?.color} shadow-md`}>
                  {rarity}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-900/60 border border-indigo-400/40 text-indigo-200 text-xs font-bold">
                  {tag}
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-500">
                {name}
              </h2>
              <p className="text-xs text-slate-300 max-w-sm mx-auto leading-relaxed">
                {description}
              </p>

              {/* Bonus / Distribution badge */}
              <div className="pt-2 flex items-center justify-center space-x-3 text-xs font-bold">
                <div className="px-3 py-1 rounded-xl bg-slate-900/90 border border-slate-700 text-amber-300 flex items-center space-x-1.5 tabular-nums">
                  <Gem className="w-3.5 h-3.5" />
                  <span>{price > 0 ? `${price.toLocaleString()} Diamonds` : 'FREE / BONUS REWARD'}</span>
                </div>
                <div className="px-3 py-1 rounded-xl bg-slate-900/90 border border-slate-700 text-cyan-300 flex items-center space-x-1.5">
                  {distributionMethod === 'event' && <Trophy className="w-3.5 h-3.5 text-rose-400" />}
                  {distributionMethod === 'recharge' && <CreditCard className="w-3.5 h-3.5 text-amber-400" />}
                  {distributionMethod === 'gift_bonus' && <Gift className="w-3.5 h-3.5 text-pink-400" />}
                  {distributionMethod === 'shop' && <ShoppingBag className="w-3.5 h-3.5 text-indigo-400" />}
                  <span>{bonusTargetRequirement}</span>
                </div>
              </div>
            </div>

            {/* Exit Cinema Button */}
            <div className="pt-4 flex items-center space-x-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsFullscreenCinema(false);
                }}
                className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-xs transition cursor-pointer"
              >
                Back to Studio Editor
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsFullscreenCinema(false);
                  handlePublish();
                }}
                className="px-8 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-xs shadow-lg transition active:scale-95 cursor-pointer"
              >
                Publish &amp; Equip Frame Now 👑
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HIGH-RESOLUTION FRAME INSPECT & ZOOM LIGHTBOX MODAL */}
      {inspectedFrame && (
        <div className="fixed inset-0 z-70 bg-slate-900/50 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in zoom-in-95 duration-200 overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.2)] overflow-hidden p-5 sm:p-6 flex flex-col space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 text-[#6366F1] border border-indigo-200 flex items-center justify-center">
                  <ZoomIn className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-[#0F172A] flex items-center gap-2">
                    <span>High-Resolution Detail Inspection</span>
                    <span className="text-[10px] px-2 py-0.2 rounded-full bg-cyan-50 text-cyan-700 border border-cyan-200 tabular-nums">
                      {inspectZoomLevel}x Magnification
                    </span>
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Inspect border craftsmanship, aperture center cutout, and animated shaders before equipping
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInspectedFrame(null)}
                className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-slate-200 text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Magnification Controls & Alignment Grid Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
              <div className="flex items-center space-x-1.5">
                <span className="text-[#475569] font-bold text-[11px] mr-1">Zoom Level:</span>
                {([1, 1.5, 2] as const).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setInspectZoomLevel(z);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-black text-[11px] transition cursor-pointer tabular-nums ${
                      inspectZoomLevel === z
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                        : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {z}x
                  </button>
                ))}
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowInspectCrosshair(!showInspectCrosshair)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center space-x-1 transition cursor-pointer ${
                    showInspectCrosshair
                      ? 'bg-cyan-600 text-white font-black'
                      : 'bg-white border border-[#E2E8F0] text-cyan-700 hover:bg-cyan-50'
                  }`}
                  title="Toggle Center Alignment Crosshair"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{showInspectCrosshair ? 'Hide Guides' : 'DP Center Guides'}</span>
                </button>
              </div>
            </div>

            {/* Giant Zoom Stage Preview (bg-slate-900 well preserved for screen-blended custom frames) */}
            <div className="relative py-8 flex flex-col items-center justify-center rounded-3xl bg-slate-900 border border-[#E2E8F0] overflow-hidden min-h-[220px]">
              {/* Subtle ambient lighting */}
              <div
                className="absolute inset-0 pointer-events-none opacity-30 blur-2xl"
                style={{
                  background: `radial-gradient(circle at 50% 50%, rgba(99,102,241,0.35) 0%, transparent 70%)`,
                }}
              />

              {/* Avatar with Frame Scaled by inspectZoomLevel */}
              <div
                className="relative transition-transform duration-300"
                style={{ transform: `scale(${inspectZoomLevel})` }}
              >
                <AvatarWithFrame
                  avatarUrl={currentAvatarUrl}
                  name="High-Res Test User"
                  frameItem={inspectedFrame}
                  size="2xl"
                />

                {/* Alignment Crosshair overlay to verify DP centering */}
                {showInspectCrosshair && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-50">
                    <div className="w-full h-[1px] bg-cyan-400/60" />
                    <div className="absolute h-full w-[1px] bg-cyan-400/60" />
                    <div className="absolute w-8 h-8 rounded-full border border-cyan-400/60" />
                  </div>
                )}
              </div>
            </div>

            {/* Specifications Card */}
            <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-black text-[#0F172A]">{inspectedFrame.name}</h4>
                  <p className="text-[11px] text-[#64748B] mt-0.5">{inspectedFrame.description}</p>
                </div>
                <span
                  className={`text-[10px] font-black px-2.5 py-0.5 rounded-full text-white shadow-xs ${
                    inspectedFrame.rarity === 'SVIP'
                      ? 'bg-gradient-to-r from-amber-400 to-red-500'
                      : inspectedFrame.rarity === 'Mythic'
                      ? 'bg-gradient-to-r from-red-500 to-pink-500'
                      : inspectedFrame.rarity === 'Legend'
                      ? 'bg-gradient-to-r from-yellow-400 to-amber-500 text-slate-950'
                      : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]'
                  }`}
                >
                  {inspectedFrame.rarity}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#E2E8F0] text-[10px]">
                <div className="p-2 rounded-xl bg-white border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[9px]">Frame Mode:</span>
                  <span className="font-bold text-cyan-700">
                    {isFrameAnimated(inspectedFrame) ? '⚡ Animated Pulse' : '🛡️ Static Luxury'}
                  </span>
                </div>

                <div className="p-2 rounded-xl bg-white border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[9px]">Diamond Price:</span>
                  <span className="font-bold text-amber-700 tabular-nums">
                    {inspectedFrame.price && inspectedFrame.price > 0
                      ? `${inspectedFrame.price.toLocaleString()} 💎`
                      : 'Bonus Drop'}
                  </span>
                </div>

                <div className="p-2 rounded-xl bg-white border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[9px]">Acquisition Channel:</span>
                  <span className="font-bold text-indigo-700">
                    {inspectedFrame.distributionMethod === 'event'
                      ? '🏆 Event Victory'
                      : inspectedFrame.distributionMethod === 'recharge'
                      ? '💎 Recharge Goal'
                      : inspectedFrame.distributionMethod === 'gift_bonus'
                      ? '🎁 Gift Points'
                      : '🛍️ Flo Bag Wardrobe'}
                  </span>
                </div>

                <div className="p-2 rounded-xl bg-white border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[9px]">Layer Placement:</span>
                  <span className="font-bold text-emerald-700">
                    {inspectedFrame.frameLayerPlacement === 'behind' ? '🔳 Behind DP' : '🔲 In Front of DP'}
                  </span>
                </div>

                <div className="p-2 rounded-xl bg-white border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[9px]">Target Requirement:</span>
                  <span className="font-bold text-[#0F172A] truncate block">
                    {inspectedFrame.bonusTargetRequirement || 'Instant Equip'}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setInspectedFrame(null)}
                className="px-4 py-2 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-[#475569] font-bold text-xs transition cursor-pointer"
              >
                Back to Inventory
              </button>

              <button
                type="button"
                onClick={() => {
                  handleSelectFrameTemplate(inspectedFrame, true);
                  setInspectedFrame(null);
                }}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs shadow-md transition active:scale-95 cursor-pointer flex items-center space-x-1.5"
              >
                <Crown className="w-3.5 h-3.5 fill-current" />
                <span>Load This Frame Into Studio Editor</span>
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="w-full max-w-4xl bg-white border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] overflow-hidden flex flex-col max-h-[94vh]">
        {/* Top Header Bar */}
        <div className="px-5 py-3.5 bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border-b border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white font-black shadow-md shadow-indigo-500/20 shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-50 text-[#6366F1] border border-indigo-200 uppercase tracking-wider">
                  Admin Panel Studio
                </span>
                <span className="text-[10px] font-bold text-[#64748B]">
                  Cinematic UI System
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-black text-[#0F172A]">
                Create New Frame / Profile Deco
              </h2>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* 1-Click Chatzo Smart Auto-Craft */}
            <button
              type="button"
              onClick={handleChatzoAutoCraft}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs flex items-center space-x-1.5 shadow-sm transition active:scale-95 cursor-pointer"
              title="Chatzo automatically synthesizes frame name, effects, design & bonus unlocks"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>✨ Chatzo Auto-Craft</span>
            </button>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/80 hover:bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Studio Body: Split View (Live Cinematic Preview & Controls) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* ━━━━━━━━━━━━━━━━━━━━ 1. CINEMATIC LIVE STAGE PREVIEW ━━━━━━━━━━━━━━━━━━━━ */}
          <div className="p-4 rounded-3xl bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] relative overflow-hidden shadow-xs">
            {/* Background dynamic glow */}
            <div
              className="absolute -right-8 -top-8 w-48 h-48 rounded-full blur-3xl opacity-20 pointer-events-none"
              style={{ backgroundColor: currentEffect.particleColor }}
            />

            <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-5">
              {/* Left: Avatar Frame with Interactive Emblems */}
              <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                {/* Avatar with Animated Frame - Scalable & Expandable for High-Res Inspection */}
                <div className="flex flex-col items-center gap-2 shrink-0">
                  <div className="relative group p-2.5 rounded-2xl bg-slate-900 border border-[#E2E8F0] shadow-sm">
                    <div
                      className="relative flex items-center justify-center transition-all duration-300"
                      style={{
                        transform: `scale(${isStageExpanded ? 1.7 : stageZoomLevel})`,
                        transformOrigin: 'center center',
                      }}
                    >
                      <AvatarWithFrame
                        avatarUrl={currentAvatarUrl}
                        name="Preview User"
                        frameItem={previewFrameItem}
                        size={isStageExpanded || stageZoomLevel === 2 ? '2xl' : 'xl'}
                        className="transition-transform duration-300"
                      />

                      {/* Alignment Crosshair overlay to verify DP centering */}
                      {showStageCrosshair && (
                        <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-50">
                          <div className="w-full h-[1px] bg-cyan-400/80 shadow-[0_0_4px_cyan]" />
                          <div className="absolute h-full w-[1px] bg-cyan-400/80 shadow-[0_0_4px_cyan]" />
                          <div className="absolute w-8 h-8 rounded-full border border-cyan-400/80" />
                          <div className="absolute w-16 h-16 rounded-full border border-cyan-400/40 border-dashed" />
                        </div>
                      )}

                      {/* VIP Ribbon */}
                      <div className="absolute -bottom-1 -right-1 bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-[9px] px-2 py-0.5 rounded-full border border-white shadow-md z-40">
                        VIP.12
                      </div>
                    </div>

                    {/* Mic Wave Speaking Pulse Simulation */}
                    {isMicSpeakingSim && (
                      <div className="absolute -inset-2 rounded-full border-2 border-[#10B981] animate-ping opacity-75 pointer-events-none" />
                    )}
                  </div>

                  {/* Zoom / Expand Pill Toolbar */}
                  <div className="flex items-center justify-center gap-1 p-1 rounded-xl bg-white border border-[#E2E8F0] text-[10px] font-bold shadow-sm">
                    <span className="text-[#64748B] px-1 text-[9px] flex items-center gap-0.5">
                      <ZoomIn className="w-3 h-3 text-[#6366F1]" />
                      <span>Zoom:</span>
                    </span>
                    {([1, 1.5, 2] as const).map((z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setStageZoomLevel(z);
                          if (isStageExpanded && z === 1) setIsStageExpanded(false);
                        }}
                        className={`px-2 py-0.5 rounded-lg transition cursor-pointer ${
                          stageZoomLevel === z && !isStageExpanded
                            ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black shadow-xs'
                            : 'text-[#475569] hover:text-[#0F172A] hover:bg-indigo-50'
                        }`}
                        title={`Zoom ${z}x`}
                      >
                        {z === 2 ? '2.0x 🔍' : `${z.toFixed(1)}x`}
                      </button>
                    ))}

                    <span className="w-[1px] h-3 bg-[#E2E8F0] mx-0.5" />

                    {/* Crosshair guide toggle */}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setShowStageCrosshair(!showStageCrosshair);
                      }}
                      className={`p-1 rounded-lg transition cursor-pointer ${
                        showStageCrosshair
                          ? 'bg-cyan-600 text-white font-black shadow-xs'
                          : 'text-[#475569] hover:text-[#0F172A] hover:bg-indigo-50'
                      }`}
                      title="Toggle Center Alignment Crosshair Guide"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                    </button>

                    {/* Expand / Collapse HD View */}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        const next = !isStageExpanded;
                        setIsStageExpanded(next);
                        if (next) setStageZoomLevel(2);
                      }}
                      className={`px-2 py-0.5 rounded-lg flex items-center gap-1 transition cursor-pointer ${
                        isStageExpanded
                          ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black shadow-xs'
                          : 'text-[#475569] hover:text-[#0F172A] hover:bg-indigo-50'
                      }`}
                      title="Expand HD Details Inspection Mode"
                    >
                      {isStageExpanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                      <span>{isStageExpanded ? 'Collapse' : 'Expand HD'}</span>
                    </button>
                  </div>
                </div>

                {/* Live Card Metadata */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                    <span className="text-base sm:text-lg font-black text-[#0F172A]">
                      {name || 'Untitled Frame'}
                    </span>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full text-white bg-gradient-to-r ${
                        RARITY_PRESETS.find((r) => r.id === rarity)?.color
                      } shadow-sm`}
                    >
                      {rarity}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {tag}
                    </span>
                  </div>

                  <p className="text-xs text-[#64748B] line-clamp-1 max-w-md">
                    {description || 'No description provided'}
                  </p>

                  {/* Pricing and Unlock Trigger Pills */}
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1 text-[11px] font-bold">
                    <span className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 flex items-center space-x-1 tabular-nums">
                      <Gem className="w-3.5 h-3.5 text-amber-600" />
                      <span>{price > 0 ? `${price.toLocaleString()} Diamonds` : 'FREE / BONUS'}</span>
                    </span>

                    <span className="px-2.5 py-1 rounded-xl bg-cyan-50 text-cyan-800 border border-cyan-200 flex items-center space-x-1">
                      <Clock className="w-3.5 h-3.5 text-cyan-600" />
                      <span>{expiresIn}</span>
                    </span>

                    <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center space-x-1">
                      {distributionMethod === 'event' && <Trophy className="w-3.5 h-3.5 text-rose-600" />}
                      {distributionMethod === 'recharge' && <CreditCard className="w-3.5 h-3.5 text-amber-600" />}
                      {distributionMethod === 'gift_bonus' && <Gift className="w-3.5 h-3.5 text-pink-600" />}
                      {distributionMethod === 'shop' && <ShoppingBag className="w-3.5 h-3.5 text-indigo-600" />}
                      <span>{bonusTargetRequirement}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Quick Stage Controls */}
              <div className="flex flex-col sm:flex-row md:flex-col items-center gap-2 shrink-0">
                {/* Zoom & Expand HD Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    const next = !isStageExpanded;
                    setIsStageExpanded(next);
                    if (next) setStageZoomLevel(2);
                    setFlowFeedbackMessage(
                      next
                        ? '🔍 Ultra-HD Details Inspection View Expanded!'
                        : 'Collapsed to standard preview.'
                    );
                  }}
                  className={`w-full sm:w-auto px-4 py-2 rounded-xl border text-xs font-black flex items-center justify-center space-x-1.5 transition active:scale-95 cursor-pointer shadow-sm ${
                    isStageExpanded
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-indigo-500'
                      : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50'
                  }`}
                  title="Expand or zoom to inspect high-resolution frame details"
                >
                  {isStageExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                  <span>{isStageExpanded ? 'Exit HD Zoom' : '🔍 Zoom & Expand HD'}</span>
                </button>

                {/* Fullscreen Cinema Test */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playGiftFanfare();
                    setIsFullscreenCinema(true);
                  }}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white text-xs font-black flex items-center justify-center space-x-1.5 shadow-sm transition active:scale-95 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>🎬 Cinema Test</span>
                </button>

                {/* Frame Placement Quick Toggle: Front vs Behind DP */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    const nextPlacement = frameLayerPlacement === 'front' ? 'behind' : 'front';
                    setFrameLayerPlacement(nextPlacement);
                    setFlowFeedbackMessage(
                      nextPlacement === 'behind'
                        ? '🔳 Frame Layer: BEHIND DP (फ्रेम DP के पीछे सेट हुआ)'
                        : '🔲 Frame Layer: IN FRONT OF DP (फ्रेम DP के आगे सेट हुआ)'
                    );
                  }}
                  className={`w-full sm:w-auto px-3.5 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition active:scale-95 cursor-pointer ${
                    frameLayerPlacement === 'behind'
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-indigo-500 shadow-sm'
                      : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-slate-50'
                  }`}
                  title="Toggle whether frame renders in front of or behind the profile picture"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{frameLayerPlacement === 'behind' ? 'Layer: Behind DP 🔳' : 'Layer: Front of DP 🔲'}</span>
                </button>

                {/* Mic Speaking Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setIsMicSpeakingSim(!isMicSpeakingSim);
                  }}
                  className={`w-full sm:w-auto px-3.5 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition active:scale-95 cursor-pointer ${
                    isMicSpeakingSim
                      ? 'bg-[#10B981] text-white border-emerald-500 shadow-sm animate-pulse'
                      : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-slate-50'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>{isMicSpeakingSim ? 'Mic Pulsing' : 'Test Mic'}</span>
                </button>

                {/* Switch Test Model Avatar */}
                <div className="flex items-center space-x-1 pt-1">
                  {PREVIEW_AVATARS.map((av, idx) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedAvatarIdx(idx);
                      }}
                      className={`w-6 h-6 rounded-full overflow-hidden border-2 transition ${
                        selectedAvatarIdx === idx ? 'border-[#6366F1] scale-110' : 'border-[#E2E8F0] opacity-70 hover:opacity-100'
                      }`}
                      title={`Preview on ${av.label}`}
                    >
                      <img src={av.url} alt={av.label} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* ━━━━━━━━━━━━━━━━━━━━ EXPANDED ULTRA-HD INSPECTION STUDIO DECK ━━━━━━━━━━━━━━━━━━━━ */}
            {isStageExpanded && (
              <div className="mt-4 pt-4 border-t border-[#E2E8F0] animate-in fade-in slide-in-from-top-2 duration-300 space-y-3.5">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 bg-white p-3 rounded-2xl border border-[#E2E8F0]">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-cyan-500 animate-pulse" />
                    <span className="text-xs font-black text-[#0F172A]">
                      High-Resolution Frame Inspection Deck (उच्च-रिज़ॉल्यूशन विवरण पूर्वावलोकन)
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-700 border border-cyan-200 text-[9.5px] font-black">
                      {stageZoomLevel === 2 ? '2.0x ULTRA HD' : stageZoomLevel === 1.5 ? '1.5x MACRO' : '1.0x STANDARD'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setShowStageCrosshair(!showStageCrosshair);
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border flex items-center gap-1 transition cursor-pointer ${
                        showStageCrosshair
                          ? 'bg-cyan-600 text-white border-cyan-500 font-black'
                          : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:text-[#0F172A]'
                      }`}
                    >
                      <Crosshair className="w-3 h-3" />
                      <span>{showStageCrosshair ? 'Hide Guides' : 'DP Center Guides'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setIsStageExpanded(false);
                      }}
                      className="px-2.5 py-1 rounded-xl bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A] border border-[#E2E8F0] text-[11px] font-bold cursor-pointer"
                    >
                      Close Deck ✕
                    </button>
                  </div>
                </div>

                {/* Macro Inspection Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  {/* Card 1: Micro Alignment Controls */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0F172A] text-[11px] flex items-center gap-1">
                        <Sliders className="w-3.5 h-3.5 text-[#6366F1]" />
                        <span>Micro Alignment Tuning</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setFrameScale(1.0);
                          setFrameOffsetX(0);
                          setFrameOffsetY(0);
                        }}
                        className="text-[10px] text-indigo-700 hover:text-indigo-900 flex items-center gap-0.5 cursor-pointer font-semibold"
                      >
                        <RotateCcw className="w-2.5 h-2.5" /> Reset
                      </button>
                    </div>

                    <div className="space-y-2 text-[10.5px]">
                      <div>
                        <div className="flex justify-between text-[#475569] mb-0.5 tabular-nums">
                          <span>Scale ({frameScale.toFixed(2)}x):</span>
                        </div>
                        <input
                          type="range"
                          min="0.75"
                          max="1.4"
                          step="0.01"
                          value={frameScale}
                          onChange={(e) => setFrameScale(parseFloat(e.target.value))}
                          className="w-full accent-[#6366F1] h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <div className="flex justify-between text-[#475569] mb-0.5 tabular-nums">
                            <span>Offset X: {frameOffsetX}px</span>
                          </div>
                          <input
                            type="range"
                            min="-25"
                            max="25"
                            step="1"
                            value={frameOffsetX}
                            onChange={(e) => setFrameOffsetX(parseInt(e.target.value))}
                            className="w-full accent-cyan-600 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[#475569] mb-0.5 tabular-nums">
                            <span>Offset Y: {frameOffsetY}px</span>
                          </div>
                          <input
                            type="range"
                            min="-25"
                            max="25"
                            step="1"
                            value={frameOffsetY}
                            onChange={(e) => setFrameOffsetY(parseInt(e.target.value))}
                            className="w-full accent-[#8B5CF6] h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: High-Res Edge & Quality Specs */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] space-y-2">
                    <span className="font-bold text-[#0F172A] text-[11px] block">
                      Quality &amp; Edge Specs
                    </span>
                    <div className="space-y-1.5 text-[10.5px]">
                      <div className="flex items-center justify-between p-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="text-[#64748B]">Aperture Clearance:</span>
                        <span className="font-bold text-emerald-700">100% Unblocked DP</span>
                      </div>
                      <div className="flex items-center justify-between p-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="text-[#64748B]">Layer Placement:</span>
                        <span className="font-bold text-indigo-700">
                          {frameLayerPlacement === 'behind' ? '🔳 Behind DP' : '🔲 In Front of DP'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between p-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="text-[#64748B]">Transparency Alpha:</span>
                        <span className="font-bold text-cyan-700">Ultra-Clear PNG/SVG</span>
                      </div>
                    </div>
                  </div>

                  {/* Card 3: Live Profile Application Test */}
                  <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-indigo-200 flex flex-col justify-between space-y-2">
                    <div>
                      <span className="font-bold text-[#0F172A] text-[11px] block">
                        Profile Application Check
                      </span>
                      <p className="text-[10px] text-[#475569] mt-1 leading-snug">
                        Verify that all wings, crowns, badges, and VIP ribbons fit seamlessly on profile avatars before applying.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playGiftFanfare();
                        setFlowFeedbackMessage(`🎉 Frame "${name}" high-res details verified & approved!`);
                      }}
                      className="w-full py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-sm hover:brightness-105 active:scale-95 transition cursor-pointer"
                    >
                      ✓ High-Res Details Approved
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Flow Feedback Toast Banner */}
          {flowFeedbackMessage && (
            <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-between text-xs text-indigo-900 animate-in fade-in slide-in-from-top-1 shadow-sm">
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-[#6366F1] shrink-0" />
                <span className="font-bold">{flowFeedbackMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setFlowFeedbackMessage(null)}
                className="text-indigo-500 hover:text-indigo-900 text-xs font-black px-1.5 py-0.5"
              >
                ✕
              </button>
            </div>
          )}

          {/* Navigation Tabs for Granular Configuration */}
          <div className="flex items-center space-x-1.5 border-b border-[#E2E8F0] pb-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('inventory');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'inventory'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              <span>👑 Frame Inventory</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums ${activeTab === 'inventory' ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700'}`}>
                {allAvatarFrames.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('design');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'design'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>1. Name, Category &amp; Price</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('gallery');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'gallery'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>2. Frame Icon (Gallery / Device)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('effects');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'effects'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>3. Frame Visual Effect</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('distribution');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'distribution'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]'
              }`}
            >
              <Gift className="w-3.5 h-3.5" />
              <span>4. Bonus &amp; Distribution</span>
            </button>
          </div>

          {/* ━━━━━━━━━━━━━━━━━━━━ TAB 0: FRAME INVENTORY & CATEGORY FILTER SYSTEM ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'inventory' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Header Info & Expand / Zoom Toggle Toolbar */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-[#6366F1]" />
                    <span>Browse &amp; Manage Frame Inventory (फ्रेम इन्वेंटरी)</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold tabular-nums">
                      {filteredInventoryFrames.length} Frames
                    </span>
                  </h3>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Filter by Animated, Static, VIP or Event categories. Use the Zoom toggle to examine fine craftsmanship before selecting!
                  </p>
                </div>

                {/* Toolbar Actions: Expand/Zoom Toggle */}
                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setIsGridZoomed(!isGridZoomed);
                    }}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-black flex items-center space-x-1.5 transition active:scale-95 cursor-pointer ${
                      isGridZoomed
                        ? 'bg-cyan-600 text-white border-cyan-500 shadow-sm'
                        : 'bg-white text-cyan-700 border-[#E2E8F0] hover:bg-cyan-50'
                    }`}
                    title={isGridZoomed ? 'Switch to Standard 3-Column Grid' : 'Switch to High-Res 2-Column Zoom View'}
                  >
                    {isGridZoomed ? (
                      <>
                        <ZoomOut className="w-3.5 h-3.5" />
                        <span>Zoom: High-Res (2 Col)</span>
                      </>
                    ) : (
                      <>
                        <ZoomIn className="w-3.5 h-3.5" />
                        <span>Zoom: Standard (3 Col)</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveTab('design');
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs flex items-center space-x-1 shadow-sm transition active:scale-95 cursor-pointer"
                  >
                    <span>+ New Frame</span>
                  </button>
                </div>
              </div>

              {/* CATEGORY FILTER SYSTEM (Animated, Static, VIP, Event) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-[#6366F1]" />
                    <span>Filter By Category (श्रेणी चुनें):</span>
                  </span>
                  <span className="text-[10px] text-[#64748B] tabular-nums">
                    Showing {filteredInventoryFrames.length} of {allAvatarFrames.length} items
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* ALL */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setInventoryCategoryFilter('ALL');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition flex items-center space-x-1.5 cursor-pointer ${
                      inventoryCategoryFilter === 'ALL'
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                        : 'bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A] border border-[#E2E8F0]'
                    }`}
                  >
                    <span>🌐 All Frames</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums ${inventoryCategoryFilter === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-200 text-[#0F172A]'}`}>
                      {categoryCounts.ALL}
                    </span>
                  </button>

                  {/* ANIMATED */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setInventoryCategoryFilter('ANIMATED');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition flex items-center space-x-1.5 cursor-pointer ${
                      inventoryCategoryFilter === 'ANIMATED'
                        ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-sm'
                        : 'bg-[#F8FAFC] text-cyan-700 hover:bg-cyan-50 border border-[#E2E8F0]'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    <span>Animated (गतिशील)</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums ${inventoryCategoryFilter === 'ANIMATED' ? 'bg-white/20 text-white' : 'bg-cyan-50 text-cyan-800'}`}>
                      {categoryCounts.ANIMATED}
                    </span>
                  </button>

                  {/* STATIC */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setInventoryCategoryFilter('STATIC');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition flex items-center space-x-1.5 cursor-pointer ${
                      inventoryCategoryFilter === 'STATIC'
                        ? 'bg-gradient-to-r from-[#10B981] to-teal-600 text-white shadow-sm'
                        : 'bg-[#F8FAFC] text-teal-700 hover:bg-teal-50 border border-[#E2E8F0]'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Static (स्थिर लक्ज़री)</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums ${inventoryCategoryFilter === 'STATIC' ? 'bg-white/20 text-white' : 'bg-teal-50 text-teal-800'}`}>
                      {categoryCounts.STATIC}
                    </span>
                  </button>

                  {/* VIP */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setInventoryCategoryFilter('VIP');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition flex items-center space-x-1.5 cursor-pointer ${
                      inventoryCategoryFilter === 'VIP'
                        ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                        : 'bg-[#F8FAFC] text-amber-700 hover:bg-amber-50 border border-[#E2E8F0]'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5 fill-current" />
                    <span>VIP &amp; SVIP (वीआईपी)</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums ${inventoryCategoryFilter === 'VIP' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-800'}`}>
                      {categoryCounts.VIP}
                    </span>
                  </button>

                  {/* EVENT */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setInventoryCategoryFilter('EVENT');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition flex items-center space-x-1.5 cursor-pointer ${
                      inventoryCategoryFilter === 'EVENT'
                        ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-sm'
                        : 'bg-[#F8FAFC] text-rose-700 hover:bg-rose-50 border border-[#E2E8F0]'
                    }`}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Event (इवेंट चैंपियंस)</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums ${inventoryCategoryFilter === 'EVENT' ? 'bg-white/20 text-white' : 'bg-rose-50 text-rose-800'}`}>
                      {categoryCounts.EVENT}
                    </span>
                  </button>
                </div>
              </div>

              {/* SEARCH FILTER BAR */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  placeholder="Search frames by title, tags (e.g. SVIP, Event, Rose, Cyber)..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] placeholder-[#64748B] text-xs focus:outline-none focus:border-[#6366F1]"
                />
                {inventorySearch && (
                  <button
                    type="button"
                    onClick={() => setInventorySearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* FRAME INVENTORY GRID (Supports Standard 3-Col and Zoomed 2-Col) */}
              {filteredInventoryFrames.length === 0 ? (
                <div className="py-12 text-center rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <Crown className="w-8 h-8 text-indigo-300 mx-auto mb-2" />
                  <p className="text-xs font-bold text-[#0F172A]">No frames found in this category</p>
                  <p className="text-[10px] text-[#64748B] mt-0.5">Try selecting another filter or clear your search</p>
                  <button
                    type="button"
                    onClick={() => {
                      setInventoryCategoryFilter('ALL');
                      setInventorySearch('');
                    }}
                    className="mt-3 px-3 py-1 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold hover:bg-indigo-100 transition"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : (
                <div
                  className={`grid gap-3.5 ${
                    isGridZoomed
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3'
                  }`}
                >
                  {filteredInventoryFrames.map((item) => {
                    const isSelected = selectedTemplateId === item.id;
                    const animated = isFrameAnimated(item);
                    const vip = isFrameVip(item);
                    const event = isFrameEvent(item);

                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 rounded-2xl border transition relative flex flex-col justify-between group ${
                          isSelected
                            ? 'bg-indigo-50/70 border-[#6366F1] shadow-[0_4px_20px_rgba(99,102,241,0.15)] ring-2 ring-[#6366F1]/40'
                            : 'bg-white border-[#E2E8F0] hover:border-indigo-300 shadow-[0_4px_20px_rgba(15,23,42,0.04)]'
                        }`}
                      >
                        {/* Top Badges */}
                        <div className="flex items-center justify-between gap-1 mb-2.5">
                          <span
                            className={`text-[8.5px] font-black px-2 py-0.5 rounded-full text-white shadow-xs ${
                              item.rarity === 'SVIP'
                                ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                                : item.rarity === 'Mythic'
                                ? 'bg-gradient-to-r from-rose-500 to-pink-500'
                                : item.rarity === 'Legend'
                                ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                                : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]'
                            }`}
                          >
                            {item.rarity}
                          </span>

                          <div className="flex items-center space-x-1">
                            {/* Animated vs Static Tag */}
                            <span
                              className={`text-[8px] font-black px-1.5 py-0.5 rounded-full ${
                                animated
                                  ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                                  : 'bg-teal-50 text-teal-700 border border-teal-200'
                              }`}
                            >
                              {animated ? '⚡ Animated' : '🛡️ Static'}
                            </span>

                            {vip && (
                              <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                👑 VIP
                              </span>
                            )}
                            {event && (
                              <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                                🏆 Event
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Center DP Frame Stage Preview (Dark well behind screen-blended frame) */}
                        <div className="flex flex-col items-center text-center my-1">
                          <div className="relative mb-2.5 p-3 rounded-2xl bg-slate-900 border border-[#E2E8F0] transition-transform duration-300 group-hover:scale-105">
                            <AvatarWithFrame
                              avatarUrl={currentAvatarUrl}
                              name="User Preview"
                              frameItem={item}
                              size={isGridZoomed ? 'xl' : 'lg'}
                            />

                            {isSelected && (
                              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.2 rounded-full bg-[#6366F1] text-white text-[8.5px] font-black uppercase shadow-md flex items-center gap-0.5 z-20 whitespace-nowrap">
                                <Check className="w-2.5 h-2.5 stroke-[3]" /> Active in Editor
                              </span>
                            )}
                          </div>

                          <h4 className="text-xs font-black text-[#0F172A] line-clamp-1">
                            {item.name}
                          </h4>

                          <p className="text-[10px] text-[#64748B] mt-0.5 line-clamp-2 leading-relaxed">
                            {item.description}
                          </p>

                          {/* Zoom View Extra Specifications */}
                          {isGridZoomed && (
                            <div className="w-full mt-2 p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] text-left grid grid-cols-2 gap-1.5">
                              <div>
                                <span className="text-[#64748B] block text-[9px]">Effect Theme:</span>
                                <span className="text-[#0F172A] font-bold truncate block">
                                  {item.effectTheme?.slice(0, 24) || 'Custom Shader'}...
                                </span>
                              </div>
                              <div>
                                <span className="text-[#64748B] block text-[9px]">Scale &amp; Center:</span>
                                <span className="text-cyan-700 font-bold tabular-nums">
                                  {item.frameScale ? `${item.frameScale}x` : '1.0x'} (Centered)
                                </span>
                              </div>
                            </div>
                          )}

                          {/* Price & Bonus Milestone Pill */}
                          <div className="w-full mt-2 p-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-[10px]">
                            <span className="text-amber-700 font-black flex items-center gap-1 tabular-nums">
                              <Gem className="w-3 h-3 text-amber-500" />
                              <span>{item.price && item.price > 0 ? `${item.price.toLocaleString()}` : 'Bonus'}</span>
                            </span>
                            <span className="text-[#64748B] font-bold truncate max-w-[130px]">
                              {item.bonusTargetRequirement || item.tag || 'Flo Bag Wardrobe'}
                            </span>
                          </div>
                        </div>

                        {/* Card Actions: Expand/Zoom Details & Select Button */}
                        <div className="mt-3 pt-2.5 border-t border-[#E2E8F0] flex items-center space-x-1.5">
                          {/* Inspect High-Res Zoom Lightbox Toggle Button */}
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setInspectedFrame(item);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-indigo-50 text-[#475569] hover:text-[#0F172A] text-[11px] font-bold flex items-center space-x-1 border border-[#E2E8F0] transition active:scale-95 cursor-pointer shrink-0"
                            title="Inspect high-resolution zoom details before selecting"
                          >
                            <ZoomIn className="w-3 h-3 text-cyan-600" />
                            <span>Zoom</span>
                          </button>

                          {/* Select & Load into Editor */}
                          <button
                            type="button"
                            onClick={() => handleSelectFrameTemplate(item, false)}
                            className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-black transition active:scale-95 flex items-center justify-center space-x-1 cursor-pointer ${
                              isSelected
                                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                                : 'bg-white hover:bg-indigo-50 text-[#0F172A] border border-[#E2E8F0] hover:border-indigo-300'
                            }`}
                          >
                            <Crown className="w-3 h-3" />
                            <span>{isSelected ? 'Loaded in Studio' : 'Select Frame'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━ TAB 1: DESIGN & BASIC INFO ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'design' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Frame Name */}
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1 flex items-center justify-between">
                    <span>Frame Name (फ्रेम का नाम)</span>
                    <button
                      type="button"
                      onClick={() => {
                        const randomNames = [
                          'Celestial Starlight Halo',
                          'Inferno Sovereign Dragon',
                          'Cyber Hologram Matrix',
                          'Rose Velvet Royalty',
                          'Valkyrie Gold Feather',
                          'Galaxy Titan Eclipse',
                        ];
                        setName(randomNames[Math.floor(Math.random() * randomNames.length)]);
                        soundEngine.playClick();
                      }}
                      className="text-[10px] text-indigo-600 hover:underline flex items-center gap-0.5 font-bold"
                    >
                      <Sparkles className="w-3 h-3" /> Auto-Suggest
                    </button>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Celestial Golden Phoenix"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-medium focus:outline-none focus:border-indigo-500 text-xs"
                  />
                </div>

                {/* Item Category */}
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1">
                    Item Category (आइटम श्रेणी)
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as BagCategory)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-medium focus:outline-none focus:border-indigo-500 text-xs"
                  >
                    <option value="avatar-frame">🖼️ Avatar Frame (अवतार फ्रेम)</option>
                    <option value="name-plate">🏷️ Name Plate (नेम प्लेट)</option>
                    <option value="profile-decoration">✨ Profile Decoration (कार्ड डेकोरेशन)</option>
                    <option value="chat-bubble">💬 Chat Bubble (चैट बबल)</option>
                    <option value="sound-wave">🌊 Mic Sound Wave (माइक साउंड वेव)</option>
                    <option value="entrance-effect">🚀 Entrance Effect (एंट्रेंस इफ़ेक्ट)</option>
                  </select>
                </div>
              </div>

              {/* Rarity & Diamond Price */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                    Rarity Tier (दुर्लभता स्तर)
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {RARITY_PRESETS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setRarity(r.id);
                        }}
                        className={`py-2 rounded-xl text-center font-bold text-[10px] transition border cursor-pointer ${
                          rarity === r.id
                            ? `bg-gradient-to-r ${r.color} text-white ${r.border} shadow-sm`
                            : 'bg-white border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Diamond Price */}
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1 flex items-center justify-between">
                    <span>Diamond Price (डायमंड कीमत)</span>
                    <span className="text-[10px] text-amber-700 font-semibold">Set 0 for Free/Bonus</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-indigo-600 font-bold">
                      💎
                    </div>
                    <input
                      type="number"
                      value={price}
                      onChange={(e) => setPrice(Number(e.target.value))}
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-bold tabular-nums focus:outline-none focus:border-indigo-500 text-xs"
                      placeholder="0"
                    />
                  </div>
                  {/* Quick price presets */}
                  <div className="flex items-center space-x-1.5 mt-1.5">
                    {[0, 5000, 15000, 25000, 50000].map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setPrice(p);
                        }}
                        className="px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] font-bold text-indigo-700 hover:border-indigo-400 tabular-nums transition cursor-pointer"
                      >
                        {p === 0 ? 'Free' : `${(p / 1000)}k`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tag & Expiration */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1">
                    Badge Tag (बैज टैग)
                  </label>
                  <input
                    type="text"
                    value={tag}
                    onChange={(e) => setTag(e.target.value)}
                    placeholder="e.g. 👑 SVIP Exclusive"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-medium focus:outline-none focus:border-indigo-500 text-xs"
                  />
                  {/* Preset badge tags */}
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {TAG_PRESETS.slice(0, 5).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setTag(t);
                        }}
                        className="px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[9px] text-[#475569] hover:border-indigo-400 hover:text-[#0F172A] transition cursor-pointer"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1">
                    Duration / Expiration (अवधि)
                  </label>
                  <select
                    value={expiresIn}
                    onChange={(e) => setExpiresIn(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-medium focus:outline-none focus:border-indigo-500 text-xs"
                  >
                    <option value="Permanent">Permanent (हमेशा के लिए)</option>
                    <option value="30 Days">30 Days (30 दिन)</option>
                    <option value="15 Days">15 Days (15 दिन)</option>
                    <option value="7 Days">7 Days (7 दिन)</option>
                    <option value="3 Days">3 Days (3 दिन)</option>
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  Item Description (विवरण)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Majestic celestial wings swirling with pure golden starlight"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-medium focus:outline-none focus:border-indigo-500 text-xs"
                />
              </div>

              {/* Profile Picture Layering: Front vs Behind DP */}
              <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Profile Picture Layer Placement (फ्रेम लेयर स्थिति: DP के आगे या पीछे)</span>
                  </label>
                  <span className="text-[10px] text-indigo-700 font-bold px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200">
                    {frameLayerPlacement === 'behind' ? 'Behind DP (पीछे)' : 'In Front of DP (आगे)'}
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B]">
                  Choose whether the frame overlays on top of the user&apos;s photo or sits behind it as a decorative backdrop/wings aura.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {/* Option 1: In Front of DP */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setFrameLayerPlacement('front');
                      setFlowFeedbackMessage('🔲 Frame Layer: IN FRONT OF DP');
                    }}
                    className={`p-3 rounded-2xl border cursor-pointer transition active:scale-98 ${
                      frameLayerPlacement === 'front'
                        ? 'bg-gradient-to-br from-amber-50 to-indigo-50 border-amber-400 shadow-sm ring-1 ring-amber-300'
                        : 'bg-white border-[#E2E8F0] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 border border-amber-200 flex items-center justify-center font-bold text-sm shrink-0">
                        🔲
                      </div>
                      <div className="flex-1">
                        <div className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                          <span>In Front of Profile Picture (DP के आगे)</span>
                          {frameLayerPlacement === 'front' && <Check className="w-3.5 h-3.5 text-amber-600" />}
                        </div>
                        <div className="text-[10px] text-[#64748B] mt-0.5 leading-snug">
                          Classic overlay: circular wreaths, crowns, glasses &amp; luxury border rings sit directly on top.
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Option 2: Behind DP */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setFrameLayerPlacement('behind');
                      setFlowFeedbackMessage('🔳 Frame Layer: BEHIND DP');
                    }}
                    className={`p-3 rounded-2xl border cursor-pointer transition active:scale-98 ${
                      frameLayerPlacement === 'behind'
                        ? 'bg-gradient-to-br from-[#EEF2FF] to-[#F5F3FF] border-indigo-400 shadow-sm ring-1 ring-indigo-300'
                        : 'bg-white border-[#E2E8F0] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 border border-indigo-200 flex items-center justify-center font-bold text-sm shrink-0">
                        🔳
                      </div>
                      <div className="flex-1">
                        <div className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                          <span>Behind Profile Picture (DP के पीछे)</span>
                          {frameLayerPlacement === 'behind' && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                        </div>
                        <div className="text-[10px] text-[#64748B] mt-0.5 leading-snug">
                          Backdrop aura: angel wings, cosmic halos, glowing flares expand outwards while user face stays 100% uncovered.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━ TAB 2: FRAME ICON (GALLERY / UPLOAD) ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'gallery' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* UPLOAD FROM DEVICE GALLERY (PNG & GIF) */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center space-x-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-[#E2E8F0] flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                    {customIconUrl ? (
                      <img
                        src={customIconUrl}
                        alt="Custom Icon"
                        className="w-full h-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <ImageIcon className="w-7 h-7 text-amber-300" />
                    )}
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-[#0F172A] flex items-center gap-1.5 flex-wrap">
                      <span>Upload Frame (PNG / GIF गैलरी से अपलोड करें)</span>
                      {customIconUrl && (
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black ${
                          isCustomGif || customIconUrl.includes('.gif')
                            ? 'bg-pink-50 text-pink-700 border border-pink-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}>
                          {isCustomGif || customIconUrl.includes('.gif') ? '🔥 GIF ANIMATED' : '✨ PNG TRANSPARENT'}
                        </span>
                      )}
                    </h4>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Upload transparent PNG halos or animated looping GIF frames — user&apos;s DP wraps in center!
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0 flex-wrap gap-y-2">
                  {/* UPLOAD PNG */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      pngFileInputRef.current?.click();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#10B981] hover:brightness-105 text-white font-black text-xs flex items-center space-x-1.5 shadow-sm transition active:scale-95 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Upload PNG</span>
                  </button>

                  {/* UPLOAD GIF */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      gifFileInputRef.current?.click();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs flex items-center space-x-1.5 shadow-sm transition active:scale-95 cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5 text-amber-300" />
                    <span>Upload GIF</span>
                  </button>

                  {/* TOGGLE REMOVE BLACK BG */}
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setRemoveBlackBg(!removeBlackBg);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center space-x-1.5 ${
                      removeBlackBg
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-xs'
                        : 'bg-white text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{removeBlackBg ? '✓ Black BG Removed' : 'Remove Black BG'}</span>
                  </button>

                  {customIconUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setCustomIconUrl(null);
                        setIsCustomGif(false);
                      }}
                      className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-100 transition cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {/* CURATED EMBLEM GALLERY */}
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-2 flex items-center justify-between">
                  <span>Chatzo Luxury Emblem Gallery (लक्ज़री प्रतीक गैलरी)</span>
                  <span className="text-[10px] text-[#64748B]">Click to Select Emblem</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {GALLERY_EMBLEM_PRESETS.map((emb) => {
                    const isSelected = !customIconUrl && icon === emb.icon;
                    return (
                      <button
                        key={emb.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setIcon(emb.icon);
                          setCustomIconUrl(null);
                        }}
                        className={`p-2.5 rounded-2xl border text-left flex items-center space-x-2.5 transition active:scale-95 cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-50 border-indigo-400 shadow-sm ring-1 ring-indigo-300'
                            : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="w-9 h-9 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-xl shrink-0">
                          {emb.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-[11px] font-bold text-[#0F172A] truncate">{emb.name}</div>
                          <div className={`text-[10px] font-semibold ${emb.color}`}>Pre-Tuned</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Emoji Picker Input */}
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  Or enter Custom Emoji / Character
                </label>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={icon}
                    maxLength={6}
                    onChange={(e) => {
                      setIcon(e.target.value);
                      setCustomIconUrl(null);
                    }}
                    placeholder="e.g. 👑"
                    className="w-24 px-3 py-2 text-center rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-bold text-lg focus:outline-none focus:border-indigo-500"
                  />
                  <span className="text-[11px] text-[#64748B]">
                    Type any emoji to appear on the top-right corner of the frame
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━ TAB 3: VISUAL EFFECTS ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'effects' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <label className="block text-xs font-bold text-[#0F172A] mb-1 flex items-center justify-between">
                <span>Visual Aura &amp; Frame Shader Presets (इफ़ेक्ट व आभामंडल शैलियाँ)</span>
                <span className="text-[10px] text-indigo-700 font-bold tabular-nums">{FRAME_EFFECTS.length} Cinematic FX Available</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {FRAME_EFFECTS.map((eff, idx) => {
                  const isSelected = selectedEffectIdx === idx && !customEffectTheme;
                  return (
                    <button
                      key={eff.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedEffectIdx(idx);
                        setCustomEffectTheme('');
                      }}
                      className={`p-3 rounded-2xl border text-left flex items-center space-x-3 transition active:scale-98 cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-50 border-indigo-400 shadow-sm ring-1 ring-indigo-300'
                          : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-full bg-gradient-to-r ${eff.accent} shrink-0 ring-2 ring-white shadow-sm flex items-center justify-center`}
                      >
                        <Sparkles className="w-4 h-4 text-white drop-shadow-md" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-black text-[#0F172A] truncate">{eff.name}</div>
                        <div className="text-[10px] text-[#64748B] mt-0.5">{eff.hindiName}</div>
                      </div>
                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-black shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Advanced Custom CSS Ring Override */}
              <div className="pt-2">
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  Custom Tailwind Ring/Border Class (वैकल्पिक कस्टम स्टाइल)
                </label>
                <input
                  type="text"
                  value={customEffectTheme}
                  onChange={(e) => setCustomEffectTheme(e.target.value)}
                  placeholder="e.g. border-amber-400 ring-4 ring-yellow-400 shadow-[0_0_20px_gold]"
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-mono text-[11px] focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━ TAB 4: DISTRIBUTION & BONUS REWARDS ━━━━━━━━━━━━━━━━━━━━ */}
          {activeTab === 'distribution' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div>
                <h4 className="text-xs font-black text-[#0F172A] mb-1">
                  Frame Distribution Channel (फ्रेम अनलॉक विधि)
                </h4>
                <p className="text-[11px] text-[#64748B] mb-3">
                  Select how users can acquire or earn this frame: Event victory, Recharge milestone, or Gift bonus!
                </p>

                {/* 4 Cards for Event, Recharge, Gift Bonus, Shop */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Event Reward */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setDistributionMethod('event');
                      setBonusTargetRequirement('Live Event / Tournament Rank 1-3 Winner');
                    }}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition active:scale-98 ${
                      distributionMethod === 'event'
                        ? 'bg-gradient-to-br from-rose-50 to-indigo-50 border-rose-400 shadow-sm ring-1 ring-rose-300'
                        : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5">
                      <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center text-lg shrink-0">
                        🏆
                      </div>
                      <div className="flex-1">
                        <div className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                          <span>Event Reward (इवेंट रिवॉर्ड)</span>
                          {distributionMethod === 'event' && (
                            <Check className="w-3.5 h-3.5 text-rose-600" />
                          )}
                        </div>
                        <div className="text-[10px] text-[#64748B] mt-0.5">
                          Awarded to Live Tournament &amp; State War champions
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Recharge Bonus */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setDistributionMethod('recharge');
                      setBonusTargetRequirement('Recharge 50,000 Diamonds Milestone');
                    }}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition active:scale-98 ${
                      distributionMethod === 'recharge'
                        ? 'bg-gradient-to-br from-amber-50 to-indigo-50 border-amber-400 shadow-sm ring-1 ring-amber-300'
                        : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5">
                      <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center text-lg shrink-0">
                        💎
                      </div>
                      <div className="flex-1">
                        <div className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                          <span>Recharge Bonus (रिचार्ज बोनस)</span>
                          {distributionMethod === 'recharge' && (
                            <Check className="w-3.5 h-3.5 text-amber-600" />
                          )}
                        </div>
                        <div className="text-[10px] text-[#64748B] mt-0.5">
                          Automatically unlocked when user completes recharge goals
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Gift Bonus */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setDistributionMethod('gift_bonus');
                      setBonusTargetRequirement('Send 25,000 Diamonds in Chatroom Gifts');
                    }}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition active:scale-98 ${
                      distributionMethod === 'gift_bonus'
                        ? 'bg-gradient-to-br from-pink-50 to-indigo-50 border-pink-400 shadow-sm ring-1 ring-pink-300'
                        : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5">
                      <div className="w-9 h-9 rounded-xl bg-pink-50 text-pink-600 border border-pink-200 flex items-center justify-center text-lg shrink-0">
                        🎁
                      </div>
                      <div className="flex-1">
                        <div className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                          <span>Gift Bonus (गिफ्ट बोनस)</span>
                          {distributionMethod === 'gift_bonus' && (
                            <Check className="w-3.5 h-3.5 text-pink-600" />
                          )}
                        </div>
                        <div className="text-[10px] text-[#64748B] mt-0.5">
                          Awarded for sending or receiving targeted gifts
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Direct Flo Bag Shop */}
                  <div
                    onClick={() => {
                      soundEngine.playClick();
                      setDistributionMethod('shop');
                      setBonusTargetRequirement('Available in Flo Bag Direct Diamond Store');
                    }}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition active:scale-98 ${
                      distributionMethod === 'shop'
                        ? 'bg-gradient-to-br from-[#ECFEFF] to-[#EEF2FF] border-cyan-400 shadow-sm ring-1 ring-cyan-300'
                        : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5">
                      <div className="w-9 h-9 rounded-xl bg-cyan-50 text-cyan-600 border border-cyan-200 flex items-center justify-center text-lg shrink-0">
                        🛍️
                      </div>
                      <div className="flex-1">
                        <div className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                          <span>Flo Bag Direct (डायमंड स्टोर)</span>
                          {distributionMethod === 'shop' && (
                            <Check className="w-3.5 h-3.5 text-cyan-600" />
                          )}
                        </div>
                        <div className="text-[10px] text-[#64748B] mt-0.5">
                          Users can buy anytime from Flo Bag Wardrobe
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bonus Requirement Text Input */}
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  Bonus Unlock Condition / Target Milestone (बोनस अनलॉक शर्त)
                </label>
                <input
                  type="text"
                  value={bonusTargetRequirement}
                  onChange={(e) => setBonusTargetRequirement(e.target.value)}
                  placeholder="e.g. Recharge 50,000 Diamonds Milestone or Top 3 Tournament"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-medium focus:outline-none focus:border-indigo-500 text-xs"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] font-bold text-xs transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playGiftFanfare();
                setIsFullscreenCinema(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center space-x-1.5 border border-indigo-200 transition cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview Cinema</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handlePublish}
            disabled={isPublishing || !name.trim()}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs shadow-md shadow-indigo-500/20 flex items-center space-x-2 transition active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            <Crown className="w-4 h-4 fill-white" />
            <span>{isPublishing ? 'Publishing Frame...' : 'Publish Frame & Make Live'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
