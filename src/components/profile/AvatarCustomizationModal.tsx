import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  X,
  Sparkles,
  Crown,
  Check,
  Lock,
  Unlock,
  Gem,
  Award,
  Shield,
  Palette,
  Eye,
  Camera,
  RotateCcw,
  Volume2,
  ExternalLink,
  Flame,
  Zap,
  Star,
  CheckCircle2,
  Sliders,
  ChevronRight,
  Info,
  Layers,
  Upload,
  Image as ImageIcon,
  Trash2,
  Plus,
  SlidersHorizontal,
  Film,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import {
  AVATAR_FRAMES_CATALOG,
  AVATAR_BADGES_CATALOG,
  GIFT_GALLERY_MILESTONES,
  AvatarFrameDef,
  AvatarBadgeDef,
} from '../../data/avatarCustomizationData';
import { CustomAvatarFrameDef } from '../../types';
import { soundEngine } from '../../utils/soundEffects';
import { appendReceivedMedal } from '../../utils/medalWallHelper';
import { makeFrameEffectSvgDataUri, PRESET_AVATAR_DATA_URIS } from '../../utils/freshPlaceholders';

interface AvatarCustomizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenGiftGallery?: () => void;
  initialTab?: 'frames' | 'badges' | 'gallery';
}

type TabType = 'frames' | 'badges' | 'gallery';

// Curated Preset Animated GIF & Effect Frames for instant testing
const PRESET_GIF_FRAMES = [
  {
    name: 'Cyber Neon Laser Pulse',
    effectType: 'neon' as const,
    isGif: true,
    glowColor: '#06b6d4',
    url: makeFrameEffectSvgDataUri('#06B6D4', '#3B82F6', '#ECFEFF'),
    description: 'High-tech neon cyan laser portal with cyber energetic glow',
  },
  {
    name: 'Golden Fire Phoenix Halo',
    effectType: 'pulse' as const,
    isGif: true,
    glowColor: '#f59e0b',
    url: makeFrameEffectSvgDataUri('#F59E0B', '#EF4444', '#FEF3C7'),
    description: 'Blazing golden imperial flames with pulse aura',
  },
  {
    name: 'Cosmic Star Galaxy Whirlwind',
    effectType: 'spin' as const,
    isGif: true,
    glowColor: '#a855f7',
    url: makeFrameEffectSvgDataUri('#6366F1', '#A855F7', '#EEF2FF'),
    description: 'Deep violet swirling galaxy space portal',
  },
  {
    name: 'Sakura Petals Twilight',
    effectType: 'sparkle' as const,
    isGif: true,
    glowColor: '#ec4899',
    url: makeFrameEffectSvgDataUri('#EC4899', '#F472B6', '#FDF2F8'),
    description: 'Pastel cherry blossoms fluttering with sparkling accents',
  },
  {
    name: 'RGB Rave Disco Storm',
    effectType: 'rgb-glow' as const,
    isGif: true,
    glowColor: '#10b981',
    url: makeFrameEffectSvgDataUri('#10B981', '#6366F1', '#ECFDF5'),
    description: 'Dynamic concert strobe effects and RGB light storm',
  },
];

// Sample profile pictures for quick switching
const SAMPLE_AVATARS = PRESET_AVATAR_DATA_URIS.slice(0, 6);

