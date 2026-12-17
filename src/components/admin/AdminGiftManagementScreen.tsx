import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { BagItem, ManagedGift, User } from '../../types';
import { INITIAL_BAG_ITEMS, addCustomBagItem } from '../../data/bagItems';
import { addCustomEvent, getLiveEvents, ChatzoLiveEvent } from '../../data/eventData';
import { soundEngine } from '../../utils/soundEffects';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import { generateVideoFromPromptAndImage } from '../../services/imageToVideoEngine';
import { CHATZO_LOGO_URL } from '../../utils/freshPlaceholders';
import {
  Sparkles,
  ArrowLeft,
  Crown,
  Gift,
  Rocket,
  Trophy,
  Upload,
  Play,
  Check,
  CheckCircle2,
  Eraser,
  Scissors,
  Image as ImageIcon,
  Video as VideoIcon,
  Zap,
  Flame,
  Gem,
  Eye,
  RefreshCw,
  Sliders,
  Calendar,
  Users,
  Layers,
  Store,
  Star,
  Award,
  Plus,
  Film,
  X,
  Volume2,
  ChevronRight,
  ShieldCheck,
  Wand2,
  Maximize2,
  Radio,
  Trash2,
  FileText,
  Download,
  Edit2,
  FolderPlus,
  Filter,
  CheckSquare,
  Square,
  AlertTriangle,
  Tag,
  HelpCircle,
  Smartphone,
  Activity,
} from 'lucide-react';
import { GiftPreviewModal } from './GiftPreviewModal';
import { GiftManagementSection } from './GiftManagementSection';
import { FrameEditorModal } from './FrameEditorModal';
import { AdminRoomModerationSection } from './AdminRoomModerationSection';
import { AdminUserEconomySection } from './AdminUserEconomySection';
import { AdminAnalyticsSection } from './AdminAnalyticsSection';
import { AdminUserVsAdminInspector } from './AdminUserVsAdminInspector';
import { processFrameTransparency, removeBlackBackgroundFromImage } from '../../utils/frameTransparency';
import {
  DEFAULT_AVATAR_DATA_URI,
  makeFrameEffectSvgDataUri,
  makePosterSvgDataUri,
} from '../../utils/freshPlaceholders';

interface AdminGiftManagementScreenProps {
  onBack?: () => void;
}

type StudioTool =
  | 'gift-management'
  | 'frame'
  | 'rooms-moderation'
  | 'users-economy'
  | 'analytics'
  | 'user-vs-admin'
  | 'gift-entry'
  | 'event';

// Presets for PNG & Animated GIF Effect Frames
export interface FramePreset {
  id: string;
  name: string;
  pngUrl: string; // for compatibility
  format: 'png' | 'gif';
  rarity: 'SVIP' | 'Mythic' | 'Legend' | 'Epic';
  defaultCoinRate: number;
  glowColor: string;
  description: string;
}

const FRAME_PNG_PRESETS: FramePreset[] = [
  // ─── PNG TRANSPARENT HALOS ───
  {
    id: 'p-frame-flame-dragon',
    name: 'Mythic Fire Dragon Halo',
    pngUrl: makeFrameEffectSvgDataUri('#EF4444', '#F59E0B'),
    format: 'png',
    rarity: 'Mythic',
    defaultCoinRate: 25000,
    glowColor: '#ef4444',
    description: 'Blazing dragon claws & fiery aura revolving around avatar',
  },
  {
    id: 'p-frame-celestial-crown',
    name: 'Royal Celestial Gold Crown',
    pngUrl: makeFrameEffectSvgDataUri('#F59E0B', '#FDE047'),
    format: 'png',
    rarity: 'SVIP',
    defaultCoinRate: 50000,
    glowColor: '#eab308',
    description: 'Imperial 24K gold crown with rotating halo of starlight',
  },
  {
    id: 'p-frame-cyber-matrix',
    name: 'Cyber Neon Circuit Ring',
    pngUrl: makeFrameEffectSvgDataUri('#06B6D4', '#6366F1'),
    format: 'png',
    rarity: 'Legend',
    defaultCoinRate: 15000,
    glowColor: '#06b6d4',
    description: 'Cyan laser circuitry pulsing with electric particle surges',
  },
  {
    id: 'p-frame-cosmic-vortex',
    name: 'Galaxy Cosmic Void Vortex',
    pngUrl: makeFrameEffectSvgDataUri('#8B5CF6', '#EC4899'),
    format: 'png',
    rarity: 'Mythic',
    defaultCoinRate: 35000,
    glowColor: '#a855f7',
    description: 'Swirling deep space nebula with orbiting diamond stars',
  },
  {
    id: 'p-frame-rose-prism',
    name: 'Romantic Diamond Rose Prism',
    pngUrl: makeFrameEffectSvgDataUri('#EC4899', '#F43F5E'),
    format: 'png',
    rarity: 'Epic',
    defaultCoinRate: 8000,
    glowColor: '#ec4899',
    description: 'Crystal pink rose petals swirling with liquid diamond sparkles',
  },
  {
    id: 'p-frame-phoenix-wings',
    name: 'Golden Phoenix Sovereign Wings',
    pngUrl: makeFrameEffectSvgDataUri('#F59E0B', '#EA580C'),
    format: 'png',
    rarity: 'SVIP',
    defaultCoinRate: 60000,
    glowColor: '#f59e0b',
    description: 'Majestic flaming feathers spreading radiant aura around DP',
  },

  // ─── ANIMATED GIF FRAMES ───
  {
    id: 'p-frame-gif-spinning-ring',
    name: 'Golden Starlight Halo (GIF)',
    pngUrl: 'https://media.giphy.com/media/26AHONQ79FdWZhAI0/giphy.gif',
    format: 'gif',
    rarity: 'SVIP',
    defaultCoinRate: 55000,
    glowColor: '#f59e0b',
    description: 'Continuous animated golden celestial ring with rotating beams',
  },
  {
    id: 'p-frame-gif-neon-matrix',
    name: 'Cyber Neon Pulse (GIF)',
    pngUrl: 'https://media.giphy.com/media/xT9IgzoKnwFNmISR8I/giphy.gif',
    format: 'gif',
    rarity: 'Mythic',
    defaultCoinRate: 32000,
    glowColor: '#06b6d4',
    description: 'High-frequency cyan and ultraviolet matrix laser pulse',
  },
  {
    id: 'p-frame-gif-fire-dragon',
    name: 'Inferno Dragon Flame (GIF)',
    pngUrl: 'https://media.giphy.com/media/3o7aD2saalBwwftBIY/giphy.gif',
    format: 'gif',
    rarity: 'Mythic',
    defaultCoinRate: 42000,
    glowColor: '#ef4444',
    description: 'Animated blazing flames leaping along avatar boundary',
  },
  {
    id: 'p-frame-gif-diamond-sparkle',
    name: 'Starlight Diamond Tiara (GIF)',
    pngUrl: 'https://media.giphy.com/media/l0HlTy9x8FxqyV0go/giphy.gif',
    format: 'gif',
    rarity: 'Legend',
    defaultCoinRate: 22000,
    glowColor: '#ec4899',
    description: 'Sparkling diamond twinkles cascading around user DP',
  },
  {
    id: 'p-frame-gif-lightning-surge',
    name: 'Zeus Thunder Bolts (GIF)',
    pngUrl: 'https://media.giphy.com/media/l41lFw057lAJQMwg0/giphy.gif',
    format: 'gif',
    rarity: 'Legend',
    defaultCoinRate: 28000,
    glowColor: '#eab308',
    description: 'Electric storm bolts crackling dynamically on frame border',
  },
  {
    id: 'p-frame-gif-sakura-petals',
    name: 'Sakura Petal Breeze (GIF)',
    pngUrl: 'https://media.giphy.com/media/26BRv0ThflsDTjDUs/giphy.gif',
    format: 'gif',
    rarity: 'Epic',
    defaultCoinRate: 12000,
    glowColor: '#f472b6',
    description: 'Romantic animated pink blossom petals floating in a gentle breeze',
  },
];

// Presets for Video & Image Gifting / Entry assets
interface AssetPreset {
  id: string;
  name: string;
  type: 'video' | 'image';
  url: string;
  defaultPrompt: string;
  defaultCoins: number;
  recommendedCategory: 'gifting' | 'entry';
}

const GIFT_ENTRY_PRESETS: AssetPreset[] = [
  {
    id: 'asset-dragon-breath',
    name: 'Fire Dragon Breath 4K',
    type: 'video',
    url: 'https://assets.mixkit.co/videos/preview/mixkit-fire-flames-in-the-dark-42861-large.mp4',
    defaultPrompt: 'Epic golden dragon breathing roaring fire across chatroom with diamond sparks and thunderous audio rumble',
    defaultCoins: 49999,
    recommendedCategory: 'gifting',
  },
  {
    id: 'asset-supercar-drift',
    name: 'Cyber Supercar Drift Warp',
    type: 'video',
    url: 'https://assets.mixkit.co/videos/preview/mixkit-futuristic-city-with-traffic-at-night-41584-large.mp4',
    defaultPrompt: 'Neon cyberpunk supercar zooming into room with tire smoke, sonic boom shockwave and VIP banner reveal',
    defaultCoins: 29999,
    recommendedCategory: 'entry',
  },
  {
    id: 'asset-diamond-shower',
    name: 'Liquid Diamond & Gold Rain',
    type: 'video',
    url: 'https://assets.mixkit.co/videos/preview/mixkit-golden-particles-floating-slowly-42618-large.mp4',
    defaultPrompt: 'Shower of glittering diamonds and gold coins bursting with fireworks fanfare across all seated members',
    defaultCoins: 19999,
    recommendedCategory: 'gifting',
  },
  {
    id: 'asset-pegasus-arrival',
    name: 'Pegasus Celestial Chariot',
    type: 'image',
    url: makePosterSvgDataUri('Pegasus Chariot', '#6366F1', '#8B5CF6', '#F59E0B'),
    defaultPrompt: 'Winged pegasus descending on golden clouds with trumpet fanfare rays and imperial sovereign banner',
    defaultCoins: 39999,
    recommendedCategory: 'entry',
  },
  {
    id: 'asset-rocket-launch',
    name: 'Cosmic Starship Hyperspace',
    type: 'video',
    url: 'https://assets.mixkit.co/videos/preview/mixkit-space-odyssey-with-stars-and-nebula-42411-large.mp4',
    defaultPrompt: 'Heavy starship launch with orange rocket thrust plumes, gravitational lens warp, and raining star fragments',
    defaultCoins: 59999,
    recommendedCategory: 'gifting',
  },
];

// Presets for Event Themes
const EVENT_THEMES = [
  {
    id: 'royal-gold',
    name: 'Royal Gold & Luxury',
    icon: '👑',
    gradient: 'from-amber-100 via-yellow-50 to-orange-100',
    border: 'border-amber-300',
    accentColor: '#f59e0b',
    banner: makePosterSvgDataUri('Royal Gold Event', '#F59E0B', '#D97706', '#FEF08A'),
  },
  {
    id: 'cyber-neon',
    name: 'Cyberpunk Neon Battle',
    icon: '⚡',
    gradient: 'from-indigo-100 via-violet-50 to-cyan-100',
    border: 'border-cyan-300',
    accentColor: '#06b6d4',
    banner: makePosterSvgDataUri('Cyber Battle', '#6366F1', '#06B6D4', '#A5F3FC'),
  },
  {
    id: 'dragon-fire',
    name: 'Mythic Dragon War',
    icon: '🔥',
    gradient: 'from-rose-100 via-red-50 to-orange-100',
    border: 'border-rose-300',
    accentColor: '#f43f5e',
    banner: makePosterSvgDataUri('Dragon War', '#EF4444', '#F97316', '#FDE047'),
  },
  {
    id: 'romantic-rose',
    name: 'CP Love Romance War',
    icon: '💖',
    gradient: 'from-pink-100 via-fuchsia-50 to-purple-100',
    border: 'border-pink-300',
    accentColor: '#ec4899',
    banner: makePosterSvgDataUri('Romance War', '#EC4899', '#8B5CF6', '#FBCFE8'),
  },
  {
    id: 'galaxy-void',
    name: 'Cosmic Galaxy Championship',
    icon: '🌌',
    gradient: 'from-indigo-100 via-purple-50 to-sky-100',
    border: 'border-indigo-300',
    accentColor: '#6366f1',
    banner: makePosterSvgDataUri('Galaxy Cup', '#6366F1', '#8B5CF6', '#38BDF8'),
  },
  {
    id: 'state-war',
    name: 'All-India State Supremacy',
    icon: '🏆',
    gradient: 'from-orange-100 via-amber-50 to-emerald-100',
    border: 'border-emerald-300',
    accentColor: '#10b981',
    banner: makePosterSvgDataUri('State Supremacy', '#10B981', '#059669', '#F59E0B'),
  },
];

