import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { makePosterSvgDataUri } from '../../utils/freshPlaceholders';
import {
  X,
  Upload,
  Sparkles,
  Film,
  Image as ImageIcon,
  Gem,
  Globe,
  Radio,
  CheckCircle2,
  AlertCircle,
  Play,
  RotateCcw,
  ShieldCheck,
  Plus,
  Check,
  Layers,
  Eye,
  Sliders,
  UserCheck,
  UserX,
  Trash2,
  Wand2,
  Flame,
  Heart,
  Zap,
  Crown,
  Video,
  Lightbulb,
} from 'lucide-react';
import { GiftCategoryType, ManagedGift } from '../../types';
import {
  parsePromptToAnimationConfig,
  renderPromptAnimationFrame,
  generateVideoFromPromptAndImage,
  PromptAnimationConfig,
} from '../../services/imageToVideoEngine';

interface AddGiftModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGiftAdded?: (giftName: string) => void;
}

const DEFAULT_CATEGORY_OPTIONS: string[] = [
  'Animated',
  'Luxury',
  'Chatzo Official Gifts',
  'Classic',
  'Special',
  'Activity',
  'CP Gifting',
  'Seasonal',
];

interface PresetGiftDef {
  id: string;
  name: string;
  category: string;
  coinPrice: number;
  icon: string;
  description: string;
  animationType: string;
  animationScope: 'global' | 'room';
  showSenderReceiverName: boolean;
  badge?: string;
}

const POPULAR_GIFT_PRESETS: PresetGiftDef[] = [
  {
    id: 'gift-preset-supercar',
    name: 'Cyber Supercar',
    category: 'Chatzo Official Gifts',
    coinPrice: 5000,
    icon: '🏎️',
    description: 'Futuristic neon cyber supercar racing through the chatroom with engine roar',
    animationType: 'solar-chariot',
    animationScope: 'global',
    showSenderReceiverName: true,
    badge: 'HOT',
  },
  {
    id: 'gift-preset-dragon',
    name: 'Imperial Golden Dragon',
    category: 'Chatzo Official Gifts',
    coinPrice: 50000,
    icon: '🐉',
    description: 'Mythical golden dragon descending from the heavens with imperial fanfare',
    animationType: 'solar-chariot',
    animationScope: 'global',
    showSenderReceiverName: true,
    badge: 'SVIP',
  },
  {
    id: 'gift-preset-rocket',
    name: 'Cosmic Star Rocket',
    category: 'Animated',
    coinPrice: 10000,
    icon: '🚀',
    description: 'Interstellar rocket blasting through starry space with smoke burst',
    animationType: 'solar-chariot',
    animationScope: 'global',
    showSenderReceiverName: true,
    badge: 'POPULAR',
  },
  {
    id: 'gift-preset-crown',
    name: 'Crown of Sovereignty',
    category: 'Luxury',
    coinPrice: 25000,
    icon: '👑',
    description: 'Sparkling diamond-encrusted imperial gold crown of royal honor',
    animationType: 'crown',
    animationScope: 'global',
    showSenderReceiverName: true,
    badge: 'VIP',
  },
  {
    id: 'gift-preset-castle',
    name: 'Celestial Magic Castle',
    category: 'Luxury',
    coinPrice: 100000,
    icon: '🏰',
    description: 'Enchanted kingdom floating castle with glowing magical fireworks',
    animationType: 'solar-chariot',
    animationScope: 'global',
    showSenderReceiverName: true,
    badge: 'EPIC',
  },
  {
    id: 'gift-preset-rose',
    name: 'Royal Velvet Rose',
    category: 'Classic',
    coinPrice: 10,
    icon: '🌹',
    description: 'Blooming scarlet rose of pure love and romance',
    animationType: 'rose',
    animationScope: 'room',
    showSenderReceiverName: true,
  },
  {
    id: 'gift-preset-heart',
    name: 'Crystal Romance Heart',
    category: 'Classic',
    coinPrice: 20,
    icon: '💖',
    description: 'Glowing 3D crystal heart beating with passion',
    animationType: 'heart',
    animationScope: 'room',
    showSenderReceiverName: true,
  },
  {
    id: 'gift-preset-ring',
    name: 'Royal Diamond Ring',
    category: 'CP Gifting',
    coinPrice: 2000,
    icon: '💍',
    description: 'Brilliant solitaire diamond ring in velvet luxury box',
    animationType: 'heart',
    animationScope: 'room',
    showSenderReceiverName: true,
    badge: 'CP',
  },
  {
    id: 'gift-preset-fireworks',
    name: 'Grand Celebration Fireworks',
    category: 'Special',
    coinPrice: 15000,
    icon: '🎆',
    description: 'Spectacular multi-color fireworks lighting up the entire room',
    animationType: 'solar-chariot',
    animationScope: 'global',
    showSenderReceiverName: true,
    badge: 'HOT',
  },
  {
    id: 'gift-preset-lion',
    name: 'Golden Cyber Lion',
    category: 'Chatzo Official Gifts',
    coinPrice: 35000,
    icon: '🦁',
    description: 'Majestic golden lion with glowing celestial mane and roar',
    animationType: 'solar-chariot',
    animationScope: 'global',
    showSenderReceiverName: true,
    badge: 'NEW',
  },
  {
    id: 'gift-preset-yacht',
    name: 'Luxury Ocean Yacht',
    category: 'Luxury',
    coinPrice: 40000,
    icon: '🛥️',
    description: 'VIP luxury super-yacht gliding over tranquil azure waters',
    animationType: 'solar-chariot',
    animationScope: 'global',
    showSenderReceiverName: true,
  },
  {
    id: 'gift-preset-swan',
    name: 'Love Swan Lake',
    category: 'CP Gifting',
    coinPrice: 12000,
    icon: '🕊️',
    description: 'Pair of graceful crystal swans forming a heart on glowing lake',
    animationType: 'heart',
    animationScope: 'room',
    showSenderReceiverName: true,
    badge: 'CP',
  },
  {
    id: 'gift-preset-champagne',
    name: 'Party Champagne Pop',
    category: 'Activity',
    coinPrice: 500,
    icon: '🍾',
    description: 'Celebratory golden champagne bottle popping with golden sparkle rain',
    animationType: 'solar-chariot',
    animationScope: 'room',
    showSenderReceiverName: true,
  },
  {
    id: 'gift-preset-galaxy',
    name: 'Cosmic Galaxy Portal',
    category: 'Special',
    coinPrice: 60000,
    icon: '🌌',
    description: 'Swirling nebula portal opening up with cosmic stardust',
    animationType: 'solar-chariot',
    animationScope: 'global',
    showSenderReceiverName: true,
    badge: 'MYTHIC',
  },
];