export const AvatarCustomizationModal: React.FC<AvatarCustomizationModalProps> = ({
  isOpen,
  onClose,
  onOpenGiftGallery,
  initialTab = 'frames',
}) => {
  const { user, updateUser, showToast, setCurrentScreen } = useApp();

  const [activeTab, setActiveTab] = useState<TabType>(initialTab);

  // Live preview state: allows user to try frames without committing immediately
  const [previewFrameId, setPreviewFrameId] = useState<string | null>(user.avatarFrame || null);
  const [frameFilter, setFrameFilter] = useState<'all' | 'custom' | 'unlocked' | 'animated' | 'gift-gallery' | 'store'>('all');
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'equipped' | 'unlocked' | 'gift-gallery'>('all');

  // Mic speaking animation simulation on preview
  const [isTestSpeaking, setIsTestSpeaking] = useState<boolean>(false);
  const [isAvatarPickerOpen, setIsAvatarPickerOpen] = useState<boolean>(false);

  // Gallery Upload Custom Frame Modal State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadImageFile, setUploadImageFile] = useState<string | null>(null);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadIsGif, setUploadIsGif] = useState(false);
  const [uploadEffectType, setUploadEffectType] = useState<'none' | 'pulse' | 'spin' | 'neon' | 'sparkle' | 'rgb-glow'>('none');
  const [uploadGlowColor, setUploadGlowColor] = useState<string>('rgba(236,72,153,0.8)');
  const [uploadScale, setUploadScale] = useState<number>(1.05);
  const [uploadCutoutCenter, setUploadCutoutCenter] = useState<boolean>(true);
  const [showPresetPicker, setShowPresetPicker] = useState<boolean>(false);

  // Purchasing modal state
  const [purchasingItem, setPurchasingItem] = useState<{
    type: 'frame' | 'badge';
    item: AvatarFrameDef | AvatarBadgeDef;
  } | null>(null);

  if (!isOpen) return null;

  const userCustomFrames = user.customFrames || [];

  // Unlocked frames & badges computation
  const unlockedFrameIds = new Set<string>([
    ...(user.unlockedFrames || []),
    'frame-first-recharge',
    'frame-solar-phoenix',
    'frame-cosmic',
    'frame-neon-cyber',
    ...(user.customFrames?.map((f) => f.id) || []),
    ...(user.avatarFrame ? [user.avatarFrame] : []),
  ]);

  const unlockedBadgeIds = new Set<string>([
    ...(user.unlockedBadges || []),
    ...(user.medalWall?.map((m) => m.id) || []),
    ...(user.wornMedals || []),
  ]);

  const equippedMedals = user.wornMedals || [];

  // Filtered frames
  const filteredFrames = AVATAR_FRAMES_CATALOG.filter((f) => {
    if (frameFilter === 'custom') return false; // Handled separately
    if (frameFilter === 'unlocked') return unlockedFrameIds.has(f.id);
    if (frameFilter === 'animated') return f.isAnimated;
    if (frameFilter === 'gift-gallery') return f.source === 'gift-gallery';
    if (frameFilter === 'store') return Boolean(f.diamondPrice || f.coinPrice);
    return true;
  });

  // Filtered custom frames
  const filteredCustomFrames = userCustomFrames.filter((f) => {
    if (frameFilter === 'animated') return f.isGif || f.effectType !== 'none';
    if (frameFilter === 'gift-gallery' || frameFilter === 'store') return false;
    return true;
  });

  // Filtered badges
  const filteredBadges = AVATAR_BADGES_CATALOG.filter((b) => {
    if (badgeFilter === 'equipped') return equippedMedals.includes(b.id);
    if (badgeFilter === 'unlocked') return unlockedBadgeIds.has(b.id);
    if (badgeFilter === 'gift-gallery') return b.source === 'gift-gallery';
    return true;
  });

  // Selected frame preview object
  const activeCustomFrame = previewFrameId
    ? userCustomFrames.find((f) => f.id === previewFrameId)
    : null;

  const activeCatalogFrame = previewFrameId
    ? AVATAR_FRAMES_CATALOG.find((f) => f.id === previewFrameId)
    : null;

  const activePreviewFrame: AvatarFrameDef | null = activeCatalogFrame || (activeCustomFrame ? {
    id: activeCustomFrame.id,
    name: activeCustomFrame.name,
    description: activeCustomFrame.isGif ? 'Custom Animated GIF Frame from Gallery' : 'Custom Gallery Frame with Effects',
    rarity: 'SVIP',
    icon: activeCustomFrame.imageUrl,
    accentColor: 'from-pink-500 via-purple-500 to-amber-400',
    glowColor: activeCustomFrame.glowColor || 'rgba(236,72,153,0.7)',
    borderColor: 'border-pink-400',
    isAnimated: Boolean(activeCustomFrame.isGif || activeCustomFrame.effectType !== 'none'),
    animationType: 'cyber',
    source: 'vip',
    sourceDescription: 'Added from Device Gallery',
  } : null);

  // Equip Frame Action
  const handleEquipFrame = (frameId: string | null) => {
    soundEngine.playSuccess();
    setPreviewFrameId(frameId);
    updateUser({ avatarFrame: frameId || undefined });

    if (frameId) {
      const frameName =
        AVATAR_FRAMES_CATALOG.find((f) => f.id === frameId)?.name ||
        userCustomFrames.find((f) => f.id === frameId)?.name ||
        'Custom Frame';
      showToast(`Equipped: ${frameName} 🖼️`, 'success');
      confetti({
        particleCount: 30,
        spread: 60,
        origin: { y: 0.7 },
      });
    } else {
      showToast('Avatar frame removed', 'info');
    }
  };

  // Upload Frame from Device Gallery Handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 8 * 1024 * 1024) {
      showToast('File size must be under 8MB', 'error');
      return;
    }

    const isGifFile = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
    const defaultName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
    setUploadFileName(defaultName || (isGifFile ? 'Animated GIF Frame' : 'Gallery Frame'));
    setUploadIsGif(isGifFile);
    setUploadEffectType(isGifFile ? 'none' : 'pulse');
    setUploadScale(1.05);
    setUploadCutoutCenter(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setUploadImageFile(dataUrl);
      setIsUploadModalOpen(true);
      soundEngine.playSuccess();
    };
    reader.readAsDataURL(file);

    e.target.value = '';
  };

  // Pick Preset Sample GIF / Effect Frame
  const handlePickPresetGif = (preset: typeof PRESET_GIF_FRAMES[0]) => {
    soundEngine.playClick();
    setUploadFileName(preset.name);
    setUploadImageFile(preset.url);
    setUploadIsGif(preset.isGif);
    setUploadEffectType(preset.effectType);
    setUploadGlowColor(preset.glowColor);
    setUploadScale(1.05);
    setUploadCutoutCenter(true);
    setIsUploadModalOpen(true);
    setShowPresetPicker(false);
  };

  // Save and Equip Custom Frame from Gallery
  const handleSaveCustomFrame = () => {
    if (!uploadImageFile) {
      showToast('Please select an image or GIF first', 'error');
      return;
    }

    const frameId = `custom-frame-${Date.now()}`;
    const newCustomFrame: CustomAvatarFrameDef = {
      id: frameId,
      name: uploadFileName.trim() || (uploadIsGif ? 'Animated GIF Frame' : 'Gallery Frame'),
      description: uploadIsGif ? 'Custom Animated GIF from Gallery' : 'Custom Gallery Frame with Effects',
      imageUrl: uploadImageFile,
      isGif: uploadIsGif,
      effectType: uploadEffectType,
      glowColor: uploadGlowColor,
      scale: uploadScale,
      cutoutCenter: uploadCutoutCenter,
      createdAt: Date.now(),
    };

    const nextCustomFrames = [newCustomFrame, ...(user.customFrames || [])];
    const nextUnlockedFrames = [...(user.unlockedFrames || []), frameId];

    updateUser({
      customFrames: nextCustomFrames,
      unlockedFrames: nextUnlockedFrames,
      avatarFrame: frameId,
    });

    setPreviewFrameId(frameId);
    setIsUploadModalOpen(false);
    setUploadImageFile(null);
    soundEngine.playSuccess();
    showToast(`🎉 Custom frame "${newCustomFrame.name}" saved & equipped!`, 'success');
    confetti({
      particleCount: 50,
      spread: 70,
      origin: { y: 0.6 },
    });
  };

  // Delete Custom Frame
  const handleDeleteCustomFrame = (frameId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    soundEngine.playClick();
    const updated = (user.customFrames || []).filter((f) => f.id !== frameId);
    const wasEquipped = user.avatarFrame === frameId;
    updateUser({
      customFrames: updated,
      avatarFrame: wasEquipped ? undefined : user.avatarFrame,
    });
    if (previewFrameId === frameId) {
      setPreviewFrameId(null);
    }
    showToast('Custom frame deleted', 'info');
  };

  // Equip / Unequip Badge Action (up to 3 badges)
  const handleToggleBadge = (badgeId: string) => {
    soundEngine.playClick();
    const alreadyEquipped = equippedMedals.includes(badgeId);

    if (alreadyEquipped) {
      // Unequip
      const nextMedals = equippedMedals.filter((id) => id !== badgeId);
      updateUser({
        wornMedals: nextMedals,
        equippedBadge: nextMedals.length > 0 ? nextMedals[0] : undefined,
      });
      const badge = AVATAR_BADGES_CATALOG.find((b) => b.id === badgeId);
      showToast(`Unequipped badge: ${badge?.name || badgeId}`, 'info');
    } else {
      // Equip (up to 3)
      if (equippedMedals.length >= 3) {
        showToast('You can wear up to 3 prestige badges at once! Unequip one first.', 'info');
        return;
      }
      const nextMedals = [...equippedMedals, badgeId];
      updateUser({
        wornMedals: nextMedals,
        equippedBadge: nextMedals[0],
      });
      soundEngine.playSuccess();
      const badge = AVATAR_BADGES_CATALOG.find((b) => b.id === badgeId);
      showToast(`Equipped badge: ${badge?.name || badgeId} 🏅`, 'success');
      confetti({
        particleCount: 25,
        spread: 50,
        origin: { y: 0.7 },
      });
    }
  };

  // Purchase Frame or Badge
  const handleConfirmPurchase = () => {
    if (!purchasingItem) return;
    const { type, item } = purchasingItem;

    const totalDiamondsNeeded = item.diamondPrice || item.coinPrice || 0;
    const availDiamonds = Math.max(0, Number(user.diamonds) || 0);

    if (availDiamonds < totalDiamondsNeeded) {
      soundEngine.playError();
      showToast(
        `Insufficient Diamonds! Need ${totalDiamondsNeeded.toLocaleString()} 💎`,
        'error'
      );
      return;
    }

    // Deduct and unlock
    soundEngine.playCoinReward();
    if (type === 'frame') {
      const nextUnlocked = [...(user.unlockedFrames || []), item.id];
      updateUser({
        diamonds: Math.max(0, availDiamonds - totalDiamondsNeeded),
        unlockedFrames: nextUnlocked,
        avatarFrame: item.id,
      });
      setPreviewFrameId(item.id);
      showToast(`🎉 Purchased & equipped ${item.name}!`, 'success');
    } else {
      const nextUnlocked = Array.from(new Set([...(user.unlockedBadges || []), item.id]));
      const nextMedals = equippedMedals.length < 3 ? Array.from(new Set([...equippedMedals, item.id])) : equippedMedals;
      const nextMedalWall = appendReceivedMedal(user.medalWall, {
        id: item.id,
        name: item.name,
        icon: item.icon || '🏅',
        source: 'Badge Store',
      });
      updateUser({
        diamonds: Math.max(0, availDiamonds - totalDiamondsNeeded),
        unlockedBadges: nextUnlocked,
        wornMedals: nextMedals,
        equippedBadge: nextMedals[0],
        medalWall: nextMedalWall,
      });
      showToast(`🎉 Purchased & unlocked badge ${item.name}!`, 'success');
    }

    confetti({
      particleCount: 60,
      spread: 80,
      origin: { y: 0.6 },
    });

    setPurchasingItem(null);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-900/45 backdrop-blur-md"
        />

        {/* Modal Sheet Window */}
        <motion.div
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 26, stiffness: 280 }}
          className="relative w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.18)] flex flex-col max-h-[92vh] overflow-hidden select-none z-10"
        >
          {/* Header Bar */}
          <div
            style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
            className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between"
          >
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
                <Palette className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#0F172A] tracking-wide flex items-center space-x-1.5">
                  <span>Avatar Customization</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-indigo-100 border border-indigo-200 text-[#6366F1] text-[8px] font-black uppercase">
                    3D Studio
                  </span>
                </h3>
                <p className="text-[10px] text-[#64748B]">
                  Animated frames, prestige badges &amp; gift unlocks
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              {/* User Balance */}
              <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-white border border-sky-200 text-[10px] font-black shadow-2xs">
                <span className="text-sky-700 flex items-center space-x-0.5 tabular-nums">
                  <span>💎</span>
                  <span>{(user.diamonds ?? 0).toLocaleString()}</span>
                </span>
              </div>

              <button
                onClick={() => {
                  soundEngine.playClick();
                  onClose();
                }}
                className="p-1.5 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition active:scale-90 cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>
          </div>

          {/* ━━━━━━━━━━━━━━━━━━━━ TOP HERO: DYNAMIC LIVE AVATAR PREVIEW STAGE ━━━━━━━━━━━━━━━━━━━━ */}
          <div
            style={{ background: 'linear-gradient(180deg, #F5F3FF 0%, #FFFFFF 100%)' }}
            className="relative py-4 px-4 border-b border-[#E2E8F0] flex flex-col items-center justify-center overflow-hidden"
          >
            {/* Circular Pedestal Base */}
            <div className="relative flex flex-col items-center z-10">
              {/* Live Rendered Avatar with Preview Frame & Dynamic Badges (compact dark backing when framed so screen-blended animation shines) */}
              <div className="relative group">
                <div className={previewFrameId ? 'rounded-full bg-slate-900/90 p-1 shadow-md' : 'rounded-full'}>
                  <AvatarWithFrame
                    avatarUrl={user.avatar}
                    name={user.name}
                    frameId={previewFrameId || undefined}
                    wornMedals={equippedMedals}
                    size="2xl"
                    showBadge={true}
                    badgePosition="bottom-right"
                    className={
                      isTestSpeaking
                        ? 'shadow-[0_0_25px_rgba(16,185,129,0.5)] animate-pulse'
                        : 'shadow-md'
                    }
                    avatarClassName={
                      isTestSpeaking
                        ? 'ring-4 ring-emerald-500 transition-all'
                        : 'ring-2 ring-[#6366F1]/50 transition-all'
                    }
                  />
                </div>

                {/* Quick Photo Switcher Trigger */}
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setIsAvatarPickerOpen((prev) => !prev);
                  }}
                  className="absolute bottom-1 left-1 w-7 h-7 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] flex items-center justify-center shadow-md active:scale-90 transition cursor-pointer z-30"
                  title="Switch Avatar Photo"
                >
                  <Camera className="w-3.5 h-3.5 text-[#6366F1]" />
                </button>
              </div>

              {/* Photo Selector Drawer */}
              {isAvatarPickerOpen && (
                <div className="mt-2.5 p-2 rounded-2xl bg-white border border-[#E2E8F0] shadow-md flex items-center space-x-2 animate-in zoom-in-90 z-20">
                  {SAMPLE_AVATARS.map((url, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        soundEngine.playClick();
                        updateUser({ avatar: url });
                        setIsAvatarPickerOpen(false);
                        showToast('Avatar photo updated!', 'success');
                      }}
                      className="w-8 h-8 rounded-full overflow-hidden border-2 border-[#E2E8F0] hover:border-[#6366F1] transition active:scale-95 cursor-pointer shrink-0"
                    >
                      <img src={url} alt="preset" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {/* Frame & Badge Information Banner */}
              <div className="mt-2.5 text-center space-y-0.5">
                <div className="flex items-center justify-center space-x-1.5 flex-wrap">
                  <span className="text-xs font-black text-[#0F172A]">
                    {activePreviewFrame ? activePreviewFrame.name : 'Default Simple Ring'}
                  </span>
                  {activePreviewFrame && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[8px] font-black text-white bg-gradient-to-r ${activePreviewFrame.accentColor}`}
                    >
                      {activePreviewFrame.rarity}
                    </span>
                  )}
                </div>

                {/* Equipped Badges Display */}
                {equippedMedals.length > 0 && (
                  <div className="flex items-center justify-center space-x-1.5 pt-1">
                    {equippedMedals.map((mId) => {
                      const b = AVATAR_BADGES_CATALOG.find((x) => x.id === mId);
                      if (!b) return null;
                      return (
                        <span
                          key={mId}
                          className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[9px] font-black text-amber-800"
                        >
                          <span>{b.icon}</span>
                          <span className="truncate max-w-[80px]">{b.title}</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Interactive Preview Controls: Speak Test & Unequip */}
              <div className="mt-2 flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setIsTestSpeaking((prev) => !prev);
                  }}
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-black flex items-center space-x-1 border transition active:scale-95 cursor-pointer ${
                    isTestSpeaking
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                      : 'bg-white border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <Volume2 className="w-3 h-3" />
                  <span>{isTestSpeaking ? 'Stop Mic Test' : 'Test Speaking'}</span>
                </button>

                {previewFrameId && (
                  <button
                    type="button"
                    onClick={() => handleEquipFrame(null)}
                    className="px-2.5 py-1 rounded-xl text-[10px] font-black bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 transition active:scale-95 cursor-pointer flex items-center space-x-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Unequip Frame</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center border-b border-[#E2E8F0] px-3 py-1.5 bg-[#F8FAFC] gap-1.5">
            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('frames');
              }}
              className={`flex-1 py-2 rounded-xl text-xs font-black flex items-center justify-center space-x-1.5 transition cursor-pointer active:scale-95 ${
                activeTab === 'frames'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Frames ({AVATAR_FRAMES_CATALOG.length})</span>
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('badges');
              }}
              className={`flex-1 py-2 rounded-xl text-xs font-black flex items-center justify-center space-x-1.5 transition cursor-pointer active:scale-95 ${
                activeTab === 'badges'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Badges ({equippedMedals.length}/3)</span>
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('gallery');
              }}
              className={`flex-1 py-2 rounded-xl text-xs font-black flex items-center justify-center space-x-1.5 transition cursor-pointer active:scale-95 ${
                activeTab === 'gallery'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Gift Unlocks</span>
            </button>
          </div>

          {/* Tab Content Body */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 max-h-[50vh] no-scrollbar bg-[#F8FAFC]">
            {/* ========================================================= */}
            {/* 1. ANIMATED PROFILE FRAMES TAB */}
            {/* ========================================================= */}
            {activeTab === 'frames' && (
              <div className="space-y-3">
                {/* Hidden File Input for Device Gallery */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/gif,image/webp,image/jpeg,image/svg+xml"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {/* 🌟 USER GALLERY FRAME UPLOADER */}
                <div
                  style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
                  className="p-3 rounded-2xl border border-[#E2E8F0] shadow-xs relative overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow-sm shrink-0">
                        <Upload className="w-5 h-5 text-white" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-black text-[#0F172A] flex items-center space-x-1.5 flex-wrap">
                          <span>Add Frame from Gallery</span>
                          <span className="px-1.5 py-0.2 rounded-full bg-indigo-100 text-[#6366F1] text-[8px] font-black border border-indigo-200 uppercase">
                            GIF / Effects
                          </span>
                        </h4>
                        <p className="text-[10px] text-[#64748B] leading-tight mt-0.5 truncate">
                          Upload your custom animated GIF or photo frame with spin &amp; glow!
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-xs shadow-sm flex items-center space-x-1 active:scale-95 transition cursor-pointer"
                        title="Upload GIF or PNG from your phone/device gallery"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Gallery</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowPresetPicker(!showPresetPicker)}
                        className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-xs font-bold active:scale-95 transition cursor-pointer flex items-center space-x-1 shadow-2xs"
                        title="Try sample GIF &amp; Effect Frames"
                      >
                        <Film className="w-3.5 h-3.5 text-amber-500" />
                        <span>Samples</span>
                      </button>
                    </div>
                  </div>

                  {/* Preset GIF Samples quick selection bar */}
                  {showPresetPicker && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-3 pt-2.5 border-t border-[#E2E8F0] space-y-2"
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-[#0F172A]">
                          ⚡ Select a Sample Animated GIF/Effect Frame to test:
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowPresetPicker(false)}
                          className="text-[#64748B] hover:text-[#0F172A]"
                        >
                          Close
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {PRESET_GIF_FRAMES.map((preset, pIdx) => (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={() => handlePickPresetGif(preset)}
                            className="p-1.5 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#6366F1] flex items-center space-x-2 text-left active:scale-95 transition cursor-pointer"
                          >
                            <div
                              className="w-6 h-6 rounded-full shrink-0 border"
                              style={{ borderColor: preset.glowColor }}
                            >
                              <img src={preset.url} alt="" className="w-full h-full object-cover rounded-full" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[9.5px] font-black text-[#0F172A] truncate">{preset.name}</p>
                              <span className="text-[7.5px] text-[#6366F1] uppercase font-bold">{preset.effectType}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </div>

                {/* Filter Pills */}
                <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar pb-1">
                  {[
                    { id: 'all', label: 'All Frames' },
                    { id: 'custom', label: `🖼️ My Gallery (${userCustomFrames.length})` },
                    { id: 'unlocked', label: 'Unlocked' },
                    { id: 'animated', label: '🎬 Animated / GIFs' },
                    { id: 'gift-gallery', label: '🎁 Gift Gallery' },
                    { id: 'store', label: '💎 Store' },
                  ].map((filter) => (
                    <button
                      key={filter.id}
                      onClick={() => setFrameFilter(filter.id as any)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black whitespace-nowrap transition cursor-pointer active:scale-95 border ${
                        frameFilter === filter.id
                          ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-transparent shadow-xs'
                          : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#0F172A]'
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>

                {/* Empty State when in My Gallery and no frames */}
                {frameFilter === 'custom' && filteredCustomFrames.length === 0 && (
                  <div className="py-8 text-center space-y-2.5 bg-white rounded-2xl border border-dashed border-[#CBD5E1] p-4">
                    <div className="w-12 h-12 rounded-full bg-indigo-50 border border-indigo-200 mx-auto flex items-center justify-center text-[#6366F1]">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                    <p className="text-xs font-bold text-[#0F172A]">No custom gallery frames added yet</p>
                    <p className="text-[10px] text-[#64748B]">
                      Upload any animated GIF or photo from your phone or device gallery!
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-black shadow-sm cursor-pointer active:scale-95 transition"
                    >
                      Upload Now from Gallery
                    </button>
                  </div>
                )}

                {/* Frames Grid */}
                <div className="grid grid-cols-2 gap-2.5">
                  {/* User's Uploaded Custom Frames from Gallery */}
                  {(frameFilter === 'custom' || frameFilter === 'all' || frameFilter === 'animated') &&
                    filteredCustomFrames.map((customFrame) => {
                      const isEquipped = user.avatarFrame === customFrame.id;
                      const isCurrentlyPreviewed = previewFrameId === customFrame.id;

                      return (
                        <div
                          key={customFrame.id}
                          onClick={() => {
                            soundEngine.playClick();
                            setPreviewFrameId(customFrame.id);
                          }}
                          className={`p-2.5 rounded-2xl border transition cursor-pointer active:scale-98 relative flex flex-col justify-between bg-white shadow-2xs ${
                            isCurrentlyPreviewed
                              ? 'border-[#6366F1] shadow-md ring-2 ring-indigo-200'
                              : isEquipped
                              ? 'border-amber-400 shadow-sm'
                              : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
                          }`}
                        >
                          {/* Top Rarity Badge & Delete Button */}
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="px-1.5 py-0.2 rounded-full text-[8px] font-black text-white bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]">
                              {customFrame.isGif ? '🎬 GIF Frame' : '🖼️ Gallery'}
                            </span>

                            <div className="flex items-center space-x-1">
                              {isEquipped ? (
                                <span className="px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 text-[8px] font-black border border-emerald-200 flex items-center space-x-0.5">
                                  <Check className="w-2.5 h-2.5" />
                                  <span>Equipped</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteCustomFrame(customFrame.id, e)}
                                  className="p-1 rounded-full hover:bg-rose-50 text-[#94A3B8] hover:text-rose-600 transition cursor-pointer"
                                  title="Delete Custom Frame"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Animated Mini Avatar Preview */}
                          <div className="py-2 flex items-center justify-center">
                            <div className="rounded-full bg-slate-900/90 p-1 shadow-xs">
                              <AvatarWithFrame
                                avatarUrl={user.avatar}
                                name={user.name}
                                frameId={customFrame.id}
                                size="md"
                                showBadge={false}
                              />
                            </div>
                          </div>

                          {/* Frame Details */}
                          <div className="mt-1 space-y-1">
                            <h4 className="text-xs font-bold text-[#0F172A] truncate">{customFrame.name}</h4>
                            <div className="flex items-center justify-between text-[9px] text-[#64748B]">
                              <span className="capitalize">{customFrame.effectType || 'natural'} effect</span>
                              <span className="text-[8px] text-[#6366F1] font-semibold">Custom</span>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEquipFrame(isEquipped ? null : customFrame.id);
                              }}
                              className={`w-full py-1.5 rounded-xl text-[10px] font-black transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1 ${
                                isEquipped
                                  ? 'bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600'
                                  : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white shadow-xs'
                              }`}
                            >
                              {isEquipped ? <span>Unequip</span> : (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Equip Frame</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}

                  {/* Catalog Frames */}
                  {filteredFrames.map((frame) => {
                    const isUnlocked = unlockedFrameIds.has(frame.id);
                    const isEquipped = user.avatarFrame === frame.id;
                    const isCurrentlyPreviewed = previewFrameId === frame.id;

                    return (
                      <div
                        key={frame.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setPreviewFrameId(frame.id);
                        }}
                        className={`p-2.5 rounded-2xl border transition cursor-pointer active:scale-98 relative flex flex-col justify-between bg-white shadow-2xs ${
                          isCurrentlyPreviewed
                            ? 'border-[#6366F1] shadow-md ring-2 ring-indigo-200'
                            : isEquipped
                            ? 'border-amber-400 shadow-sm'
                            : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
                        }`}
                      >
                        {/* Top Rarity Badge & Status */}
                        <div className="flex items-center justify-between mb-1.5">
                          <span
                            className={`px-1.5 py-0.2 rounded-full text-[8px] font-black text-white bg-gradient-to-r ${frame.accentColor}`}
                          >
                            {frame.rarity}
                          </span>

                          {isEquipped ? (
                            <span className="px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 text-[8px] font-black border border-emerald-200 flex items-center space-x-0.5">
                              <Check className="w-2.5 h-2.5" />
                              <span>Equipped</span>
                            </span>
                          ) : isUnlocked ? (
                            <span className="px-1.5 py-0.2 rounded-full bg-sky-50 text-sky-700 text-[8px] font-black border border-sky-200">
                              Unlocked
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.2 rounded-full bg-[#F1F5F9] text-[#64748B] text-[8px] font-black flex items-center space-x-0.5 border border-[#E2E8F0]">
                              <Lock className="w-2.5 h-2.5" />
                              <span>Locked</span>
                            </span>
                          )}
                        </div>

                        {/* Animated Mini Avatar Preview */}
                        <div className="py-2 flex items-center justify-center">
                          <div className="rounded-full bg-slate-900/90 p-1 shadow-xs">
                            <AvatarWithFrame
                              avatarUrl={user.avatar}
                              name={user.name}
                              frameId={frame.id}
                              size="md"
                              showBadge={false}
                            />
                          </div>
                        </div>

                        {/* Frame Details */}
                        <div className="mt-1 space-y-1">
                          <h4 className="text-[11px] font-black text-[#0F172A] truncate text-center">
                            {frame.name}
                          </h4>
                          <p className="text-[9px] text-[#64748B] line-clamp-1 text-center">
                            {frame.sourceDescription}
                          </p>

                          {/* Action Button */}
                          <div className="pt-1">
                            {isEquipped ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleEquipFrame(null);
                                }}
                                className="w-full py-1.5 rounded-xl bg-[#F1F5F9] hover:bg-rose-50 text-[#64748B] hover:text-rose-600 border border-[#E2E8F0] hover:border-rose-200 text-[10px] font-black transition cursor-pointer"
                              >
                                Unequip
                              </button>
                            ) : isUnlocked ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleEquipFrame(frame.id);
                                }}
                                className="w-full py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white text-[10px] font-black shadow-xs transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1"
                              >
                                <Check className="w-3 h-3" />
                                <span>Equip Frame</span>
                              </button>
                            ) : frame.diamondPrice || frame.coinPrice ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPurchasingItem({ type: 'frame', item: frame });
                                }}
                                className="w-full py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:brightness-105 text-white text-[10px] font-black shadow-xs transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1 tabular-nums"
                              >
                                <span>💎</span>
                                <span>{(frame.diamondPrice || frame.coinPrice || 0).toLocaleString()}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveTab('gallery');
                                }}
                                className="w-full py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 text-[10px] font-black transition cursor-pointer flex items-center justify-center space-x-1"
                              >
                                <Sparkles className="w-2.5 h-2.5" />
                                <span>Unlock via Gallery</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ========================================================= */}
            {/* 2. PRESTIGE BADGES & MEDALS TAB */}
            {/* ========================================================= */}
            {activeTab === 'badges' && (
              <div className="space-y-3">
                {/* Active Badges Slots Overview */}
                <div className="p-3 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_2px_10px_rgba(15,23,42,0.04)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-[#0F172A] uppercase tracking-wider">
                      Worn Prestige Badges ({equippedMedals.length}/3 Slots Active)
                    </span>
                    <span className="text-[9px] text-[#6366F1] font-semibold">Displayed on your avatar card</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {[0, 1, 2].map((slotIdx) => {
                      const medalId = equippedMedals[slotIdx];
                      const badge = medalId ? AVATAR_BADGES_CATALOG.find((b) => b.id === medalId) : null;

                      return (
                        <div
                          key={slotIdx}
                          onClick={() => {
                            if (badge) handleToggleBadge(badge.id);
                          }}
                          className={`p-2 rounded-xl border flex flex-col items-center justify-center text-center transition cursor-pointer active:scale-95 ${
                            badge
                              ? 'bg-amber-50 border-amber-300 shadow-xs'
                              : 'bg-[#F8FAFC] border-dashed border-[#CBD5E1]'
                          }`}
                        >
                          {badge ? (
                            <>
                              <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-base border shadow-xs mb-1 ${badge.badgeBg} ${badge.borderColor}`}
                              >
                                {badge.icon}
                              </div>
                              <span className="text-[9px] font-black text-amber-800 truncate max-w-full">
                                {badge.title}
                              </span>
                              <span className="text-[7.5px] text-rose-500 font-semibold mt-0.5">Tap to remove</span>
                            </>
                          ) : (
                            <div className="py-2 text-center">
                              <Award className="w-5 h-5 text-[#94A3B8] mx-auto mb-1 stroke-[1.5]" />
                              <span className="text-[9px] text-[#64748B] font-bold block">
                                Slot {slotIdx + 1} Empty
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Filter Pills */}
                <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar pb-1">
                  {[
                    { id: 'all', label: 'All Badges' },
                    { id: 'equipped', label: 'Equipped' },
                    { id: 'unlocked', label: 'Unlocked' },
                    { id: 'gift-gallery', label: '🎁 Gift Gallery' },
                  ].map((filter) => (
                    <button
                      key={filter.id}
                      onClick={() => setBadgeFilter(filter.id as any)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black whitespace-nowrap transition cursor-pointer active:scale-95 border ${
                        badgeFilter === filter.id
                          ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-transparent shadow-xs'
                          : 'bg-[#FFFFFF] text-[#64748B] border-[#E2E8F0] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>

                {/* Badges List */}
                <div className="space-y-2">
                  {filteredBadges.map((badge) => {
                    const isUnlocked = unlockedBadgeIds.has(badge.id);
                    const isEquipped = equippedMedals.includes(badge.id);

                    return (
                      <div
                        key={badge.id}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 transition ${
                          isEquipped
                            ? 'bg-amber-50/80 border-amber-300 shadow-sm'
                            : 'bg-[#FFFFFF] border-[#E2E8F0] hover:border-[#CBD5E1] shadow-[0_2px_8px_rgba(15,23,42,0.03)]'
                        }`}
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          {/* 3D Metallic Badge Graphic */}
                          <div
                            className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0 border shadow-sm ${badge.badgeBg} ${badge.borderColor}`}
                            style={{
                              boxShadow: `0 4px 12px ${badge.glowColor}`,
                            }}
                          >
                            <span className="filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.25)]">
                              {badge.icon}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center space-x-1.5 flex-wrap">
                              <span className="text-xs font-black text-[#0F172A] truncate">
                                {badge.name}
                              </span>
                              <span className="px-1.5 py-0.2 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] text-[8px] font-black uppercase">
                                {badge.rarity}
                              </span>
                            </div>
                            <p className="text-[10px] text-[#64748B] line-clamp-1 mt-0.5">
                              {badge.description}
                            </p>
                            <span className="text-[9px] text-sky-600 block mt-0.5 font-bold">
                              {badge.sourceDescription}
                            </span>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="shrink-0">
                          {isEquipped ? (
                            <button
                              onClick={() => handleToggleBadge(badge.id)}
                              className="px-3 py-1.5 rounded-xl bg-[#F1F5F9] hover:bg-rose-50 text-[#64748B] hover:text-rose-600 text-[10px] font-black transition active:scale-95 cursor-pointer border border-[#E2E8F0] hover:border-rose-200"
                            >
                              Unequip
                            </button>
                          ) : isUnlocked ? (
                            <button
                              onClick={() => handleToggleBadge(badge.id)}
                              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white text-[10px] font-black shadow-xs transition active:scale-95 cursor-pointer flex items-center space-x-1"
                            >
                              <Award className="w-3 h-3" />
                              <span>Equip Badge</span>
                            </button>
                          ) : badge.diamondPrice || badge.coinPrice ? (
                            <button
                              onClick={() => setPurchasingItem({ type: 'badge', item: badge })}
                              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:brightness-105 text-white text-[10px] font-black shadow-xs transition active:scale-95 cursor-pointer flex items-center space-x-1 tabular-nums"
                            >
                              <span>💎</span>
                              <span>{(badge.diamondPrice || badge.coinPrice || 0).toLocaleString()}</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => setActiveTab('gallery')}
                              className="px-2.5 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 text-[10px] font-black transition cursor-pointer hover:bg-sky-100"
                            >
                              View Criteria
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ========================================================= */}
            {/* 3. GIFT GALLERY UNLOCKS & MILESTONES TAB */}
            {/* ========================================================= */}
            {activeTab === 'gallery' && (
              <div className="space-y-3">
                {/* Gift Gallery Banner */}
                <div
                  className="p-3.5 rounded-2xl border border-indigo-200 flex items-center justify-between shadow-xs"
                  style={{
                    background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)',
                  }}
                >
                  <div className="space-y-1 max-w-[70%]">
                    <span className="text-[10px] font-bold text-[#6366F1] uppercase tracking-wider block">
                      3D Virtual Gift Gallery Link
                    </span>
                    <h4 className="text-xs font-black text-[#0F172A]">
                      Unlock Rare Frames by Collecting Gifts!
                    </h4>
                    <p className="text-[10px] text-[#64748B]">
                      Sending and receiving gifts in Chatzo rooms unlocks permanent prestige frames and badges.
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onClose();
                      if (onOpenGiftGallery) {
                        onOpenGiftGallery();
                      } else {
                        setCurrentScreen('gift-gallery');
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-[10px] shadow-md shadow-indigo-500/20 active:scale-95 transition cursor-pointer flex items-center space-x-1"
                  >
                    <span>Visit Gallery</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>

                {/* Milestones List */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
                    Gift Gallery Milestone Rewards
                  </span>

                  {GIFT_GALLERY_MILESTONES.map((milestone) => {
                    const isComplete = milestone.currentCount >= milestone.targetCount;
                    const isFrameReward = milestone.rewardType === 'frame';
                    const isAlreadyUnlocked = isFrameReward
                      ? unlockedFrameIds.has(milestone.rewardId)
                      : unlockedBadgeIds.has(milestone.rewardId);

                    return (
                      <div
                        key={milestone.id}
                        className="p-3 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_2px_8px_rgba(15,23,42,0.03)] space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center space-x-2.5">
                            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-lg shadow-xs">
                              {milestone.rewardIcon}
                            </div>
                            <div>
                              <div className="flex items-center space-x-1.5">
                                <h5 className="text-xs font-black text-[#0F172A]">{milestone.title}</h5>
                                <span className="text-[8px] px-1.5 py-0.2 rounded-full bg-indigo-50 text-[#6366F1] border border-indigo-200 uppercase font-bold">
                                  {milestone.category}
                                </span>
                              </div>
                              <p className="text-[10px] text-[#64748B]">{milestone.description}</p>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            {isAlreadyUnlocked ? (
                              <button
                                onClick={() => {
                                  if (isFrameReward) {
                                    handleEquipFrame(milestone.rewardId);
                                  } else {
                                    handleToggleBadge(milestone.rewardId);
                                  }
                                }}
                                className="px-2.5 py-1 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 text-[10px] font-black transition active:scale-95 cursor-pointer hover:bg-sky-100"
                              >
                                Equip Now
                              </button>
                            ) : isComplete ? (
                              <button
                                onClick={() => {
                                  soundEngine.playSuccess();
                                  if (isFrameReward) {
                                    const next = [...(user.unlockedFrames || []), milestone.rewardId];
                                    updateUser({ unlockedFrames: next, avatarFrame: milestone.rewardId });
                                    setPreviewFrameId(milestone.rewardId);
                                    showToast(`Unlocked ${milestone.rewardName}!`, 'success');
                                  } else {
                                    const next = Array.from(new Set([...(user.unlockedBadges || []), milestone.rewardId]));
                                    const catalogMatch = AVATAR_BADGES_CATALOG.find((b) => b.id === milestone.rewardId);
                                    const nextMedalWall = appendReceivedMedal(user.medalWall, {
                                      id: milestone.rewardId,
                                      name: catalogMatch?.name || milestone.rewardName,
                                      icon: catalogMatch?.icon || '🏅',
                                      source: 'Milestone Reward',
                                    });
                                    updateUser({
                                      unlockedBadges: next,
                                      medalWall: nextMedalWall,
                                    });
                                    showToast(`Unlocked badge: ${milestone.rewardName}!`, 'success');
                                  }
                                  confetti({ particleCount: 40 });
                                }}
                                className="px-3 py-1 rounded-xl bg-gradient-to-r from-[#10B981] to-teal-500 text-white text-[10px] font-black shadow-sm active:scale-95 transition cursor-pointer"
                              >
                                Claim Reward
                              </button>
                            ) : (
                              <span className="text-[10px] font-black text-[#64748B] tabular-nums">
                                {milestone.currentCount}/{milestone.targetCount}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full h-1.5 bg-[#F1F5F9] rounded-full overflow-hidden border border-[#E2E8F0]">
                          <div
                            className="h-full bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-amber-400 transition-all duration-500"
                            style={{
                              width: `${Math.min(100, (milestone.currentCount / milestone.targetCount) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Footer Bar */}
          <div className="px-4 py-2.5 border-t border-[#E2E8F0] bg-[#FFFFFF] flex items-center justify-between">
            <div className="text-[10px] text-[#64748B]">
              {user.avatarFrame ? (
                <span className="text-emerald-700 font-semibold">
                  Frame active: {AVATAR_FRAMES_CATALOG.find((f) => f.id === user.avatarFrame)?.name}
                </span>
              ) : (
                <span>No frame equipped</span>
              )}
            </div>

            <button
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-md shadow-indigo-500/20 active:scale-95 transition cursor-pointer"
            >
              Done Customizing
            </button>
          </div>
        </motion.div>

        {/* ━━━━━━━━━━━━━━━━━━━━ GALLERY CUSTOM FRAME STUDIO DIALOG ━━━━━━━━━━━━━━━━━━━━ */}
        {isUploadModalOpen && uploadImageFile && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4">
            <div
              className="absolute inset-0 bg-slate-900/45 backdrop-blur-md"
              onClick={() => setIsUploadModalOpen(false)}
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-sm bg-[#FFFFFF] rounded-3xl border border-[#E2E8F0] p-4 text-[#0F172A] z-10 shadow-[0_20px_50px_rgba(15,23,42,0.16)] space-y-3.5 max-h-[92vh] overflow-y-auto no-scrollbar"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[#6366F1]">
                    <Sparkles className="w-4 h-4 text-[#6366F1] animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-[#0F172A]">Frame Studio</h3>
                    <p className="text-[9.5px] text-[#64748B]">Configure GIF animation &amp; effects</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Live Preview Stage (dark circle well preserves frame transparency/glow) */}
              <div className="py-3 px-4 rounded-2xl bg-slate-900/95 border border-slate-800 flex flex-col items-center justify-center relative overflow-hidden">
                <div className="relative w-28 h-28 flex items-center justify-center">
                  {/* Base Profile Picture */}
                  <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-white/25 shadow-md">
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Dynamic Custom Frame Overlay with Live Effects */}
                  <div
                    className={`absolute inset-0 pointer-events-none flex items-center justify-center transition-transform duration-100 ${
                      uploadEffectType === 'spin'
                        ? 'animate-[spin_10s_linear_infinite]'
                        : uploadEffectType === 'pulse'
                        ? 'animate-[pulse_2s_ease-in-out_infinite]'
                        : uploadEffectType === 'sparkle'
                        ? 'animate-pulse'
                        : ''
                    }`}
                    style={{
                      transform: `scale(${uploadScale})`,
                      filter: uploadGlowColor
                        ? `drop-shadow(0 0 10px ${uploadGlowColor})`
                        : uploadEffectType === 'neon'
                        ? 'drop-shadow(0 0 8px #06b6d4) drop-shadow(0 0 14px #ec4899)'
                        : uploadEffectType === 'rgb-glow'
                        ? 'drop-shadow(0 0 8px #eab308) drop-shadow(0 0 12px #3b82f6)'
                        : undefined,
                    }}
                  >
                    <img
                      src={uploadImageFile}
                      alt="Custom Frame"
                      className="w-full h-full object-contain pointer-events-none select-none bg-transparent drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]"
                      style={{
                        background: 'transparent',
                        ...(uploadCutoutCenter
                          ? {
                              maskImage: 'radial-gradient(circle at center, transparent 38%, black 48%)',
                              WebkitMaskImage: 'radial-gradient(circle at center, transparent 38%, black 48%)',
                            }
                          : {}),
                      }}
                    />
                  </div>
                </div>

                <div className="mt-2 flex items-center space-x-2">
                  <span className="px-2 py-0.5 rounded-full bg-indigo-500/25 text-indigo-200 text-[9px] font-black border border-indigo-400/40">
                    {uploadIsGif ? '🎬 Animated GIF' : '🖼️ Custom Image'}
                  </span>
                  <span className="text-[9px] text-slate-300 capitalize">
                    {uploadEffectType === 'none' ? 'Natural Playback' : `${uploadEffectType} Effect`}
                  </span>
                </div>
              </div>

              {/* Frame Name Input */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
                  Frame Name
                </label>
                <input
                  type="text"
                  value={uploadFileName}
                  onChange={(e) => setUploadFileName(e.target.value)}
                  placeholder="e.g. Golden Dragon GIF Frame"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder:text-[#94A3B8] text-xs font-semibold focus:outline-hidden focus:border-[#6366F1]"
                  maxLength={30}
                />
              </div>

              {/* Effect Type Selector */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
                  Animation / Motion Effect
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'none', label: 'Natural GIF', icon: '🎬' },
                    { id: 'pulse', label: 'Pulse Aura', icon: '💓' },
                    { id: 'spin', label: 'Whirlwind', icon: '💫' },
                    { id: 'neon', label: 'Neon Laser', icon: '⚡' },
                    { id: 'sparkle', label: 'Sparkle', icon: '✨' },
                    { id: 'rgb-glow', label: 'RGB Disco', icon: '🌈' },
                  ].map((eff) => (
                    <button
                      key={eff.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setUploadEffectType(eff.id as any);
                      }}
                      className={`p-1.5 rounded-xl border text-center transition active:scale-95 cursor-pointer ${
                        uploadEffectType === eff.id
                          ? 'bg-indigo-50 border-[#6366F1] text-[#6366F1] shadow-xs'
                          : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                      }`}
                    >
                      <span className="text-xs block mb-0.5">{eff.icon}</span>
                      <span className="text-[9px] font-bold block truncate">{eff.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Glow Color Selector */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
                  Aura Glow Color
                </label>
                <div className="flex items-center space-x-2">
                  {[
                    { id: 'rgba(236,72,153,0.85)', label: 'Rose Pink', bg: 'bg-pink-500' },
                    { id: 'rgba(245,158,11,0.85)', label: 'Gold Amber', bg: 'bg-amber-400' },
                    { id: 'rgba(6,182,212,0.85)', label: 'Cyan Laser', bg: 'bg-cyan-400' },
                    { id: 'rgba(168,85,247,0.85)', label: 'Cosmic Violet', bg: 'bg-purple-500' },
                    { id: 'rgba(16,185,129,0.85)', label: 'Emerald', bg: 'bg-emerald-400' },
                    { id: '', label: 'Default', bg: 'bg-slate-400' },
                  ].map((color, cIdx) => (
                    <button
                      key={cIdx}
                      type="button"
                      onClick={() => setUploadGlowColor(color.id)}
                      className={`w-7 h-7 rounded-full ${color.bg} transition active:scale-90 cursor-pointer flex items-center justify-center ${
                        uploadGlowColor === color.id
                          ? 'ring-2 ring-[#6366F1] ring-offset-2 scale-110 shadow-md'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                      title={color.label}
                    >
                      {uploadGlowColor === color.id && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Frame Scale Adjustment Slider */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-[#64748B]">
                  <span className="font-bold uppercase tracking-wider">Frame Size (Scale)</span>
                  <span className="text-[#6366F1] font-bold tabular-nums">{Math.round(uploadScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.8"
                  max="1.35"
                  step="0.05"
                  value={uploadScale}
                  onChange={(e) => setUploadScale(parseFloat(e.target.value))}
                  className="w-full accent-[#6366F1] cursor-pointer"
                />
              </div>

              {/* Center Cutout Toggle */}
              <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10.5px] font-bold text-[#0F172A] block">Auto-Clear DP Aperture</span>
                  <span className="text-[8.5px] text-[#64748B] block">
                    Punches center hole so user face is 100% visible and uncropped
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadCutoutCenter(!uploadCutoutCenter)}
                  className={`w-10 h-5 rounded-full p-0.5 transition cursor-pointer ${
                    uploadCutoutCenter ? 'bg-[#6366F1] justify-end' : 'bg-[#CBD5E1] justify-start'
                  } flex items-center`}
                >
                  <div className="w-4 h-4 rounded-full bg-white shadow-xs" />
                </button>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-xs font-bold text-[#64748B] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveCustomFrame}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-xs shadow-md shadow-indigo-500/20 transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1"
                >
                  <Check className="w-4 h-4" />
                  <span>Save &amp; Equip</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
        {purchasingItem && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-slate-900/45 backdrop-blur-md"
              onClick={() => setPurchasingItem(null)}
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-xs bg-[#FFFFFF] rounded-3xl border border-[#E2E8F0] p-4 text-center space-y-3 z-10 shadow-[0_20px_50px_rgba(15,23,42,0.16)]"
            >
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 mx-auto flex items-center justify-center text-2xl">
                {purchasingItem.item.icon}
              </div>

              <div>
                <h4 className="text-sm font-black text-[#0F172A]">{purchasingItem.item.name}</h4>
                <p className="text-[10px] text-[#64748B] mt-0.5">
                  Confirm purchase to permanently unlock this {purchasingItem.type} for your avatar!
                </p>
              </div>

              <div className="py-2 px-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center space-x-2 text-sm font-black tabular-nums">
                <span className="text-[#64748B]">Price:</span>
                <span className="text-sky-700 flex items-center space-x-1">
                  <span>💎</span>
                  <span>{(purchasingItem.item.diamondPrice || purchasingItem.item.coinPrice || 0).toLocaleString()} Diamonds</span>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPurchasingItem(null)}
                  className="py-2 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-xs font-bold text-[#64748B] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPurchase}
                  className="py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-md shadow-indigo-500/20 transition active:scale-95 cursor-pointer"
                >
                  Confirm &amp; Equip
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </div>
    </AnimatePresence>
  );
};
