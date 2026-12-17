import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Search,
  FolderSearch,
  FolderOpen,
  Music,
  Check,
  CheckSquare,
  Square,
  RefreshCw,
  Loader2,
  AlertCircle,
  Plus,
} from 'lucide-react';
import {
  DIRECT_AUDIO_PICKER_ACCEPT,
  ScannedDeviceTrack,
  ingestPickedAudioFiles,
  isNativeAndroidCapacitor,
  loadCachedScannedTracks,
  loadScannedTrackAsFile,
  scanCapacitorAndroidMusic,
  scanFolderWithDirectoryPicker,
  supportsDirectoryPicker,
} from '../../services/deviceMusicScanner';
import { SkyBlueMusicNoteIcon } from './RoomMusicPlayer';

interface DeviceMusicScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingTrackTitles: string[];
  onAddFiles: (files: File[]) => Promise<void>;
}

function formatDuration(sec: number): string {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return '--:--';
  const totalSecs = Math.floor(sec);
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatFileSize(bytes: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const DeviceMusicScannerModal: React.FC<DeviceMusicScannerModalProps> = ({
  isOpen,
  onClose,
  existingTrackTitles,
  onAddFiles,
}) => {
  const [tracks, setTracks] = useState<ScannedDeviceTrack[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatusText, setScanStatusText] = useState('');
  const [scannerNotice, setScannerNotice] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hasAutoScannedRef = useRef(false);

  const isAndroidApk = useMemo(() => isNativeAndroidCapacitor(), []);
  const canPickDirectory = useMemo(() => supportsDirectoryPicker(), []);

  const existingTitleSet = useMemo(
    () => new Set(existingTrackTitles.map((t) => t.trim().toLowerCase())),
    [existingTrackTitles]
  );

  const mergeIncomingTracks = useCallback(
    (incoming: ScannedDeviceTrack[], autoSelectIncoming: boolean) => {
      if (incoming.length === 0) return;
      setTracks((prev) => {
        const map = new Map<string, ScannedDeviceTrack>();
        for (const item of incoming) {
          map.set(item.id, item);
        }
        for (const item of prev) {
          if (!map.has(item.id)) {
            map.set(item.id, item);
          }
        }
        return Array.from(map.values()).sort((a, b) => a.title.localeCompare(b.title));
      });
      if (autoSelectIncoming) {
        setSelectedIds((prev) => {
          const next = new Set(prev);
          for (const item of incoming) {
            next.add(item.id);
          }
          return next;
        });
      }
    },
    []
  );

  const runInitialOrRefreshScan = useCallback(
    async (forceAndroidScan: boolean) => {
      setIsScanning(true);
      setScannerNotice(null);
      try {
        setScanStatusText('Loading saved device songs...');
        const cached = await loadCachedScannedTracks();
        if (cached.length > 0) {
          setTracks(cached);
        }

        if (isAndroidApk || forceAndroidScan) {
          const nativeRes = await scanCapacitorAndroidMusic((msg) => setScanStatusText(msg));
          if (nativeRes.tracks.length > 0) {
            mergeIncomingTracks(nativeRes.tracks, false);
          }
          if (nativeRes.notice) {
            setScannerNotice(nativeRes.notice);
          }
        }
      } catch (err: any) {
        console.warn('[DeviceMusicScannerModal] Scan warning:', err);
        setScannerNotice(
          err?.message || 'Could not scan device folders automatically. Tap "Browse Files" to pick MP3s.'
        );
      } finally {
        setIsScanning(false);
        setScanStatusText('');
      }
    },
    [isAndroidApk, mergeIncomingTracks]
  );

  useEffect(() => {
    if (!isOpen) {
      hasAutoScannedRef.current = false;
      return;
    }
    setSearchQuery('');
    setSelectedIds(new Set());
    setScannerNotice(null);
    if (!hasAutoScannedRef.current) {
      hasAutoScannedRef.current = true;
      runInitialOrRefreshScan(isAndroidApk).catch(() => {});
    }
  }, [isOpen, isAndroidApk, runInitialOrRefreshScan]);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.folder.toLowerCase().includes(q) ||
        t.fileName.toLowerCase().includes(q)
    );
  }, [tracks, searchQuery]);

  const allFilteredSelected = useMemo(() => {
    if (filteredTracks.length === 0) return false;
    return filteredTracks.every((t) => selectedIds.has(t.id));
  }, [filteredTracks, selectedIds]);

  const selectedCount = selectedIds.size;

  const triggerDirectAudioFilePicker = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleScanFolderOrSelect = async () => {
    setScannerNotice(null);

    if (isAndroidApk) {
      await runInitialOrRefreshScan(true);
      return;
    }

    if (canPickDirectory) {
      setIsScanning(true);
      setScanStatusText('Choose a music folder to scan MP3s...');
      try {
        const res = await scanFolderWithDirectoryPicker((msg) => setScanStatusText(msg));
        if (res.unsupported) {
          setIsScanning(false);
          setScanStatusText('');
          triggerDirectAudioFilePicker();
          return;
        }
        if (!res.cancelled) {
          if (res.tracks.length > 0) {
            mergeIncomingTracks(res.tracks, true);
          } else {
            setScannerNotice('No MP3 or audio files were found in that folder.');
          }
        }
      } catch (err: any) {
        console.warn('[DeviceMusicScannerModal] Directory scan fallback:', err);
        triggerDirectAudioFilePicker();
      } finally {
        setIsScanning(false);
        setScanStatusText('');
      }
      return;
    }

    // Fallback on browsers/WebViews without showDirectoryPicker -> direct multi-select MP3 file picker
    triggerDirectAudioFilePicker();
  };

  const handleBrowseFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) {
      e.target.value = '';
      return;
    }
    const picked = Array.from(fileList);
    e.target.value = '';

    setIsScanning(true);
    setScannerNotice(null);
    try {
      const { tracks: ingested, skippedCount } = await ingestPickedAudioFiles(picked, (msg) =>
        setScanStatusText(msg)
      );
      if (ingested.length > 0) {
        mergeIncomingTracks(ingested, true);
      }
      if (ingested.length === 0) {
        setScannerNotice(
          'No supported MP3/audio files selected. Choose .mp3, .m4a, .wav, .aac, or .ogg files.'
        );
      } else if (skippedCount > 0) {
        setScannerNotice(`${skippedCount} unsupported file(s) skipped.`);
      }
    } catch (err: any) {
      console.error('[DeviceMusicScannerModal] File ingest error:', err);
      setScannerNotice(err?.message || 'Could not read selected audio files.');
    } finally {
      setIsScanning(false);
      setScanStatusText('');
    }
  };

  const toggleTrackSelection = (trackId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(trackId)) {
        next.delete(trackId);
      } else {
        next.add(trackId);
      }
      return next;
    });
  };

  const handleToggleSelectAll = () => {
    if (filteredTracks.length === 0) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const t of filteredTracks) {
          next.delete(t.id);
        }
      } else {
        for (const t of filteredTracks) {
          next.add(t.id);
        }
      }
      return next;
    });
  };

  const handleConfirmAddSelected = async () => {
    if (selectedIds.size === 0 || isAdding) return;
    setIsAdding(true);
    setScannerNotice(null);
    try {
      const chosenTracks = tracks.filter((t) => selectedIds.has(t.id));
      const resolvedFiles: File[] = [];
      for (const item of chosenTracks) {
        const file = await loadScannedTrackAsFile(item);
        if (file) {
          resolvedFiles.push(file);
        }
      }

      if (resolvedFiles.length === 0) {
        setScannerNotice(
          'Selected file(s) could not be read from storage. Tap "Browse Files" to re-select them.'
        );
        return;
      }

      await onAddFiles(resolvedFiles);
      setSelectedIds(new Set());
      onClose();
    } catch (err: any) {
      console.error('[DeviceMusicScannerModal] Add selected songs error:', err);
      setScannerNotice(err?.message || 'Failed to add selected songs to playlist.');
    } finally {
      setIsAdding(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[170] flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-md p-0 sm:p-4 select-none"
        onClick={onClose}
      >
        {/* Direct MP3/Audio Multi-Select File Input — strictly NO generic audio/* and NO capture attribute */}
        <input
          ref={fileInputRef}
          type="file"
          accept={DIRECT_AUDIO_PICKER_ACCEPT}
          multiple={true}
          tabIndex={-1}
          aria-label="Browse MP3 and audio files on device"
          className="sr-only"
          onChange={handleBrowseFilesChange}
        />

        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.96 }}
          transition={{ type: 'spring', damping: 26, stiffness: 320 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_24px_60px_rgba(15,23,42,0.22)] overflow-hidden flex flex-col max-h-[86vh] text-[#0F172A]"
        >
          {/* Header */}
          <div className="px-5 pt-4 pb-3 border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <SkyBlueMusicNoteIcon className="w-9 h-9 shrink-0" />
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5 truncate">
                  <span>Device Music Scanner</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-[#6366F1] border border-indigo-200 shrink-0 tabular-nums">
                    {tracks.length} Found
                  </span>
                </h3>
                <p className="text-[11px] text-[#64748B] truncate">
                  {isAndroidApk
                    ? 'Multi-select local MP3s from Music & Download folders'
                    : 'Scan a folder or browse MP3s to multi-select into My Playlist'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-slate-200 border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition shrink-0 cursor-pointer"
              aria-label="Close Device Music Scanner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Action Bar: Scan Device/Folder + Browse Files Fallback */}
          <div className="px-4 pt-3 pb-2 shrink-0 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isScanning}
                onClick={handleScanFolderOrSelect}
                className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm shadow-indigo-500/20 active:scale-[0.98] transition cursor-pointer"
              >
                {isScanning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : isAndroidApk ? (
                  <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <FolderSearch className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">
                  {isAndroidApk
                    ? 'Rescan Device'
                    : canPickDirectory
                    ? 'Scan Folder'
                    : 'Select MP3s'}
                </span>
              </button>

              <button
                type="button"
                disabled={isScanning}
                onClick={triggerDirectAudioFilePicker}
                className="py-2.5 px-3 rounded-xl bg-[#F8FAFC] hover:bg-indigo-50/70 disabled:opacity-60 border border-[#CBD5E1] hover:border-indigo-300 text-[#0F172A] text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#6366F1] shrink-0" />
                <span className="truncate">Browse Files</span>
              </button>
            </div>

            {/* Search Bar */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search scanned MP3 songs, artists, or folders..."
                className="w-full pl-8 pr-8 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#6366F1] focus:bg-white focus:outline-none text-xs text-[#0F172A] placeholder-[#94A3B8]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Select All Row */}
            <div className="flex items-center justify-between px-1 pt-0.5">
              <button
                type="button"
                disabled={filteredTracks.length === 0}
                onClick={handleToggleSelectAll}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#334155] hover:text-[#6366F1] disabled:opacity-40 transition cursor-pointer"
              >
                {allFilteredSelected ? (
                  <CheckSquare className="w-4 h-4 text-[#6366F1]" />
                ) : (
                  <Square className="w-4 h-4 text-[#94A3B8]" />
                )}
                <span>{allFilteredSelected ? 'Deselect All' : 'Select All'}</span>
              </button>

              <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                {selectedCount} of {tracks.length} selected
              </span>
            </div>

            {scannerNotice && (
              <div className="py-2 px-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800 flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="leading-tight">{scannerNotice}</span>
              </div>
            )}
          </div>

          {/* Scanned Songs Scrollable List */}
          <div className="flex-1 overflow-y-auto px-4 pb-3 space-y-1.5 min-h-[210px]">
            {isScanning && tracks.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center text-center gap-2 text-[#64748B]">
                <Loader2 className="w-7 h-7 text-[#6366F1] animate-spin" />
                <p className="text-xs font-bold text-[#0F172A]">
                  {scanStatusText || 'Scanning device MP3 files...'}
                </p>
                <p className="text-[11px]">Finding local audio tracks without opening camera</p>
              </div>
            ) : filteredTracks.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] space-y-2">
                <div className="w-11 h-11 rounded-full bg-indigo-50 border border-indigo-200 mx-auto flex items-center justify-center text-[#6366F1]">
                  <Music className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-[#0F172A]">
                  {tracks.length === 0 ? 'No Scanned MP3 Songs Yet' : 'No Songs Match Your Search'}
                </p>
                <p className="text-[11px] text-[#64748B] max-w-[260px] mx-auto leading-relaxed">
                  {tracks.length === 0
                    ? isAndroidApk
                      ? 'Tap "Rescan Device" to read your Music & Download folders, or tap "Browse Files" to multi-select MP3s directly.'
                      : 'Tap "Scan Folder" to load an entire music folder at once, or tap "Browse Files" to multi-select MP3 songs. They stay cached for quick re-adding.'
                    : 'Try a different song name, artist, or folder.'}
                </p>
              </div>
            ) : (
              filteredTracks.map((track) => {
                const isChecked = selectedIds.has(track.id);
                const alreadyInPlaylist = existingTitleSet.has(track.title.trim().toLowerCase());
                const sizeLabel = formatFileSize(track.size);

                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => toggleTrackSelection(track.id)}
                    className={`w-full flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      isChecked
                        ? 'bg-indigo-50/90 border-[#6366F1]/60 shadow-2xs'
                        : 'bg-[#F8FAFC] hover:bg-slate-100/80 border-[#E2E8F0]'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                        isChecked
                          ? 'bg-[#6366F1] border-[#6366F1] text-white'
                          : 'bg-white border-[#CBD5E1] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>

                    <div className="w-8 h-8 rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0 text-[#6366F1]">
                      <Music className="w-4 h-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p
                          className={`text-xs font-bold truncate ${
                            isChecked ? 'text-[#4F46E5]' : 'text-[#0F172A]'
                          }`}
                        >
                          {track.title}
                        </p>
                        {alreadyInPlaylist && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 shrink-0">
                            In List
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-[#64748B] truncate">
                        {track.artist} • {track.folder}
                        {sizeLabel ? ` • ${sizeLabel}` : ''}
                      </p>
                    </div>

                    <span className="text-[10.5px] font-semibold text-[#64748B] tabular-nums shrink-0">
                      {formatDuration(track.duration)}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Sticky Bottom Primary Action */}
          <div className="px-4 py-3 border-t border-[#E2E8F0] bg-[#FFFFFF] shrink-0">
            <button
              type="button"
              disabled={selectedCount === 0 || isAdding}
              onClick={handleConfirmAddSelected}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 disabled:opacity-45 disabled:hover:brightness-100 text-white text-xs font-extrabold tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/25 active:scale-[0.98] transition cursor-pointer"
            >
              {isAdding ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Adding {selectedCount} Song{selectedCount === 1 ? '' : 's'}...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 stroke-[2.8]" />
                  <span>Add Selected Songs ({selectedCount})</span>
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