// Sample Starter Gift Icons for Instant Image to Video Creation
const STARTER_IMAGE_OPTIONS = [
  { label: 'Dragon Fire', prompt: 'Dragon breathing powerful fire with golden sparks and dark cinematic smoke', emoji: '🐉', url: makePosterSvgDataUri('Dragon Fire', '#EF4444', '#F59E0B', '#FDE68A') },
  { label: 'Cyber Supercar', prompt: 'Cyber sports car racing at night with neon blue nitrous flames and tire smoke', emoji: '🏎️', url: makePosterSvgDataUri('Cyber Supercar', '#06B6D4', '#3B82F6', '#EC4899') },
  { label: 'Royal Crown', prompt: 'Royal golden crown with majestic spinning sun rays, ruby glints and gold dust', emoji: '👑', url: makePosterSvgDataUri('Royal Crown', '#F59E0B', '#D97706', '#FEF3C7') },
  { label: 'Diamond Glare', prompt: 'Brilliant diamond crystal shining with rainbow lens flares and starlight sparkles', emoji: '💎', url: makePosterSvgDataUri('Diamond Glare', '#38BDF8', '#6366F1', '#E0F2FE') },
  { label: 'Cosmic Rocket', prompt: 'Space rocket launching with intense fire thruster flames and cosmic galaxy stars', emoji: '🚀', url: makePosterSvgDataUri('Cosmic Rocket', '#8B5CF6', '#EC4899', '#FDE68A') },
  { label: 'Velvet Rose', prompt: 'Blooming velvet red rose with swirling flower petals and golden romantic glow', emoji: '🌹', url: makePosterSvgDataUri('Velvet Rose', '#E11D48', '#F43F5E', '#FCE7F3') },
  { label: 'Heart Love', prompt: 'Romantic 3D pink crystal heart pulsing in love vortex with floating sparkles', emoji: '💖', url: makePosterSvgDataUri('Heart Love', '#EC4899', '#8B5CF6', '#FCE7F3') },
  { label: 'Golden Lion', prompt: 'Golden lion roaring with massive concentric energy shockwaves and solar flare', emoji: '🦁', url: makePosterSvgDataUri('Golden Lion', '#F59E0B', '#EA580C', '#FEF3C7') },
];

// Quick Prompt Inspiration Ideas (1-Click Pills)
const PROMPT_INSPIRATION_PILLS = [
  { label: '🐉 Dragon Fire Breath', prompt: 'Dragon breathing intense realistic flames with flying golden embers and dark cinematic smoke' },
  { label: '🏎️ Supercar Drift & Smoke', prompt: 'Cyber sports car drifting with glowing neon tire smoke streaks and headlight flares' },
  { label: '🚀 Rocket Blastoff to Space', prompt: 'Space rocket blasting off with roaring fire plume and starry cosmic nebula background' },
  { label: '💎 Diamond Rainbow Flares', prompt: 'Diamond crystal gleaming with radiant lens flares, rainbow reflections and sparkle dust' },
  { label: '👑 Royal Golden Sunburst', prompt: 'Royal crown glowing with rotating majestic sunburst rays and golden imperial aura' },
  { label: '🌹 Blooming Rose Petals', prompt: 'Velvet rose blooming with flying swirling red petals and soft romantic bokeh light' },
  { label: '💖 Love Hearts Vortex', prompt: '3D romantic pink hearts swirling in a floating love vortex with glitter shimmer' },
  { label: '⚡ Electric Thunder Lightning', prompt: 'Electric lightning bolts branching across the screen with purple and cyan neon shockwave' },
  { label: '🎆 Fireworks Sky Blast', prompt: 'Grand celebration fireworks exploding in the night sky with cascading multi-color sparks' },
  { label: '🦁 Golden Lion Shockwave', prompt: 'Majestic golden lion roaring with expanding solar energy shockwave rings' },
  { label: '🌊 Ocean Wave Aqua Ripple', prompt: 'Fluid ocean water waves rippling with turquoise crystal light and floating air bubbles' },
  { label: '💰 Golden Coin Shower', prompt: 'Shower of gleaming gold coins and dollar diamonds raining down from above with rich shine' },
  { label: '🔮 Arcane Magic Portal', prompt: 'Mystic glowing magic portal with purple arcane runes and floating spell stardust' },
  { label: '❄️ Frozen Blizzard', prompt: 'Crystal snowflakes falling with icy frost mist and cold cyan sparkling lights' },
  { label: '🪶 Angel Wings Aura', prompt: 'Glowing celestial angel wings unfolding with floating soft golden feathers' },
];

interface CustomUploadItem {
  id: string;
  name: string;
  price: number;
  category: string;
  mediaUrl: string;
  mediaType: 'video' | 'gif' | 'image';
  fileName: string;
  fileSize: string;
  animationScope: 'global' | 'room';
  showSenderReceiverName: boolean;
  animationPrompt: string;
}

