import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronDown,
  Search,
  Play,
  Pause,
  Check,
  X,
  FolderOpen,
  Music2,
  AlertCircle,
  Loader2,
  Lock,
} from 'lucide-react';
import { UseRoomMusicReturn } from '../../hooks/useRoomMusic';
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

export type MusicSheetView = 'my_music' | 'delete_music' | 'add_music';

interface MyMusicSheetProps {
  isOpen: boolean;
  initialView?: MusicSheetView;
  onClose: () => void;
  roomMusic: UseRoomMusicReturn;
  onAddScannedFiles: (files: File[]) => Promise<number>;
}

function formatDuration(sec: number): string {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return '0:00';
  const totalSecs = Math.floor(sec);
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const MyMusicSheet: React.FC<MyMusicSheetProps> = ({
  isOpen,
  initialView = 'my_music',
  onClose,
  roomMusic,
  onAddScannedFiles,
}) => {
  // All hooks strictly at top before conditional return
  const [view, setView] = useState<MusicSheetView>(initialView);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [deleteSelectedIds, setDeleteSelectedIds] = useState<Set<string>>(new Set());

  // "< Add" & "Scan" state
  const [scannedTracks, setScannedTracks] = useState<ScannedDeviceTrack[]>([]);
  const [scanSelectedIds, setScanSelectedIds] = useState<Set<string>>(new Set());
  const [scanQuery, setScanQuery] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatusText, setScanStatusText] = useState('');
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [isAddingSelected, setIsAddingSelected] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hasLoadedCacheRef = useRef(false);

  const isAndroidApk = useMemo(() => isNativeAndroidCapacitor(), []);
  const canPickDirectory = useMemo(() => supportsDirectoryPicker(), []);

  const {
    musicState,
    canControlMusic,
    myPlaylist,
    isLockedByOther,
    activeControllerLabel,
    lockNotice,
    selectTrack,
    playPause,
    removeTrackFromPlaylist,
  } = roomMusic;

  const existingTitleSet = useMemo(
    () => new Set(myPlaylist.map((t) => t.title.trim().toLowerCase())),
    [myPlaylist]
  );

  // Reset view & preload cached scanned songs immediately when sheet opens
  useEffect(() => {
    if (!isOpen) {
      hasLoadedCacheRef.current = false;
      return;
    }
    setView(initialView);
    setLibraryQuery('');
    setDeleteSelectedIds(new Set());
    setScanQuery('');
    setScanSelectedIds(new Set());
    setScanNotice(null);

    if (!hasLoadedCacheRef.current) {
      hasLoadedCacheRef.current = true;
      loadCachedScannedTracks()
        .then((cached) => {
          if (cached.length > 0) {
            setScannedTracks(cached);
          }
        })
        .catch(() => {});
    }
  }, [isOpen, initialView]);

  const mergeScannedTracks = useCallback(
    (incoming: ScannedDeviceTrack[], autoSelect: boolean) => {
      if (incoming.length === 0) return;
      setScannedTracks((prev) => {
        const map = new Map<string, ScannedDeviceTrack>();
        for (const item of incoming) map.set(item.id, item);
        for (const item of prev) {
          if (!map.has(item.id)) map.set(item.id, item);
        }
        return Array.from(map.values()).sort((a, b) => a.title.localeCompare(b.title));
      });
      if (autoSelect) {
        setScanSelectedIds((prev) => {
          const next = new Set(prev);
          for (const item of incoming) next.add(item.id);
          return next;
        });
      }
    },
    []
  );

  // Filtered library list ("My Music")
  const filteredMyMusic = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    if (!q) return myPlaylist;
    return myPlaylist.filter(
      (t) =>
        (t.title || '').toLowerCase().includes(q) ||
        (t.artist || '').toLowerCase().includes(q)
    );
  }, [myPlaylist, libraryQuery]);

  // Filtered scanned list ("< Add")
  const filteredScanned = useMemo(() => {
    const q = scanQuery.trim().toLowerCase();
    if (!q) return scannedTracks;
    return scannedTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.folder.toLowerCase().includes(q) ||
        t.fileName.toLowerCase().includes(q)
    );
  }, [scannedTracks, scanQuery]);

  const allDeleteSelected = useMemo(
    () => myPlaylist.length > 0 && myPlaylist.every((t) => deleteSelectedIds.has(t.id)),
    [myPlaylist, deleteSelectedIds]
  );

  const allScannedSelected = useMemo(
    () =>
      filteredScanned.length > 0 &&
      filteredScanned.every((t) => scanSelectedIds.has(t.id)),
    [filteredScanned, scanSelectedIds]
  );

  const triggerBrowseFiles = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  // Triggered by tapping "Scan" at top-right of "< Add"
  const handleRunScan = async () => {
    if (isScanning) return;
    setScanNotice(null);

    if (isAndroidApk) {
      setIsScanning(true);
      setScanStatusText('Scanning device audio folders...');
      const startedAt = Date.now();
      try {
        const res = await scanCapacitorAndroidMusic((msg) => setScanStatusText(msg));
        // Keep the smooth phone-scan animation visible for at least 750ms so feedback feels tactile
        const elapsed = Date.now() - startedAt;
        if (elapsed < 750) {
          await new Promise((r) => window.setTimeout(r, 750 - elapsed));
        }
        if (res.tracks.length > 0) {
          mergeScannedTracks(res.tracks, false);
        }
        if (res.notice) {
          setScanNotice(res.notice);
        } else if (res.tracks.length === 0) {
          setScanNotice('No MP3 files found in Music/Download folders. Tap "Browse files" below.');
        }
      } catch (err: any) {
        setScanNotice(err?.message || 'Unable to scan folders. Tap "Browse files" below.');
      } finally {
        setIsScanning(false);
        setScanStatusText('');
      }
      return;
    }

    // Web / PWA: use showDirectoryPicker where supported, else direct multi-select MP3 file picker
    if (canPickDirectory) {
      setIsScanning(true);
      setScanStatusText('Select a music folder to scan MP3s...');
      const startedAt = Date.now();
      try {
        const res = await scanFolderWithDirectoryPicker((msg) => setScanStatusText(msg));
        if (res.unsupported) {
          setIsScanning(false);
          setScanStatusText('');
          triggerBrowseFiles();
          return;
        }
        if (!res.cancelled) {
          const elapsed = Date.now() - startedAt;
          if (elapsed < 600) {
            await new Promise((r) => window.setTimeout(r, 600 - elapsed));
          }
          if (res.tracks.length > 0) {
            mergeScannedTracks(res.tracks, true);
          } else {
            setScanNotice('No MP3 or audio files found in that folder.');
          }
        }
      } catch {
        triggerBrowseFiles();
      } finally {
        setIsScanning(false);
        setScanStatusText('');
      }
      return;
    }

    // Fallback when showDirectoryPicker is unavailable: direct multi-select audio picker (NO Camera/Recorder)
    triggerBrowseFiles();
  };

  // Triggered when clicking "Add" in "My Music": ALWAYS opens the in-app "< Add" Song Scan Box directly
  // (NEVER immediately firing the OS file input chooser / Android "Choose an action" popup).
  const handleOpenAddAndAutoScan = () => {
    if (!canControlMusic) {
      playPause();
      return;
    }
    setScanNotice(null);
    setScanQuery('');
    setScanSelectedIds(new Set());
    setView('add_music');

    // 1. Native Android APK: automatically scan all phone audio folders directly inside the scan box
    if (isAndroidApk) {
      handleRunScan().catch(() => {});
      return;
    }

    // 2. Web / Mobile Browser: open the in-app Song Scan Box immediately with smooth scan animation
    // and load cached device songs from IndexedDB — never popping up Android's "Choose an action" dialog.
    setIsScanning(true);
    setScanStatusText('Scanning your phone music library...');
    const startedAt = Date.now();
    loadCachedScannedTracks()
      .then(async (cached) => {
        const elapsed = Date.now() - startedAt;
        if (elapsed < 650) {
          await new Promise((r) => window.setTimeout(r, 650 - elapsed));
        }
        if (cached.length > 0) {
          mergeScannedTracks(cached, false);
        }
      })
      .catch(() => {})
      .finally(() => {
        setIsScanning(false);
        setScanStatusText('');
      });
  };

  const handleBrowseFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) {
      e.target.value = '';
      return;
    }
    const picked = Array.from(fileList);
    e.target.value = '';

    setIsScanning(true);
    setScanNotice(null);
    const startedAt = Date.now();
    try {
      const { tracks, skippedCount } = await ingestPickedAudioFiles(picked, (msg) =>
        setScanStatusText(msg)
      );
      const elapsed = Date.now() - startedAt;
      if (elapsed < 550) {
        await new Promise((r) => window.setTimeout(r, 550 - elapsed));
      }
      if (tracks.length > 0) {
        mergeScannedTracks(tracks, true);
      }
      if (tracks.length === 0) {
        setScanNotice('Please select valid MP3, M4A, WAV, AAC, or OGG audio files.');
      } else if (skippedCount > 0) {
        setScanNotice(`${skippedCount} unsupported file(s) skipped.`);
      }
    } catch (err: any) {
      setScanNotice(err?.message || 'Failed to read selected audio files.');
    } finally {
      setIsScanning(false);
      setScanStatusText('');
    }
  };

  // Delete music selection handlers
  const toggleDeleteSelect = (id: string) => {
    setDeleteSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleDeleteSelectAll = () => {
    if (myPlaylist.length === 0) return;
    if (allDeleteSelected) {
      setDeleteSelectedIds(new Set());
    } else {
      setDeleteSelectedIds(new Set(myPlaylist.map((t) => t.id)));
    }
  };

  const handleConfirmDelete = async () => {
    if (deleteSelectedIds.size === 0) return;
    const idsToRemove = Array.from(deleteSelectedIds);
    for (const id of idsToRemove) {
      await removeTrackFromPlaylist(id);
    }
    setDeleteSelectedIds(new Set());
    setView('my_music');
  };

  // "< Add" selection handlers
  const toggleScanSelect = (id: string) => {
    setScanSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleScanSelectAll = () => {
    if (filteredScanned.length === 0) return;
    setScanSelectedIds((prev) => {
      const next = new Set(prev);
      if (allScannedSelected) {
        for (const t of filteredScanned) next.delete(t.id);
      } else {
        for (const t of filteredScanned) next.add(t.id);
      }
      return next;
    });
  };

  const handleConfirmAddScanned = async () => {
    if (scanSelectedIds.size === 0 || isAddingSelected) return;
    if (!canControlMusic) {
      playPause();
      return;
    }
    setIsAddingSelected(true);
    setScanNotice(null);
    try {
      const chosen = scannedTracks.filter((t) => scanSelectedIds.has(t.id));
      const files: File[] = [];
      for (const item of chosen) {
        const f = await loadScannedTrackAsFile(item);
        if (f) files.push(f);
      }
      if (files.length === 0) {
        setScanNotice('Could not read selected file(s). Tap "Browse files" to re-select them.');
        return;
      }
      const added = await onAddScannedFiles(files);
      if (added > 0) {
        setScanSelectedIds(new Set());
        setView('my_music');
      }
    } catch (err: any) {
      setScanNotice(err?.message || 'Could not add selected songs.');
    } finally {
      setIsAddingSelected(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[155] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4 select-none"
        onClick={onClose}
      >
        {/* Direct MP3/Audio Multi-Select File Input — strictly NO generic audio/* and NO capture */}
        <input
          ref={fileInputRef}
          type="file"
          accept={DIRECT_AUDIO_PICKER_ACCEPT}
          multiple={true}
          tabIndex={-1}
          aria-label="Select MP3 and audio files from device storage"
          className="sr-only"
          onChange={handleBrowseFilesSelected}
        />

        <motion.div
          initial={{ opacity: 0, y: 48 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 48 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-md h-[76vh] max-h-[660px] rounded-t-[26px] sm:rounded-[26px] bg-gradient-to-b from-[#201338] via-[#180E2C] to-[#120A22] border-t sm:border border-[#8B5CF6]/25 shadow-[0_-18px_50px_rgba(8,3,18,0.65)] text-white flex flex-col overflow-hidden"
        >
          {/* Subtle top sheet grab handle */}
          <div className="pt-2.5 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1 rounded-full bg-white/20" />
          </div>

          {/* ===============================================================
              VIEW 1: "My Music"
             =============================================================== */}
          {view === 'my_music' && (
            <>
              {/* Header: Close left · My Music center · Edit right */}
              <div className="h-12 px-4 flex items-center justify-between border-b border-white/[0.07] shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-[#C4B5FD] hover:text-white transition cursor-pointer"
                  aria-label="Close My Music"
                >
                  <ChevronDown className="w-5 h-5" />
                </button>

                <h2 className="text-[16px] font-semibold tracking-wide text-white">
                  My Music
                </h2>

                <button
                  type="button"
                  disabled={!canControlMusic || myPlaylist.length === 0}
                  onClick={() => {
                    setDeleteSelectedIds(new Set());
                    setView('delete_music');
                  }}
                  className="min-w-[44px] min-h-[44px] -mr-1 px-2 flex items-center justify-end text-[14px] font-medium text-[#C4B5FD] hover:text-white disabled:opacity-35 transition cursor-pointer"
                >
                  Edit
                </button>
              </div>

              {/* Search box: "Search songs or singers" */}
              <div className="px-4 pt-3 pb-2 shrink-0 space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#9E8EC4] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={libraryQuery}
                    onChange={(e) => setLibraryQuery(e.target.value)}
                    placeholder="Search songs or singers"
                    className="w-full h-10 pl-10 pr-9 rounded-full bg-[#2B1D49] border border-white/10 focus:border-[#A855F7]/70 focus:outline-none text-[13px] text-white placeholder-[#9E8EC4]"
                  />
                  {libraryQuery && (
                    <button
                      type="button"
                      onClick={() => setLibraryQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9E8EC4] hover:text-white cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {(isLockedByOther || lockNotice) && (
                  <div className="py-2 px-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-[11.5px] text-amber-200 flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="leading-tight">
                      {lockNotice ||
                        (musicState.activeControllerRole === 'host'
                          ? 'Host is currently playing room music.'
                          : `${activeControllerLabel} is currently playing room music.`)}
                    </span>
                  </div>
                )}
              </div>

              {/* Numbered Song List */}
              <div className="flex-1 overflow-y-auto px-4 pb-3">
                {filteredMyMusic.length === 0 ? (
                  <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-6 gap-2.5">
                    <div className="w-14 h-14 rounded-full bg-[#2A1B47] border border-[#8B5CF6]/25 flex items-center justify-center text-[#C4B5FD]">
                      <Music2 className="w-6 h-6" />
                    </div>
                    <p className="text-[14px] font-semibold text-white">
                      {myPlaylist.length === 0 ? 'No songs yet' : 'No matching songs'}
                    </p>
                    <p className="text-[12px] text-[#9E8EC4] max-w-[240px] leading-relaxed">
                      {myPlaylist.length === 0
                        ? 'Tap Add below to scan MP3 songs from your device and play them in the room.'
                        : 'Try searching with another song title or artist name.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {filteredMyMusic.map((track, idx) => {
                      const isActive =
                        musicState.currentTrackId === track.id ||
                        (musicState.currentTrackUrl === track.url &&
                          musicState.title === track.title);
                      const isRowPlaying = isActive && musicState.isPlaying;

                      return (
                        <div
                          key={track.id}
                          onClick={() => (isActive ? playPause() : selectTrack(track))}
                          className="min-h-[60px] py-2.5 flex items-center gap-3 cursor-pointer active:bg-white/[0.03] transition"
                        >
                          {/* Track Number */}
                          <span
                            className={`w-6 text-center text-[13px] font-semibold tabular-nums shrink-0 ${
                              isActive ? 'text-[#C084FC]' : 'text-[#8D7CB5]'
                            }`}
                          >
                            {idx + 1}
                          </span>

                          {/* Song Title + Artist · Duration */}
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-[14px] font-medium truncate ${
                                isActive ? 'text-[#D8B4FE]' : 'text-white'
                              }`}
                            >
                              {track.title}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#9E8EC4] truncate">
                              <span className="truncate">{track.artist || 'Unknown artist'}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums shrink-0">
                                {formatDuration(track.duration || 0)}
                              </span>
                            </div>
                          </div>

                          {/* Right-aligned Play / Pause Icon */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isActive) playPause();
                              else selectTrack(track);
                            }}
                            aria-label={isRowPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition cursor-pointer ${
                              isRowPlaying
                                ? 'bg-[#9333EA] text-white shadow-[0_0_14px_rgba(168,85,247,0.45)]'
                                : 'bg-white/[0.08] hover:bg-white/[0.14] text-white'
                            }`}
                          >
                            {isRowPlaying ? (
                              <Pause className="w-4 h-4 fill-current" />
                            ) : (
                              <Play className="w-4 h-4 fill-current ml-0.5" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bottom Full-Width "Add" Button — auto-scans phone songs on click */}
              <div className="px-4 py-3.5 border-t border-white/[0.07] bg-[#140B25] shrink-0">
                <button
                  type="button"
                  onClick={handleOpenAddAndAutoScan}
                  className="w-full h-11 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#A855F7] hover:brightness-110 text-white text-[15px] font-semibold tracking-wide shadow-[0_8px_22px_rgba(139,92,246,0.38)] active:scale-[0.98] transition cursor-pointer"
                >
                  Add
                </button>
              </div>
            </>
          )}

          {/* ===============================================================
              VIEW 2: "Delete music" (via "Edit")
             =============================================================== */}
          {view === 'delete_music' && (
            <>
              {/* Header: Back left · Delete music center · Done right */}
              <div className="h-12 px-4 flex items-center justify-between border-b border-white/[0.07] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteSelectedIds(new Set());
                    setView('my_music');
                  }}
                  className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-[#C4B5FD] hover:text-white transition cursor-pointer"
                  aria-label="Back to My Music"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <h2 className="text-[16px] font-semibold tracking-wide text-white">
                  Delete music
                </h2>

                <button
                  type="button"
                  onClick={() => {
                    setDeleteSelectedIds(new Set());
                    setView('my_music');
                  }}
                  className="min-w-[44px] min-h-[44px] -mr-1 px-2 flex items-center justify-end text-[13.5px] font-medium text-[#9E8EC4] hover:text-white transition cursor-pointer"
                >
                  Done
                </button>
              </div>

              {/* Selectable Circle Song List */}
              <div className="flex-1 overflow-y-auto px-4 py-1">
                {myPlaylist.length === 0 ? (
                  <div className="h-full min-h-[220px] flex items-center justify-center text-[13px] text-[#9E8EC4]">
                    No songs to delete
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {myPlaylist.map((track) => {
                      const isChecked = deleteSelectedIds.has(track.id);
                      return (
                        <button
                          key={track.id}
                          type="button"
                          onClick={() => toggleDeleteSelect(track.id)}
                          className="w-full min-h-[58px] py-2.5 flex items-center gap-3.5 text-left cursor-pointer active:bg-white/[0.03] transition"
                        >
                          <span
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                              isChecked
                                ? 'bg-[#A855F7] border-[#A855F7] text-white'
                                : 'border-[#7E6DA8] bg-transparent text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>

                          <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-medium text-white truncate">
                              {track.title}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#9E8EC4] truncate">
                              <span className="truncate">{track.artist || 'Unknown artist'}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums shrink-0">
                                {formatDuration(track.duration || 0)}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bottom Bar: Select all (left) · Delete (X) (right) */}
              <div className="px-4 py-3 border-t border-white/[0.07] bg-[#140B25] flex items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  disabled={myPlaylist.length === 0}
                  onClick={toggleDeleteSelectAll}
                  className="min-h-[44px] flex items-center gap-2.5 text-[14px] font-medium text-white disabled:opacity-40 cursor-pointer"
                >
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition ${
                      allDeleteSelected
                        ? 'bg-[#A855F7] border-[#A855F7] text-white'
                        : 'border-[#7E6DA8] bg-transparent text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                  <span>Select all</span>
                </button>

                <button
                  type="button"
                  disabled={deleteSelectedIds.size === 0}
                  onClick={handleConfirmDelete}
                  className={`h-10 px-6 rounded-full text-[14px] font-semibold tabular-nums transition cursor-pointer ${
                    deleteSelectedIds.size > 0
                      ? 'bg-gradient-to-r from-[#E11D48] to-[#F43F5E] text-white shadow-[0_6px_18px_rgba(244,63,94,0.35)] active:scale-[0.98]'
                      : 'bg-[#2C1E4B] text-[#7D6DA4] cursor-not-allowed'
                  }`}
                >
                  Delete ({deleteSelectedIds.size})
                </button>
              </div>
            </>
          )}

          {/* ===============================================================
              VIEW 3: "< Add" & "Scan" Multi-Select Screen
             =============================================================== */}
          {view === 'add_music' && (
            <>
              {/* Header: "< Add" left · "Scan" right */}
              <div className="h-12 px-4 flex items-center justify-between border-b border-white/[0.07] shrink-0">
                <button
                  type="button"
                  onClick={() => setView('my_music')}
                  className="min-h-[44px] -ml-2 pr-3 flex items-center gap-1 text-white hover:text-[#D8B4FE] transition cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                  <span className="text-[16px] font-semibold">Add</span>
                </button>

                <button
                  type="button"
                  disabled={isScanning}
                  onClick={handleRunScan}
                  className="min-w-[44px] min-h-[44px] -mr-1 px-2.5 flex items-center justify-end text-[14px] font-semibold text-[#C4B5FD] hover:text-white disabled:opacity-45 transition cursor-pointer"
                >
                  {isScanning ? 'Scanning...' : 'Scan'}
                </button>
              </div>

              {/* Search & Notice Row (when songs exist and not mid-scan) */}
              {!isScanning && (scannedTracks.length > 0 || scanNotice) && (
                <div className="px-4 pt-3 pb-2 shrink-0 space-y-2">
                  {scannedTracks.length > 0 && (
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-[#9E8EC4] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={scanQuery}
                          onChange={(e) => setScanQuery(e.target.value)}
                          placeholder="Search songs or singers"
                          className="w-full h-9 pl-9 pr-8 rounded-full bg-[#2B1D49] border border-white/10 focus:border-[#A855F7]/70 focus:outline-none text-[12.5px] text-white placeholder-[#9E8EC4]"
                        />
                        {scanQuery && (
                          <button
                            type="button"
                            onClick={() => setScanQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9E8EC4] hover:text-white cursor-pointer"
                            aria-label="Clear scan search"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={triggerBrowseFiles}
                        className="h-9 px-3 rounded-full bg-[#2B1D49] hover:bg-[#38265E] border border-white/10 text-[12px] font-medium text-[#D8B4FE] flex items-center gap-1.5 shrink-0 transition cursor-pointer"
                        title="Browse device MP3 files"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>Browse</span>
                      </button>
                    </div>
                  )}

                  {scanNotice && (
                    <div className="py-2 px-3 rounded-xl bg-amber-500/15 border border-amber-400/30 text-[11.5px] text-amber-200 flex items-center gap-2">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span className="leading-tight">{scanNotice}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Body: "Scanning..." Phone-Scan Animation OR Scanned Songs Checklist */}
              <div className="flex-1 overflow-y-auto px-4 pb-3">
                {isScanning ? (
                  <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center gap-5 py-8">
                    {/* Phone-Scan Radar Animation */}
                    <div className="relative w-32 h-32 flex items-center justify-center">
                      <motion.div
                        animate={{ scale: [0.85, 1.35], opacity: [0.55, 0] }}
                        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
                        className="absolute inset-0 rounded-full border-2 border-[#A855F7]/60"
                      />
                      <motion.div
                        animate={{ scale: [0.85, 1.35], opacity: [0.45, 0] }}
                        transition={{
                          duration: 1.6,
                          repeat: Infinity,
                          ease: 'easeOut',
                          delay: 0.75,
                        }}
                        className="absolute inset-0 rounded-full border border-[#C084FC]/50"
                      />

                      {/* Stylized Phone Body */}
                      <div className="relative w-16 h-24 rounded-[16px] bg-gradient-to-b from-[#34205E] to-[#20123D] border-2 border-[#A78BFA]/70 shadow-[0_0_28px_rgba(168,85,247,0.45)] overflow-hidden flex flex-col items-center justify-center">
                        <div className="absolute top-1.5 w-6 h-1 rounded-full bg-white/25" />
                        <Music2 className="w-6 h-6 text-[#D8B4FE]" />
                        {/* Sweeping Scan Beam */}
                        <motion.div
                          animate={{ y: [-38, 38, -38] }}
                          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                          className="absolute inset-x-0 h-5 bg-gradient-to-b from-transparent via-[#C084FC]/70 to-transparent pointer-events-none"
                        />
                        <div className="absolute bottom-1.5 w-5 h-0.5 rounded-full bg-white/25" />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <p className="text-[16px] font-semibold text-white tracking-wide">
                        Scanning...
                      </p>
                      <p className="text-[12px] text-[#A897CE]">
                        {scanStatusText || 'Searching your phone for MP3 & audio files'}
                      </p>
                    </div>
                  </div>
                ) : filteredScanned.length === 0 ? (
                  <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-5 gap-3">
                    <div className="w-16 h-16 rounded-full bg-[#2B1C4A] border border-[#8B5CF6]/30 flex items-center justify-center text-[#C4B5FD]">
                      <Music2 className="w-7 h-7" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-[14.5px] font-semibold text-white">
                        {scannedTracks.length === 0
                          ? 'Scan your device for music'
                          : 'No matching scanned songs'}
                      </p>
                      <p className="text-[12px] text-[#9E8EC4] max-w-[250px] leading-relaxed">
                        {scannedTracks.length === 0
                          ? 'Tap Scan at the top right to find local MP3 files, or browse files directly.'
                          : 'Try searching another title or artist.'}
                      </p>
                    </div>
                    {scannedTracks.length === 0 && (
                      <div className="flex items-center gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={handleRunScan}
                          className="h-10 px-5 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#A855F7] text-white text-[13px] font-semibold shadow-[0_6px_18px_rgba(139,92,246,0.35)] active:scale-[0.98] transition cursor-pointer"
                        >
                          Scan now
                        </button>
                        <button
                          type="button"
                          onClick={triggerBrowseFiles}
                          className="h-10 px-4 rounded-full bg-[#2B1D49] hover:bg-[#38265E] border border-white/10 text-[#D8B4FE] text-[13px] font-medium flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <FolderOpen className="w-4 h-4" />
                          <span>Browse files</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {filteredScanned.map((track) => {
                      const isChecked = scanSelectedIds.has(track.id);
                      const alreadyAdded = existingTitleSet.has(track.title.trim().toLowerCase());

                      return (
                        <button
                          key={track.id}
                          type="button"
                          onClick={() => toggleScanSelect(track.id)}
                          className="w-full min-h-[58px] py-2.5 flex items-center gap-3.5 text-left cursor-pointer active:bg-white/[0.03] transition"
                        >
                          <span
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                              isChecked
                                ? 'bg-[#A855F7] border-[#A855F7] text-white'
                                : 'border-[#7E6DA8] bg-transparent text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>

                          <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-medium text-white truncate">
                              {track.title}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#9E8EC4] truncate">
                              <span className="truncate">{track.artist}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums shrink-0">
                                {formatDuration(track.duration)}
                              </span>
                              {alreadyAdded && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#C4B5FD] shrink-0">Added</span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bottom Bar: Select all (left) · Add (X) (right) */}
              <div className="px-4 py-3 border-t border-white/[0.07] bg-[#140B25] flex items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  disabled={filteredScanned.length === 0 || isScanning}
                  onClick={toggleScanSelectAll}
                  className="min-h-[44px] flex items-center gap-2.5 text-[14px] font-medium text-white disabled:opacity-40 cursor-pointer"
                >
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition ${
                      allScannedSelected
                        ? 'bg-[#A855F7] border-[#A855F7] text-white'
                        : 'border-[#7E6DA8] bg-transparent text-transparent'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                  <span>Select all</span>
                </button>

                <button
                  type="button"
                  disabled={scanSelectedIds.size === 0 || isAddingSelected || isScanning}
                  onClick={handleConfirmAddScanned}
                  className={`h-10 px-6 rounded-full text-[14px] font-semibold tabular-nums flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    scanSelectedIds.size > 0 && !isScanning
                      ? 'bg-gradient-to-r from-[#8B5CF6] to-[#A855F7] hover:brightness-110 text-white shadow-[0_6px_18px_rgba(139,92,246,0.38)] active:scale-[0.98]'
                      : 'bg-[#2C1E4B] text-[#7D6DA4] cursor-not-allowed'
                  }`}
                >
                  {isAddingSelected ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Adding...</span>
                    </>
                  ) : (
                    <span>Add ({scanSelectedIds.size})</span>
                  )}
                </button>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
