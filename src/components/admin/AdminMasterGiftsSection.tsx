import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Gift,
  Plus,
  Play,
  Edit3,
  Trash2,
  Power,
  Sparkles,
  Search,
  X,
  Film,
  Gem,
  PackagePlus,
  Wand2,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Globe,
  Radio,
  ShieldCheck,
  Loader2,
  Sliders,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ManagedGift,
  SenderReceiverOverlayConfig,
  User,
} from '../../types';
import {
  subscribeToGifts,
  createGiftInFirestore,
  updateGiftInFirestore,
  deleteGiftInFirestore,
} from '../../services/giftService';
import { grantGiftToUserBag } from '../../services/userService';
import { isOfficialDiamondAdmin } from '../../services/adminDiamondGrantService';
import { UniversalGiftPlayer, detectGiftFormat } from '../common/UniversalGiftPlayer';
import { GiftVisualIcon } from '../room/GiftVisualIcon';
import { GiftPreviewModal } from './GiftPreviewModal';
import { soundEngine } from '../../utils/soundEffects';

interface AdminMasterGiftsSectionProps {
  currentUser: User;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const GIFT_CATEGORIES = ['Popular', 'Classic', 'Luxury', 'Lucky', 'Couple', 'Event', 'VIP'] as const;
type MasterGiftCategory = (typeof GIFT_CATEGORIES)[number] | string;

type FrameStyleOption = 'royal_gold' | 'neon_cyber' | 'romantic_rose' | 'crystal_glass' | 'minimal' | 'none';
type BannerStyleOption = 'luxury_crown' | 'romantic_heart' | 'default_neon' | 'minimal_premium';
type BannerBgOption = 'royal_gold' | 'neon' | 'glass' | 'minimal';
type BlendModeOption = 'normal' | 'screen' | 'lighten' | 'color-dodge';

const SAMPLE_ANIMATION_PRESETS = [
  {
    label: 'Golden Lion 3D (.mp4)',
    url: '/assets/aistudio/Golden_Lion_5e221265.mp4',
    thumb: '',
    icon: '🦁',
    coins: 20000,
    category: 'Luxury',
  },
  {
    label: 'Fire Eagle (.mp4)',
    url: '/assets/aistudio/yishmaeljr_ssspin.io_1796449711_55fb324c.mp4',
    thumb: '',
    icon: '🦅',
    coins: 30000,
    category: 'Luxury',
  },
  {
    label: 'Aeroplane Heart (.mp4)',
    url: '/assets/aistudio/Airoplain_heart_f6921d8a.mp4',
    thumb: '',
    icon: '✈️',
    coins: 45000,
    category: 'Couple',
  },
  {
    label: 'Royal Angel Cake (.mp4)',
    url: '/assets/aistudio/elitepixelss_ssspin.io_1796489683_6145c4e7.mp4',
    thumb: '',
    icon: '🎂',
    coins: 100000,
    category: 'VIP',
  },
];

const AI_PROMPT_STARTERS = [
  {
    label: 'Global Royal Luxury',
    prompt:
      'Global luxury gift named Royal Crown Dragon costing 50,000 diamonds, full screen with royal gold frame and luxury crown sender/receiver banner, 8 seconds duration, 55% edge fade, screen blend mode, 1s smooth fade-out and clean auto unmount.',
  },
  {
    label: 'Room-Only Romantic',
    prompt:
      'Room-only couple gift named Velvet Heart Glow for 12,000 diamonds, half screen with romantic rose frame and heart sender/receiver display, 6 seconds duration, 40% edge fade, smooth 0.8s fade-out and auto cleanup.',
  },
  {
    label: 'Clean Minimal / No Banner',
    prompt:
      'Room-only neon gift for 5,000 diamonds, hide sender/receiver banner, minimal frame, 5 seconds duration, 25% edge fade, normal blend, quick 0.4s fade-out and instant cleanup.',
  },
];

const FRAME_STAGE_CLASSES: Record<FrameStyleOption, string> = {
  royal_gold: 'border-2 border-amber-400/75 shadow-[0_0_28px_rgba(245,158,11,0.38)]',
  neon_cyber: 'border-2 border-cyan-400/75 shadow-[0_0_28px_rgba(34,211,238,0.38)]',
  romantic_rose: 'border-2 border-pink-400/75 shadow-[0_0_28px_rgba(244,63,94,0.38)]',
  crystal_glass: 'border border-white/50 shadow-[0_0_24px_rgba(255,255,255,0.22)]',
  minimal: 'border border-white/20',
  none: 'border-0 shadow-none',
};

const BANNER_CONTAINER_CLASSES: Record<BannerBgOption, string> = {
  royal_gold:
    'bg-gradient-to-r from-amber-950/90 via-yellow-900/80 to-amber-950/90 border border-amber-400/60 shadow-[0_6px_20px_rgba(245,158,11,0.35)]',
  neon:
    'bg-gradient-to-r from-indigo-950/90 via-fuchsia-900/80 to-cyan-950/90 border border-cyan-400/55 shadow-[0_6px_20px_rgba(34,211,238,0.3)]',
  glass:
    'bg-slate-950/75 border border-white/30 shadow-[0_6px_18px_rgba(15,23,42,0.5)]',
  minimal:
    'bg-black/65 border border-white/15 shadow-md',
};

function detectCloudFormatFromUrl(url: string): 'mp4' | 'svga' | 'gif' | 'png' | 'webp' | 'mov' | 'json' | 'image' {
  const clean = String(url || '').trim().toLowerCase().split('?')[0].split('#')[0];
  if (clean.endsWith('.svga') || url.toLowerCase().includes('format=svga')) return 'svga';
  if (clean.endsWith('.mp4') || clean.endsWith('.webm') || clean.endsWith('.m4v') || url.startsWith('data:video/')) return 'mp4';
  if (clean.endsWith('.mov')) return 'mov';
  if (clean.endsWith('.gif') || url.startsWith('data:image/gif')) return 'gif';
  if (clean.endsWith('.webp') || url.startsWith('data:image/webp')) return 'webp';
  if (clean.endsWith('.json') || url.startsWith('data:application/json')) return 'json';
  if (clean.endsWith('.png') || clean.endsWith('.jpg') || clean.endsWith('.jpeg') || url.startsWith('data:image/')) {
    return clean.endsWith('.png') ? 'png' : 'image';
  }
  return 'mp4';
}

interface GiftRealPreviewThumbProps {
  gift: Pick<
    ManagedGift,
    | 'id'
    | 'name'
    | 'icon'
    | 'thumbnailUrl'
    | 'videoUrl'
    | 'animationUrl'
    | 'svgaUrl'
    | 'vapUrl'
    | 'pagUrl'
    | 'jsonUrl'
    | 'movUrl'
    | 'gifUrl'
    | 'webpUrl'
    | 'imageUrl'
    | 'assetType'
    | 'removeBlackBg'
    | 'blendMode'
  >;
  sizeClass?: string;
  iconSize?: number;
  showBadge?: boolean;
}

const GiftRealPreviewThumb: React.FC<GiftRealPreviewThumbProps> = ({
  gift,
  sizeClass = 'w-14 h-14',
  iconSize = 42,
  showBadge = true,
}) => {
  const [mediaError, setMediaError] = useState(false);
  const [imgError, setImgError] = useState(false);

  const mediaSrc = String(
    gift.svgaUrl ||
      gift.vapUrl ||
      gift.pagUrl ||
      gift.jsonUrl ||
      gift.movUrl ||
      gift.videoUrl ||
      gift.animationUrl ||
      gift.webpUrl ||
      gift.gifUrl ||
      gift.imageUrl ||
      ''
  ).trim();

  useEffect(() => {
    setMediaError(false);
    setImgError(false);
  }, [gift.id, mediaSrc, gift.thumbnailUrl]);

  const detectedFormat = (gift.assetType || detectGiftFormat(mediaSrc)).toLowerCase();
  const isVideoMedia =
    Boolean(mediaSrc) &&
    (detectedFormat === 'mp4' ||
      detectedFormat === 'mov' ||
      detectedFormat === 'vap' ||
      /\.(mp4|webm|mov|m4v)(\?|$)/i.test(mediaSrc) ||
      mediaSrc.startsWith('data:video/'));

  const isAnimatedNonVideo =
    Boolean(mediaSrc) &&
    !isVideoMedia &&
    (detectedFormat === 'svga' ||
      detectedFormat === 'pag' ||
      detectedFormat === 'json' ||
      detectedFormat === 'gif' ||
      detectedFormat === 'webp' ||
      /\.(svga|pag|json|gif|webp)(\?|$)/i.test(mediaSrc));

  const isPngOrImageMedia =
    Boolean(mediaSrc) &&
    !isVideoMedia &&
    !isAnimatedNonVideo &&
    (detectedFormat === 'png' ||
      detectedFormat === 'image' ||
      /\.(png|jpg|jpeg)(\?|$)/i.test(mediaSrc) ||
      mediaSrc.startsWith('data:image/'));

  const hasRealThumbnail =
    Boolean(gift.thumbnailUrl) &&
    !gift.thumbnailUrl!.startsWith('data:image/svg+xml') &&
    (gift.thumbnailUrl!.startsWith('http') ||
      gift.thumbnailUrl!.startsWith('data:') ||
      gift.thumbnailUrl!.startsWith('blob:') ||
      gift.thumbnailUrl!.startsWith('/'));

  const videoSrcWithPreviewFrame =
    mediaSrc &&
    !mediaSrc.startsWith('data:') &&
    !mediaSrc.startsWith('blob:') &&
    !mediaSrc.includes('#')
      ? `${mediaSrc}#t=0.1`
      : mediaSrc;

  const formatBadgeLabel = isVideoMedia
    ? detectedFormat === 'mov'
      ? 'MOV'
      : 'MP4'
    : isAnimatedNonVideo
    ? detectedFormat.toUpperCase()
    : isPngOrImageMedia
    ? 'PNG'
    : null;

  return (
    <div
      className={`${sizeClass} rounded-xl border flex items-center justify-center shadow-inner shrink-0 overflow-hidden relative ${
        isVideoMedia && !mediaError
          ? 'bg-slate-950 border-indigo-300/60'
          : 'bg-gradient-to-br from-indigo-50 to-purple-50 border-indigo-100'
      }`}
    >
      {isVideoMedia && !mediaError ? (
        <video
          src={videoSrcWithPreviewFrame}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          onError={() => setMediaError(true)}
          className="w-full h-full object-cover"
        />
      ) : isAnimatedNonVideo && !mediaError ? (
        <UniversalGiftPlayer
          src={mediaSrc}
          format={detectedFormat}
          loop={true}
          muted={true}
          removeBlackBg={Boolean(gift.removeBlackBg)}
          blendMode={gift.blendMode || 'normal'}
          className="w-full h-full"
          onError={() => setMediaError(true)}
        />
      ) : isPngOrImageMedia && !mediaError ? (
        <img
          src={mediaSrc}
          alt={gift.name}
          className="w-full h-full object-contain p-1"
          referrerPolicy="no-referrer"
          onError={() => setMediaError(true)}
        />
      ) : hasRealThumbnail && !imgError ? (
        <img
          src={gift.thumbnailUrl}
          alt={gift.name}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
        />
      ) : (
        <GiftVisualIcon id={gift.id} name={gift.name} icon={gift.icon} size={iconSize} />
      )}

      {showBadge && formatBadgeLabel && !mediaError && (
        <span className="absolute bottom-0.5 right-0.5 px-1 py-px rounded bg-slate-950/80 text-[8px] font-black text-amber-300 tracking-tight leading-none border border-white/15">
          {formatBadgeLabel}
        </span>
      )}
    </div>
  );
};

export const AdminMasterGiftsSection: React.FC<AdminMasterGiftsSectionProps> = ({
  currentUser,
  showToast,
}) => {
  const { liveGifts } = useApp();
  const isSuperAdmin78350001 = isOfficialDiamondAdmin(currentUser);

  const [cloudGifts, setCloudGifts] = useState<ManagedGift[]>(liveGifts || []);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'live_on' | 'ready_off'>('all');

  // Send-to-User-Bag Grant Modal State
  const [bagGrantGift, setBagGrantGift] = useState<ManagedGift | null>(null);
  const [bagTargetUserId, setBagTargetUserId] = useState<string>(currentUser?.uniqueId || '');
  const [bagGrantQty, setBagGrantQty] = useState<number>(1);
  const [bagGrantNote, setBagGrantNote] = useState<string>('');
  const [isSendingToBag, setIsSendingToBag] = useState<boolean>(false);

  // Builder / Editor Modal State
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editingGift, setEditingGift] = useState<ManagedGift | null>(null);

