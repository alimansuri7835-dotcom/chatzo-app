import React, { useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Play, Pause, SkipForward, X, Music } from 'lucide-react';
import { motion } from 'framer-motion';

interface RoomMusicMiniPlayerProps {
  onExpand: () => void;
  onDismiss: () => void;
}

export const RoomMusicMiniPlayer: React.FC<RoomMusicMiniPlayerProps> = ({ onExpand, onDismiss }) => {
  const {
    tracks,
    currentTrack,
    isMusicPlaying,
    toggleMusic,
    nextTrack,
    musicProgress,
    seekMusic,
  } = useApp();

  const barRef = useRef<HTMLDivElement>(null);

  const handleSeekClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!barRef.current) return;
    const rect = barRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    seekMusic(pct, false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 15, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      className="relative mx-3 mb-1.5 rounded-2xl bg-white/95 border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.08)] backdrop-blur-md overflow-hidden z-20 select-none"
    >
      {/* Interactive Top Seek Bar: Click anywhere to seek & play */}
      <div
        ref={barRef}
        onClick={handleSeekClick}
        className="h-2 bg-[#F1F5F9] w-full overflow-hidden cursor-pointer relative group"
        title="Click anywhere to seek & play"
      >
        <div
          className="h-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] transition-all duration-150"
          style={{ width: `${Math.min(100, Math.max(0, musicProgress))}%` }}
        />
      </div>

      <div className="p-2 flex items-center justify-between space-x-3">
        {/* Tappable album cover and track info -> reopens full player */}
        <div
          onClick={onExpand}
          className="flex items-center space-x-2.5 min-w-0 flex-1 cursor-pointer group"
          title="Tap to open full Music Player"
        >
          {/* Mini Spinning Vinyl Disc */}
          <div className="relative shrink-0">
            <div
              className={`w-9 h-9 rounded-full p-0.5 bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] shadow-sm ${
                isMusicPlaying ? 'animate-spin' : ''
              }`}
              style={{ animationDuration: '6s' }}
            >
              <img
                src={currentTrack.cover}
                alt={currentTrack.title}
                className="w-full h-full rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            {/* Center disc hole */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-2.5 h-2.5 rounded-full bg-white border border-[#E2E8F0]"></div>
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center space-x-1.5">
              <Music className="w-2.5 h-2.5 text-[#6366F1] shrink-0" />
              <p className="text-xs font-black text-[#0F172A] truncate group-hover:text-[#4F46E5] transition">
                {currentTrack.title}
              </p>
              <span className="px-1.5 py-0.5 rounded-full bg-[#EEF2FF] border border-indigo-200 text-[8.5px] font-black text-[#4F46E5] shrink-0 tabular-nums">
                {tracks.length} {tracks.length === 1 ? 'Song' : 'Songs'}
              </span>
            </div>
            <p className="text-[10px] text-[#64748B] truncate">
              {currentTrack.artist} • <span className="text-[#6366F1] font-semibold">Tap to open player</span>
            </p>
          </div>
        </div>

        {/* Quick controls: Play/Pause, Next, Close Mini */}
        <div className="flex items-center space-x-1.5 shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleMusic();
            }}
            className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] text-white flex items-center justify-center shadow-md active:scale-95 transition cursor-pointer"
            title={isMusicPlaying ? 'Pause' : 'Play'}
          >
            {isMusicPlaying ? (
              <Pause className="w-4 h-4 fill-white" />
            ) : (
              <Play className="w-4 h-4 fill-white translate-x-0.5" />
            )}
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              nextTrack();
            }}
            className="p-1.5 rounded-full text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] active:scale-90 transition cursor-pointer"
            title="Next Track"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onDismiss();
            }}
            className="p-1.5 rounded-full text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] active:scale-90 transition ml-0.5 cursor-pointer"
            title="Hide mini-player"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};
