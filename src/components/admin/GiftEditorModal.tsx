import React, { useState, useEffect, useRef } from 'react';
import {
  ManagedGift,
  GiftEffectType,
  GiftOverlayEffectType,
  GiftEffectPosition,
  GiftEffectEntry,
  GiftEffectExit,
  GiftEffectBlendMode,
  GiftEffectSettings,
  DEFAULT_HELICOPTER_EFFECT,
  GiftCategoryDef,
  User,
} from '../../types';
import { GiftEffectLayer } from '../common/GiftEffectLayer';
import { generateVideoFromPromptAndImage } from '../../services/imageToVideoEngine';
import {
  X,
  Sparkles,
  Gem,
  Image as ImageIcon,
  Film,
  Music,
  Sliders,
  Calendar,
  Shield,
  Check,
  AlertCircle,
  Play,
  RotateCcw,
  Zap,
  Globe,
  Radio,
  Clock,
  Layers,
  Plus,
  Upload,
  Eye,
  FileVideo,
  FileAudio,
  Wand2,
  RefreshCw,
  CheckCircle2,
  Flame,
  Maximize2,
  SlidersHorizontal,
  Info,
  Heart,
  Timer,
  Move,
  Smile,
  Shuffle,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { GiftPreviewModal } from './GiftPreviewModal';
import {
  UniversalGiftPlayer,
  detectGiftFormat,
  SupportedGiftFormat,
} from '../common/UniversalGiftPlayer';
import { StagedMediaGrid, StagedMediaFile } from './StagedMediaGrid';
import { makePosterSvgDataUri } from '../../utils/freshPlaceholders';

// Sample Media Assets for fast admin 1-click testing
const SAMPLE_MEDIA_PRESETS = {
  videos: [
    {
      name: 'Galaxy Stars MP4',
      url: 'https://assets.mixkit.co/videos/preview/mixkit-stars-in-space-1610-large.mp4',
    },
    {
      name: 'Grand Fireworks MP4',
      url: 'https://assets.mixkit.co/videos/preview/mixkit-fireworks-illuminating-the-beach-sky-4157-large.mp4',
    },
    {
      name: 'Golden Energy MP4',
      url: 'https://assets.mixkit.co/videos/preview/mixkit-abstract-fast-flight-through-golden-lines-and-rings-42618-large.mp4',
    },
  ],
  animations: [
    {
      name: 'Royal Crown GIF',
      url: 'https://media.giphy.com/media/26AHONQ79FdWZhAI0/giphy.gif',
    },
    {
      name: 'Sparkle Burst GIF',
      url: 'https://media.giphy.com/media/l41lT4n6ylgW2hh04/giphy.gif',
    },
    {
      name: 'Heart Flame GIF',
      url: 'https://media.giphy.com/media/3o7TKMt1VVNkHV2PaE/giphy.gif',
    },
  ],
  sounds: [
    {
      name: 'Grand Fanfare',
      url: 'https://assets.mixkit.co/active_storage/sfx/2874/2874-preview.mp3',
    },
    {
      name: 'Chime & Sparkle',
      url: 'https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3',
    },
  ],
};

interface GiftEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (giftData: Partial<ManagedGift>) => Promise<boolean>;
  initialGift?: ManagedGift | null;
  categories: GiftCategoryDef[];
  onAddNewCategory?: (name: string) => Promise<void>;
  onPreviewLive: (gift: ManagedGift) => void;
}

// Icon Presets for convenient admin creation (includes Helicopter)
const ICON_PRESETS = [
  { icon: '🚁', name: 'Helicopter', type: 'luxury' },
  { icon: '🌹', name: 'Rose', type: 'romantic' },
  { icon: '💎', name: 'Diamond', type: 'luxury' },
  { icon: '👑', name: 'Crown', type: 'vip' },
  { icon: '🏎️', name: 'Supercar', type: 'luxury' },
  { icon: '🏰', name: 'Palace', type: 'svip' },
  { icon: '🚀', name: 'Rocket', type: 'event' },
  { icon: '🎆', name: 'Fireworks', type: 'festival' },
  { icon: '💖', name: 'Heart Flame', type: 'love' },
  { icon: '🦄', name: 'Pegasus', type: 'special' },
  { icon: '🌾', name: 'Magic Wheat', type: 'activity' },
  { icon: '🏆', name: 'Gold Trophy', type: 'luxury' },
  { icon: '💍', name: 'Diamond Ring', type: 'intimate' },
  { icon: '🦁', name: 'Golden Lion', type: 'vip' },
  { icon: '🎸', name: 'Neon Guitar', type: 'activity' },
  { icon: '✨', name: 'Star Wand', type: 'classic' },
  { icon: '🎁', name: 'Surprise Box', type: 'popular' },
  { icon: '🐉', name: 'Dragon Spirit', type: 'svip' },
  { icon: '🪔', name: 'Diwali Diya', type: 'festival' },
  { icon: '🪐', name: 'Saturn Ring', type: 'special' },
  { icon: '🍾', name: 'Champagne', type: 'luxury' },
];