  // Builder Core Fields
  const [giftName, setGiftName] = useState('');
  const [coinPrice, setCoinPrice] = useState<number>(5000);
  const [category, setCategory] = useState<MasterGiftCategory>('Popular');
  const [iconEmoji, setIconEmoji] = useState('🎁');
  const [badge, setBadge] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [animationUrl, setAnimationUrl] = useState('');
  const [isActive, setIsActive] = useState<boolean>(true);

  // AI Prompt-Driven Config Fields
  const [aiPrompt, setAiPrompt] = useState('');
  const [isInterpretingPrompt, setIsInterpretingPrompt] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);

  const [broadcastScope, setBroadcastScope] = useState<'room_only' | 'global'>('room_only');
  const [displayMode, setDisplayMode] = useState<'full_screen' | 'half_screen'>('full_screen');
  const [showSenderReceiverName, setShowSenderReceiverName] = useState<boolean>(true);
  const [bannerStyle, setBannerStyle] = useState<BannerStyleOption>('luxury_crown');
  const [bannerBackground, setBannerBackground] = useState<BannerBgOption>('royal_gold');
  const [showSenderDp, setShowSenderDp] = useState<boolean>(true);
  const [showReceiverDp, setShowReceiverDp] = useState<boolean>(true);
  const [showSenderName, setShowSenderName] = useState<boolean>(true);
  const [showReceiverName, setShowReceiverName] = useState<boolean>(true);
  const [customBannerText, setCustomBannerText] = useState<string>('');
  const [frameStyle, setFrameStyle] = useState<FrameStyleOption>('royal_gold');

  const [durationSeconds, setDurationSeconds] = useState<number>(6);
  const [durationMode, setDurationMode] = useState<'auto' | '3' | '5' | '8' | '10'>('auto');
  const [videoScale, setVideoScale] = useState<number>(100);
  const [edgeFade, setEdgeFade] = useState<number>(45);
  const [blendMode, setBlendMode] = useState<BlendModeOption>('screen');
  const [removeBlackBg, setRemoveBlackBg] = useState<boolean>(true);
  const [fadeInMs, setFadeInMs] = useState<number>(350);
  const [fadeOutSeconds, setFadeOutSeconds] = useState<number>(0.7);
  const [autoCleanup, setAutoCleanup] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [volume, setVolume] = useState<number>(90);
  const [stageOverlayEnabled, setStageOverlayEnabled] = useState<boolean>(true);
  const [vipOnly, setVipOnly] = useState<boolean>(false);
  const [svipOnly, setSvipOnly] = useState<boolean>(false);
  const [cpOnly, setCpOnly] = useState<boolean>(false);
  const [showOnGiftWall, setShowOnGiftWall] = useState<boolean>(true);

  // Live Preview Stage Lifecycle inside Builder
  const [previewPhase, setPreviewPhase] = useState<'playing' | 'fading_out' | 'cleared'>('playing');
  const [previewNonce, setPreviewNonce] = useState<number>(1);
  const previewFadeTimerRef = useRef<number | null>(null);
  const previewClearTimerRef = useRef<number | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  // Catalog Preview Modal State
  const [previewGiftItem, setPreviewGiftItem] = useState<ManagedGift | null>(null);

  useEffect(() => {
    const unsub = subscribeToGifts((fetched) => {
      setCloudGifts(fetched);
    });
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  useEffect(() => {
    if (liveGifts && liveGifts.length > 0) {
      setCloudGifts(liveGifts);
    }
  }, [liveGifts]);

  const clearPreviewTimers = () => {
    if (previewFadeTimerRef.current) {
      window.clearTimeout(previewFadeTimerRef.current);
      previewFadeTimerRef.current = null;
    }
    if (previewClearTimerRef.current) {
      window.clearTimeout(previewClearTimerRef.current);
      previewClearTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearPreviewTimers();
    };
  }, []);

  const triggerBuilderLivePreviewCycle = (runTimedCleanup: boolean = false) => {
    clearPreviewTimers();
    setPreviewPhase('playing');
    setPreviewNonce((n) => n + 1);

    if (previewVideoRef.current) {
      try {
        previewVideoRef.current.currentTime = 0;
        previewVideoRef.current.play().catch(() => {});
      } catch {}
    }

    if (runTimedCleanup) {
      const totalMs = Math.max(1200, Math.round(durationSeconds * 1000));
      const fadeMs = Math.max(200, Math.round(fadeOutSeconds * 1000));
      const fadeStartMs = Math.max(400, totalMs - fadeMs);
      previewFadeTimerRef.current = window.setTimeout(() => {
        setPreviewPhase('fading_out');
      }, fadeStartMs);
      previewClearTimerRef.current = window.setTimeout(() => {
        setPreviewPhase('cleared');
        if (previewVideoRef.current) {
          try {
            previewVideoRef.current.pause();
          } catch {}
        }
      }, totalMs);
    }
  };

  const triggerManualFadeOutTest = () => {
    soundEngine.playClick();
    clearPreviewTimers();
    setPreviewPhase('fading_out');
    const fadeMs = Math.max(200, Math.round(fadeOutSeconds * 1000));
    previewClearTimerRef.current = window.setTimeout(() => {
      setPreviewPhase('cleared');
      if (previewVideoRef.current) {
        try {
          previewVideoRef.current.pause();
        } catch {}
      }
    }, fadeMs);
  };

  const handleOpenBuilder = (giftToEdit?: ManagedGift) => {
    soundEngine.playClick();
    clearPreviewTimers();
    setAiError(null);
    setAiSummary(null);

    if (giftToEdit) {
      setEditingGift(giftToEdit);
      setGiftName(giftToEdit.name || '');
      setCoinPrice(giftToEdit.coinPrice || giftToEdit.price || 5000);
      setCategory(giftToEdit.category || 'Popular');
      setIconEmoji(giftToEdit.icon || '🎁');
      setBadge(giftToEdit.badge || '');
      setDescription(giftToEdit.description || '');
      setThumbnailUrl(
        giftToEdit.thumbnailUrl && !giftToEdit.thumbnailUrl.startsWith('data:image/svg+xml')
          ? giftToEdit.thumbnailUrl
          : ''
      );
      const resolvedUrl =
        giftToEdit.svgaUrl ||
        giftToEdit.vapUrl ||
        giftToEdit.pagUrl ||
        giftToEdit.jsonUrl ||
        giftToEdit.movUrl ||
        giftToEdit.videoUrl ||
        giftToEdit.animationUrl ||
        giftToEdit.webpUrl ||
        giftToEdit.gifUrl ||
        giftToEdit.imageUrl ||
        '';
      setAnimationUrl(resolvedUrl);
      setAiPrompt(giftToEdit.aiPromptNote || '');
      setIsActive(giftToEdit.active !== false);

      setBroadcastScope(giftToEdit.broadcastScope === 'global' ? 'global' : 'room_only');
      setDisplayMode(
        giftToEdit.displayMode === 'half_screen' || giftToEdit.fullScreenEffect === false
          ? 'half_screen'
          : 'full_screen'
      );
      setShowSenderReceiverName(
        giftToEdit.showSenderReceiverName !== false &&
          giftToEdit.senderReceiverConfig?.enabled !== false
      );
      setBannerStyle((giftToEdit.senderReceiverConfig?.style as BannerStyleOption) || 'luxury_crown');
      setBannerBackground(
        (giftToEdit.senderReceiverConfig?.backgroundStyle as BannerBgOption) || 'royal_gold'
      );
      setShowSenderDp(giftToEdit.senderReceiverConfig?.showSenderDp !== false);
      setShowReceiverDp(giftToEdit.senderReceiverConfig?.showReceiverDp !== false);
      setShowSenderName(giftToEdit.senderReceiverConfig?.showSenderName !== false);
      setShowReceiverName(giftToEdit.senderReceiverConfig?.showReceiverName !== false);
      setCustomBannerText(giftToEdit.senderReceiverConfig?.customTextFormat || '');
      setFrameStyle((giftToEdit.frameStyle as FrameStyleOption) || 'royal_gold');

      setDurationSeconds(Number(giftToEdit.animationDuration ?? giftToEdit.duration ?? 6));
      setDurationMode((giftToEdit.durationMode as any) || 'auto');
      setVideoScale(Number(giftToEdit.videoScale ?? 100));
      setEdgeFade(Number(giftToEdit.edgeFade ?? 45));
      const bMode = (giftToEdit.blendMode as BlendModeOption) || (giftToEdit.removeBlackBg ? 'screen' : 'normal');
      setBlendMode(bMode);
      setRemoveBlackBg(giftToEdit.removeBlackBg ?? bMode !== 'normal');
      setFadeInMs(Number(giftToEdit.fadeInDuration ?? 350));
      setFadeOutSeconds(Number(giftToEdit.fadeOutDuration ?? 0.7));
      setAutoCleanup(giftToEdit.autoCleanup !== false);
      setSoundEnabled(giftToEdit.soundEnabled !== false);
      setVolume(Number(giftToEdit.volume ?? 90));
      setStageOverlayEnabled(
        giftToEdit.stageOverlayEnabled !== undefined
          ? Boolean(giftToEdit.stageOverlayEnabled)
          : Boolean(resolvedUrl)
      );
      setVipOnly(Boolean(giftToEdit.vipOnly));
      setSvipOnly(Boolean(giftToEdit.svipOnly));
      setCpOnly(Boolean(giftToEdit.cpOnly));
      setShowOnGiftWall(giftToEdit.showOnGiftWall !== false);
    } else {
      setEditingGift(null);
      setGiftName('');
      setCoinPrice(5000);
      setCategory('Popular');
      setIconEmoji('🎁');
      setBadge('');
      setDescription('');
      setThumbnailUrl('');
      setAnimationUrl('');
      setAiPrompt('');
      setIsActive(true);

      setBroadcastScope('room_only');
      setDisplayMode('full_screen');
      setShowSenderReceiverName(true);
      setBannerStyle('luxury_crown');
      setBannerBackground('royal_gold');
      setShowSenderDp(true);
      setShowReceiverDp(true);
      setShowSenderName(true);
      setShowReceiverName(true);
      setCustomBannerText('');
      setFrameStyle('royal_gold');

      setDurationSeconds(6);
      setDurationMode('auto');
      setVideoScale(100);
      setEdgeFade(45);
      setBlendMode('screen');
      setRemoveBlackBg(true);
      setFadeInMs(350);
      setFadeOutSeconds(0.7);
      setAutoCleanup(true);
      setSoundEnabled(true);
      setVolume(90);
      setStageOverlayEnabled(true);
      setVipOnly(false);
      setSvipOnly(false);
      setCpOnly(false);
      setShowOnGiftWall(true);
    }

    setPreviewPhase('playing');
    setPreviewNonce((n) => n + 1);
    setIsBuilderOpen(true);
  };

  const handleApplyPreset = (preset: (typeof SAMPLE_ANIMATION_PRESETS)[0]) => {
    soundEngine.playClick();
    setGiftName(preset.label.replace(/ \([^)]+\)/g, ''));
    setCoinPrice(preset.coins);
    setCategory(preset.category);
    setIconEmoji(preset.icon);
    setThumbnailUrl(preset.thumb);
    setAnimationUrl(preset.url);
    setBlendMode('screen');
    setRemoveBlackBg(true);
    setEdgeFade(45);
    setStageOverlayEnabled(true);
    triggerBuilderLivePreviewCycle(false);
    showToast(`Applied preset: ${preset.label} ✨`, 'success');
  };

  const handleInterpretPromptWithAI = async () => {
    if (isInterpretingPrompt) return;
    if (!isSuperAdmin78350001) {
      const deniedMsg = 'AI gift prompt interpretation is restricted strictly to Super Admin ID 78350001.';
      setAiError(deniedMsg);
      showToast(deniedMsg, 'error');
      return;
    }

    const cleanPrompt = aiPrompt.trim();
    const cleanMediaUrl = animationUrl.trim();
    if (!cleanPrompt) {
      setAiError('Please enter a prompt describing the gift configuration first.');
      showToast('Enter an AI prompt first.', 'error');
      return;
    }

    soundEngine.playClick();
    setIsInterpretingPrompt(true);
    setAiError(null);

    try {
      const response = await fetch('/api/admin/interpret-gift-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminUniqueId: String(currentUser?.uniqueId || '').trim(),
          mediaUrl: cleanMediaUrl,
          prompt: cleanPrompt,
          currentConfig: {
            name: giftName,
            coinPrice,
            category,
            broadcastScope,
            displayMode,
            showSenderReceiverName,
            frameStyle,
            durationSeconds,
            edgeFade,
            fadeOutSeconds,
          },
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.config) {
        throw new Error(data?.error || `AI request failed (${response.status})`);
      }

      const c = data.config;
      setGiftName(c.name || giftName);
      setCoinPrice(Number(c.coinPrice || coinPrice || 5000));
      setCategory(c.category || 'Popular');
      setIconEmoji(c.icon || '🎁');
      setBadge(c.badge || '');
      setDescription(c.description || '');
      setBroadcastScope(c.broadcastScope === 'global' ? 'global' : 'room_only');
      setDisplayMode(c.displayMode === 'half_screen' ? 'half_screen' : 'full_screen');
      setShowSenderReceiverName(c.showSenderReceiverName !== false);
      setBannerStyle((c.bannerStyle as BannerStyleOption) || 'luxury_crown');
      setBannerBackground((c.bannerBackground as BannerBgOption) || 'royal_gold');
      setShowSenderDp(c.showSenderDp !== false);
      setShowReceiverDp(c.showReceiverDp !== false);
      setShowSenderName(c.showSenderName !== false);
      setShowReceiverName(c.showReceiverName !== false);
      setCustomBannerText(c.customBannerText || '');
      setFrameStyle((c.frameStyle as FrameStyleOption) || 'royal_gold');
      setDurationSeconds(Number(c.durationSeconds || 6));
      setDurationMode((c.durationMode as any) || 'auto');
      setVideoScale(Number(c.videoScale ?? 100));
      setEdgeFade(Number(c.edgeFade ?? 0));
      setBlendMode((c.blendMode as BlendModeOption) || 'normal');
      setRemoveBlackBg(Boolean(c.removeBlackBg));
      setFadeInMs(Number(c.fadeInMs ?? 350));
      setFadeOutSeconds(Number(c.fadeOutSeconds ?? 0.7));
      setAutoCleanup(c.autoCleanup !== false);
      setSoundEnabled(c.soundEnabled !== false);
      setVolume(Number(c.volume ?? 90));
      setStageOverlayEnabled(c.stageOverlayEnabled !== false);
      setVipOnly(Boolean(c.vipOnly));
      setSvipOnly(Boolean(c.svipOnly));
      setCpOnly(Boolean(c.cpOnly));
      setShowOnGiftWall(c.showOnGiftWall !== false);

      setAiSummary(data.interpretationSummary || 'Prompt applied to all gift fields.');
      soundEngine.playSuccess();
      triggerBuilderLivePreviewCycle(true);
      showToast('AI populated gift configuration & live preview! ✨', 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to interpret prompt with AI.';
      setAiError(msg);
      showToast(msg, 'error');
    } finally {
      setIsInterpretingPrompt(false);
    }
  };

  const handleSaveGift = async () => {
    if (!giftName.trim()) {
      showToast('Please enter a gift name.', 'error');
      return;
    }
    if (coinPrice <= 0) {
      showToast('Coin price must be greater than 0.', 'error');
      return;
    }

    soundEngine.playSuccess();
    const cleanId =
      editingGift?.id || `mgift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanAnimUrl = animationUrl.trim();
    const cleanThumbUrl = thumbnailUrl.trim();
    const detectedFmt = cleanAnimUrl ? detectCloudFormatFromUrl(cleanAnimUrl) : undefined;
    const isVideoFmt = detectedFmt === 'mp4' || detectedFmt === 'mov';
    const isImageFmt = detectedFmt === 'png' || detectedFmt === 'image';
    const resolvedThumb =
      cleanThumbUrl ||
      (detectedFmt === 'gif' || detectedFmt === 'webp' || isImageFmt ? cleanAnimUrl : '');

    const senderReceiverConfig: SenderReceiverOverlayConfig = {
      enabled: showSenderReceiverName,
      style: bannerStyle,
      showSenderDp,
      showReceiverDp,
      showConnector: true,
      showSenderName,
      showReceiverName,
      showGiftName: true,
      showSenderBadge: true,
      showReceiverBadge: true,
      position: displayMode === 'half_screen' ? 'top_center' : 'top_center',
      size: 'medium',
      duration: Number(durationSeconds) || 6,
      customTextFormat:
        customBannerText.trim() || '{sender_name} sent {gift_name} to {receiver_name}',
      backgroundStyle: bannerBackground,
      entryAnimation: 'fade_in',
      exitAnimation: 'fade_out',
    };

    const newManagedGift: ManagedGift = {
      ...(editingGift || {}),
      id: cleanId,
      name: giftName.trim(),
      coinPrice: Number(coinPrice),
      price: Number(coinPrice),
      diamondPrice: Number(coinPrice),
      category: String(category) as any,
      icon: iconEmoji || '🎁',
      ...(badge.trim() ? { badge: badge.trim().toUpperCase() } : {}),
      description: description.trim() || `${giftName.trim()} (${Number(coinPrice).toLocaleString()} Diamonds)`,
      thumbnailUrl: resolvedThumb,
      animationUrl: cleanAnimUrl,
      videoUrl: isVideoFmt ? cleanAnimUrl : detectedFmt ? '' : editingGift?.videoUrl || '',
      svgaUrl: detectedFmt === 'svga' ? cleanAnimUrl : '',
      gifUrl: detectedFmt === 'gif' ? cleanAnimUrl : '',
      webpUrl: detectedFmt === 'webp' ? cleanAnimUrl : '',
      jsonUrl: detectedFmt === 'json' ? cleanAnimUrl : '',
      imageUrl: isImageFmt ? cleanAnimUrl : editingGift?.imageUrl || '',
      assetType: (detectedFmt === 'png' ? 'image' : detectedFmt || editingGift?.assetType || 'image') as any,
      animationType: editingGift?.animationType || 'sparkle',
      active: isActive,
      isAnimated: Boolean(cleanAnimUrl && !isImageFmt) || Boolean(stageOverlayEnabled),
      broadcastScope,
      animationScope: broadcastScope === 'global' ? 'global' : 'room',
      globalBroadcast: broadcastScope === 'global',
      roomBroadcast: true,
      displayMode,
      fullScreenEffect: displayMode === 'full_screen',
      stageOverlayEnabled: Boolean(cleanAnimUrl) && stageOverlayEnabled,
      showSenderReceiverName,
      senderReceiverConfig,
      frameStyle,
      duration: Number(durationSeconds) || 6,
      animationDuration: Number(durationSeconds) || 6,
      durationMode,
      videoScale: Number(videoScale) || 100,
      edgeFade: Number(edgeFade) || 0,
      blendMode,
      removeBlackBg,
      transparentBg: removeBlackBg || blendMode !== 'normal',
      fadeInDuration: Number(fadeInMs) || 300,
      fadeOutDuration: Number(fadeOutSeconds) || 0.6,
      autoCleanup,
      soundEnabled,
      useMp4Audio: soundEnabled,
      volume: Number(volume) ?? 90,
      vipOnly,
      svipOnly,
      cpOnly,
      showOnGiftWall,
      ...(aiPrompt.trim() ? { aiPromptNote: aiPrompt.trim() } : {}),
    };

    if (editingGift) {
      await updateGiftInFirestore(cleanId, newManagedGift, currentUser);
      showToast(`Updated gift "${newManagedGift.name}" successfully! ✨`, 'success');
    } else {
      await createGiftInFirestore(newManagedGift, currentUser);
      showToast(`Created new gift "${newManagedGift.name}" successfully! 🎉`, 'success');
    }

    clearPreviewTimers();
    setIsBuilderOpen(false);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this gift?')) return;
    soundEngine.playClick();
    await deleteGiftInFirestore(id);
    showToast('Gift deleted successfully.', 'success');
  };

  const handleToggleActive = async (gift: ManagedGift) => {
    soundEngine.playClick();
    const updated = { ...gift, active: !gift.active };
    await updateGiftInFirestore(gift.id, updated, currentUser);
    showToast(`Gift ${updated.active ? 'activated' : 'deactivated'}.`, 'success');
  };

  const handleSendToBagSubmit = async () => {
    if (!bagGrantGift || !bagTargetUserId.trim()) {
      showToast('Please specify a target User ID / Unique ID.', 'error');
      return;
    }
    setIsSendingToBag(true);
    soundEngine.playSuccess();
    try {
      await grantGiftToUserBag({
        targetUniqueIdOrUid: bagTargetUserId.trim(),
        gift: bagGrantGift,
        quantity: Math.max(1, bagGrantQty),
        assignedByAdminId: currentUser?.id || 'admin',
        note: bagGrantNote.trim(),
      });
      setIsSendingToBag(false);
      showToast(`🎁 Successfully granted x${bagGrantQty} "${bagGrantGift.name}" to user!`, 'success');
      setBagGrantGift(null);
      setBagGrantNote('');
      setBagGrantQty(1);
    } catch (err: any) {
      setIsSendingToBag(false);
      showToast(err?.message || 'Failed to grant gift to user bag.', 'error');
    }
  };

  const filteredGifts = useMemo(() => {
    return cloudGifts.filter((g) => {
      const matchQuery =
        !searchQuery.trim() ||
        g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(g.category || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchCat = categoryFilter === 'All' || g.category === categoryFilter;
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'live_on' && g.active !== false) ||
        (statusFilter === 'ready_off' && g.active === false);
      return matchQuery && matchCat && matchStatus;
    });
  }, [cloudGifts, searchQuery, categoryFilter, statusFilter]);

  // Derived preview styling matching GiftAnimationOverlay exactly
  const previewMediaUrl = animationUrl.trim();
  const previewFormat = previewMediaUrl ? detectCloudFormatFromUrl(previewMediaUrl) : 'image';
  const isPreviewVideo = previewFormat === 'mp4' || previewFormat === 'mov';
  const previewMaskGradient =
    edgeFade <= 0
      ? 'none'
      : `linear-gradient(to right, transparent 0%, rgba(0,0,0,0.5) ${edgeFade * 0.15}%, black ${edgeFade * 0.3}%, black ${100 - edgeFade * 0.3}%, rgba(0,0,0,0.5) ${100 - edgeFade * 0.15}%, transparent 100%), linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.5) ${edgeFade * 0.15}%, black ${edgeFade * 0.3}%, black ${100 - edgeFade * 0.3}%, rgba(0,0,0,0.5) ${100 - edgeFade * 0.15}%, transparent 100%)`;

  const previewMediaStyle: React.CSSProperties = {
    transform: `scale(${videoScale / 100})`,
    transformOrigin: 'center center',
    mixBlendMode: blendMode as any,
    WebkitMaskImage: previewMaskGradient,
    WebkitMaskComposite: 'destination-in',
    maskImage: previewMaskGradient,
    maskComposite: 'intersect',
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-lg border border-indigo-500/30">
        <div>
          <h2 className="text-lg font-black flex items-center gap-2">
            <Gift className="w-5 h-5 text-amber-400" />
            <span>Master Gift Catalog &amp; AI Builder</span>
          </h2>
          <p className="text-xs text-indigo-200 mt-0.5">
            Build MP4, SVGA, GIF &amp; PNG gifts with AI prompt configuration, live stage preview, and instant catalog sync.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => handleOpenBuilder()}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white text-xs font-black shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95 transition"
          >
            <Plus className="w-4 h-4" />
            <span>+ ADD NEW GIFT BUILDER</span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search gifts by name or ID..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl flex-wrap">
            {['All', ...GIFT_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white text-indigo-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none cursor-pointer"
          >
            <option value="all">All Status</option>
            <option value="live_on">Active Only</option>
            <option value="ready_off">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Gifts Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredGifts.map((gift) => {
          const price = gift.coinPrice || gift.price || 0;
          const animSrc =
            gift.svgaUrl ||
            gift.vapUrl ||
            gift.pagUrl ||
            gift.jsonUrl ||
            gift.movUrl ||
            gift.videoUrl ||
            gift.animationUrl ||
            gift.webpUrl ||
            gift.gifUrl ||
            gift.imageUrl ||
            '';
          const hasAnim = Boolean(animSrc);
          return (
            <div
              key={gift.id}
              className={`p-3.5 rounded-2xl bg-white border transition shadow-sm flex flex-col justify-between min-w-0 overflow-hidden ${
                gift.active === false ? 'border-slate-200 opacity-60' : 'border-slate-200 hover:border-indigo-300 hover:shadow-md'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setPreviewGiftItem(gift)}
                      className="cursor-pointer transition hover:scale-105 shrink-0 rounded-xl focus:outline-none"
                      title={`Preview ${gift.name}`}
                    >
                      <GiftRealPreviewThumb gift={gift} sizeClass="w-14 h-14" iconSize={44} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-black text-slate-900 truncate" title={gift.name}>
                        {gift.name}
                      </h4>
                      <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-600 mt-0.5 truncate">
                        <Gem className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                        <span>{price.toLocaleString()} Diamonds</span>
                      </span>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider shrink-0 ${
                      gift.active !== false ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {gift.active !== false ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 text-[10px] text-slate-500 bg-slate-50 px-2.5 py-2 rounded-xl min-w-0">
                  <span className="truncate">
                    Category: <strong className="text-slate-800">{gift.category || 'Popular'}</strong>
                  </span>
                  <span className="font-mono text-[9px] shrink-0">
                    {gift.broadcastScope === 'global' ? '🌍 Global' : '🏠 Room'} • {gift.id.slice(0, 8)}
                  </span>
                </div>

                {hasAnim && (
                  <div className="mt-2 text-[10px] text-indigo-600 font-bold flex items-center gap-1 min-w-0">
                    <Film className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{animSrc}</span>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewGiftItem(gift)}
                  className="flex-1 min-w-0 py-1.5 px-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-black flex items-center justify-center gap-1 cursor-pointer transition"
                  title="Test Animation Preview"
                >
                  <Play className="w-3 h-3 fill-indigo-700 shrink-0" />
                  <span className="truncate">Preview</span>
                </button>

                <button
                  type="button"
                  onClick={() => setBagGrantGift(gift)}
                  className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 flex items-center justify-center cursor-pointer transition shrink-0"
                  title="Send Gift to User Bag"
                >
                  <PackagePlus className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleActive(gift)}
                  className={`p-1.5 rounded-lg border flex items-center justify-center cursor-pointer transition shrink-0 ${
                    gift.active !== false
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                  }`}
                  title={gift.active !== false ? 'Deactivate' : 'Activate'}
                >
                  <Power className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenBuilder(gift)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer transition shrink-0"
                  title="Edit Gift"
                >
                  <Edit3 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(gift.id)}
                  className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer transition shrink-0"
                  title="Delete Gift"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {filteredGifts.length === 0 && (
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
          <Gift className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-800">No gifts found</h3>
          <p className="text-xs text-slate-500 mt-1">Try adjusting your search or category filter.</p>
        </div>
      )}

      {/* Add New Gift Builder Modal (Portaled above MasterAdminConsoleModal for full unclipped layout) */}
      {isBuilderOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[180] flex items-center justify-center bg-slate-900/75 p-2 sm:p-4 overflow-y-auto"
            onClick={() => {
              clearPreviewTimers();
              setIsBuilderOpen(false);
            }}
          >
            <div
              className="w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto flex flex-col max-h-[94vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow shrink-0">
                    <Wand2 className="w-4 h-4 text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-black">
                        {editingGift ? 'Edit Gift Builder' : 'Add New Gift Builder'}
                      </h3>
                      {isSuperAdmin78350001 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-[9px] font-black text-amber-200 uppercase">
                          AI Prompt • ID 78350001
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-indigo-200 truncate">
                      Cloud MP4 / SVGA / GIF / PNG URL + AI Prompt auto-fill with live preview before saving.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearPreviewTimers();
                    setIsBuilderOpen(false);
                  }}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer transition shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Split Body */}
              <div className="grid grid-cols-1 md:grid-cols-12 overflow-y-auto flex-1">
                {/* LEFT COLUMN: Cloud URL + AI Prompt + Populated Fields */}
                <div className="md:col-span-7 p-4 sm:p-5 space-y-4 border-b md:border-b-0 md:border-r border-slate-200 overflow-y-auto">
                  {/* 1. Cloud Media URL & AI Prompt Studio (ID 78350001) */}
                  <div className="p-3.5 rounded-2xl bg-gradient-to-br from-indigo-50 via-purple-50/70 to-amber-50/50 border-2 border-indigo-300 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-indigo-600" />
                        <span>1. Cloud Media URL &amp; AI Gift Prompt</span>
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                        MP4 • SVGA • GIF • PNG
                      </span>
                    </div>

                    {/* Cloud Media URL */}
                    <div>
                      <label className="text-[10px] font-black text-slate-700 uppercase block mb-1">
                        Cloud Media URL (MP4 / SVGA / GIF / PNG)
                      </label>
                      <input
                        type="text"
                        value={animationUrl}
                        onChange={(e) => {
                          setAnimationUrl(e.target.value);
                          setPreviewPhase('playing');
                        }}
                        placeholder="https://... (MP4, SVGA, GIF, or PNG cloud URL)"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-indigo-200 text-xs text-slate-900 outline-none focus:border-indigo-500"
                      />
                    </div>

                    {isSuperAdmin78350001 && (
                      <>
                        {/* Natural Language AI Prompt Box */}
                        <div>
                          <label className="text-[10px] font-black text-indigo-950 uppercase block mb-1">
                            Natural-Language AI Prompt (Auto-Fill Config for ID 78350001)
                          </label>
                          <textarea
                            value={aiPrompt}
                            onChange={(e) => setAiPrompt(e.target.value)}
                            rows={3}
                            placeholder='Describe gift name, diamonds, category, room-only vs global scope, sender/receiver banner & frame style, duration, edge-fade, fade-out, and cleanup...'
                            className="w-full px-3 py-2 rounded-xl bg-white border-2 border-indigo-300 text-xs text-slate-900 outline-none focus:border-indigo-600 resize-y"
                          />
                        </div>

                        {/* Starter Prompt Chips */}
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-bold text-slate-500">Quick Prompts:</span>
                          {AI_PROMPT_STARTERS.map((starter) => (
                            <button
                              key={starter.label}
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                setAiPrompt(starter.prompt);
                              }}
                              className="px-2 py-0.5 rounded-lg bg-white border border-indigo-200 hover:border-indigo-400 text-[10px] font-bold text-indigo-800 cursor-pointer transition"
                            >
                              {starter.label}
                            </button>
                          ))}
                        </div>

                        {/* Apply AI Prompt Action Row */}
                        <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                          <button
                            type="button"
                            onClick={handleInterpretPromptWithAI}
                            disabled={isInterpretingPrompt}
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-black shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition"
                          >
                            {isInterpretingPrompt ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Applying AI Prompt...</span>
                              </>
                            ) : (
                              <>
                                <Wand2 className="w-3.5 h-3.5" />
                                <span>Apply AI Prompt &amp; Auto-Fill</span>
                              </>
                            )}
                          </button>

                          {!editingGift && (
                            <div className="flex items-center gap-1 flex-wrap">
                              {SAMPLE_ANIMATION_PRESETS.slice(0, 2).map((preset) => (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() => handleApplyPreset(preset)}
                                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 text-[10px] font-bold text-slate-700 cursor-pointer"
                                  title={`Fill ${preset.label}`}
                                >
                                  {preset.icon} {preset.label.split(' ')[0]}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {aiSummary && (
                          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            <div>
                              <span className="font-black">AI Applied: </span>
                              <span>{aiSummary}</span>
                            </div>
                          </div>
                        )}

                        {aiError && (
                          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-800 flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                            <span>{aiError}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                {/* 2. Core Details */}
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Gift className="w-3.5 h-3.5 text-amber-500" />
                    <span>2. Gift Identity &amp; Pricing</span>
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-2">
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Gift Name</label>
                      <input
                        type="text"
                        value={giftName}
                        onChange={(e) => setGiftName(e.target.value)}
                        placeholder="e.g. Royal Golden Lion"
                        className="w-full px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Diamonds</label>
                      <input
                        type="number"
                        value={coinPrice}
                        onChange={(e) => setCoinPrice(Number(e.target.value))}
                        min={1}
                        className="w-full px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Category</label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none cursor-pointer"
                      >
                        {GIFT_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Emoji Icon</label>
                      <input
                        type="text"
                        value={iconEmoji}
                        onChange={(e) => setIconEmoji(e.target.value)}
                        maxLength={4}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 text-center outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Badge</label>
                      <input
                        type="text"
                        value={badge}
                        onChange={(e) => setBadge(e.target.value)}
                        placeholder="VIP / NEW"
                        maxLength={12}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Status</label>
                      <button
                        type="button"
                        onClick={() => setIsActive(!isActive)}
                        className={`w-full py-1.5 rounded-xl text-xs font-black border cursor-pointer transition ${
                          isActive
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                            : 'bg-slate-100 border-slate-300 text-slate-600'
                        }`}
                      >
                        {isActive ? 'Active (Live)' : 'Inactive'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">
                      Tray Thumbnail URL (Optional for MP4/SVGA)
                    </label>
                    <input
                      type="text"
                      value={thumbnailUrl}
                      onChange={(e) => setThumbnailUrl(e.target.value)}
                      placeholder="https://... optional PNG/WebP icon URL"
                      className="w-full px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 outline-none"
                    />
                  </div>
                </div>

                {/* 3. Scope, Banner & Frame */}
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-indigo-600" />
                    <span>3. Broadcast Scope, Sender/Receiver &amp; Frame Style</span>
                  </span>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Scope</label>
                      <select
                        value={broadcastScope}
                        onChange={(e) => setBroadcastScope(e.target.value as 'room_only' | 'global')}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none cursor-pointer"
                      >
                        <option value="room_only">Room Only</option>
                        <option value="global">Global Broadcast</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Display Size</label>
                      <select
                        value={displayMode}
                        onChange={(e) => setDisplayMode(e.target.value as 'full_screen' | 'half_screen')}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none cursor-pointer"
                      >
                        <option value="full_screen">Full Screen</option>
                        <option value="half_screen">Half Screen</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Frame Style</label>
                      <select
                        value={frameStyle}
                        onChange={(e) => setFrameStyle(e.target.value as FrameStyleOption)}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none cursor-pointer"
                      >
                        <option value="royal_gold">Royal Gold</option>
                        <option value="romantic_rose">Romantic Rose</option>
                        <option value="neon_cyber">Neon Cyber</option>
                        <option value="crystal_glass">Crystal Glass</option>
                        <option value="minimal">Minimal</option>
                        <option value="none">No Frame</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Banner Style</label>
                      <select
                        value={bannerStyle}
                        onChange={(e) => {
                          const v = e.target.value as BannerStyleOption;
                          setBannerStyle(v);
                          if (v === 'luxury_crown') setBannerBackground('royal_gold');
                          else if (v === 'romantic_heart') setBannerBackground('neon');
                          else if (v === 'minimal_premium') setBannerBackground('minimal');
                          else setBannerBackground('glass');
                        }}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none cursor-pointer"
                      >
                        <option value="luxury_crown">Luxury Crown</option>
                        <option value="romantic_heart">Romantic Heart</option>
                        <option value="default_neon">Default Neon</option>
                        <option value="minimal_premium">Minimal Premium</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-wrap pt-1 text-xs">
                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showSenderReceiverName}
                        onChange={(e) => setShowSenderReceiverName(e.target.checked)}
                        className="rounded accent-indigo-600"
                      />
                      <span>Show Sender/Receiver Banner</span>
                    </label>
                    {showSenderReceiverName && (
                      <>
                        <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showSenderDp}
                            onChange={(e) => setShowSenderDp(e.target.checked)}
                            className="rounded accent-indigo-600"
                          />
                          <span>Sender DP</span>
                        </label>
                        <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={showReceiverDp}
                            onChange={(e) => setShowReceiverDp(e.target.checked)}
                            className="rounded accent-indigo-600"
                          />
                          <span>Receiver DP</span>
                        </label>
                      </>
                    )}
                    <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={stageOverlayEnabled}
                        onChange={(e) => setStageOverlayEnabled(e.target.checked)}
                        className="rounded accent-indigo-600"
                      />
                      <span>Play on Room Stage</span>
                    </label>
                  </div>
                </div>

                {/* 4. Visual Styling, Duration, Fade-Out & Cleanup */}
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-fuchsia-600" />
                    <span>4. Visual Blend, Duration, Edge Fade &amp; Cleanup</span>
                  </span>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">
                        Duration ({durationSeconds}s)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={24}
                        step={0.5}
                        value={durationSeconds}
                        onChange={(e) => {
                          const val = Math.max(1, Math.min(24, Number(e.target.value) || 5));
                          setDurationSeconds(val);
                          setDurationMode('auto');
                        }}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">
                        Fade-Out ({fadeOutSeconds}s)
                      </label>
                      <input
                        type="number"
                        min={0.2}
                        max={3}
                        step={0.1}
                        value={fadeOutSeconds}
                        onChange={(e) =>
                          setFadeOutSeconds(Math.max(0.2, Math.min(3, Number(e.target.value) || 0.6)))
                        }
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">
                        Fade-In (ms)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={2000}
                        step={50}
                        value={fadeInMs}
                        onChange={(e) =>
                          setFadeInMs(Math.max(0, Math.min(2000, Number(e.target.value) || 300)))
                        }
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Blend Mode</label>
                      <select
                        value={blendMode}
                        onChange={(e) => {
                          const v = e.target.value as BlendModeOption;
                          setBlendMode(v);
                          setRemoveBlackBg(v !== 'normal');
                        }}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900 outline-none cursor-pointer"
                      >
                        <option value="normal">Normal</option>
                        <option value="screen">Screen (No Black BG)</option>
                        <option value="lighten">Lighten</option>
                        <option value="color-dodge">Color-Dodge</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-[10px] font-black text-slate-700 mb-1">
                        <span>MEDIA SCALE</span>
                        <span className="text-indigo-600">{videoScale}%</span>
                      </div>
                      <input
                        type="range"
                        min={30}
                        max={120}
                        value={videoScale}
                        onChange={(e) => setVideoScale(Number(e.target.value))}
                        className="w-full accent-indigo-600 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] font-black text-slate-700 mb-1">
                        <span>4-SIDE EDGE FADE</span>
                        <span className="text-indigo-600">{edgeFade}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={edgeFade}
                        onChange={(e) => setEdgeFade(Number(e.target.value))}
                        className="w-full accent-indigo-600 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-4 flex-wrap text-xs pt-0.5">
                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoCleanup}
                        onChange={(e) => setAutoCleanup(e.target.checked)}
                        className="rounded accent-emerald-600"
                      />
                      <span>Auto Fade-Out &amp; Unmount Cleanup</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={soundEnabled}
                        onChange={(e) => setSoundEnabled(e.target.checked)}
                        className="rounded accent-indigo-600"
                      />
                      <span>Sound Enabled</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Live Chatroom Stage Preview */}
              <div className="md:col-span-5 p-4 sm:p-5 bg-slate-950 text-white flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                      <Radio className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Live Chatroom Preview</span>
                    </span>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      Previewing exact saved settings before publishing
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-white/10 border border-white/15 text-indigo-200">
                    {broadcastScope === 'global' ? '🌍 Global' : '🏠 Room Only'}
                  </span>
                </div>

                {/* Simulated Chatroom Viewport */}
                <div className="relative w-full h-[380px] sm:h-[420px] rounded-2xl overflow-hidden bg-gradient-to-b from-[#1a0b38] via-[#0d051f] to-[#05010c] border border-indigo-500/30 flex items-center justify-center">
                  {/* Simulated Room Header & Seats */}
                  <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between text-[10px] text-purple-200/70 pointer-events-none z-10">
                    <span className="font-bold">🎙️ Chatzo Party Room</span>
                    <span className="font-bold text-amber-300">{displayMode === 'full_screen' ? 'Full Screen' : 'Half Screen'}</span>
                  </div>

                  <div className="absolute bottom-3 inset-x-3 flex justify-around opacity-40 pointer-events-none z-10">
                    {[1, 2, 3, 4].map((seat) => (
                      <div key={seat} className="flex flex-col items-center">
                        <div className="w-8 h-8 rounded-full border border-purple-400/50 bg-purple-900/50 flex items-center justify-center text-xs">
                          🎧
                        </div>
                        <span className="text-[8px] text-purple-200 mt-0.5">Seat {seat}</span>
                      </div>
                    ))}
                  </div>

                  {/* Active Gift Overlay Preview */}
                  {previewPhase !== 'cleared' ? (
                    <div
                      key={previewNonce}
                      className={`relative z-20 flex items-center justify-center rounded-2xl overflow-hidden ${
                        displayMode === 'half_screen'
                          ? 'w-[92%] h-[54%] bg-black/35'
                          : 'w-[94%] h-[92%]'
                      } ${FRAME_STAGE_CLASSES[frameStyle]}`}
                      style={{
                        opacity: previewPhase === 'fading_out' ? 0 : 1,
                        transition: `opacity ${previewPhase === 'fading_out' ? fadeOutSeconds * 1000 : fadeInMs}ms ease-in-out`,
                      }}
                    >
                      {/* Sender / Receiver Banner */}
                      {showSenderReceiverName && (
                        <div
                          className={`absolute top-8 left-2 right-2 z-30 px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2 text-[10px] ${BANNER_CONTAINER_CLASSES[bannerBackground]}`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {showSenderDp && (
                              <div className="w-5 h-5 rounded-full bg-amber-500 text-slate-950 font-black flex items-center justify-center shrink-0">
                                A
                              </div>
                            )}
                            {showSenderName && (
                              <span className="font-extrabold text-amber-200 truncate">Admin</span>
                            )}
                          </div>
                          <span className="font-black text-white shrink-0 px-1.5 py-0.5 rounded-full bg-white/15">
                            {giftName || 'Gift'} x1
                          </span>
                          <div className="flex items-center gap-1.5 min-w-0 justify-end">
                            {showReceiverName && (
                              <span className="font-extrabold text-sky-200 truncate">VIP Host</span>
                            )}
                            {showReceiverDp && (
                              <div className="w-5 h-5 rounded-full bg-sky-500 text-slate-950 font-black flex items-center justify-center shrink-0">
                                H
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Media Playback */}
                      {previewMediaUrl ? (
                        <div className="w-full h-full flex items-center justify-center overflow-hidden">
                          {isPreviewVideo ? (
                            <video
                              ref={previewVideoRef}
                              src={previewMediaUrl}
                              autoPlay
                              loop
                              muted
                              playsInline
                              style={previewMediaStyle}
                              className="w-full h-full object-cover"
                            />
                          ) : previewFormat === 'png' || previewFormat === 'image' ? (
                            <img
                              src={previewMediaUrl}
                              alt={giftName || 'Preview'}
                              style={previewMediaStyle}
                              className="max-w-[78%] max-h-[78%] object-contain"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <UniversalGiftPlayer
                              src={previewMediaUrl}
                              format={previewFormat}
                              loop={true}
                              muted={true}
                              removeBlackBg={removeBlackBg || blendMode !== 'normal'}
                              blendMode={blendMode}
                              style={previewMediaStyle}
                              className="w-full h-full"
                            />
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center text-center p-4">
                          <span className="text-5xl mb-2">{iconEmoji || '🎁'}</span>
                          <span className="text-xs font-bold text-slate-300">
                            Paste a cloud MP4 / SVGA / GIF / PNG URL to preview live playback
                          </span>
                        </div>
                      )}

                      {/* Bottom Coin Pill */}
                      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-black/80 border border-amber-400/40 flex items-center gap-1.5 text-[10px] font-black text-amber-200 whitespace-nowrap">
                        <span>{giftName || 'Custom Gift'}</span>
                        <span>•</span>
                        <Gem className="w-3 h-3 text-cyan-300" />
                        <span>{Number(coinPrice || 0).toLocaleString()}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="relative z-20 flex flex-col items-center justify-center text-center p-5 space-y-2">
                      <ShieldCheck className="w-9 h-9 text-emerald-400" />
                      <div className="text-xs font-black text-emerald-300">
                        Overlay Faded Out &amp; Cleared Cleanly
                      </div>
                      <p className="text-[10px] text-slate-400 max-w-[230px]">
                        No stuck overlay or leftover video decoder. Click Replay Test below to preview again.
                      </p>
                    </div>
                  )}
                </div>

                {/* Live Preview Test Controls */}
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        triggerBuilderLivePreviewCycle(true);
                      }}
                      className="py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Play + Timed Cleanup</span>
                    </button>
                    <button
                      type="button"
                      onClick={triggerManualFadeOutTest}
                      className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 border border-white/15 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Test Fade-Out ({fadeOutSeconds}s)</span>
                    </button>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-[10px] text-slate-300 flex flex-wrap gap-x-3 gap-y-1">
                    <span>Scale: <strong className="text-white">{videoScale}%</strong></span>
                    <span>Edge Fade: <strong className="text-white">{edgeFade}%</strong></span>
                    <span>Blend: <strong className="text-white">{blendMode}</strong></span>
                    <span>Duration: <strong className="text-white">{durationSeconds}s</strong></span>
                    <span>Cleanup: <strong className="text-emerald-300">{autoCleanup ? 'Auto' : 'Manual'}</strong></span>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-2 px-5 py-3.5 bg-slate-50 border-t border-slate-200 shrink-0">
              <span className="text-[11px] text-slate-500 hidden sm:inline">
                Saved gifts render directly from stored config — zero AI calls during live room playback.
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    clearPreviewTimers();
                    setIsBuilderOpen(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-black cursor-pointer transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveGift}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-md cursor-pointer transition"
                >
                  {editingGift ? 'Save Changes' : 'Save & Publish Gift'}
                </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Grant to User Bag Modal */}
      {bagGrantGift &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[180] flex items-center justify-center bg-slate-900/60 p-4"
            onClick={() => setBagGrantGift(null)}
          >
            <div
              className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-amber-600 to-orange-600 text-white">
              <div className="flex items-center gap-2">
                <PackagePlus className="w-5 h-5" />
                <h3 className="text-sm font-black">Send Gift to User Bag</h3>
              </div>
              <button
                type="button"
                onClick={() => setBagGrantGift(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-amber-50 border border-amber-200">
                <GiftRealPreviewThumb gift={bagGrantGift} sizeClass="w-12 h-12" iconSize={38} showBadge={false} />
                <div>
                  <h4 className="text-xs font-black text-amber-950">{bagGrantGift.name}</h4>
                  <span className="text-[10px] font-bold text-amber-800">
                    💎 {(bagGrantGift.coinPrice || bagGrantGift.price || 0).toLocaleString()} Diamonds
                  </span>
                </div>
              </div>

              <div>
                <label className="text-xs font-black text-slate-700 uppercase block mb-1">
                  Target User ID / 8-Digit Unique ID
                </label>
                <input
                  type="text"
                  value={bagTargetUserId}
                  onChange={(e) => setBagTargetUserId(e.target.value)}
                  placeholder="e.g. 78350001"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-black text-slate-700 uppercase block mb-1">Quantity</label>
                  <input
                    type="number"
                    value={bagGrantQty}
                    onChange={(e) => setBagGrantQty(Number(e.target.value))}
                    min={1}
                    max={999}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-black text-slate-700 uppercase block mb-1">Admin Note (Optional)</label>
                  <input
                    type="text"
                    value={bagGrantNote}
                    onChange={(e) => setBagGrantNote(e.target.value)}
                    placeholder="e.g. Event Reward"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-6 py-4 bg-slate-50 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setBagGrantGift(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 text-xs font-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSendToBagSubmit}
                disabled={isSendingToBag}
                className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black shadow-md cursor-pointer disabled:opacity-50"
              >
                {isSendingToBag ? 'Sending...' : 'Grant Gift to Bag'}
              </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Real Gift Stage & Tray Preview Modal */}
      <GiftPreviewModal
        gift={previewGiftItem}
        isOpen={Boolean(previewGiftItem)}
        onClose={() => setPreviewGiftItem(null)}
        onUpdateGift={async (updated) => {
          await updateGiftInFirestore(updated.id, updated, currentUser);
          setPreviewGiftItem(updated);
        }}
      />
    </div>
  );
};
