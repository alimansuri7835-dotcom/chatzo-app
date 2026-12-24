import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clapperboard,
  Clock,
  Gem,
  Image as ImageIcon,
  Link2,
  Loader2,
  PlusCircle,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Video,
  AlertCircle,
} from 'lucide-react';
import { User } from '../../types';
import {
  EntryCategory,
  EntryMediaType,
  EntryStudioItem,
  createEntryDoc,
  deleteEntryDoc,
  isValidHttpsUrl,
  subscribeToEntries,
  toggleEntryActive,
  updateEntryFadeDoc,
} from '../../services/entryStudioService';
import { soundEngine } from '../../utils/soundEffects';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { GiftFourSideFeatherMask } from '../common/GiftFourSideFeatherMask';
import { AssignEntryModal } from './AssignEntryModal';
import { ChatroomLivePreview } from './ChatroomLivePreview';

interface AdminEntryStudioSectionProps {
  currentUser: User | null | undefined;
  showToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const AdminEntryStudioSection: React.FC<AdminEntryStudioSectionProps> = ({
  currentUser,
  showToast,
}) => {
  // Strict access guard: strictly visible ONLY when currentUserId === "78350001"
  const isMasterId78350001 = String(currentUser?.uniqueId || '').trim() === '78350001';

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<EntryCategory>('entry');
  const [mediaType, setMediaType] = useState<EntryMediaType>('mp4');
  const [url, setUrl] = useState('');
  const [durationMs, setDurationMs] = useState<string>('4000');
  const [price, setPrice] = useState<string>('0');
  const [fadeEnabled, setFadeEnabled] = useState(true);
  const [fadeTop, setFadeTop] = useState(12);
  const [fadeBottom, setFadeBottom] = useState(12);
  const [fadeLeft, setFadeLeft] = useState(12);
  const [fadeRight, setFadeRight] = useState(12);

  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [entries, setEntries] = useState<EntryStudioItem[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingFadeId, setEditingFadeId] = useState<string | null>(null);
  const [savingFadeId, setSavingFadeId] = useState<string | null>(null);
  const [fadeDraft, setFadeDraft] = useState({
    fadeEnabled: true,
    fadeTop: 12,
    fadeBottom: 12,
    fadeLeft: 12,
    fadeRight: 12,
  });
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [assignModalEntry, setAssignModalEntry] = useState<EntryStudioItem | null>(null);
  const [entryReplayKey, setEntryReplayKey] = useState(0);
  const [isEntryPlaying, setIsEntryPlaying] = useState(true);
  const entryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isMasterId78350001) return;
    setLoadingEntries(true);
    setListError(null);
    const unsub = subscribeToEntries(
      (items) => {
        setEntries(items);
        setLoadingEntries(false);
      },
      (err) => {
        setListError(err?.message || 'Failed to load entries from Firestore.');
        setLoadingEntries(false);
      }
    );
    return () => unsub();
  }, [isMasterId78350001]);

  useEffect(() => {
    setPreviewError(null);
    setIsEntryPlaying(true);
    setEntryReplayKey((prev) => prev + 1);
  }, [url, mediaType]);

  useEffect(() => {
    return () => {
      if (entryTimerRef.current !== null) {
        window.clearTimeout(entryTimerRef.current);
      }
    };
  }, []);

  if (!isMasterId78350001) {
    return null;
  }

  const trimmedUrl = url.trim();
  const hasHttpsPrefix = trimmedUrl.startsWith('https://');
  const urlIsValid = isValidHttpsUrl(trimmedUrl);

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('Please enter a title for this entry.');
      return;
    }
    if (!urlIsValid) {
      setFormError('Direct HTTPS URL must start with "https://" and be a valid URL.');
      return;
    }

    const parsedDuration = Number(durationMs);
    const safeDuration =
      Number.isFinite(parsedDuration) && parsedDuration > 0
        ? Math.round(parsedDuration)
        : 4000;

    const parsedPrice = Number(price);
    const safePrice =
      Number.isFinite(parsedPrice) && parsedPrice >= 0
        ? Math.round(parsedPrice)
        : 0;

    setIsSaving(true);
    try {
      await createEntryDoc({
        title: trimmedTitle,
        category,
        mediaType,
        url: trimmedUrl,
        durationMs: safeDuration,
        price: safePrice,
        fadeEnabled,
        fadeTop,
        fadeBottom,
        fadeLeft,
        fadeRight,
      });
      soundEngine.playClick();
      showToast?.(`Saved "${trimmedTitle}" to Entry Studio.`, 'success');
      setTitle('');
      setUrl('');
      setDurationMs('4000');
      setPrice('0');
      setCategory('entry');
      setMediaType('mp4');
      setFadeEnabled(true);
      setFadeTop(12);
      setFadeBottom(12);
      setFadeLeft(12);
      setFadeRight(12);
      setPreviewError(null);
    } catch (err: any) {
      const msg = err?.message || 'Could not save entry to Firestore.';
      setFormError(msg);
      showToast?.(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const openFadeEditor = (item: EntryStudioItem) => {
    soundEngine.playClick();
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
    });
  };

  const handleSaveFade = async (item: EntryStudioItem) => {
    setSavingFadeId(item.id);
    try {
      await updateEntryFadeDoc(item.id, fadeDraft);
      soundEngine.playClick();
      showToast?.(`Updated 4-side fade for "${item.title}".`, 'success');
      setEditingFadeId(null);
    } catch (err: any) {
      showToast?.(err?.message || 'Could not update entry fade.', 'error');
    } finally {
      setSavingFadeId(null);
    }
  };

  const handleToggleActive = async (item: EntryStudioItem) => {
    setTogglingId(item.id);
    try {
      await toggleEntryActive(item.id, !item.isActive);
      soundEngine.playClick();
      showToast?.(
        `"${item.title}" is now ${!item.isActive ? 'Active' : 'Inactive'}.`,
        'success'
      );
    } catch (err: any) {
      showToast?.(err?.message || 'Failed to update entry status.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async (item: EntryStudioItem) => {
    setDeletingId(item.id);
    try {
      await deleteEntryDoc(item.id);
      soundEngine.playClick();
      showToast?.(`Deleted "${item.title}".`, 'success');
      setConfirmDeleteId(null);
    } catch (err: any) {
      showToast?.(err?.message || 'Failed to delete entry.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Header Banner — Royal Gold & Purple Accent */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-[#2E1065] via-[#4C1D95] to-[#6D28D9] border border-amber-400/50 shadow-lg text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-300 via-yellow-500 to-amber-600 flex items-center justify-center shadow-md shrink-0">
                <Clapperboard className="w-4 h-4 text-[#2E1065]" />
              </div>
              <div>
                <h3 className="text-sm font-black tracking-wide text-amber-200 flex items-center gap-1.5">
                  <span>Entry Studio</span>
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                </h3>
                <p className="text-[11px] text-purple-100/90">
                  Direct HTTPS URL entrance animations (Zero local media bundling)
                </p>
              </div>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-black font-mono shrink-0">
            ID: 78350001
          </span>
        </div>
      </div>

      {/* Entry Form */}
      <form
        onSubmit={handleSaveEntry}
        className="p-4 rounded-2xl bg-white border border-purple-200 shadow-[0_4px_20px_rgba(76,29,149,0.08)] space-y-3.5"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-purple-100">
          <span className="text-xs font-black text-[#2E1065] uppercase tracking-wider flex items-center gap-1.5">
            <PlusCircle className="w-3.5 h-3.5 text-amber-600" />
            <span>Add New Entry</span>
          </span>
          <span className="text-[10px] font-semibold text-purple-700">
            Saved to Firestore <code className="font-mono">entries</code>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Title */}
          <div className="space-y-1 sm:col-span-2">
            <label className="text-[11px] font-bold text-[#2E1065]">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Royal Golden Eagle Entry"
              maxLength={120}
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
              onChange={(e) => setCategory(e.target.value as EntryCategory)}
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400 cursor-pointer"
            >
              <option value="entry">entry</option>
              <option value="couple_entrance">couple_entrance</option>
            </select>
          </div>

          {/* Media Type */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#2E1065]">
              Media Type
            </label>
            <select
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value as EntryMediaType)}
              className="w-full px-3 py-2 rounded-xl bg-purple-50/40 border border-purple-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:border-purple-400 cursor-pointer"
            >
              <option value="mp4">mp4</option>
              <option value="gif">gif</option>
              <option value="webp">webp</option>
              <option value="png">png</option>
            </select>
          </div>

          {/* Direct HTTPS URL */}
          <div className="space-y-1 sm:col-span-2">
            <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
              <Link2 className="w-3.5 h-3.5 text-purple-600" />
              <span>Direct HTTPS URL</span>
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://res.cloudinary.com/.../entry.mp4"
              className={`w-full px-3 py-2 rounded-xl bg-purple-50/40 border text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                trimmedUrl.length > 0 && !hasHttpsPrefix
                  ? 'border-rose-400 focus:ring-rose-300'
                  : 'border-purple-200 focus:ring-amber-400/60 focus:border-purple-400'
              }`}
            />
            {trimmedUrl.length > 0 && !hasHttpsPrefix && (
              <p className="text-[10.5px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>URL must start with https:// (Cloudinary or Firebase Storage direct URL).</span>
              </p>
            )}
          </div>

          {/* Duration (ms) */}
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

          {/* Price (Diamonds) */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#2E1065] flex items-center gap-1">
              <Gem className="w-3 h-3 text-amber-600" />
              <span>Price (Diamonds)</span>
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
        </div>

        {/* 4-Side Manual Edge Fade Controls (Matching Gift Add Studio) */}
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

        {/* Live Preview Simulator (Read-Only 9:16 Chatroom) */}
        {(() => {
          const parsedDurationPreview = Number(durationMs);
          const safePreviewDurationMs =
            Number.isFinite(parsedDurationPreview) && parsedDurationPreview > 0
              ? Math.min(15000, Math.max(500, Math.round(parsedDurationPreview)))
              : 4000;

          const handleReplayEntry = () => {
            if (entryTimerRef.current !== null) {
              window.clearTimeout(entryTimerRef.current);
            }
            setPreviewError(null);
            setIsEntryPlaying(true);
            setEntryReplayKey((prev) => prev + 1);
            soundEngine.playClick();
            entryTimerRef.current = window.setTimeout(() => {
              setIsEntryPlaying(false);
              entryTimerRef.current = null;
            }, safePreviewDurationMs);
          };

          return (
            <div className="p-3 rounded-2xl bg-purple-50/40 border border-purple-200/80 space-y-2">
              <ChatroomLivePreview
                title="Entry Preview"
                currentUser={currentUser}
                headerActions={
                  <button
                    type="button"
                    onClick={handleReplayEntry}
                    className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#4C1D95] to-[#D97706] hover:brightness-110 text-white text-[10px] font-black flex items-center gap-1 shadow-xs cursor-pointer transition"
                  >
                    <RotateCcw className="w-3 h-3 text-amber-200" />
                    <span>Replay Entry</span>
                  </button>
                }
              >
                <div className="relative w-full h-full flex items-center justify-center">
                  {/* Centered User DP + Name Only (matching live EntryOverlay, no banner box) */}
                  {isEntryPlaying && hasHttpsPrefix && !previewError && (
                    <div className="relative z-30 flex flex-col items-center justify-center pointer-events-none px-3">
                      <img
                        src={currentUser?.avatar || DEFAULT_AVATAR_DATA_URI}
                        alt={currentUser?.name || 'Chatzo'}
                        className="w-12 h-12 rounded-full object-cover border-2 border-amber-300 shadow-[0_4px_18px_rgba(0,0,0,0.6)] shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <p className="mt-1.5 max-w-[85%] truncate text-center text-[11px] font-black text-white tracking-wide [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_0_10px_rgba(0,0,0,0.7)]">
                        {currentUser?.name || 'Chatzo'}
                      </p>
                    </div>
                  )}

                  {/* Full-Stage Entry Media */}
                  <div className="absolute inset-0 z-10 flex items-center justify-center">
                    {hasHttpsPrefix ? (
                      previewError ? (
                        <div className="px-3 py-2 rounded-xl bg-black/75 border border-amber-300/50 text-center space-y-1 max-w-[90%]">
                          <AlertCircle className="w-4 h-4 text-amber-400 mx-auto" />
                          <p className="text-[9.5px] font-semibold text-amber-100">
                            {previewError}
                          </p>
                        </div>
                      ) : isEntryPlaying ? (
                        <GiftFourSideFeatherMask
                          fadeEnabled={fadeEnabled}
                          fadeTop={fadeTop}
                          fadeBottom={fadeBottom}
                          fadeLeft={fadeLeft}
                          fadeRight={fadeRight}
                          className="w-full h-full"
                        >
                          {mediaType === 'mp4' ? (
                            <video
                              key={`${trimmedUrl}-${entryReplayKey}`}
                              src={trimmedUrl}
                              autoPlay
                              loop
                              muted
                              playsInline
                              onError={() =>
                                setPreviewError('Could not load video preview from this URL.')
                              }
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <img
                              key={`${trimmedUrl}-${entryReplayKey}`}
                              src={trimmedUrl}
                              alt={title.trim() || 'Entry preview'}
                              onError={() =>
                                setPreviewError('Could not load image preview from this URL.')
                              }
                              className="h-full w-full object-cover"
                            />
                          )}
                        </GiftFourSideFeatherMask>
                      ) : (
                        <div className="px-3 py-2 rounded-xl bg-[#2E1065]/80 border border-amber-300/50 text-center">
                          <p className="text-[9.5px] font-bold text-amber-100">
                            Finished ({safePreviewDurationMs}ms) — tap Replay Entry
                          </p>
                        </div>
                      )
                    ) : (
                      <div className="px-3 py-2.5 rounded-2xl bg-[#2E1065]/80 border border-amber-300/50 backdrop-blur-sm text-center space-y-1 max-w-[85%]">
                        <Sparkles className="w-4 h-4 text-amber-300 mx-auto" />
                        <p className="text-[9.5px] font-semibold text-purple-100">
                          Paste a direct <span className="font-mono text-amber-200">https://</span> URL to preview entrance
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </ChatroomLivePreview>

              <div className="flex items-center justify-center gap-2 text-[10px] font-bold text-purple-700">
                {mediaType === 'mp4' ? (
                  <Video className="w-3 h-3" />
                ) : (
                  <ImageIcon className="w-3 h-3" />
                )}
                <span className="tabular-nums">
                  {mediaType.toUpperCase()} • {safePreviewDurationMs}ms
                  {fadeEnabled
                    ? ` • Fade T${fadeTop} B${fadeBottom} L${fadeLeft} R${fadeRight}`
                    : ' • Fade Off'}
                  {hasHttpsPrefix && (
                    <span className="text-emerald-700 ml-1.5 inline-flex items-center gap-0.5">
                      <CheckCircle2 className="w-3 h-3" />
                      Ready
                    </span>
                  )}
                </span>
              </div>
            </div>
          );
        })()}

        {formError && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSaving || !urlIsValid || !title.trim()}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#4C1D95] via-[#6D28D9] to-[#D97706] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black tracking-wide shadow-md flex items-center justify-center gap-2 transition cursor-pointer"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-amber-200" />
              <span>Save Entry</span>
            </>
          )}
        </button>
      </form>

      {/* Management List */}
      <div className="p-4 rounded-2xl bg-white border border-purple-200 shadow-[0_4px_20px_rgba(76,29,149,0.08)] space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-purple-100">
          <span className="text-xs font-black text-[#2E1065] uppercase tracking-wider">
            Saved Entries ({entries.length})
          </span>
          <span className="text-[10px] font-semibold text-amber-700">
            Live Firestore Sync
          </span>
        </div>

        {loadingEntries ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs font-semibold text-purple-700">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading entries...</span>
          </div>
        ) : listError ? (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{listError}</span>
          </div>
        ) : entries.length === 0 ? (
          <div className="py-8 text-center space-y-1.5 rounded-xl border border-dashed border-purple-200 bg-purple-50/30">
            <Clapperboard className="w-6 h-6 text-purple-400 mx-auto" />
            <p className="text-xs font-bold text-[#2E1065]">No entries yet</p>
            <p className="text-[11px] text-slate-500">
              Add your first HTTPS entry above to enable voice room entrances.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {entries.map((item) => {
              const isConfirmingDelete = confirmDeleteId === item.id;
              const isEditingFade = editingFadeId === item.id;
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-purple-100 bg-purple-50/20 space-y-2.5"
                >
                  <div className="flex items-center gap-3">
                    {/* Thumbnail / Video preview */}
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#1E1038] border border-amber-300/40 shrink-0 flex items-center justify-center">
                      <GiftFourSideFeatherMask
                        fadeEnabled={item.fadeEnabled}
                        fadeTop={item.fadeTop}
                        fadeBottom={item.fadeBottom}
                        fadeLeft={item.fadeLeft}
                        fadeRight={item.fadeRight}
                        className="w-full h-full"
                      >
                        {item.mediaType === 'mp4' ? (
                          <video
                            src={item.url}
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <img
                            src={item.url}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </GiftFourSideFeatherMask>
                    </div>

                    {/* Metadata */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="text-xs font-black text-[#2E1065] truncate">
                        {item.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                        <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800">
                          {item.category}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 uppercase">
                          {item.mediaType}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 flex items-center gap-0.5 tabular-nums">
                          <Gem className="w-2.5 h-2.5" />
                          {item.price.toLocaleString()}
                        </span>
                        <span className="text-slate-500 tabular-nums">
                          {item.durationMs}ms
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-purple-50 border border-purple-200 text-purple-700 tabular-nums">
                          {item.fadeEnabled
                            ? `Fade T${item.fadeTop}/B${item.fadeBottom}/L${item.fadeLeft}/R${item.fadeRight}`
                            : 'Fade Off'}
                        </span>
                      </div>
                    </div>

                    {/* Controls: Active Toggle, Send, Fade & Delete with inline confirmation */}
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setAssignModalEntry(item);
                          }}
                          className="px-2 py-0.5 rounded-lg border border-amber-300 bg-gradient-to-r from-[#4C1D95] to-[#D97706] hover:brightness-110 text-white text-[10px] font-black flex items-center gap-1 cursor-pointer shadow-xs"
                        >
                          <Send className="w-2.5 h-2.5 text-amber-200" />
                          <span>Send</span>
                        </button>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={item.isActive}
                          aria-label={`Toggle ${item.title} active state`}
                          disabled={togglingId === item.id}
                          onClick={() => handleToggleActive(item)}
                          className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
                            item.isActive
                              ? 'bg-gradient-to-r from-[#6D28D9] to-[#D97706]'
                              : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                              item.isActive ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openFadeEditor(item)}
                          className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                            isEditingFade
                              ? 'border-purple-400 bg-purple-100 text-purple-900'
                              : 'border-purple-200 bg-white hover:bg-purple-50 text-purple-700'
                          }`}
                        >
                          <SlidersHorizontal className="w-3 h-3" />
                          <span>Fade</span>
                        </button>

                        {isConfirmingDelete ? (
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

                  {/* Inline 4-Side Edge Fade Editor Drawer (Matching Gift Add Studio) */}
                  {isEditingFade && (
                    <div className="p-3 rounded-xl bg-white border border-purple-200 space-y-2.5">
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

                      <div className="relative h-28 w-full rounded-lg overflow-hidden bg-gradient-to-br from-[#1E1038] via-[#2E1065] to-[#110822] flex items-center justify-center">
                        <GiftFourSideFeatherMask
                          fadeEnabled={fadeDraft.fadeEnabled}
                          fadeTop={fadeDraft.fadeTop}
                          fadeBottom={fadeDraft.fadeBottom}
                          fadeLeft={fadeDraft.fadeLeft}
                          fadeRight={fadeDraft.fadeRight}
                          className="w-full h-full"
                        >
                          {item.mediaType === 'mp4' ? (
                            <video
                              src={item.url}
                              autoPlay
                              loop
                              muted
                              playsInline
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <img
                              src={item.url}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                          )}
                        </GiftFourSideFeatherMask>
                      </div>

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
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Saving Fade...</span>
                          </>
                        ) : (
                          <span>Save Fade</span>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Assign / Send Entry Modal */}
      <AssignEntryModal
        entry={assignModalEntry}
        onClose={() => setAssignModalEntry(null)}
        showToast={showToast}
      />
    </div>
  );
};
