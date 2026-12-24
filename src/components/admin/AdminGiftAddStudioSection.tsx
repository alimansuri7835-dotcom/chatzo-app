import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Crown,
  Gem,
  Gift,
  Globe,
  Image as ImageIcon,
  Link2,
  Loader2,
  Pencil,
  PlusCircle,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { User } from '../../types';
import {
  GiftBannerStyle,
  GiftBroadcastScope,
  GiftFadeConfig,
  GiftStudioCategory,
  GiftStudioItem,
  GiftStudioMediaType,
  GiftStudioPlaybackConfig,
  createStudioGiftDoc,
  deleteStudioGiftDoc,
  isGiftStudioVideoType,
  isValidHttpsUrl,
  subscribeToStudioGifts,
  toggleStudioGiftActive,
  updateStudioGiftDoc,
  updateStudioGiftFade,
  updateStudioGiftSettings,
} from '../../services/giftAddStudioService';
import { GiftFourSideFeatherMask } from '../common/GiftFourSideFeatherMask';
import { AlphaKeyGiftMedia } from '../common/AlphaKeyGiftMedia';
import { ChatroomLivePreview } from './ChatroomLivePreview';
import {
  AlphaKeyStatus,
  DEFAULT_LUMA_SOFTNESS,
  DEFAULT_LUMA_THRESHOLD,
  shouldDefaultRemoveBlackBg,
} from '../../utils/giftLumaMatte';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { soundEngine } from '../../utils/soundEffects';

interface AdminGiftAddStudioSectionProps {
  currentUser: User | null | undefined;
  showToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminGiftAddStudioSection: React.FC<AdminGiftAddStudioSectionProps> = ({
  currentUser,
  showToast,
}) => {
  // Strict access guard: strictly visible ONLY when currentUserId === "78350001"
  const isStrictMaster78350001 = String(currentUser?.uniqueId || '').trim() === '78350001';

  const [name, setName] = useState('');
  const [category, setCategory] = useState<GiftStudioCategory>('standard');
  const [price, setPrice] = useState('');
  const [mediaType, setMediaType] = useState<GiftStudioMediaType>('mp4');
  const [iconUrl, setIconUrl] = useState('');
  const [animationUrl, setAnimationUrl] = useState('');
  const [durationMs, setDurationMs] = useState('3500');
  const [broadcastScope, setBroadcastScope] = useState<GiftBroadcastScope>('room_only');
  const [bannerStyle, setBannerStyle] = useState<GiftBannerStyle>('royal_gold');
  const [showOnGiftWall, setShowOnGiftWall] = useState(true);
  const [comboWindowMs, setComboWindowMs] = useState('4000');
  const [fadeEnabled, setFadeEnabled] = useState(true);
  const [fadeTop, setFadeTop] = useState(12);
  const [fadeBottom, setFadeBottom] = useState(12);
  const [fadeLeft, setFadeLeft] = useState(12);
  const [fadeRight, setFadeRight] = useState(12);
  const [removeBlackBg, setRemoveBlackBg] = useState(true);
  const [lumaThreshold, setLumaThreshold] = useState(DEFAULT_LUMA_THRESHOLD);
  const [lumaSoftness, setLumaSoftness] = useState(DEFAULT_LUMA_SOFTNESS);

  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewIconFailed, setPreviewIconFailed] = useState(false);
  const [previewReplayKey, setPreviewReplayKey] = useState(0);
  const [previewCombo, setPreviewCombo] = useState(1);
  const [previewAlphaStatus, setPreviewAlphaStatus] = useState<AlphaKeyStatus | null>(null);
  const [cardAlphaStatusById, setCardAlphaStatusById] = useState<Record<string, AlphaKeyStatus>>({});

