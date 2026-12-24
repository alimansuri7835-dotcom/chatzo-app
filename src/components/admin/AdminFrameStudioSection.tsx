import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Frame as FrameIcon,
  Gem,
  Link2,
  Loader2,
  PlusCircle,
  Sparkles,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import { User } from '../../types';
import {
  FRAME_NAME_OFFSET_DEFAULT,
  FRAME_NAME_OFFSET_MAX,
  FRAME_NAME_OFFSET_MIN,
  FRAME_SCALE_DEFAULT,
  FRAME_SCALE_MAX,
  FRAME_SCALE_MIN,
  FrameStudioCategory,
  FrameStudioItem,
  FrameStudioMediaType,
  clampFrameNameOffset,
  clampFrameScale,
  createFrameDoc,
  deleteFrameDoc,
  detectFrameStudioMediaType,
  isFrameAnimatedType,
  isFrameVideoType,
  isValidHttpsUrl,
  subscribeToFrames,
  toggleFrameActive,
} from '../../services/frameStudioService';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import { AssignFrameModal } from './AssignFrameModal';
import { ChatroomLivePreview } from './ChatroomLivePreview';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { soundEngine } from '../../utils/soundEffects';

interface AdminFrameStudioSectionProps {
  currentUser: User | null | undefined;
  showToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminFrameStudioSection: React.FC<AdminFrameStudioSectionProps> = ({
  currentUser,
  showToast,
}) => {
  // Strict access guard: strictly visible ONLY when currentUserId === "78350001"
  const isStrictMaster78350001 = String(currentUser?.uniqueId || '').trim() === '78350001';

  const [name, setName] = useState('');
  const [category, setCategory] = useState<FrameStudioCategory>('vip');
  const [price, setPrice] = useState('0');
  const [mediaType, setMediaType] = useState<FrameStudioMediaType>('png');
  const [url, setUrl] = useState('');
  const [durationDays, setDurationDays] = useState('30');
  const [maskInnerPct, setMaskInnerPct] = useState<number>(33);
  const [maskOuterPct, setMaskOuterPct] = useState<number>(74);
  const [removeBlackBgFallback, setRemoveBlackBgFallback] = useState<boolean>(false);
  const [frameScale, setFrameScale] = useState<number>(FRAME_SCALE_DEFAULT);
  const [showNameOverlay, setShowNameOverlay] = useState<boolean>(true);
  const [nameOffsetX, setNameOffsetX] = useState<number>(FRAME_NAME_OFFSET_DEFAULT);
  const [nameOffsetY, setNameOffsetY] = useState<number>(FRAME_NAME_OFFSET_DEFAULT);

  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [frames, setFrames] = useState<FrameStudioItem[]>([]);
  const [loadingFrames, setLoadingFrames] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [assignModalFrame, setAssignModalFrame] = useState<FrameStudioItem | null>(null);

  useEffect(() => {
    if (!isStrictMaster78350001) return;
    setLoadingFrames(true);
    setListError(null);
    const unsub = subscribeToFrames(
      (items) => {
        setFrames(items);
        setLoadingFrames(false);
      },
      (err) => {
        setListError(err?.message || 'Failed to load frames from Firestore.');
        setLoadingFrames(false);
      }
    );
    return () => unsub();
  }, [isStrictMaster78350001]);

  if (!isStrictMaster78350001) {
    return null;
  }

  const trimmedUrl = url.trim();
  const hasHttpsPrefix = trimmedUrl.startsWith('https://');
  const urlIsValid = isValidHttpsUrl(trimmedUrl);
  const effectiveMediaType = detectFrameStudioMediaType(trimmedUrl, mediaType);
  const isVideoMedia = isFrameVideoType(effectiveMediaType);
  const isAnimatedMedia = isFrameAnimatedType(effectiveMediaType);
  const safeScale = clampFrameScale(frameScale);
  const safeNameOffsetX = clampFrameNameOffset(nameOffsetX);
  const safeNameOffsetY = clampFrameNameOffset(nameOffsetY);

  const handleUrlChange = (nextUrl: string) => {
    setUrl(nextUrl);
    const trimmed = nextUrl.trim();
    if (!trimmed) return;
    const detected = detectFrameStudioMediaType(trimmed, mediaType);
    if (detected !== mediaType) {
      setMediaType(detected);
      // Preserve real alpha transparency by default for .webp/.apng/.gif/.svga/.png.
      // Only enable luma/alpha-key removal automatically for video URLs (.mp4/.webm).
      setRemoveBlackBgFallback(isFrameVideoType(detected));
    }
  };

  const handleMediaTypeChange = (nextType: FrameStudioMediaType) => {
    setMediaType(nextType);
    setRemoveBlackBgFallback(isFrameVideoType(nextType));
  };

  const handleSaveFrame = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Please enter a name for this frame.');
      return;
    }
    if (!urlIsValid) {
      setFormError('Frame HTTPS URL must start with "https://" and be a valid URL.');
      return;
    }

