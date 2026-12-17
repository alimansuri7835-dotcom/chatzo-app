import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Plus,
  Link2,
  Trash2,
  Play,
  Pause,
  ChevronUp,
  ChevronDown,
  ListMusic,
  FolderOpen,
  AlertCircle,
  Lock,
} from 'lucide-react';
import {
  UseRoomMusicReturn,
} from '../../hooks/useRoomMusic';
import { SkyBlueMusicNoteIcon } from './RoomMusicPlayer';

interface AddMusicModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomMusic: UseRoomMusicReturn;
  initialTab?: 'playlist' | 'presets' | 'custom';
  onPickFromPhone?: () => void;
  filePickerError?: string | null;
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

export const AddMusicModal: React.FC<AddMusicModalProps> = ({
  isOpen,
  onClose,
  roomMusic,
  initialTab = 'playlist',
  onPickFromPhone,
  filePickerError,
}) => {
  const normalizedInitialTab: 'playlist' | 'custom' =
    initialTab === 'custom' ? 'custom' : 'playlist';
  const [activeTab, setActiveTab] = useState<'playlist' | 'custom'>(normalizedInitialTab);
  const [customTitle, setCustomTitle] = useState('');
  const [customArtist, setCustomArtist] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [urlError, setUrlError] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab === 'custom' ? 'custom' : 'playlist');
      setUrlError('');
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const {
    musicState,
    canControlMusic,
    isHostRole,
    myPlaylist,
    isLockedByOther,
    activeControllerLabel,
    lockNotice,
    selectTrack,
    playPause,
    stopAndCloseMusic,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTrack,
  } = roomMusic;

  const isControlBlocked = !canControlMusic || isLockedByOther;
  const isAdminCurrentlyPlaying =
    musicState.isPlaying && musicState.activeControllerRole === 'admin';

  const handleAddCustomUrl = async (playImmediately: boolean) => {
    const trimmedUrl = customUrl.trim();
    if (!trimmedUrl) {
      setUrlError('Please paste a valid audio URL (MP3, AAC, OGG, WAV)');
      return;
    }

    try {
      const parsed = new URL(trimmedUrl);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        setUrlError('Audio URL must start with https:// or http://');
        return;
      }
    } catch {
      setUrlError('Invalid URL format. Please enter a direct audio link.');
      return;
    }

    const inferredTitle =
      customTitle.trim() ||
      decodeURIComponent(
        trimmedUrl
          .split('/')
          .pop()
          ?.replace(/\.(mp3|aac|ogg|wav|m4a).*$/i, '') || ''
      ) ||
      'Custom Room Track';

    setUrlError('');
    if (!canControlMusic) {
      await playPause();
      return;
    }

    try {
      await addTrackToPlaylist(
        {
          title: inferredTitle,
          artist: customArtist.trim() || 'Room DJ',
          url: trimmedUrl,
          duration: 240,
        },
        playImmediately && !isLockedByOther
      );

      setCustomTitle('');
      setCustomArtist('');
      setCustomUrl('');
      setActiveTab('playlist');
    } catch (err: any) {
      console.error('[AddMusicModal] Failed to add custom URL track:', err);
      setUrlError(err?.message || 'Failed to add audio URL to playlist. Please try again.');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[160] flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-md p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.96 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.18)] overflow-hidden"
          >
            <div className="p-5 text-[#0F172A] max-h-[84vh] flex flex-col">
              {/* Header */}
              <div className="flex items-center justify-between pb-3.5 border-b border-[#E2E8F0]">
                <div className="flex items-center gap-2.5">
                  <SkyBlueMusicNoteIcon className="w-9 h-9 shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold tracking-wide text-[#0F172A] flex items-center gap-1.5">
                      My Phone Music List
                      <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-indigo-50 text-[#6366F1] border border-indigo-200">
                        {myPlaylist.length} Songs
                      </span>
                    </h3>
                    <p className="text-[11px] text-[#64748B]">
                      Private list: Only songs you add from your phone show here & play
                    </p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="w-8 h-8 rounded-full bg-[#F1F5F9] hover:bg-slate-200 border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Direct Device Music Scanner Button */}
              {onPickFromPhone && canControlMusic && (
                <button
                  type="button"
                  onClick={onPickFromPhone}
                  className="mt-3.5 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 active:scale-98 transition cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 stroke-[2.4]" />
                  <span>Scan Device Music & Select MP3s</span>
                </button>
              )}

              {/* Host Override Banner when an Admin is currently playing */}
              {isHostRole && isAdminCurrentlyPlaying && (
                <div className="mt-2.5 py-2 px-3 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] font-semibold text-indigo-900 flex items-center justify-between gap-2">
                  <span className="leading-tight">
                    {activeControllerLabel || 'Admin'} music play kar raha hai. Host ise band ya apna song play kar sakta hai.
                  </span>
                  <button
                    type="button"
                    onClick={() => stopAndCloseMusic()}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold shrink-0 cursor-pointer"
                  >
                    Stop Admin
                  </button>
                </div>
              )}

              {(isControlBlocked || lockNotice) && (
                <div className="mt-2.5 py-2 px-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#F59E0B] shrink-0" />
                  <span className="leading-tight">
                    {lockNotice ||
                      (!canControlMusic
                        ? 'Only the Room Host or Admin can control room music.'
                        : musicState.activeControllerRole === 'host'
                        ? 'Host music play kar raha hai — jab Host X karega tab Admin apna song play kar sakta hai.'
                        : `${activeControllerLabel} abhi play kar raha hai. Complete band (X) hone ke baad aap play kar sakte hain.`)}
                  </span>
                </div>
              )}

              {filePickerError && (
                <div className="mt-2.5 py-2 px-3 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span className="leading-tight">{filePickerError}</span>
                </div>
              )}

              {/* Navigation Tabs (My Private Phone Songs + Paste URL) */}
              <div className="grid grid-cols-2 gap-1.5 bg-[#F8FAFC] p-1 rounded-xl border border-[#E2E8F0] my-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('playlist')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    activeTab === 'playlist'
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <ListMusic className="w-3.5 h-3.5" />
                  My Songs ({myPlaylist.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('custom')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    activeTab === 'custom'
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Paste Audio URL
                </button>
              </div>

              {/* Tab Content */}
              <div className="flex-1 overflow-y-auto pr-1 space-y-2.5 min-h-[220px] max-h-[44vh]">
                {activeTab === 'playlist' && (
                  <div className="space-y-2">
                    {myPlaylist.length === 0 ? (
                      <div className="text-center py-10 px-4 text-[#64748B] text-xs space-y-1.5">
                        <p className="font-bold text-[#0F172A]">Your private song list is empty</p>
                        <p>
                          Tap &ldquo;Add Songs from Phone File Manager&rdquo; above to add songs from your phone. Only songs you add will appear in your list!
                        </p>
                      </div>
                    ) : (
                      myPlaylist.map((track, index) => {
                        const isCurrent =
                          musicState.currentTrackId === track.id ||
                          (musicState.currentTrackUrl === track.url &&
                            musicState.title === track.title);
                        return (
                          <div
                            key={track.id}
                            className={`flex items-center justify-between p-2.5 rounded-xl border transition ${
                              isCurrent
                                ? 'bg-indigo-50 border-[#6366F1]/50 shadow-xs'
                                : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-indigo-200'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                isCurrent ? playPause() : selectTrack(track)
                              }
                              className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                                  isCurrent
                                    ? 'bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                                    : 'bg-white text-[#64748B] border border-[#E2E8F0]'
                                }`}
                              >
                                {isCurrent && musicState.isPlaying ? (
                                  <Pause className="w-3.5 h-3.5 fill-current" />
                                ) : (
                                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p
                                  className={`text-xs font-semibold truncate ${
                                    isCurrent ? 'text-[#6366F1]' : 'text-[#0F172A]'
                                  }`}
                                >
                                  {track.title}
                                </p>
                                <p className="text-[10px] text-[#64748B] truncate tabular-nums">
                                  {track.artist || 'Added Song'} •{' '}
                                  {formatDuration(track.duration)}
                                </p>
                              </div>
                            </button>

                            <div className="flex items-center gap-1 shrink-0 ml-2">
                              <button
                                type="button"
                                disabled={index === 0}
                                onClick={() => reorderPlaylistTrack(index, index - 1)}
                                className="p-1 rounded-lg text-[#64748B] hover:text-[#6366F1] hover:bg-indigo-50 disabled:opacity-25 transition cursor-pointer"
                                title="Move Up"
                              >
                                <ChevronUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={index === myPlaylist.length - 1}
                                onClick={() => reorderPlaylistTrack(index, index + 1)}
                                className="p-1 rounded-lg text-[#64748B] hover:text-[#6366F1] hover:bg-indigo-50 disabled:opacity-25 transition cursor-pointer"
                                title="Move Down"
                              >
                                <ChevronDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeTrackFromPlaylist(track.id)}
                                className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                title="Remove Song"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {activeTab === 'custom' && (
                  <div className="space-y-3.5 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-1.5">
                        Direct Audio Stream / MP3 URL *
                      </label>
                      <input
                        type="url"
                        value={customUrl}
                        onChange={(e) => {
                          setCustomUrl(e.target.value);
                          if (urlError) setUrlError('');
                        }}
                        placeholder="https://example.com/song.mp3"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#6366F1] focus:bg-white focus:outline-none text-xs text-[#0F172A] placeholder-[#94A3B8]"
                      />
                      {urlError && (
                        <p className="text-[11px] text-rose-600 mt-1">{urlError}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                          Track Title
                        </label>
                        <input
                          type="text"
                          value={customTitle}
                          onChange={(e) => setCustomTitle(e.target.value)}
                          placeholder="e.g. Midnight Vibes"
                          className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#6366F1] focus:bg-white focus:outline-none text-xs text-[#0F172A] placeholder-[#94A3B8]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#64748B] mb-1">
                          Artist / DJ
                        </label>
                        <input
                          type="text"
                          value={customArtist}
                          onChange={(e) => setCustomArtist(e.target.value)}
                          placeholder="e.g. DJ Host"
                          className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#6366F1] focus:bg-white focus:outline-none text-xs text-[#0F172A] placeholder-[#94A3B8]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleAddCustomUrl(false)}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#6366F1]" />
                        Add to Queue
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddCustomUrl(true)}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-xs font-bold text-white shadow-md shadow-indigo-500/20 transition flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Add & Play Now
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