  const [gifts, setGifts] = useState<GiftStudioItem[]>([]);
  const [loadingGifts, setLoadingGifts] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingGiftId, setEditingGiftId] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const [editingFadeId, setEditingFadeId] = useState<string | null>(null);
  const [fadeDraft, setFadeDraft] = useState<GiftFadeConfig & GiftStudioPlaybackConfig>({
    fadeEnabled: true,
    fadeTop: 12,
    fadeBottom: 12,
    fadeLeft: 12,
    fadeRight: 12,
    broadcastScope: 'room_only',
    bannerStyle: 'royal_gold',
    showOnGiftWall: true,
    comboWindowMs: 4000,
    removeBlackBg: true,
    lumaThreshold: DEFAULT_LUMA_THRESHOLD,
    lumaSoftness: DEFAULT_LUMA_SOFTNESS,
  });
  const [savingFadeId, setSavingFadeId] = useState<string | null>(null);

  useEffect(() => {
    if (!isStrictMaster78350001) return;
    setLoadingGifts(true);
    setListError(null);
    const unsub = subscribeToStudioGifts(
      (items) => {
        setGifts(items);
        setLoadingGifts(false);
      },
      (err) => {
        setListError(err?.message || 'Failed to load gifts from Firestore.');
        setLoadingGifts(false);
      }
    );
    return () => unsub();
  }, [isStrictMaster78350001]);

  useEffect(() => {
    setPreviewError(null);
    setPreviewAlphaStatus(null);
    setPreviewCombo(1);
  }, [animationUrl, mediaType, removeBlackBg]);

  useEffect(() => {
    setPreviewIconFailed(false);
  }, [iconUrl]);

  if (!isStrictMaster78350001) {
    return null;
  }

  const trimmedAnimUrl = animationUrl.trim();
  const trimmedIconUrl = iconUrl.trim();
  const animStartsHttps = trimmedAnimUrl.startsWith('https://');
  const animUrlValid = isValidHttpsUrl(trimmedAnimUrl);
  const iconUrlValid = !trimmedIconUrl || isValidHttpsUrl(trimmedIconUrl);
  const parsedPrice = Number(price);
  const priceValid = price.trim().length > 0 && Number.isFinite(parsedPrice) && parsedPrice > 0;
  const isVideoMedia = isGiftStudioVideoType(mediaType);

  const resetForm = () => {
    setEditingGiftId(null);
    setName('');
    setPrice('');
    setIconUrl('');
    setAnimationUrl('');
    setDurationMs('3500');
    setBroadcastScope('room_only');
    setBannerStyle('royal_gold');
    setShowOnGiftWall(true);
    setComboWindowMs('4000');
    setCategory('standard');
    setMediaType('mp4');
    setFadeEnabled(true);
    setFadeTop(12);
    setFadeBottom(12);
    setFadeLeft(12);
    setFadeRight(12);
    setRemoveBlackBg(true);
    setLumaThreshold(DEFAULT_LUMA_THRESHOLD);
    setLumaSoftness(DEFAULT_LUMA_SOFTNESS);
    setFormError(null);
    setPreviewError(null);
  };

  const handleStartEditGift = (item: GiftStudioItem) => {
    setEditingFadeId(null);
    setEditingGiftId(item.id);
    setName(item.name || '');
    setCategory(item.category || 'standard');
    setPrice(item.price > 0 ? String(item.price) : '');
    setMediaType(item.mediaType || 'mp4');
    setIconUrl(item.iconUrl || '');
    setAnimationUrl(item.animationUrl || '');
    setDurationMs(String(item.durationMs || 3500));
    setBroadcastScope(item.broadcastScope || 'room_only');
    setBannerStyle(item.bannerStyle || 'royal_gold');
    setShowOnGiftWall(item.showOnGiftWall !== false);
    setComboWindowMs(String(item.comboWindowMs || 4000));
    setFadeEnabled(Boolean(item.fadeEnabled));
    setFadeTop(item.fadeTop ?? 12);
    setFadeBottom(item.fadeBottom ?? 12);
    setFadeLeft(item.fadeLeft ?? 12);
    setFadeRight(item.fadeRight ?? 12);
    setRemoveBlackBg(
      typeof item.removeBlackBg === 'boolean'
        ? item.removeBlackBg
        : shouldDefaultRemoveBlackBg(item.mediaType)
    );
    setLumaThreshold(item.lumaThreshold ?? DEFAULT_LUMA_THRESHOLD);
    setLumaSoftness(item.lumaSoftness ?? DEFAULT_LUMA_SOFTNESS);
    setFormError(null);
    setPreviewError(null);
    setPreviewIconFailed(false);
    setPreviewReplayKey((prev) => prev + 1);
    soundEngine.playClick();
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSaveGift = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Gift name is required.');
      return;
    }
    if (!priceValid) {
      setFormError('Price in Diamonds is required and must be greater than 0.');
      return;
    }
    if (!iconUrlValid) {
      setFormError('Icon HTTPS URL must start with "https://".');
      return;
    }
    if (!animUrlValid) {
      setFormError('Animation HTTPS URL must start with "https://".');
      return;
    }

    const parsedDuration = Number(durationMs);
    const safeDuration =
      Number.isFinite(parsedDuration) && parsedDuration > 0
        ? Math.round(parsedDuration)
        : 3500;

    const parsedComboWindow = Number(comboWindowMs);
    const safeComboWindow =
      Number.isFinite(parsedComboWindow) && parsedComboWindow >= 1000
        ? Math.min(15000, Math.round(parsedComboWindow))
        : 4000;

    const payload = {
      name: name.trim(),
      category,
      price: Math.round(parsedPrice),
      mediaType,
      iconUrl: trimmedIconUrl,
      animationUrl: trimmedAnimUrl,
      durationMs: safeDuration,
      broadcastScope,
      bannerStyle,
      showOnGiftWall,
      comboWindowMs: safeComboWindow,
      fadeEnabled,
      fadeTop,
      fadeBottom,
      fadeLeft,
      fadeRight,
      removeBlackBg,
      lumaThreshold,
      lumaSoftness,
    };

    setIsSaving(true);
    try {
      if (editingGiftId) {
        await updateStudioGiftDoc(editingGiftId, payload);
        soundEngine.playClick();
        showToast?.(`Updated "${payload.name}" in Gift Add Studio.`, 'success');
      } else {
        await createStudioGiftDoc(payload);
        soundEngine.playClick();
        showToast?.(`Saved "${payload.name}" to Gift Add Studio.`, 'success');
      }
      resetForm();
    } catch (err: any) {
      const msg = err?.message || 'Could not save gift to Firestore.';
      setFormError(msg);
      showToast?.(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (item: GiftStudioItem) => {
    setTogglingId(item.id);
    try {
      await toggleStudioGiftActive(item.id, !item.isActive);
      soundEngine.playClick();
      showToast?.(
        `"${item.name}" is now ${!item.isActive ? 'Active' : 'Inactive'}.`,
        'success'
      );
    } catch (err: any) {
      showToast?.(err?.message || 'Failed to update gift status.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async (item: GiftStudioItem) => {
    setDeletingId(item.id);
    try {
      await deleteStudioGiftDoc(item.id);
      soundEngine.playClick();
      showToast?.(`Deleted "${item.name}".`, 'success');
      setConfirmDeleteId(null);
      if (editingFadeId === item.id) setEditingFadeId(null);
      if (editingGiftId === item.id) resetForm();
    } catch (err: any) {
      showToast?.(err?.message || 'Failed to delete gift.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleOpenFadeEditor = (item: GiftStudioItem) => {
    if (editingFadeId === item.id) {
      setEditingFadeId(null);
      return;
    }
    setEditingFadeId(item.id);
    setFadeDraft({
      fadeEnabled: item.fadeEnabled,
      fadeTop: item.fadeTop,
      fadeBottom: item.fadeBottom,
      fadeLeft: item.fadeLeft,
      fadeRight: item.fadeRight,
      broadcastScope: item.broadcastScope,
      bannerStyle: item.bannerStyle,
      showOnGiftWall: item.showOnGiftWall,
      comboWindowMs: item.comboWindowMs,
      removeBlackBg: item.removeBlackBg,
      lumaThreshold: item.lumaThreshold,
      lumaSoftness: item.lumaSoftness,
    });
  };

  const handleSaveFade = async (item: GiftStudioItem) => {
    setSavingFadeId(item.id);
    try {
      await Promise.all([
        updateStudioGiftFade(item.id, fadeDraft),
        updateStudioGiftSettings(item.id, {
          broadcastScope: fadeDraft.broadcastScope,
          bannerStyle: fadeDraft.bannerStyle,
          showOnGiftWall: fadeDraft.showOnGiftWall,
          comboWindowMs: fadeDraft.comboWindowMs,
        }),
      ]);
      soundEngine.playClick();
      showToast?.(`Updated settings & edge fade for "${item.name}".`, 'success');
      setEditingFadeId(null);
    } catch (err: any) {
      showToast?.(err?.message || 'Failed to update gift settings.', 'error');
    } finally {
      setSavingFadeId(null);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Header Banner — Royal Gold & Purple */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-[#2E1065] via-[#4C1D95] to-[#6D28D9] border border-amber-400/50 shadow-lg text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 via-yellow-500 to-amber-600 flex items-center justify-center shadow-md shrink-0">
              <Gift className="w-4 h-4 text-[#2E1065]" />
            </div>
            <div>
              <h3 className="text-sm font-black tracking-wide text-amber-200 flex items-center gap-1.5">
                <span>Gift Add Studio</span>
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              </h3>
              <p className="text-[11px] text-purple-100/90">
                URL-only gifts with 3-layer transparent playback (zero local media files)
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-black font-mono shrink-0">
            ID: 78350001
          </span>
        </div>
      </div>

      {/* Add / Edit Gift Form */}
      <form
        ref={formRef}
        onSubmit={handleSaveGift}
        className={`p-4 rounded-2xl bg-white border shadow-[0_4px_20px_rgba(76,29,149,0.08)] space-y-3.5 transition-colors ${
          editingGiftId ? 'border-amber-400 ring-2 ring-amber-200/70' : 'border-purple-200'
        }`}
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-purple-100">
          <span className="text-xs font-black text-[#2E1065] uppercase tracking-wider flex items-center gap-1.5">
            {editingGiftId ? (
              <>
                <Pencil className="w-3.5 h-3.5 text-amber-600" />
                <span>Edit Saved Gift</span>
              </>
            ) : (
              <>
                <PlusCircle className="w-3.5 h-3.5 text-amber-600" />
                <span>Add New URL Gift</span>
              </>
            )}
          </span>
          {editingGiftId ? (
            <button
              type="button"
              onClick={resetForm}
              className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
            >
              <X className="w-3 h-3" />
              <span>Cancel Edit</span>
            </button>
          ) : (
            <span className="text-[10px] font-semibold text-purple-700">
              Firestore <code className="font-mono">gifts</code>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Name */}
          <div className="space-y-1 sm:col-span-2">
            <label className="text-[11px] font-bold text-[#2E1065]">
              Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Royal Golden Dragon"
              maxLength={80}
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400"
            />
          </div>

          {/* Category */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#2E1065]">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as GiftStudioCategory)}
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400 cursor-pointer"
            >
              <option value="standard">standard</option>
              <option value="luxury">luxury</option>
              <option value="special">special</option>
              <option value="cp">cp</option>
              <option value="lucky">lucky</option>
            </select>
          </div>

          {/* Price in Diamonds */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
              <Gem className="w-3 h-3 text-amber-600" />
              <span>Price in Diamonds *</span>
            </label>
            <input
              type="number"
              required
              min={1}
              step={1}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="e.g. 500"
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400"
            />
          </div>

          {/* Media Type */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#2E1065]">
              Media Type
            </label>
            <select
              value={mediaType}
              onChange={(e) => {
                const nextType = e.target.value as GiftStudioMediaType;
                setMediaType(nextType);
                setRemoveBlackBg(shouldDefaultRemoveBlackBg(nextType));
                if (nextType === 'png') {
                  setFadeEnabled(false);
                } else if (mediaType === 'png') {
                  setFadeEnabled(true);
                }
              }}
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400 cursor-pointer"
            >
              <option value="mp4">mp4</option>
              <option value="webm">webm</option>
              <option value="gif">gif</option>
              <option value="webp">webp</option>
              <option value="png">png</option>
            </select>
          </div>

          {/* Duration ms */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
              <Clock className="w-3 h-3 text-purple-600" />
              <span>Duration (ms)</span>
            </label>
            <input
              type="number"
              min={500}
              step={100}
              value={durationMs}
              onChange={(e) => setDurationMs(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400"
            />
          </div>

          {/* Icon HTTPS URL */}
          <div className="space-y-1 sm:col-span-2">
            <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
              <ImageIcon className="w-3.5 h-3.5 text-purple-600" />
              <span>Icon HTTPS URL (for Gift Tray)</span>
            </label>
            <input
              type="url"
              value={iconUrl}
              onChange={(e) => setIconUrl(e.target.value)}
              placeholder="https://res.cloudinary.com/dovec16j/.../icon.png"
              className={`w-full px-3 py-2 rounded-xl bg-purple-50/40 border text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                trimmedIconUrl.length > 0 && !iconUrlValid
                  ? 'border-rose-400 focus:ring-rose-300'
                  : 'border-purple-200 focus:ring-amber-400/60 focus:border-purple-400'
              }`}
            />
            {trimmedIconUrl.length > 0 && !iconUrlValid && (
              <p className="text-[10.5px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>Icon URL must start with https://</span>
              </p>
            )}
          </div>

          {/* Animation HTTPS URL */}
          <div className="space-y-1 sm:col-span-2">
            <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
              <Link2 className="w-3.5 h-3.5 text-purple-600" />
              <span>Animation HTTPS URL *</span>
            </label>
            <input
              type="url"
              required
              value={animationUrl}
              onChange={(e) => setAnimationUrl(e.target.value)}
              placeholder="https://res.cloudinary.com/dovec16j/.../gift.mp4"
              className={`w-full px-3 py-2 rounded-xl bg-purple-50/40 border text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                trimmedAnimUrl.length > 0 && !animStartsHttps
                  ? 'border-rose-400 focus:ring-rose-300'
                  : 'border-purple-200 focus:ring-amber-400/60 focus:border-purple-400'
              }`}
            />
            {trimmedAnimUrl.length > 0 && !animStartsHttps && (
              <p className="text-[10.5px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>Animation URL must start with https://</span>
              </p>
            )}
          </div>

          {/* Banner Style */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
              <Crown className="w-3 h-3 text-amber-600" />
              <span>Banner Style</span>
            </label>
            <select
              value={bannerStyle}
              onChange={(e) => setBannerStyle(e.target.value as GiftBannerStyle)}
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400 cursor-pointer"
            >
              <option value="royal_gold">royal_gold</option>
              <option value="cp_neon">cp_neon</option>
              <option value="vip_crown">vip_crown</option>
            </select>
          </div>

          {/* Combo Window (ms) */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-purple-600" />
              <span>Combo Window (ms)</span>
            </label>
            <input
              type="number"
              min={1000}
              max={15000}
              step={500}
              value={comboWindowMs}
              onChange={(e) => setComboWindowMs(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400"
            />
          </div>

          {/* Broadcast Scope & Gift Wall Toggles */}
          <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50/60 border border-amber-200/80 cursor-pointer select-none">
              <span className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Also show in Global Chatroom</span>
              </span>
              <input
                type="checkbox"
                checked={broadcastScope === 'global_and_room'}
                onChange={(e) =>
                  setBroadcastScope(e.target.checked ? 'global_and_room' : 'room_only')
                }
                className="w-4 h-4 rounded accent-[#6D28D9] cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-purple-50/60 border border-purple-200/80 cursor-pointer select-none">
              <span className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                <span>Show on Gift Wall</span>
              </span>
              <input
                type="checkbox"
                checked={showOnGiftWall}
                onChange={(e) => setShowOnGiftWall(e.target.checked)}
                className="w-4 h-4 rounded accent-[#6D28D9] cursor-pointer shrink-0"
              />
            </label>
          </div>
        </div>

        {/* 4-Side Manual Edge Fade Controls */}
        <div className="p-3 rounded-xl bg-purple-50/50 border border-purple-200/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black text-[#2E1065] flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-purple-600" />
              <span>4-Side Edge Fade</span>
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#2E1065] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={fadeEnabled}
                onChange={(e) => setFadeEnabled(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-[#6D28D9] cursor-pointer"
              />
              <span>Enable 4-Side Fade</span>
            </label>
          </div>

          <div
            className={`grid grid-cols-2 gap-x-4 gap-y-2 transition-opacity ${
              fadeEnabled ? 'opacity-100' : 'opacity-45 pointer-events-none'
            }`}
          >
            {[
              { label: 'Top', value: fadeTop, setter: setFadeTop },
              { label: 'Bottom', value: fadeBottom, setter: setFadeBottom },
              { label: 'Left', value: fadeLeft, setter: setFadeLeft },
              { label: 'Right', value: fadeRight, setter: setFadeRight },
            ].map((edge) => (
              <div key={edge.label} className="space-y-1">
                <div className="flex items-center justify-between text-[10.5px] font-bold text-[#2E1065]">
                  <span>{edge.label}</span>
                  <span className="tabular-nums text-purple-700">{edge.value}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  step={1}
                  disabled={!fadeEnabled}
                  value={edge.value}
                  onChange={(e) => edge.setter(Number(e.target.value))}
                  aria-label={`${edge.label} edge fade percent`}
                  className="w-full h-1.5 accent-[#6D28D9] cursor-pointer"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Automatic Black / Solid Background Removal (Canvas Alpha-Key / Luma Matte) */}
        <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black text-[#2E1065] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Remove Black / Solid Background</span>
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#2E1065] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={removeBlackBg}
                onChange={(e) => setRemoveBlackBg(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-[#D97706] cursor-pointer"
              />
              <span>{removeBlackBg ? 'On' : 'Off'}</span>
            </label>
          </div>

          <div
            className={`grid grid-cols-2 gap-x-4 gap-y-2 transition-opacity ${
              removeBlackBg ? 'opacity-100' : 'opacity-45 pointer-events-none'
            }`}
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10.5px] font-bold text-[#2E1065]">
                <span>Softness</span>
                <span className="tabular-nums text-amber-700">{lumaSoftness}</span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={1}
                disabled={!removeBlackBg}
                value={lumaSoftness}
                onChange={(e) => setLumaSoftness(Number(e.target.value))}
                aria-label="Luma matte edge softness"
                className="w-full h-1.5 accent-[#D97706] cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10.5px] font-bold text-[#2E1065]">
                <span>Threshold</span>
                <span className="tabular-nums text-amber-700">{lumaThreshold}</span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                step={1}
                disabled={!removeBlackBg}
                value={lumaThreshold}
                onChange={(e) => setLumaThreshold(Number(e.target.value))}
                aria-label="Luma matte black threshold"
                className="w-full h-1.5 accent-[#D97706] cursor-pointer"
              />
            </div>
          </div>
          <p className="text-[10px] text-slate-600 leading-snug">
            Samples corner pixels on each frame to remove solid near-black backgrounds while keeping bright sparks and highlights crisp. Auto-enabled for GIF/MP4, off for PNG.
          </p>
        </div>

        {/* Live Preview Simulator (Read-Only 9:16 Chatroom) */}
        {(() => {
          const previewBannerFilter =
            bannerStyle === 'cp_neon'
              ? 'drop-shadow(0 5px 14px rgba(236,72,153,0.65))'
              : bannerStyle === 'vip_crown'
              ? 'drop-shadow(0 5px 16px rgba(250,204,21,0.72))'
              : 'drop-shadow(0 5px 14px rgba(0,0,0,0.7))';

          const safePreviewDiamonds =
            priceValid && parsedPrice > 0 ? Math.round(parsedPrice) : 0;

          return (
            <div className="p-3 rounded-2xl bg-purple-50/40 border border-purple-200/80 space-y-2">
              <ChatroomLivePreview
                title="Gift Preview"
                currentUser={currentUser}
                headerActions={
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewError(null);
                      setPreviewCombo((prev) => (prev >= 9 ? 1 : prev + 1));
                      setPreviewReplayKey((prev) => prev + 1);
                      soundEngine.playClick();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#4C1D95] to-[#D97706] hover:brightness-110 text-white text-[10px] font-black flex items-center gap-1 shadow-xs cursor-pointer transition"
                  >
                    <RotateCcw className="w-3 h-3 text-amber-200" />
                    <span>Test Combo / Replay</span>
                  </button>
                }
              >
                <div className="w-full h-full flex flex-col items-center justify-between pt-8 pb-7 px-1.5">
                  {/* Layer 1: Restored Ornate Royal Sender -> Receiver Banner */}
                  <div className="relative z-20 w-full aspect-[628/216] mx-auto select-none shrink-0">
                    <img
                      src="/assets/banners/gift_sender_receiver_banner.webp"
                      alt="Gift banner preview"
                      draggable={false}
                      style={{ filter: previewBannerFilter }}
                      className="pointer-events-none relative z-[1] w-full h-full object-contain"
                    />

                    {/* Left Sender Avatar */}
                    <div className="pointer-events-none absolute left-[12.50%] top-[49.31%] -translate-x-1/2 -translate-y-1/2 z-[5] w-[9.08%] aspect-square rounded-full overflow-hidden bg-[#1a142e] ring-1 ring-amber-300/35 flex items-center justify-center">
                      <img
                        src={currentUser?.avatar || DEFAULT_AVATAR_DATA_URI}
                        alt={currentUser?.name || 'Chatzo'}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    {/* Left Sender Name */}
                    <div className="pointer-events-none absolute left-[21.1%] top-[38.6%] z-[5] w-[17.6%] h-[13.8%] flex items-center overflow-hidden">
                      <span
                        className="w-full truncate font-extrabold text-[8px] leading-none text-amber-100"
                        style={{
                          textShadow: '0 1px 2px rgba(0,0,0,0.95)',
                        }}
                      >
                        {currentUser?.name || 'Chatzo'}
                      </span>
                    </div>

                    {/* Left Sender ID */}
                    <div className="pointer-events-none absolute left-[21.1%] top-[62.2%] z-[5] w-[17.6%] flex items-center overflow-hidden">
                      <span className="px-1 py-[0.5px] rounded bg-amber-500/20 border border-amber-300/40 text-amber-200 font-mono font-bold text-[5.5px] leading-none truncate">
                        ID 78350001
                      </span>
                    </div>

                    {/* Center Octagon Icon / Media */}
                    <div
                      className="pointer-events-none absolute left-[50.0%] top-[45.2%] -translate-x-1/2 -translate-y-1/2 z-[5] w-[13.4%] aspect-square flex items-center justify-center overflow-hidden bg-[#181214]"
                      style={{
                        clipPath:
                          'polygon(18% 0%, 82% 0%, 100% 18%, 100% 82%, 82% 100%, 18% 100%, 0% 82%, 0% 18%)',
                      }}
                    >
                      {trimmedIconUrl && iconUrlValid && !previewIconFailed ? (
                        <img
                          src={trimmedIconUrl}
                          alt={name.trim() || 'Gift'}
                          onError={() => setPreviewIconFailed(true)}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <Gift className="w-3.5 h-3.5 text-amber-300" />
                      )}
                    </div>

                    {/* Center Bottom Orange Pill Combo Counter */}
                    <div className="pointer-events-none absolute left-[50.0%] top-[73.8%] -translate-x-1/2 -translate-y-1/2 z-[6] w-[8.2%] h-[9.2%] flex items-center justify-center">
                      <span
                        className="font-black italic text-[7.5px] leading-none text-white tabular-nums"
                        style={{
                          textShadow: '0 1px 2px rgba(120,53,15,0.95)',
                        }}
                      >
                        x{previewCombo}
                      </span>
                    </div>

                    {/* Right Receiver Name */}
                    <div className="pointer-events-none absolute left-[62.6%] top-[42.2%] z-[5] w-[18.4%] h-[15.2%] flex items-center justify-end overflow-hidden text-right">
                      <span
                        className="w-full truncate font-extrabold text-[8px] leading-none text-sky-300"
                        style={{
                          textShadow: '0 1px 2px rgba(0,0,0,0.95)',
                        }}
                      >
                        Member
                      </span>
                    </div>

                    {/* Right Receiver Avatar */}
                    <div className="pointer-events-none absolute left-[87.50%] top-[49.07%] -translate-x-1/2 -translate-y-1/2 z-[5] w-[9.40%] aspect-square rounded-full overflow-hidden bg-[#161220] ring-1 ring-sky-300/35 flex items-center justify-center">
                      <img
                        src={DEFAULT_AVATAR_DATA_URI}
                        alt="Member"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>

                  {/* Layer 2: Center SVG Multiplied 4-Side Edge Fade Mask */}
                  <div className="relative z-10 flex-1 w-full flex items-center justify-center my-1.5 isolate">
                    {animUrlValid ? (
                      previewError ? (
                        <div className="px-3 py-2 rounded-xl bg-black/75 border border-amber-300/50 text-center space-y-1 max-w-[90%]">
                          <AlertCircle className="w-4 h-4 text-amber-400 mx-auto" />
                          <p className="text-[9.5px] font-semibold text-amber-100">
                            {previewError}
                          </p>
                        </div>
                      ) : (
                        <GiftFourSideFeatherMask
                          fadeEnabled={fadeEnabled}
                          fadeTop={fadeTop}
                          fadeBottom={fadeBottom}
                          fadeLeft={fadeLeft}
                          fadeRight={fadeRight}
                          className="w-full h-full"
                        >
                          <AlphaKeyGiftMedia
                            key={`${trimmedAnimUrl}-${previewReplayKey}-${removeBlackBg ? 'key' : 'raw'}`}
                            src={trimmedAnimUrl}
                            isVideo={isVideoMedia}
                            enabled={removeBlackBg}
                            threshold={lumaThreshold}
                            softness={lumaSoftness}
                            autoPlay
                            loop
                            muted
                            playsInline
                            alt={name.trim() || 'Gift preview'}
                            debugContext={`studio-preview:${name.trim() || 'gift'}`}
                            onAlphaKeyStatus={(st) => setPreviewAlphaStatus(st)}
                            onError={() =>
                              setPreviewError(
                                isVideoMedia
                                  ? 'Could not load video preview from this HTTPS URL.'
                                  : 'Could not load image preview from this HTTPS URL.'
                              )
                            }
                            className="h-full w-full"
                          />
                        </GiftFourSideFeatherMask>
                      )
                    ) : (
                      <div className="px-3 py-2.5 rounded-2xl bg-[#2E1065]/80 border border-amber-300/50 backdrop-blur-sm text-center space-y-1 max-w-[85%]">
                        <Sparkles className="w-4 h-4 text-amber-300 mx-auto" />
                        <p className="text-[9.5px] font-semibold text-purple-100">
                          Paste a valid <span className="font-mono text-amber-200">https://</span> Animation URL to preview on seats
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Layer 3: Bottom Gift Name & Diamond Price Pill */}
                  <div className="relative z-20 px-3 py-1 rounded-full bg-black/75 border border-amber-300/55 backdrop-blur-sm shadow-lg flex items-center gap-1.5 max-w-[92%]">
                    <span className="text-[9.5px] font-black text-white truncate">
                      {name.trim() || 'Gift Name'}
                    </span>
                    <span className="text-amber-300 text-[9px]">•</span>
                    <span className="text-[9.5px] font-black text-amber-300 tabular-nums shrink-0 flex items-center gap-0.5">
                      <Gem className="w-2.5 h-2.5" />
                      {safePreviewDiamonds.toLocaleString()} Diamonds
                    </span>
                  </div>
                </div>
              </ChatroomLivePreview>

              <div className="flex items-center justify-center gap-2 text-[10px] font-bold text-purple-700">
                {isVideoMedia ? (
                  <Video className="w-3 h-3" />
                ) : (
                  <ImageIcon className="w-3 h-3" />
                )}
                <span>
                  {mediaType.toUpperCase()}
                  {fadeEnabled
                    ? ` • Fade T${fadeTop} B${fadeBottom} L${fadeLeft} R${fadeRight}`
                    : ' • Fade Off'}
                  {animUrlValid && (
                    <span className="text-emerald-700 ml-1.5 inline-flex items-center gap-0.5">
                      <CheckCircle2 className="w-3 h-3" />
                      Ready
                    </span>
                  )}
                </span>
              </div>

              {removeBlackBg &&
                (previewAlphaStatus === 'cors_blocked' || previewAlphaStatus === 'decode_error') && (
                  <div className="flex items-center justify-center">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-black">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      <span>Needs SVGA / Alpha WebM</span>
                    </span>
                  </div>
                )}
            </div>
          );
        })()}

        {formError && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={isSaving || !name.trim() || !priceValid || !iconUrlValid || !animUrlValid}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#D97706] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black tracking-wide shadow-md flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{editingGiftId ? 'Updating...' : 'Saving...'}</span>
              </>
            ) : editingGiftId ? (
              <>
                <Pencil className="w-4 h-4 text-amber-200" />
                <span>Update Gift</span>
              </>
            ) : (
              <>
                <Gift className="w-4 h-4 text-amber-200" />
                <span>Save Gift</span>
              </>
            )}
          </button>
          {editingGiftId && (
            <button
              type="button"
              disabled={isSaving}
              onClick={resetForm}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Management Grid */}
      <div className="p-4 rounded-2xl bg-white border border-purple-200 shadow-[0_4px_20px_rgba(76,29,149,0.08)] space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-purple-100">
          <span className="text-xs font-black text-[#2E1065] uppercase tracking-wider">
            Saved Gifts ({gifts.length})
          </span>
          <span className="text-[10px] font-semibold text-amber-700">
            Live Firestore Sync
          </span>
        </div>

        {loadingGifts ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs font-semibold text-purple-700">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading gifts...</span>
          </div>
        ) : listError ? (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{listError}</span>
          </div>
        ) : gifts.length === 0 ? (
          <div className="py-8 text-center space-y-1.5 rounded-xl border border-dashed border-purple-200 bg-purple-50/30">
            <Gift className="w-6 h-6 text-purple-400 mx-auto" />
            <p className="text-xs font-bold text-[#2E1065]">No URL gifts saved yet</p>
            <p className="text-[11px] text-slate-500">
              Add your first HTTPS gift above to populate the voice room gift tray.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {gifts.map((item) => {
              const isConfirming = confirmDeleteId === item.id;
              const isEditingFade = editingFadeId === item.id;
              const previewSrc = item.iconUrl || item.animationUrl;
              const thumbIsVideo =
                !item.iconUrl && isGiftStudioVideoType(item.mediaType);
              const animIsVideo = isGiftStudioVideoType(item.mediaType);

              const isEditingGift = editingGiftId === item.id;
              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl border flex flex-col gap-2.5 transition ${
                    isEditingGift
                      ? 'border-amber-400 bg-amber-50/40 ring-2 ring-amber-200/70'
                      : 'border-purple-100 bg-purple-50/20'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-100 border border-amber-300/40 shrink-0 flex items-center justify-center">
                      <AlphaKeyGiftMedia
                        src={previewSrc}
                        isVideo={thumbIsVideo}
                        enabled={item.removeBlackBg}
                        threshold={item.lumaThreshold}
                        softness={item.lumaSoftness}
                        thumbnailMode
                        fallbackIconUrl={
                          item.iconUrl && item.iconUrl !== previewSrc ? item.iconUrl : undefined
                        }
                        alt={item.name}
                        debugContext={`studio-card:${item.name}`}
                        onAlphaKeyStatus={(st) =>
                          setCardAlphaStatusById((prev) =>
                            prev[item.id] === st ? prev : { ...prev, [item.id]: st }
                          )
                        }
                        className="w-full h-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs font-black text-[#2E1065] truncate">
                        {item.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
                        <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 uppercase">
                          {item.category}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 uppercase">
                          {item.mediaType}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 flex items-center gap-0.5 tabular-nums">
                          <Gem className="w-2.5 h-2.5" />
                          {item.price.toLocaleString()}
                        </span>
                        {item.broadcastScope === 'global_and_room' && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 uppercase">
                            GLOBAL
                          </span>
                        )}
                        {item.showOnGiftWall && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 uppercase">
                            WALL
                          </span>
                        )}
                        {item.removeBlackBg &&
                          (cardAlphaStatusById[item.id] === 'cors_blocked' ||
                            cardAlphaStatusById[item.id] === 'decode_error') && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900">
                              Needs SVGA / Alpha WebM
                            </span>
                          )}
                      </div>
                      <p className="text-[9.5px] font-semibold text-purple-700/80 tabular-nums truncate">
                        {item.bannerStyle} • {item.comboWindowMs}ms •{' '}
                        {item.fadeEnabled
                          ? `Fade T${item.fadeTop}/B${item.fadeBottom}/L${item.fadeLeft}/R${item.fadeRight}`
                          : 'Fade Off'}
                      </p>
                    </div>
                  </div>

                  {isEditingFade && (
                    <div className="p-2.5 rounded-xl bg-white border border-purple-200 space-y-2">
                      <div className="grid grid-cols-2 gap-2 pb-2 border-b border-purple-100">
                        <div className="space-y-0.5">
                          <label className="text-[9.5px] font-bold text-[#2E1065]">
                            Banner Style
                          </label>
                          <select
                            value={fadeDraft.bannerStyle}
                            onChange={(e) =>
                              setFadeDraft((prev) => ({
                                ...prev,
                                bannerStyle: e.target.value as GiftBannerStyle,
                              }))
                            }
                            className="w-full px-2 py-1 rounded-lg bg-purple-50/60 border border-purple-200 text-[10px] text-slate-900 cursor-pointer"
                          >
                            <option value="royal_gold">royal_gold</option>
                            <option value="cp_neon">cp_neon</option>
                            <option value="vip_crown">vip_crown</option>
                          </select>
                        </div>
                        <div className="space-y-0.5">
                          <label className="text-[9.5px] font-bold text-[#2E1065]">
                            Combo (ms)
                          </label>
                          <input
                            type="number"
                            min={1000}
                            max={15000}
                            step={500}
                            value={fadeDraft.comboWindowMs}
                            onChange={(e) =>
                              setFadeDraft((prev) => ({
                                ...prev,
                                comboWindowMs: Number(e.target.value) || 4000,
                              }))
                            }
                            className="w-full px-2 py-1 rounded-lg bg-purple-50/60 border border-purple-200 text-[10px] text-slate-900 tabular-nums"
                          />
                        </div>
                        <label className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#2E1065] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={fadeDraft.broadcastScope === 'global_and_room'}
                            onChange={(e) =>
                              setFadeDraft((prev) => ({
                                ...prev,
                                broadcastScope: e.target.checked
                                  ? 'global_and_room'
                                  : 'room_only',
                              }))
                            }
                            className="w-3.5 h-3.5 rounded accent-[#6D28D9] cursor-pointer"
                          />
                          <span>Global Ticker</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#2E1065] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={fadeDraft.showOnGiftWall}
                            onChange={(e) =>
                              setFadeDraft((prev) => ({
                                ...prev,
                                showOnGiftWall: e.target.checked,
                              }))
                            }
                            className="w-3.5 h-3.5 rounded accent-[#6D28D9] cursor-pointer"
                          />
                          <span>Gift Wall</span>
                        </label>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-[#2E1065] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={fadeDraft.fadeEnabled}
                            onChange={(e) =>
                              setFadeDraft((prev) => ({
                                ...prev,
                                fadeEnabled: e.target.checked,
                              }))
                            }
                            className="w-3.5 h-3.5 rounded accent-[#6D28D9] cursor-pointer"
                          />
                          <span>Enable 4-Side Fade</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setEditingFadeId(null)}
                          className="text-[10px] font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                        >
                          Close
                        </button>
                      </div>

                      {item.animationUrl && (
                        <div className="relative h-28 w-full rounded-lg overflow-hidden bg-gradient-to-br from-[#1E1038] via-[#2E1065] to-[#110822] flex items-center justify-center">
                          <GiftFourSideFeatherMask
                            fadeEnabled={fadeDraft.fadeEnabled}
                            fadeTop={fadeDraft.fadeTop}
                            fadeBottom={fadeDraft.fadeBottom}
                            fadeLeft={fadeDraft.fadeLeft}
                            fadeRight={fadeDraft.fadeRight}
                            className="w-full h-full"
                          >
                            {animIsVideo ? (
                              <video
                                src={item.animationUrl}
                                autoPlay
                                loop
                                muted
                                playsInline
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <img
                                src={item.animationUrl}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </GiftFourSideFeatherMask>
                        </div>
                      )}

                      <div
                        className={`grid grid-cols-2 gap-x-3 gap-y-1.5 transition-opacity ${
                          fadeDraft.fadeEnabled
                            ? 'opacity-100'
                            : 'opacity-45 pointer-events-none'
                        }`}
                      >
                        {(
                          [
                            ['Top', 'fadeTop'],
                            ['Bottom', 'fadeBottom'],
                            ['Left', 'fadeLeft'],
                            ['Right', 'fadeRight'],
                          ] as const
                        ).map(([label, key]) => (
                          <div key={key} className="space-y-0.5">
                            <div className="flex items-center justify-between text-[10px] font-bold text-[#2E1065]">
                              <span>{label}</span>
                              <span className="tabular-nums text-purple-700">
                                {fadeDraft[key]}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={45}
                              step={1}
                              disabled={!fadeDraft.fadeEnabled}
                              value={fadeDraft[key]}
                              onChange={(e) =>
                                setFadeDraft((prev) => ({
                                  ...prev,
                                  [key]: Number(e.target.value),
                                }))
                              }
                              className="w-full h-1.5 accent-[#6D28D9] cursor-pointer"
                            />
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        disabled={savingFadeId === item.id}
                        onClick={() => handleSaveFade(item)}
                        className="w-full py-1.5 rounded-lg bg-gradient-to-r from-[#4C1D95] to-[#D97706] hover:brightness-110 disabled:opacity-50 text-white text-[10.5px] font-black flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {savingFadeId === item.id ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Saving...</span>
                          </>
                        ) : (
                          <span>Save Fade</span>
                        )}
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-purple-100">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.isActive}
                        aria-label={`Toggle ${item.name} active state`}
                        disabled={togglingId === item.id}
                        onClick={() => handleToggleActive(item)}
                        className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
                          item.isActive
                            ? 'bg-gradient-to-r from-[#6D28D9] to-[#D97706]'
                            : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                            item.isActive ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <span className={`text-[10px] font-bold ${item.isActive ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {item.isActive ? 'Active' : 'Off'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      <button
                        type="button"
                        onClick={() => handleStartEditGift(item)}
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer transition ${
                          isEditingGift
                            ? 'border-amber-500 bg-amber-500 text-white'
                            : 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800'
                        }`}
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenFadeEditor(item)}
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer transition ${
                          isEditingFade
                            ? 'border-purple-400 bg-purple-600 text-white'
                            : 'border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800'
                        }`}
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        <span>Fade</span>
                      </button>

                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => handleConfirmDelete(item)}
                            className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black cursor-pointer disabled:opacity-50"
                          >
                            {deletingId === item.id ? 'Deleting...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="px-2 py-0.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
