import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import {
  X,
  Upload,
  Link as LinkIcon,
  Music,
  Plus,
  Check,
  AlertCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { SongTrack } from '../../types';
import { soundEngine } from '../../utils/soundEffects';
import { AUDIO_FILE_ACCEPT, isValidAudioFile } from '../../hooks/useRoomMusic';
import { makePosterSvgDataUri } from '../../utils/freshPlaceholders';

interface AddMusicModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Empty preset array exported only for type/signature safety; users add their own songs
export const PRESET_PARTY_TRACKS: Omit<SongTrack, 'id'>[] = [];

const PRESET_COVERS = [
  makePosterSvgDataUri('Party Hits', '#F59E0B', '#EC4899', '#FEF3C7'),
  makePosterSvgDataUri('Club EDM', '#6366F1', '#06B6D4', '#EC4899'),
  makePosterSvgDataUri('Bass Mix', '#3B82F6', '#8B5CF6', '#06B6D4'),
  makePosterSvgDataUri('Lo-Fi Vibe', '#8B5CF6', '#EC4899', '#FDE68A'),
  makePosterSvgDataUri('Acoustic', '#F97316', '#EF4444', '#FEF3C7'),
  makePosterSvgDataUri('Synthwave', '#10B981', '#6366F1', '#06B6D4'),
];

interface QueuedLocalFile {
  fileName: string;
  title: string;
  artist: string;
  blobUrl: string;
  duration: number;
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

export const AddMusicModal: React.FC<AddMusicModalProps> = ({ isOpen, onClose }) => {
  const { addTrack, addAllTracks, tracks, showToast } = useApp();
  const [activeTab, setActiveTab] = useState<'upload' | 'url'>('upload');

  // URL / Custom Track Form State
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [category, setCategory] = useState('EDM Party');
  const [audioUrl, setAudioUrl] = useState('');
  const [selectedCover, setSelectedCover] = useState(PRESET_COVERS[0]);
  const [autoPlayOnAdd, setAutoPlayOnAdd] = useState(true);

  // Single or Multi-File Upload State
  const [queuedFiles, setQueuedFiles] = useState<QueuedLocalFile[]>([]);
  const [isFileLoading, setIsFileLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Handle single or multiple local audio files selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) {
      e.target.value = '';
      return;
    }

    const selectedFiles = Array.from(fileList);
    // Reset input value immediately so selecting the same or another file works again
    e.target.value = '';
    setUploadError(null);

    const validFiles = selectedFiles.filter((file) => isValidAudioFile(file));
    const invalidFiles = selectedFiles.filter((file) => !isValidAudioFile(file));

    if (invalidFiles.length > 0) {
      console.error(
        '[AddMusicModal] Unsupported non-audio file(s) selected:',
        invalidFiles.map((f) => ({ name: f.name, type: f.type, size: f.size }))
      );
    }

    if (validFiles.length === 0) {
      const msg =
        'Invalid file selected. Please choose a valid audio file (MP3, M4A, WAV, OGG, AAC, OPUS, or FLAC).';
      setUploadError(msg);
      showToast(msg, 'error');
      return;
    }

    if (invalidFiles.length > 0) {
      const warnMsg = `${invalidFiles.length} unsupported file(s) skipped. Loaded ${validFiles.length} audio file(s).`;
      setUploadError(warnMsg);
      showToast(warnMsg, 'info');
    }

    setIsFileLoading(true);
    try {
      const parsedItems: QueuedLocalFile[] = validFiles.map((file) => {
        const cleanName = file.name.replace(/\.[^/.]+$/, '');
        const parts = cleanName.split('-');
        const parsedArtist = parts.length > 1 ? parts[0].trim() : artist || 'Local Music';
        const parsedTitle = parts.length > 1 ? parts.slice(1).join('-').trim() : cleanName;
        const objectUrl = URL.createObjectURL(file);
        // Estimate ~128kbps (16KB/s) fallback duration for long audio files (e.g. 1h-2h)
        const estimatedDuration = Math.max(30, Math.round(file.size / 16000));

        return {
          fileName: file.name,
          title: parsedTitle,
          artist: parsedArtist,
          blobUrl: objectUrl,
          duration: estimatedDuration,
        };
      });

      if (parsedItems.length === 1) {
        setTitle(parsedItems[0].title);
        setArtist(parsedItems[0].artist);
      }

      // Read duration metadata for each selected audio file with safe timeout & streaming fallback
      let remaining = parsedItems.length;
      parsedItems.forEach((item, index) => {
        const tempAudio = new Audio();
        tempAudio.preload = 'metadata';
        let settled = false;
        let timer: number;
        const finalize = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          tempAudio.onloadedmetadata = null;
          tempAudio.ondurationchange = null;
          tempAudio.onerror = null;
          try {
            tempAudio.src = '';
          } catch {}
          remaining -= 1;
          if (remaining <= 0) {
            setQueuedFiles([...parsedItems]);
            setIsFileLoading(false);
          }
        };

        timer = window.setTimeout(finalize, 4500);

        const checkDuration = () => {
          if (tempAudio.duration && !isNaN(tempAudio.duration) && isFinite(tempAudio.duration) && tempAudio.duration > 0) {
            parsedItems[index].duration = Math.round(tempAudio.duration);
            finalize();
          } else if (tempAudio.seekable && tempAudio.seekable.length > 0) {
            const seekEnd = tempAudio.seekable.end(tempAudio.seekable.length - 1);
            if (seekEnd && !isNaN(seekEnd) && isFinite(seekEnd) && seekEnd > 0) {
              parsedItems[index].duration = Math.round(seekEnd);
              finalize();
            }
          }
        };

        tempAudio.onloadedmetadata = checkDuration;
        tempAudio.ondurationchange = checkDuration;
        tempAudio.onerror = (err) => {
          console.warn('[AddMusicModal] Audio metadata probe deferred to file estimate:', item.fileName, err);
          finalize();
        };

        try {
          tempAudio.src = item.blobUrl;
        } catch {
          finalize();
        }
      });
    } catch (err: any) {
      console.error('[AddMusicModal] Error reading selected audio file(s):', err);
      const errMsg = err?.message || 'Failed to load the selected audio file. Please try another file.';
      setUploadError(errMsg);
      showToast(errMsg, 'error');
      setIsFileLoading(false);
    }
  };

  const handleAddFromUpload = () => {
    if (queuedFiles.length === 0) return;
    setUploadError(null);
    try {
      soundEngine.playCoinReward();

      if (queuedFiles.length === 1) {
        const single = queuedFiles[0];
        addTrack(
          {
            title: title.trim() || single.title,
            artist: artist.trim() || single.artist || 'My Music',
            duration: single.duration || 180,
            cover: selectedCover,
            category: category || 'Local File',
            audioUrl: single.blobUrl,
          },
          autoPlayOnAdd
        );
      } else {
        const batch = queuedFiles.map((f, idx) => ({
          title: f.title,
          artist: f.artist || 'My Music',
          duration: f.duration || 180,
          cover: PRESET_COVERS[idx % PRESET_COVERS.length],
          category: category || 'Local File',
          audioUrl: f.blobUrl,
        }));
        addAllTracks(batch, autoPlayOnAdd);
      }

      setQueuedFiles([]);
      setTitle('');
      setArtist('');
      onClose();
    } catch (err: any) {
      console.error('[AddMusicModal] Failed to add uploaded song(s) to room playlist:', err);
      const errMsg = err?.message || 'Failed to add music to the room playlist. Please try again.';
      setUploadError(errMsg);
      showToast(errMsg, 'error');
    }
  };

  const handleAddFromUrl = () => {
    if (!audioUrl.trim() || !title.trim()) return;

    soundEngine.playCoinReward();
    addTrack(
      {
        title: title.trim(),
        artist: artist.trim() || 'Online Audio',
        duration: 210,
        cover: selectedCover,
        category: category || 'Web Stream',
        audioUrl: audioUrl.trim(),
      },
      autoPlayOnAdd
    );

    setAudioUrl('');
    setTitle('');
    setArtist('');
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-900/45 backdrop-blur-md"
        />

        {/* Modal Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          className="relative w-full max-w-md max-h-[90vh] bg-white border border-[#E2E8F0] rounded-3xl p-5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] z-10 flex flex-col overflow-hidden text-[#0F172A]"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
                <Music className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#0F172A] flex items-center space-x-2">
                  <span>Add Music to Room</span>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] font-black text-[#4F46E5] tabular-nums">
                    {tracks.length} Songs
                  </span>
                </h3>
                <p className="text-[10px] text-[#64748B]">
                  Added music automatically plays in the chatroom
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-full bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0] transition active:scale-90 cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F1F5F9] rounded-2xl border border-[#E2E8F0] mt-3.5 shrink-0">
            <button
              onClick={() => setActiveTab('upload')}
              className={`py-2 px-1 text-[11px] font-bold rounded-xl flex items-center justify-center space-x-1 transition cursor-pointer ${
                activeTab === 'upload'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Files</span>
            </button>

            <button
              onClick={() => setActiveTab('url')}
              className={`py-2 px-1 text-[11px] font-bold rounded-xl flex items-center justify-center space-x-1 transition cursor-pointer ${
                activeTab === 'url'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span>Stream URL</span>
            </button>
          </div>

          {/* Tab Content (Scrollable) */}
          <div className="flex-1 overflow-y-auto mt-3.5 space-y-3.5 pr-1 no-scrollbar min-h-0">

            {/* TAB 2: UPLOAD AUDIO FILE(S) */}
            {activeTab === 'upload' && (
              <div className="space-y-3">
                {/* Hidden File Input (Supports Single or Multiple Files) */}
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={AUDIO_FILE_ACCEPT}
                  onChange={handleFileChange}
                  tabIndex={-1}
                  aria-label="Select MP3 audio files from device storage"
                  className="sr-only"
                />

                {uploadError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[#BE123C] text-[11px] font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-[#E11D48] shrink-0" />
                    <span>{uploadError}</span>
                  </div>
                )}

                {/* Upload Drag / Click Card */}
                <div
                  onClick={() => {
                    if (fileInputRef.current) {
                      fileInputRef.current.value = '';
                      fileInputRef.current.click();
                    }
                  }}
                  className="border-2 border-dashed border-[#CBD5E1] hover:border-[#6366F1] rounded-2xl p-5 text-center cursor-pointer bg-[#F8FAFC] hover:bg-indigo-50/40 transition group"
                >
                  <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center mx-auto mb-2 text-white shadow-md group-hover:scale-105 transition">
                    <Upload className="w-5 h-5" />
                  </div>
                  {queuedFiles.length > 0 ? (
                    <div>
                      <p className="text-xs font-black text-[#4F46E5] truncate max-w-xs mx-auto">
                        {queuedFiles.length === 1
                          ? queuedFiles[0].fileName
                          : `${queuedFiles.length} Audio Files Selected`}
                      </p>
                      <p className="text-[10px] text-[#059669] font-bold mt-1 flex items-center justify-center space-x-1">
                        <Check className="w-3 h-3" />
                        <span>
                          {queuedFiles.length === 1
                            ? `Ready to add & play (${formatDuration(queuedFiles[0].duration)})`
                            : `Ready to Add All (${queuedFiles.length} songs)`}
                        </span>
                      </p>
                      <span className="text-[9px] text-[#64748B] mt-1 block">
                        Tap here to select different audio files
                      </span>
                    </div>
                  ) : (
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">
                        Tap to choose 1 or multiple audio files from device
                      </p>
                      <p className="text-[10px] text-[#64748B] mt-1">
                        Supports MP3, M4A, WAV, OGG, AAC, OPUS, FLAC
                      </p>
                    </div>
                  )}
                </div>

                {/* Song Info Inputs when 1 file is selected */}
                {queuedFiles.length <= 1 && (
                  <div className="space-y-2 pt-1">
                    <div>
                      <label className="text-[10px] font-bold text-[#475569] uppercase tracking-wider block mb-1">
                        Song Title *
                      </label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Punjabi Party Anthem"
                        className="w-full px-3 py-2 text-xs rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#6366F1]"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-[#475569] uppercase tracking-wider block mb-1">
                        Artist Name
                      </label>
                      <input
                        type="text"
                        value={artist}
                        onChange={(e) => setArtist(e.target.value)}
                        placeholder="e.g. DJ Aaryan"
                        className="w-full px-3 py-2 text-xs rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#6366F1]"
                      />
                    </div>
                  </div>
                )}

                {/* Add Button */}
                <button
                  onClick={handleAddFromUpload}
                  disabled={queuedFiles.length === 0 || isFileLoading}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 disabled:opacity-50 text-white text-xs font-black shadow-md active:scale-98 transition flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {queuedFiles.length > 1
                      ? `Add All ${queuedFiles.length} Songs & Play`
                      : 'Add Uploaded Song & Play'}
                  </span>
                </button>
              </div>
            )}

            {/* TAB 3: STREAM URL */}
            {activeTab === 'url' && (
              <div className="space-y-3">
                <p className="text-[11px] text-[#64748B] font-medium">
                  Enter an online audio stream (MP3 / AAC / OGG web audio URL):
                </p>

                <div>
                  <label className="text-[10px] font-bold text-[#475569] uppercase tracking-wider block mb-1">
                    Audio Stream URL *
                  </label>
                  <input
                    type="url"
                    value={audioUrl}
                    onChange={(e) => setAudioUrl(e.target.value)}
                    placeholder="https://example.com/stream/track.mp3"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#6366F1]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#475569] uppercase tracking-wider block mb-1">
                    Song Title *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Club Euphoria"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#6366F1]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#475569] uppercase tracking-wider block mb-1">
                    Artist Name
                  </label>
                  <input
                    type="text"
                    value={artist}
                    onChange={(e) => setArtist(e.target.value)}
                    placeholder="e.g. DJ Zara"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] focus:outline-hidden focus:border-[#6366F1]"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-[#475569] uppercase tracking-wider block mb-1">
                    Genre / Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] focus:outline-hidden focus:border-[#6366F1]"
                  >
                    <option value="EDM Party">EDM Party</option>
                    <option value="Bollywood Dance">Bollywood Dance</option>
                    <option value="Lo-Fi Chill">Lo-Fi Chill</option>
                    <option value="Hip-Hop">Hip-Hop</option>
                    <option value="Web Stream">Web Stream</option>
                  </select>
                </div>

                {/* Album Cover Art Selector */}
                <div>
                  <label className="text-[10px] font-bold text-[#475569] uppercase tracking-wider block mb-1.5">
                    Select Cover Art
                  </label>
                  <div className="flex space-x-2 overflow-x-auto pb-1 no-scrollbar">
                    {PRESET_COVERS.map((cov, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSelectedCover(cov)}
                        className={`w-11 h-11 rounded-xl overflow-hidden shrink-0 border-2 transition relative cursor-pointer ${
                          selectedCover === cov
                            ? 'border-[#6366F1] scale-105 shadow-md'
                            : 'border-[#E2E8F0] opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={cov}
                          alt={`cover-${i}`}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        {selectedCover === cov && (
                          <div className="absolute inset-0 bg-[#6366F1]/35 flex items-center justify-center">
                            <Check className="w-3.5 h-3.5 text-white" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Add Button */}
                <button
                  onClick={handleAddFromUrl}
                  disabled={!audioUrl.trim() || !title.trim()}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 disabled:opacity-50 text-white text-xs font-black shadow-md active:scale-98 transition flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Stream URL & Play</span>
                </button>
              </div>
            )}
          </div>

          {/* Auto-play toggle footer */}
          <div className="pt-3 mt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#475569]">
            <label className="flex items-center space-x-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoPlayOnAdd}
                onChange={(e) => setAutoPlayOnAdd(e.target.checked)}
                className="rounded accent-[#6366F1]"
              />
              <span>Auto-play added song immediately</span>
            </label>

            <span className="text-[10px] text-[#4F46E5] font-black font-mono tabular-nums">
              Total Songs: {tracks.length}
            </span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
