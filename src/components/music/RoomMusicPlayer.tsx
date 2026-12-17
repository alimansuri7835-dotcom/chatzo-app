import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  ListMusic,
  SlidersHorizontal,
  X,
  Volume2,
  VolumeX,
  Lock,
  Disc3,
  ChevronDown,
  Minus,
  Plus,
} from 'lucide-react';
import {
  isValidAudioFile,
  UseRoomMusicReturn,
} from '../../hooks/useRoomMusic';
import { useApp } from '../../context/AppContext';
import { MusicSheetView, MyMusicSheet } from './MyMusicSheet';

interface RoomMusicPlayerProps {
  roomMusic: UseRoomMusicReturn;
  isOpen: boolean;
  isMinimized?: boolean;
  onMinimize?: () => void;
  onOpenFull?: () => void;
  onClose: () => void;
}

function formatTime(seconds: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) return '0:00';
  const totalSecs = Math.floor(seconds);
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const SkyBlueMusicNoteIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 100 100" className={className}>
    <circle cx="50" cy="50" r="46" fill="#d8eefb" opacity="0.9" />
    <circle cx="50" cy="50" r="42.5" fill="#2cb5f8" />
    <path
      d="M 41 25.5 L 68.5 20.5 L 68.5 64 C 68.5 70.5 62.5 75.5 55.5 75 C 49.5 74.5 45.5 70 46 64.5 C 46.5 58.5 52.5 54.5 58.5 55 C 60 55.1 61.4 55.5 62.5 56.2 L 62.5 32.5 L 44.5 36 L 44.5 68.5 C 44.5 75 38.5 80 31.5 79.5 C 25.5 79 21.5 74.5 22 69 C 22.5 63 28.5 59 34.5 59.5 C 36 59.6 37.4 60 38.5 60.7 L 41 25.5 Z"
      fill="#ffffff"
    />
  </svg>
);

