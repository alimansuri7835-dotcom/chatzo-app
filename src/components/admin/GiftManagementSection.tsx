import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { ManagedGift, GiftEffectType, User, GiftAsset } from '../../types';
import {
  subscribeToGifts,
  createGiftInFirestore,
  updateGiftInFirestore,
  deleteGiftInFirestore,
  saveGiftAssetInFirestore,
  checkIsUserAdmin,
  DEFAULT_GIFT_CATEGORIES,
} from '../../services/giftService';
import { soundEngine } from '../../utils/soundEffects';
import { GiftPreviewModal } from './GiftPreviewModal';
import {
  UniversalGiftPlayer,
  detectGiftFormat,
  SupportedGiftFormat,
} from '../common/UniversalGiftPlayer';
import { StagedMediaGrid, StagedMediaFile } from './StagedMediaGrid';
import { makePosterSvgDataUri } from '../../utils/freshPlaceholders';
import {
  Gift,
  Plus,
  Edit2,
  Trash2,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Eye,
  Check,
  X,
  Upload,
  Film,
  Image as ImageIcon,
  Music,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Copy,
  Layers,
  Clock,
  Gem,
  ShieldCheck,
  Square,
  SquareCheck,
  RefreshCw,
  FolderPlus,
  Radio,
  Maximize2,
  FileVideo,
  FileAudio,
  Smile,
  Shuffle,
  Zap,
} from 'lucide-react';

const POPULAR_GIFT_ICONS = [
  { icon: '🚁', label: 'Helicopter' },
  { icon: '🏎️', label: 'Supercar' },
  { icon: '👑', label: 'Crown' },
  { icon: '💎', label: 'Diamond' },
  { icon: '🌹', label: 'Rose' },
  { icon: '💖', label: 'Heart' },
  { icon: '🚀', label: 'Rocket' },
  { icon: '🦁', label: 'Lion' },
  { icon: '🏰', label: 'Palace' },
  { icon: '💍', label: 'Ring' },
  { icon: '🏆', label: 'Trophy' },
  { icon: '🎆', label: 'Fireworks' },
  { icon: '🪔', label: 'Diya' },
  { icon: '🍾', label: 'Champagne' },
  { icon: '🦄', label: 'Pegasus' },
  { icon: '🐉', label: 'Dragon' },
  { icon: '✨', label: 'Sparkle' },
  { icon: '🌾', label: 'Wheat' },
  { icon: '🎸', label: 'Guitar' },
  { icon: '🪐', label: 'Planet' },
  { icon: '⚡', label: 'Lightning' },
  { icon: '🎁', label: 'Gift Box' },
  { icon: '🌸', label: 'Sakura' },
  { icon: '🧸', label: 'Teddy' },
  { icon: '🔥', label: 'Fire' },
  { icon: '🌟', label: 'Gold Star' },
  { icon: '🥂', label: 'Cheers' },
  { icon: '🎯', label: 'Target' },
];

const PRESET_GALLERY_ICONS = [
  { name: 'Sky Helicopter', icon: '🚁', url: makePosterSvgDataUri('Sky Helicopter', '#38BDF8', '#6366F1', '#FDE047') },
  { name: 'Supercar', icon: '🏎️', url: makePosterSvgDataUri('Supercar', '#F97316', '#EC4899', '#FDE047') },
  { name: 'Royal Crown', icon: '👑', url: makePosterSvgDataUri('Royal Crown', '#F59E0B', '#8B5CF6', '#FEF08A') },
  { name: 'Crystal Diamond', icon: '💎', url: makePosterSvgDataUri('Crystal Diamond', '#06B6D4', '#6366F1', '#BAE6FD') },
  { name: 'Red Rose', icon: '🌹', url: makePosterSvgDataUri('Red Rose', '#F43F5E', '#EC4899', '#FECDD3') },
  { name: 'Golden Palace', icon: '🏰', url: makePosterSvgDataUri('Golden Palace', '#D97706', '#6366F1', '#FDE68A') },
  { name: 'Space Rocket', icon: '🚀', url: makePosterSvgDataUri('Space Rocket', '#4F46E5', '#8B5CF6', '#38BDF8') },
  { name: 'Golden Lion', icon: '🦁', url: makePosterSvgDataUri('Golden Lion', '#F59E0B', '#EA580C', '#FEF08A') },
  { name: 'Diamond Ring', icon: '💍', url: makePosterSvgDataUri('Diamond Ring', '#38BDF8', '#A855F7', '#FBCFE8') },
  { name: 'Gold Trophy', icon: '🏆', url: makePosterSvgDataUri('Gold Trophy', '#EAB308', '#F97316', '#FEF9C3') },
  { name: 'Fireworks', icon: '🎆', url: makePosterSvgDataUri('Fireworks', '#6366F1', '#EC4899', '#FDE047') },
  { name: 'Golden Champagne', icon: '🍾', url: makePosterSvgDataUri('Champagne', '#F59E0B', '#10B981', '#FEF08A') },
];

interface GiftManagementSectionProps {
  onGiftUpdated?: () => void;
}