export const AdminGiftManagementScreen: React.FC<AdminGiftManagementScreenProps> = ({ onBack }) => {
  const {
    user,
    setCurrentScreen,
    createGift,
    deleteGift,
    clearAllGiftsFromSendGifting,
    liveGifts,
    triggerFullScreenGiftOverlay,
    showToast,
    giftCategories,
    createGiftCategory,
    updateGiftCategory,
    deleteGiftCategory,
    portalMode,
    setPortalMode,
    setIsModeGuideOpen,
  } = useApp();
  const handleBack = onBack || (() => {
    setPortalMode('user');
    setCurrentScreen('home');
  });

  // Active Tool Tab
  const [activeTool, setActiveTool] = useState<StudioTool>('gift-management');
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  // =========================================================================
  // PREVIEW MODAL STATE (Requirement 6 & 7)
  // =========================================================================
  const [selectedPreviewGift, setSelectedPreviewGift] = useState<ManagedGift | null>(null);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState<boolean>(false);

  // =========================================================================
  // MULTI-SELECT CATEGORY MANAGEMENT STATE (Requirement 3)
  // =========================================================================
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['Animated', 'Chatzo Official Gifts']);
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState<boolean>(false);
  const [newCatName, setNewCatName] = useState<string>('');
  const [newCatIcon, setNewCatIcon] = useState<string>('🎁');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState<string>('');
  const [editCatIcon, setEditCatIcon] = useState<string>('🎁');
  const [catalogCategoryFilters, setCatalogCategoryFilters] = useState<string[]>(['All']);

  // =========================================================================
  // CSV BULK UPLOAD STATE (Requirement 4)
  // =========================================================================
  const [isCsvModalOpen, setIsCsvModalOpen] = useState<boolean>(false);
  const [csvRawText, setCsvRawText] = useState<string>('');
  const [isImportingCsv, setIsImportingCsv] = useState<boolean>(false);
  const [csvImportProgress, setCsvImportProgress] = useState<number>(0);
  const csvFileInputRef = useRef<HTMLInputElement>(null);

  // =========================================================================
  // TOOL 1: AI FRAME STUDIO STATE (PNG & ANIMATED GIF)
  // =========================================================================
  const [frameName, setFrameName] = useState('Mythic Fire Dragon Halo');
  const [framePngUrl, setFramePngUrl] = useState(FRAME_PNG_PRESETS[0].pngUrl);
  const [frameCoinRate, setFrameCoinRate] = useState<number>(25000);
  const [frameDestination, setFrameDestination] = useState<'store' | 'event' | 'bonus'>('store');
  const [frameRarity, setFrameRarity] = useState<'SVIP' | 'Mythic' | 'Legend' | 'Epic'>('Mythic');
  const [frameGlowColor, setFrameGlowColor] = useState('#ef4444');
  const [framePrompt, setFramePrompt] = useState('Golden flaming dragon coiling around user circular profile picture with realistic embers and starlight sparkles');
  const [frameScale, setFrameScale] = useState<number>(1.15);
  const [frameOffsetX, setFrameOffsetX] = useState<number>(0);
  const [frameOffsetY, setFrameOffsetY] = useState<number>(0);
  const [frameLayerPlacement, setFrameLayerPlacement] = useState<'front' | 'behind'>('front');
  const [isFrameSpinning, setIsFrameSpinning] = useState(false);
  const [previewAvatarIdx, setPreviewAvatarIdx] = useState(0);
  const [isGeneratingFrameAi, setIsGeneratingFrameAi] = useState(false);

  // Dedicated PNG & GIF upload state
  const [uploadedFileType, setUploadedFileType] = useState<'png' | 'gif' | 'other' | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedFileSize, setUploadedFileSize] = useState<string>('');
  const [isDraggingFrame, setIsDraggingFrame] = useState<boolean>(false);
  const [framePresetFilter, setFramePresetFilter] = useState<'all' | 'png' | 'gif'>('all');
  const [autoCleanAperture, setAutoCleanAperture] = useState<boolean>(true);
  const [removeBlackBg, setRemoveBlackBg] = useState<boolean>(true);
  const [blendMode, setBlendMode] = useState<'screen' | 'normal'>('screen');
  const [cutoutCenter, setCutoutCenter] = useState<boolean>(true);
  const [isCleaningBlackBg, setIsCleaningBlackBg] = useState<boolean>(false);
  const [isAdvancedModalOpen, setIsAdvancedModalOpen] = useState<boolean>(false);

  const pngFileInputRef = useRef<HTMLInputElement>(null);
  const gifFileInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Manual trigger to deep clean black background from current frame
  const handleDeepCleanBlackBackground = async () => {
    if (!framePngUrl) return;
    setIsCleaningBlackBg(true);
    soundEngine.playClick();
    try {
      const cleaned = await removeBlackBackgroundFromImage(framePngUrl, 45, cutoutCenter);
      setFramePngUrl(cleaned);
      setRemoveBlackBg(true);
      setBlendMode('screen');
      soundEngine.playSuccess();
      showToast('✨ Black background removed successfully! Only the frame is visible around the DP.', 'success');
    } catch {
      setRemoveBlackBg(true);
      setBlendMode('screen');
      showToast('⚡ Screen blend mode enabled: black background removed at 60fps!', 'info');
    } finally {
      setIsCleaningBlackBg(false);
    }
  };

  // Handle uploaded PNG or GIF file
  const handleFrameFileUpload = (file: File, explicitFormat?: 'png' | 'gif') => {
    if (!file) return;

    const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif') || explicitFormat === 'gif';
    const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png') || explicitFormat === 'png';
    const isWebp = file.type === 'image/webp' || file.name.toLowerCase().endsWith('.webp');

    if (!isGif && !isPng && !isWebp && !file.type.startsWith('image/')) {
      showToast('⚠️ Please upload a valid PNG or GIF image file!', 'error');
      return;
    }

    const detectedFormat: 'png' | 'gif' | 'other' = isGif ? 'gif' : isPng || isWebp ? 'png' : 'other';
    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');

    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target?.result as string;
      if (!dataUrl) return;

      setUploadedFileType(detectedFormat);
      setUploadedFileName(file.name);
      setUploadedFileSize(`${(file.size / 1024).toFixed(1)} KB`);
      setFrameName(cleanName);

      if (detectedFormat === 'gif') {
        // Pure animated GIF: keep animation frames completely intact
        setFramePngUrl(dataUrl);
        setIsFrameSpinning(false);
        // Automatically activate removeBlackBg so any black background of the animated GIF is removed
        setRemoveBlackBg(true);
        setBlendMode('screen');
        soundEngine.playSuccess();
        showToast(`🎉 Animated GIF Frame "${file.name}" uploaded! Black background removed so only frame shows.`, 'success');
      } else {
        // PNG or WebP: Automatically remove black background and carve clean center aperture
        try {
          if (removeBlackBg || autoCleanAperture) {
            const transparentDataUrl = await removeBlackBackgroundFromImage(dataUrl, 45, cutoutCenter);
            setFramePngUrl(transparentDataUrl);
          } else {
            setFramePngUrl(dataUrl);
          }
        } catch {
          setFramePngUrl(dataUrl);
        }
        setRemoveBlackBg(true);
        setBlendMode('screen');
        soundEngine.playSuccess();
        showToast(`✨ PNG Frame "${file.name}" uploaded! Black background removed, only frame visible.`, 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFrameDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFrame(true);
  };

  const handleFrameDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFrame(false);
  };

  const handleFrameDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFrame(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFrameFileUpload(file);
    }
  };

  // =========================================================================
  // TOOL 2: AI GIFT & ENTRY STUDIO STATE
  // =========================================================================
  const [targetSection, setTargetSection] = useState<'gifting' | 'entry'>('gifting');
  const [assetType, setAssetType] = useState<'video' | 'image'>('video');
  const [assetUrl, setAssetUrl] = useState(GIFT_ENTRY_PRESETS[0].url);
  const [assetThumbnail, setAssetThumbnail] = useState<string>('');
  const [assetCategory, setAssetCategory] = useState<string>('Chatzo Official Gifts');
  const [isExtractingThumbnail, setIsExtractingThumbnail] = useState<boolean>(false);
  const [assetName, setAssetName] = useState('Fire Dragon Breath 4K');
  const [assetPrompt, setAssetPrompt] = useState(GIFT_ENTRY_PRESETS[0].defaultPrompt);
  const [assetCoinPrice, setAssetCoinPrice] = useState<number>(49999);
  const [assetVipRequirement, setAssetVipRequirement] = useState('VIP 5+');
  const [isApplyingPromptEffect, setIsApplyingPromptEffect] = useState(false);
  const [aiEffectProgress, setAiEffectProgress] = useState(0);
  const [appliedShaderFilter, setAppliedShaderFilter] = useState<'none' | 'fire' | 'cyber' | 'diamond' | 'galaxy'>('fire');
  const [isFullscreenPreviewActive, setIsFullscreenPreviewActive] = useState(false);

  const videoFileInputRef = useRef<HTMLInputElement>(null);
  const thumbnailFileInputRef = useRef<HTMLInputElement>(null);

  // =========================================================================
  // TOOL 3: AI EVENT CREATOR STUDIO STATE
  // =========================================================================
  const [eventName, setEventName] = useState('Chatzo All-India Golden Trophy 2026');
  const [selectedTheme, setSelectedTheme] = useState(EVENT_THEMES[0]);
  const [eventStartDate, setEventStartDate] = useState('2026-09-28');
  const [eventEndDate, setEventEndDate] = useState('2026-10-08');
  const [eventPrizePoolText, setEventPrizePoolText] = useState('15,000,000 💎 + Sovereign Crown Frame');
  
  // 1st, 2nd, 3rd Prize settings (Frame + Coin)
  const [p1FrameName, setP1FrameName] = useState('Sovereign Dragon God Crown');
  const [p1CoinAmount, setP1CoinAmount] = useState<number>(100000);
  const [p1BadgeTitle, setP1BadgeTitle] = useState('Supreme State Champion 👑');

  const [p2FrameName, setP2FrameName] = useState('Golden Phoenix Feather Frame');
  const [p2CoinAmount, setP2CoinAmount] = useState<number>(50000);
  const [p2BadgeTitle, setP2BadgeTitle] = useState('Grand National Runner-up 🥈');

  const [p3FrameName, setP3FrameName] = useState('Bronze Gladiator Ring Frame');
  const [p3CoinAmount, setP3CoinAmount] = useState<number>(25000);
  const [p3BadgeTitle, setP3BadgeTitle] = useState('Bronze Elite Master 🥉');

  // Real live ranking leaderboard (starts with active admin user)
  const [rankingUsers, setRankingUsers] = useState([
    { rank: 1, user: user, points: user.contribution || 0, state: user.state || 'India' },
  ]);

  const giftVideoRef = useRef<HTMLVideoElement>(null);

  // Live test avatars for Frame Studio
  const testAvatars = [
    { label: 'My DP', url: user.avatar || DEFAULT_AVATAR_DATA_URI },
  ];
  const activePreviewAvatar = (testAvatars[previewAvatarIdx % testAvatars.length] || testAvatars[0]).url;

  // Detect if current active frame is an animated GIF
  const isGifFrame =
    Boolean(framePngUrl && (
      framePngUrl.startsWith('data:image/gif') ||
      framePngUrl.toLowerCase().includes('.gif') ||
      framePngUrl.includes('giphy') ||
      uploadedFileType === 'gif'
    ));

  // Active constructed frame item for live preview
  const livePreviewFrameItem: BagItem = {
    id: `preview-frame-${Date.now()}`,
    name: frameName,
    category: 'avatar-frame',
    rarity: frameRarity,
    icon: framePngUrl,
    customIconUrl: framePngUrl,
    description: `Custom ${frameRarity} ${isGifFrame ? 'animated GIF' : 'PNG'} frame preview with transparent center`,
    accentColor: frameGlowColor,
    price: frameCoinRate,
    frameScale: frameScale,
    frameOffsetX: frameOffsetX,
    frameOffsetY: frameOffsetY,
    frameLayerPlacement: frameLayerPlacement,
    isAnimated: isGifFrame || isFrameSpinning,
    removeBlackBg: removeBlackBg,
    blendMode: blendMode,
    cutoutCenter: cutoutCenter,
  };

  // -------------------------------------------------------------------------
  // TOOL 1 ACTION: Deploy Frame to App
  // -------------------------------------------------------------------------
  const handleDeployFrame = () => {
    soundEngine.playSuccess();
    const frameId = `frame-ai-${Date.now()}`;
    const isGif = isGifFrame;

    const newFrame: BagItem = {
      id: frameId,
      name: frameName.trim() || (isGif ? 'Custom Animated GIF Frame' : 'Custom AI Frame'),
      category: 'avatar-frame',
      rarity: frameRarity,
      icon: framePngUrl,
      customIconUrl: framePngUrl,
      description: `Exclusive ${frameRarity} ${isGif ? 'Animated GIF' : 'PNG'} effect frame with user DP in center.`,
      price: Number(frameCoinRate) || 10000,
      accentColor: frameGlowColor,
      distributionMethod: frameDestination === 'store' ? 'shop' : frameDestination === 'event' ? 'event' : 'recharge',
      frameScale: frameScale,
      frameOffsetX: frameOffsetX,
      frameOffsetY: frameOffsetY,
      frameLayerPlacement: frameLayerPlacement,
      isAnimated: isGif || isFrameSpinning,
      frameType: isGif ? 'animated' : 'static',
      isCustomUploadedIcon: true,
      removeBlackBg: removeBlackBg,
      blendMode: blendMode,
      cutoutCenter: cutoutCenter,
    };

    // Save into Bag items and dispatch instant broadcast
    addCustomBagItem(newFrame);
    showToast(`✅ ${isGif ? 'Animated GIF' : 'PNG'} Frame "${newFrame.name}" deployed to ${frameDestination.toUpperCase()}! Available in Store & Profile immediately.`);
  };

  // Helper to extract clean image thumbnail frame from video
  const extractVideoThumbnail = (videoSrc: string): Promise<string> => {
    return new Promise((resolve) => {
      try {
        const video = document.createElement('video');
        video.crossOrigin = 'anonymous';
        video.src = videoSrc;
        video.muted = true;
        video.playsInline = true;

        video.onloadeddata = () => {
          video.currentTime = Math.min(0.5, (video.duration || 1) / 2);
        };

        video.onseeked = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = Math.min(320, video.videoWidth || 320);
            canvas.height = Math.min(240, video.videoHeight || 240);
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
              resolve(dataUrl);
              return;
            }
          } catch {
            // cross-origin canvas security fallback
          }
          resolve('');
        };

        video.onerror = () => resolve('');
        setTimeout(() => resolve(''), 3000);
      } catch {
        resolve('');
      }
    });
  };

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      soundEngine.playSuccess();
      const localUrl = URL.createObjectURL(file);
      setAssetUrl(localUrl);
      setAssetType('video');
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      if (!assetName || assetName === 'Fire Dragon Breath 4K') {
        setAssetName(cleanName);
      }
      showToast(`🎬 Video "${file.name}" loaded! Generating card thumbnail...`, 'info');

      setIsExtractingThumbnail(true);
      const thumb = await extractVideoThumbnail(localUrl);
      setIsExtractingThumbnail(false);
      if (thumb) {
        setAssetThumbnail(thumb);
        showToast('✨ Card thumbnail generated automatically!', 'success');
      }
    }
  };

  const handleThumbnailFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      soundEngine.playClick();
      const localUrl = URL.createObjectURL(file);
      setAssetThumbnail(localUrl);
      showToast(`🖼️ Card thumbnail image updated!`, 'success');
    }
  };

  // -------------------------------------------------------------------------
  // TOOL 2 ACTION: Generate Video directly from Image & Prompt (Image-to-Video)
  // -------------------------------------------------------------------------
  const [videoGenStatusText, setVideoGenStatusText] = useState('');

  const handleGenerateVideoFromPrompt = async () => {
    if (isApplyingPromptEffect) return;
    if (!assetPrompt.trim()) {
      showToast('Please enter an animation prompt (e.g. dragon breathing fire)', 'error');
      return;
    }

    const sourceImage =
      assetThumbnail ||
      (assetType === 'image' && assetUrl ? assetUrl : '') ||
      makePosterSvgDataUri('Gift Art', '#6366F1', '#8B5CF6', '#F59E0B');

    soundEngine.playClick();
    setIsApplyingPromptEffect(true);
    setAiEffectProgress(5);
    setVideoGenStatusText('Analyzing prompt visual dynamics...');

    try {
      const { videoUrl, config } = await generateVideoFromPromptAndImage(
        sourceImage,
        assetPrompt.trim(),
        {
          durationSec: 3.0,
          fps: 30,
          width: 480,
          height: 480,
          onProgress: (p, status) => {
            setAiEffectProgress(p);
            setVideoGenStatusText(status);
          },
        }
      );

      setAssetUrl(videoUrl);
      setAssetType('video');
      if (!assetThumbnail) {
        setAssetThumbnail(sourceImage);
      }
      soundEngine.playLevelUp();
      showToast(`🎬 Video created from prompt "${config.themeName}"! Ready to preview & deploy.`, 'success');
    } catch (err: any) {
      console.error('Video generation error:', err);
      showToast('Failed to generate video: ' + (err?.message || 'Error'), 'error');
    } finally {
      setIsApplyingPromptEffect(false);
      setAiEffectProgress(100);
    }
  };

  const handleApplyAiPromptEffect = handleGenerateVideoFromPrompt;

  const handleTestFullscreenPreview = () => {
    soundEngine.playGiftFanfare();
    setIsFullscreenPreviewActive(true);

    if (targetSection === 'gifting') {
      const chosenCat = (assetCategory || 'Chatzo Official Gifts') as any;
      triggerFullScreenGiftOverlay({
        id: `preview-gift-anim-${Date.now()}`,
        senderName: user.name,
        senderAvatar: user.avatar,
        receiverName: 'Room Host 🎙️',
        combo: 1,
        isFullScreen: true,
        gift: {
          id: `preview-${Date.now()}`,
          name: assetName,
          category: chosenCat,
          coinPrice: assetCoinPrice,
          diamondPrice: Math.floor(assetCoinPrice * 0.7),
          icon: assetThumbnail || '🎬',
          thumbnailUrl: assetThumbnail || '',
          videoUrl: assetType === 'video' ? assetUrl : undefined,
          animationType: 'fullscreen',
          animationUrl: assetUrl,
          fullScreenEffect: true,
          badge: 'Mythic',
          description: assetPrompt,
        },
      });
    }
  };

  // =========================================================================
  // CATEGORY MANAGEMENT HANDLERS (Requirement 3)
  // =========================================================================
  const handleCreateCategory = async () => {
    if (!newCatName.trim()) {
      showToast('⚠️ Please enter a category name (e.g. Animated, Luxury, Seasonal)', 'error');
      return;
    }
    const res = await createGiftCategory(newCatName.trim(), newCatIcon || '🎁');
    if (res.success) {
      soundEngine.playSuccess();
      showToast(`✅ Category "${newCatName.trim()}" created successfully!`, 'success');
      setNewCatName('');
      setNewCatIcon('🎁');
    } else {
      showToast(res.error || 'Failed to create category', 'error');
    }
  };

  const handleUpdateCategory = async () => {
    if (!editingCategoryId || !editCatName.trim()) return;
    const res = await updateGiftCategory(editingCategoryId, {
      name: editCatName.trim(),
      icon: editCatIcon,
    });
    if (res.success) {
      soundEngine.playSuccess();
      showToast(`✅ Category updated to "${editCatName.trim()}"!`, 'success');
      setEditingCategoryId(null);
      setEditCatName('');
    } else {
      showToast(res.error || 'Failed to update category', 'error');
    }
  };

  const handleDeleteCategory = (catId: string, catName: string) => {
    setConfirmDialog({
      title: 'Delete Gift Category',
      message: `Are you sure you want to delete category "${catName}"?`,
      confirmLabel: 'Delete Category',
      onConfirm: async () => {
        const res = await deleteGiftCategory(catId);
        if (res.success) {
          soundEngine.playSuccess();
          showToast(`🗑️ Category "${catName}" deleted!`, 'success');
          setSelectedCategories((prev) => prev.filter((c) => c !== catName));
        } else {
          showToast(res.error || 'Failed to delete category', 'error');
        }
      },
    });
  };

  const toggleSelectCategory = (catName: string) => {
    setSelectedCategories((prev) => {
      if (prev.includes(catName)) {
        if (prev.length <= 1) return prev; // Keep at least one
        return prev.filter((c) => c !== catName);
      } else {
        return [...prev, catName];
      }
    });
  };

  const toggleCatalogFilter = (catName: string) => {
    setCatalogCategoryFilters((prev) => {
      if (catName === 'All') return ['All'];
      const withoutAll = prev.filter((c) => c !== 'All');
      if (withoutAll.includes(catName)) {
        const next = withoutAll.filter((c) => c !== catName);
        return next.length === 0 ? ['All'] : next;
      } else {
        return [...withoutAll, catName];
      }
    });
  };

  // =========================================================================
  // CSV BULK UPLOAD HANDLERS (Requirement 4)
  // =========================================================================
  interface ParsedCsvGiftItem {
    id: string;
    name: string;
    categories: string[];
    coinPrice: number;
    diamondPrice: number;
    animationUrl: string;
    thumbnailUrl: string;
    icon: string;
    description: string;
    vipRequirement: string;
    isValid: boolean;
    error?: string;
    selected: boolean;
  }

  const parseCsvText = (text: string): ParsedCsvGiftItem[] => {
    if (!text.trim()) return [];
    const lines = text.trim().split(/\r?\n/).filter((l) => l.trim() !== '');
    if (lines.length === 0) return [];

    const firstLineLower = lines[0].toLowerCase();
    const hasHeader =
      firstLineLower.includes('name') ||
      firstLineLower.includes('price') ||
      firstLineLower.includes('category');
    const dataLines = hasHeader ? lines.slice(1) : lines;

    return dataLines.map((line, idx) => {
      // Split by comma taking into account quoted strings
      const rawTokens: string[] = [];
      let currentToken = '';
      let insideQuotes = false;

      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"' || char === "'") {
          insideQuotes = !insideQuotes;
        } else if (char === ',' && !insideQuotes) {
          rawTokens.push(currentToken.trim());
          currentToken = '';
        } else {
          currentToken += char;
        }
      }
      rawTokens.push(currentToken.trim());

      const cleanTokens = rawTokens.map((t) => t.replace(/^["']|["']$/g, '').trim());

      const name = cleanTokens[0] || '';
      const rawCategories = cleanTokens[1] || 'Animated;Luxury';
      const categories = rawCategories
        .split(/[;,]/)
        .map((c) => c.trim())
        .filter(Boolean);
      const coinPrice = parseInt(cleanTokens[2], 10) || 0;
      const diamondPrice = parseInt(cleanTokens[3], 10) || Math.floor(coinPrice * 0.7);
      const animationUrl = cleanTokens[4] || '';
      const thumbnailUrl = cleanTokens[5] || animationUrl || '';
      const description = cleanTokens[6] || 'Premium animated gift from CSV bulk import';
      const icon = cleanTokens[7] || '🎁';
      const vipRequirement = cleanTokens[8] || 'Everyone';

      let isValid = true;
      let error = '';

      if (!name) {
        isValid = false;
        error = 'Missing gift name';
      } else if (coinPrice <= 0) {
        isValid = false;
        error = 'Coin price must be > 0';
      } else if (categories.length === 0) {
        isValid = false;
        error = 'At least 1 category required';
      }

      return {
        id: `csv-${Date.now()}-${idx}`,
        name,
        categories: categories.length > 0 ? categories : ['Animated'],
        coinPrice,
        diamondPrice,
        animationUrl,
        thumbnailUrl,
        description,
        icon,
        vipRequirement,
        isValid,
        error: error || undefined,
        selected: isValid,
      };
    });
  };

  const sampleCsvContent = `name,categories,coinPrice,diamondPrice,animationUrl,thumbnailUrl,description,icon,vipRequirement
Fire Dragon Breath,Animated;Luxury,49999,34999,https://assets.mixkit.co/videos/preview/mixkit-fire-flames-in-the-dark-42861-large.mp4,,Epic golden dragon breathing roaring fire across chatroom,🐉,VIP 5+
Cyber Supercar Warp,Animated;Luxury,29999,20999,https://assets.mixkit.co/videos/preview/mixkit-futuristic-city-with-traffic-at-night-41584-large.mp4,,Neon supercar zooming into room with shockwaves,🏎️,VIP 1+
Golden Starlight Shower,Luxury;Seasonal,19999,13999,https://assets.mixkit.co/videos/preview/mixkit-golden-particles-floating-slowly-42618-large.mp4,,Floating golden particle rain with ambient sparkles,✨,Everyone
Winter Snowflake Symphony,Seasonal;Animated,15000,10500,https://assets.mixkit.co/videos/preview/mixkit-space-odyssey-with-stars-and-nebula-42411-large.mp4,,Festive winter seasonal snowfall and holiday chimes,❄️,Everyone
Royal Crown Sovereign,Luxury;Seasonal,50000,35000,https://assets.mixkit.co/videos/preview/mixkit-fire-flames-in-the-dark-42861-large.mp4,,Imperial 24K gold crown with rotating halo of starlight,👑,SVIP`;

  const handleDownloadSampleCsv = () => {
    const blob = new Blob([sampleCsvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'chatzo_bulk_gifts_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('📥 Sample CSV template downloaded!', 'success');
  };

  const handleLoadSampleCsvTemplate = () => {
    setCsvRawText(sampleCsvContent);
    showToast('📋 Sample CSV template loaded into editor!', 'success');
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        setCsvRawText(text);
        showToast(`📂 Loaded CSV file "${file.name}"!`, 'success');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleBulkImportCsvGifts = async (parsedItems: ParsedCsvGiftItem[]) => {
    const validSelected = parsedItems.filter((i) => i.selected && i.isValid);
    if (validSelected.length === 0) {
      showToast('⚠️ No valid gifts selected for import.', 'error');
      return;
    }

    setIsImportingCsv(true);
    setCsvImportProgress(0);

    let count = 0;
    for (const item of validSelected) {
      const isVideo =
        item.animationUrl.includes('.mp4') ||
        item.animationUrl.includes('.webm') ||
        item.animationUrl.includes('.mov');

      await createGift({
        id: `csv-gift-${Date.now()}-${count}`,
        name: item.name,
        category: item.categories[0] as any,
        categories: item.categories,
        coinPrice: item.coinPrice,
        price: item.coinPrice,
        diamondPrice: item.diamondPrice,
        icon: item.icon || '🎁',
        thumbnailUrl: item.thumbnailUrl,
        videoUrl: isVideo ? item.animationUrl : undefined,
        animationUrl: item.animationUrl,
        animationType: 'fullscreen',
        active: true,
        vipOnly: item.vipRequirement !== 'Everyone' && item.vipRequirement !== 'All',
        description: item.description,
        effectType: 'FULL SCREEN',
        fullScreenEffect: true,
        roomBroadcast: true,
        globalBroadcast: true,
        isAnimated: true,
        isNew: true,
      });

      count++;
      setCsvImportProgress(Math.round((count / validSelected.length) * 100));
    }

    setIsImportingCsv(false);
    soundEngine.playSuccess();
    showToast(`🎉 Successfully imported ${count} gifts in bulk from CSV!`, 'success');
    setCsvRawText('');
    setIsCsvModalOpen(false);
  };

  const handleDeployGiftOrEntry = async () => {
    soundEngine.playSuccess();
    const uniqueId = `ai-${targetSection}-${Date.now()}`;

    if (targetSection === 'gifting') {
      const coinPriceNum = Number(assetCoinPrice) || 20000;
      const diamondPriceNum = Math.floor(coinPriceNum * 0.7);
      const finalCategories =
        selectedCategories.length > 0
          ? selectedCategories
          : [assetCategory || 'Chatzo Official Gifts'];
      const chosenCat = (finalCategories[0] || 'Chatzo Official Gifts') as any;

      // Add to live gifts
      await createGift({
        id: uniqueId,
        name: assetName.trim() || 'AI Cinematic Gift',
        category: chosenCat,
        categories: finalCategories,
        coinPrice: coinPriceNum,
        price: coinPriceNum,
        diamondPrice: diamondPriceNum,
        icon: assetThumbnail || '🎬',
        thumbnailUrl: assetThumbnail || '',
        videoUrl: assetType === 'video' ? assetUrl : undefined,
        animationUrl: assetUrl,
        animationType: 'fullscreen',
        active: true,
        vipOnly: assetVipRequirement !== 'Everyone' && assetVipRequirement !== 'All',
        description: assetPrompt,
        effectType: 'FULL SCREEN',
        fullScreenEffect: true,
        roomBroadcast: true,
        globalBroadcast: true,
        showSenderReceiverName: true,
        isAnimated: true,
        isNew: true,
      });
      showToast(
        `🎁 Gift "${assetName}" added to Gifting section [${finalCategories.join(', ')}]! Shows in all room gift panels automatically.`,
        'success'
      );
    } else {
      // Add to entrance effects
      const entryItem: BagItem = {
        id: uniqueId,
        name: assetName.trim() || 'AI Entrance Effect',
        category: 'entrance-effect',
        rarity: 'SVIP',
        icon: assetThumbnail || assetUrl,
        previewImage: assetThumbnail || assetUrl,
        videoUrl: assetType === 'video' ? assetUrl : undefined,
        animationUrl: assetUrl,
        description: assetPrompt,
        price: Number(assetCoinPrice) || 30000,
        accentColor: '#f59e0b',
        distributionMethod: 'shop',
        effectTheme: 'cinematic-supercar',
      };
      addCustomBagItem(entryItem);
      showToast(`🚀 Entrance "${assetName}" added to Room Entry section! Available in Flo Bag for all users.`, 'success');
    }
  };

  // -------------------------------------------------------------------------
  // TOOL 3 ACTION: Publish Event to App
  // -------------------------------------------------------------------------
  const handlePublishEvent = () => {
    soundEngine.playSuccess();
    const newEvent: ChatzoLiveEvent = {
      id: `evt-ai-${Date.now()}`,
      title: eventName.trim() || 'Chatzo Grand Championship',
      type: 'tournament',
      bannerImage: selectedTheme.banner,
      description: `${eventName} is officially LIVE! 1st: ${p1FrameName} + ${p1CoinAmount.toLocaleString()} Diamonds | 2nd: ${p2FrameName} + ${p2CoinAmount.toLocaleString()} Diamonds | 3rd: ${p3FrameName} + ${p3CoinAmount.toLocaleString()} Diamonds.`,
      prizePool: `${(p1CoinAmount + p2CoinAmount + p3CoinAmount).toLocaleString()} 💎 + Custom Frames`,
      startDate: eventStartDate,
      endDate: eventEndDate,
      stateScope: 'All India 🇮🇳',
      tag: 'OFFICIAL AI EVENT',
      status: 'active',
      participantsCount: 3420,
      entryRequirement: 'Open to All Users',
      createdAt: new Date().toISOString(),
    };

    addCustomEvent(newEvent);
    showToast(`🏆 Event "${newEvent.title}" published! Live on Home Carousel & Events screen automatically.`);
  };

  const handleSimulateRankingShuffle = () => {
    soundEngine.playClick();
    setRankingUsers((prev) => {
      const shuffled = [...prev];
      shuffled[0].points += Math.floor(Math.random() * 8000) + 2000;
      shuffled[1].points += Math.floor(Math.random() * 12000) + 3000;
      shuffled.sort((a, b) => b.points - a.points);
      return shuffled.map((item, index) => ({ ...item, rank: index + 1 }));
    });
    showToast('⚡ Leaderboard points updated dynamically!');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] pb-24 selection:bg-[#6366F1] selection:text-white">
      {/* ===================================================================
          1. TOP APP BAR (CHATZO SUPER ADMIN CONSOLE)
         =================================================================== */}
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#EEF2FF]/95 via-[#F5F3FF]/95 to-[#ECFEFF]/95 backdrop-blur-md border-b border-[#E2E8F0] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => {
              soundEngine.playClick();
              handleBack();
            }}
            className="w-9 h-9 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#475569] hover:text-[#0F172A] hover:bg-slate-50 active:scale-95 transition cursor-pointer shadow-xs"
            title="Switch Back to Chatzo User App"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <img
            src={CHATZO_LOGO_URL}
            alt="Chatzo"
            className="w-9 h-9 rounded-xl object-cover border border-indigo-200 shadow-xs shrink-0"
          />

          <div>
            <div className="flex items-center space-x-2">
              <span className="text-sm font-black tracking-wide text-[#0F172A]">
                CHATZO SUPER ADMIN CONSOLE
              </span>
              <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[9px] font-black tracking-wider uppercase flex items-center gap-1 shadow-xs">
                <Crown className="w-2.5 h-2.5" />
                ADMIN PORTAL
              </span>
            </div>
            <p className="text-[10px] text-[#64748B] font-medium">
              Mode Division 2 of 2 • Gifts, Frames, Live Rooms, Economy &amp; Analytics
            </p>
          </div>
        </div>

        {/* Action Controls & Switch to User View */}
        <div className="flex items-center space-x-2">
          {/* Quick Mode Guide Explainer Button */}
          <button
            onClick={() => {
              soundEngine.playClick();
              setIsModeGuideOpen(true);
            }}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer shadow-xs"
            title="User use karega to kya dikhega & Admin use kare to kaisa dikhega"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#6366F1]" />
            <span className="hidden sm:inline">क्या-क्या दिखेगा?</span>
          </button>

          {/* Quick Switch to User Mobile View */}
          <button
            id="btn-admin-switch-to-user"
            onClick={() => {
              soundEngine.playClick();
              setPortalMode('user');
            }}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black flex items-center space-x-1.5 shadow-sm cursor-pointer active:scale-95 transition"
            title="Switch to Chatzo User Mobile Experience"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>📱 User View</span>
          </button>

          {/* Server status */}
          <div className="hidden lg:flex items-center space-x-1.5 pl-2 border-l border-[#E2E8F0] text-[10px] text-emerald-700 font-bold tabular-nums">
            <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
            <span>24 ROOMS LIVE</span>
          </div>
        </div>
      </header>

      {/* ===================================================================
          2. ADMIN COMMAND TOOL NAVIGATION TABS
         =================================================================== */}
      <div className="max-w-6xl mx-auto px-4 pt-4">
        <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-none p-1.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
          {/* TAB 1: GIFT MANAGEMENT */}
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTool('gift-management');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTool === 'gift-management'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm font-black'
                : 'text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100'
            }`}
          >
            <Gift className="w-4 h-4 shrink-0" />
            <span>🎁 Gift Studio</span>
          </button>

          {/* TAB 2: FRAME STUDIO */}
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTool('frame');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTool === 'frame'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm font-black'
                : 'text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100'
            }`}
          >
            <Crown className="w-4 h-4 shrink-0" />
            <span>🖼️ Frame Studio</span>
          </button>

          {/* TAB 3: ROOMS MODERATION */}
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTool('rooms-moderation');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTool === 'rooms-moderation'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm font-black'
                : 'text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100'
            }`}
          >
            <Radio className="w-4 h-4 shrink-0" />
            <span>🎙️ Room Moderation</span>
          </button>

          {/* TAB 4: USERS & ECONOMY */}
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTool('users-economy');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTool === 'users-economy'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm font-black'
                : 'text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>👥 Users &amp; Economy</span>
          </button>

          {/* TAB 5: PLATFORM ANALYTICS */}
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTool('analytics');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTool === 'analytics'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm font-black'
                : 'text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100'
            }`}
          >
            <Activity className="w-4 h-4 shrink-0" />
            <span>📊 Live Analytics</span>
          </button>

          {/* TAB 6: USER VS ADMIN INSPECTOR */}
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTool('user-vs-admin');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTool === 'user-vs-admin'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm font-black'
                : 'text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100'
            }`}
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>👁️ User vs Admin Breakdown</span>
          </button>

          {/* TAB 7: GIFT & ENTRY STUDIO */}
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTool('gift-entry');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTool === 'gift-entry'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm font-black'
                : 'text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100'
            }`}
          >
            <Film className="w-4 h-4 shrink-0" />
            <span>Video Entries</span>
          </button>

          {/* TAB 8: EVENT CREATOR */}
          <button
            onClick={() => {
              soundEngine.playClick();
              setActiveTool('event');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTool === 'event'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm font-black'
                : 'text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100'
            }`}
          >
            <Trophy className="w-4 h-4 shrink-0" />
            <span>Event Creator</span>
          </button>
        </div>
      </div>

      {/* ===================================================================
          3. MAIN ACTIVE TOOL CONTAINER
         =================================================================== */}
      <main className="max-w-6xl mx-auto px-4 mt-4">
        {/* TAB 1: GIFT MANAGEMENT SECTION */}
        {activeTool === 'gift-management' && (
          <GiftManagementSection />
        )}

        {/* TAB 3: ROOMS MODERATION */}
        {activeTool === 'rooms-moderation' && (
          <AdminRoomModerationSection />
        )}

        {/* TAB 4: USERS & ECONOMY */}
        {activeTool === 'users-economy' && (
          <AdminUserEconomySection />
        )}

        {/* TAB 5: PLATFORM ANALYTICS */}
        {activeTool === 'analytics' && (
          <AdminAnalyticsSection />
        )}

        {/* TAB 6: USER VS ADMIN INSPECTOR */}
        {activeTool === 'user-vs-admin' && (
          <AdminUserVsAdminInspector />
        )}

        {/* =================================================================
            TOOL 2: AI FRAME STUDIO (PNG & ANIMATED GIF)
            (Upload PNG / Upload GIF, Coin Rate, Direct Send: Store/Event/Bonus,
             User DP Centered with Frame Wrapped Around)
           ================================================================= */}
        {activeTool === 'frame' && (
          <div className="space-y-5">
            {/* Top Info Banner */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
              <div className="flex items-center space-x-3.5">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shrink-0 shadow-sm">
                  <Crown className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-[#0F172A]">Avatar Frame Studio</h3>
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      PNG &amp; GIF
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Transparent PNG halos &amp; animated looping GIF frames wrap around circular user DP in center.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setIsAdvancedModalOpen(true);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-[#0F172A] border border-[#E2E8F0] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                >
                  <Sliders className="w-3.5 h-3.5 text-[#6366F1]" />
                  <span>Advanced Studio Modal</span>
                </button>
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 hidden md:inline-block">
                  100% Transparent Aperture
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Left Column: Live Central DP & Frame Interactive Preview */}
              <div className="md:col-span-5 space-y-4">
                <div className="p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex flex-col items-center justify-center text-center relative overflow-hidden">
                  {/* Top Badges */}
                  <div className="w-full flex items-center justify-between mb-4">
                    <div className="text-[10px] font-black uppercase text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-200 flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      Live DP Preview
                    </div>

                    {/* Live Format Indicator Badge */}
                    {isGifFrame ? (
                      <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-pink-50 text-pink-700 border border-pink-200 flex items-center gap-1 shadow-xs animate-pulse">
                        <Flame className="w-3 h-3 text-pink-600" />
                        Animated GIF Loop
                      </span>
                    ) : (
                      <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1 shadow-xs">
                        <Sparkles className="w-3 h-3 text-emerald-600" />
                        Transparent PNG
                      </span>
                    )}
                  </div>

                  {/* Switch Test DP */}
                  <div className="flex items-center space-x-1.5 mb-5 bg-[#F8FAFC] p-1 rounded-xl border border-[#E2E8F0] text-[10px]">
                    {testAvatars.map((ta, idx) => (
                      <button
                        key={idx}
                        onClick={() => setPreviewAvatarIdx(idx)}
                        className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                          previewAvatarIdx === idx
                            ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        {ta.label}
                      </button>
                    ))}
                  </div>

                  {/* CENTER DP WRAPPED BY PNG / GIF FRAME (Dark well for screen-blended frame glows) */}
                  <div className="relative py-6 px-8 rounded-2xl bg-slate-900 border border-[#E2E8F0] flex items-center justify-center shadow-inner">
                    {/* Ambient Glow */}
                    <div
                      className="absolute w-40 h-40 rounded-full blur-2xl opacity-40 pointer-events-none transition-all duration-300"
                      style={{ backgroundColor: frameGlowColor }}
                    />

                    {/* Component Rendering DP in Center + Frame around it */}
                    <AvatarWithFrame
                      size="2xl"
                      avatarUrl={activePreviewAvatar}
                      name={user.name}
                      frameItem={livePreviewFrameItem}
                      frameLayerPlacement={frameLayerPlacement}
                      removeBlackBg={removeBlackBg}
                      blendMode={blendMode}
                      cutoutCenter={cutoutCenter}
                      className="shadow-2xl"
                    />
                  </div>

                  <div className="mt-3 w-full">
                    <h4 className="text-sm font-black text-[#0F172A] truncate px-2">{frameName || 'Unnamed Frame'}</h4>
                    <div className="flex items-center justify-center space-x-2 mt-1.5">
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {frameRarity}
                      </span>
                      <span className="text-xs font-mono font-bold text-sky-700 flex items-center gap-1 tabular-nums">
                        <Gem className="w-3.5 h-3.5 text-sky-500" />
                        {frameCoinRate.toLocaleString()} Diamonds
                      </span>
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">
                        {isGifFrame ? 'GIF' : 'PNG'}
                      </span>
                    </div>
                  </div>

                  {/* Quick Black Background Removal Switch for Live Preview */}
                  <div className="w-full mt-3 p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-[11px]">
                    <div className="flex items-center space-x-2 text-left">
                      <div className={`w-2.5 h-2.5 rounded-full ${removeBlackBg ? 'bg-[#10B981] animate-pulse' : 'bg-rose-500'}`} />
                      <div>
                        <span className="font-bold text-[#0F172A] block leading-tight">Remove Black BG</span>
                        <span className="text-[9px] text-[#64748B]">
                          {removeBlackBg ? '✨ Active: Only frame visible' : '⚠️ Black box visible'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        const nextVal = !removeBlackBg;
                        setRemoveBlackBg(nextVal);
                        setBlendMode(nextVal ? 'screen' : 'normal');
                        showToast(nextVal ? '✨ Black background removed: only frame shows!' : 'Black background restored');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition cursor-pointer flex items-center gap-1 ${
                        removeBlackBg
                          ? 'bg-[#10B981] text-white shadow-xs'
                          : 'bg-white text-[#475569] border border-[#E2E8F0] hover:text-[#0F172A]'
                      }`}
                    >
                      <Eraser className="w-3 h-3" />
                      <span>{removeBlackBg ? '✓ REMOVED' : 'KEEP BG'}</span>
                    </button>
                  </div>

                  {/* Frame Tuning Sliders */}
                  <div className="w-full mt-3 pt-3 border-t border-[#E2E8F0] grid grid-cols-2 gap-2.5 text-left text-[11px]">
                    <div>
                      <span className="text-[#475569] font-semibold block tabular-nums">Scale ({frameScale.toFixed(2)}x)</span>
                      <input
                        type="range"
                        min="0.85"
                        max="1.55"
                        step="0.05"
                        value={frameScale}
                        onChange={(e) => setFrameScale(parseFloat(e.target.value))}
                        className="w-full accent-[#6366F1] cursor-pointer"
                      />
                    </div>
                    <div>
                      <span className="text-[#475569] font-semibold block">Layer Placement</span>
                      <div className="flex space-x-1 mt-1">
                        <button
                          type="button"
                          onClick={() => setFrameLayerPlacement('front')}
                          className={`flex-1 py-1 rounded text-[10px] font-bold cursor-pointer border ${
                            frameLayerPlacement === 'front' ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-indigo-500' : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]'
                          }`}
                        >
                          Front
                        </button>
                        <button
                          type="button"
                          onClick={() => setFrameLayerPlacement('behind')}
                          className={`flex-1 py-1 rounded text-[10px] font-bold cursor-pointer border ${
                            frameLayerPlacement === 'behind' ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-indigo-500' : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]'
                          }`}
                        >
                          Behind
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Additional Preview Controls */}
                  <div className="w-full mt-3 pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between text-[11px]">
                    <label className="flex items-center space-x-2 cursor-pointer text-[#475569] hover:text-[#0F172A] font-medium">
                      <input
                        type="checkbox"
                        checked={isFrameSpinning}
                        onChange={(e) => setIsFrameSpinning(e.target.checked)}
                        className="rounded accent-[#6366F1] w-3.5 h-3.5"
                      />
                      <span>Rotate Spin Effect</span>
                    </label>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-[#64748B]">Aura:</span>
                      <div className="flex items-center gap-1">
                        {['#ef4444', '#eab308', '#06b6d4', '#a855f7', '#ec4899'].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setFrameGlowColor(c)}
                            className={`w-4 h-4 rounded-full border transition cursor-pointer ${
                              frameGlowColor === c ? 'border-[#0F172A] scale-110 shadow-sm' : 'border-transparent opacity-75 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Presets Strip (Filtered by PNG & GIF) */}
                <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#0F172A] uppercase tracking-wider flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-[#6366F1]" />
                      Curated Presets:
                    </span>

                    {/* Presets Format Tabs */}
                    <div className="flex items-center space-x-1 bg-[#F8FAFC] p-0.5 rounded-lg border border-[#E2E8F0] text-[10px]">
                      <button
                        type="button"
                        onClick={() => setFramePresetFilter('all')}
                        className={`px-2 py-0.5 rounded font-bold cursor-pointer transition ${
                          framePresetFilter === 'all' ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white' : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        All ({FRAME_PNG_PRESETS.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFramePresetFilter('png')}
                        className={`px-2 py-0.5 rounded font-bold cursor-pointer transition ${
                          framePresetFilter === 'png' ? 'bg-[#10B981] text-white' : 'text-emerald-700 hover:bg-emerald-50'
                        }`}
                      >
                        PNG ({FRAME_PNG_PRESETS.filter((p) => p.format === 'png').length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFramePresetFilter('gif')}
                        className={`px-2 py-0.5 rounded font-bold cursor-pointer transition ${
                          framePresetFilter === 'gif' ? 'bg-pink-600 text-white' : 'text-pink-700 hover:bg-pink-50'
                        }`}
                      >
                        GIF ({FRAME_PNG_PRESETS.filter((p) => p.format === 'gif').length})
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                    {FRAME_PNG_PRESETS.filter(
                      (p) => framePresetFilter === 'all' || p.format === framePresetFilter
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setFrameName(p.name);
                          setFramePngUrl(p.pngUrl);
                          setFrameRarity(p.rarity);
                          setFrameCoinRate(p.defaultCoinRate);
                          setFrameGlowColor(p.glowColor);
                          setUploadedFileType(p.format);
                          setUploadedFileName('');
                        }}
                        className={`p-2 rounded-xl border text-center transition cursor-pointer flex flex-col items-center relative group ${
                          framePngUrl === p.pngUrl
                            ? 'bg-indigo-50 border-[#6366F1] ring-1 ring-[#6366F1]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-indigo-300'
                        }`}
                      >
                        {/* Format Badge */}
                        <span
                          className={`absolute top-1 right-1 text-[8px] font-black px-1 rounded ${
                            p.format === 'gif'
                              ? 'bg-pink-100 text-pink-700 border border-pink-200'
                              : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {p.format.toUpperCase()}
                        </span>

                        <div className="w-11 h-11 rounded-full bg-slate-900 flex items-center justify-center mb-1 mt-1 p-0.5">
                          <img
                            src={p.pngUrl}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 object-contain rounded-full group-hover:scale-105 transition-transform"
                          />
                        </div>
                        <span className="text-[10px] font-bold text-[#0F172A] truncate max-w-[80px]">
                          {p.name.split(' ')[0]}
                        </span>
                        <span className="text-[9px] text-amber-700 font-mono tabular-nums font-bold">
                          {p.defaultCoinRate / 1000}k
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Upload PNG / GIF & Configuration */}
              <div className="md:col-span-7 space-y-4">
                <div className="p-5 rounded-3xl bg-white border border-[#E2E8F0] space-y-4 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
                  {/* Hidden File Inputs */}
                  <input
                    type="file"
                    ref={pngFileInputRef}
                    accept="image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFrameFileUpload(file, 'png');
                      e.target.value = '';
                    }}
                  />
                  <input
                    type="file"
                    ref={gifFileInputRef}
                    accept="image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFrameFileUpload(file, 'gif');
                      e.target.value = '';
                    }}
                  />
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/png,image/gif,image/webp,image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFrameFileUpload(file);
                      e.target.value = '';
                    }}
                  />

                  {/* 1. UPLOAD CONTROLS (PNG & GIF) */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-black text-[#0F172A] uppercase tracking-wider flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5 text-[#6366F1]" />
                        <span>Upload Frame Asset (PNG or GIF)</span>
                      </label>
                      <span className="text-[10px] text-[#64748B]">Supports .png, .gif, .webp</span>
                    </div>

                    {/* DUAL DEDICATED BUTTONS: UPLOAD PNG & UPLOAD GIF */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                      {/* BUTTON 1: UPLOAD PNG */}
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          pngFileInputRef.current?.click();
                        }}
                        className="p-3 rounded-2xl bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200 hover:border-emerald-400 transition cursor-pointer flex items-center space-x-3 group shadow-xs active:scale-[0.98]"
                      >
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#10B981] to-teal-500 flex items-center justify-center text-white font-black shadow-sm group-hover:scale-105 transition-transform shrink-0">
                          <Sparkles className="w-5 h-5" />
                        </div>
                        <div className="text-left flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-[#0F172A] group-hover:text-emerald-700 transition">
                              Upload PNG Frame
                            </span>
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 border border-emerald-200">
                              PNG
                            </span>
                          </div>
                          <span className="text-[10px] text-[#64748B] block truncate">
                            Transparent halo, crest, or wreath
                          </span>
                        </div>
                      </button>

                      {/* BUTTON 2: UPLOAD GIF */}
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          gifFileInputRef.current?.click();
                        }}
                        className="p-3 rounded-2xl bg-pink-50/70 hover:bg-pink-50 border border-pink-200 hover:border-pink-400 transition cursor-pointer flex items-center space-x-3 group shadow-xs active:scale-[0.98]"
                      >
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-fuchsia-500 to-pink-500 flex items-center justify-center text-white font-black shadow-sm group-hover:scale-105 transition-transform shrink-0">
                          <Flame className="w-5 h-5" />
                        </div>
                        <div className="text-left flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-[#0F172A] group-hover:text-pink-700 transition">
                              Upload GIF Frame
                            </span>
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-pink-100 text-pink-700 border border-pink-200">
                              ANIMATED
                            </span>
                          </div>
                          <span className="text-[10px] text-[#64748B] block truncate">
                            Looping flames, lightning, or sparkles
                          </span>
                        </div>
                      </button>
                    </div>

                    {/* DRAG AND DROP ZONE */}
                    <div
                      onDragOver={handleFrameDragOver}
                      onDragLeave={handleFrameDragLeave}
                      onDrop={handleFrameDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={`p-4 rounded-2xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center text-center ${
                        isDraggingFrame
                          ? 'border-[#6366F1] bg-indigo-50 scale-[1.01]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-indigo-300 hover:bg-indigo-50/50'
                      }`}
                    >
                      <div className="flex items-center space-x-2 text-[#0F172A] mb-1">
                        <Upload className="w-4 h-4 text-[#6366F1]" />
                        <span className="text-xs font-bold text-[#0F172A]">
                          Drag &amp; drop your PNG or GIF frame here, or click to browse
                        </span>
                      </div>
                      <p className="text-[10px] text-[#64748B]">
                        Drop any .png (transparent aperture) or .gif (animated loop) directly onto this area
                      </p>
                    </div>

                    {/* LOADED FILE STATUS CARD (IF CUSTOM ASSET LOADED) */}
                    {framePngUrl && (
                      <div className="mt-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3">
                        <div className="flex items-center space-x-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-slate-900 border border-[#E2E8F0] flex items-center justify-center overflow-hidden shrink-0">
                            <img src={framePngUrl} alt="Loaded Frame" referrerPolicy="no-referrer" className="w-full h-full object-contain" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#0F172A] truncate max-w-[180px] sm:max-w-xs">
                                {uploadedFileName || frameName || 'Active Frame Asset'}
                              </span>
                              {isGifFrame ? (
                                <span className="px-1.5 py-0.2 rounded bg-pink-100 text-pink-700 text-[9px] font-black border border-pink-200">
                                  GIF ANIMATED
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700 text-[9px] font-black border border-emerald-200">
                                  PNG TRANSPARENT
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-[#64748B] block">
                              {uploadedFileSize ? `File Size: ${uploadedFileSize} • ` : ''}
                              Ready to wrap around center DP
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center space-x-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 border border-[#E2E8F0] text-[#475569] text-[10px] font-bold cursor-pointer"
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setFramePngUrl(FRAME_PNG_PRESETS[0].pngUrl);
                              setFrameName(FRAME_PNG_PRESETS[0].name);
                              setUploadedFileName('');
                              setUploadedFileSize('');
                              setUploadedFileType('png');
                              showToast('Reset to default frame preset');
                            }}
                            className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[10px] font-bold cursor-pointer"
                          >
                            Reset
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Direct Image/GIF URL input */}
                    <div className="mt-3">
                      <label className="text-[11px] font-bold text-[#475569] block mb-1">
                        Or Paste Direct Image / GIF Web URL:
                      </label>
                      <div className="flex space-x-2">
                        <input
                          type="text"
                          value={framePngUrl}
                          onChange={(e) => {
                            setFramePngUrl(e.target.value);
                            setUploadedFileName('');
                          }}
                          placeholder="https://.../my-frame.png or .gif"
                          className="flex-1 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#6366F1] font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (framePngUrl) {
                              soundEngine.playSuccess();
                              showToast('Loaded frame URL successfully!');
                            }
                          }}
                          className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-xs font-bold text-indigo-700 cursor-pointer"
                        >
                          Check
                        </button>
                      </div>
                    </div>

                    {/* BLACK BACKGROUND REMOVAL & TRANSPARENCY CONTROLS */}
                    <div className="mt-3.5 p-3.5 rounded-2xl bg-[#F8FAFC] border border-emerald-200 space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                            <Eraser className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                              <span>Remove Black Background</span>
                              <span className="text-[10px] text-emerald-700 font-normal">(सिर्फ फ्रेम दिखे)</span>
                            </span>
                            <span className="text-[10px] text-[#64748B] block">
                              Eliminates black boxes from PNG &amp; GIF frames around user avatar
                            </span>
                          </div>
                        </div>

                        {/* Status Badge */}
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                          removeBlackBg
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : 'bg-rose-100 text-rose-700 border-rose-200'
                        }`}>
                          {removeBlackBg ? '✓ Black BG Removed' : 'Raw BG Kept'}
                        </span>
                      </div>

                      {/* Main Toggle Switch & Quick Options */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        {/* Option 1: Remove Black BG Toggle */}
                        <label className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center space-x-2.5 cursor-pointer hover:border-emerald-300 transition">
                          <input
                            type="checkbox"
                            checked={removeBlackBg}
                            onChange={(e) => {
                              const val = e.target.checked;
                              setRemoveBlackBg(val);
                              setBlendMode(val ? 'screen' : 'normal');
                            }}
                            className="rounded accent-[#10B981] w-4 h-4 cursor-pointer"
                          />
                          <div>
                            <span className="font-bold text-[#0F172A] block">Remove Black Background</span>
                            <span className="text-[9px] text-[#64748B]">Only frame effects visible</span>
                          </div>
                        </label>

                        {/* Option 2: Center Aperture Cutout */}
                        <label className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center space-x-2.5 cursor-pointer hover:border-emerald-300 transition">
                          <input
                            type="checkbox"
                            checked={cutoutCenter}
                            onChange={(e) => setCutoutCenter(e.target.checked)}
                            className="rounded accent-[#10B981] w-4 h-4 cursor-pointer"
                          />
                          <div>
                            <span className="font-bold text-[#0F172A] block">Cutout Center for DP</span>
                            <span className="text-[9px] text-[#64748B]">User face 100% unobstructed</span>
                          </div>
                        </label>
                      </div>

                      {/* Transparency Blending Mode */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] text-[11px]">
                        <div className="flex items-center space-x-1.5">
                          <span className="text-[10px] font-bold text-[#475569] uppercase">Blend Mode:</span>
                          <div className="flex items-center space-x-1 bg-white p-0.5 rounded-lg border border-[#E2E8F0]">
                            <button
                              type="button"
                              onClick={() => {
                                setBlendMode('screen');
                                setRemoveBlackBg(true);
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                                blendMode === 'screen' ? 'bg-[#10B981] text-white' : 'text-[#64748B] hover:text-[#0F172A]'
                              }`}
                            >
                              Screen (No Black)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setBlendMode('normal');
                                setRemoveBlackBg(false);
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                                blendMode === 'normal' ? 'bg-amber-500 text-white' : 'text-[#64748B] hover:text-[#0F172A]'
                              }`}
                            >
                              Normal (Original)
                            </button>
                          </div>
                        </div>

                        {/* Deep Clean Button for PNGs */}
                        <button
                          type="button"
                          disabled={isCleaningBlackBg || !framePngUrl}
                          onClick={handleDeepCleanBlackBackground}
                          className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-black flex items-center justify-center space-x-1.5 transition active:scale-95 disabled:opacity-50 cursor-pointer"
                        >
                          <Scissors className="w-3 h-3 text-emerald-600" />
                          <span>{isCleaningBlackBg ? 'Cleaning...' : 'Deep Clean Black BG Now'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 2. FRAME NAME & RARITY */}
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
                    <div>
                      <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider block mb-1">
                        Frame Name
                      </label>
                      <input
                        type="text"
                        value={frameName}
                        onChange={(e) => setFrameName(e.target.value)}
                        placeholder="e.g. Mythic Fire Dragon Halo"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-indigo-500 font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider block mb-1">
                        Rarity Tier
                      </label>
                      <select
                        value={frameRarity}
                        onChange={(e) => setFrameRarity(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-indigo-500 font-bold cursor-pointer"
                      >
                        <option value="SVIP">👑 SVIP</option>
                        <option value="Mythic">🔥 Mythic</option>
                        <option value="Legend">⚡ Legend</option>
                        <option value="Epic">💎 Epic</option>
                      </select>
                    </div>
                  </div>

                  {/* 3. COIN RATE */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider flex items-center gap-1.5">
                        <Gem className="w-3.5 h-3.5 text-sky-500" />
                        Diamond Rate (Price)
                      </label>
                      <span className="text-xs font-mono font-black text-sky-700 tabular-nums">
                        {frameCoinRate.toLocaleString()} Diamonds
                      </span>
                    </div>

                    <div className="flex items-center space-x-2">
                      <input
                        type="number"
                        min="100"
                        step="500"
                        value={frameCoinRate}
                        onChange={(e) => setFrameCoinRate(parseInt(e.target.value) || 0)}
                        className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] font-mono font-bold tabular-nums focus:outline-none focus:border-indigo-500"
                      />

                      {/* Quick Coin Rate Chips */}
                      <div className="flex space-x-1">
                        {[5000, 15000, 25000, 50000, 100000].map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => setFrameCoinRate(rate)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold tabular-nums border cursor-pointer transition ${
                              frameCoinRate === rate
                                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-indigo-500'
                                : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:border-indigo-400 hover:text-[#0F172A]'
                            }`}
                          >
                            {`${rate / 1000}k`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 4. DIRECT SEND IN: STORE, EVENT, BONUS */}
                  <div>
                    <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider block mb-2">
                      Direct Send In:
                    </label>
                    <div className="grid grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setFrameDestination('store');
                        }}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between ${
                          frameDestination === 'store'
                            ? 'bg-gradient-to-br from-amber-50 to-indigo-50 border-amber-400 shadow-sm ring-1 ring-amber-300'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-indigo-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Store className={`w-4 h-4 ${frameDestination === 'store' ? 'text-amber-600' : 'text-[#64748B]'}`} />
                          {frameDestination === 'store' && <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />}
                        </div>
                        <div className="mt-2">
                          <span className="text-xs font-black text-[#0F172A] block">1. Store</span>
                          <span className="text-[10px] text-[#64748B] leading-none">Flo Bag Item Mall</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setFrameDestination('event');
                        }}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between ${
                          frameDestination === 'event'
                            ? 'bg-gradient-to-br from-rose-50 to-indigo-50 border-rose-400 shadow-sm ring-1 ring-rose-300'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-indigo-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Trophy className={`w-4 h-4 ${frameDestination === 'event' ? 'text-rose-600' : 'text-[#64748B]'}`} />
                          {frameDestination === 'event' && <CheckCircle2 className="w-3.5 h-3.5 text-rose-600" />}
                        </div>
                        <div className="mt-2">
                          <span className="text-xs font-black text-[#0F172A] block">2. Event</span>
                          <span className="text-[10px] text-[#64748B] leading-none">Tournament Rewards</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setFrameDestination('bonus');
                        }}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between ${
                          frameDestination === 'bonus'
                            ? 'bg-gradient-to-br from-[#EEF2FF] to-[#F5F3FF] border-indigo-400 shadow-sm ring-1 ring-indigo-300'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-indigo-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Sparkles className={`w-4 h-4 ${frameDestination === 'bonus' ? 'text-indigo-600' : 'text-[#64748B]'}`} />
                          {frameDestination === 'bonus' && <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />}
                        </div>
                        <div className="mt-2">
                          <span className="text-xs font-black text-[#0F172A] block">3. Bonus</span>
                          <span className="text-[10px] text-[#64748B] leading-none">VIP &amp; Level Unlock</span>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* 5. ONE CLICK DEPLOY BUTTON */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleDeployFrame}
                      className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-sm font-black tracking-wide shadow-md shadow-indigo-500/20 flex items-center justify-center space-x-2 transition active:scale-[0.98] cursor-pointer"
                    >
                      <Rocket className="w-4 h-4 fill-white" />
                      <span>Deploy {isGifFrame ? 'Animated GIF' : 'PNG'} Frame to {frameDestination.toUpperCase()}</span>
                    </button>
                    <p className="text-[10px] text-center text-[#64748B] mt-1.5">
                      ⚡ Automatically syncs into user Flo Bag &amp; Profile without app restart.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =================================================================
            TOOL 2: AI GIFT & ENTRY STUDIO
            (Select Video & Image, Prompt Effect, Coin Select, Preview,
             Direct Add in Gifting or Entry, Auto Update)
           ================================================================= */}
        {activeTool === 'gift-entry' && (
          <div className="space-y-5">
            {/* Top Switcher: Gifting vs Room Entry */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 border border-indigo-200 flex items-center justify-center text-indigo-700">
                  <Wand2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#0F172A]">Cinematic Gift &amp; Entrance Creator</h3>
                  <p className="text-[11px] text-[#64748B]">
                    Image ya video select karke AI prompt se effect render karein aur live add karein.
                  </p>
                </div>
              </div>

              {/* Target Section Toggle */}
              <div className="flex items-center space-x-1.5 p-1 rounded-xl bg-white border border-[#E2E8F0]">
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setTargetSection('gifting');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                    targetSection === 'gifting'
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>🎁 Gifting Section</span>
                </button>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setTargetSection('entry');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                    targetSection === 'entry'
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>🚀 Entry Section</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Left Column: Asset Media Preview with AI Prompt Effects */}
              <div className="md:col-span-5 space-y-4">
                <div className="p-4 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] relative overflow-hidden flex flex-col items-center">
                  <div className="w-full flex items-center justify-between mb-3">
                    <span className="text-[10px] font-black uppercase text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200 flex items-center gap-1">
                      {assetType === 'video' ? <VideoIcon className="w-3 h-3" /> : <ImageIcon className="w-3 h-3" />}
                      Media Preview
                    </span>
                    <button
                      onClick={handleTestFullscreenPreview}
                      className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span>Fullscreen Test</span>
                    </button>
                  </div>

                  {/* Player Frame - Intentional dark stage well for screen-blended live video/VFX */}
                  <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-slate-900 border border-[#E2E8F0] shadow-inner flex items-center justify-center">
                    {assetType === 'video' ? (
                      <video
                        ref={giftVideoRef}
                        src={assetUrl}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className={`w-full h-full object-cover transition duration-300 ${
                          appliedShaderFilter === 'fire'
                            ? 'contrast-125 saturate-150 hue-rotate-[-10deg]'
                            : appliedShaderFilter === 'cyber'
                            ? 'contrast-125 hue-rotate-[180deg]'
                            : appliedShaderFilter === 'diamond'
                            ? 'brightness-125 saturate-125'
                            : ''
                        }`}
                      />
                    ) : (
                      <img
                        src={assetUrl}
                        alt={assetName}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover transition duration-300 ${
                          appliedShaderFilter === 'fire'
                            ? 'contrast-125 saturate-150'
                            : appliedShaderFilter === 'cyber'
                            ? 'hue-rotate-[180deg]'
                            : ''
                        }`}
                      />
                    )}

                    {/* AI Effect Overlay */}
                    {isApplyingPromptEffect && (
                      <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm flex flex-col items-center justify-center p-4">
                        <Sparkles className="w-8 h-8 text-amber-300 animate-spin mb-2" />
                        <span className="text-xs font-black text-white">Rendering AI Prompt Effect...</span>
                        <div className="w-48 h-2 rounded-full bg-slate-800 mt-2 overflow-hidden border border-slate-700">
                          <div
                            className="h-full bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-amber-400 transition-all duration-200"
                            style={{ width: `${aiEffectProgress}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono text-slate-300 mt-1 tabular-nums">{aiEffectProgress}%</span>
                      </div>
                    )}
                  </div>

                  <div className="w-full mt-3 flex items-center justify-between text-left">
                    <div>
                      <h4 className="text-xs font-black text-[#0F172A] truncate max-w-[180px]">{assetName}</h4>
                      <p className="text-[10px] text-[#64748B]">
                        {targetSection === 'gifting' ? '🎁 Room Gift' : '🚀 Entrance Mount'} • {assetVipRequirement}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-black text-sky-700 flex items-center gap-1 tabular-nums">
                      <Gem className="w-3.5 h-3.5 text-sky-500" />
                      {assetCoinPrice.toLocaleString()}
                    </span>
                  </div>

                  {/* Interactive Audition Button */}
                  <button
                    onClick={handleTestFullscreenPreview}
                    className="w-full mt-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-xs font-bold text-indigo-700 flex items-center justify-center space-x-1.5 cursor-pointer transition active:scale-98"
                  >
                    <Play className="w-3.5 h-3.5 fill-indigo-600 text-indigo-600" />
                    <span>Play Audio &amp; Screen Effect Preview</span>
                  </button>
                </div>

                {/* Preset Assets Selection */}
                <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
                  <span className="text-[11px] font-bold text-[#0F172A] uppercase tracking-wider block mb-2">
                    ⚡ Select 3D VFX Preset Media:
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {GIFT_ENTRY_PRESETS.map((item) => (
                      <button
                        key={item.id}
                        onClick={async () => {
                          soundEngine.playClick();
                          setAssetName(item.name);
                          setAssetType(item.type);
                          setAssetUrl(item.url);
                          setAssetPrompt(item.defaultPrompt);
                          setAssetCoinPrice(item.defaultCoins);
                          setTargetSection(item.recommendedCategory);
                          if (item.type === 'video') {
                            const thumb = await extractVideoThumbnail(item.url);
                            if (thumb) setAssetThumbnail(thumb);
                          }
                        }}
                        className={`p-2 rounded-xl border text-left transition cursor-pointer flex items-center space-x-2 ${
                          assetUrl === item.url
                            ? 'bg-indigo-50 border-indigo-400 ring-1 ring-indigo-300'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-indigo-300'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-slate-900 shrink-0 flex items-center justify-center text-xs">
                          {item.type === 'video' ? '🎬' : '🖼️'}
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold text-[#0F172A] block truncate">{item.name}</span>
                          <span className="text-[9px] text-sky-700 font-mono font-bold tabular-nums">{item.defaultCoins / 1000}k Diamonds</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: AI Prompt Effect & Deployment */}
              <div className="md:col-span-7 space-y-4">
                <div className="p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-4">
                  {/* Media Selector (Video vs Image) */}
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                      Media Source (Video or Image)
                    </label>
                    <div className="flex space-x-1 p-1 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
                      <button
                        onClick={() => setAssetType('video')}
                        className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer flex items-center gap-1 ${
                          assetType === 'video'
                            ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        <VideoIcon className="w-3 h-3" />
                        <span>Video (MP4/WebM)</span>
                      </button>
                      <button
                        onClick={() => setAssetType('image')}
                        className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer flex items-center gap-1 ${
                          assetType === 'image'
                            ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                            : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        <ImageIcon className="w-3 h-3" />
                        <span>Image (PNG/JPG)</span>
                      </button>
                    </div>
                  </div>

                  {/* Video File Upload & URL Section */}
                  <div className="space-y-2 p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                        {assetType === 'video' ? '🎬 Video File / URL' : '🖼️ Image File / URL'}
                      </span>
                      {/* Direct Device File Upload Button */}
                      <button
                        onClick={() => {
                          if (assetType === 'video') {
                            videoFileInputRef.current?.click();
                          } else {
                            thumbnailFileInputRef.current?.click();
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-xs font-black text-white flex items-center space-x-1.5 cursor-pointer shadow-sm active:scale-95 transition"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{assetType === 'video' ? 'Upload Video File' : 'Upload Image File'}</span>
                      </button>

                      {/* Hidden File Inputs */}
                      <input
                        type="file"
                        ref={videoFileInputRef}
                        accept="video/mp4,video/webm,video/quicktime,video/*"
                        className="hidden"
                        onChange={handleVideoFileChange}
                      />
                      <input
                        type="file"
                        ref={thumbnailFileInputRef}
                        accept="image/png,image/jpeg,image/webp,image/*"
                        className="hidden"
                        onChange={handleThumbnailFileChange}
                      />
                    </div>

                    {/* URL Input */}
                    <div>
                      <input
                        type="text"
                        value={assetUrl}
                        onChange={(e) => setAssetUrl(e.target.value)}
                        onBlur={async () => {
                          if (assetType === 'video' && assetUrl) {
                            const thumb = await extractVideoThumbnail(assetUrl);
                            if (thumb) setAssetThumbnail(thumb);
                          }
                        }}
                        placeholder="Or Paste Direct Video URL (.mp4, .webm, .mov, etc.)"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-indigo-500 font-mono"
                      />
                    </div>

                    {/* Card Thumbnail / Icon Section for Gifting */}
                    {targetSection === 'gifting' && (
                      <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-10 h-10 rounded-xl bg-slate-900 border border-[#E2E8F0] overflow-hidden flex items-center justify-center shrink-0">
                            {assetThumbnail ? (
                              <img
                                src={assetThumbnail}
                                alt="Thumbnail"
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <span className="text-base">🎬</span>
                            )}
                          </div>
                          <div>
                            <span className="text-[11px] font-bold text-[#0F172A] block">
                              Card Icon / Thumbnail
                            </span>
                            <span className="text-[9.5px] text-[#64748B]">
                              {isExtractingThumbnail
                                ? 'Auto-generating from video...'
                                : assetThumbnail
                                ? 'Snapshot auto-captured from video'
                                : 'Default video icon will be used'}
                            </span>
                          </div>
                        </div>

                        <button
                          onClick={() => thumbnailFileInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 border border-[#E2E8F0] text-[10px] font-bold text-indigo-700 flex items-center gap-1 cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          <span>Custom Cover</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Title, VIP Tier & Category */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider block mb-1">
                        Title / Name
                      </label>
                      <input
                        type="text"
                        value={assetName}
                        onChange={(e) => setAssetName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-indigo-500 font-bold"
                      />
                    </div>

                    {/* Gifting Multi-Select Category System (Requirement 3) */}
                    {targetSection === 'gifting' ? (
                      <div className="sm:col-span-2">
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider flex items-center gap-1.5">
                            <Tag className="w-3.5 h-3.5 text-indigo-600" />
                            Categories (Multi-Select: Animated, Luxury, Seasonal, etc.)
                          </label>
                          <button
                            type="button"
                            onClick={() => setIsCategoryManagerOpen(true)}
                            className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 underline cursor-pointer"
                          >
                            <FolderPlus className="w-3 h-3" /> Manage Categories
                          </button>
                        </div>

                        {/* Interactive Multi-Select Category Chips */}
                        <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] max-h-24 overflow-y-auto">
                          {giftCategories.map((cat) => {
                            const isSelected = selectedCategories.includes(cat.name);
                            return (
                              <button
                                type="button"
                                key={cat.id}
                                onClick={() => toggleSelectCategory(cat.name)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs border border-indigo-500'
                                    : 'bg-white text-[#475569] hover:text-[#0F172A] hover:bg-indigo-50 border border-[#E2E8F0]'
                                }`}
                              >
                                <span>{cat.icon || '🎁'}</span>
                                <span>{cat.name}</span>
                                {isSelected ? (
                                  <Check className="w-3 h-3 stroke-[3]" />
                                ) : (
                                  <Plus className="w-2.5 h-2.5 opacity-60" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center justify-between mt-1 text-[10px] text-[#64748B] px-1">
                          <span className="tabular-nums">
                            Selected ({selectedCategories.length}): <strong className="text-indigo-700">{selectedCategories.join(', ')}</strong>
                          </span>
                          <span className="text-[9px] text-[#64748B]">Click chips to toggle multi-categories</span>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider block mb-1">
                          Category
                        </label>
                        <input
                          type="text"
                          readOnly
                          value="Entrance Mount"
                          className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#64748B] font-bold"
                        />
                      </div>
                    )}

                    <div>
                      <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider block mb-1">
                        VIP Requirement
                      </label>
                      <select
                        value={assetVipRequirement}
                        onChange={(e) => setAssetVipRequirement(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-indigo-500 font-bold cursor-pointer"
                      >
                        <option value="Everyone">Everyone (All Users)</option>
                        <option value="VIP 1+">VIP 1+ Only</option>
                        <option value="VIP 5+">VIP 5+ Exclusive</option>
                        <option value="SVIP">👑 Sovereign SVIP</option>
                      </select>
                    </div>
                  </div>

                  {/* AI IMAGE-TO-VIDEO PROMPT GENERATOR */}
                  <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-indigo-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-indigo-800 uppercase tracking-wider flex items-center gap-1.5">
                        <Wand2 className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                        AI Image-to-Video (जैसा प्रॉम्प्ट देंगे वैसी वीडियो बनेगी)
                      </label>
                      <span className="text-[10px] text-indigo-700 font-bold bg-white px-2 py-0.5 rounded-full border border-indigo-200">
                        Image ➔ Video
                      </span>
                    </div>

                    <p className="text-[11px] text-[#475569] leading-tight">
                      Selected/uploaded image se cinematic looping video gift render karein. Jaisa prompt aap likhenge, waisi video ban jayegi!
                    </p>

                    <div className="relative">
                      <textarea
                        rows={3}
                        value={assetPrompt}
                        onChange={(e) => setAssetPrompt(e.target.value)}
                        placeholder="e.g. 3D dragon breathing golden fire with realistic embers and dark smoke, Cyber sports car drifting with neon tire smoke, Diamond shining with rainbow flares..."
                        className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-slate-400 focus:outline-none focus:border-indigo-500 leading-relaxed"
                      />
                    </div>

                    {/* Quick Prompt Ideas & Inspiration */}
                    <div className="space-y-1">
                      <span className="text-[10px] text-[#64748B] font-bold block">Quick Prompt Ideas (Tap to apply):</span>
                      <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                        {[
                          { label: '🐉 Dragon Fire', prompt: 'Dragon breathing intense realistic flames with golden embers and dark cinematic smoke' },
                          { label: '🏎️ Cyber Drift', prompt: 'Cyber sports car drifting at night with glowing neon tire smoke and headlights' },
                          { label: '🚀 Rocket Launch', prompt: 'Space rocket launching with fire plumes and cosmic starry galaxy' },
                          { label: '💎 Diamond Sparkle', prompt: 'Diamond crystal gleaming with radiant rainbow lens flares and sparkle dust' },
                          { label: '👑 Royal Sunburst', prompt: 'Royal crown glowing with rotating majestic golden sunburst rays and imperial halo' },
                          { label: '💰 Coin Shower', prompt: 'Shower of shining golden coins and rich dollar diamonds raining down' },
                          { label: '⚡ Electric Thunder', prompt: 'Cyber electric lightning bolts and purple-cyan neon shockwave' },
                          { label: '💖 Love Hearts', prompt: '3D romantic crystal hearts floating in a swirling love vortex' },
                        ].map((idea) => (
                          <button
                            key={idea.label}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setAssetPrompt(idea.prompt);
                            }}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer active:scale-95 ${
                              assetPrompt === idea.prompt
                                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-indigo-500 font-black'
                                : 'bg-white text-[#475569] hover:text-[#0F172A] border-[#E2E8F0] hover:border-indigo-300'
                            }`}
                          >
                            {idea.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Video Generation Progress Indicator */}
                    {isApplyingPromptEffect && (
                      <div className="p-2.5 rounded-xl bg-white border border-indigo-200 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-black">
                          <span className="text-indigo-700 flex items-center space-x-1.5">
                            <Wand2 className="w-3.5 h-3.5 animate-spin" />
                            <span>{videoGenStatusText || 'Generating Video...'}</span>
                          </span>
                          <span className="text-[#0F172A] font-mono tabular-nums">{aiEffectProgress}%</span>
                        </div>
                        <div className="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] transition-all duration-150 rounded-full"
                            style={{ width: `${aiEffectProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleGenerateVideoFromPrompt}
                      disabled={isApplyingPromptEffect || !assetPrompt.trim()}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white text-xs font-black uppercase tracking-wider shadow-sm flex items-center justify-center space-x-2 transition active:scale-98 cursor-pointer disabled:opacity-50"
                    >
                      <Wand2 className="w-4 h-4" />
                      <span className="tabular-nums">
                        {isApplyingPromptEffect
                          ? `Generating Video (${aiEffectProgress}%)...`
                          : '🎬 Generate Video from Image & Prompt (वीडियो बनाएं)'}
                      </span>
                    </button>
                  </div>

                  {/* Coin Select */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider flex items-center gap-1.5">
                        <Gem className="w-3.5 h-3.5 text-sky-500" />
                        Select Diamond Price
                      </label>
                      <span className="text-xs font-mono font-black text-sky-700 tabular-nums">
                        {assetCoinPrice.toLocaleString()} Diamonds
                      </span>
                    </div>

                    <div className="flex items-center space-x-2">
                      <input
                        type="number"
                        min="100"
                        step="1000"
                        value={assetCoinPrice}
                        onChange={(e) => setAssetCoinPrice(parseInt(e.target.value) || 0)}
                        className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] font-mono font-bold tabular-nums focus:outline-none focus:border-indigo-500"
                      />
                      {[9999, 29999, 49999, 99999].map((c) => (
                        <button
                          key={c}
                          onClick={() => setAssetCoinPrice(c)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold tabular-nums border cursor-pointer ${
                            assetCoinPrice === c
                              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-indigo-500'
                              : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:border-indigo-300'
                          }`}
                        >
                          {Math.round(c / 1000)}k
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* DIRECT ADD IN GIFTING OR ENTRY (AUTO UPDATE) */}
                  <div className="pt-2">
                    <button
                      onClick={handleDeployGiftOrEntry}
                      className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-sm font-black tracking-wide shadow-md shadow-indigo-500/20 flex items-center justify-center space-x-2 transition active:scale-[0.98] cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        Add to {targetSection === 'gifting' ? 'Gifting Panel' : 'Room Entry Section'} (Auto-Update)
                      </span>
                    </button>
                    <p className="text-[10px] text-center text-[#64748B] mt-1.5">
                      ⚡ Instantly visible to all room participants without refreshing or restarting.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* ACTIVE LIVE GIFTS CATALOG WITH REMOVE OPTION & PREVIEW */}
            {targetSection === 'gifting' && (
              <div className="p-4 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3.5">
                {/* Header with Title & Action Buttons */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center space-x-2">
                    <span className="text-base">🎁</span>
                    <div>
                      <h4 className="text-xs font-black text-[#0F172A] flex items-center gap-2">
                        <span>Current Active Live Gifts</span>
                        <span className="px-2 py-0.2 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-mono font-bold tabular-nums border border-indigo-200">
                          {liveGifts.filter((g) => !g.deleted && g.active !== false).length}
                        </span>
                      </h4>
                      <p className="text-[10px] text-[#64748B]">
                        Preview animation &amp; details via &quot;Preview&quot; button, or delete anytime.
                      </p>
                    </div>
                  </div>

                  {/* Manager Controls: Category Manager & CSV Bulk Upload */}
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => setIsCategoryManagerOpen(true)}
                      className="px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-indigo-50 border border-[#E2E8F0] text-[11px] font-bold text-[#0F172A] flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs"
                      title="Manage gift categories (Animated, Luxury, Seasonal, etc.)"
                    >
                      <Layers className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Category Manager</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsCsvModalOpen(true)}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-[11px] font-bold text-white flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-sm"
                      title="Bulk upload multiple gifts at once via CSV"
                    >
                      <Upload className="w-3.5 h-3.5 text-white" />
                      <span>CSV Bulk Upload</span>
                    </button>

                    {liveGifts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDialog({
                            title: 'Clear All Gifts',
                            message: 'Kya aap Send Gifting se saare gifts permanently remove karna chahte hain?',
                            confirmLabel: 'Clear All Gifts',
                            onConfirm: async () => {
                              soundEngine.playSuccess();
                              await clearAllGiftsFromSendGifting();
                              showToast('🗑️ All gifts removed successfully from Send Gifting!', 'success');
                            },
                          });
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[11px] font-bold text-rose-700 flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs"
                        title="Remove all gifts from Send Gifting"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        <span>Clear All Gifts</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Multi-Select Category Filter Pills */}
                <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 scrollbar-none">
                  <span className="text-[10px] text-[#64748B] font-bold flex items-center gap-1 mr-1 shrink-0">
                    <Filter className="w-3 h-3" /> Filter:
                  </span>
                  {['All', ...giftCategories.map((c) => c.name)].map((catName) => {
                    const isFilterActive = catalogCategoryFilters.includes(catName);
                    return (
                      <button
                        type="button"
                        key={catName}
                        onClick={() => toggleCatalogFilter(catName)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 transition cursor-pointer flex items-center gap-1 border ${
                          isFilterActive
                            ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-indigo-500 shadow-xs font-black'
                            : 'bg-[#F8FAFC] text-[#475569] hover:text-[#0F172A] hover:bg-indigo-50 border-[#E2E8F0]'
                        }`}
                      >
                        <span>{catName}</span>
                        {isFilterActive && catName !== 'All' && (
                          <span className="text-[9px] opacity-85">✕</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Grid of Live Gifts with Preview & Delete */}
                {(() => {
                  const filteredGifts = liveGifts
                    .filter((g) => !g.deleted && g.active !== false)
                    .filter((g) => {
                      if (catalogCategoryFilters.includes('All') || catalogCategoryFilters.length === 0) return true;
                      const giftCats = g.categories && g.categories.length > 0 ? g.categories : [g.category];
                      return catalogCategoryFilters.some((f) =>
                        giftCats.some((c) => String(c).toLowerCase() === f.toLowerCase())
                      );
                    });

                  if (filteredGifts.length === 0) {
                    return (
                      <div className="py-8 text-center text-xs text-[#64748B] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] rounded-2xl">
                        No gifts found matching category filter &quot;{catalogCategoryFilters.join(', ')}&quot;.
                      </div>
                    );
                  }

                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 max-h-96 overflow-y-auto pr-1 pt-2">
                      {filteredGifts.map((gift) => (
                        <div
                          key={gift.id}
                          className="relative p-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-indigo-300 flex flex-col items-center justify-between text-center group transition shadow-xs"
                        >
                          {/* Quick Delete / Remove Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDialog({
                                title: 'Remove Gift',
                                message: `Kya aap "${gift.name}" gift ko Send Gift se remove karna chahte hain?`,
                                confirmLabel: 'Remove Gift',
                                onConfirm: async () => {
                                  soundEngine.playSuccess();
                                  await deleteGift(gift.id, true);
                                  showToast(`🗑️ Gift "${gift.name}" removed successfully!`, 'success');
                                },
                              });
                            }}
                            className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-md transition active:scale-90 cursor-pointer z-20"
                            title={`Remove ${gift.name} from Send Gift`}
                          >
                            <Trash2 className="w-3 h-3 stroke-[2.5]" />
                          </button>

                          {/* Media Thumbnail Container (Intentional dark stage well for screen-blended media) */}
                          <div
                            onClick={() => {
                              setSelectedPreviewGift(gift);
                              setIsPreviewModalOpen(true);
                            }}
                            className="w-14 h-14 my-1 rounded-xl bg-slate-900 overflow-hidden flex items-center justify-center cursor-pointer border border-[#E2E8F0] group-hover:border-indigo-400 relative"
                            title="Click to preview gift animation"
                          >
                            {gift.thumbnailUrl &&
                            (gift.thumbnailUrl.startsWith('http') ||
                              gift.thumbnailUrl.startsWith('data:') ||
                              gift.thumbnailUrl.startsWith('blob:') ||
                              gift.thumbnailUrl.startsWith('/')) &&
                            !gift.thumbnailUrl.includes('.mp4') &&
                            !gift.thumbnailUrl.includes('.webm') ? (
                              <img
                                src={gift.thumbnailUrl}
                                alt={gift.name}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : gift.videoUrl || gift.animationUrl ? (
                              <video
                                src={gift.videoUrl || gift.animationUrl}
                                autoPlay
                                loop
                                muted
                                playsInline
                                className="w-full h-full object-cover pointer-events-none"
                              />
                            ) : (
                              <span className="text-2xl">{gift.icon || '🎁'}</span>
                            )}

                            {/* Media Type Badge */}
                            {(gift.videoUrl || (gift.animationUrl && gift.animationUrl.includes('.mp4'))) ? (
                              <span className="absolute bottom-0.5 right-0.5 px-1 py-0.2 rounded-xs bg-slate-950/85 text-[7px] font-black text-amber-300">
                                MP4
                              </span>
                            ) : (gift.animationUrl && (gift.animationUrl.includes('.gif') || gift.isAnimated)) ? (
                              <span className="absolute bottom-0.5 right-0.5 px-1 py-0.2 rounded-xs bg-slate-950/85 text-[7px] font-black text-cyan-300">
                                GIF
                              </span>
                            ) : null}
                          </div>

                          {/* Gift Name */}
                          <span className="text-[10px] font-bold text-[#0F172A] truncate w-full px-0.5">
                            {gift.name}
                          </span>

                          {/* Category Tag */}
                          <span className="text-[8px] text-indigo-600 font-semibold truncate w-full px-0.5">
                            {gift.categories && gift.categories.length > 0
                              ? gift.categories.slice(0, 2).join(' • ')
                              : (gift.category || 'Popular')}
                          </span>

                          {/* Diamond Price */}
                          <span className="text-[9px] text-sky-700 font-mono font-bold mt-0.5 tabular-nums">
                            💎 {(gift.price || gift.coinPrice || 0).toLocaleString()}
                          </span>

                          {/* PREVIEW BUTTON (Requirement 6 & 7) */}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPreviewGift(gift);
                              setIsPreviewModalOpen(true);
                            }}
                            className="w-full mt-2 py-1 px-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-[10px] font-black flex items-center justify-center gap-1 shadow-xs transition active:scale-95 cursor-pointer"
                            title={`Preview ${gift.name} animation (MP4/GIF) and details`}
                          >
                            <Eye className="w-3 h-3 text-white stroke-[2.5]" />
                            <span>Preview</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {/* =================================================================
            TOOL 3: AI EVENT CREATOR STUDIO
            (Event Name, Theme, 1st Price, 2nd Price, 3rd Price, Frame & Coin,
             Start Date, End Date, User Ranking)
           ================================================================= */}
        {activeTool === 'event' && (
          <div className="space-y-5">
            {/* Top Banner */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 border border-indigo-200 flex items-center justify-center text-indigo-700">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#0F172A]">AI Event &amp; Tournament Creator</h3>
                  <p className="text-[11px] text-[#64748B]">
                    Event create karein with theme, 1st/2nd/3rd prize (frame + coins), dates &amp; live ranking.
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-white text-indigo-700 border border-indigo-200">
                Live Leaderboard Engine
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Left Column: Event Name, Theme & Dates */}
              <div className="md:col-span-6 space-y-4">
                <div className="p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-4">
                  {/* Event Name */}
                  <div>
                    <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider block mb-1">
                      Event Name
                    </label>
                    <input
                      type="text"
                      value={eventName}
                      onChange={(e) => setEventName(e.target.value)}
                      placeholder="e.g. Chatzo All-India Golden Trophy 2026"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-indigo-500 font-bold"
                    />
                  </div>

                  {/* Theme Selector */}
                  <div>
                    <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider block mb-2">
                      Select Event Visual Theme
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {EVENT_THEMES.map((theme) => (
                        <button
                          key={theme.id}
                          onClick={() => {
                            soundEngine.playClick();
                            setSelectedTheme(theme);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center space-x-2.5 ${
                            selectedTheme.id === theme.id
                              ? `${theme.border} bg-indigo-50 ring-1 ring-indigo-300 shadow-xs`
                              : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-indigo-300'
                          }`}
                        >
                          <span className="text-lg">{theme.icon}</span>
                          <span className="text-xs font-bold text-[#0F172A] truncate">{theme.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Start Date & End Date */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider block mb-1 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={eventStartDate}
                        onChange={(e) => setEventStartDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-indigo-500 font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#0F172A] uppercase tracking-wider block mb-1 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-rose-500" />
                        End Date
                      </label>
                      <input
                        type="date"
                        value={eventEndDate}
                        onChange={(e) => setEventEndDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-indigo-500 font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  {/* 1st, 2nd, 3rd Prize Settings (Frame and Coin) */}
                  <div className="space-y-3 pt-2">
                    <label className="text-xs font-black text-indigo-700 uppercase tracking-wider block">
                      Prize Distribution (Frame + Diamonds)
                    </label>

                    {/* 1st Prize */}
                    <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-amber-800 flex items-center gap-1">
                          🥇 1st Prize Winner
                        </span>
                        <span className="text-[10px] font-mono text-amber-700 font-bold">TOP CHAMPION</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <input
                          type="text"
                          value={p1FrameName}
                          onChange={(e) => setP1FrameName(e.target.value)}
                          placeholder="1st Prize Frame Name"
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 text-[#0F172A] font-bold focus:outline-none focus:border-amber-400"
                        />
                        <div className="flex items-center space-x-1">
                          <input
                            type="number"
                            value={p1CoinAmount}
                            onChange={(e) => setP1CoinAmount(parseInt(e.target.value) || 0)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 text-amber-700 font-mono font-bold tabular-nums focus:outline-none focus:border-amber-400"
                          />
                          <span className="text-[10px] text-sky-700 font-bold shrink-0">Diamonds</span>
                        </div>
                      </div>
                    </div>

                    {/* 2nd Prize */}
                    <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-[#0F172A] flex items-center gap-1">
                          🥈 2nd Prize Runner-up
                        </span>
                        <span className="text-[10px] font-mono text-[#64748B] font-bold">SILVER TIER</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <input
                          type="text"
                          value={p2FrameName}
                          onChange={(e) => setP2FrameName(e.target.value)}
                          placeholder="2nd Prize Frame Name"
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#0F172A] font-bold focus:outline-none focus:border-indigo-400"
                        />
                        <div className="flex items-center space-x-1">
                          <input
                            type="number"
                            value={p2CoinAmount}
                            onChange={(e) => setP2CoinAmount(parseInt(e.target.value) || 0)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-amber-700 font-mono font-bold tabular-nums focus:outline-none focus:border-indigo-400"
                          />
                          <span className="text-[10px] text-sky-700 font-bold shrink-0">Diamonds</span>
                        </div>
                      </div>
                    </div>

                    {/* 3rd Prize */}
                    <div className="p-3 rounded-2xl bg-orange-50/70 border border-orange-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-orange-800 flex items-center gap-1">
                          🥉 3rd Prize Master
                        </span>
                        <span className="text-[10px] font-mono text-orange-700 font-bold">BRONZE TIER</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <input
                          type="text"
                          value={p3FrameName}
                          onChange={(e) => setP3FrameName(e.target.value)}
                          placeholder="3rd Prize Frame Name"
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-orange-200 text-[#0F172A] font-bold focus:outline-none focus:border-orange-400"
                        />
                        <div className="flex items-center space-x-1">
                          <input
                            type="number"
                            value={p3CoinAmount}
                            onChange={(e) => setP3CoinAmount(parseInt(e.target.value) || 0)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-orange-200 text-amber-700 font-mono font-bold tabular-nums focus:outline-none focus:border-orange-400"
                          />
                          <span className="text-[10px] text-sky-700 font-bold shrink-0">Diamonds</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* ONE CLICK PUBLISH BUTTON */}
                  <div className="pt-2">
                    <button
                      onClick={handlePublishEvent}
                      className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-sm font-black tracking-wide shadow-md shadow-indigo-500/20 flex items-center justify-center space-x-2 transition active:scale-[0.98] cursor-pointer"
                    >
                      <Trophy className="w-4 h-4 fill-white" />
                      <span>🏆 Publish Event to App (Auto-Update Live)</span>
                    </button>
                    <p className="text-[10px] text-center text-[#64748B] mt-1.5">
                      ⚡ Appears on Home Screen Carousel &amp; Event Screen instantly.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Column: Live User Ranking / Leaderboard Preview */}
              <div className="md:col-span-6 space-y-4">
                <div className="p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-black text-[#0F172A] flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-indigo-600" />
                        User Ranking (Live Leaderboard)
                      </h4>
                      <p className="text-[11px] text-[#64748B]">Top players receiving configured prizes</p>
                    </div>

                    <button
                      onClick={handleSimulateRankingShuffle}
                      className="px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[10px] font-bold text-indigo-700 border border-indigo-200 flex items-center gap-1 cursor-pointer transition active:scale-95"
                      title="Simulate dynamic ranking score updates"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Simulate Activity</span>
                    </button>
                  </div>

                  {/* Live Leaderboard Rows */}
                  <div className="space-y-2">
                    {rankingUsers.map((item) => {
                      const isFirst = item.rank === 1;
                      const isSecond = item.rank === 2;
                      const isThird = item.rank === 3;

                      return (
                        <div
                          key={item.user.id}
                          className={`p-2.5 rounded-2xl border flex items-center justify-between transition ${
                            isFirst
                              ? 'bg-gradient-to-r from-amber-50 via-yellow-50/70 to-white border-amber-300 shadow-xs'
                              : isSecond
                              ? 'bg-gradient-to-r from-slate-100 to-white border-slate-300'
                              : isThird
                              ? 'bg-gradient-to-r from-orange-50 to-white border-orange-200'
                              : 'bg-[#F8FAFC] border-[#E2E8F0]'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5 min-w-0">
                            {/* Rank Badge */}
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black tabular-nums shrink-0 ${
                                isFirst
                                  ? 'bg-amber-400 text-slate-950 shadow-xs'
                                  : isSecond
                                  ? 'bg-slate-300 text-slate-900'
                                  : isThird
                                  ? 'bg-orange-500 text-white'
                                  : 'bg-indigo-100 text-indigo-700 text-[10px]'
                              }`}
                            >
                              {item.rank}
                            </span>

                            {/* User Avatar */}
                            <img
                              src={item.user.avatar}
                              alt={item.user.name}
                              className="w-9 h-9 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                              referrerPolicy="no-referrer"
                            />

                            <div className="min-w-0">
                              <span className="text-xs font-bold text-[#0F172A] truncate block max-w-[130px]">
                                {item.user.name}
                              </span>
                              <span className="text-[10px] text-[#64748B] block">
                                {item.state} • {isFirst ? p1BadgeTitle : isSecond ? p2BadgeTitle : isThird ? p3BadgeTitle : 'Elite Participant'}
                              </span>
                            </div>
                          </div>

                          {/* Points & Prize Preview */}
                          <div className="text-right shrink-0">
                            <span className="text-xs font-mono font-black text-amber-700 block tabular-nums">
                              {item.points.toLocaleString()} pts
                            </span>
                            <span className="text-[9.5px] font-bold text-indigo-600 tabular-nums">
                              {isFirst
                                ? `🥇 ${p1CoinAmount / 1000}k + Frame`
                                : isSecond
                                ? `🥈 ${p2CoinAmount / 1000}k + Frame`
                                : isThird
                                ? `🥉 ${p3CoinAmount / 1000}k + Frame`
                                : 'Top 10 Badge'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Banner Preview Card - Keep dark scrim directly behind white event text over banner image */}
                  <div className="relative rounded-2xl overflow-hidden border border-[#E2E8F0] aspect-[2.4/1] flex items-center p-4 bg-slate-900">
                    <img
                      src={selectedTheme.banner}
                      alt={selectedTheme.name}
                      className="absolute inset-0 w-full h-full object-cover brightness-75"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-slate-950/75 via-slate-950/40 to-transparent" />
                    <div className="relative z-10 space-y-1">
                      <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black uppercase">
                        {selectedTheme.name}
                      </span>
                      <h4 className="text-sm font-black text-white">{eventName}</h4>
                      <p className="text-[10px] text-slate-200 tabular-nums">
                        {eventStartDate} to {eventEndDate} • Live on Home Screen
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ===================================================================
          4. FULLSCREEN AUDITION PREVIEW MODAL
         =================================================================== */}
      <AnimatePresence>
        {isFullscreenPreviewActive && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
          >
            <button
              onClick={() => setIsFullscreenPreviewActive(false)}
              className="absolute top-6 right-6 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="max-w-md w-full text-center space-y-4">
              <span className="px-3 py-1 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-black uppercase shadow-sm">
                {targetSection === 'gifting' ? '🎁 Live Gift Animation' : '🚀 Live Room Entrance'}
              </span>

              <div className="relative w-full aspect-video rounded-3xl overflow-hidden bg-slate-900 border-2 border-indigo-400 shadow-[0_0_40px_rgba(99,102,241,0.45)]">
                {assetType === 'video' ? (
                  <video
                    src={assetUrl}
                    autoPlay
                    loop
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={assetUrl}
                    alt={assetName}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                )}
              </div>

              <div>
                <h3 className="text-xl font-black text-white">{assetName}</h3>
                <p className="text-xs text-slate-300 mt-1 max-w-sm mx-auto">{assetPrompt}</p>
                <div className="mt-3 flex items-center justify-center space-x-2">
                  <span className="text-sm font-mono font-black text-amber-300 tabular-nums">
                    💎 {assetCoinPrice.toLocaleString()} Diamonds
                  </span>
                  <span className="text-xs text-slate-300">• {assetVipRequirement}</span>
                </div>
              </div>

              <button
                onClick={() => {
                  setIsFullscreenPreviewActive(false);
                  handleDeployGiftOrEntry();
                }}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-sm font-black shadow-lg cursor-pointer"
              >
                Looks Great! Add to {targetSection === 'gifting' ? 'Gifting' : 'Entry'} Now
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===================================================================
          MODAL 1: GIFT PREVIEW MODAL (Requirement 6 & 7)
          Displays animation (MP4/GIF), price (coins & diamonds) & category details
         =================================================================== */}
      <GiftPreviewModal
        gift={selectedPreviewGift}
        isOpen={isPreviewModalOpen}
        onClose={() => setIsPreviewModalOpen(false)}
        onTriggerFullPreview={(g) =>
          triggerFullScreenGiftOverlay({
            id: `test-preview-${Date.now()}`,
            senderName: user?.name || 'Chatzo Admin',
            senderAvatar: user?.avatar || '',
            receiverName: 'Chatzo Room Stage',
            gift: g,
            combo: 1,
            isFullScreen: true,
          })
        }
        onUpdateGift={(updated) => {
          setSelectedPreviewGift(updated);
        }}
      />

      {/* ===================================================================
          MODAL 2: MULTI-SELECT CATEGORY MANAGEMENT MODAL (Requirement 3)
          Define, edit, and delete gift categories like 'Animated', 'Luxury', or 'Seasonal'
         =================================================================== */}
      <AnimatePresence>
        {isCategoryManagerOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-xl max-h-[85vh] rounded-3xl bg-white border border-[#E2E8F0] flex flex-col overflow-hidden shadow-[0_20px_50px_rgba(15,23,42,0.18)]"
            >
              {/* Modal Header */}
              <div className="p-4 bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-100 border border-indigo-200 flex items-center justify-center text-indigo-700">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-[#0F172A]">Gift Category Management</h3>
                    <p className="text-[10px] text-[#64748B]">
                      Define, edit, and delete categories (e.g. &apos;Animated&apos;, &apos;Luxury&apos;, &apos;Seasonal&apos;)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCategoryManagerOpen(false)}
                  className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-4 overflow-y-auto space-y-4">
                {/* Define New Category Box */}
                <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-700 flex items-center gap-1.5">
                      <FolderPlus className="w-3.5 h-3.5" /> Define New Category
                    </span>
                    <span className="text-[10px] text-emerald-700 font-mono font-bold">Real-time sync</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-8">
                      <input
                        type="text"
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="Category name: e.g. Animated, Luxury, Seasonal..."
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-indigo-500 font-bold"
                      />
                    </div>
                    <div className="sm:col-span-4 flex items-center space-x-1.5">
                      <input
                        type="text"
                        value={newCatIcon}
                        onChange={(e) => setNewCatIcon(e.target.value)}
                        className="w-14 px-2 py-2 rounded-xl bg-white border border-[#E2E8F0] text-center text-sm text-[#0F172A] focus:outline-none focus:border-indigo-500 font-bold"
                        title="Emoji or icon"
                      />
                      <button
                        type="button"
                        onClick={handleCreateCategory}
                        className="flex-1 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black shadow-sm transition active:scale-95 cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  </div>

                  {/* Quick Icon Chips */}
                  <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                    <span className="text-[10px] text-[#64748B] mr-1">Quick Icons:</span>
                    {['🎬', '💎', '❄️', '👑', '🌾', '💖', '🔥', '⭐', '🎆', '🎪', '✨', '⚡', '🎁'].map(
                      (ic) => (
                        <button
                          type="button"
                          key={ic}
                          onClick={() => setNewCatIcon(ic)}
                          className={`w-6 h-6 rounded-md text-xs flex items-center justify-center border cursor-pointer ${
                            newCatIcon === ic
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : 'bg-white border-[#E2E8F0] text-[#475569] hover:bg-indigo-50'
                          }`}
                        >
                          {ic}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Existing Categories List */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[#0F172A] px-1">
                    <span className="tabular-nums">Existing Categories ({giftCategories.length})</span>
                    <span className="text-[10px] text-[#64748B]">Edit or delete</span>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {giftCategories.map((cat) => {
                      const isEditing = editingCategoryId === cat.id;
                      const count = liveGifts.filter((g) => {
                        const cats = g.categories && g.categories.length > 0 ? g.categories : [g.category];
                        return cats.some((c) => String(c).toLowerCase() === cat.name.toLowerCase());
                      }).length;

                      if (isEditing) {
                        return (
                          <div
                            key={cat.id}
                            className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-400 flex items-center gap-2"
                          >
                            <input
                              type="text"
                              value={editCatIcon}
                              onChange={(e) => setEditCatIcon(e.target.value)}
                              className="w-10 px-1 py-1 rounded-lg bg-white border border-[#E2E8F0] text-center text-sm text-[#0F172A]"
                            />
                            <input
                              type="text"
                              value={editCatName}
                              onChange={(e) => setEditCatName(e.target.value)}
                              className="flex-1 px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-xs text-[#0F172A] font-bold"
                            />
                            <button
                              type="button"
                              onClick={handleUpdateCategory}
                              className="px-2.5 py-1 rounded-lg bg-[#10B981] hover:brightness-105 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCategoryId(null)}
                              className="px-2 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[#475569] text-[11px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={cat.id}
                          className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-indigo-300 flex items-center justify-between transition"
                        >
                          <div className="flex items-center space-x-2.5">
                            <span className="text-base">{cat.icon || '🎁'}</span>
                            <div>
                              <span className="text-xs font-bold text-[#0F172A] block">{cat.name}</span>
                              <span className="text-[10px] text-[#64748B] tabular-nums">
                                {count} {count === 1 ? 'gift' : 'gifts'} attached
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center space-x-1.5">
                            {/* Edit Button */}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCategoryId(cat.id);
                                setEditCatName(cat.name);
                                setEditCatIcon(cat.icon || '🎁');
                              }}
                              className="w-7 h-7 rounded-lg bg-white hover:bg-indigo-50 border border-[#E2E8F0] text-[#475569] hover:text-indigo-700 flex items-center justify-center transition cursor-pointer"
                              title={`Edit category ${cat.name}`}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete Button */}
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(cat.id, cat.name)}
                              className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 flex items-center justify-center transition cursor-pointer"
                              title={`Delete category ${cat.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsCategoryManagerOpen(false)}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ===================================================================
          MODAL 3: CSV BULK UPLOAD MODAL (Requirement 4)
          Allows admins to add multiple gifts at once with categories, prices, and animation URLs
         =================================================================== */}
      <AnimatePresence>
        {isCsvModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-4xl max-h-[90vh] rounded-3xl bg-white border border-[#E2E8F0] flex flex-col overflow-hidden shadow-[0_20px_50px_rgba(15,23,42,0.18)]"
            >
              {/* Modal Header */}
              <div className="p-4 bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-xl bg-indigo-100 border border-indigo-200 flex items-center justify-center text-indigo-700">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-[#0F172A]">Bulk Gift CSV Upload Engine</h3>
                    <p className="text-[10px] text-[#64748B]">
                      Import multiple gifts at once with multi-select categories, prices &amp; MP4/GIF animation URLs
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsCsvModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Content */}
              <div className="p-4 overflow-y-auto space-y-4">
                {/* Action Bar: Download Sample, Load Sample, File Upload */}
                <div className="flex items-center justify-between flex-wrap gap-2 p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={handleDownloadSampleCsv}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 text-[#0F172A] border border-[#E2E8F0] text-xs font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Download Sample CSV</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleLoadSampleCsvTemplate}
                      className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Load Sample Template</span>
                    </button>
                  </div>

                  <div>
                    <input
                      type="file"
                      ref={csvFileInputRef}
                      accept=".csv,text/csv"
                      onChange={handleCsvFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => csvFileInputRef.current?.click()}
                      className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-sm"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload .CSV File</span>
                    </button>
                  </div>
                </div>

                {/* CSV Raw Text Input */}
                <div>
                  <div className="flex items-center justify-between mb-1 text-xs font-bold text-[#0F172A]">
                    <span>Paste or Edit CSV Content (name,categories,coinPrice,diamondPrice,animationUrl...)</span>
                    <span className="text-[10px] text-[#64748B] font-normal">Semicolon ; or comma for categories</span>
                  </div>
                  <textarea
                    rows={5}
                    value={csvRawText}
                    onChange={(e) => setCsvRawText(e.target.value)}
                    placeholder="name,categories,coinPrice,diamondPrice,animationUrl,thumbnailUrl,description,icon,vipRequirement..."
                    className="w-full p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] font-mono text-[11px] text-[#0F172A] focus:outline-none focus:border-indigo-500 leading-relaxed"
                  />
                </div>

                {/* Parsed Gifts Validation Preview */}
                {(() => {
                  const parsed = parseCsvText(csvRawText);
                  const validCount = parsed.filter((i) => i.isValid).length;
                  const invalidCount = parsed.filter((i) => !i.isValid).length;

                  if (parsed.length === 0) {
                    return (
                      <div className="p-6 rounded-2xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] text-center text-xs text-[#64748B]">
                        Paste CSV text above or click &quot;Load Sample Template&quot; to preview and bulk import gifts.
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <div className="flex items-center space-x-2">
                          <span className="text-[#0F172A] tabular-nums">Preview Parsed Gifts ({parsed.length})</span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] border border-emerald-200 tabular-nums">
                            {validCount} Valid
                          </span>
                          {invalidCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] border border-rose-200 tabular-nums">
                              {invalidCount} Errors
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Table */}
                      <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden max-h-60 overflow-y-auto">
                        <table className="w-full text-left text-[11px]">
                          <thead className="bg-[#F8FAFC] text-[#475569] text-[10px] uppercase font-bold sticky top-0 border-b border-[#E2E8F0]">
                            <tr>
                              <th className="p-2.5">Media</th>
                              <th className="p-2.5">Name</th>
                              <th className="p-2.5">Categories</th>
                              <th className="p-2.5">Diamond Price</th>
                              <th className="p-2.5">Diamonds</th>
                              <th className="p-2.5">Animation URL</th>
                              <th className="p-2.5">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0]">
                            {parsed.map((item, idx) => (
                              <tr key={idx} className="hover:bg-[#F8FAFC] transition">
                                <td className="p-2">
                                  <div className="w-8 h-8 rounded-lg bg-slate-900 overflow-hidden flex items-center justify-center border border-[#E2E8F0]">
                                    {item.animationUrl.includes('.mp4') || item.animationUrl.includes('.webm') ? (
                                      <video
                                        src={item.animationUrl}
                                        autoPlay
                                        loop
                                        muted
                                        playsInline
                                        className="w-full h-full object-cover"
                                      />
                                    ) : item.thumbnailUrl &&
                                      (item.thumbnailUrl.startsWith('http') ||
                                        item.thumbnailUrl.startsWith('data:') ||
                                        item.thumbnailUrl.startsWith('blob:') ||
                                        item.thumbnailUrl.startsWith('/')) ? (
                                      <img
                                        src={item.thumbnailUrl}
                                        alt={item.name}
                                        className="w-full h-full object-cover"
                                        referrerPolicy="no-referrer"
                                      />
                                    ) : (
                                      <span className="text-base">{item.icon || '🎁'}</span>
                                    )}
                                  </div>
                                </td>
                                <td className="p-2 font-bold text-[#0F172A] max-w-[120px] truncate">
                                  {item.name}
                                </td>
                                <td className="p-2">
                                  <div className="flex flex-wrap gap-1 max-w-[140px]">
                                    {item.categories.map((c, cIdx) => (
                                      <span
                                        key={cIdx}
                                        className="px-1.5 py-0.2 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold"
                                      >
                                        {c}
                                      </span>
                                    ))}
                                  </div>
                                </td>
                                <td className="p-2 font-mono font-bold text-amber-700 tabular-nums">
                                  💎 {item.coinPrice.toLocaleString()}
                                </td>
                                <td className="p-2 font-mono font-bold text-cyan-700 tabular-nums">
                                  💎 {item.diamondPrice.toLocaleString()}
                                </td>
                                <td className="p-2 max-w-[150px] truncate text-[#64748B] font-mono text-[9px]">
                                  {item.animationUrl}
                                </td>
                                <td className="p-2">
                                  {item.isValid ? (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[9px] font-black border border-emerald-200 flex items-center gap-1 w-fit">
                                      <CheckCircle2 className="w-2.5 h-2.5" /> Ready
                                    </span>
                                  ) : (
                                    <span
                                      className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[9px] font-bold border border-rose-200 flex items-center gap-1 w-fit"
                                      title={item.error}
                                    >
                                      <AlertTriangle className="w-2.5 h-2.5" /> {item.error}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Import Progress Bar */}
                      {isImportingCsv && (
                        <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                          <div className="flex items-center justify-between text-xs text-[#0F172A] font-bold tabular-nums">
                            <span>Importing gifts to catalog...</span>
                            <span>{csvImportProgress}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] transition-all duration-300"
                              style={{ width: `${csvImportProgress}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Import CTA Button */}
                      <button
                        type="button"
                        onClick={() => handleBulkImportCsvGifts(parsed)}
                        disabled={isImportingCsv || validCount === 0}
                        className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-sm font-black tracking-wide shadow-md shadow-indigo-500/20 flex items-center justify-center space-x-2 transition active:scale-[0.98] cursor-pointer disabled:opacity-50 tabular-nums"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {isImportingCsv
                            ? `Importing (${csvImportProgress}%)...`
                            : `Import All ${validCount} Valid Gifts to Live Catalog`}
                        </span>
                      </button>
                    </div>
                  );
                })()}
              </div>

              {/* Modal Footer */}
              <div className="p-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsCsvModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ADVANCED FRAME STUDIO MODAL */}
      {isAdvancedModalOpen && (
        <FrameEditorModal
          isOpen={isAdvancedModalOpen}
          onClose={() => setIsAdvancedModalOpen(false)}
          onPublishSuccess={(publishedFrame) => {
            if (publishedFrame.icon || publishedFrame.customIconUrl) {
              setFramePngUrl(publishedFrame.customIconUrl || publishedFrame.icon);
              setFrameName(publishedFrame.name);
              const isGif = publishedFrame.icon?.includes('.gif') || publishedFrame.customIconUrl?.includes('.gif') || publishedFrame.isGif;
              setUploadedFileType(isGif ? 'gif' : 'png');
            }
            setIsAdvancedModalOpen(false);
          }}
        />
      )}

      {/* IN-APP CONFIRMATION DIALOG */}
      {confirmDialog && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-3xl bg-white border border-rose-200 p-5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] space-y-4">
            <div className="flex items-center space-x-2.5 text-rose-600">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-black text-[#0F172A]">{confirmDialog.title}</h3>
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">{confirmDialog.message}</p>
            <div className="flex items-center justify-end space-x-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] text-xs font-bold text-[#475569] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  await action();
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-black text-white shadow-sm cursor-pointer"
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