export const RoomMusicPlayer: React.FC<RoomMusicPlayerProps> = ({
  roomMusic,
  isOpen,
  isMinimized = false,
  onMinimize,
  onOpenFull,
  onClose,
}) => {
  const {
    musicState,
    currentTimeSec,
    durationSec,
    localVolume,
    canControlMusic,
    canStopRoomMusic,
    isHostRole,
    myPlaylist,
    isAutoplayBlocked,
    isLockedByOther,
    activeControllerLabel,
    lockNotice,
    unlockAutoplay,
    setLocalVolume,
    playPause,
    stopAndCloseMusic,
    seekTo,
    nextTrack,
    prevTrack,
    toggleLoop,
    toggleShuffle,
    addLocalFilesToPlaylist,
  } = roomMusic;

  const { showToast } = useApp();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [sheetInitialView, setSheetInitialView] = useState<MusicSheetView>('my_music');
  const [isEqualizerOpen, setIsEqualizerOpen] = useState(false);
  const [prevVolumeBeforeMute, setPrevVolumeBeforeMute] = useState<number>(0.8);

  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);

  // Minimize music player when tapping anywhere outside on the display
  useEffect(() => {
    if (!isOpen || isSheetOpen || !onMinimize) return;
    let active = false;
    const armTimer = window.setTimeout(() => {
      active = true;
    }, 0);

    const handleOutsidePointerDown = (event: PointerEvent) => {
      if (!active) return;
      const target = event.target as Node | null;
      if (!target) return;
      if (playerContainerRef.current && playerContainerRef.current.contains(target)) {
        return;
      }
      setIsEqualizerOpen(false);
      onMinimize();
    };

    document.addEventListener('pointerdown', handleOutsidePointerDown, true);
    return () => {
      window.clearTimeout(armTimer);
      document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
    };
  }, [isOpen, isSheetOpen, onMinimize]);

  const isControlBlocked = !canControlMusic || isLockedByOther;
  const isRoomMusicActive = Boolean(
    musicState.currentTrackId && (musicState.isPlaying || musicState.activeControllerUid)
  );
  const isStopBlockedByHost = isRoomMusicActive && !canStopRoomMusic;

  const hasOwnTracks = myPlaylist.length > 0;
  const hasRealTitle = Boolean(
    musicState.title && musicState.title !== 'No Song Selected'
  );
  const hasVisibleTrack = Boolean(isRoomMusicActive || (hasOwnTracks && hasRealTitle));
  const effectiveDuration = hasVisibleTrack
    ? Math.max(durationSec || musicState.duration || 1, 1)
    : 1;
  const progressPercent = hasVisibleTrack
    ? Math.min(100, Math.max(0, (currentTimeSec / effectiveDuration) * 100))
    : 0;
  const volumePercent = Math.round(Math.max(0, Math.min(1, localVolume)) * 100);

  const trackTitleText =
    hasVisibleTrack && hasRealTitle ? musicState.title : 'My Music';
  const trackArtistText =
    hasVisibleTrack && (musicState.artist || activeControllerLabel)
      ? musicState.artist || activeControllerLabel || 'Device Music'
      : hasOwnTracks
      ? `${myPlaylist.length} songs ready`
      : 'Tap playlist icon to add songs';

  const openMusicSheet = (targetView: MusicSheetView = 'my_music') => {
    setIsEqualizerOpen(false);
    setSheetInitialView(targetView);
    setIsSheetOpen(true);
  };

  const handleCompleteStopAndClose = async () => {
    setIsEqualizerOpen(false);
    setIsSheetOpen(false);
    if (isRoomMusicActive && !canStopRoomMusic) {
      await stopAndCloseMusic();
      if (!canControlMusic) {
        onClose();
      }
      return;
    }
    await stopAndCloseMusic();
    onClose();
  };

  const handlePlayPauseOrOpenLibrary = () => {
    if (isControlBlocked) {
      playPause();
      return;
    }
    if (musicState.isPlaying && isHostRole && musicState.activeControllerRole === 'admin') {
      playPause();
      return;
    }
    if (!hasOwnTracks && !isRoomMusicActive) {
      openMusicSheet('my_music');
      return;
    }
    playPause();
  };

  const handleSeekClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressBarRef.current || !hasVisibleTrack) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const clickX = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const ratio = clickX / rect.width;
    seekTo(ratio * effectiveDuration);
  };

  const handleToggleMuteVolume = () => {
    if (localVolume > 0.01) {
      setPrevVolumeBeforeMute(localVolume);
      setLocalVolume(0);
    } else {
      setLocalVolume(prevVolumeBeforeMute > 0.05 ? prevVolumeBeforeMute : 0.8);
    }
  };

  const handleAdjustVolume = (delta: number) => {
    const next = Math.max(0, Math.min(1, Math.round((localVolume + delta) * 100) / 100));
    setLocalVolume(next);
  };

  const handleMinimizePlayer = () => {
    setIsEqualizerOpen(false);
    onMinimize?.();
  };

  const handleAddScannedFiles = async (selectedFiles: File[]): Promise<number> => {
    if (selectedFiles.length === 0) return 0;

    const validAudioFiles = selectedFiles.filter((file) => isValidAudioFile(file));
    const invalidCount = selectedFiles.length - validAudioFiles.length;

    if (validAudioFiles.length === 0) {
      showToast('Please choose valid MP3, M4A, WAV, AAC, or OGG audio files.', 'error');
      return 0;
    }

    try {
      const addedCount = await addLocalFilesToPlaylist(validAudioFiles, !isLockedByOther);
      if (addedCount > 0) {
        const msg =
          addedCount === 1
            ? '1 song added to My Music'
            : `${addedCount} songs added to My Music`;
        showToast(
          invalidCount > 0 ? `${msg} (${invalidCount} skipped)` : msg,
          'success'
        );
      }
      return addedCount;
    } catch (err: any) {
      showToast(err?.message || 'Failed to add selected audio files.', 'error');
      return 0;
    }
  };

  // When player is completely closed and not minimized, render nothing (audio playback lives on body-mounted element in useRoomMusic)
  if (!isOpen && !isMinimized) {
    return null;
  }

  // Minimized floating dark-purple pill
  if (!isOpen && isMinimized) {
    return (
      <>
        <motion.div
          drag
          dragMomentum={false}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="fixed top-20 right-3 z-[120] select-none"
        >
          <div className="h-9 flex items-center gap-2 px-2.5 rounded-full bg-[#24143E]/95 backdrop-blur-xl border border-[#8B5CF6]/35 shadow-[0_8px_24px_rgba(10,4,22,0.5)] text-white">
            <button
              type="button"
              onClick={() => onOpenFull?.()}
              className="h-full flex items-center gap-2 text-left cursor-pointer"
              title="Open Music Player"
            >
              <Disc3
                className={`w-4 h-4 text-[#C084FC] shrink-0 ${
                  musicState.isPlaying ? 'animate-spin' : ''
                }`}
              />
              <span className="text-[11px] font-semibold text-white max-w-[105px] truncate">
                {trackTitleText}
              </span>
            </button>

            <button
              type="button"
              onClick={handlePlayPauseOrOpenLibrary}
              className="w-6 h-6 shrink-0 rounded-full bg-[#8B5CF6] text-white flex items-center justify-center cursor-pointer"
              aria-label={musicState.isPlaying ? 'Pause' : 'Play'}
            >
              {musicState.isPlaying ? (
                <Pause className="w-3 h-3 fill-current" />
              ) : (
                <Play className="w-3 h-3 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleCompleteStopAndClose}
              className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center transition cursor-pointer ${
                isStopBlockedByHost
                  ? 'text-white/30 cursor-not-allowed'
                  : 'text-[#C4B5FD] hover:text-white'
              }`}
              title="Stop & Close"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </motion.div>

        <MyMusicSheet
          isOpen={isSheetOpen}
          initialView={sheetInitialView}
          onClose={() => setIsSheetOpen(false)}
          roomMusic={roomMusic}
          onAddScannedFiles={handleAddScannedFiles}
        />
      </>
    );
  }

  return (
    <>
      <AnimatePresence>
        <motion.div
          ref={playerContainerRef}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-[68px] left-1/2 -translate-x-1/2 z-[120] w-[94vw] max-w-[412px] select-none"
        >
          {/* Autoplay Unlock Strip (only when browser blocks autoplay for listeners) */}
          {isAutoplayBlocked && musicState.isPlaying && (
            <button
              type="button"
              onClick={unlockAutoplay}
              className="w-full mb-1.5 py-1.5 px-3 rounded-xl bg-[#2A184A]/95 border border-[#A855F7]/40 text-[11px] font-medium text-[#E9D5FF] flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-[#C084FC] shrink-0" />
              <span>Tap to sync & listen to live room music</span>
            </button>
          )}

          {/* Host/Admin Lock Notice */}
          {(isLockedByOther || lockNotice) && (
            <div className="mb-1.5 py-1.5 px-3 rounded-xl bg-[#26143F]/95 border border-amber-400/35 text-[11px] font-medium text-amber-200 flex items-center gap-1.5 shadow-lg">
              <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">
                {lockNotice ||
                  (musicState.activeControllerRole === 'host'
                    ? 'Host is playing room music'
                    : `${activeControllerLabel} is playing room music`)}
              </span>
            </div>
          )}

          {/* Compact Equalizer & Volume Popover (toggled via right-side equalizer icon) */}
          <AnimatePresence>
            {isEqualizerOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.15 }}
                className="mb-2 px-3.5 py-3 rounded-2xl bg-[#23143D]/98 backdrop-blur-xl border border-[#8B5CF6]/30 shadow-[0_12px_30px_rgba(9,4,22,0.55)] text-white space-y-2.5"
              >
                {/* Volume Slider Row */}
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleToggleMuteVolume}
                    className="w-7 h-7 rounded-full bg-white/[0.08] hover:bg-white/[0.14] flex items-center justify-center text-[#D8B4FE] shrink-0 cursor-pointer"
                    aria-label={volumePercent === 0 ? 'Unmute music' : 'Mute music'}
                  >
                    {volumePercent === 0 ? (
                      <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <div className="relative flex-1 h-1.5 rounded-full bg-[#3D2766] flex items-center">
                    <div
                      style={{ width: `${volumePercent}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#C084FC]"
                    />
                    <div
                      style={{ left: `calc(${volumePercent}% - 6px)` }}
                      className="pointer-events-none absolute w-3 h-3 rounded-full bg-white shadow"
                    />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={volumePercent}
                      onChange={(e) => setLocalVolume(Number(e.target.value) / 100)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      aria-label="Music volume"
                    />
                  </div>

                  <span className="w-8 text-right text-[11px] font-medium text-[#C4B5FD] tabular-nums shrink-0">
                    {volumePercent}%
                  </span>
                </div>

                {/* Shuffle & Repeat Playback Mode Controls */}
                <div className="flex items-center justify-between pt-0.5 border-t border-white/[0.07]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleShuffle}
                      className={`h-7 px-2.5 rounded-lg text-[11.5px] font-medium flex items-center gap-1.5 transition cursor-pointer ${
                        musicState.isShuffle
                          ? 'bg-[#8B5CF6]/30 text-[#E9D5FF] border border-[#A855F7]/50'
                          : 'bg-white/[0.05] text-[#A897CE] hover:text-white'
                      }`}
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>Shuffle</span>
                    </button>

                    <button
                      type="button"
                      onClick={toggleLoop}
                      className={`h-7 px-2.5 rounded-lg text-[11.5px] font-medium flex items-center gap-1.5 transition cursor-pointer ${
                        musicState.isLooping
                          ? 'bg-[#8B5CF6]/30 text-[#E9D5FF] border border-[#A855F7]/50'
                          : 'bg-white/[0.05] text-[#A897CE] hover:text-white'
                      }`}
                    >
                      <Repeat className="w-3.5 h-3.5" />
                      <span>Repeat</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleCompleteStopAndClose}
                    className={`h-7 px-2.5 rounded-lg text-[11.5px] font-medium transition cursor-pointer ${
                      isStopBlockedByHost
                        ? 'text-white/30 cursor-not-allowed'
                        : 'text-rose-300 hover:bg-rose-500/15'
                    }`}
                  >
                    Stop
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ===============================================================
              1. COMPACT BOTTOM DARK-PURPLE MINI MUSIC PLAYER BAR
             =============================================================== */}
          <div className="rounded-[20px] bg-gradient-to-r from-[#24133F]/96 via-[#2E1A53]/96 to-[#21113B]/96 backdrop-blur-xl border border-[#8B5CF6]/30 shadow-[0_14px_38px_rgba(9,4,22,0.58)] px-3.5 py-2.5 text-white">
            {/* Top Row: Song Title & Artist + Close */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => openMusicSheet('my_music')}
                className="min-w-0 flex-1 flex items-center gap-2.5 text-left cursor-pointer"
              >
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#A855F7] border border-white/20 flex items-center justify-center shrink-0 shadow-sm">
                  <Disc3
                    className={`w-4.5 h-4.5 text-white ${
                      musicState.isPlaying ? 'animate-spin' : ''
                    }`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-white truncate leading-tight">
                    {trackTitleText}
                  </p>
                  <p className="text-[11px] text-[#B8A9D9] truncate leading-tight mt-0.5">
                    {trackArtistText}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                {onMinimize && (
                  <button
                    type="button"
                    onClick={handleMinimizePlayer}
                    aria-label="Minimize music player"
                    title="Minimize music player"
                    className="w-7 h-7 rounded-full flex items-center justify-center text-[#C4B5FD] hover:text-white hover:bg-white/10 active:scale-90 transition cursor-pointer"
                  >
                    <ChevronDown className="w-4.5 h-4.5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCompleteStopAndClose}
                  aria-label="Close music player"
                  title={
                    isStopBlockedByHost
                      ? 'Only Host can stop music while Host is playing'
                      : 'Stop music and close player'
                  }
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition cursor-pointer ${
                    isStopBlockedByHost
                      ? 'text-white/30 cursor-not-allowed'
                      : 'text-[#A897CE] hover:text-white hover:bg-white/10'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrubber Row: Current Time · Interactive Progress Bar · Total Time */}
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[10.5px] font-medium text-[#B8A9D9] tabular-nums min-w-[42px] shrink-0">
                {formatTime(hasVisibleTrack ? currentTimeSec : 0)}
              </span>

              <div
                ref={progressBarRef}
                onClick={handleSeekClick}
                className="relative flex-1 h-4 flex items-center cursor-pointer"
              >
                <div className="w-full h-1 rounded-full bg-white/15 overflow-hidden">
                  <div
                    style={{ width: `${progressPercent}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#D8B4FE]"
                  />
                </div>
                <div
                  style={{ left: `calc(${progressPercent}% - 5px)` }}
                  className="pointer-events-none absolute w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_rgba(216,180,254,0.85)]"
                />
              </div>

              <span className="text-[10.5px] font-medium text-[#B8A9D9] tabular-nums min-w-[42px] text-right shrink-0">
                {formatTime(hasVisibleTrack ? effectiveDuration : 0)}
              </span>
            </div>

            {/* Controls Row: Prev / Play-Pause / Next + Right-Side Playlist/Queue & Equalizer */}
            <div className="mt-1.5 flex items-center justify-between">
              {/* Left balance spacer / playback mode status */}
              <div className="w-16 flex items-center gap-1">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  aria-label="Toggle shuffle"
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer ${
                    musicState.isShuffle
                      ? 'text-[#D8B4FE] bg-white/10'
                      : 'text-[#8D7CB5] hover:text-white'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Center Transport Controls: Previous / Play-Pause / Next */}
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => (hasOwnTracks ? prevTrack() : openMusicSheet('my_music'))}
                  aria-label="Previous song"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#E9D5FF] hover:text-white active:scale-90 transition cursor-pointer"
                >
                  <SkipBack className="w-4.5 h-4.5 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={handlePlayPauseOrOpenLibrary}
                  aria-label={musicState.isPlaying ? 'Pause song' : 'Play song'}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition active:scale-95 cursor-pointer ${
                    isControlBlocked
                      ? 'bg-white/15 text-[#B8A9D9]'
                      : 'bg-gradient-to-br from-[#8B5CF6] to-[#A855F7] text-white shadow-[0_4px_16px_rgba(139,92,246,0.48)] hover:brightness-110'
                  }`}
                >
                  {musicState.isPlaying ? (
                    <Pause className="w-4.5 h-4.5 fill-current" />
                  ) : (
                    <Play className="w-4.5 h-4.5 fill-current ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => (hasOwnTracks ? nextTrack() : openMusicSheet('my_music'))}
                  aria-label="Next song"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#E9D5FF] hover:text-white active:scale-90 transition cursor-pointer"
                >
                  <SkipForward className="w-4.5 h-4.5 fill-current" />
                </button>
              </div>

              {/* Right-Side Playlist/Queue & Equalizer Icons */}
              <div className="w-16 flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => openMusicSheet('my_music')}
                  aria-label="Open My Music playlist"
                  title="My Music"
                  className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-[#E9D5FF] hover:text-white active:scale-95 transition cursor-pointer"
                >
                  <ListMusic className="w-4.5 h-4.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsEqualizerOpen((v) => !v)}
                  aria-label="Audio equalizer and volume"
                  title="Equalizer & Volume"
                  className={`w-8 h-8 rounded-full flex items-center justify-center active:scale-95 transition cursor-pointer ${
                    isEqualizerOpen
                      ? 'bg-[#8B5CF6]/35 text-white'
                      : 'hover:bg-white/10 text-[#E9D5FF] hover:text-white'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Direct Volume Control Bar: Mute · Decrease · Slider · Increase · % */}
            <div className="mt-2 pt-2 border-t border-white/[0.08] flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMuteVolume}
                aria-label={volumePercent === 0 ? 'Unmute music' : 'Mute music'}
                title={volumePercent === 0 ? 'Unmute' : 'Mute'}
                className="w-6 h-6 rounded-full bg-white/[0.08] hover:bg-white/[0.15] flex items-center justify-center text-[#D8B4FE] shrink-0 transition cursor-pointer"
              >
                {volumePercent === 0 ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleAdjustVolume(-0.1)}
                aria-label="Decrease volume"
                className="w-6 h-6 rounded-full bg-white/[0.07] hover:bg-white/[0.15] flex items-center justify-center text-[#C4B5FD] hover:text-white active:scale-90 shrink-0 transition cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>

              <div className="relative flex-1 h-4 flex items-center">
                <div className="w-full h-1.5 rounded-full bg-[#3D2766] overflow-hidden">
                  <div
                    style={{ width: `${volumePercent}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#D8B4FE]"
                  />
                </div>
                <div
                  style={{ left: `calc(${volumePercent}% - 6px)` }}
                  className="pointer-events-none absolute w-3 h-3 rounded-full bg-white shadow-[0_0_8px_rgba(216,180,254,0.85)]"
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volumePercent}
                  onChange={(e) => setLocalVolume(Number(e.target.value) / 100)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  aria-label="Music volume control"
                />
              </div>

              <button
                type="button"
                onClick={() => handleAdjustVolume(0.1)}
                aria-label="Increase volume"
                className="w-6 h-6 rounded-full bg-white/[0.07] hover:bg-white/[0.15] flex items-center justify-center text-[#C4B5FD] hover:text-white active:scale-90 shrink-0 transition cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>

              <span className="w-8 text-right text-[10.5px] font-medium text-[#C4B5FD] tabular-nums shrink-0">
                {volumePercent}%
              </span>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Unified Dark-Purple My Music / Delete Music / < Add & Scan Bottom Sheet */}
      <MyMusicSheet
        isOpen={isSheetOpen}
        initialView={sheetInitialView}
        onClose={() => setIsSheetOpen(false)}
        roomMusic={roomMusic}
        onAddScannedFiles={handleAddScannedFiles}
      />
    </>
  );
};