export const GiftManagementSection: React.FC<GiftManagementSectionProps> = ({ onGiftUpdated }) => {
  const {
    user,
    showToast,
    liveGifts,
    previewGift,
    clearAllGiftsFromSendGifting,
    createGift,
    updateGift,
  } = useApp();

  // Admin access validation
  const isAdmin = checkIsUserAdmin(user);

  // Catalog state
  const [giftsList, setGiftsList] = useState<ManagedGift[]>(liveGifts || []);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('All');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');

  // Modal / Form state
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingGift, setEditingGift] = useState<ManagedGift | null>(null);
  const [deleteConfirmGift, setDeleteConfirmGift] = useState<ManagedGift | null>(null);
  const [showClearAllAdminModal, setShowClearAllAdminModal] = useState(false);
  const [isClearingAllAdmin, setIsClearingAllAdmin] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirmClearAllAdmin = async () => {
    setIsClearingAllAdmin(true);
    soundEngine.playSuccess();
    await clearAllGiftsFromSendGifting();
    setGiftsList([]);
    setIsClearingAllAdmin(false);
    setShowClearAllAdminModal(false);
    showToast('🗑️ All gifts removed from Send Gifting successfully!', 'success');
  };

  // Form Fields
  const [formId, setFormId] = useState('');
  const [formName, setFormName] = useState('');
  const [formIcon, setFormIcon] = useState('🎁');
  const [formIconMode, setFormIconMode] = useState<'gallery' | 'emoji'>('gallery');
  const [formCoinPrice, setFormCoinPrice] = useState<number>(60000);
  const [formCategory, setFormCategory] = useState('Classic');
  const [formSortOrder, setFormSortOrder] = useState<number>(1);
  const [formIsActive, setFormIsActive] = useState<boolean>(true);
  const [formIsNew, setFormIsNew] = useState<boolean>(true);

  // Media Assets (SVGA, VAP, MP4, PAG, JSON, WEBP, MOV, GIF, Image, Audio)
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formGifUrl, setFormGifUrl] = useState('');
  const [formWebpUrl, setFormWebpUrl] = useState('');
  const [formSvgaUrl, setFormSvgaUrl] = useState('');
  const [formVideoUrl, setFormVideoUrl] = useState('');
  const [formVapUrl, setFormVapUrl] = useState('');
  const [formPagUrl, setFormPagUrl] = useState('');
  const [formJsonUrl, setFormJsonUrl] = useState('');
  const [formMovUrl, setFormMovUrl] = useState('');
  const [formAudioUrl, setFormAudioUrl] = useState('');
  const [formUseMp4Audio, setFormUseMp4Audio] = useState<boolean>(true);
  const [formAllowSeparateAudio, setFormAllowSeparateAudio] = useState<boolean>(true);
  const [formAssetType, setFormAssetType] = useState<
    'svga' | 'vap' | 'video' | 'pag' | 'json' | 'webp' | 'mov' | 'gif' | 'image'
  >('video');
  const [formRemoveBlackBg, setFormRemoveBlackBg] = useState<boolean>(true);

  // Staged multi-file selection & live thumbnail previews state
  const [stagedMediaFiles, setStagedMediaFiles] = useState<StagedMediaFile[]>([]);
  const [isCommittingStaged, setIsCommittingStaged] = useState<boolean>(false);

  // Effect Type & Display Position
  const [formEffectType, setFormEffectType] = useState<GiftEffectType>('MP4 Full-Screen Animation');
  const [formPosition, setFormPosition] = useState<string>('full_screen');
  const [formCustomX, setFormCustomX] = useState<number>(50);
  const [formCustomY, setFormCustomY] = useState<number>(50);

  // Settings
  const [formDuration, setFormDuration] = useState<number>(8);
  const [formSoundEnabled, setFormSoundEnabled] = useState<boolean>(true);
  const [formVolume, setFormVolume] = useState<number>(80);
  const [formLoop, setFormLoop] = useState<boolean>(false);
  const [formFullScreen, setFormFullScreen] = useState<boolean>(true);

  // Per-gift video display controls (Scale, Edge Fade, Blend Mode, Fade Timing)
  const [formVideoScale, setFormVideoScale] = useState<number>(100);
  const [formEdgeFade, setFormEdgeFade] = useState<number>(50);
  const [formBlendMode, setFormBlendMode] = useState<'normal' | 'screen' | 'lighten'>('screen');
  const [formFadeInDuration, setFormFadeInDuration] = useState<number>(300);
  const [formFadeOutDuration, setFormFadeOutDuration] = useState<number>(600);
  const [activeStudioTab, setActiveStudioTab] = useState<
    'Gift' | 'Entry' | 'Frame' | 'Chat Bubble' | 'Sound Wave' | 'Medal' | 'Profile Card' | 'Badge' | 'Banner'
  >('Gift');
  const [studioUploadMode, setStudioUploadMode] = useState<'video' | 'url'>('video');
  const [formGiftWallMinCoins, setFormGiftWallMinCoins] = useState<number>(1000);

  // Test Modal
  const [testModalGift, setTestModalGift] = useState<ManagedGift | null>(null);
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);

  // Fast sample presets
  const [activePresetIndex, setActivePresetIndex] = useState<number | null>(null);

  // File upload refs (Supports SVGA, VAP, MP4, PAG, JSON, WEBP, MOV)
  const universalGalleryInputRef = useRef<HTMLInputElement>(null);
  const vapInputRef = useRef<HTMLInputElement>(null);
  const pagInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const movInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const iconFileInputRef = useRef<HTMLInputElement>(null);
  const gifInputRef = useRef<HTMLInputElement>(null);
  const webpInputRef = useRef<HTMLInputElement>(null);
  const svgaInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  // Sync gifts from Firestore & Context
  useEffect(() => {
    const unsubscribe = subscribeToGifts((gifts) => {
      setGiftsList(gifts || []);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (liveGifts) {
      setGiftsList(liveGifts);
    }
  }, [liveGifts]);

  // Filter gifts
  const filteredGifts = giftsList.filter((g) => {
    if (g.deleted) return false;
    const matchesSearch =
      g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (g.category && g.category.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory =
      selectedCategoryFilter === 'All' ||
      (g.category && g.category.toLowerCase() === selectedCategoryFilter.toLowerCase());

    const isActive = g.isActive ?? g.active !== false;
    const matchesStatus =
      selectedStatusFilter === 'All' ||
      (selectedStatusFilter === 'Active' && isActive) ||
      (selectedStatusFilter === 'Inactive' && !isActive);

    return matchesSearch && matchesCategory && matchesStatus;
  });

  // Unique categories
  const categoriesList = Array.from(
    new Set([
      'All',
      'Classic',
      'Activity',
      'Interaction',
      'Intimate',
      'Chatzo Official Gifts',
      'Luxury',
      'Popular',
      ...giftsList.map((g) => g.category || 'Classic'),
    ])
  );

  // Open Add New Gift
  const handleAddNewGift = () => {
    soundEngine.playClick();
    const timestamp = Date.now().toString(36);
    setEditingGift(null);
    setFormId(`gift-${timestamp}`);
    setFormName('Racing Car');
    setFormIcon('🏎️');
    setFormCoinPrice(60000);
    setFormCategory('Classic');
    setFormSortOrder(giftsList.length + 1);
    setFormIsActive(true);
    setFormIsNew(true);

    // Default sample media for immediate testing
    setFormImageUrl(makePosterSvgDataUri('Racing Car', '#F97316', '#EC4899', '#FDE047'));
    setFormGifUrl('');
    setFormWebpUrl('');
    setFormSvgaUrl('');
    setFormVapUrl('');
    setFormPagUrl('');
    setFormJsonUrl('');
    setFormMovUrl('');
    setFormVideoUrl('https://assets.mixkit.co/videos/preview/mixkit-abstract-fast-flight-through-golden-lines-and-rings-42618-large.mp4');
    setFormAudioUrl('https://assets.mixkit.co/active_storage/sfx/2874/2874-preview.mp3');
    setFormUseMp4Audio(true);
    setFormAllowSeparateAudio(true);
    setFormAssetType('video');
    setFormRemoveBlackBg(true);

    setFormEffectType('MP4 Full-Screen Animation');
    setFormPosition('full_screen');
    setFormCustomX(50);
    setFormCustomY(50);

    setFormDuration(8);
    setFormSoundEnabled(true);
    setFormVolume(85);
    setFormLoop(false);
    setFormFullScreen(true);
    setFormVideoScale(100);
    setFormEdgeFade(50);
    setFormBlendMode('screen');
    setFormFadeInDuration(300);
    setFormFadeOutDuration(600);
    setFormGiftWallMinCoins(1000);
    setActiveStudioTab('Gift');
    setStagedMediaFiles([]);

    setIsEditorOpen(true);
  };

  // Open Edit Gift
  const handleEditGift = (gift: ManagedGift) => {
    soundEngine.playClick();
    setEditingGift(gift);
    setFormId(gift.id);
    setFormName(gift.name);
    setFormIcon(gift.icon || '🎁');
    setFormCoinPrice(gift.coinPrice || (gift.price ? gift.price * 10 : 1000));
    setFormCategory(gift.category || 'Classic');
    setFormSortOrder(gift.sortOrder ?? 1);
    setFormIsActive(gift.isActive ?? gift.active !== false);
    setFormIsNew(gift.isNew ?? false);

    setFormImageUrl(gift.imageUrl || gift.thumbnailUrl || '');
    setFormGifUrl(gift.gifUrl || '');
    setFormWebpUrl(gift.webpUrl || (gift.animationUrl && gift.animationUrl.includes('.webp') ? gift.animationUrl : ''));
    setFormSvgaUrl(gift.svgaUrl || (gift.animationUrl && gift.animationUrl.includes('.svga') ? gift.animationUrl : ''));
    setFormVapUrl(gift.vapUrl || (gift.animationUrl && gift.animationUrl.includes('.vap') ? gift.animationUrl : ''));
    setFormPagUrl(gift.pagUrl || (gift.animationUrl && gift.animationUrl.includes('.pag') ? gift.animationUrl : ''));
    setFormJsonUrl(gift.jsonUrl || (gift.animationUrl && gift.animationUrl.includes('.json') ? gift.animationUrl : ''));
    setFormMovUrl(gift.movUrl || (gift.animationUrl && gift.animationUrl.includes('.mov') ? gift.animationUrl : ''));
    setFormVideoUrl(gift.videoUrl || '');
    setFormAudioUrl(gift.audioUrl || gift.soundUrl || '');
    setFormUseMp4Audio(gift.useMp4Audio !== false);
    setFormAllowSeparateAudio(Boolean(gift.audioUrl || gift.soundUrl));
    setFormRemoveBlackBg(gift.removeBlackBg !== false && gift.transparentBg !== false);
    setFormVideoScale(gift.videoScale ?? 100);
    setFormEdgeFade(gift.edgeFade ?? 50);
    setFormBlendMode((gift.blendMode as any) || 'screen');
    setFormFadeInDuration(gift.fadeInDuration ?? 300);
    setFormFadeOutDuration(gift.fadeOutDuration ?? 600);
    setFormGiftWallMinCoins(gift.giftWallMinCoins ?? 1000);
    setActiveStudioTab('Gift');

    const detectedAssetType: any =
      gift.assetType ||
      (gift.svgaUrl
        ? 'svga'
        : gift.vapUrl
        ? 'vap'
        : gift.pagUrl
        ? 'pag'
        : gift.jsonUrl
        ? 'json'
        : gift.movUrl
        ? 'mov'
        : gift.videoUrl
        ? 'video'
        : gift.webpUrl
        ? 'webp'
        : gift.gifUrl
        ? 'gif'
        : 'image');
    setFormAssetType(detectedAssetType);

    setFormEffectType(
      gift.effectType ||
        (gift.svgaUrl
          ? 'SVGA Animation'
          : gift.vapUrl
          ? 'VAP Alpha Animation'
          : gift.pagUrl
          ? 'PAG Animation'
          : gift.jsonUrl
          ? 'JSON Lottie Animation'
          : gift.movUrl
          ? 'MOV Alpha Video Animation'
          : gift.videoUrl
          ? 'MP4 Full-Screen Animation'
          : gift.webpUrl
          ? 'WebP Animation'
          : 'GIF Animation')
    );
    setFormPosition(gift.position || (gift.fullScreenEffect ? 'full_screen' : 'center'));
    setFormCustomX(gift.customPositionX ?? 50);
    setFormCustomY(gift.customPositionY ?? 50);

    setFormDuration(gift.duration || gift.animationDuration || 5);
    setFormSoundEnabled(gift.soundEnabled !== false);
    setFormVolume(gift.volume ?? 80);
    setFormLoop(gift.loop ?? gift.loopEnabled ?? false);
    setFormFullScreen(gift.fullScreenEffect ?? (gift.position === 'full_screen'));

    // Populate existing active media as first staged item if present
    const existingActiveUrl =
      gift.animationUrl ||
      gift.svgaUrl ||
      gift.vapUrl ||
      gift.pagUrl ||
      gift.jsonUrl ||
      gift.movUrl ||
      gift.videoUrl ||
      gift.imageUrl;

    if (existingActiveUrl) {
      setStagedMediaFiles([
        {
          id: `existing-${gift.id}`,
          file: new File([], gift.name || 'Current Asset'),
          name: `${gift.name} (${detectedAssetType.toUpperCase()})`,
          format: detectedAssetType,
          previewUrl: existingActiveUrl,
          size: 0,
          sizeFormatted: 'Active File',
          isPrimary: true,
          uploadedAt: gift.createdAt || new Date().toISOString(),
        },
      ]);
    } else {
      setStagedMediaFiles([]);
    }

    setIsEditorOpen(true);
  };

  // Helper to sync selected media asset into form state
  const applyMediaToForm = (format: SupportedGiftFormat, url: string, fileName?: string) => {
    setFormAssetType(format as any);
    if (format === 'svga') {
      setFormSvgaUrl(url);
      setFormEffectType('SVGA Animation');
    } else if (format === 'vap') {
      setFormVapUrl(url);
      setFormVideoUrl(url);
      setFormEffectType('VAP Alpha Animation');
    } else if (format === 'pag') {
      setFormPagUrl(url);
      setFormEffectType('PAG Animation');
    } else if (format === 'json') {
      setFormJsonUrl(url);
      setFormEffectType('JSON Lottie Animation');
    } else if (format === 'webp') {
      setFormWebpUrl(url);
      setFormEffectType('WebP Animation');
    } else if (format === 'mov') {
      setFormMovUrl(url);
      setFormVideoUrl(url);
      setFormEffectType('MOV Alpha Video Animation');
    } else if (format === 'mp4') {
      setFormVideoUrl(url);
      setFormAssetType('video');
      setFormEffectType('MP4 Full-Screen Animation');
    } else if (format === 'gif') {
      setFormGifUrl(url);
      setFormEffectType('GIF Animation');
    } else if (format === 'image') {
      setFormImageUrl(url);
      setFormIcon(url);
    }

    if (fileName) {
      const cleanName = fileName.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
      if (!formName.trim() || formName === 'New Gift') {
        setFormName(cleanName.charAt(0).toUpperCase() + cleanName.slice(1));
      }
      if (!formId.trim() || formId.startsWith('gift-')) {
        setFormId(cleanName.toLowerCase().replace(/[^a-z0-9_-]/g, '_'));
      }
    }

    if (formIcon === '🎁') {
      if (format === 'svga') setFormIcon('✨');
      else if (format === 'vap') setFormIcon('⚡');
      else if (format === 'pag') setFormIcon('💫');
      else if (format === 'json') setFormIcon('🔮');
      else if (format === 'mov' || format === 'mp4') setFormIcon('🎬');
      else if (format === 'webp' || format === 'image') setFormIcon(url);
    }
  };

  // Switch primary staged animation
  const handleSelectPrimaryMedia = (fileId: string) => {
    setStagedMediaFiles((prev) => {
      const updated = prev.map((f) => ({
        ...f,
        isPrimary: f.id === fileId,
      }));
      const chosen = updated.find((f) => f.id === fileId);
      if (chosen) {
        applyMediaToForm(chosen.format, chosen.previewUrl, chosen.name);
        soundEngine.playSuccess();
        showToast(`★ Set "${chosen.name}" [${chosen.format.toUpperCase()}] as primary animation!`, 'success');
      }
      return updated;
    });
  };

  // Remove individual staged file
  const handleRemoveStagedFile = (fileId: string) => {
    setStagedMediaFiles((prev) => {
      const remaining = prev.filter((f) => f.id !== fileId);
      if (remaining.length > 0 && !remaining.some((f) => f.isPrimary)) {
        remaining[0].isPrimary = true;
        applyMediaToForm(remaining[0].format, remaining[0].previewUrl, remaining[0].name);
      }
      return remaining;
    });
    soundEngine.playClick();
    showToast('Removed file from staged queue.', 'info');
  };

  // Clear all staged files
  const handleClearAllStagedFiles = () => {
    setStagedMediaFiles([]);
    soundEngine.playClick();
    showToast('Cleared all staged media files.', 'info');
  };

  // Set file as gift icon
  const handleSetAsIcon = (staged: StagedMediaFile) => {
    setFormIcon(staged.previewUrl);
    setFormImageUrl(staged.previewUrl);
    soundEngine.playSuccess();
    showToast(`Set "${staged.name}" as gift icon!`, 'success');
  };

  // Commit all staged files to Firestore
  const handleCommitStagedSelection = () => {
    if (stagedMediaFiles.length === 0) return;
    setIsCommittingStaged(true);
    try {
      stagedMediaFiles.forEach((staged) => {
        const assetItem: GiftAsset = {
          id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          giftId: formId || 'draft-gift',
          name: staged.name,
          type: staged.format,
          url: staged.previewUrl,
          size: staged.size,
          uploadedAt: new Date().toISOString(),
          uploadedBy: user?.email || user?.name || 'Admin',
        };
        saveGiftAssetInFirestore(assetItem);
      });
      soundEngine.playSuccess();
      showToast(`✅ Successfully committed ${stagedMediaFiles.length} staged media files!`, 'success');
    } finally {
      setIsCommittingStaged(false);
    }
  };

  // Universal Gallery Upload Handler: Multi-File Selection (SVGA, VAP, MP4, PAG, JSON, WEBP, MOV)
  const handleUniversalGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    soundEngine.playClick();
    const filesArray = Array.from(files);

    const readFilePromise = (file: File): Promise<StagedMediaFile> => {
      return new Promise((resolve) => {
        const ext = file.name.split('.').pop()?.toLowerCase() || '';
        let detectedType: SupportedGiftFormat = detectGiftFormat(file.name);
        if (ext === 'svga') detectedType = 'svga';
        else if (ext === 'vap') detectedType = 'vap';
        else if (ext === 'pag') detectedType = 'pag';
        else if (ext === 'json') detectedType = 'json';
        else if (ext === 'webp') detectedType = 'webp';
        else if (ext === 'mov') detectedType = 'mov';
        else if (ext === 'mp4' || ext === 'webm' || ext === 'm4v') detectedType = 'mp4';
        else if (ext === 'gif') detectedType = 'gif';
        else if (['png', 'jpg', 'jpeg', 'svg', 'avif'].includes(ext)) detectedType = 'image';

        const sizeFormatted =
          file.size > 1024 * 1024
            ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
            : `${(file.size / 1024).toFixed(1)} KB`;

        const reader = new FileReader();
        reader.onload = (event) => {
          const result = (event.target?.result as string) || '';
          resolve({
            id: `staged-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            file,
            name: file.name,
            format: detectedType,
            previewUrl: result,
            size: file.size,
            sizeFormatted,
            isPrimary: false,
            uploadedAt: new Date().toISOString(),
          });
        };

        if (ext === 'json') {
          reader.readAsText(file);
        } else {
          reader.readAsDataURL(file);
        }
      });
    };

    const newStagedList = await Promise.all(filesArray.map(readFilePromise));

    setStagedMediaFiles((prev) => {
      const hasExistingPrimary = prev.some((p) => p.isPrimary);
      const combined = [...prev, ...newStagedList];
      if (!hasExistingPrimary && combined.length > 0) {
        combined[0].isPrimary = true;
      }
      return combined;
    });

    // Make the first of new items or first item active in form
    const primaryCandidate = newStagedList[0];
    if (primaryCandidate) {
      applyMediaToForm(primaryCandidate.format, primaryCandidate.previewUrl, primaryCandidate.name);
    }

    soundEngine.playSuccess();
    showToast(
      `🎉 ${filesArray.length} ${filesArray.length === 1 ? 'file' : 'files'} selected! Preview grid generated.`,
      'success'
    );
    e.target.value = '';
  };

  // Specific file upload helper for explicit individual buttons
  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    type: 'svga' | 'vap' | 'video' | 'pag' | 'json' | 'webp' | 'mov' | 'gif' | 'image' | 'audio'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    soundEngine.playClick();
    const ext = file.name.split('.').pop()?.toLowerCase();

    // Validation
    if (type === 'svga' && ext !== 'svga') {
      showToast('⚠️ Invalid file format! Please upload a valid .svga animation file.', 'error');
      return;
    }
    if (type === 'vap' && ext !== 'vap' && ext !== 'mp4') {
      showToast('⚠️ Invalid format! Please upload a .vap or alpha MP4 animation file.', 'error');
      return;
    }
    if (type === 'pag' && ext !== 'pag') {
      showToast('⚠️ Invalid format! Please upload a valid .pag animation file.', 'error');
      return;
    }
    if (type === 'json' && ext !== 'json') {
      showToast('⚠️ Invalid format! Please upload a valid Lottie .json file.', 'error');
      return;
    }
    if (type === 'mov' && ext !== 'mov') {
      showToast('⚠️ Invalid format! Please upload a valid .mov QuickTime video file.', 'error');
      return;
    }
    if (type === 'video' && !['mp4', 'webm', 'mov'].includes(ext || '')) {
      showToast('⚠️ Invalid video format! Please upload an MP4, WebM or MOV video.', 'error');
      return;
    }
    if (type === 'gif' && ext !== 'gif') {
      showToast('⚠️ Invalid file format! Please upload an animated .gif file.', 'error');
      return;
    }
    if (type === 'webp' && ext !== 'webp') {
      showToast('⚠️ Invalid file format! Please upload a .webp animation or image file.', 'error');
      return;
    }
    if (type === 'audio' && !['mp3', 'wav', 'aac', 'ogg', 'm4a'].includes(ext || '')) {
      showToast('⚠️ Invalid audio format! Please upload an MP3, WAV or AAC audio file.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (!result) return;

      if (type === 'svga') {
        setFormSvgaUrl(result);
        setFormAssetType('svga');
        setFormEffectType('SVGA Animation');
      } else if (type === 'vap') {
        setFormVapUrl(result);
        setFormVideoUrl(result);
        setFormAssetType('vap');
        setFormEffectType('VAP Alpha Animation');
      } else if (type === 'pag') {
        setFormPagUrl(result);
        setFormAssetType('pag');
        setFormEffectType('PAG Animation');
      } else if (type === 'json') {
        setFormJsonUrl(result);
        setFormAssetType('json');
        setFormEffectType('JSON Lottie Animation');
      } else if (type === 'mov') {
        setFormMovUrl(result);
        setFormVideoUrl(result);
        setFormAssetType('mov');
        setFormEffectType('MOV Alpha Video Animation');
      } else if (type === 'video') {
        setFormVideoUrl(result);
        setFormAssetType('video');
        setFormEffectType('MP4 Full-Screen Animation');
      } else if (type === 'webp') {
        setFormWebpUrl(result);
        setFormAssetType('webp');
        setFormEffectType('WebP Animation');
      } else if (type === 'gif') {
        setFormGifUrl(result);
        setFormAssetType('gif');
        setFormEffectType('GIF Animation');
      } else if (type === 'image') {
        setFormImageUrl(result);
      } else if (type === 'audio') {
        setFormAudioUrl(result);
      }

      // Auto record asset into gift_assets
      const assetItem: GiftAsset = {
        id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        giftId: formId,
        name: file.name,
        type,
        url: result,
        size: file.size,
        uploadedAt: new Date().toISOString(),
        uploadedBy: user.email || user.name,
      };
      saveGiftAssetInFirestore(assetItem);
      showToast(`✅ Uploaded ${file.name} successfully! [${type.toUpperCase()}]`, 'success');
    };

    if (type === 'json') {
      reader.readAsText(file);
    } else {
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  // Upload Icon directly from Device Gallery (Also accepts SVGA, VAP, MP4, PAG, JSON, WEBP, MOV)
  const handleIconFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    soundEngine.playClick();
    const ext = file.name.split('.').pop()?.toLowerCase() || '';

    // If it's an animation file, route to universal gallery upload so both icon and animation are set!
    if (['svga', 'vap', 'mp4', 'pag', 'json', 'mov'].includes(ext)) {
      handleUniversalGalleryUpload(e);
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setFormIcon(dataUrl);
        if (!formImageUrl) {
          setFormImageUrl(dataUrl);
        }
        if (ext === 'webp') {
          setFormWebpUrl(dataUrl);
        }
        soundEngine.playSuccess();
        showToast(`🎉 Gallery icon "${file.name}" added successfully!`, 'success');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Build current draft gift for testing or saving
  const buildCurrentDraft = (): ManagedGift => {
    const price = Math.max(1, Math.round(formCoinPrice / 10));
    const safeId = (formId.trim() || `gift-${Date.now().toString(36)}`)
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_');

    // Consolidated primary animation URL across all 7 formats
    const activeAnimationUrl =
      formSvgaUrl ||
      formVapUrl ||
      formPagUrl ||
      formJsonUrl ||
      formMovUrl ||
      formVideoUrl ||
      formWebpUrl ||
      formGifUrl ||
      formImageUrl;

    return {
      id: safeId,
      name: formName.trim() || 'Custom Gift',
      category: formCategory.trim() || 'Classic',
      categories: [formCategory.trim() || 'Classic'],
      coinPrice: Number(formCoinPrice) || 60000,
      price,
      diamondPrice: price,
      imageUrl: formImageUrl,
      gifUrl: formGifUrl,
      webpUrl: formWebpUrl,
      svgaUrl: formSvgaUrl,
      vapUrl: formVapUrl,
      pagUrl: formPagUrl,
      jsonUrl: formJsonUrl,
      movUrl: formMovUrl,
      videoUrl: formVideoUrl || formMovUrl || formVapUrl,
      audioUrl: formAudioUrl,
      soundUrl: formAudioUrl,
      assetType: formAssetType,
      effectType: formEffectType,
      position: formPosition,
      customPositionX: formCustomX,
      customPositionY: formCustomY,
      duration: Number(formDuration) || 5,
      animationDuration: Number(formDuration) || 5,
      volume: Number(formVolume) || 80,
      loop: formLoop,
      loopEnabled: formLoop,
      useMp4Audio: formUseMp4Audio,
      soundEnabled: formSoundEnabled,
      fullScreenEffect: formFullScreen || formPosition === 'full_screen',
      removeBlackBg: formRemoveBlackBg,
      transparentBg: formRemoveBlackBg,
      blendMode: formBlendMode || (formRemoveBlackBg ? 'screen' : 'normal'),
      videoScale: Number(formVideoScale) || 100,
      edgeFade: Number(formEdgeFade) || 50,
      fadeInDuration: Number(formFadeInDuration) || 300,
      fadeOutDuration: Number(formFadeOutDuration) || 600,
      giftWallMinCoins: Number(formGiftWallMinCoins) || 1000,
      showOnGiftWall: true,
      isActive: formIsActive,
      active: formIsActive,
      sortOrder: Number(formSortOrder) || 1,
      isNew: formIsNew,
      badge: formIsNew ? '🔥 NEW' : '',
      thumbnailUrl:
        formImageUrl ||
        formGifUrl ||
        formWebpUrl ||
        formIcon ||
        (formVideoUrl ? formVideoUrl : formSvgaUrl || ''),
      animationUrl: activeAnimationUrl,
      animationType: 'sparkle',
      icon: formIcon.trim() || '🎁',
      currency: 'Diamonds',
      createdAt: editingGift?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: editingGift?.createdBy || user?.email || user?.name || 'Admin',
    };
  };

  // Test Gift Button
  const handleTestGift = (giftToTest?: ManagedGift) => {
    soundEngine.playClick();
    const draft = giftToTest || buildCurrentDraft();
    setTestModalGift(draft);
    setIsTestModalOpen(true);
  };

  // Save Gift
  const handleSaveGift = async () => {
    if (!formName.trim()) {
      showToast('Please enter a Gift Name!', 'error');
      return;
    }
    if (!formId.trim()) {
      showToast('Please enter a unique Gift ID!', 'error');
      return;
    }

    setIsSubmitting(true);
    soundEngine.playSuccess();

    try {
      const draft = buildCurrentDraft();
      let savedGift: ManagedGift = draft;

      if (editingGift) {
        const res = await updateGift(draft.id, draft);
        if (res.gift) savedGift = res.gift;
        showToast(`✅ Gift "${draft.name}" updated successfully! Available in Send Gift now.`, 'success');
      } else {
        const res = await createGift(draft);
        if (res.gift) savedGift = res.gift;
        showToast(`✅ Gift "${draft.name}" created! Available in Send Gift now.`, 'success');
      }

      // Optimistically update local giftsList so user sees it right away
      setGiftsList((prev) => {
        const remaining = prev.filter((g) => g.id !== savedGift.id);
        return [savedGift, ...remaining];
      });

      // Broadcast update
      window.dispatchEvent(new CustomEvent('chatzo-gifts-updated', { detail: savedGift }));
      if (onGiftUpdated) onGiftUpdated();

      setIsEditorOpen(false);
      setEditingGift(null);
    } catch (err: any) {
      showToast(`Error saving gift: ${err.message || 'Check network connection'}`, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Quick Toggle Active Status
  const handleToggleActive = async (gift: ManagedGift) => {
    soundEngine.playClick();
    const currentActive = gift.isActive ?? gift.active !== false;
    const newActive = !currentActive;

    await updateGiftInFirestore(gift.id, { isActive: newActive, active: newActive }, user);
    showToast(`Gift "${gift.name}" is now ${newActive ? 'ACTIVE' : 'INACTIVE'}!`, 'info');
    window.dispatchEvent(new CustomEvent('chatzo-gifts-updated'));
  };

  // Delete Gift
  const handleDeleteGift = async () => {
    if (!deleteConfirmGift) return;
    soundEngine.playSuccess();
    const giftName = deleteConfirmGift.name;
    await deleteGiftInFirestore(deleteConfirmGift.id, true);
    setDeleteConfirmGift(null);
    showToast(`🗑️ Gift "${giftName}" deleted!`, 'success');
    window.dispatchEvent(new CustomEvent('chatzo-gifts-updated'));
  };

  if (!isAdmin) {
    return (
      <div className="p-8 rounded-3xl bg-rose-50 border-2 border-rose-200 text-center max-w-lg mx-auto my-12 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
        <AlertCircle className="w-12 h-12 text-rose-600 mx-auto mb-3" />
        <h3 className="text-xl font-black text-[#0F172A]">Access Denied</h3>
        <p className="text-sm text-rose-700 mt-2">
          Only authorized Chatzo administrators can access Gift Management.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 animate-in fade-in">
      {/* 1. Header with Add Gift Studio & Upload Action Buttons */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-indigo-950 via-purple-950 to-slate-950 border border-indigo-500/30 shadow-[0_10px_35px_rgba(15,23,42,0.25)] flex flex-col md:flex-row items-start md:items-center justify-between gap-5 text-white">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center text-white shadow-lg font-black">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-black tracking-tight text-white">
                Add Gift Studio
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[10px] font-black uppercase tracking-wider">
                Super Admin • ID 78350001
              </span>
            </div>
            <p className="text-xs text-indigo-200 mt-0.5">
              Create, configure &amp; test cloud URL-driven live assets (MP4, SVGA, GIF, PNG) instantly.
            </p>
          </div>
        </div>

        {/* Upload Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          {giftsList.length > 0 && (
            <button
              onClick={() => setShowClearAllAdminModal(true)}
              className="px-3.5 py-2.5 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 font-black text-xs tracking-wide shadow-xs transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
              title="Clear all gifts"
            >
              <Trash2 className="w-4 h-4 text-rose-400" />
              <span>Clear All</span>
            </button>
          )}

          <button
            onClick={() => {
              setStudioUploadMode('video');
              handleAddNewGift();
            }}
            className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:brightness-110 text-white font-black text-xs tracking-wide shadow-md transition active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Film className="w-4 h-4 text-indigo-200" />
            <span>Video Upload</span>
          </button>

          <button
            onClick={() => {
              setStudioUploadMode('url');
              handleAddNewGift();
            }}
            className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 hover:brightness-110 text-white font-black text-xs tracking-wide shadow-md transition active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-pink-200" />
            <span>URL Upload</span>
          </button>
        </div>
      </div>

      {/* "All Live Assets" Section Title */}
      <div className="flex items-center justify-between px-1 pt-2">
        <div>
          <h3 className="text-base font-black text-[#0F172A] flex items-center gap-2">
            <span>All Live Assets</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
              {filteredGifts.length} Live Items Synced
            </span>
          </h3>
          <p className="text-xs text-[#64748B]">Real-time Firebase asset synchronization &amp; management</p>
        </div>
      </div>

      {/* 2. Search & Category Filters Bar */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3">
        <div className="flex flex-col sm:flex-row items-center gap-2.5">
          {/* Search Bar */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search gifts by name, ID or category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1] transition"
            />
          </div>

          {/* Status Filter */}
          <div className="flex items-center space-x-1 p-1 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] shrink-0">
            {(['All', 'Active', 'Inactive'] as const).map((st) => (
              <button
                key={st}
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedStatusFilter(st);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  selectedStatusFilter === st
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          {categoriesList.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                soundEngine.playClick();
                setSelectedCategoryFilter(cat);
              }}
              className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                selectedCategoryFilter === cat
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black shadow-xs'
                  : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:border-indigo-300 hover:text-[#0F172A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Gifts Table / Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1 text-xs text-[#64748B] font-semibold">
          <span>Catalog ({filteredGifts.length} gifts)</span>
          <span>Click Test to preview exact uploaded MP4/GIF &amp; sound</span>
        </div>

        {filteredGifts.length === 0 ? (
          <div className="p-12 text-center rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
            <Gift className="w-12 h-12 text-indigo-300 mx-auto mb-2" />
            <h4 className="text-sm font-bold text-[#0F172A]">No gifts found</h4>
            <p className="text-xs text-[#64748B] mt-1">
              Try adjusting your search query or click "Add New Gift" to create one.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredGifts.map((gift) => {
              const isActive = gift.isActive ?? gift.active !== false;
              const hasVideo = Boolean(gift.videoUrl && gift.videoUrl.trim() !== '');
              const hasGif = Boolean(gift.gifUrl && gift.gifUrl.trim() !== '');
              const hasSound = Boolean(gift.audioUrl || gift.soundUrl);

              return (
                <div
                  key={gift.id}
                  className={`p-3.5 rounded-2xl border transition group relative flex flex-col justify-between ${
                    isActive
                      ? 'bg-white border-[#E2E8F0] hover:border-indigo-300 shadow-[0_4px_20px_rgba(15,23,42,0.06)]'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] opacity-75'
                  }`}
                >
                  {/* Top Row: Thumbnail + Details */}
                  <div className="flex items-start space-x-3">
                    {/* Media Thumbnail */}
                    <div className="relative w-16 h-16 rounded-xl bg-slate-900 border border-[#E2E8F0] overflow-hidden shrink-0 flex items-center justify-center">
                      {hasVideo ? (
                        <video
                          src={gift.videoUrl}
                          className="w-full h-full object-cover"
                          muted
                          loop
                          playsInline
                        />
                      ) : gift.imageUrl || gift.gifUrl || gift.thumbnailUrl ? (
                        <img
                          src={gift.imageUrl || gift.gifUrl || gift.thumbnailUrl}
                          alt={gift.name}
                          className="w-full h-full object-contain p-1"
                          referrerPolicy="no-referrer"
                        />
                      ) : gift.icon && (gift.icon.startsWith('http') || gift.icon.startsWith('data:') || gift.icon.startsWith('blob:') || gift.icon.startsWith('/')) ? (
                        <img
                          src={gift.icon}
                          alt={gift.name}
                          className="w-full h-full object-contain p-1"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-3xl">{gift.icon || '🎁'}</span>
                      )}

                      {/* Type Badge */}
                      <span className="absolute bottom-1 right-1 px-1 rounded bg-slate-900/85 text-[9px] font-black text-amber-300 uppercase">
                        {hasVideo ? 'MP4' : hasGif ? 'GIF' : 'IMG'}
                      </span>
                    </div>

                    {/* Meta info */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className="text-sm font-black text-[#0F172A] truncate flex items-center gap-1.5">
                          {gift.icon && (gift.icon.startsWith('http') || gift.icon.startsWith('data:') || gift.icon.startsWith('blob:') || gift.icon.startsWith('/')) ? (
                            <img
                              src={gift.icon}
                              alt={gift.name}
                              className="w-5 h-5 object-contain rounded-md shrink-0 shadow-xs border border-[#E2E8F0]"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <span className="text-base select-none shrink-0" title={`Icon: ${gift.icon || '🎁'}`}>
                              {gift.icon || '🎁'}
                            </span>
                          )}
                          <span className="truncate">{gift.name}</span>
                        </h4>
                        <span
                          className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      <p className="text-[10px] text-[#64748B] font-mono truncate">ID: {gift.id}</p>

                      <div className="mt-1 flex items-center space-x-2">
                        <span className="text-xs font-black text-sky-600 flex items-center gap-1 tabular-nums">
                          <Gem className="w-3.5 h-3.5 text-sky-500" />
                          {(gift.coinPrice || (gift.price ? gift.price * 10 : 0)).toLocaleString()} diamonds
                        </span>
                        <span className="text-[10px] text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded font-semibold">
                          {gift.category}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Mid Specs */}
                  <div className="mt-2.5 pt-2 border-t border-[#E2E8F0] grid grid-cols-2 gap-1 text-[10px] text-[#475569]">
                    <span className="truncate">Effect: {gift.effectType || 'Full Screen'}</span>
                    <span className="truncate">Pos: {gift.position || 'Full Screen'}</span>
                    <span className="truncate tabular-nums">Duration: {gift.duration || gift.animationDuration || 5}s</span>
                    <span className="truncate flex items-center gap-1">
                      Sound: {hasSound ? '🔊 Yes' : '🔇 No'}
                    </span>
                  </div>

                  {/* Bottom Action Strip */}
                  <div className="mt-3 pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between gap-1.5">
                    {/* Test Gift */}
                    <button
                      onClick={() => handleTestGift(gift)}
                      className="flex-1 py-1.5 px-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-[11px] flex items-center justify-center gap-1 shadow-xs transition active:scale-95 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-white" />
                      <span>Test Gift</span>
                    </button>

                    {/* Edit */}
                    <button
                      onClick={() => handleEditGift(gift)}
                      className="p-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] transition active:scale-95 cursor-pointer"
                      title="Edit Gift"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    {/* Quick Active Toggle */}
                    <button
                      onClick={() => handleToggleActive(gift)}
                      className={`p-1.5 rounded-xl border transition active:scale-95 cursor-pointer ${
                        isActive
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                      }`}
                      title={isActive ? 'Disable Gift' : 'Enable Gift'}
                    >
                      {isActive ? <SquareCheck className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                    </button>

                    {/* Delete */}
                    <button
                      onClick={() => setDeleteConfirmGift(gift)}
                      className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 hover:text-rose-700 transition active:scale-95 cursor-pointer"
                      title="Delete Gift"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. MODAL: ADD / EDIT GIFT FORM */}
      <AnimatePresence>
        {isEditorOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-2xl bg-[#FFFFFF] border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.14)] overflow-hidden my-auto max-h-[92vh] flex flex-col text-[#0F172A]"
            >
              {/* Header */}
              <div className="p-4 px-5 border-b border-[#E2E8F0] flex items-center justify-between bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF]">
                <div className="flex items-center space-x-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white font-black shadow-sm">
                    <Gift className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-[#0F172A]">
                      {editingGift ? `Edit Gift: ${editingGift.name}` : 'Add New Gift'}
                    </h3>
                    <p className="text-[11px] text-[#64748B] font-medium">
                      Configure asset files, price, position and playback parameters
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsEditorOpen(false)}
                  className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Form Content */}
              <div className="p-5 overflow-y-auto space-y-5 flex-1 bg-[#F8FAFC]">
                {/* 1. Basic Information */}
                <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.04)] space-y-3">
                  <h4 className="text-xs font-black text-[#6366F1] uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> 1. Basic Gift Details
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Gift Name */}
                    <div>
                      <label className="text-[11px] font-bold text-[#475569]">Gift Name *</label>
                      <input
                        type="text"
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        placeholder="e.g. Racing Car"
                        className="w-full mt-1 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] font-semibold focus:outline-none focus:border-[#6366F1]"
                      />
                    </div>

                    {/* Gift ID */}
                    <div>
                      <label className="text-[11px] font-bold text-[#475569]">Gift ID (Unique) *</label>
                      <input
                        type="text"
                        value={formId}
                        onChange={(e) => setFormId(e.target.value)}
                        placeholder="e.g. racing-car"
                        className="w-full mt-1 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] font-mono focus:outline-none focus:border-[#6366F1]"
                      />
                    </div>

                    {/* Gift Icon Selection & Live Preview */}
                    <div className="sm:col-span-2 p-3.5 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#F8FAFC] border border-indigo-200 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-[11px] font-black text-[#4F46E5] flex items-center gap-1.5 uppercase tracking-wide">
                          <Smile className="w-3.5 h-3.5 text-[#6366F1]" /> Gift Icon System (Icon सेट करें) *
                        </label>

                        {/* Mode Switcher: Gallery vs Emoji */}
                        <div className="flex items-center p-0.5 rounded-xl bg-white border border-[#E2E8F0] text-[10px]">
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setFormIconMode('gallery');
                            }}
                            className={`px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1 cursor-pointer ${
                              formIconMode === 'gallery'
                                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs font-black'
                                : 'text-[#64748B] hover:text-[#0F172A]'
                            }`}
                          >
                            <ImageIcon className="w-3 h-3" />
                            <span>Gallery / Image</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setFormIconMode('emoji');
                            }}
                            className={`px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1 cursor-pointer ${
                              formIconMode === 'emoji'
                                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs font-black'
                                : 'text-[#64748B] hover:text-[#0F172A]'
                            }`}
                          >
                            <Smile className="w-3 h-3" />
                            <span>Emoji / Symbol</span>
                          </button>
                        </div>
                      </div>

                      {/* Hidden Device Gallery File Input */}
                      <input
                        type="file"
                        ref={iconFileInputRef}
                        accept=".svga,.vap,.mp4,.pag,.json,.webp,.mov,image/png,image/jpeg,image/webp,image/gif,image/svg+xml,video/mp4,video/quicktime,application/json"
                        className="hidden"
                        onChange={handleIconFileUpload}
                      />

                      <div className="flex flex-col sm:flex-row items-center gap-3">
                        {/* Live Icon Avatar Preview Box */}
                        <div className="flex items-center space-x-2.5 shrink-0">
                          <div className="relative group">
                            <div className="relative w-16 h-16 rounded-2xl bg-white border-2 border-[#6366F1] flex items-center justify-center overflow-hidden shadow-md select-none">
                              {formIcon && (formIcon.startsWith('http') || formIcon.startsWith('data:') || formIcon.startsWith('blob:') || formIcon.startsWith('/')) ? (
                                <img
                                  src={formIcon}
                                  alt="Gift Icon"
                                  className="w-full h-full object-contain p-1"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <span className="text-3xl select-none">{formIcon || '🎁'}</span>
                              )}
                            </div>
                          </div>
                          <div>
                            <div className="flex items-center space-x-1.5">
                              <span className="text-[10.5px] font-black text-[#0F172A]">Active Icon</span>
                              <span
                                className={`text-[8.5px] font-black uppercase px-1.5 py-0.2 rounded-full border ${
                                  formIcon && (formIcon.startsWith('http') || formIcon.startsWith('data:') || formIcon.startsWith('blob:') || formIcon.startsWith('/'))
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                }`}
                              >
                                {formIcon && (formIcon.startsWith('http') || formIcon.startsWith('data:') || formIcon.startsWith('blob:') || formIcon.startsWith('/'))
                                  ? 'Gallery Image'
                                  : 'Emoji'}
                              </span>
                            </div>
                            <span className="text-[9px] text-[#64748B] block mt-0.5">
                              Gift Tray &amp; Banner Symbol
                            </span>
                            {formIcon !== '🎁' && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  setFormIcon('🎁');
                                }}
                                className="text-[9px] font-bold text-[#6366F1] hover:text-[#4F46E5] underline mt-0.5 cursor-pointer block"
                              >
                                Reset to Default
                              </button>
                            )}
                          </div>
                        </div>

                        {/* MODE 1: GALLERY & DEVICE UPLOAD */}
                        {formIconMode === 'gallery' ? (
                          <div className="flex-1 w-full space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => iconFileInputRef.current?.click()}
                                className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm transition active:scale-95 cursor-pointer"
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>Upload from Gallery (गैलरी से आइकॉन जोड़ें)</span>
                              </button>
                            </div>

                            <div className="flex items-center space-x-1.5">
                              <input
                                type="text"
                                value={formIcon.startsWith('http') || formIcon.startsWith('data:') ? formIcon : ''}
                                onChange={(e) => setFormIcon(e.target.value)}
                                placeholder="Or paste image URL (https://... or PNG/SVG)"
                                className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1] font-mono"
                              />
                            </div>
                            <span className="text-[9px] text-[#64748B] block leading-tight">
                              Upload SVGA, VAP, MP4, PAG, JSON, WebP, MOV, or PNG/JPG from phone/desktop gallery.
                            </span>
                          </div>
                        ) : (
                          /* MODE 2: EMOJI / SYMBOL */
                          <div className="flex-1 w-full space-y-1.5">
                            <div className="flex items-center space-x-1.5">
                              <input
                                type="text"
                                value={formIcon.startsWith('http') || formIcon.startsWith('data:') ? '' : formIcon}
                                onChange={(e) => setFormIcon(e.target.value)}
                                placeholder="Type or paste emoji e.g. 🚁, 🏎️, 👑, 💎"
                                maxLength={8}
                                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] font-bold focus:outline-none focus:border-[#6366F1] placeholder:text-[#94A3B8]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  const randomItem = POPULAR_GIFT_ICONS[Math.floor(Math.random() * POPULAR_GIFT_ICONS.length)];
                                  setFormIcon(randomItem.icon);
                                }}
                                className="px-2.5 py-2 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[10px] font-bold text-[#475569] flex items-center gap-1 transition cursor-pointer shrink-0"
                                title="Shuffle Random Emoji"
                              >
                                <Shuffle className="w-3 h-3 text-[#6366F1]" />
                                <span>Shuffle</span>
                              </button>
                            </div>
                            <span className="text-[9.5px] text-[#64748B] block leading-tight">
                              Type emoji or select from quick emoji palette below.
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Curated Gallery Icons Grid */}
                      {formIconMode === 'gallery' ? (
                        <div className="mt-3 pt-2.5 border-t border-indigo-100">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[9.5px] font-bold text-[#475569] uppercase tracking-wider flex items-center gap-1">
                              <ImageIcon className="w-3 h-3 text-[#6366F1]" /> Quick Icon Gallery (1-Click Select):
                            </span>
                            <span className="text-[9px] text-[#64748B]">HD Vector Icons</span>
                          </div>
                          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-32 overflow-y-auto p-1.5 rounded-xl bg-white border border-[#E2E8F0]">
                            {PRESET_GALLERY_ICONS.map((preset) => {
                              const isSelected = formIcon === preset.url;
                              return (
                                <button
                                  key={preset.name}
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playClick();
                                    setFormIcon(preset.url);
                                    if (!formImageUrl) setFormImageUrl(preset.url);
                                  }}
                                  className={`p-1.5 rounded-xl flex flex-col items-center justify-center transition border cursor-pointer select-none group ${
                                    isSelected
                                      ? 'bg-indigo-50 border-[#6366F1] text-[#0F172A] shadow-sm scale-102'
                                      : 'bg-[#F8FAFC] border-[#E2E8F0] hover:bg-indigo-50/50 hover:border-indigo-300'
                                  }`}
                                  title={preset.name}
                                >
                                  <div className="w-9 h-9 rounded-lg overflow-hidden flex items-center justify-center bg-[#F1F5F9] mb-1">
                                    <img
                                      src={preset.url}
                                      alt={preset.name}
                                      className="w-full h-full object-cover group-hover:scale-110 transition duration-300"
                                      loading="lazy"
                                      referrerPolicy="no-referrer"
                                    />
                                  </div>
                                  <span className="text-[8.5px] font-bold text-[#475569] truncate w-full text-center">
                                    {preset.icon} {preset.name}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="mt-2.5 pt-2 border-t border-indigo-100">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[9.5px] font-bold text-[#475569] uppercase tracking-wider">Quick Emojis:</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1.5 rounded-xl bg-white border border-[#E2E8F0]">
                            {POPULAR_GIFT_ICONS.map((preset) => {
                              const isSelected = formIcon === preset.icon;
                              return (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playClick();
                                    setFormIcon(preset.icon);
                                  }}
                                  className={`px-2 py-1 rounded-xl text-xs flex items-center gap-1 transition border cursor-pointer select-none ${
                                    isSelected
                                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-[#6366F1] shadow-sm scale-105 font-black'
                                      : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                                  }`}
                                  title={preset.label}
                                >
                                  <span className="text-base">{preset.icon}</span>
                                  <span className="text-[9px] font-bold">{preset.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Diamond Price */}
                    <div>
                      <label className="text-[11px] font-bold text-sky-700 flex items-center gap-1">
                        <Gem className="w-3.5 h-3.5 text-sky-500" /> Diamond Price *
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={formCoinPrice}
                        onChange={(e) => setFormCoinPrice(Number(e.target.value))}
                        className="w-full mt-1 px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-800 font-bold tabular-nums focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    {/* Category */}
                    <div>
                      <label className="text-[11px] font-bold text-[#475569]">Category *</label>
                      <select
                        value={formCategory}
                        onChange={(e) => setFormCategory(e.target.value)}
                        className="w-full mt-1 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] font-medium focus:outline-none focus:border-[#6366F1] cursor-pointer"
                      >
                        <option value="Classic">Classic</option>
                        <option value="Activity">Activity</option>
                        <option value="Interaction">Interaction</option>
                        <option value="Intimate">Intimate</option>
                        <option value="Chatzo Official Gifts">Chatzo Official Gifts</option>
                        <option value="Luxury">Luxury</option>
                        <option value="Popular">Popular</option>
                        <option value="Romantic">Romantic</option>
                      </select>
                    </div>

                    {/* Sort Order */}
                    <div>
                      <label className="text-[11px] font-bold text-[#475569]">Sort Order</label>
                      <input
                        type="number"
                        value={formSortOrder}
                        onChange={(e) => setFormSortOrder(Number(e.target.value))}
                        className="w-full mt-1 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] tabular-nums focus:outline-none focus:border-[#6366F1]"
                      />
                    </div>

                    {/* Status & NEW Badge */}
                    <div className="flex items-center space-x-4 pt-4">
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formIsActive}
                          onChange={(e) => setFormIsActive(e.target.checked)}
                          className="w-4 h-4 rounded accent-[#6366F1]"
                        />
                        <span className="text-xs font-bold text-[#0F172A]">Status: Active</span>
                      </label>

                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formIsNew}
                          onChange={(e) => setFormIsNew(e.target.checked)}
                          className="w-4 h-4 rounded accent-amber-500"
                        />
                        <span className="text-xs font-bold text-amber-700">NEW Badge</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* 2. Asset Upload Section (Universal Gallery Upload: SVGA, VAP, MP4, PAG, JSON, WEBP, MOV) */}
                <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.04)] space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-black text-[#6366F1] uppercase tracking-wider flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5" /> 2. Upload Gift Assets &amp; Animations
                      </h4>
                      <p className="text-[10px] text-[#64748B] mt-0.5">
                        Supports 7 Major Formats: <strong className="text-[#0F172A]">SVGA, VAP, MP4, PAG, JSON, WEBP, MOV</strong>
                      </p>
                    </div>
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      7 Formats Active
                    </span>
                  </div>

                  {/* Hidden Universal & Format-Specific File Inputs */}
                  <input
                    type="file"
                    ref={universalGalleryInputRef}
                    multiple
                    accept=".svga,.vap,.mp4,.pag,.json,.webp,.mov,video/mp4,video/quicktime,image/webp,application/json,application/octet-stream"
                    className="hidden"
                    onChange={handleUniversalGalleryUpload}
                  />
                  <input
                    type="file"
                    ref={svgaInputRef}
                    multiple
                    accept=".svga,application/octet-stream"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'svga')}
                  />
                  <input
                    type="file"
                    ref={vapInputRef}
                    multiple
                    accept=".vap,video/mp4"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'vap')}
                  />
                  <input
                    type="file"
                    ref={pagInputRef}
                    multiple
                    accept=".pag,application/octet-stream"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'pag')}
                  />
                  <input
                    type="file"
                    ref={jsonInputRef}
                    multiple
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'json')}
                  />
                  <input
                    type="file"
                    ref={movInputRef}
                    multiple
                    accept=".mov,video/quicktime"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'mov')}
                  />
                  <input
                    type="file"
                    ref={webpInputRef}
                    multiple
                    accept="image/webp,.webp"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'webp')}
                  />
                  <input
                    type="file"
                    ref={imageInputRef}
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'image')}
                  />
                  <input
                    type="file"
                    ref={gifInputRef}
                    accept="image/gif"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'gif')}
                  />
                  <input
                    type="file"
                    ref={videoInputRef}
                    multiple
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'video')}
                  />
                  <input
                    type="file"
                    ref={audioInputRef}
                    accept="audio/mp3,audio/wav,audio/mpeg,audio/ogg,audio/aac"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e, 'audio')}
                  />

                  {/* MASTER CALLOUT: Upload from Gallery */}
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-indigo-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center space-x-2">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
                          <Upload className="w-4 h-4 text-white" />
                        </div>
                        <div>
                          <span className="text-xs font-black text-[#0F172A] block">
                            Upload from Gallery (गैलरी से एनीमेशन फाइल जोड़ें)
                          </span>
                          <span className="text-[10px] text-[#64748B]">
                            Multi-select &amp; live thumbnail previews for SVGA, VAP, MP4, PAG, JSON, WEBP, MOV
                          </span>
                        </div>
                      </div>

                      {/* 7 Format Badges */}
                      <div className="flex flex-wrap gap-1">
                        {['SVGA', 'VAP', 'MP4', 'PAG', 'JSON', 'WEBP', 'MOV'].map((fmt) => {
                          const isActive =
                            (fmt === 'SVGA' && formAssetType === 'svga') ||
                            (fmt === 'VAP' && formAssetType === 'vap') ||
                            (fmt === 'MP4' && formAssetType === 'video') ||
                            (fmt === 'PAG' && formAssetType === 'pag') ||
                            (fmt === 'JSON' && formAssetType === 'json') ||
                            (fmt === 'WEBP' && formAssetType === 'webp') ||
                            (fmt === 'MOV' && formAssetType === 'mov');
                          return (
                            <span
                              key={fmt}
                              className={`text-[9px] font-black px-1.5 py-0.5 rounded-md border transition ${
                                isActive
                                  ? 'bg-[#6366F1] text-white border-[#6366F1] shadow-xs'
                                  : 'bg-white text-[#475569] border-[#E2E8F0]'
                              }`}
                            >
                              {fmt}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* Master Upload Button */}
                    <button
                      type="button"
                      onClick={() => universalGalleryInputRef.current?.click()}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm transition active:scale-98 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Select Files from Gallery (Select Multiple SVGA, VAP, MP4, PAG, JSON, WEBP, MOV)</span>
                    </button>

                    <div className="flex items-center justify-between text-[9.5px] text-[#64748B] pt-0.5">
                      <span>Hold Shift/Ctrl to select multiple animation files at once</span>
                      <span className="font-mono text-[#475569]">Active format: {formAssetType.toUpperCase()}</span>
                    </div>
                  </div>

                  {/* MULTI-FILE STAGED MEDIA QUEUE & THUMBNAIL PREVIEWS GRID */}
                  {stagedMediaFiles.length > 0 && (
                    <StagedMediaGrid
                      stagedFiles={stagedMediaFiles}
                      onSelectPrimary={handleSelectPrimaryMedia}
                      onRemove={handleRemoveStagedFile}
                      onClearAll={handleClearAllStagedFiles}
                      onAddMore={() => universalGalleryInputRef.current?.click()}
                      onSetAsIcon={handleSetAsIcon}
                      onCommitAll={handleCommitStagedSelection}
                      removeBlackBg={formRemoveBlackBg}
                      onToggleRemoveBlackBg={() => setFormRemoveBlackBg(!formRemoveBlackBg)}
                      isCommitting={isCommittingStaged}
                    />
                  )}

                  {/* LIVE IN-MODAL ANIMATION PLAYER PREVIEW */}
                  {(formSvgaUrl || formVapUrl || formVideoUrl || formPagUrl || formJsonUrl || formWebpUrl || formMovUrl || formGifUrl) && (
                    <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-1.5">
                          <Play className="w-3.5 h-3.5 text-emerald-600 fill-emerald-600" />
                          <span className="text-xs font-black text-[#0F172A]">
                            Live Animation Player ({formAssetType.toUpperCase()})
                          </span>
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Loaded
                          </span>
                        </div>

                        {/* Transparent BG Screen Blend Toggle */}
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setFormRemoveBlackBg(!formRemoveBlackBg);
                          }}
                          className={`px-2 py-0.5 rounded-lg text-[9.5px] font-bold border transition cursor-pointer flex items-center gap-1 ${
                            formRemoveBlackBg
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-white text-[#64748B] border-[#E2E8F0]'
                          }`}
                        >
                          <Sparkles className="w-2.5 h-2.5" />
                          <span>Transparent BG: {formRemoveBlackBg ? 'ON' : 'OFF'}</span>
                        </button>
                      </div>

                      {/* Display Screen (intentionally dark for screen-blended gift playback) */}
                      <div className="relative w-full h-44 rounded-xl overflow-hidden bg-slate-900 border border-[#CBD5E1] flex items-center justify-center">
                        <UniversalGiftPlayer
                          src={
                            formSvgaUrl ||
                            formVapUrl ||
                            formPagUrl ||
                            formJsonUrl ||
                            formMovUrl ||
                            formVideoUrl ||
                            formWebpUrl ||
                            formGifUrl
                          }
                          format={formAssetType}
                          loop={formLoop}
                          muted={!formSoundEnabled}
                          volume={formVolume}
                          removeBlackBg={formRemoveBlackBg}
                          className="w-full h-full max-h-40"
                        />
                      </div>
                    </div>
                  )}

                  {/* 7 FORMAT INDIVIDUAL UPLOAD CARDS */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* 1. SVGA Animation */}
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-[#6366F1]" /> 1. SVGA (.svga)
                        </span>
                        <button
                          type="button"
                          onClick={() => svgaInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-bold text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                        >
                          <Upload className="w-3 h-3" /> Upload SVGA
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formSvgaUrl}
                        onChange={(e) => {
                          setFormSvgaUrl(e.target.value);
                          if (e.target.value) {
                            setFormAssetType('svga');
                            setFormEffectType('SVGA Animation');
                          }
                        }}
                        placeholder="SVGA URL (.svga) or data/blob..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] focus:outline-none focus:border-[#6366F1] font-mono"
                      />
                      {formSvgaUrl && (
                        <div className="text-[10px] text-indigo-700 font-bold flex items-center gap-1">
                          <Check className="w-3 h-3 text-[#6366F1]" /> SVGA loaded
                        </div>
                      )}
                    </div>

                    {/* 2. VAP Animation */}
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                          <Zap className="w-3.5 h-3.5 text-cyan-600" /> 2. VAP (.vap / Alpha MP4)
                        </span>
                        <button
                          type="button"
                          onClick={() => vapInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                        >
                          <Upload className="w-3 h-3" /> Upload VAP
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formVapUrl}
                        onChange={(e) => {
                          setFormVapUrl(e.target.value);
                          if (e.target.value) {
                            setFormVideoUrl(e.target.value);
                            setFormAssetType('vap');
                            setFormEffectType('VAP Alpha Animation');
                          }
                        }}
                        placeholder="VAP URL (.vap or alpha video)..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] focus:outline-none focus:border-cyan-500 font-mono"
                      />
                      {formVapUrl && (
                        <div className="text-[10px] text-cyan-700 font-bold flex items-center gap-1">
                          <Check className="w-3 h-3 text-cyan-600" /> VAP Animation loaded
                        </div>
                      )}
                    </div>

                    {/* 3. MP4 Video */}
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                          <Film className="w-3.5 h-3.5 text-amber-600" /> 3. MP4 Video (.mp4)
                        </span>
                        <button
                          type="button"
                          onClick={() => videoInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                        >
                          <Upload className="w-3 h-3" /> Upload MP4
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formVideoUrl}
                        onChange={(e) => {
                          setFormVideoUrl(e.target.value);
                          if (e.target.value) {
                            setFormAssetType('video');
                            setFormEffectType('MP4 Full-Screen Animation');
                          }
                        }}
                        placeholder="MP4 Video URL or data/blob..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] focus:outline-none focus:border-amber-500 font-mono"
                      />
                      {formVideoUrl && (
                        <div className="text-[10px] text-amber-700 font-bold flex items-center gap-1">
                          <Check className="w-3 h-3 text-amber-600" /> MP4 Video loaded
                        </div>
                      )}
                    </div>

                    {/* 4. PAG Animation */}
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                          <Layers className="w-3.5 h-3.5 text-violet-600" /> 4. PAG (.pag)
                        </span>
                        <button
                          type="button"
                          onClick={() => pagInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                        >
                          <Upload className="w-3 h-3" /> Upload PAG
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formPagUrl}
                        onChange={(e) => {
                          setFormPagUrl(e.target.value);
                          if (e.target.value) {
                            setFormAssetType('pag');
                            setFormEffectType('PAG Animation');
                          }
                        }}
                        placeholder="PAG Animation URL (.pag)..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] focus:outline-none focus:border-violet-500 font-mono"
                      />
                      {formPagUrl && (
                        <div className="text-[10px] text-violet-700 font-bold flex items-center gap-1">
                          <Check className="w-3 h-3 text-violet-600" /> PAG Animation loaded
                        </div>
                      )}
                    </div>

                    {/* 5. JSON Lottie Animation */}
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                          <Smile className="w-3.5 h-3.5 text-pink-600" /> 5. JSON Lottie (.json)
                        </span>
                        <button
                          type="button"
                          onClick={() => jsonInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-pink-600 hover:bg-pink-500 text-white font-bold text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                        >
                          <Upload className="w-3 h-3" /> Upload JSON
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formJsonUrl}
                        onChange={(e) => {
                          setFormJsonUrl(e.target.value);
                          if (e.target.value) {
                            setFormAssetType('json');
                            setFormEffectType('JSON Lottie Animation');
                          }
                        }}
                        placeholder="Lottie JSON URL or data..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] focus:outline-none focus:border-pink-500 font-mono"
                      />
                      {formJsonUrl && (
                        <div className="text-[10px] text-pink-700 font-bold flex items-center gap-1">
                          <Check className="w-3 h-3 text-pink-600" /> Lottie JSON loaded
                        </div>
                      )}
                    </div>

                    {/* 6. WebP Animation */}
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-teal-600" /> 6. WebP (.webp)
                        </span>
                        <button
                          type="button"
                          onClick={() => webpInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-bold text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                        >
                          <Upload className="w-3 h-3" /> Upload WebP
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formWebpUrl}
                        onChange={(e) => {
                          setFormWebpUrl(e.target.value);
                          if (e.target.value) {
                            setFormAssetType('webp');
                            setFormEffectType('WebP Animation');
                          }
                        }}
                        placeholder="WebP URL or data/blob..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] focus:outline-none focus:border-teal-500 font-mono"
                      />
                      {formWebpUrl && (
                        <div className="text-[10px] text-teal-700 font-bold flex items-center gap-1">
                          <Check className="w-3 h-3 text-teal-600" /> WebP loaded
                        </div>
                      )}
                    </div>

                    {/* 7. MOV QuickTime Video Animation */}
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                          <Film className="w-3.5 h-3.5 text-indigo-600" /> 7. MOV (.mov QuickTime)
                        </span>
                        <button
                          type="button"
                          onClick={() => movInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                        >
                          <Upload className="w-3 h-3" /> Upload MOV
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formMovUrl}
                        onChange={(e) => {
                          setFormMovUrl(e.target.value);
                          if (e.target.value) {
                            setFormVideoUrl(e.target.value);
                            setFormAssetType('mov');
                            setFormEffectType('MOV Alpha Video Animation');
                          }
                        }}
                        placeholder="MOV Video URL or data/blob..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] focus:outline-none focus:border-[#6366F1] font-mono"
                      />
                      {formMovUrl && (
                        <div className="text-[10px] text-indigo-700 font-bold flex items-center gap-1">
                          <Check className="w-3 h-3 text-[#6366F1]" /> MOV Video loaded
                        </div>
                      )}
                    </div>

                    {/* 8. Audio Soundtrack (MP3/WAV/AAC) */}
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                          <Music className="w-3.5 h-3.5 text-emerald-600" /> Audio Soundtrack (MP3/WAV)
                        </span>
                        <button
                          type="button"
                          onClick={() => audioInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                        >
                          <Upload className="w-3 h-3" /> Upload Audio
                        </button>
                      </div>
                      <input
                        type="text"
                        value={formAudioUrl}
                        onChange={(e) => setFormAudioUrl(e.target.value)}
                        placeholder="Audio MP3/WAV URL or data/blob..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] focus:outline-none focus:border-emerald-500 font-mono"
                      />
                      {formAudioUrl && (
                        <div className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                          <Check className="w-3 h-3 text-emerald-600" /> Audio loaded
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Duration & Playback Settings */}
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-amber-700 flex items-center gap-1.5 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-amber-600" /> Animation Duration: {formDuration}s
                      </label>
                      <div className="flex items-center gap-1">
                        {[3, 5, 8, 10, 15].map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => setFormDuration(sec)}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer tabular-nums ${
                              formDuration === sec
                                ? 'bg-amber-500 text-white font-black'
                                : 'bg-white text-[#475569] hover:text-[#0F172A] border border-[#E2E8F0]'
                            }`}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="1"
                        max="30"
                        value={formDuration}
                        onChange={(e) => setFormDuration(Number(e.target.value))}
                        className="flex-1 accent-[#6366F1] cursor-pointer"
                      />
                      <input
                        type="number"
                        min="1"
                        max="30"
                        value={formDuration}
                        onChange={(e) => setFormDuration(Number(e.target.value))}
                        className="w-16 px-2 py-1 rounded bg-white border border-[#E2E8F0] text-center text-xs font-bold text-[#0F172A] tabular-nums focus:outline-none focus:border-[#6366F1]"
                      />
                    </div>
                  </div>

                  {/* Audio Mode Toggles */}
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                    <label className="flex items-center space-x-2 cursor-pointer text-[#0F172A] font-medium">
                      <input
                        type="checkbox"
                        checked={formUseMp4Audio}
                        onChange={(e) => setFormUseMp4Audio(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#6366F1]"
                      />
                      <span>Allow MP4 with its own sound</span>
                    </label>

                    <label className="flex items-center space-x-2 cursor-pointer text-[#475569] font-medium">
                      <input
                        type="checkbox"
                        checked={formAllowSeparateAudio}
                        onChange={(e) => setFormAllowSeparateAudio(e.target.checked)}
                        className="w-4 h-4 rounded accent-emerald-600"
                      />
                      <span>Allow separate audio file if needed</span>
                    </label>
                  </div>
                </div>

                {/* 3. Gift Effect Type & Position */}
                <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.04)] space-y-3">
                  <h4 className="text-xs font-black text-[#6366F1] uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" /> 3. Gift Effect Type &amp; Position
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* Effect Type */}
                    <div>
                      <label className="text-[11px] font-bold text-[#475569]">Gift Effect Type</label>
                      <select
                        value={formEffectType}
                        onChange={(e) => setFormEffectType(e.target.value as GiftEffectType)}
                        className="w-full mt-1 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] font-medium focus:outline-none focus:border-[#6366F1] cursor-pointer"
                      >
                        <option value="MP4 Full-Screen Animation">MP4 Full-Screen Animation</option>
                        <option value="MP4 + Sound">MP4 + Sound</option>
                        <option value="GIF Animation">GIF Animation</option>
                        <option value="GIF + Sound">GIF + Sound</option>
                        <option value="Static Image">Static Image</option>
                        <option value="Image + Sound">Image + Sound</option>
                      </select>
                    </div>

                    {/* Position */}
                    <div>
                      <label className="text-[11px] font-bold text-[#475569]">Display Position</label>
                      <select
                        value={formPosition}
                        onChange={(e) => setFormPosition(e.target.value)}
                        className="w-full mt-1 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] font-medium focus:outline-none focus:border-[#6366F1] cursor-pointer"
                      >
                        <option value="full_screen">Full screen</option>
                        <option value="room_overlay">Room overlay</option>
                        <option value="center">Center animation</option>
                        <option value="receiver_area">Receiver area</option>
                        <option value="custom">Custom position</option>
                      </select>
                    </div>
                  </div>

                  {/* Custom Position Coordinates */}
                  {formPosition === 'custom' && (
                    <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] text-[#475569] font-bold tabular-nums">X Position ({formCustomX}%)</label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={formCustomX}
                          onChange={(e) => setFormCustomX(Number(e.target.value))}
                          className="w-full mt-1 accent-[#6366F1]"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-[#475569] font-bold tabular-nums">Y Position ({formCustomY}%)</label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={formCustomY}
                          onChange={(e) => setFormCustomY(Number(e.target.value))}
                          className="w-full mt-1 accent-[#6366F1]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. Playback Controls & Settings */}
                <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.04)] space-y-3">
                  <h4 className="text-xs font-black text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-emerald-600" /> 4. Playback Settings
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* Duration */}
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#475569]">
                        <span>Animation Duration:</span>
                        <span className="text-[#6366F1] tabular-nums">{formDuration} seconds</span>
                      </div>
                      <input
                        type="range"
                        min="2"
                        max="20"
                        step="0.5"
                        value={formDuration}
                        onChange={(e) => setFormDuration(Number(e.target.value))}
                        className="w-full mt-1.5 accent-[#6366F1]"
                      />
                    </div>

                    {/* Volume */}
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#475569]">
                        <span>Sound Volume:</span>
                        <span className="text-emerald-700 tabular-nums">{formVolume}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={formVolume}
                        onChange={(e) => setFormVolume(Number(e.target.value))}
                        className="w-full mt-1.5 accent-emerald-600"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 text-xs">
                    <label className="flex items-center space-x-2 cursor-pointer text-[#0F172A] font-medium">
                      <input
                        type="checkbox"
                        checked={formSoundEnabled}
                        onChange={(e) => setFormSoundEnabled(e.target.checked)}
                        className="w-4 h-4 rounded accent-emerald-600"
                      />
                      <span>Sound ON/OFF</span>
                    </label>

                    <label className="flex items-center space-x-2 cursor-pointer text-[#0F172A] font-medium">
                      <input
                        type="checkbox"
                        checked={formLoop}
                        onChange={(e) => setFormLoop(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#6366F1]"
                      />
                      <span>Loop ON/OFF</span>
                    </label>

                    <label className="flex items-center space-x-2 cursor-pointer text-[#0F172A] font-medium">
                      <input
                        type="checkbox"
                        checked={formFullScreen}
                        onChange={(e) => setFormFullScreen(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#8B5CF6]"
                      />
                      <span>Full-Screen ON</span>
                    </label>
                  </div>
                </div>

                {/* 5. Video Scale, Edge Fade & Live Preview Controls */}
                <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.04)] space-y-4">
                  <h4 className="text-xs font-black text-indigo-700 uppercase tracking-wider flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" /> 5. Video Scale, Edge Fade &amp; Live Preview Controls
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* Video Scale / Size Slider */}
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#475569]">
                        <span>Video Scale / Size:</span>
                        <span className="text-indigo-700 tabular-nums">{formVideoScale}%</span>
                      </div>
                      <input
                        type="range"
                        min="30"
                        max="120"
                        value={formVideoScale}
                        onChange={(e) => setFormVideoScale(Number(e.target.value))}
                        className="w-full mt-1.5 accent-indigo-600 cursor-pointer"
                      />
                      <span className="text-[9.5px] text-[#64748B] block mt-0.5">Shrink or grow video via transform scale (30% - 120%)</span>
                    </div>

                    {/* Edge & Side Fade Slider */}
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#475569]">
                        <span>Edge &amp; Side Fade:</span>
                        <span className="text-indigo-700 tabular-nums">{formEdgeFade}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={formEdgeFade}
                        onChange={(e) => setFormEdgeFade(Number(e.target.value))}
                        className="w-full mt-1.5 accent-indigo-600 cursor-pointer"
                      />
                      <span className="text-[9.5px] text-[#64748B] block mt-0.5">Smooth mask gradients so rectangular box borders disappear</span>
                    </div>

                    {/* Blend Mode Selector */}
                    <div>
                      <label className="text-[11px] font-bold text-[#475569] block mb-1">Blend Mode (mix-blend-mode)</label>
                      <select
                        value={formBlendMode}
                        onChange={(e) => setFormBlendMode(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] font-semibold focus:outline-none focus:border-[#6366F1] cursor-pointer"
                      >
                        <option value="screen">Screen (Blends black background cleanly)</option>
                        <option value="lighten">Lighten</option>
                        <option value="normal">Normal</option>
                      </select>
                    </div>

                    {/* Fade-In and Fade-Out Duration (ms) */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-[#475569] block mb-1">Fade-In (ms)</label>
                        <input
                          type="number"
                          step="50"
                          min="0"
                          max="2000"
                          value={formFadeInDuration}
                          onChange={(e) => setFormFadeInDuration(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-[#475569] block mb-1">Fade-Out (ms)</label>
                        <input
                          type="number"
                          step="50"
                          min="200"
                          max="3000"
                          value={formFadeOutDuration}
                          onChange={(e) => setFormFadeOutDuration(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] font-bold tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Live Preview Box with Sender/Receiver Banner & Video Underneath */}
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-indigo-500/30 space-y-2.5 shadow-xl">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-indigo-300 flex items-center gap-1.5 uppercase tracking-wider">
                        <Eye className="w-3.5 h-3.5 text-indigo-400" /> Live Broadcast &amp; Banner Preview
                      </span>
                      <span className="text-[9px] font-mono bg-indigo-500/20 text-indigo-200 px-2 py-0.5 rounded-full border border-indigo-500/30">
                        Scale {formVideoScale}% | Fade {formEdgeFade}% | {formBlendMode}
                      </span>
                    </div>

                    <div className="relative w-full max-w-[380px] aspect-[628/216] mx-auto rounded-xl overflow-hidden bg-black/70 border border-white/15 flex items-center justify-center shadow-2xl">
                      {/* Video underneath with custom settings */}
                      {(formVideoUrl || formMovUrl || formVapUrl || formSvgaUrl) && (
                        <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none">
                          <video
                            src={formVideoUrl || formMovUrl || formVapUrl}
                            autoPlay
                            playsInline
                            loop
                            muted
                            className="w-full h-full object-cover"
                            style={{
                              transform: `scale(${formVideoScale / 100})`,
                              transformOrigin: 'center center',
                              mixBlendMode: formBlendMode,
                              WebkitMaskImage: formEdgeFade === 0 ? 'none' : `linear-gradient(to right, transparent 0%, rgba(0,0,0,0.5) ${formEdgeFade * 0.15}%, black ${formEdgeFade * 0.3}%, black ${100 - formEdgeFade * 0.3}%, rgba(0,0,0,0.5) ${100 - formEdgeFade * 0.15}%, transparent 100%), linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.5) ${formEdgeFade * 0.15}%, black ${formEdgeFade * 0.3}%, black ${100 - formEdgeFade * 0.3}%, rgba(0,0,0,0.5) ${100 - formEdgeFade * 0.15}%, transparent 100%)`,
                              WebkitMaskComposite: 'destination-in',
                              maskImage: formEdgeFade === 0 ? 'none' : `linear-gradient(to right, transparent 0%, rgba(0,0,0,0.5) ${formEdgeFade * 0.15}%, black ${formEdgeFade * 0.3}%, black ${100 - formEdgeFade * 0.3}%, rgba(0,0,0,0.5) ${100 - formEdgeFade * 0.15}%, transparent 100%), linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.5) ${formEdgeFade * 0.15}%, black ${formEdgeFade * 0.3}%, black ${100 - formEdgeFade * 0.3}%, rgba(0,0,0,0.5) ${100 - formEdgeFade * 0.15}%, transparent 100%)`,
                              maskComposite: 'intersect',
                            }}
                          />
                        </div>
                      )}

                      {/* Sender / Receiver Banner overlay */}
                      <img
                        src="/assets/banners/gift_sender_receiver_banner.webp"
                        alt="Sender Receiver Banner Preview"
                        className="relative z-10 w-full h-full object-contain pointer-events-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer with Test Gift & Save Gift */}
              <div className="p-4 px-5 border-t border-[#E2E8F0] bg-[#FFFFFF] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleTestGift()}
                  className="px-4 py-2.5 rounded-2xl bg-[#EEF2FF] hover:bg-indigo-100 border border-indigo-200 text-[#4F46E5] text-xs font-black flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>TEST GIFT</span>
                </button>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setIsEditorOpen(false)}
                    className="px-4 py-2.5 rounded-2xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] text-xs font-bold transition active:scale-95 cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveGift}
                    disabled={isSubmitting}
                    className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black tracking-wide shadow-md transition active:scale-95 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>{isSubmitting ? 'Saving...' : 'SAVE GIFT'}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 5. DELETE CONFIRMATION MODAL */}
      <AnimatePresence>
        {deleteConfirmGift && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm bg-[#FFFFFF] border border-[#E2E8F0] rounded-3xl p-5 text-center shadow-[0_20px_50px_rgba(15,23,42,0.16)]"
            >
              <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mb-2.5">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-black text-[#0F172A]">Delete Gift?</h3>
              <p className="text-xs text-[#64748B] mt-1">
                Are you sure you want to permanently delete &ldquo;{deleteConfirmGift.name}&rdquo;? This action cannot be undone.
              </p>

              <div className="mt-5 flex items-center space-x-2">
                <button
                  onClick={() => setDeleteConfirmGift(null)}
                  className="flex-1 py-2 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-xs font-bold text-[#475569] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteGift}
                  className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-black text-white shadow-sm cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* 5B. CLEAR ALL GIFTS CONFIRMATION MODAL */}
        {showClearAllAdminModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-sm bg-[#FFFFFF] border border-[#E2E8F0] rounded-3xl p-5 text-center shadow-[0_20px_50px_rgba(15,23,42,0.16)]"
            >
              <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mb-2">
                <Trash2 className="w-6 h-6 stroke-[2.5]" />
              </div>
              <h3 className="text-base font-black text-[#0F172A]">Remove All Gifts?</h3>
              <p className="text-xs text-[#64748B] mt-1">
                Are you sure you want to remove ALL gifts from Send Gifting? The Send Gift catalog will be completely emptied until new gifts are added.
              </p>

              <div className="mt-5 flex items-center space-x-2">
                <button
                  onClick={() => setShowClearAllAdminModal(false)}
                  className="flex-1 py-2 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-xs font-bold text-[#475569] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmClearAllAdmin}
                  disabled={isClearingAllAdmin}
                  className="flex-1 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-xs font-black text-white shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {isClearingAllAdmin ? 'Clearing...' : 'Yes, Remove All'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 6. TEST GIFT PREVIEW MODAL */}
      <GiftPreviewModal
        gift={testModalGift}
        isOpen={isTestModalOpen}
        onClose={() => setIsTestModalOpen(false)}
        onTriggerFullPreview={(g) => previewGift(g, true)}
        onUpdateGift={(updated) => setTestModalGift(updated)}
      />
    </div>
  );
};