export const GiftEditorModal: React.FC<GiftEditorModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialGift,
  categories,
  onAddNewCategory,
  onPreviewLive,
}) => {
  const isEditing = !!initialGift;

  // Active section tab: basic | media | effects | access
  const [activeTab, setActiveTab] = useState<'basic' | 'media' | 'effects' | 'access'>('basic');

  // Form states
  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [category, setCategory] = useState('Classic');
  const [price, setPrice] = useState<number>(100);
  const [description, setDescription] = useState('');
  const [active, setActive] = useState<boolean>(true);

  // Media (Supports SVGA, VAP, MP4, PAG, JSON, WEBP, MOV)
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [icon, setIcon] = useState('🎁');
  const [iconMode, setIconMode] = useState<'gallery' | 'emoji'>('gallery');
  const iconFileInputRef = useRef<HTMLInputElement>(null);
  const universalGalleryInputRef = useRef<HTMLInputElement>(null);
  const svgaInputRef = useRef<HTMLInputElement>(null);
  const vapInputRef = useRef<HTMLInputElement>(null);
  const pagInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const movInputRef = useRef<HTMLInputElement>(null);
  const [animationType, setAnimationType] = useState('sparkle');
  const [animationUrl, setAnimationUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [svgaUrl, setSvgaUrl] = useState('');
  const [vapUrl, setVapUrl] = useState('');
  const [pagUrl, setPagUrl] = useState('');
  const [jsonUrl, setJsonUrl] = useState('');
  const [movUrl, setMovUrl] = useState('');
  const [assetType, setAssetType] = useState<string>('video');
  const [soundUrl, setSoundUrl] = useState('');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [vibrationEnabled, setVibrationEnabled] = useState<boolean>(true);
  const [loopEnabled, setLoopEnabled] = useState<boolean>(false);
  const [removeBlackBg, setRemoveBlackBg] = useState<boolean>(initialGift?.removeBlackBg ?? true);
  const [stagedMediaFiles, setStagedMediaFiles] = useState<StagedMediaFile[]>([]);
  const [isCommittingStaged, setIsCommittingStaged] = useState<boolean>(false);

  // Effects
  const [effectType, setEffectType] = useState<GiftEffectType>('NORMAL');
  const [fullScreenEffect, setFullScreenEffect] = useState<boolean>(false);
  const [roomBroadcast, setRoomBroadcast] = useState<boolean>(false);
  const [globalBroadcast, setGlobalBroadcast] = useState<boolean>(false);
  const [showSenderReceiverName, setShowSenderReceiverName] = useState<boolean>(true);
  const [animationDuration, setAnimationDuration] = useState<number>(3.5);
  const [effectPriority, setEffectPriority] = useState<number>(1);

  // Access & Scheduling
  const [vipOnly, setVipOnly] = useState<boolean>(false);
  const [svipOnly, setSvipOnly] = useState<boolean>(false);
  const [eventGift, setEventGift] = useState<boolean>(false);
  const [limitedGift, setLimitedGift] = useState<boolean>(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // New Category inline creation state
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  // Saving indicator & error
  const [isSaving, setIsSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Section: Gift Effect Settings State
  const [giftEffectSettings, setGiftEffectSettings] = useState<GiftEffectSettings>(DEFAULT_HELICOPTER_EFFECT);
  const [effectPreviewKey, setEffectPreviewKey] = useState<number>(0);
  const [isEffectPreviewPlaying, setIsEffectPreviewPlaying] = useState<boolean>(true);
  const [saveEffectStatus, setSaveEffectStatus] = useState<string | null>(null);

  // Live Preview Modal State inside editor
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);

  // AI Prompt Image-to-Video Engine State
  const [editorPrompt, setEditorPrompt] = useState('Epic dragon breathing golden fire with neon smoke and flying diamond embers');
  const [isGeneratingVideoFromPrompt, setIsGeneratingVideoFromPrompt] = useState(false);
  const [editorVideoGenProgress, setEditorVideoGenProgress] = useState(0);
  const [editorVideoGenStatus, setEditorVideoGenStatus] = useState('');

  const handleGenerateVideoFromEditorPrompt = async () => {
    if (isGeneratingVideoFromPrompt) return;
    if (!editorPrompt.trim()) {
      setValidationError('Please enter an animation prompt (e.g. dragon breathing fire)');
      return;
    }

    const sourceImage =
      thumbnailUrl.trim() ||
      makePosterSvgDataUri('Gift Art', '#6366F1', '#8B5CF6', '#FDE047');

    soundEngine.playClick();
    setIsGeneratingVideoFromPrompt(true);
    setEditorVideoGenProgress(5);
    setEditorVideoGenStatus('Analyzing prompt visual dynamics...');

    try {
      const { videoUrl: generatedUrl } = await generateVideoFromPromptAndImage(
        sourceImage,
        editorPrompt.trim(),
        {
          durationSec: 3.0,
          fps: 30,
          width: 480,
          height: 480,
          onProgress: (p, status) => {
            setEditorVideoGenProgress(p);
            setEditorVideoGenStatus(status);
          },
        }
      );

      setVideoUrl(generatedUrl);
      if (!thumbnailUrl.trim()) {
        setThumbnailUrl(sourceImage);
      }
      soundEngine.playLevelUp();
    } catch (err: any) {
      console.error('Video generation error:', err);
    } finally {
      setIsGeneratingVideoFromPrompt(false);
      setEditorVideoGenProgress(100);
    }
  };

  // Open Preview Modal ensuring user gesture registers immediately
  const handleOpenPreview = () => {
    soundEngine.playClick();
    const draft = getCurrentDraftGift();
    setIsPreviewModalOpen(true);
    if (onPreviewLive) {
      onPreviewLive(draft);
    }
  };

  // Helper to sync selected media asset into GiftEditorModal state
  const applyMediaToEditor = (format: SupportedGiftFormat, url: string, fileName?: string) => {
    setAssetType(format);
    if (format === 'svga') {
      setSvgaUrl(url);
      setAnimationUrl(url);
    } else if (format === 'vap') {
      setVapUrl(url);
      setVideoUrl(url);
      setAnimationUrl(url);
    } else if (format === 'pag') {
      setPagUrl(url);
      setAnimationUrl(url);
    } else if (format === 'json') {
      setJsonUrl(url);
      setAnimationUrl(url);
    } else if (format === 'webp') {
      setAnimationUrl(url);
      if (!thumbnailUrl) setThumbnailUrl(url);
    } else if (format === 'mov') {
      setMovUrl(url);
      setVideoUrl(url);
      setAnimationUrl(url);
    } else if (format === 'mp4') {
      setVideoUrl(url);
      setAnimationUrl(url);
    } else if (format === 'gif') {
      setAnimationUrl(url);
      if (!thumbnailUrl) setThumbnailUrl(url);
    } else if (format === 'image') {
      setThumbnailUrl(url);
      setIcon(url);
    }

    if (fileName) {
      const cleanName = fileName.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
      if (!name.trim() || name === 'Untitled Gift') {
        setName(cleanName.charAt(0).toUpperCase() + cleanName.slice(1));
      }
      if (!id.trim() || id.startsWith('gift_')) {
        setId(cleanName.toLowerCase().replace(/[^a-z0-9_-]/g, '_'));
      }
    }

    if (icon === '🎁') {
      if (format === 'svga') setIcon('✨');
      else if (format === 'vap') setIcon('⚡');
      else if (format === 'pag') setIcon('💫');
      else if (format === 'json') setIcon('🔮');
      else if (format === 'mov' || format === 'mp4') setIcon('🎬');
      else if (format === 'webp' || format === 'image') setIcon(url);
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
        applyMediaToEditor(chosen.format, chosen.previewUrl, chosen.name);
        soundEngine.playSuccess();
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
        applyMediaToEditor(remaining[0].format, remaining[0].previewUrl, remaining[0].name);
      }
      return remaining;
    });
    soundEngine.playClick();
  };

  // Clear all staged files
  const handleClearAllStagedFiles = () => {
    setStagedMediaFiles([]);
    soundEngine.playClick();
  };

  // Set file as gift icon
  const handleSetAsIcon = (staged: StagedMediaFile) => {
    setIcon(staged.previewUrl);
    setThumbnailUrl(staged.previewUrl);
    soundEngine.playSuccess();
  };

  // Commit all staged files
  const handleCommitStagedSelection = () => {
    if (stagedMediaFiles.length === 0) return;
    setIsCommittingStaged(true);
    try {
      soundEngine.playSuccess();
    } finally {
      setIsCommittingStaged(false);
    }
  };

  // Universal Gallery Upload Handler: Multi-File Selection (Supports SVGA, VAP, MP4, PAG, JSON, WEBP, MOV)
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

    const primaryCandidate = newStagedList[0];
    if (primaryCandidate) {
      applyMediaToEditor(primaryCandidate.format, primaryCandidate.previewUrl, primaryCandidate.name);
    }

    soundEngine.playSuccess();
    e.target.value = '';
  };

  // Upload Icon directly from Device Gallery (Supports SVGA, VAP, MP4, PAG, JSON, WEBP, MOV)
  const handleIconFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (['svga', 'vap', 'mp4', 'pag', 'json', 'mov'].includes(ext)) {
      handleUniversalGalleryUpload(e);
      return;
    }

    soundEngine.playClick();
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setIcon(dataUrl);
        if (!thumbnailUrl) {
          setThumbnailUrl(dataUrl);
        }
        if (ext === 'webp') {
          setAnimationUrl(dataUrl);
        }
        soundEngine.playSuccess();
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Safe file upload handler that works with images, gifs, webm, mp4, and audio
  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'thumbnail' | 'animation' | 'video' | 'sound'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    soundEngine.playClick();
    // For smaller files (<8MB), FileReader Data URL provides unbreakable persistent base64
    // For larger files, createObjectURL is used
    if (file.size > 8 * 1024 * 1024) {
      const objUrl = URL.createObjectURL(file);
      if (target === 'thumbnail') setThumbnailUrl(objUrl);
      else if (target === 'animation') setAnimationUrl(objUrl);
      else if (target === 'video') setVideoUrl(objUrl);
      else if (target === 'sound') setSoundUrl(objUrl);
    } else {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (target === 'thumbnail') setThumbnailUrl(result);
        else if (target === 'animation') setAnimationUrl(result);
        else if (target === 'video') setVideoUrl(result);
        else if (target === 'sound') setSoundUrl(result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Safe file upload for Gift Effect Layer (PNG, WebP, GIF, Lottie JSON, WebM with transparency, MP4)
  const handleCustomEffectUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    soundEngine.playClick();
    const isVideo = file.type.includes('video') || file.name.endsWith('.mp4') || file.name.endsWith('.webm');
    const isGif = file.type.includes('gif') || file.name.endsWith('.gif');
    const isLottie = file.name.endsWith('.json') || file.type.includes('json');

    if (file.size > 15 * 1024 * 1024) {
      const objUrl = URL.createObjectURL(file);
      setGiftEffectSettings((prev) => ({
        ...prev,
        effectType: 'Custom Effect',
        customAssetUrl: objUrl,
        customAssetType: isVideo ? 'video' : isGif ? 'gif' : isLottie ? 'lottie' : 'image',
      }));
    } else {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        setGiftEffectSettings((prev) => ({
          ...prev,
          effectType: 'Custom Effect',
          customAssetUrl: result,
          customAssetType: isVideo ? 'video' : isGif ? 'gif' : isLottie ? 'lottie' : 'image',
        }));
      };
      reader.readAsDataURL(file);
    }
    setEffectPreviewKey((prev) => prev + 1);
    setIsEffectPreviewPlaying(true);
  };

  // 1-Click Action: Save Effect Settings Button
  const handleSaveEffectSettings = async () => {
    soundEngine.playClick();
    const draft = getCurrentDraftGift();
    setIsSaving(true);
    try {
      const ok = await onSave(draft);
      if (ok) {
        setSaveEffectStatus('✓ Effect Settings saved to gift successfully! ✨');
        setTimeout(() => setSaveEffectStatus(null), 3500);
      }
    } finally {
      setIsSaving(false);
    }
  };

  // 1-Click Action: Reset Effect Button
  const handleResetEffect = () => {
    soundEngine.playClick();
    setGiftEffectSettings({
      effectType: 'None',
      sizePercent: 100,
      position: 'center',
      entryAnimation: 'burst',
      exitAnimation: 'fade_out',
      duration: 3,
      delay: 0,
      opacity: 100,
      blendMode: 'screen',
      loop: false,
    });
    setEffectPreviewKey((prev) => prev + 1);
    setIsEffectPreviewPlaying(true);
    setSaveEffectStatus('Effect reset to None.');
    setTimeout(() => setSaveEffectStatus(null), 2500);
  };

  // 1-Click Action: Apply Helicopter Test Preset
  const handleApplyHelicopterPreset = () => {
    soundEngine.playClick();
    setGiftEffectSettings({
      effectType: 'Light Burst',
      sizePercent: 100,
      position: 'center',
      entryAnimation: 'burst',
      exitAnimation: 'fade_out',
      duration: 3,
      delay: 0.5,
      opacity: 100,
      blendMode: 'screen',
      loop: false,
    });
    if (!name || name === 'Untitled Gift') setName('Sky Helicopter');
    if (!icon || icon === '🎁') setIcon('🚁');
    setEffectPreviewKey((prev) => prev + 1);
    setIsEffectPreviewPlaying(true);
    setSaveEffectStatus('🚁 Helicopter Preset Loaded: Light Burst, 100%, Center, 0.5s Delay, 3s Duration, Fade Out, Loop Off');
    setTimeout(() => setSaveEffectStatus(null), 4000);
  };

  // Replay mini live preview inside section
  const handleReplayEffectPreview = () => {
    soundEngine.playClick();
    setIsEffectPreviewPlaying(false);
    setTimeout(() => {
      setEffectPreviewKey((prev) => prev + 1);
      setIsEffectPreviewPlaying(true);
    }, 120);
  };

  // Initialize or populate form
  useEffect(() => {
    if (initialGift) {
      setName(initialGift.name || '');
      setId(initialGift.id || '');
      setCategory(initialGift.category || 'Classic');
      setPrice(initialGift.price ?? initialGift.diamondPrice ?? 100);
      setDescription(initialGift.description || '');
      setActive(initialGift.active !== false);
      setThumbnailUrl(initialGift.thumbnailUrl || '');
      setIcon(initialGift.icon || '🎁');
      setAnimationType(initialGift.animationType || 'sparkle');
      setAnimationUrl(initialGift.animationUrl || '');
      setVideoUrl(initialGift.videoUrl || '');
      setSvgaUrl(initialGift.svgaUrl || (initialGift.assetType === 'svga' ? initialGift.animationUrl : '') || '');
      setVapUrl(initialGift.vapUrl || (initialGift.assetType === 'vap' ? initialGift.animationUrl : '') || '');
      setPagUrl(initialGift.pagUrl || (initialGift.assetType === 'pag' ? initialGift.animationUrl : '') || '');
      setJsonUrl(initialGift.jsonUrl || (initialGift.assetType === 'json' ? initialGift.animationUrl : '') || '');
      setMovUrl(initialGift.movUrl || (initialGift.assetType === 'mov' ? initialGift.animationUrl : '') || '');
      setAssetType(initialGift.assetType || (initialGift.videoUrl ? 'mp4' : initialGift.animationUrl ? 'svga' : 'image'));
      setSoundUrl(initialGift.soundUrl || '');
      setSoundEnabled(initialGift.soundEnabled ?? true);
      setVibrationEnabled(initialGift.vibrationEnabled ?? true);
      setLoopEnabled(initialGift.loopEnabled ?? false);
      setEffectType(initialGift.effectType || 'NORMAL');
      setFullScreenEffect(initialGift.fullScreenEffect ?? false);
      setRoomBroadcast(initialGift.roomBroadcast ?? false);
      setGlobalBroadcast(initialGift.globalBroadcast ?? false);
      setShowSenderReceiverName(initialGift.showSenderReceiverName ?? true);
      setAnimationDuration(initialGift.animationDuration || 3.5);
      setEffectPriority(initialGift.effectPriority || 1);
      setVipOnly(initialGift.vipOnly ?? false);
      setSvipOnly(initialGift.svipOnly ?? false);
      setEventGift(initialGift.eventGift ?? false);
      setLimitedGift(initialGift.limitedGift ?? false);
      setStartDate(initialGift.startDate || '');
      setEndDate(initialGift.endDate || '');
      if (initialGift.effectSettings) {
        setGiftEffectSettings(initialGift.effectSettings);
      } else {
        setGiftEffectSettings(DEFAULT_HELICOPTER_EFFECT);
      }

      // Populate existing active media as first staged item if present
      const existingActiveUrl =
        initialGift.animationUrl ||
        initialGift.svgaUrl ||
        initialGift.vapUrl ||
        initialGift.pagUrl ||
        initialGift.jsonUrl ||
        initialGift.movUrl ||
        initialGift.videoUrl ||
        initialGift.thumbnailUrl;

      if (existingActiveUrl) {
        const detectedFmt = (initialGift.assetType as any) || 'video';
        setStagedMediaFiles([
          {
            id: `existing-${initialGift.id}`,
            file: new File([], initialGift.name || 'Current Asset'),
            name: `${initialGift.name} (${String(detectedFmt).toUpperCase()})`,
            format: detectedFmt,
            previewUrl: existingActiveUrl,
            size: 0,
            sizeFormatted: 'Active File',
            isPrimary: true,
            uploadedAt: initialGift.createdAt || new Date().toISOString(),
          },
        ]);
      } else {
        setStagedMediaFiles([]);
      }
    } else {
      // Auto-generate unique ID for new gift
      const uniqueId = `gift_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
      setName('');
      setId(uniqueId);
      setCategory('Classic');
      setPrice(100);
      setDescription('');
      setActive(true);
      setThumbnailUrl('');
      setIcon('🎁');
      setAnimationType('sparkle');
      setAnimationUrl('');
      setVideoUrl('');
      setSvgaUrl('');
      setVapUrl('');
      setPagUrl('');
      setJsonUrl('');
      setMovUrl('');
      setAssetType('video');
      setSoundUrl('');
      setSoundEnabled(true);
      setVibrationEnabled(true);
      setLoopEnabled(false);
      setEffectType('NORMAL');
      setFullScreenEffect(false);
      setRoomBroadcast(false);
      setGlobalBroadcast(false);
      setAnimationDuration(3.5);
      setEffectPriority(1);
      setVipOnly(false);
      setSvipOnly(false);
      setEventGift(false);
      setLimitedGift(false);
      setStartDate('');
      setEndDate('');
      setGiftEffectSettings(DEFAULT_HELICOPTER_EFFECT);
      setStagedMediaFiles([]);
    }
    setValidationError(null);
  }, [initialGift, isOpen]);

  // Adjust effect flags automatically when effect scale changes
  const handleEffectTypeChange = (type: GiftEffectType) => {
    setEffectType(type);
    if (type === 'NORMAL') {
      setFullScreenEffect(false);
      setRoomBroadcast(false);
      setGlobalBroadcast(false);
      setAnimationDuration(3);
    } else if (type === 'LARGE') {
      setFullScreenEffect(false);
      setRoomBroadcast(true);
      setGlobalBroadcast(false);
      setAnimationDuration(4);
    } else if (type === 'FULL SCREEN') {
      setFullScreenEffect(true);
      setRoomBroadcast(true);
      setGlobalBroadcast(false);
      setAnimationDuration(5);
    } else if (type === 'ROOM BROADCAST') {
      setFullScreenEffect(true);
      setRoomBroadcast(true);
      setGlobalBroadcast(false);
      setAnimationDuration(5);
    } else if (type === 'GLOBAL/BROAD EFFECT') {
      setFullScreenEffect(true);
      setRoomBroadcast(true);
      setGlobalBroadcast(true);
      setAnimationDuration(6);
    }
  };

  const handleCreateCategorySubmit = async () => {
    if (!newCatName.trim()) return;
    if (onAddNewCategory) {
      await onAddNewCategory(newCatName.trim());
      setCategory(newCatName.trim());
      setNewCatName('');
      setIsAddingCategory(false);
    }
  };

  // Compile current state into draft ManagedGift
  const getCurrentDraftGift = (): ManagedGift => {
    const primaryAnimUrl = svgaUrl || vapUrl || pagUrl || jsonUrl || movUrl || videoUrl || animationUrl;
    return {
      id: id.trim() || `gift_${Date.now()}`,
      name: name.trim() || 'Untitled Gift',
      category: category as any,
      price: Math.max(1, Number(price) || 1),
      diamondPrice: Math.max(1, Number(price) || 1),
      coinPrice: Math.max(1, (Number(price) || 1) * 10),
      currency: 'Diamonds',
      icon: icon || '🎁',
      thumbnailUrl: thumbnailUrl.trim() || icon,
      animationType,
      animationUrl: primaryAnimUrl.trim(),
      videoUrl: (videoUrl || vapUrl || movUrl).trim(),
      svgaUrl: svgaUrl.trim(),
      vapUrl: vapUrl.trim(),
      pagUrl: pagUrl.trim(),
      jsonUrl: jsonUrl.trim(),
      movUrl: movUrl.trim(),
      assetType: assetType as any,
      soundUrl: soundUrl.trim(),
      description: description.trim(),
      active,
      effectType,
      fullScreenEffect,
      roomBroadcast,
      globalBroadcast,
      showSenderReceiverName,
      soundEnabled,
      vibrationEnabled,
      loopEnabled,
      animationDuration: Number(animationDuration) || 3.5,
      effectPriority: Number(effectPriority) || 1,
      vipOnly,
      svipOnly,
      eventGift,
      limitedGift,
      removeBlackBg,
      transparentBg: removeBlackBg,
      blendMode: removeBlackBg ? 'screen' : 'normal',
      startDate,
      endDate,
      effectSettings: giftEffectSettings,
      createdAt: initialGift?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setValidationError('Please enter a Gift Name.');
      setActiveTab('basic');
      return;
    }
    if (price <= 0) {
      setValidationError('Price must be greater than 0 Diamonds.');
      setActiveTab('basic');
      return;
    }

    setValidationError(null);
    setIsSaving(true);
    soundEngine.playClick();

    const payload = getCurrentDraftGift();
    const success = await onSave(payload);
    setIsSaving(false);
    if (success) {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/45 backdrop-blur-md overflow-y-auto animate-in fade-in">
      <div className="relative w-full max-w-lg rounded-2xl bg-white border border-[#E2E8F0] text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.16)] my-auto flex flex-col max-h-[92vh] overflow-hidden">
        {/* Top Header Banner */}
        <div
          className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between shrink-0"
          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
        >
          <div className="flex items-center space-x-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shadow-sm"
              style={{ background: 'linear-gradient(135deg, #6366F1, #8B5CF6)' }}
            >
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-black text-[#0F172A] flex items-center gap-1.5">
                {isEditing ? 'Edit Gift' : 'New Gift Editor'}
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-[#6366F1] border border-indigo-200">
                  Real-time Sync ⚡
                </span>
              </h2>
              <p className="text-[10px] text-[#64748B]">
                Configure gift assets, pricing, effects &amp; broadcast settings
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-[#64748B] hover:text-[#0F172A] hover:bg-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center px-4 pt-2 bg-[#F8FAFC] border-b border-[#E2E8F0] shrink-0 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab('basic')}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'basic'
                ? 'border-[#6366F1] text-[#6366F1]'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Gem className="w-3.5 h-3.5" /> 1. Basics &amp; Price
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('media')}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'media'
                ? 'border-[#6366F1] text-[#6366F1]'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" /> 2. Media &amp; Sounds
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('effects')}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'effects'
                ? 'border-[#6366F1] text-[#6366F1]'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" /> 3. Effect Scale
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('access')}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'access'
                ? 'border-[#6366F1] text-[#6366F1]'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Shield className="w-3.5 h-3.5" /> 4. VIP &amp; Events
          </button>
        </div>

        {/* Validation Error banner */}
        {validationError && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Form Body Container */}
        <form onSubmit={handlePublishSubmit} className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* TAB 1: BASIC INFORMATION & PRICING */}
          {activeTab === 'basic' && (
            <div className="space-y-3.5 animate-in fade-in">
              {/* Gift Name */}
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">
                  Gift Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Royal Crown, Diwali Diya, Supercar"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder:text-[#94A3B8] text-sm focus:outline-none focus:border-[#6366F1]"
                  required
                />
              </div>

              {/* Gift Icon Selection & Live Preview (User Request: Add icone system kro, gallery se icone add ho) */}
              <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <label className="text-[11px] font-black text-[#6366F1] flex items-center gap-1.5 uppercase tracking-wide">
                    <Smile className="w-3.5 h-3.5 text-[#6366F1]" /> Gift Icon System (Icon सेट करें) *
                  </label>

                  {/* Mode Switcher: Gallery vs Emoji */}
                  <div className="flex items-center p-0.5 rounded-xl bg-white border border-[#E2E8F0] text-[10px]">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setIconMode('gallery');
                      }}
                      className={`px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1 cursor-pointer ${
                        iconMode === 'gallery'
                          ? 'text-white shadow-2xs font-black'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                      style={
                        iconMode === 'gallery'
                          ? { background: 'linear-gradient(135deg, #6366F1, #8B5CF6)' }
                          : undefined
                      }
                    >
                      <ImageIcon className="w-3 h-3" />
                      <span>🖼️ Gallery / Image</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setIconMode('emoji');
                      }}
                      className={`px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1 cursor-pointer ${
                        iconMode === 'emoji'
                          ? 'text-white shadow-2xs font-black'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                      style={
                        iconMode === 'emoji'
                          ? { background: 'linear-gradient(135deg, #6366F1, #8B5CF6)' }
                          : undefined
                      }
                    >
                      <Smile className="w-3 h-3" />
                      <span>😀 Emoji / Symbol</span>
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
                      <div className="absolute -inset-1 bg-gradient-to-r from-indigo-400 to-violet-400 rounded-2xl blur-xs opacity-40 group-hover:opacity-70 transition duration-300" />
                      <div className="relative w-16 h-16 rounded-2xl bg-white border-2 border-[#6366F1] flex items-center justify-center overflow-hidden shadow-sm select-none">
                        {icon && (icon.startsWith('http') || icon.startsWith('data:') || icon.startsWith('blob:') || icon.startsWith('/')) ? (
                          <img
                            src={icon}
                            alt="Gift Icon"
                            className="w-full h-full object-contain p-1"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="text-3xl select-none">{icon || '🎁'}</span>
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center space-x-1.5">
                        <span className="text-[10.5px] font-black text-[#0F172A]">Active Icon</span>
                        <span
                          className={`text-[8.5px] font-black uppercase px-1.5 py-0.2 rounded-full border ${
                            icon && (icon.startsWith('http') || icon.startsWith('data:') || icon.startsWith('blob:') || icon.startsWith('/'))
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-indigo-50 text-[#6366F1] border-indigo-200'
                          }`}
                        >
                          {icon && (icon.startsWith('http') || icon.startsWith('data:') || icon.startsWith('blob:') || icon.startsWith('/'))
                            ? 'Gallery Image'
                            : 'Emoji'}
                        </span>
                      </div>
                      <span className="text-[9px] text-[#64748B] block mt-0.5">
                        Gift Tray &amp; Banner Symbol
                      </span>
                      {icon !== '🎁' && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setIcon('🎁');
                          }}
                          className="text-[9px] font-bold text-[#6366F1] hover:underline mt-0.5 cursor-pointer block"
                        >
                          Reset to Default
                        </button>
                      )}
                    </div>
                  </div>

                  {/* MODE 1: GALLERY & DEVICE UPLOAD */}
                  {iconMode === 'gallery' ? (
                    <div className="flex-1 w-full space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Device Gallery Upload Button */}
                        <button
                          type="button"
                          onClick={() => iconFileInputRef.current?.click()}
                          className="flex-1 py-2 px-3 rounded-xl text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm transition active:scale-95 cursor-pointer"
                          style={{ background: 'linear-gradient(135deg, #6366F1, #8B5CF6)' }}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload from Gallery (गैलरी से आइकॉन जोड़ें)</span>
                        </button>
                      </div>

                      {/* Direct Image URL input */}
                      <div className="flex items-center space-x-1.5">
                        <input
                          type="text"
                          value={icon.startsWith('http') || icon.startsWith('data:') ? icon : ''}
                          onChange={(e) => setIcon(e.target.value)}
                          placeholder="Or paste image URL (https://... or PNG/SVG)"
                          className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#6366F1] font-mono"
                        />
                      </div>
                      <span className="text-[9px] text-[#64748B] block leading-tight">
                        Upload SVGA, VAP, MP4, PAG, JSON, WebP, MOV, SVG, or PNG from your phone/desktop gallery.
                      </span>
                    </div>
                  ) : (
                    /* MODE 2: EMOJI / SYMBOL */
                    <div className="flex-1 w-full space-y-1.5">
                      <div className="flex items-center space-x-1.5">
                        <input
                          type="text"
                          value={icon.startsWith('http') || icon.startsWith('data:') ? '' : icon}
                          onChange={(e) => setIcon(e.target.value)}
                          placeholder="Type or paste emoji e.g. 🚁, 🏎️, 👑, 💎"
                          maxLength={8}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] font-bold focus:outline-none focus:border-[#6366F1] placeholder:text-[#94A3B8]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            const randomPreset = ICON_PRESETS[Math.floor(Math.random() * ICON_PRESETS.length)];
                            setIcon(randomPreset.icon);
                            if (!name) setName(randomPreset.name);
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

                {/* Quick Icon Presets Palette */}
                <div className="mt-2.5 pt-2 border-t border-[#E2E8F0]">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[9.5px] font-bold text-[#64748B] uppercase tracking-wider">
                      {iconMode === 'gallery' ? 'Fast Image / 3D Presets:' : 'Quick Emojis:'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto p-1 rounded-xl bg-white border border-[#E2E8F0]">
                    {ICON_PRESETS.map((preset) => {
                      const isSelected = icon === preset.icon;
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setIcon(preset.icon);
                            if (!name) setName(preset.name);
                          }}
                          className={`px-2 py-1 rounded-xl text-xs flex items-center gap-1 transition border cursor-pointer select-none ${
                            isSelected
                              ? 'text-white border-indigo-500 shadow-xs font-black'
                              : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:bg-indigo-50 hover:text-[#0F172A]'
                          }`}
                          style={
                            isSelected
                              ? { background: 'linear-gradient(135deg, #6366F1, #8B5CF6)' }
                              : undefined
                          }
                          title={preset.name}
                        >
                          <span className="text-base">{preset.icon}</span>
                          <span className="text-[9px] font-bold">{preset.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Gift ID & Auto Generation */}
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-[#475569] mb-1">
                    Unique Gift ID <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={id}
                    onChange={(e) => setId(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                    placeholder="gift_unique_id"
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-mono text-xs focus:outline-none focus:border-[#6366F1]"
                    required
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() =>
                      setId(
                        `gift_${(name.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'item').slice(
                          0,
                          12
                        )}_${Date.now().toString(36).slice(-4)}`
                      )
                    }
                    className="w-full py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[11px] font-bold text-indigo-700 transition cursor-pointer"
                  >
                    Auto Generate
                  </button>
                </div>
              </div>

              {/* Price in Diamonds & Currency */}
              <div className="p-3 rounded-xl bg-cyan-50/70 border border-cyan-200 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-cyan-800 flex items-center gap-1.5">
                    <Gem className="w-3.5 h-3.5 text-cyan-600" /> Gift Price (Diamonds){' '}
                    <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[10px] text-[#64748B]">Currency: Diamonds 💎</span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={price}
                    onChange={(e) => setPrice(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-cyan-200 text-cyan-900 font-black text-lg tabular-nums focus:outline-none focus:border-cyan-500"
                    required
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-cyan-600 pointer-events-none">
                    Diamonds
                  </span>
                </div>
                {/* Price Quick Selection Pills */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[10, 50, 100, 500, 1000, 2500, 5000, 10000, 25000, 50000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPrice(preset)}
                      className={`text-[10px] px-2 py-0.5 rounded-md font-bold tabular-nums transition cursor-pointer ${
                        price === preset
                          ? 'bg-cyan-600 text-white shadow-xs'
                          : 'bg-white border border-[#E2E8F0] text-[#475569] hover:bg-cyan-50'
                      }`}
                    >
                      {preset.toLocaleString()} 💎
                    </button>
                  ))}
                </div>
              </div>

              {/* Category Selector with inline addition */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-[#475569]">Gift Category</label>
                  <button
                    type="button"
                    onClick={() => setIsAddingCategory(!isAddingCategory)}
                    className="text-[10px] font-bold text-[#6366F1] hover:text-indigo-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Category
                  </button>
                </div>

                {isAddingCategory && (
                  <div className="mb-2 p-2 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center gap-2">
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="New category name..."
                      className="flex-1 px-2.5 py-1 text-xs rounded-lg bg-white border border-[#E2E8F0] text-[#0F172A] focus:outline-none focus:border-[#6366F1]"
                    />
                    <button
                      type="button"
                      onClick={handleCreateCategorySubmit}
                      className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-xs font-bold text-white cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingCategory(false)}
                      className="p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs focus:outline-none focus:border-[#6366F1]"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name} className="bg-white text-[#0F172A]">
                      {cat.icon || '🏷️'} {cat.name}
                    </option>
                  ))}
                </select>

                {/* Quick 1-Click Send Gift Category Chips */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[
                    { name: 'Classic', icon: '👑', label: 'Classic' },
                    { name: 'Activity', icon: '🌾', label: 'Activity' },
                    { name: 'Interaction', icon: '🎲', label: 'Interaction' },
                    { name: 'Intimate', icon: '💖', label: 'Intimate' },
                    { name: 'CP Gifting', icon: '👩‍❤️‍👨', label: 'CP Gifting' },
                    { name: 'Popular', icon: '🔥', label: 'Popular' },
                  ].map((chip) => {
                    const isSelected = category.toLowerCase() === chip.name.toLowerCase();
                    return (
                      <button
                        key={chip.name}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setCategory(chip.name);
                        }}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition flex items-center space-x-1 border cursor-pointer ${
                          isSelected
                            ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-indigo-500 shadow-xs'
                            : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:border-indigo-300'
                        }`}
                      >
                        <span>{chip.icon}</span>
                        <span>{chip.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Direct Send Gift Sync confirmation note */}
                <div className="mt-2 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] flex items-center space-x-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    <strong>Direct Send Gift Sync:</strong> This gift will directly appear in the Chatroom Send Gift panel under the <strong>"{category}"</strong> tab!
                  </span>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-[#475569] mb-1">
                  Gift Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell users about this gift's special sparkle and presentation..."
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder-[#64748B] text-xs focus:outline-none focus:border-[#6366F1]"
                />
              </div>

              {/* Active / Disabled Status Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <div>
                  <span className="text-xs font-bold text-[#0F172A] block">Gift Status</span>
                  <span className="text-[10px] text-[#64748B]">
                    {active ? 'Active (Visible to users in Gift Panel)' : 'Disabled (Hidden from regular users)'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActive(!active)}
                  className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                    active ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                      active ? 'translate-x-6' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: MEDIA & SOUNDS */}
          {activeTab === 'media' && (
            <div className="space-y-4 animate-in fade-in">
              {/* Top Direct Preview Banner */}
              <div className="p-3 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex items-center justify-between shadow-xs">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shrink-0 shadow-sm">
                    <Play className="w-4 h-4 fill-white text-white" />
                  </div>
                  <div>
                    <span className="text-xs font-black text-[#0F172A] block">Interactive Live Preview</span>
                    <span className="text-[10px] text-[#64748B]">
                      Test animation, audio, duration, and user panel display
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleOpenPreview}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-xs font-black text-white flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" /> Live Preview
                </button>
              </div>

              {/* Icon / Thumbnail Presets */}
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                    <Smile className="w-3.5 h-3.5 text-[#6366F1]" />
                    Gift Icon / Symbol (Icon सेट करें)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      const randomPreset = ICON_PRESETS[Math.floor(Math.random() * ICON_PRESETS.length)];
                      setIcon(randomPreset.icon);
                      if (!name) setName(randomPreset.name);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-white hover:bg-indigo-50 border border-[#E2E8F0] text-[10px] font-bold text-[#475569] flex items-center gap-1 transition cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3 text-amber-500" />
                    <span>Shuffle</span>
                  </button>
                </div>

                {/* Direct Custom Emoji / Character Input & Gallery Upload */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center overflow-hidden text-2xl select-none shrink-0 shadow-xs">
                    {icon && (icon.startsWith('http') || icon.startsWith('data:') || icon.startsWith('blob:') || icon.startsWith('/')) ? (
                      <img src={icon} alt="Icon" className="w-full h-full object-contain p-0.5" referrerPolicy="no-referrer" />
                    ) : (
                      <span>{icon || '🎁'}</span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={icon}
                    onChange={(e) => setIcon(e.target.value)}
                    placeholder="Type emoji or paste icon URL"
                    className="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] font-bold text-xs focus:outline-none focus:border-[#6366F1]"
                  />
                  <button
                    type="button"
                    onClick={() => iconFileInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Upload from Gallery</span>
                  </button>
                  {icon !== '🎁' && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setIcon('🎁');
                      }}
                      className="px-2 py-1.5 rounded-xl bg-white hover:bg-[#F1F5F9] text-[10px] font-bold text-[#475569] border border-[#E2E8F0] cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                {/* Preset Icons Palette */}
                <div className="grid grid-cols-5 sm:grid-cols-7 gap-1.5 max-h-28 overflow-y-auto p-1.5 rounded-xl bg-white border border-[#E2E8F0]">
                  {ICON_PRESETS.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setIcon(p.icon);
                        if (!name) setName(p.name);
                      }}
                      className={`p-1.5 rounded-xl flex flex-col items-center justify-center transition border cursor-pointer ${
                        icon === p.icon
                          ? 'bg-indigo-50 border-[#6366F1] text-[#0F172A] scale-105 shadow-xs'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] hover:bg-indigo-50/50 text-[#475569]'
                      }`}
                      title={p.name}
                    >
                      <span className="text-xl select-none">{p.icon}</span>
                      <span className="text-[8px] text-[#64748B] truncate max-w-full mt-0.5">
                        {p.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Thumbnail Upload & URL */}
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#6366F1]" />
                    Custom Thumbnail / Icon (PNG, JPG, WebP)
                  </label>
                  <label className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[10px] font-bold text-indigo-700 cursor-pointer flex items-center gap-1 transition">
                    <Upload className="w-3 h-3" /> Upload Image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'thumbnail')}
                    />
                  </label>
                </div>
                <input
                  type="url"
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  placeholder="https://... image URL or uploaded file (optional)"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] placeholder-[#64748B] text-xs focus:outline-none focus:border-[#6366F1]"
                />
              </div>

              {/* Hidden Format-Specific File Inputs (Supports multi-file selection) */}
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
                onChange={handleUniversalGalleryUpload}
              />
              <input
                type="file"
                ref={vapInputRef}
                multiple
                accept=".vap,video/mp4"
                className="hidden"
                onChange={handleUniversalGalleryUpload}
              />
              <input
                type="file"
                ref={pagInputRef}
                multiple
                accept=".pag,application/octet-stream"
                className="hidden"
                onChange={handleUniversalGalleryUpload}
              />
              <input
                type="file"
                ref={jsonInputRef}
                multiple
                accept=".json,application/json"
                className="hidden"
                onChange={handleUniversalGalleryUpload}
              />
              <input
                type="file"
                ref={movInputRef}
                multiple
                accept=".mov,video/quicktime"
                className="hidden"
                onChange={handleUniversalGalleryUpload}
              />

              {/* MASTER CALLOUT: Upload from Gallery (Supports all 7 Formats: SVGA, VAP, MP4, PAG, JSON, WEBP, MOV) */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-indigo-200 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
                      <Upload className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <span className="text-xs font-black text-[#0F172A] block">
                        Upload from Gallery (गैलरी से एनीमेशन फाइल जोड़ें)
                      </span>
                      <span className="text-[10px] text-[#475569]">
                        Multi-select & live thumbnail previews for SVGA, VAP, MP4, PAG, JSON, WEBP, MOV
                      </span>
                    </div>
                  </div>

                  {/* 7 Format Badges */}
                  <div className="flex flex-wrap gap-1">
                    {['SVGA', 'VAP', 'MP4', 'PAG', 'JSON', 'WEBP', 'MOV'].map((fmt) => {
                      const isActive =
                        (fmt === 'SVGA' && (assetType === 'svga' || !!svgaUrl)) ||
                        (fmt === 'VAP' && (assetType === 'vap' || !!vapUrl)) ||
                        (fmt === 'MP4' && (assetType === 'mp4' || assetType === 'video')) ||
                        (fmt === 'PAG' && (assetType === 'pag' || !!pagUrl)) ||
                        (fmt === 'JSON' && (assetType === 'json' || !!jsonUrl)) ||
                        (fmt === 'WEBP' && assetType === 'webp') ||
                        (fmt === 'MOV' && (assetType === 'mov' || !!movUrl));
                      return (
                        <span
                          key={fmt}
                          className={`text-[9px] font-black px-1.5 py-0.5 rounded-md border transition ${
                            isActive
                              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-indigo-500 font-extrabold shadow-xs scale-105'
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
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 transition active:scale-98 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Select Files from Gallery (Select Multiple SVGA, VAP, MP4, PAG, JSON, WEBP, MOV)</span>
                </button>

                <div className="flex items-center justify-between text-[9.5px] text-[#64748B] pt-0.5">
                  <span>✓ Hold Shift/Ctrl to select multiple animation files at once</span>
                  <span className="font-mono">Active format: {assetType.toUpperCase()}</span>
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
                  removeBlackBg={removeBlackBg}
                  onToggleRemoveBlackBg={() => setRemoveBlackBg(!removeBlackBg)}
                  isCommitting={isCommittingStaged}
                />
              )}

              {/* LIVE IN-MODAL ANIMATION PLAYER PREVIEW */}
              {(svgaUrl || vapUrl || videoUrl || pagUrl || jsonUrl || movUrl || animationUrl) && (
                <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5">
                      <Play className="w-3.5 h-3.5 text-emerald-600 fill-emerald-600" />
                      <span className="text-xs font-black text-[#0F172A]">
                        Live Animation Player ({assetType.toUpperCase()})
                      </span>
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Loaded ✓
                      </span>
                    </div>

                    {/* Transparent BG Screen Blend Toggle */}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setRemoveBlackBg(!removeBlackBg);
                      }}
                      className={`px-2 py-0.5 rounded-lg text-[9.5px] font-bold border transition cursor-pointer flex items-center gap-1 ${
                        removeBlackBg
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-white text-[#64748B] border-[#E2E8F0]'
                      }`}
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>Transparent BG: {removeBlackBg ? 'ON' : 'OFF'}</span>
                    </button>
                  </div>

                  {/* Display Screen (bg-slate-900 stage well preserved for screen-blended effects) */}
                  <div className="relative w-full h-44 rounded-xl overflow-hidden bg-slate-900 border border-[#E2E8F0] flex items-center justify-center">
                    <UniversalGiftPlayer
                      src={
                        svgaUrl ||
                        vapUrl ||
                        pagUrl ||
                        jsonUrl ||
                        movUrl ||
                        videoUrl ||
                        animationUrl
                      }
                      format={assetType}
                      loop={loopEnabled}
                      muted={!soundEnabled}
                      volume={1}
                      removeBlackBg={removeBlackBg}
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
                      <Sparkles className="w-3.5 h-3.5 text-fuchsia-600" /> 1. SVGA (.svga)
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
                    value={svgaUrl}
                    onChange={(e) => {
                      setSvgaUrl(e.target.value);
                      if (e.target.value) {
                        setAssetType('svga');
                        setAnimationUrl(e.target.value);
                      }
                    }}
                    placeholder="SVGA URL (.svga) or data/blob..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1] font-mono"
                  />
                  {svgaUrl && (
                    <div className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                      <Check className="w-3 h-3 text-emerald-600" /> SVGA loaded
                    </div>
                  )}
                </div>

                {/* 2. VAP Animation (Tencent Video Animation) */}
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5 text-cyan-600" /> 2. VAP (.vap)
                    </span>
                    <button
                      type="button"
                      onClick={() => vapInputRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:brightness-105 text-white font-bold text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                    >
                      <Upload className="w-3 h-3" /> Upload VAP
                    </button>
                  </div>
                  <input
                    type="text"
                    value={vapUrl}
                    onChange={(e) => {
                      setVapUrl(e.target.value);
                      if (e.target.value) {
                        setAssetType('vap');
                        setVideoUrl(e.target.value);
                      }
                    }}
                    placeholder="VAP URL (.vap / mp4 alpha) or data/blob..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-cyan-500 font-mono"
                  />
                  {vapUrl && (
                    <div className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                      <Check className="w-3 h-3 text-emerald-600" /> VAP loaded
                    </div>
                  )}
                </div>

                {/* 3. PAG Animation (Portable Animated Graphics) */}
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-emerald-600" /> 3. PAG (.pag)
                    </span>
                    <button
                      type="button"
                      onClick={() => pagInputRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105 text-white font-bold text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                    >
                      <Upload className="w-3 h-3" /> Upload PAG
                    </button>
                  </div>
                  <input
                    type="text"
                    value={pagUrl}
                    onChange={(e) => {
                      setPagUrl(e.target.value);
                      if (e.target.value) {
                        setAssetType('pag');
                        setAnimationUrl(e.target.value);
                      }
                    }}
                    placeholder="PAG file URL (.pag) or data/blob..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-emerald-500 font-mono"
                  />
                  {pagUrl && (
                    <div className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                      <Check className="w-3 h-3 text-emerald-600" /> PAG loaded
                    </div>
                  )}
                </div>

                {/* 4. JSON / Lottie Animation */}
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                      <Sliders className="w-3.5 h-3.5 text-amber-600" /> 4. JSON (Lottie .json)
                    </span>
                    <button
                      type="button"
                      onClick={() => jsonInputRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white font-bold text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                    >
                      <Upload className="w-3 h-3" /> Upload JSON
                    </button>
                  </div>
                  <input
                    type="text"
                    value={jsonUrl}
                    onChange={(e) => {
                      setJsonUrl(e.target.value);
                      if (e.target.value) {
                        setAssetType('json');
                        setAnimationUrl(e.target.value);
                      }
                    }}
                    placeholder="Lottie JSON URL or data string..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-amber-500 font-mono"
                  />
                  {jsonUrl && (
                    <div className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                      <Check className="w-3 h-3 text-emerald-600" /> Lottie JSON loaded
                    </div>
                  )}
                </div>

                {/* 5. MOV (QuickTime Alpha / ProRes) */}
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                      <Film className="w-3.5 h-3.5 text-rose-600" /> 5. MOV (.mov Alpha)
                    </span>
                    <button
                      type="button"
                      onClick={() => movInputRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-rose-500 to-pink-600 hover:brightness-105 text-white font-bold text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                    >
                      <Upload className="w-3 h-3" /> Upload MOV
                    </button>
                  </div>
                  <input
                    type="text"
                    value={movUrl}
                    onChange={(e) => {
                      setMovUrl(e.target.value);
                      if (e.target.value) {
                        setAssetType('mov');
                        setVideoUrl(e.target.value);
                      }
                    }}
                    placeholder="MOV URL (.mov) or data/blob..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-rose-500 font-mono"
                  />
                  {movUrl && (
                    <div className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                      <Check className="w-3 h-3 text-emerald-600" /> MOV loaded
                    </div>
                  )}
                </div>

                {/* 6. MP4 Video Animation */}
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1">
                      <FileVideo className="w-3.5 h-3.5 text-violet-600" /> 6. MP4 (.mp4)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const input = document.createElement('input');
                        input.type = 'file';
                        input.accept = 'video/mp4,video/webm';
                        input.onchange = (e) => handleUniversalGalleryUpload(e as any);
                        input.click();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-bold text-[10px] flex items-center gap-1 transition shadow-xs cursor-pointer"
                    >
                      <Upload className="w-3 h-3" /> Upload MP4
                    </button>
                  </div>
                  <input
                    type="text"
                    value={videoUrl}
                    onChange={(e) => {
                      setVideoUrl(e.target.value);
                      if (e.target.value) {
                        setAssetType('mp4');
                      }
                    }}
                    placeholder="MP4 video URL or data/blob..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px] text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1] font-mono"
                  />
                  {videoUrl && (
                    <div className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                      <Check className="w-3 h-3 text-emerald-600" /> MP4 loaded
                    </div>
                  )}
                </div>
              </div>

              {/* Motion Animation (GIF / WebP fallback) */}
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-pink-600" />
                    7. Motion Animation (WebP / GIF)
                  </label>
                  <label className="px-2.5 py-1 rounded-lg bg-pink-50 hover:bg-pink-100 border border-pink-200 text-[10px] font-bold text-pink-700 cursor-pointer flex items-center gap-1 transition">
                    <Upload className="w-3 h-3" /> Upload WebP/GIF
                    <input
                      type="file"
                      accept="image/gif,image/webp,image/png"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'animation')}
                    />
                  </label>
                </div>

                <input
                  type="url"
                  value={animationUrl}
                  onChange={(e) => setAnimationUrl(e.target.value)}
                  placeholder="https://... GIF / animated WebP URL (optional)"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] placeholder-[#64748B] text-xs focus:outline-none focus:border-[#6366F1]"
                />

                {/* Quick Animation Presets */}
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  <span className="text-[10px] text-[#64748B]">Sample GIFs:</span>
                  {SAMPLE_MEDIA_PRESETS.animations.map((sample, sIdx) => (
                    <button
                      key={sIdx}
                      type="button"
                      onClick={() => setAnimationUrl(sample.url)}
                      className={`text-[10px] px-2 py-0.5 rounded-md font-bold transition border cursor-pointer ${
                        animationUrl === sample.url
                          ? 'bg-indigo-50 border-[#6366F1] text-indigo-700'
                          : 'bg-white border-[#E2E8F0] text-[#475569] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      {sample.name}
                    </button>
                  ))}
                  {animationUrl && (
                    <button
                      type="button"
                      onClick={() => setAnimationUrl('')}
                      className="text-[10px] text-rose-600 hover:text-rose-700 underline ml-auto cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Cinematic Video (MP4 / WebM) */}
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                    <FileVideo className="w-3.5 h-3.5 text-amber-600" />
                    Cinematic Video Animation (MP4 / WebM)
                  </label>
                  <label className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[10px] font-bold text-amber-800 cursor-pointer flex items-center gap-1 transition">
                    <Upload className="w-3 h-3" /> Upload Video (MP4)
                    <input
                      type="file"
                      accept="video/mp4,video/webm"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'video')}
                    />
                  </label>
                </div>

                <input
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://... MP4/WebM video link (plays in live stage & preview)"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] placeholder-[#64748B] text-xs focus:outline-none focus:border-[#6366F1]"
                />

                {/* AI Prompt Image-to-Video Studio right where video is selected! */}
                <div className="p-2.5 rounded-xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-indigo-200 space-y-2 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black text-[#0F172A] flex items-center gap-1.5">
                      <Wand2 className="w-3 h-3 text-[#6366F1]" />
                      Generate Video from Image via Prompt (जैसा प्रॉम्प्ट देंगे वैसी वीडियो बनेगी):
                    </span>
                    <span className="text-[9px] font-bold text-cyan-700 bg-cyan-50 px-1.5 py-0.5 rounded border border-cyan-200">
                      Prompt ➔ Video
                    </span>
                  </div>

                  <input
                    type="text"
                    value={editorPrompt}
                    onChange={(e) => setEditorPrompt(e.target.value)}
                    placeholder="e.g. dragon breathing fire, cyber drift with neon smoke, sparkling diamond flare..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#6366F1]"
                  />

                  {/* Progress Indicator */}
                  {isGeneratingVideoFromPrompt && (
                    <div className="p-2 rounded-lg bg-white border border-indigo-200 space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-black">
                        <span className="text-indigo-700 flex items-center gap-1">
                          <Wand2 className="w-3 h-3 animate-spin" />
                          <span>{editorVideoGenStatus || 'Rendering video from prompt...'}</span>
                        </span>
                        <span className="text-[#0F172A] font-mono tabular-nums">{editorVideoGenProgress}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] rounded-full transition-all"
                          style={{ width: `${editorVideoGenProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleGenerateVideoFromEditorPrompt}
                    disabled={isGeneratingVideoFromPrompt || !editorPrompt.trim()}
                    className="w-full py-1.5 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-[10.5px] uppercase flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition active:scale-98 disabled:opacity-50"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>
                      {isGeneratingVideoFromPrompt
                        ? `Generating Video (${editorVideoGenProgress}%)...`
                        : '🎬 Generate Video from Image & Prompt'}
                    </span>
                  </button>
                </div>

                {/* Quick Video Presets */}
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  <span className="text-[10px] text-[#64748B] font-semibold">Sample Videos:</span>
                  {SAMPLE_MEDIA_PRESETS.videos.map((sample, sIdx) => (
                    <button
                      key={sIdx}
                      type="button"
                      onClick={() => setVideoUrl(sample.url)}
                      className={`text-[10px] px-2 py-0.5 rounded-md font-bold transition border ${
                        videoUrl === sample.url
                          ? 'bg-indigo-100 border-indigo-400 text-indigo-800'
                          : 'bg-white border-[#E2E8F0] text-[#475569] hover:bg-indigo-50'
                      }`}
                    >
                      {sample.name}
                    </button>
                  ))}
                  {videoUrl && (
                    <button
                      type="button"
                      onClick={() => setVideoUrl('')}
                      className="text-[10px] text-rose-600 hover:text-rose-700 underline ml-auto font-semibold"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Transparent Background (CSS Black Removal) Control */}
                <div className="mt-2.5 p-2.5 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between shadow-xs">
                  <div className="flex items-center space-x-2">
                    <div className={`p-1 rounded-lg border ${removeBlackBg ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]'}`}>
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="flex items-center space-x-1.5">
                        <span className="text-[11px] font-black text-[#0F172A]">Transparent Background (CSS)</span>
                        <span className={`text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full border ${removeBlackBg ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]'}`}>
                          {removeBlackBg ? 'Black Removed' : 'Solid Raw BG'}
                        </span>
                      </div>
                      <span className="text-[9.5px] text-[#64748B] block leading-tight">
                        CSS screen blend mode removes black video/GIF background so only the animation shows.
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setRemoveBlackBg(!removeBlackBg);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition cursor-pointer shrink-0 ${
                      removeBlackBg
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:bg-slate-100'
                    }`}
                  >
                    {removeBlackBg ? '✓ Transparent ON' : 'Turn ON'}
                  </button>
                </div>
              </div>

              {/* Audio & Haptic Controls */}
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5 text-[#6366F1]" /> Audio &amp; Sound Effects
                  </span>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => setSoundEnabled(!soundEnabled)}
                      className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition ${
                        soundEnabled ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white' : 'bg-slate-200 text-[#475569]'
                      }`}
                    >
                      {soundEnabled ? 'Sound ON 🔊' : 'Muted 🔇'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setVibrationEnabled(!vibrationEnabled)}
                      className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition ${
                        vibrationEnabled ? 'bg-cyan-600 text-white' : 'bg-slate-200 text-[#475569]'
                      }`}
                    >
                      {vibrationEnabled ? 'Vibe ON 📳' : 'OFF'}
                    </button>
                  </div>
                </div>

                {/* Custom Audio URL & Upload */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-[#475569]">Custom Audio File / URL (MP3/WAV/AAC)</label>
                    <label className="px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[10px] font-bold text-indigo-700 cursor-pointer flex items-center gap-1 transition">
                      <Upload className="w-3 h-3" /> Upload Audio
                      <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => handleFileUpload(e, 'sound')}
                      />
                    </label>
                  </div>
                  <input
                    type="url"
                    value={soundUrl}
                    onChange={(e) => setSoundUrl(e.target.value)}
                    placeholder="https://... audio file link (optional)"
                    className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] placeholder-[#64748B] text-xs focus:outline-none focus:border-[#6366F1]"
                  />

                  {/* Sample Sounds */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1.5">
                    <span className="text-[10px] text-[#64748B] font-semibold">Sample Sounds:</span>
                    {SAMPLE_MEDIA_PRESETS.sounds.map((sample, sIdx) => (
                      <button
                        key={sIdx}
                        type="button"
                        onClick={() => setSoundUrl(sample.url)}
                        className={`text-[10px] px-2 py-0.5 rounded-md font-bold transition border ${
                          soundUrl === sample.url
                            ? 'bg-indigo-100 border-indigo-400 text-indigo-800'
                            : 'bg-white border-[#E2E8F0] text-[#475569] hover:bg-indigo-50'
                        }`}
                      >
                        {sample.name}
                      </button>
                    ))}
                    {soundUrl && (
                      <button
                        type="button"
                        onClick={() => setSoundUrl('')}
                        className="text-[10px] text-rose-600 hover:text-rose-700 underline ml-auto font-semibold"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {soundEnabled && (
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#E2E8F0]">
                    <button
                      type="button"
                      onClick={() => {
                        if (soundUrl) {
                          const a = new Audio(soundUrl);
                          a.play().catch(() => soundEngine.playGiftFanfare());
                        } else {
                          soundEngine.playGiftFanfare();
                        }
                      }}
                      className="py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[11px] font-bold text-indigo-700 flex items-center justify-center gap-1"
                    >
                      ▶ Test Gift Sound
                    </button>
                    <button
                      type="button"
                      onClick={() => soundEngine.playCoinReward()}
                      className="py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[11px] font-bold text-amber-800 flex items-center justify-center gap-1"
                    >
                      ▶ Test Diamond Sound
                    </button>
                  </div>
                )}
              </div>

              {/* ========================================================================= */}
              {/* SECTION: GIFT EFFECT SETTINGS (गिफ्ट इफ़ेक्ट सेटिंग्स)                     */}
              {/* Location: New Gift Editor → Media & Sounds → Gift Effect Settings         */}
              {/* ========================================================================= */}
              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-4">
                {/* Section Header */}
                <div className="flex items-start justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
                        <Sparkles className="w-4 h-4 text-white" />
                      </div>
                      <h3 className="text-sm font-black text-[#0F172A]">
                        Gift Effect Settings (गिफ्ट इफ़ेक्ट सेटिंग्स)
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-indigo-50 text-indigo-700 border border-indigo-200">
                        Overlay FX
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-1 leading-relaxed">
                      Effect appears over or around the gift, plays for the selected duration, and automatically disappears cleanly without getting stuck on screen.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleResetEffect}
                      className="px-2.5 py-1 rounded-xl bg-white hover:bg-slate-50 border border-[#E2E8F0] text-[10px] font-bold text-[#475569] hover:text-[#0F172A] flex items-center gap-1 transition"
                      title="Reset effect to None"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset Effect
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveEffectSettings}
                      disabled={isSaving}
                      className="px-3 py-1 rounded-xl bg-gradient-to-r from-[#10B981] to-teal-500 hover:brightness-105 text-[10px] font-black text-white flex items-center gap-1 shadow-sm transition active:scale-95 disabled:opacity-50"
                    >
                      <Check className="w-3 h-3 stroke-[3]" /> Save Effect Settings
                    </button>
                  </div>
                </div>

                {/* Status Notice Banner */}
                {saveEffectStatus && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2 animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-bold">{saveEffectStatus}</span>
                  </div>
                )}

                {/* 1-Click Quick Preset Buttons */}
                <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#0F172A] flex items-center gap-1">
                      <Zap className="w-3 h-3 text-amber-500" /> Quick Effect Presets:
                    </span>
                    <span className="text-[9px] text-[#64748B]">1-tap loads exact test specs</span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {/* Primary Helicopter Preset Button requested by user */}
                    <button
                      type="button"
                      onClick={handleApplyHelicopterPreset}
                      className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition active:scale-95"
                    >
                      <span>🚁 Helicopter Test Preset</span>
                      <span className="text-[9px] bg-white/25 px-1.5 py-0.5 rounded-md font-mono text-white">
                        Light Burst • 3s
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setGiftEffectSettings({
                          effectType: 'Sparkle',
                          sizePercent: 120,
                          position: 'around',
                          entryAnimation: 'fade_in',
                          exitAnimation: 'fade_out',
                          duration: 3.5,
                          delay: 0.2,
                          opacity: 100,
                          blendMode: 'screen',
                          loop: false,
                        });
                        setEffectPreviewKey((p) => p + 1);
                        setIsEffectPreviewPlaying(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] hover:bg-indigo-50 border border-[#E2E8F0] text-[10px] font-bold text-[#0F172A] flex items-center gap-1"
                    >
                      ✨ Sparkle
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setGiftEffectSettings({
                          effectType: 'Fireworks',
                          sizePercent: 110,
                          position: 'center',
                          entryAnimation: 'burst',
                          exitAnimation: 'fade_out',
                          duration: 4,
                          delay: 0.3,
                          opacity: 100,
                          blendMode: 'screen',
                          loop: false,
                        });
                        setEffectPreviewKey((p) => p + 1);
                        setIsEffectPreviewPlaying(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] hover:bg-rose-50 border border-[#E2E8F0] text-[10px] font-bold text-[#0F172A] flex items-center gap-1"
                    >
                      🎆 Fireworks
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setGiftEffectSettings({
                          effectType: 'Heart Burst',
                          sizePercent: 100,
                          position: 'center',
                          entryAnimation: 'burst',
                          exitAnimation: 'fade_out',
                          duration: 3,
                          delay: 0.2,
                          opacity: 100,
                          blendMode: 'screen',
                          loop: false,
                        });
                        setEffectPreviewKey((p) => p + 1);
                        setIsEffectPreviewPlaying(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] hover:bg-pink-50 border border-[#E2E8F0] text-[10px] font-bold text-[#0F172A] flex items-center gap-1"
                    >
                      💖 Heart Burst
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setGiftEffectSettings({
                          effectType: 'Magic Ring',
                          sizePercent: 130,
                          position: 'around',
                          entryAnimation: 'zoom_in',
                          exitAnimation: 'shrink_out',
                          duration: 4,
                          delay: 0.4,
                          opacity: 100,
                          blendMode: 'screen',
                          loop: false,
                        });
                        setEffectPreviewKey((p) => p + 1);
                        setIsEffectPreviewPlaying(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] hover:bg-cyan-50 border border-[#E2E8F0] text-[10px] font-bold text-[#0F172A] flex items-center gap-1"
                    >
                      🔯 Magic Ring
                    </button>
                  </div>
                </div>

                {/* 1. Effect Type Grid (12 Specified Types) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                      <Wand2 className="w-3.5 h-3.5 text-[#6366F1]" />
                      1. Effect Type (इफ़ेक्ट प्रकार) <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[10px] font-mono text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                      Current: {giftEffectSettings.effectType}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {[
                      { type: 'None' as GiftOverlayEffectType, icon: '🚫', title: 'None', desc: 'No overlay effect' },
                      { type: 'Glow' as GiftOverlayEffectType, icon: '✨', title: 'Glow', desc: 'Radiant pulsing aura' },
                      { type: 'Sparkle' as GiftOverlayEffectType, icon: '⭐', title: 'Sparkle', desc: 'Twinkling diamond stars' },
                      { type: 'Light Burst' as GiftOverlayEffectType, icon: '💥', title: 'Light Burst', desc: 'Optical sunburst & rays (Helicopter)' },
                      { type: 'Heart Burst' as GiftOverlayEffectType, icon: '💖', title: 'Heart Burst', desc: 'Floating romantic love hearts' },
                      { type: 'Fireworks' as GiftOverlayEffectType, icon: '🎆', title: 'Fireworks', desc: 'Celebration rocket bursts' },
                      { type: 'Confetti' as GiftOverlayEffectType, icon: '🎉', title: 'Confetti', desc: 'Colorful party ribbons' },
                      { type: 'Smoke' as GiftOverlayEffectType, icon: '🌫️', title: 'Smoke', desc: 'Mystic billowing fog mist' },
                      { type: 'Golden Particles' as GiftOverlayEffectType, icon: '💎', title: 'Golden Particles', desc: '24K gold & diamond glitter bokeh' },
                      { type: 'Magic Ring' as GiftOverlayEffectType, icon: '🔯', title: 'Magic Ring', desc: 'Arcane summon circle' },
                      { type: 'Energy Wave' as GiftOverlayEffectType, icon: '⚡', title: 'Energy Wave', desc: 'High voltage shockwave' },
                      { type: 'Custom Effect' as GiftOverlayEffectType, icon: '📁', title: 'Custom Effect', desc: 'Upload PNG/GIF/WebM/MP4' },
                    ].map((item) => {
                      const isSelected = giftEffectSettings.effectType === item.type;
                      return (
                        <button
                          key={item.type}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setGiftEffectSettings((prev) => ({
                              ...prev,
                              effectType: item.type,
                            }));
                            setEffectPreviewKey((prev) => prev + 1);
                            setIsEffectPreviewPlaying(true);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition flex items-start gap-2 ${
                            isSelected
                              ? 'bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] border-indigo-500 text-white shadow-sm scale-[1.02]'
                              : 'bg-white border-[#E2E8F0] hover:bg-indigo-50/50 hover:border-indigo-300'
                          }`}
                        >
                          <span className="text-xl shrink-0 select-none">{item.icon}</span>
                          <div className="min-w-0">
                            <span
                              className={`text-xs font-black block truncate ${
                                isSelected ? 'text-white' : 'text-[#0F172A]'
                              }`}
                            >
                              {item.title}
                            </span>
                            <span className={`text-[9px] block line-clamp-1 ${isSelected ? 'text-indigo-100' : 'text-[#64748B]'}`}>
                              {item.desc}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Effect Upload Box (Available for Custom Effect or custom asset overlay) */}
                {(giftEffectSettings.effectType === 'Custom Effect' || giftEffectSettings.customAssetUrl) && (
                  <div className="p-3.5 rounded-xl bg-white border border-indigo-200 space-y-2.5 animate-in fade-in">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5 text-[#6366F1]" />
                        Custom Effect Asset (PNG, WebP, GIF, Lottie JSON, WebM with transparency, MP4)
                      </label>
                      <label className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[10px] font-bold text-indigo-700 cursor-pointer flex items-center gap-1 transition">
                        <Upload className="w-3 h-3" /> Upload File
                        <input
                          type="file"
                          accept="image/png,image/webp,image/gif,application/json,video/webm,video/mp4"
                          className="hidden"
                          onChange={handleCustomEffectUpload}
                        />
                      </label>
                    </div>

                    <input
                      type="url"
                      value={giftEffectSettings.customAssetUrl || ''}
                      onChange={(e) => {
                        setGiftEffectSettings((prev) => ({
                          ...prev,
                          customAssetUrl: e.target.value,
                        }));
                        setEffectPreviewKey((prev) => prev + 1);
                      }}
                      placeholder="https://... direct link or upload transparent PNG/WebP/GIF/WebM/MP4"
                      className="w-full px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder-[#64748B] text-xs focus:outline-none focus:border-[#6366F1]"
                    />

                    <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[10px] text-amber-800 flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>
                        <strong>Transparency Protected:</strong> Transparent assets retain their clean transparency with zero black boxes behind them.
                      </span>
                    </div>
                  </div>
                )}

                {/* 2. Controls Grid: Size, Position, Entry, Exit, Duration, Delay, Opacity, Blend, Loop */}
                <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] space-y-3.5">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                    <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#6366F1]" />
                      2. Effect Dynamics &amp; Controls
                    </span>
                    <span className="text-[10px] text-[#64748B]">Configures size, position, entry, exit, timing &amp; blend</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {/* Size Slider (50% to 200%) */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#475569] font-bold flex items-center gap-1">
                          <Maximize2 className="w-3 h-3 text-[#6366F1]" /> Effect Size (आकार)
                        </span>
                        <span className="font-mono text-indigo-700 font-black tabular-nums">{giftEffectSettings.sizePercent}%</span>
                      </div>
                      <input
                        type="range"
                        min="50"
                        max="200"
                        step="5"
                        value={giftEffectSettings.sizePercent}
                        onChange={(e) => {
                          setGiftEffectSettings((prev) => ({
                            ...prev,
                            sizePercent: Number(e.target.value),
                          }));
                        }}
                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#6366F1]"
                      />
                      <div className="flex justify-between text-[9px] text-[#64748B] font-mono tabular-nums">
                        <span>50% (Compact)</span>
                        <span>100% (Default)</span>
                        <span>200% (Grand)</span>
                      </div>
                    </div>

                    {/* Opacity Slider (10% to 100%) */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#475569] font-bold flex items-center gap-1">
                          <Eye className="w-3 h-3 text-cyan-600" /> Opacity (पारदर्शिता)
                        </span>
                        <span className="font-mono text-cyan-700 font-black tabular-nums">{giftEffectSettings.opacity}%</span>
                      </div>
                      <input
                        type="range"
                        min="10"
                        max="100"
                        step="5"
                        value={giftEffectSettings.opacity}
                        onChange={(e) => {
                          setGiftEffectSettings((prev) => ({
                            ...prev,
                            opacity: Number(e.target.value),
                          }));
                        }}
                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-cyan-600"
                      />
                      <div className="flex justify-between text-[9px] text-[#64748B] font-mono tabular-nums">
                        <span>10% (Subtle)</span>
                        <span>100% (Vivid)</span>
                      </div>
                    </div>

                    {/* Duration Slider (0.5s to 10s) */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#475569] font-bold flex items-center gap-1">
                          <Timer className="w-3 h-3 text-amber-600" /> Duration (अवधि)
                        </span>
                        <span className="font-mono text-amber-700 font-black tabular-nums">{giftEffectSettings.duration}s</span>
                      </div>
                      <input
                        type="range"
                        min="0.5"
                        max="10"
                        step="0.5"
                        value={giftEffectSettings.duration}
                        onChange={(e) => {
                          setGiftEffectSettings((prev) => ({
                            ...prev,
                            duration: Number(e.target.value),
                          }));
                          setEffectPreviewKey((p) => p + 1);
                        }}
                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-amber-500"
                      />
                      <div className="flex justify-between text-[9px] text-[#64748B] font-mono tabular-nums">
                        <span>0.5s</span>
                        <span>3.0s (Helicopter)</span>
                        <span>10.0s</span>
                      </div>
                    </div>

                    {/* Delay Slider (0.0s to 3.0s) */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#475569] font-bold flex items-center gap-1">
                          <Clock className="w-3 h-3 text-emerald-600" /> Start Delay (विलंब)
                        </span>
                        <span className="font-mono text-emerald-700 font-black tabular-nums">{giftEffectSettings.delay}s</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="3"
                        step="0.1"
                        value={giftEffectSettings.delay}
                        onChange={(e) => {
                          setGiftEffectSettings((prev) => ({
                            ...prev,
                            delay: Number(e.target.value),
                          }));
                          setEffectPreviewKey((p) => p + 1);
                        }}
                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#10B981]"
                      />
                      <div className="flex justify-between text-[9px] text-[#64748B] font-mono tabular-nums">
                        <span>0.0s (Instant)</span>
                        <span>0.5s (Helicopter)</span>
                        <span>3.0s</span>
                      </div>
                    </div>
                  </div>

                  {/* Position Buttons */}
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A] mb-1.5 flex items-center gap-1">
                      <Move className="w-3 h-3 text-[#6366F1]" /> Position (स्थान)
                    </label>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                      {[
                        { pos: 'center' as GiftEffectPosition, label: 'Center (केंद्र)' },
                        { pos: 'around' as GiftEffectPosition, label: 'Around (चारों ओर)' },
                        { pos: 'top' as GiftEffectPosition, label: 'Top (ऊपर)' },
                        { pos: 'bottom' as GiftEffectPosition, label: 'Bottom (नीचे)' },
                        { pos: 'in_front' as GiftEffectPosition, label: 'In Front (आगे)' },
                        { pos: 'behind' as GiftEffectPosition, label: 'Behind (पीछे)' },
                      ].map((item) => (
                        <button
                          key={item.pos}
                          type="button"
                          onClick={() => {
                            setGiftEffectSettings((prev) => ({ ...prev, position: item.pos }));
                            setEffectPreviewKey((p) => p + 1);
                          }}
                          className={`py-1.5 px-2 rounded-xl text-[10px] font-bold border transition ${
                            giftEffectSettings.position === item.pos
                              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] border-indigo-500 text-white shadow-xs'
                              : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Entry & Exit Animations and Blend Mode */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Entry Animation */}
                    <div>
                      <label className="block text-[11px] font-bold text-[#475569] mb-1">
                        Entry Animation (प्रवेश)
                      </label>
                      <select
                        value={giftEffectSettings.entryAnimation}
                        onChange={(e) => {
                          setGiftEffectSettings((prev) => ({
                            ...prev,
                            entryAnimation: e.target.value as GiftEffectEntry,
                          }));
                          setEffectPreviewKey((p) => p + 1);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs focus:outline-none focus:border-[#6366F1]"
                      >
                        <option value="burst">Burst (विस्फोट / Pop Expand)</option>
                        <option value="fade_in">Fade In (Smooth In)</option>
                        <option value="zoom_in">Zoom In (Scale 0 to 1)</option>
                        <option value="drop_in">Drop In (Slide Down)</option>
                        <option value="instant">Instant (No Transition)</option>
                      </select>
                    </div>

                    {/* Exit Animation */}
                    <div>
                      <label className="block text-[11px] font-bold text-[#475569] mb-1">
                        Exit Animation (निकास / गायब)
                      </label>
                      <select
                        value={giftEffectSettings.exitAnimation}
                        onChange={(e) => {
                          setGiftEffectSettings((prev) => ({
                            ...prev,
                            exitAnimation: e.target.value as GiftEffectExit,
                          }));
                          setEffectPreviewKey((p) => p + 1);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs focus:outline-none focus:border-[#6366F1]"
                      >
                        <option value="fade_out">Fade Out (Dissolve / गायब)</option>
                        <option value="shrink_out">Shrink Out (Zoom to 0)</option>
                        <option value="explode">Explode (Disperse Out)</option>
                        <option value="instant">Instant (Snap Off)</option>
                      </select>
                    </div>

                    {/* Blend Mode */}
                    <div>
                      <label className="block text-[11px] font-bold text-[#475569] mb-1">
                        Blend Mode (मिश्रण मोड)
                      </label>
                      <select
                        value={giftEffectSettings.blendMode}
                        onChange={(e) => {
                          setGiftEffectSettings((prev) => ({
                            ...prev,
                            blendMode: e.target.value as GiftEffectBlendMode,
                          }));
                        }}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] text-xs focus:outline-none focus:border-[#6366F1]"
                      >
                        <option value="screen">Screen (Additive / Transparent Dark)</option>
                        <option value="normal">Normal (Standard Alpha)</option>
                        <option value="lighten">Lighten (Highlights)</option>
                        <option value="color-dodge">Color Dodge (Intense Glow)</option>
                        <option value="overlay">Overlay (Contrast)</option>
                      </select>
                    </div>
                  </div>

                  {/* Loop Toggle */}
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div>
                      <span className="text-xs font-bold text-[#0F172A] block">
                        Effect Loop Mode (लूप)
                      </span>
                      <span className="text-[10px] text-[#64748B]">
                        {giftEffectSettings.loop
                          ? 'Loop ON: Continues playing continuously until dismissed'
                          : 'Loop OFF (Default): Plays once for duration then automatically disappears'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setGiftEffectSettings((prev) => ({ ...prev, loop: !prev.loop }));
                        setEffectPreviewKey((p) => p + 1);
                      }}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
                        giftEffectSettings.loop
                          ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                          : 'bg-white border border-[#E2E8F0] text-[#475569] hover:bg-slate-50'
                      }`}
                    >
                      {giftEffectSettings.loop ? 'Loop ON 🔁' : 'Loop OFF ⏹️'}
                    </button>
                  </div>
                </div>

                {/* 3. In-Editor Interactive Live Preview Stage */}
                <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] space-y-2.5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                      <Play className="w-3.5 h-3.5 text-[#6366F1] fill-[#6366F1]" />
                      Live Stage Preview (लाइव टेस्ट स्टेज)
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleReplayEffectPreview}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[10px] font-bold text-indigo-700 flex items-center gap-1 transition active:scale-95"
                      >
                        <RefreshCw className="w-3 h-3" /> Replay Effect Test
                      </button>

                      <button
                        type="button"
                        onClick={handleOpenPreview}
                        className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-[10px] font-bold text-white flex items-center gap-1 transition active:scale-95 shadow-xs"
                      >
                        <Eye className="w-3 h-3" /> Full Screen Preview
                      </button>
                    </div>
                  </div>

                  {/* Stage Visual Container (Intentional dark stage well for screen-blended FX) */}
                  <div className="relative w-full h-48 rounded-xl bg-slate-900 border border-[#E2E8F0] overflow-hidden flex items-center justify-center select-none shadow-inner">
                    {/* Cosmic Star Dust Backdrop */}
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-indigo-900/30 via-slate-900 to-slate-950 pointer-events-none" />
                    
                    {/* The Underlying Gift Visual (Video, Animation, Thumbnail, or Icon) */}
                    <div className="relative z-10 flex flex-col items-center justify-center">
                      {videoUrl ? (
                        <video
                          src={videoUrl}
                          autoPlay
                          playsInline
                          webkit-playsinline="true"
                          muted
                          loop
                          className="h-28 max-w-[200px] object-contain rounded-xl drop-shadow-[0_0_20px_rgba(245,158,11,0.5)]"
                        />
                      ) : animationUrl ? (
                        <img
                          src={animationUrl}
                          alt="Gift Animation"
                          className="h-24 w-24 object-contain drop-shadow-[0_0_20px_rgba(236,72,153,0.6)]"
                          referrerPolicy="no-referrer"
                        />
                      ) : thumbnailUrl && (thumbnailUrl.startsWith('http') || thumbnailUrl.startsWith('data:') || thumbnailUrl.startsWith('blob:')) ? (
                        <img
                          src={thumbnailUrl}
                          alt="Gift Icon"
                          className="h-20 w-20 object-contain drop-shadow-[0_0_15px_rgba(245,158,11,0.6)]"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-6xl drop-shadow-[0_0_20px_rgba(251,191,36,0.8)] filter">
                          {icon || '🎁'}
                        </span>
                      )}

                      <span className="text-[11px] font-bold text-white/90 mt-1 drop-shadow-md">
                        {name || 'Gift Preview'}
                      </span>
                    </div>

                    {/* Independent Gift Effect Layer running directly over the gift */}
                    {giftEffectSettings.effectType !== 'None' && (
                      <GiftEffectLayer
                        key={effectPreviewKey}
                        effectSettings={giftEffectSettings}
                        isPlaying={isEffectPreviewPlaying}
                      />
                    )}

                    {/* Top status tag in preview */}
                    <div className="absolute top-2 left-2 z-30 pointer-events-none flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-950/75 backdrop-blur-xs border border-slate-700 text-[9px] text-slate-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                      <span>{giftEffectSettings.effectType}</span>
                      <span className="text-indigo-400">•</span>
                      <span className="tabular-nums">{giftEffectSettings.duration}s</span>
                      <span className="text-indigo-400">•</span>
                      <span>{giftEffectSettings.loop ? 'Looping' : 'Auto-Disappear'}</span>
                    </div>

                    {/* Bottom tag */}
                    <div className="absolute bottom-2 right-2 z-30 pointer-events-none text-[9px] text-amber-300 font-mono tabular-nums">
                      Delay: {giftEffectSettings.delay}s • Exit: {giftEffectSettings.exitAnimation}
                    </div>
                  </div>
                </div>

                {/* Bottom Action Footer Bar */}
                <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
                  <span className="text-[10px] text-[#64748B]">
                    💡 Settings apply automatically to live chatroom animations when saved.
                  </span>

                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={handleResetEffect}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-[#E2E8F0] text-xs font-bold text-[#475569] hover:text-[#0F172A] transition"
                    >
                      Reset Effect
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveEffectSettings}
                      disabled={isSaving}
                      className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-xs font-black text-white shadow-sm transition active:scale-95 disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" /> Save Effect Settings
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: EFFECT SETTINGS & BROADCAST SCALE */}
          {activeTab === 'effects' && (
            <div className="space-y-3.5 animate-in fade-in">
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                Select Effect Scale &amp; Broadcast Target
              </label>

              {/* 5 Preset Effect Tiers */}
              <div className="space-y-2">
                {[
                  {
                    type: 'NORMAL' as GiftEffectType,
                    title: 'NORMAL (Seat Spotlight)',
                    desc: 'Classic animation above recipient seat and room chat bubble.',
                    icon: '🌟',
                  },
                  {
                    type: 'LARGE' as GiftEffectType,
                    title: 'LARGE (Center Stage Effect)',
                    desc: 'High-impact animation on the main party stage with audio fanfare.',
                    icon: '🎆',
                  },
                  {
                    type: 'FULL SCREEN' as GiftEffectType,
                    title: 'FULL SCREEN (Cinematic Overlay)',
                    desc: 'Immersive full-screen overlay for all participants in the room.',
                    icon: '👑',
                  },
                  {
                    type: 'ROOM BROADCAST' as GiftEffectType,
                    title: 'ROOM BROADCAST (Room-Wide Banner)',
                    desc: 'Pinned banner & stage celebration across the current chatroom.',
                    icon: '📢',
                  },
                  {
                    type: 'GLOBAL/BROAD EFFECT' as GiftEffectType,
                    title: 'GLOBAL/BROAD EFFECT (All Chatrooms)',
                    desc: 'Cross-room broadcast banner across ALL Chatzo chatrooms simultaneously.',
                    icon: '🌐',
                  },
                ].map((item) => (
                  <div
                    key={item.type}
                    onClick={() => handleEffectTypeChange(item.type)}
                    className={`p-3 rounded-xl border cursor-pointer transition flex items-start space-x-3 ${
                      effectType === item.type
                        ? 'bg-gradient-to-r from-[#EEF2FF] to-[#F5F3FF] border-indigo-400 shadow-sm ring-1 ring-indigo-300'
                        : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <span className="text-2xl shrink-0">{item.icon}</span>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-[#0F172A]">{item.title}</h4>
                        {effectType === item.type && (
                          <span className="text-[10px] font-bold text-indigo-700 flex items-center gap-0.5">
                            <Check className="w-3 h-3" /> Selected
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#64748B] mt-0.5 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Advanced Parameters: Duration & Priority */}
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-bold text-[#0F172A]">Animation Duration</span>
                    <span className="font-mono font-bold text-indigo-700 tabular-nums">{animationDuration}s</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="15"
                    step="0.5"
                    value={animationDuration}
                    onChange={(e) => setAnimationDuration(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[9px] text-[#64748B] tabular-nums">
                    <span>1s (Snappy)</span>
                    <span>5s (Standard)</span>
                    <span>15s (Epic)</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
                  <span className="text-xs font-bold text-[#0F172A]">Loop Animation on Stage</span>
                  <button
                    type="button"
                    onClick={() => setLoopEnabled(!loopEnabled)}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                      loopEnabled
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                        : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {loopEnabled ? 'Loop Enabled 🔁' : 'One Shot ⏹️'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: VIP TIERS & EVENT SCHEDULING */}
          {activeTab === 'access' && (
            <div className="space-y-3.5 animate-in fade-in">
              {/* VIP / SVIP Visibility Controls */}
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                <label className="block text-xs font-bold text-[#0F172A]">
                  Account Tier Restriction
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setVipOnly(false);
                      setSvipOnly(false);
                    }}
                    className={`py-2 px-1 rounded-xl text-xs font-bold border transition text-center ${
                      !vipOnly && !svipOnly
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] border-indigo-500 text-white shadow-xs'
                        : 'bg-white border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    🌐 Everyone
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setVipOnly(true);
                      setSvipOnly(false);
                    }}
                    className={`py-2 px-1 rounded-xl text-xs font-bold border transition text-center ${
                      vipOnly && !svipOnly
                        ? 'bg-amber-50 border-amber-400 text-amber-800 shadow-xs'
                        : 'bg-white border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    ⭐ VIP Only
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setVipOnly(true);
                      setSvipOnly(true);
                    }}
                    className={`py-2 px-1 rounded-xl text-xs font-bold border transition text-center ${
                      svipOnly
                        ? 'bg-violet-50 border-violet-400 text-violet-800 shadow-xs'
                        : 'bg-white border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    👑 SVIP Only
                  </button>
                </div>
                <p className="text-[10px] text-[#64748B] pt-1">
                  {svipOnly
                    ? 'Only SVIP members are permitted to send this gift.'
                    : vipOnly
                    ? 'VIP and SVIP members can send this gift. Normal users cannot.'
                    : 'Open to all authenticated Chatzo partygoers.'}
                </p>
              </div>

              {/* Event & Limited Time Flags */}
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-[#0F172A] block">Festive / Event Gift</span>
                    <span className="text-[10px] text-[#64748B]">
                      Tied to a festive celebration (Diwali, New Year, Carnival, etc.)
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={eventGift}
                    onChange={(e) => setEventGift(e.target.checked)}
                    className="w-4 h-4 accent-indigo-600 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
                  <div>
                    <span className="text-xs font-bold text-[#0F172A] block">Limited Edition</span>
                    <span className="text-[10px] text-[#64748B]">
                      Automatically hides from users after end date
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={limitedGift}
                    onChange={(e) => setLimitedGift(e.target.checked)}
                    className="w-4 h-4 accent-indigo-600 cursor-pointer"
                  />
                </div>
              </div>

              {/* Event Date Range */}
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                <span className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" /> Availability Window
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] text-[#64748B] font-semibold block mb-1">Start Date</label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#0F172A] text-xs tabular-nums focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#64748B] font-semibold block mb-1">End Date</label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#0F172A] text-xs tabular-nums focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-[#64748B]">
                  After the end date passes, Chatzo automatically disables the gift for regular users.
                </p>
              </div>
            </div>
          )}

          {/* Live Quick Preview Snippet */}
          <div className="p-3 rounded-xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] shadow-xs flex items-center justify-center shrink-0">
                {thumbnailUrl && (thumbnailUrl.startsWith('http') || thumbnailUrl.startsWith('data:') || thumbnailUrl.startsWith('blob:')) ? (
                  <img
                    src={thumbnailUrl}
                    alt={name}
                    className="w-8 h-8 object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="text-2xl select-none">{icon || '🎁'}</span>
                )}
              </div>
              <div>
                <span className="text-xs font-bold text-[#0F172A] block truncate max-w-[140px]">
                  {name || 'Untitled Gift'}
                </span>
                <span className="text-[11px] font-black text-indigo-700 flex items-center gap-1 tabular-nums">
                  <Gem className="w-3 h-3 text-indigo-600" />
                  {price.toLocaleString()} Diamonds
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenPreview}
              className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-[#E2E8F0] text-xs font-bold text-[#0F172A] flex items-center gap-1.5 transition active:scale-95 shadow-xs"
            >
              <Play className="w-3.5 h-3.5 fill-indigo-600 text-indigo-600" /> Preview
            </button>
          </div>

          {/* Footer Action Buttons */}
          <div className="pt-2 flex items-center space-x-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 border border-[#E2E8F0] text-xs font-bold text-[#475569] hover:text-[#0F172A] transition"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="flex-[2] py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-xs font-black text-white flex items-center justify-center gap-1.5 shadow-md shadow-indigo-500/20 transition active:scale-95 disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {isSaving
                ? 'Publishing to Firebase...'
                : isEditing
                ? 'PUBLISH CHANGES'
                : 'PUBLISH GIFT TO LIVE CATALOG'}
            </button>
          </div>
        </form>
      </div>

      {/* Live Preview Modal - Opens instantly on top of editor with actual video/animation/audio */}
      <GiftPreviewModal
        gift={getCurrentDraftGift()}
        isOpen={isPreviewModalOpen}
        onClose={() => setIsPreviewModalOpen(false)}
        onTriggerFullPreview={(draft) => {
          if (onPreviewLive) onPreviewLive(draft);
        }}
        onUpdateGift={(updated) => {
          setRemoveBlackBg(updated.removeBlackBg ?? true);
        }}
      />
    </div>
  );
};
