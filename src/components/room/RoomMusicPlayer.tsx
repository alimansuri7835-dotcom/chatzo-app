import React, { useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Volume1,
  VolumeX,
  Music,
  AlertCircle,
  X,
  Plus,
  Trash2,
  Minimize2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { SongTrack } from '../../types';
import { AddMusicModal } from './AddMusicModal';
import { soundEngine } from '../../utils/soundEffects';

interface RoomMusicPlayerProps {
  onClose?: () => void;
}

export const RoomMusicPlayer: React.FC<RoomMusicPlayerProps> = ({ onClose }) => {
  const {
    tracks,
    currentTrack,
    currentTrackIndex,
    isMusicPlaying,
    musicProgress,
    musicCurrentTime,
    musicDuration,
    musicVolume,
    musicError,
    setIsMusicMinimized,
    playTrack,
    toggleMusic,
    nextTrack,
    prevTrack,
    seekMusic,
    seekDelta,
    setMusicVolume,
    removeTrack,
    clearAllTracks,
  } = useApp();

  const progressBarRef = useRef<HTMLDivElement>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [swipeNotice, setSwipeNotice] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragProgress, setDragProgress] = useState<number | null>(null);
  const [previousVolume, setPreviousVolume] = useState<number>(0.8);

  const activeDuration = Math.max(1, musicDuration || currentTrack?.duration || 180);

  // Format seconds to mm:ss or h:mm:ss
  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '00:00';
    const totalSecs = Math.floor(secs);
    const h = Math.floor(totalSecs / 3600);
    const m = Math.floor((totalSecs % 3600) / 60);
    const s = Math.floor(totalSecs % 60);
    const mm = m < 10 ? `0${m}` : `${m}`;
    const ss = s < 10 ? `0${s}` : `${s}`;
    if (h > 0) {
      return `${h}:${mm}:${ss}`;
    }
    return `${mm}:${ss}`;
  };

  const displayProgress = isDragging && dragProgress !== null ? dragProgress : musicProgress;
  const displayCurrentTime =
    isDragging && dragProgress !== null
      ? (dragProgress / 100) * activeDuration
      : musicCurrentTime;

  // Touch swipe gesture for -15s / +15s seeking on the player card
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;
    const diffX = touchEndX - touchStartXRef.current;
    const diffY = touchEndY - (touchStartYRef.current || touchEndY);

    if (Math.abs(diffX) > 45 && Math.abs(diffX) > Math.abs(diffY)) {
      if (diffX > 0) {
        seekDelta(15);
        showSwipeNotice('+15 sec');
      } else {
        seekDelta(-15);
        showSwipeNotice('−15 sec');
      }
    }
    touchStartXRef.current = null;
    touchStartYRef.current = null;
  };

  const showSwipeNotice = (text: string) => {
    setSwipeNotice(text);
    setTimeout(() => {
      setSwipeNotice((current) => (current === text ? null : current));
    }, 1100);
  };

  // Progress Bar Click & Drag Seek Calculation (Single Unified Pointer Pipeline)
  const calculateProgressFromEvent = (clientX: number) => {
    if (!progressBarRef.current) return 0;
    const rect = progressBarRef.current.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const clickX = clientX - rect.left;
    const clampedX = Math.max(0, Math.min(rect.width, clickX));
    return (clampedX / rect.width) * 100;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    setIsDragging(true);
    const p = calculateProgressFromEvent(e.clientX);
    setDragProgress(p);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!isDragging) return;
    const p = calculateProgressFromEvent(e.clientX);
    setDragProgress(p);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!isDragging) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    const finalProgress = calculateProgressFromEvent(e.clientX);
    setIsDragging(false);
    setDragProgress(null);
    seekMusic(finalProgress, false);
  };

  // Toggle Mute / Volume
  const handleVolumeToggle = () => {
    if (musicVolume > 0) {
      setPreviousVolume(musicVolume);
      setMusicVolume(0);
    } else {
      setMusicVolume(previousVolume > 0 ? previousVolume : 0.8);
    }
  };

  const handleMinimize = () => {
    setIsMusicMinimized(true);
    onClose?.();
  };

  return (
    <div className="space-y-4 text-[#0F172A]">
      {/* Top Modal Header with Live Song Count Badge & Minimize Button */}
      <div className="flex items-center justify-between pb-2.5 border-b border-[#E2E8F0]">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] shadow-sm">
            <Music className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-sm font-black tracking-wide text-[#0F172A]">Chatroom Music Player</h3>
              <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] font-black text-[#4F46E5] tabular-nums">
                {tracks.length} {tracks.length === 1 ? 'Song' : 'Songs'}
              </span>
            </div>
            <p className="text-[10px] text-[#64748B] tabular-nums">
              {tracks.length > 0
                ? `Playing Song ${Math.min(currentTrackIndex + 1, tracks.length)} of ${tracks.length} • Click bar to seek`
                : 'No songs in queue • Tap Add Music to add your song'}
            </p>
          </div>
        </div>
        {onClose && (
          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={handleMinimize}
              className="px-2.5 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[#4F46E5] text-[10px] font-black flex items-center space-x-1 transition active:scale-95 cursor-pointer"
              title="Minimize Music to Top Header (Next to 0/5)"
            >
              <Minimize2 className="w-3 h-3" />
              <span>Minimize</span>
            </button>
            <button
              type="button"
              onClick={handleMinimize}
              className="p-1.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition active:scale-95 cursor-pointer"
              title="Close / Minimize Music Player"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Playback Error Alert Banner */}
      {musicError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-[#BE123C] text-xs flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-[#E11D48] shrink-0" />
            <span>{musicError}. Tap any track below to play.</span>
          </div>
          <button
            onClick={() => nextTrack()}
            className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-[#E11D48] hover:bg-rose-700 text-white transition active:scale-95 cursor-pointer"
          >
            Try Next
          </button>
        </div>
      )}

      {/* Main Track Card with Interactive Click-to-Seek Bar */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative rounded-2xl p-4 bg-gradient-to-br from-[#EEF2FF] via-[#F8FAFC] to-[#F5F3FF] border border-[#E2E8F0] shadow-sm overflow-hidden select-none"
      >
        {/* Temporary Animated Swipe Overlay */}
        <AnimatePresence>
          {swipeNotice && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-0 bg-white/85 backdrop-blur-xs flex flex-col items-center justify-center z-30 pointer-events-none"
            >
              <div className="px-4 py-2 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-sm shadow-md flex items-center space-x-2">
                <span>{swipeNotice}</span>
              </div>
              <span className="text-[10px] text-[#475569] mt-1 font-semibold">Seeked &amp; Playing</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Track Info & Vinyl Artwork */}
        <div className="flex items-center space-x-3.5">
          {/* Animated Spinning Vinyl Disc */}
          <div className="relative shrink-0">
            <div
              className={`w-16 h-16 rounded-full p-1 bg-gradient-to-tr from-[#6366F1] via-[#8B5CF6] to-pink-500 shadow-md ${
                isMusicPlaying && tracks.length > 0 ? 'animate-spin' : ''
              }`}
              style={{ animationDuration: '8s' }}
            >
              <img
                src={currentTrack.cover}
                alt={currentTrack.title}
                className="w-full h-full rounded-full object-cover bg-white"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-4 h-4 rounded-full bg-white border border-[#CBD5E1] shadow-inner"></div>
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
              <span className="text-[9px] uppercase tracking-wider font-black px-1.5 py-0.5 rounded bg-indigo-50 text-[#4F46E5] border border-indigo-200">
                {currentTrack.category}
              </span>
              <span className="text-[9px] text-[#059669] font-bold bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded tabular-nums">
                Total: {tracks.length} {tracks.length === 1 ? 'Song' : 'Songs'}
              </span>
            </div>
            <h3 className="text-base font-black text-[#0F172A] truncate mt-1 leading-tight">
              {tracks.length > 0 ? currentTrack.title : 'No Song Selected'}
            </h3>
            <p className="text-xs text-[#64748B] truncate">
              {tracks.length > 0 ? currentTrack.artist : 'Add music below to start playing'}
            </p>
          </div>
        </div>

        {/* Interactive Progress Bar (Click / Tap / Drag Anywhere to Seek & Play) */}
        <div className="mt-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] text-[#64748B] px-0.5">
            <span className="font-semibold text-[#4F46E5]">
              👆 Click anywhere on bar to seek &amp; play
            </span>
            <span className="font-mono font-bold text-[#0F172A] tabular-nums">
              {formatTime(displayCurrentTime)} / {formatTime(activeDuration)}
            </span>
          </div>

          <div
            ref={progressBarRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            className="h-4 bg-[#E2E8F0] rounded-full cursor-pointer relative flex items-center border border-[#CBD5E1] select-none touch-none shadow-inner group"
            title="Click or drag anywhere on this bar to seek & play from that point"
          >
            {/* Filled Progress Track */}
            <div
              className="h-full bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-pink-500 rounded-full relative pointer-events-none transition-[width] duration-75"
              style={{ width: `${Math.min(100, Math.max(0, displayProgress))}%` }}
            >
              {/* Draggable Indicator Thumb */}
              <div className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-md border-2 border-[#6366F1] group-hover:scale-125 transition-transform"></div>
            </div>
          </div>

          {/* Quick Seek Buttons (-15s / +15s) & Time Display */}
          <div className="flex items-center justify-between text-[11px] text-[#64748B] font-mono px-0.5 font-medium pt-0.5 tabular-nums">
            <span>{formatTime(displayCurrentTime)}</span>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => seekDelta(-15)}
                className="px-2 py-0.5 rounded-md bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[10px] font-bold text-[#475569] active:scale-95 transition cursor-pointer"
              >
                -15s
              </button>
              <button
                type="button"
                onClick={() => seekDelta(15)}
                className="px-2 py-0.5 rounded-md bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[10px] font-bold text-[#475569] active:scale-95 transition cursor-pointer"
              >
                +15s
              </button>
            </div>
            <span>{formatTime(activeDuration)}</span>
          </div>
        </div>

        {/* Main Controls: Previous / Play-Pause / Next */}
        <div className="mt-3.5 flex items-center justify-center space-x-6">
          <button
            onClick={() => prevTrack()}
            className="p-2.5 rounded-full text-[#475569] hover:text-[#0F172A] hover:bg-white active:scale-90 transition cursor-pointer"
            title="Previous Track"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>

          <button
            onClick={() => toggleMusic()}
            className="w-14 h-14 rounded-full bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center shadow-lg shadow-indigo-500/30 active:scale-95 transition hover:brightness-105 cursor-pointer"
            title={isMusicPlaying ? 'Pause' : 'Play'}
          >
            {isMusicPlaying ? (
              <Pause className="w-7 h-7 fill-white" />
            ) : (
              <Play className="w-7 h-7 fill-white translate-x-0.5" />
            )}
          </button>

          <button
            onClick={() => nextTrack()}
            className="p-2.5 rounded-full text-[#475569] hover:text-[#0F172A] hover:bg-white active:scale-90 transition cursor-pointer"
            title="Next Track"
          >
            <SkipForward className="w-5 h-5 fill-current" />
          </button>
        </div>

        {/* Interactive Volume Control */}
        <div className="mt-4 pt-3 border-t border-[#E2E8F0] flex items-center space-x-3 px-1">
          <button
            onClick={handleVolumeToggle}
            className="text-[#475569] hover:text-[#0F172A] transition active:scale-95 p-1 cursor-pointer"
            title={musicVolume === 0 ? 'Unmute' : 'Mute'}
          >
            {musicVolume === 0 ? (
              <VolumeX className="w-4 h-4 text-[#94A3B8]" />
            ) : musicVolume < 0.5 ? (
              <Volume1 className="w-4 h-4 text-[#475569]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#6366F1]" />
            )}
          </button>

          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={musicVolume}
            onChange={(e) => setMusicVolume(parseFloat(e.target.value))}
            className="flex-1 h-1.5 bg-[#E2E8F0] rounded-lg appearance-none cursor-pointer accent-[#6366F1]"
            title={`Volume: ${Math.round(musicVolume * 100)}%`}
          />

          <span className="text-[10px] font-mono text-[#475569] w-8 text-right font-medium tabular-nums">
            {Math.round(musicVolume * 100)}%
          </span>
        </div>
      </div>

      {/* Action Bar: Add Music, Add All, Remove All + Song Count */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2 px-1">
          <h4 className="text-xs font-black text-[#0F172A] flex items-center space-x-1.5 uppercase tracking-wider tabular-nums">
            <Music className="w-3.5 h-3.5 text-[#6366F1]" />
            <span>Room Playlist ({tracks.length} Songs)</span>
          </h4>

          <div className="flex items-center space-x-1.5">
            {/* 1. Add Music Button */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setIsAddModalOpen(true);
              }}
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-[10.5px] font-black shadow-sm active:scale-95 transition cursor-pointer"
              title="Add music to room playlist"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Music</span>
            </button>

            {/* 2. Remove All Music Button */}
            {tracks.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  clearAllTracks();
                }}
                className="flex items-center space-x-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[#E11D48] text-[10.5px] font-black active:scale-95 transition cursor-pointer"
                title="Remove all songs from playlist"
              >
                <Trash2 className="w-3.5 h-3.5 text-[#E11D48]" />
                <span>Remove All</span>
              </button>
            )}
          </div>
        </div>

        {tracks.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center mx-auto text-[#6366F1]">
              <Music className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#0F172A]">No songs in playlist (0 Songs)</p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Tap &ldquo;Add Music&rdquo; to upload audio or paste a song URL to play!
              </p>
            </div>
            <div className="flex items-center justify-center space-x-2">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black shadow-sm active:scale-95 transition inline-flex items-center space-x-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Music</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 no-scrollbar">
            {tracks.map((track: SongTrack, idx: number) => {
              const isCurrent = currentTrack.id === track.id;
              return (
                <div
                  key={track.id}
                  onClick={() => playTrack(track)}
                  className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition ${
                    isCurrent
                      ? 'bg-indigo-50 border-[#6366F1]/50 text-[#0F172A] shadow-xs'
                      : 'bg-[#F8FAFC] hover:bg-white border-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    {/* Track Number */}
                    <span className="text-[10px] font-mono text-[#64748B] w-4 text-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>

                    {/* Artwork */}
                    <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 relative border border-[#E2E8F0]">
                      <img
                        src={track.cover}
                        alt={track.title}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      {isCurrent && isMusicPlaying && (
                        <div className="absolute inset-0 bg-slate-900/45 flex items-center justify-center space-x-0.5">
                          <div className="w-0.5 h-3 bg-white rounded-full animate-bounce"></div>
                          <div
                            className="w-0.5 h-4 bg-indigo-300 rounded-full animate-bounce"
                            style={{ animationDelay: '0.15s' }}
                          ></div>
                          <div
                            className="w-0.5 h-2.5 bg-white rounded-full animate-bounce"
                            style={{ animationDelay: '0.3s' }}
                          ></div>
                        </div>
                      )}
                    </div>

                    {/* Title & Artist */}
                    <div className="truncate">
                      <p
                        className={`text-xs font-bold truncate ${
                          isCurrent ? 'text-[#4F46E5] font-black' : 'text-[#0F172A]'
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="text-[10px] text-[#64748B] truncate">
                        {track.artist} • {track.category}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1.5 shrink-0">
                    <span className="text-[10px] font-mono text-[#64748B] mr-1 tabular-nums">
                      {formatTime(track.duration)}
                    </span>

                    {/* Play / Pause button on row */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isCurrent) {
                          toggleMusic();
                        } else {
                          playTrack(track);
                        }
                      }}
                      className={`w-7 h-7 rounded-full flex items-center justify-center transition active:scale-95 cursor-pointer ${
                        isCurrent && isMusicPlaying
                          ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                          : 'bg-white hover:bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]'
                      }`}
                      title={isCurrent && isMusicPlaying ? 'Pause' : 'Play'}
                    >
                      {isCurrent && isMusicPlaying ? (
                        <Pause className="w-3.5 h-3.5 fill-white" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current translate-x-0.5" />
                      )}
                    </button>

                    {/* Remove Track Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        soundEngine.playClick();
                        removeTrack(track.id);
                      }}
                      className="px-2 h-7 rounded-lg flex items-center space-x-1 text-[#E11D48] hover:text-white bg-rose-50 hover:bg-[#E11D48] border border-rose-200 transition active:scale-90 cursor-pointer text-[10px] font-bold"
                      title={`Remove "${track.title}" from playlist`}
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Music Modal */}
      <AddMusicModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />
    </div>
  );
};