export const AddGiftModal: React.FC<AddGiftModalProps> = ({
  isOpen,
  onClose,
  onGiftAdded,
}) => {
  const { addMultipleGifts, createGift, showToast } = useApp();

  const [activeTab, setActiveTab] = useState<'promptToVideo' | 'upload' | 'presets'>('promptToVideo');

  // 1. Prompt-to-Video Studio State
  const [studioImageSrc, setStudioImageSrc] = useState<string>(STARTER_IMAGE_OPTIONS[0].url);
  const [studioGiftName, setStudioGiftName] = useState<string>('Dragon Fire');
  const [studioPrompt, setStudioPrompt] = useState<string>(STARTER_IMAGE_OPTIONS[0].prompt);
  const [studioPrice, setStudioPrice] = useState<number>(50000);
  const [studioCategory, setStudioCategory] = useState<string>('Chatzo Official Gifts');
  const [studioSpeed, setStudioSpeed] = useState<number>(1.0);
  const [studioIntensity, setStudioIntensity] = useState<number>(1.0);
  const [studioShowNames, setStudioShowNames] = useState<boolean>(true);
  const [studioAnimationScope, setStudioAnimationScope] = useState<'global' | 'room'>('global');
  const [isGeneratingVideo, setIsGeneratingVideo] = useState<boolean>(false);
  const [videoGenProgress, setVideoGenProgress] = useState<number>(0);
  const [generationStatusText, setGenerationStatusText] = useState<string>('');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);

  // 2. Custom Uploads State
  const [customUploads, setCustomUploads] = useState<CustomUploadItem[]>([]);
  const [customCategory, setCustomCategory] = useState<string>('Chatzo Official Gifts');
  const [customShowNames, setCustomShowNames] = useState<boolean>(true);
  const [isUploadingCustom, setIsUploadingCustom] = useState<boolean>(false);
  const [isConvertingAll, setIsConvertingAll] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 3. Presets State
  const [selectedPresetIds, setSelectedPresetIds] = useState<string[]>(() => [
    'gift-preset-supercar',
    'gift-preset-dragon',
    'gift-preset-rose',
    'gift-preset-heart',
    'gift-preset-rocket',
  ]);
  const [presetShowNames, setPresetShowNames] = useState<boolean>(true);
  const [isAddingPresets, setIsAddingPresets] = useState<boolean>(false);

  const studioFileInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const loadedStudioImgRef = useRef<HTMLImageElement | null>(null);

  // Dynamically compute animation configuration based on the user's prompt
  const currentPromptConfig: PromptAnimationConfig = useMemo(() => {
    return parsePromptToAnimationConfig(studioPrompt, {
      speed: studioSpeed,
      intensity: studioIntensity,
    });
  }, [studioPrompt, studioSpeed, studioIntensity]);

  // Live Canvas Rendering Loop driven directly by the user's prompt!
  useEffect(() => {
    if (!isOpen || activeTab !== 'promptToVideo') return;

    let isMounted = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (isMounted) {
        loadedStudioImgRef.current = img;
      }
    };
    img.src = studioImageSrc;

    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let startTime = performance.now();

    const loop = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      renderPromptAnimationFrame(
        ctx,
        loadedStudioImgRef.current,
        currentPromptConfig,
        elapsed,
        canvas.width,
        canvas.height
      );
      animFrameIdRef.current = requestAnimationFrame(loop);
    };

    animFrameIdRef.current = requestAnimationFrame(loop);

    return () => {
      isMounted = false;
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [isOpen, activeTab, studioImageSrc, currentPromptConfig]);

  if (!isOpen) return null;

  // Generate Video from Prompt and Image
  const handleGenerateVideoFromPrompt = async () => {
    if (!studioPrompt.trim()) {
      showToast('Please enter an animation prompt (e.g. dragon breathing fire)', 'error');
      return;
    }
    if (!studioGiftName.trim()) {
      showToast('Please enter a name for the gift', 'error');
      return;
    }

    setIsGeneratingVideo(true);
    setVideoGenProgress(5);
    setGenerationStatusText('Analyzing your prompt...');
    soundEngine.playSuccess();

    try {
      // Client-side video generation directly following the user's prompt!
      const { videoUrl, config } = await generateVideoFromPromptAndImage(
        studioImageSrc,
        studioPrompt,
        {
          durationSec: 3.0,
          fps: 30,
          width: 480,
          height: 480,
          speed: studioSpeed,
          intensity: studioIntensity,
          onProgress: (p, status) => {
            setVideoGenProgress(p);
            setGenerationStatusText(status);
          },
        }
      );

      setGeneratedVideoUrl(videoUrl);
      const isGlobal = studioAnimationScope === 'global';
      const coinPrice = Number(studioPrice) || 50000;
      const diamondPrice = Math.max(1, Math.round(coinPrice / 10));
      const newGiftId = `gift_ai_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

      await createGift({
        id: newGiftId,
        name: studioGiftName.trim(),
        category: studioCategory as GiftCategoryType,
        price: diamondPrice,
        coinPrice: coinPrice,
        diamondPrice: diamondPrice,
        icon: '🎬',
        animationType: 'mp4-video',
        thumbnailUrl: studioImageSrc,
        animationUrl: videoUrl,
        videoUrl: videoUrl,
        description: studioPrompt.trim(),
        globalBroadcast: isGlobal,
        roomBroadcast: true,
        animationScope: studioAnimationScope,
        fullScreenEffect: isGlobal,
        showSenderReceiverName: studioShowNames,
        soundEnabled: true,
        active: true,
        isNew: true,
      });

      showToast(`🎬 Video created from prompt "${config.themeName}" & added to Send Gifting!`, 'success');
      onGiftAdded?.(studioGiftName);
      onClose();
    } catch (err: any) {
      console.error('Error generating video from prompt:', err);
      showToast(err?.message || 'Failed to generate video. Please try again.', 'error');
    } finally {
      setIsGeneratingVideo(false);
      setVideoGenProgress(0);
      setGenerationStatusText('');
    }
  };

  // Studio image upload from user device
  const handleStudioFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    soundEngine.playClick();
    const cleanName = file.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    setStudioGiftName(cleanName || 'Custom Video Gift');

    const reader = new FileReader();
    reader.onload = (event) => {
      const res = event.target?.result as string;
      if (res) {
        setStudioImageSrc(res);
        setGeneratedVideoUrl(null);
      }
    };
    reader.readAsDataURL(file);
  };

  // Custom Uploads file selection
  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setErrorMsg(null);
    soundEngine.playClick();

    files.forEach((file) => {
      const lowerName = file.name.toLowerCase();
      const isVideo =
        file.type.startsWith('video/') ||
        lowerName.endsWith('.mp4') ||
        lowerName.endsWith('.webm');
      const isGif = file.type === 'image/gif' || lowerName.endsWith('.gif');
      const isImage = file.type.startsWith('image/');

      if (!isVideo && !isGif && !isImage) return;

      const mediaType: 'video' | 'gif' | 'image' = isVideo
        ? 'video'
        : isGif
        ? 'gif'
        : 'image';

      const cleanName = file.name
        .replace(/\.[^/.]+$/, '')
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (result) {
          setCustomUploads((prev) => [
            ...prev,
            {
              id: `upload_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              name: cleanName || 'Custom Gift',
              price: 9999,
              category: customCategory,
              mediaUrl: result,
              mediaType,
              fileName: file.name,
              fileSize: (file.size / (1024 * 1024)).toFixed(2) + ' MB',
              animationScope: 'global',
              showSenderReceiverName: customShowNames,
              animationPrompt: 'Animate this image with glowing particle aura and cinematic zoom',
            },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemoveCustomUpload = (id: string) => {
    soundEngine.playClick();
    setCustomUploads((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateCustomUpload = (id: string, updates: Partial<CustomUploadItem>) => {
    setCustomUploads((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    );
  };

  // Convert uploaded image to video with prompt right in the queue
  const handleConvertUploadItemWithPrompt = async (item: CustomUploadItem) => {
    soundEngine.playSuccess();
    const prompt = item.animationPrompt || 'Cinematic glowing fireworks and sparkle animation';
    showToast(`🎥 Rendering video from image with prompt: "${prompt}"...`, 'info');

    try {
      const { videoUrl } = await generateVideoFromPromptAndImage(item.mediaUrl, prompt, {
        durationSec: 3.0,
        fps: 30,
        width: 480,
        height: 480,
      });

      handleUpdateCustomUpload(item.id, {
        mediaUrl: videoUrl,
        mediaType: 'video',
        fileName: `${item.name}.webm`,
      });
      showToast(`✅ "${item.name}" converted to Animated Video successfully!`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Error converting image to video', 'error');
    }
  };

  // Convert all uploaded images into videos using their prompts
  const handleConvertAllImagesWithPrompt = async () => {
    const imagesToConvert = customUploads.filter((i) => i.mediaType === 'image');
    if (imagesToConvert.length === 0) return;
    setIsConvertingAll(true);
    soundEngine.playSuccess();
    showToast(`🎬 Converting ${imagesToConvert.length} image(s) to Video Gifts using prompts...`, 'info');
    for (const item of imagesToConvert) {
      await handleConvertUploadItemWithPrompt(item);
    }
    setIsConvertingAll(false);
  };

  // Add all custom uploads to tray
  const handleAddCustomGifts = async () => {
    if (customUploads.length === 0) {
      setErrorMsg('Please select at least one media file.');
      return;
    }

    setIsUploadingCustom(true);
    soundEngine.playSuccess();

    try {
      const itemsToAdd: Partial<ManagedGift>[] = customUploads.map((item) => {
        const uniqueId = `gift_custom_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        const isGlobal = item.animationScope === 'global';
        const coinPrice = Number(item.price) || 9999;
        const diamondPrice = Math.max(1, Math.round(coinPrice / 10));

        return {
          id: uniqueId,
          name: item.name.trim() || 'Custom Gift',
          category: item.category as GiftCategoryType,
          price: diamondPrice,
          coinPrice: coinPrice,
          diamondPrice: diamondPrice,
          icon: item.mediaType === 'video' ? '🎬' : item.mediaType === 'gif' ? '✨' : '🎁',
          animationType: item.mediaType === 'video' ? 'mp4-video' : 'gif-animation',
          thumbnailUrl: item.mediaUrl,
          animationUrl: item.mediaUrl,
          videoUrl: item.mediaType === 'video' ? item.mediaUrl : undefined,
          description: item.animationPrompt,
          globalBroadcast: isGlobal,
          roomBroadcast: true,
          animationScope: item.animationScope,
          fullScreenEffect: isGlobal,
          showSenderReceiverName: item.showSenderReceiverName,
          soundEnabled: true,
          active: true,
          isNew: true,
        };
      });

      const res = await addMultipleGifts(itemsToAdd);
      if (res.success) {
        showToast(`🎉 Successfully added ${res.count} custom gifts to Send Gifting!`, 'success');
        onGiftAdded?.(`${res.count} custom gifts`);
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error adding gifts');
    } finally {
      setIsUploadingCustom(false);
    }
  };

  // Presets Handlers
  const handleTogglePreset = (id: string) => {
    soundEngine.playClick();
    setSelectedPresetIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSelectAllPresets = () => {
    soundEngine.playClick();
    if (selectedPresetIds.length === POPULAR_GIFT_PRESETS.length) {
      setSelectedPresetIds([]);
    } else {
      setSelectedPresetIds(POPULAR_GIFT_PRESETS.map((p) => p.id));
    }
  };

  const handleAddSelectedPresets = async () => {
    if (selectedPresetIds.length === 0) {
      showToast('Please select at least one gift to add!', 'error');
      return;
    }

    setIsAddingPresets(true);
    soundEngine.playSuccess();

    try {
      const selectedDefs = POPULAR_GIFT_PRESETS.filter((p) =>
        selectedPresetIds.includes(p.id)
      );

      const itemsToAdd: Partial<ManagedGift>[] = selectedDefs.map((def) => {
        const uniqueId = `gift_${def.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}`;
        return {
          id: uniqueId,
          name: def.name,
          category: def.category as GiftCategoryType,
          coinPrice: def.coinPrice,
          price: Math.max(1, Math.round(def.coinPrice / 10)),
          diamondPrice: Math.max(1, Math.round(def.coinPrice / 10)),
          icon: def.icon,
          description: def.description,
          animationType: def.animationType,
          animationScope: def.animationScope,
          roomBroadcast: true,
          globalBroadcast: def.animationScope === 'global',
          fullScreenEffect: def.animationScope === 'global',
          showSenderReceiverName: presetShowNames,
          soundEnabled: true,
          active: true,
          badge: def.badge,
          isNew: true,
        };
      });

      const res = await addMultipleGifts(itemsToAdd);
      if (res.success) {
        showToast(`🎉 Successfully added ${res.count} gifts to Send Gifting!`, 'success');
        onGiftAdded?.(`${res.count} gifts`);
        onClose();
      }
    } catch (err: any) {
      showToast(err?.message || 'Error adding gifts', 'error');
    } finally {
      setIsAddingPresets(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/45 backdrop-blur-md select-none">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-2xl bg-white border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-[#0F172A] overflow-hidden flex flex-col max-h-[94vh]"
        >
          {/* Header */}
          <div className="p-3.5 sm:p-4 border-b border-[#E2E8F0] bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow-md">
                <Wand2 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-base font-black text-[#0F172A] tracking-tight">
                    AI Prompt Image-to-Video Studio
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[#D97706] text-[9px] font-black uppercase tracking-wider flex items-center space-x-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>Prompt Driven</span>
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B] font-medium">
                  Jaisa prompt aap likhenge, image se waisi animated video banegi
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition active:scale-95 cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center border-b border-[#E2E8F0] bg-[#F8FAFC] px-2 pt-1.5 overflow-x-auto no-scrollbar">
            {/* Tab 1: AI Prompt Image-to-Video Studio */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('promptToVideo');
              }}
              className={`flex-1 py-2 px-3 text-xs font-black rounded-t-xl transition cursor-pointer flex items-center justify-center space-x-1.5 border-b-2 whitespace-nowrap ${
                activeTab === 'promptToVideo'
                  ? 'border-[#6366F1] text-[#4F46E5] bg-white shadow-xs'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5 text-[#6366F1]" />
              <span>Prompt se Video Banayein (AI Studio)</span>
            </button>

            {/* Tab 2: Custom Gallery Upload with Prompt Field */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('upload');
              }}
              className={`flex-1 py-2 px-3 text-xs font-black rounded-t-xl transition cursor-pointer flex items-center justify-center space-x-1.5 border-b-2 whitespace-nowrap ${
                activeTab === 'upload'
                  ? 'border-[#6366F1] text-[#4F46E5] bg-white shadow-xs'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Upload className="w-3.5 h-3.5 text-cyan-600" />
              <span>Direct Media Upload</span>
            </button>

            {/* Tab 3: Popular Presets Pack */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('presets');
              }}
              className={`flex-1 py-2 px-3 text-xs font-black rounded-t-xl transition cursor-pointer flex items-center justify-center space-x-1.5 border-b-2 whitespace-nowrap ${
                activeTab === 'presets'
                  ? 'border-[#6366F1] text-[#4F46E5] bg-white shadow-xs'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-pink-500" />
              <span>Popular Packs ({POPULAR_GIFT_PRESETS.length})</span>
            </button>
          </div>

          {/* Modal Body */}
          <div className="p-3.5 sm:p-4 overflow-y-auto space-y-3.5 flex-1 bg-white">
            {errorMsg && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* TAB 1: AI PROMPT IMAGE-TO-VIDEO STUDIO */}
            {activeTab === 'promptToVideo' && (
              <div className="space-y-3.5">
                {/* Top Section: Live Canvas Preview Driven by Prompt + Image Selection */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {/* Left: 60fps Live Canvas Rendering */}
                  <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col items-center justify-center relative shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
                    <div className="relative w-48 h-48 sm:w-56 sm:h-56 rounded-2xl overflow-hidden bg-[#0F172A] flex items-center justify-center border border-[#CBD5E1] shadow-inner">
                      <canvas
                        ref={previewCanvasRef}
                        width={480}
                        height={480}
                        className="w-full h-full object-contain"
                      />

                      {/* Top live badge displaying current prompt theme */}
                      <div className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full bg-white/95 backdrop-blur-md border border-[#E2E8F0] text-[9px] font-black text-[#0F172A] flex items-center space-x-1 max-w-[200px] truncate shadow-sm">
                        <span className="w-2 h-2 rounded-full bg-[#10B981] animate-ping shrink-0" />
                        <span className="truncate">{currentPromptConfig.themeName}</span>
                      </div>

                      {/* Generation Loading Overlay */}
                      {isGeneratingVideo && (
                        <div className="absolute inset-0 bg-slate-900/85 backdrop-blur-md flex flex-col items-center justify-center p-4 text-center z-20">
                          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center mb-2 shadow-lg animate-spin">
                            <Wand2 className="w-6 h-6" />
                          </div>
                          <span className="text-xs font-black text-amber-300">
                            Generating Video from Prompt...
                          </span>
                          <span className="text-[10px] text-slate-300 mt-0.5 max-w-[180px] truncate">
                            {generationStatusText || 'Rendering frames...'}
                          </span>
                          <span className="text-lg font-black text-white mt-1 tabular-nums">
                            {videoGenProgress}%
                          </span>
                          <div className="w-36 h-2 bg-white/20 rounded-full mt-2 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] rounded-full transition-all duration-150"
                              style={{ width: `${videoGenProgress}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Canvas Controls: Speed & Glow */}
                    <div className="mt-2.5 w-full flex items-center justify-between text-[10px] text-[#475569] font-semibold px-1">
                      <div className="flex items-center space-x-1">
                        <span>Speed:</span>
                        {[0.7, 1.0, 1.5].map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setStudioSpeed(s)}
                            className={`px-1.5 py-0.5 rounded-md font-bold transition cursor-pointer ${
                              studioSpeed === s
                                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white'
                                : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                            }`}
                          >
                            {s}x
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center space-x-1">
                        <span>Glow Intensity:</span>
                        {[0.6, 1.0, 1.4].map((intVal, idx) => (
                          <button
                            key={intVal}
                            type="button"
                            onClick={() => setStudioIntensity(intVal)}
                            className={`px-1.5 py-0.5 rounded-md font-bold transition cursor-pointer ${
                              studioIntensity === intVal
                                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white'
                                : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                            }`}
                          >
                            {idx === 0 ? 'Subtle' : idx === 1 ? 'Balanced' : 'Ultra'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Right: Select Image + Name & Price */}
                  <div className="space-y-2.5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-black uppercase tracking-wider text-[#4F46E5] flex items-center space-x-1">
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>1. Select or Upload Image:</span>
                        </label>

                        <input
                          ref={studioFileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleStudioFileSelected}
                          className="hidden"
                        />

                        <button
                          type="button"
                          onClick={() => studioFileInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white text-[10px] font-black flex items-center space-x-1 transition active:scale-95 cursor-pointer shadow-sm"
                        >
                          <Upload className="w-3 h-3" />
                          <span>Upload Image 📁</span>
                        </button>
                      </div>

                      {/* Quick Starter Icon Choices */}
                      <div className="grid grid-cols-4 gap-1.5 mb-2">
                        {STARTER_IMAGE_OPTIONS.map((item) => {
                          const isPicked = studioImageSrc === item.url;
                          return (
                            <button
                              key={item.label}
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                setStudioImageSrc(item.url);
                                setStudioGiftName(item.label);
                                setStudioPrompt(item.prompt);
                                setGeneratedVideoUrl(null);
                              }}
                              className={`p-1.5 rounded-xl border flex flex-col items-center justify-center transition active:scale-95 cursor-pointer ${
                                isPicked
                                  ? 'bg-[#EEF2FF] border-[#6366F1] shadow-sm ring-1 ring-indigo-200'
                                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#CBD5E1]'
                              }`}
                            >
                              <span className="text-xl">{item.emoji}</span>
                              <span className="text-[9px] font-bold text-[#1E293B] mt-0.5 truncate w-full text-center">
                                {item.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Gift Name & Price */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="text-[10px] font-bold text-[#64748B] block mb-0.5">
                          Gift Name:
                        </label>
                        <input
                          type="text"
                          value={studioGiftName}
                          onChange={(e) => setStudioGiftName(e.target.value)}
                          className="w-full p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-bold text-xs focus:outline-none focus:border-[#6366F1]"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-[#D97706] block mb-0.5">
                          Price (Diamonds):
                        </label>
                        <input
                          type="number"
                          min={1}
                          step={100}
                          value={studioPrice}
                          onChange={(e) => setStudioPrice(Math.max(1, Number(e.target.value)))}
                          className="w-full p-2 rounded-xl bg-amber-50/70 border border-amber-200 text-[#D97706] font-mono font-bold text-xs tabular-nums focus:outline-none focus:border-[#6366F1]"
                        />
                      </div>
                    </div>

                    {/* Sender & Receiver Name Toggle */}
                    <div className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                      <span className="text-[10.5px] font-black text-[#1E293B]">
                        Show Sender &amp; Receiver Name:
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setStudioShowNames((prev) => !prev);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black flex items-center space-x-1 transition cursor-pointer ${
                          studioShowNames
                            ? 'bg-[#10B981] text-white shadow-xs'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {studioShowNames ? (
                          <>
                            <UserCheck className="w-3 h-3 stroke-[2.5]" />
                            <span>Names ON</span>
                          </>
                        ) : (
                          <>
                            <UserX className="w-3 h-3 stroke-[2.5]" />
                            <span>Names OFF</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* 2. THE PROMPT OPTION (REPLACED HARDCODED BUTTONS PER USER REQUEST!) */}
                <div className="p-3 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] space-y-2.5 shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black uppercase tracking-wider text-[#4F46E5] flex items-center space-x-1.5">
                      <Wand2 className="w-4 h-4 text-[#6366F1] animate-pulse" />
                      <span>2. Video Animation Prompt (जैसा प्रॉम्प्ट देंगे वैसी वीडियो बनेगी):</span>
                    </label>
                    <span className="text-[10px] text-[#4F46E5] font-bold bg-white px-2 py-0.5 rounded-full border border-[#E2E8F0]">
                      AI Powered
                    </span>
                  </div>

                  {/* Textarea for custom prompt */}
                  <div className="relative">
                    <textarea
                      rows={2}
                      value={studioPrompt}
                      onChange={(e) => {
                        setStudioPrompt(e.target.value);
                        setGeneratedVideoUrl(null);
                      }}
                      placeholder="e.g. 'Dragon breathing powerful fire with golden sparks and dark cinematic smoke', 'Supercar racing at night with blue neon tire smoke', 'Diamond shining with golden stars explosion'..."
                      className="w-full p-2.5 pr-8 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] text-xs font-medium focus:outline-none focus:border-[#6366F1] transition resize-none leading-relaxed shadow-xs"
                    />
                    {studioPrompt && (
                      <button
                        type="button"
                        onClick={() => setStudioPrompt('')}
                        className="absolute top-2 right-2 text-[#64748B] hover:text-[#0F172A]"
                        title="Clear prompt"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* One-Tap Quick Prompt Ideas & Inspiration */}
                  <div className="space-y-1">
                    <div className="flex items-center space-x-1 text-[10px] text-[#475569] font-bold">
                      <Lightbulb className="w-3 h-3 text-amber-500" />
                      <span>Quick Prompt Ideas (Tap to apply instantly):</span>
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                      {PROMPT_INSPIRATION_PILLS.map((pill) => (
                        <button
                          key={pill.label}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setStudioPrompt(pill.prompt);
                            setGeneratedVideoUrl(null);
                          }}
                          className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border whitespace-nowrap transition cursor-pointer active:scale-95 ${
                            studioPrompt === pill.prompt
                              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-[#6366F1] font-black shadow-sm'
                              : 'bg-white border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] hover:border-[#6366F1]'
                          }`}
                        >
                          {pill.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bottom Action: Generate Video from Prompt */}
                <div className="pt-2 flex items-center justify-between border-t border-[#E2E8F0] gap-2">
                  <div className="text-xs text-[#64748B] flex items-center space-x-1.5 min-w-0">
                    <Video className="w-4 h-4 text-[#6366F1] shrink-0" />
                    <span className="truncate max-w-[260px] sm:max-w-none text-[11px]">
                      Theme active: <strong className="text-[#0F172A]">{currentPromptConfig.themeName}</strong>
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleGenerateVideoFromPrompt}
                    disabled={isGeneratingVideo || !studioPrompt.trim()}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white text-xs font-black uppercase tracking-wider shadow-md flex items-center space-x-2 transition active:scale-95 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Wand2 className="w-4 h-4" />
                    <span>
                      {isGeneratingVideo
                        ? `Generating (${videoGenProgress}%)...`
                        : '🎬 Generate Video from Prompt & Add Gift'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: DIRECT MEDIA UPLOAD (WITH PROMPT OPTION) */}
            {activeTab === 'upload' && (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-black uppercase tracking-wider text-[#0F172A] block mb-1.5 flex items-center justify-between">
                    <span>Upload MP4 Video, GIF, or Image (Single or Multiple):</span>
                    <span className="text-[10px] text-[#6366F1] font-bold">Gallery Upload</span>
                  </label>

                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="video/mp4,video/webm,image/gif,image/png,image/webp,image/jpeg"
                    onChange={handleFilesSelected}
                    className="hidden"
                  />

                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="p-5 border-2 border-dashed border-indigo-300 hover:border-[#6366F1] rounded-2xl bg-[#F8FAFC] hover:bg-indigo-50/50 text-center cursor-pointer transition flex flex-col items-center justify-center space-y-2 group"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow-md shadow-indigo-500/20 group-hover:scale-105 transition">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs font-black text-[#0F172A]">
                        Tap to Choose MP4 or Image from Gallery
                      </p>
                      <p className="text-[10.5px] text-[#64748B] mt-0.5">
                        Images can be turned into animated video with your custom prompt!
                      </p>
                    </div>
                    <span className="px-3.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-[#6366F1] font-black text-[10px] shadow-xs">
                      + Select Files from Device 📁
                    </span>
                  </div>
                </div>

                {/* Selected Files Queue */}
                {customUploads.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="text-xs font-black text-[#0F172A] uppercase">
                        Selected Files ({customUploads.length}):
                      </span>
                      <div className="flex items-center space-x-2">
                        {customUploads.some((i) => i.mediaType === 'image') && (
                          <button
                            type="button"
                            onClick={handleConvertAllImagesWithPrompt}
                            disabled={isConvertingAll}
                            className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-[10px] flex items-center space-x-1 shadow-sm cursor-pointer active:scale-95 transition disabled:opacity-50"
                          >
                            <Wand2 className="w-3 h-3" />
                            <span>
                              {isConvertingAll ? 'Converting Images...' : 'Make Video for All Images 🎬'}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="text-[10px] text-[#6366F1] font-bold hover:underline cursor-pointer flex items-center space-x-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add More</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                      {customUploads.map((item) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-2.5 min-w-0">
                              <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-900 flex items-center justify-center shrink-0 border border-[#E2E8F0]">
                                {item.mediaType === 'video' ? (
                                  <video
                                    src={item.mediaUrl}
                                    autoPlay
                                    loop
                                    muted
                                    playsInline
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <img
                                    src={item.mediaUrl}
                                    alt={item.name}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                )}
                              </div>
                              <div className="min-w-0">
                                <span className="text-xs font-black text-[#0F172A] truncate block">
                                  {item.fileName}
                                </span>
                                <span className="text-[10px] text-[#64748B]">
                                  {item.fileSize} · {item.mediaType.toUpperCase()}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center space-x-1.5">
                              {item.mediaType === 'image' && (
                                <button
                                  type="button"
                                  onClick={() => handleConvertUploadItemWithPrompt(item)}
                                  className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-[10px] flex items-center space-x-1 shadow-sm cursor-pointer active:scale-95 transition"
                                  title="Turn this image into a video using the prompt below"
                                >
                                  <Wand2 className="w-3 h-3" />
                                  <span>Make Video 🎥</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleRemoveCustomUpload(item.id)}
                                className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 flex items-center justify-center cursor-pointer transition active:scale-95"
                                title="Remove file"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Item settings: Name, Price, and Prompt */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            <div>
                              <label className="text-[10px] font-bold text-[#475569] block mb-0.5">
                                Gift Name:
                              </label>
                              <input
                                type="text"
                                value={item.name}
                                onChange={(e) =>
                                  handleUpdateCustomUpload(item.id, { name: e.target.value })
                                }
                                className="w-full p-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#0F172A] text-xs focus:outline-none focus:border-[#6366F1]"
                              />
                            </div>

                            <div>
                              <label className="text-[10px] font-bold text-[#D97706] block mb-0.5">
                                Price (Diamonds):
                              </label>
                              <input
                                type="number"
                                min={1}
                                step={100}
                                value={item.price}
                                onChange={(e) =>
                                  handleUpdateCustomUpload(item.id, {
                                    price: Math.max(1, Number(e.target.value)),
                                  })
                                }
                                className="w-full p-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#D97706] font-mono tabular-nums font-bold text-xs focus:outline-none focus:border-[#6366F1]"
                              />
                            </div>
                          </div>

                          {/* Prompt Option for this file */}
                          <div>
                            <label className="text-[10px] font-bold text-[#475569] block mb-0.5">
                              Animation Prompt (e.g. fire flames, neon drift, fireworks):
                            </label>
                            <input
                              type="text"
                              value={item.animationPrompt}
                              onChange={(e) =>
                                handleUpdateCustomUpload(item.id, { animationPrompt: e.target.value })
                              }
                              placeholder="Describe animation for this gift..."
                              className="w-full p-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[#1E293B] placeholder-[#94A3B8] text-xs focus:outline-none focus:border-[#6366F1]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Bottom Action */}
                <div className="pt-2 flex items-center justify-between border-t border-[#E2E8F0]">
                  <span className="text-xs text-[#475569]">
                    Ready to add: <span className="font-bold text-[#6366F1] tabular-nums">{customUploads.length}</span> custom gift(s)
                  </span>

                  <button
                    type="button"
                    onClick={handleAddCustomGifts}
                    disabled={isUploadingCustom || customUploads.length === 0}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-indigo-500/20 flex items-center space-x-2 transition active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {isUploadingCustom
                        ? 'Adding Gifts...'
                        : `Add All (${customUploads.length}) Custom Gifts`}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: POPULAR GIFTS PACK MULTI-SELECT */}
            {activeTab === 'presets' && (
              <div className="space-y-4">
                <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={handleSelectAllPresets}
                      className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[#6366F1] text-xs font-black transition cursor-pointer flex items-center space-x-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {selectedPresetIds.length === POPULAR_GIFT_PRESETS.length
                          ? 'Deselect All'
                          : 'Select All (14 Gifts)'}
                      </span>
                    </button>
                    <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                      {selectedPresetIds.length} of {POPULAR_GIFT_PRESETS.length} selected
                    </span>
                  </div>

                  <div className="flex items-center space-x-2 bg-white px-3 py-1.5 rounded-xl border border-[#E2E8F0]">
                    <span className="text-[11px] font-black text-[#0F172A]">
                      Show Sender &amp; Receiver Name:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setPresetShowNames((prev) => !prev);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-black flex items-center space-x-1 transition cursor-pointer ${
                        presetShowNames
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {presetShowNames ? (
                        <>
                          <UserCheck className="w-3 h-3 stroke-[2.5]" />
                          <span>Names ON</span>
                        </>
                      ) : (
                        <>
                          <UserX className="w-3 h-3 stroke-[2.5]" />
                          <span>Names OFF</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                  {POPULAR_GIFT_PRESETS.map((preset) => {
                    const isSelected = selectedPresetIds.includes(preset.id);
                    return (
                      <div
                        key={preset.id}
                        onClick={() => handleTogglePreset(preset.id)}
                        className={`relative rounded-2xl p-2.5 border transition cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'bg-indigo-50/70 border-[#6366F1] ring-2 ring-[#6366F1]/25 shadow-sm'
                            : 'bg-white border-[#E2E8F0] hover:border-indigo-200 hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div
                          className={`absolute top-2 left-2 w-5 h-5 rounded-lg flex items-center justify-center text-xs font-black transition ${
                            isSelected
                              ? 'bg-[#6366F1] text-white shadow-xs'
                              : 'bg-[#F1F5F9] text-transparent border border-[#CBD5E1]'
                          }`}
                        >
                          ✓
                        </div>

                        {preset.badge && (
                          <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-full text-[8px] font-black bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs">
                            {preset.badge}
                          </span>
                        )}

                        <div className="flex flex-col items-center text-center mt-3">
                          <span className="text-3xl mb-1 filter drop-shadow-xs">
                            {preset.icon}
                          </span>
                          <span className="text-xs font-black text-[#0F172A] truncate w-full">
                            {preset.name}
                          </span>
                          <span className="text-[10px] text-[#64748B] truncate w-full">
                            {preset.category}
                          </span>
                        </div>

                        <div className="mt-2 pt-1.5 border-t border-[#E2E8F0] flex items-center justify-between text-[10.5px]">
                          <span className="text-sky-600 font-black flex items-center space-x-1 tabular-nums">
                            <Gem className="w-2.5 h-2.5 text-sky-500" />
                            <span>{preset.coinPrice.toLocaleString()}</span>
                          </span>
                          <span className="text-[9px] text-[#6366F1] font-bold">
                            {preset.animationScope === 'global' ? '🌐 Global' : '📍 Room'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 flex items-center justify-between border-t border-[#E2E8F0]">
                  <div className="text-xs text-[#475569]">
                    <span className="font-bold text-[#6366F1] tabular-nums">{selectedPresetIds.length}</span> gifts selected for Send Gifting tray
                  </div>

                  <button
                    type="button"
                    onClick={handleAddSelectedPresets}
                    disabled={isAddingPresets || selectedPresetIds.length === 0}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-indigo-500/20 flex items-center space-x-2 transition active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {isAddingPresets
                        ? 'Adding Gifts...'
                        : `Add Selected (${selectedPresetIds.length}) Gifts to Tray`}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