    const parsedPrice = Number(price);
    const safePrice =
      Number.isFinite(parsedPrice) && parsedPrice >= 0 ? Math.round(parsedPrice) : 0;

    const parsedDuration = Number(durationDays);
    const safeDuration =
      Number.isFinite(parsedDuration) && parsedDuration > 0
        ? Math.round(parsedDuration)
        : 30;

    setIsSaving(true);
    try {
      await createFrameDoc({
        name: name.trim(),
        category,
        price: safePrice,
        mediaType: effectiveMediaType,
        url: trimmedUrl,
        durationDays: safeDuration,
        maskInnerPct,
        maskOuterPct,
        useVideoBlend: removeBlackBgFallback,
        removeBlackBgFallback,
        frameScale: safeScale,
        showNameOverlay,
        nameOffsetX: safeNameOffsetX,
        nameOffsetY: safeNameOffsetY,
      });
      soundEngine.playClick();
      showToast?.(`Saved "${name.trim()}" to Frame Studio.`, 'success');
      setName('');
      setPrice('0');
      setUrl('');
      setDurationDays('30');
      setCategory('vip');
      setMediaType('png');
      setMaskInnerPct(33);
      setMaskOuterPct(74);
      setRemoveBlackBgFallback(false);
      setFrameScale(FRAME_SCALE_DEFAULT);
      setShowNameOverlay(true);
      setNameOffsetX(FRAME_NAME_OFFSET_DEFAULT);
      setNameOffsetY(FRAME_NAME_OFFSET_DEFAULT);
    } catch (err: any) {
      const msg = err?.message || 'Could not save frame to Firestore.';
      setFormError(msg);
      showToast?.(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (item: FrameStudioItem) => {
    setTogglingId(item.id);
    try {
      await toggleFrameActive(item.id, !item.isActive);
      soundEngine.playClick();
      showToast?.(
        `"${item.name}" is now ${!item.isActive ? 'Active' : 'Inactive'}.`,
        'success'
      );
    } catch (err: any) {
      showToast?.(err?.message || 'Failed to update frame status.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async (item: FrameStudioItem) => {
    setDeletingId(item.id);
    try {
      await deleteFrameDoc(item.id);
      soundEngine.playClick();
      showToast?.(`Deleted "${item.name}".`, 'success');
      setConfirmDeleteId(null);
    } catch (err: any) {
      showToast?.(err?.message || 'Failed to delete frame.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const previewAvatarSrc = currentUser?.avatar || DEFAULT_AVATAR_DATA_URI;

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Header Banner — Royal Gold & Purple */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-[#2E1065] via-[#4C1D95] to-[#6D28D9] border border-amber-400/50 shadow-lg text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-300 via-yellow-500 to-amber-600 flex items-center justify-center shadow-md shrink-0">
              <FrameIcon className="w-4 h-4 text-[#2E1065]" />
            </div>
            <div>
              <h3 className="text-sm font-black tracking-wide text-amber-200 flex items-center gap-1.5">
                <span>Frame Studio</span>
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              </h3>
              <p className="text-[11px] text-purple-100/90">
                URL-only avatar frames with live ring-mask tuning (zero local media)
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-black font-mono shrink-0">
            ID: 78350001
          </span>
        </div>
      </div>

      {/* Add Frame Form */}
      <form
        onSubmit={handleSaveFrame}
        className="p-4 rounded-2xl bg-white border border-purple-200 shadow-[0_4px_20px_rgba(76,29,149,0.08)] space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-purple-100">
          <span className="text-xs font-black text-[#2E1065] uppercase tracking-wider flex items-center gap-1.5">
            <PlusCircle className="w-3.5 h-3.5 text-amber-600" />
            <span>Add New Frame</span>
          </span>
          <span className="text-[10px] font-semibold text-purple-700">
            Firestore <code className="font-mono">frames</code>
          </span>
        </div>

        {/* Live Seat Preview Simulator (Read-Only 9:16 Chatroom — Seat NO.1 + Corner Zoom) */}
        {(() => {
          const draftStudioFrame = urlIsValid
            ? {
                url: trimmedUrl,
                mediaType: effectiveMediaType,
                maskInnerPct,
                maskOuterPct,
                useVideoBlend: removeBlackBgFallback,
                removeBlackBgFallback,
                frameScale: safeScale,
                showNameOverlay,
                nameOffsetX: safeNameOffsetX,
                nameOffsetY: safeNameOffsetY,
                name: name.trim() || 'Frame Preview',
              }
            : null;

          return (
            <div className="p-3 rounded-2xl bg-purple-50/40 border border-purple-200/80 space-y-2">
              <ChatroomLivePreview
                title="Frame Preview"
                currentUser={currentUser}
                seatOneFrame={draftStudioFrame}
                showCornerZoomedFrame={Boolean(draftStudioFrame)}
              />
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-bold text-purple-700">
                {urlIsValid ? (
                  <>
                    <span className="text-emerald-700 inline-flex items-center gap-0.5">
                      <CheckCircle2 className="w-3 h-3" />
                      {effectiveMediaType.toUpperCase()}
                    </span>
                    <span>•</span>
                    <span className="tabular-nums">
                      {safeScale.toFixed(2)}x
                    </span>
                    <span>•</span>
                    <span className="tabular-nums">
                      {isVideoMedia
                        ? `Seat NO.1 • Inner ${maskInnerPct}% • Outer ${maskOuterPct}% • ${
                            removeBlackBgFallback ? 'Luma/Alpha-Key ON' : 'Native Alpha'
                          }`
                        : isAnimatedMedia
                        ? `Seat NO.1 • ${
                            removeBlackBgFallback ? 'Luma/Alpha-Key Fallback ON' : 'True Alpha Preserved'
                          }`
                        : 'Seat NO.1 • Static PNG outer radial fade (82% → 100%)'}
                    </span>
                  </>
                ) : (
                  <span className="text-slate-600 font-medium">
                    Paste a direct <span className="font-mono text-purple-800">https://</span> frame URL below to preview it on Seat NO.1 and the corner zoom badge.
                  </span>
                )}
              </div>
            </div>
          );
        })()}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Name */}
          <div className="space-y-1 sm:col-span-2">
            <label className="text-[11px] font-bold text-[#2E1065]">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Royal Sovereign Ring"
              maxLength={120}
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400"
            />
          </div>

          {/* Category */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#2E1065]">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as FrameStudioCategory)}
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400 cursor-pointer"
            >
              <option value="vip">vip</option>
              <option value="cp">cp</option>
              <option value="role">role</option>
              <option value="event">event</option>
              <option value="store">store</option>
            </select>
          </div>

          {/* Price in Diamonds */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
              <Gem className="w-3 h-3 text-amber-600" />
              <span>Price in Diamonds</span>
            </label>
            <input
              type="number"
              min={0}
              step={1}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400"
            />
          </div>

          {/* Media Type */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#2E1065]">Media Type</label>
            <select
              value={mediaType}
              onChange={(e) => handleMediaTypeChange(e.target.value as FrameStudioMediaType)}
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400 cursor-pointer"
            >
              <option value="png">png (Static)</option>
              <option value="webp">webp (Animated)</option>
              <option value="apng">apng (Animated)</option>
              <option value="gif">gif (Animated)</option>
              <option value="mp4">mp4 (Video)</option>
              <option value="webm">webm (Video)</option>
              <option value="svga">svga (Vector Anim)</option>
            </select>
          </div>

          {/* Duration days */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
              <Clock className="w-3 h-3 text-purple-600" />
              <span>Duration (days)</span>
            </label>
            <input
              type="number"
              min={1}
              step={1}
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400"
            />
          </div>

          {/* Frame HTTPS URL */}
          <div className="space-y-1 sm:col-span-2">
            <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
              <Link2 className="w-3.5 h-3.5 text-purple-600" />
              <span>Frame HTTPS URL</span>
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="https://res.cloudinary.com/dovec16j/.../frame.webp"
              className={`w-full px-3 py-2 rounded-xl bg-purple-50/40 border text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                trimmedUrl.length > 0 && !hasHttpsPrefix
                  ? 'border-rose-400 focus:ring-rose-300'
                  : 'border-purple-200 focus:ring-amber-400/60 focus:border-purple-400'
              }`}
            />
            {trimmedUrl.length > 0 && !hasHttpsPrefix && (
              <p className="text-[10.5px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>Frame URL must start with https://</span>
              </p>
            )}
          </div>

          {/* Inner Cut % slider */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#2E1065]">
              <span>Inner Cut %</span>
              <span className="tabular-nums text-purple-700">{maskInnerPct}%</span>
            </div>
            <input
              type="range"
              min={15}
              max={55}
              value={maskInnerPct}
              onChange={(e) => setMaskInnerPct(Number(e.target.value))}
              className="w-full accent-[#6D28D9] cursor-pointer"
            />
          </div>

          {/* Outer Cut % slider */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#2E1065]">
              <span>Outer Cut %</span>
              <span className="tabular-nums text-amber-700">{maskOuterPct}%</span>
            </div>
            <input
              type="range"
              min={55}
              max={100}
              value={maskOuterPct}
              onChange={(e) => setMaskOuterPct(Number(e.target.value))}
              className="w-full accent-[#D97706] cursor-pointer"
            />
          </div>

          {/* Frame Resize / Scale Control (0.6x–1.6x, transforms frame layer only) */}
          <div className="sm:col-span-2 p-2.5 rounded-xl bg-purple-50/50 border border-purple-200/80 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#2E1065]">
              <span>Frame Scale (Seat &amp; Preview)</span>
              <div className="flex items-center gap-1.5">
                <span className="tabular-nums text-purple-800">{safeScale.toFixed(2)}x</span>
                <button
                  type="button"
                  onClick={() => setFrameScale(FRAME_SCALE_DEFAULT)}
                  disabled={safeScale === FRAME_SCALE_DEFAULT}
                  className="px-1.5 py-0.5 rounded-md bg-white border border-purple-200 text-[10px] font-bold text-purple-700 hover:bg-purple-100 disabled:opacity-40 inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
            <input
              type="range"
              min={FRAME_SCALE_MIN}
              max={FRAME_SCALE_MAX}
              step={0.02}
              value={safeScale}
              onChange={(e) => setFrameScale(clampFrameScale(Number(e.target.value)))}
              className="w-full accent-[#6D28D9] cursor-pointer"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {[0.8, 1.0, 1.2, 1.4, 1.6].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setFrameScale(preset)}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums border transition cursor-pointer ${
                    Math.abs(safeScale - preset) < 0.01
                      ? 'bg-[#4C1D95] text-amber-200 border-[#4C1D95]'
                      : 'bg-white text-purple-800 border-purple-200 hover:border-amber-400'
                  }`}
                >
                  {preset.toFixed(1)}x
                </button>
              ))}
            </div>
          </div>

          {/* Purple Ribbon Name Overlay Controls (synced with frame scale) */}
          <div className="sm:col-span-2 p-2.5 rounded-xl bg-purple-50/50 border border-purple-200/80 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#2E1065]">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showNameOverlay}
                  onChange={(e) => setShowNameOverlay(e.target.checked)}
                  className="w-4 h-4 accent-[#6D28D9] rounded cursor-pointer shrink-0"
                />
                <span>Name Ribbon Badge (bottom-[15%])</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setNameOffsetX(FRAME_NAME_OFFSET_DEFAULT);
                  setNameOffsetY(FRAME_NAME_OFFSET_DEFAULT);
                }}
                disabled={
                  safeNameOffsetX === FRAME_NAME_OFFSET_DEFAULT &&
                  safeNameOffsetY === FRAME_NAME_OFFSET_DEFAULT
                }
                className="px-1.5 py-0.5 rounded-md bg-white border border-purple-200 text-[10px] font-bold text-purple-700 hover:bg-purple-100 disabled:opacity-40 inline-flex items-center gap-0.5 cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Reset</span>
              </button>
            </div>

            {showNameOverlay && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10.5px] font-bold text-[#2E1065]">
                    <span>Ribbon Y Offset</span>
                    <span className="tabular-nums text-purple-700">
                      {safeNameOffsetY > 0 ? `+${safeNameOffsetY}%` : `${safeNameOffsetY}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={FRAME_NAME_OFFSET_MIN}
                    max={FRAME_NAME_OFFSET_MAX}
                    step={1}
                    value={safeNameOffsetY}
                    onChange={(e) => setNameOffsetY(clampFrameNameOffset(Number(e.target.value)))}
                    className="w-full accent-[#6D28D9] cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10.5px] font-bold text-[#2E1065]">
                    <span>Ribbon X Offset</span>
                    <span className="tabular-nums text-amber-700">
                      {safeNameOffsetX > 0 ? `+${safeNameOffsetX}%` : `${safeNameOffsetX}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={FRAME_NAME_OFFSET_MIN}
                    max={FRAME_NAME_OFFSET_MAX}
                    step={1}
                    value={safeNameOffsetX}
                    onChange={(e) => setNameOffsetX(clampFrameNameOffset(Number(e.target.value)))}
                    className="w-full accent-[#D97706] cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Toggleable Luma / Alpha-Key Fallback */}
          <label className="sm:col-span-2 flex items-start gap-2 p-2.5 rounded-xl bg-purple-50/50 border border-purple-200/80 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={removeBlackBgFallback}
              onChange={(e) => setRemoveBlackBgFallback(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-[#6D28D9] rounded cursor-pointer shrink-0"
            />
            <span className="space-y-0.5">
              <span className="block text-[11px] font-bold text-[#2E1065]">
                Remove Black BG (Luma / Alpha-Key Fallback)
              </span>
              <span className="block text-[10px] font-medium text-slate-600">
                Off by default for .webp / .apng / .gif / .svga to preserve real alpha transparency. Enable only for black-background URLs.
              </span>
            </span>
          </label>
        </div>

        {formError && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSaving || !name.trim() || !urlIsValid}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#D97706] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black tracking-wide shadow-md flex items-center justify-center gap-2 transition cursor-pointer"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <FrameIcon className="w-4 h-4 text-amber-200" />
              <span>Save Frame</span>
            </>
          )}
        </button>
      </form>

      {/* Management Grid */}
      <div className="p-4 rounded-2xl bg-white border border-purple-200 shadow-[0_4px_20px_rgba(76,29,149,0.08)] space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-purple-100">
          <span className="text-xs font-black text-[#2E1065] uppercase tracking-wider">
            Saved Frames ({frames.length})
          </span>
          <span className="text-[10px] font-semibold text-amber-700">
            Live Firestore Sync
          </span>
        </div>

        {loadingFrames ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs font-semibold text-purple-700">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading frames...</span>
          </div>
        ) : listError ? (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{listError}</span>
          </div>
        ) : frames.length === 0 ? (
          <div className="py-8 text-center space-y-1.5 rounded-xl border border-dashed border-purple-200 bg-purple-50/30">
            <FrameIcon className="w-6 h-6 text-purple-400 mx-auto" />
            <p className="text-xs font-bold text-[#2E1065]">No frames saved yet</p>
            <p className="text-[11px] text-slate-500">
              Add your first HTTPS frame above to use across seats, profiles, and leaderboards.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {frames.map((item) => {
              const isConfirming = confirmDeleteId === item.id;
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-purple-100 bg-purple-50/20 flex flex-col gap-2.5"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-16 rounded-xl bg-transparent border border-amber-300/40 flex items-center justify-center shrink-0 overflow-visible">
                      <AvatarWithFrame
                        avatarUrl={previewAvatarSrc}
                        name={item.name}
                        size="sm"
                        studioFrame={{
                          ...item,
                          showNameOverlay: item.showNameOverlay !== false,
                        }}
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
                      </div>
                    </div>
                  </div>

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

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setAssignModalFrame(item);
                        }}
                        className="px-2 py-0.5 rounded-lg border border-amber-300 bg-gradient-to-r from-[#4C1D95] to-[#D97706] hover:brightness-110 text-white text-[10px] font-black flex items-center gap-1 cursor-pointer shadow-xs"
                      >
                        <Send className="w-2.5 h-2.5 text-amber-200" />
                        <span>Send</span>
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

      {/* Assign / Send Frame Modal */}
      <AssignFrameModal
        frame={assignModalFrame}
        onClose={() => setAssignModalFrame(null)}
        showToast={showToast}
      />
    </div>
  );
};
