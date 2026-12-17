import React, { useState, useEffect, useRef } from 'react';
import { ManagedGift } from '../../types';
import { GiftEffectLayer } from '../common/GiftEffectLayer';
import { SvgaPlayerComponent } from '../common/SvgaPlayerComponent';
import { UniversalGiftPlayer } from '../common/UniversalGiftPlayer';
import { GiftVisualIcon } from '../room/GiftVisualIcon';
import {
  X,
  Sparkles,
  Gem,
  Volume2,
  VolumeX,
  Eye,
  Crown,
  Play,
  Pause,
  RotateCcw,
  AlertCircle,
  Film,
  Music,
  Clock,
  Layers,
  Radio,
  ExternalLink,
  CheckCircle2,
  Square,
  Grid,
  Sliders,
  Check,
  Flame,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

const CHECKERBOARD_BACKGROUND_STYLE: React.CSSProperties = {
  backgroundImage: `
    linear-gradient(45deg, rgba(255, 255, 255, 0.08) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(255, 255, 255, 0.08) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(255, 255, 255, 0.08) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(255, 255, 255, 0.08) 75%)
  `,
  backgroundSize: '20px 20px',
  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
};

interface GiftPreviewModalProps {
  gift: ManagedGift | null;
  isOpen: boolean;
  onClose: () => void;
  onTriggerFullPreview?: (gift: ManagedGift) => void;
  onUpdateGift?: (updatedGift: ManagedGift) => void;
}

export const GiftPreviewModal: React.FC<GiftPreviewModalProps> = ({
  gift,
  isOpen,
  onClose,
  onTriggerFullPreview,
  onUpdateGift,
}) => {
  const [activeTab, setActiveTab] = useState<'stage' | 'tray'>('stage');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [totalDuration, setTotalDuration] = useState<number>(3.5);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [hasUserStarted, setHasUserStarted] = useState<boolean>(false);

  // Requirement: Transparent Background toggle using CSS (mix-blend-mode) when enabled
  const [isTransparentBg, setIsTransparentBg] = useState<boolean>(false);
  const [blendMode, setBlendMode] = useState<'normal' | 'screen' | 'lighten' | 'color-dodge'>('normal');
  const [backdropMode, setBackdropMode] = useState<'checkerboard' | 'room' | 'dark'>('room');
  const [replayNonce, setReplayNonce] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const animTimerRef = useRef<NodeJS.Timeout | null>(null);

  const primaryMediaUrl = String(
    gift?.svgaUrl ||
      gift?.vapUrl ||
      gift?.pagUrl ||
      gift?.jsonUrl ||
      gift?.movUrl ||
      gift?.videoUrl ||
      gift?.animationUrl ||
      gift?.webpUrl ||
      gift?.gifUrl ||
      ''
  ).trim();
  const lowerPrimaryMedia = primaryMediaUrl.toLowerCase();

  // Determine media assets across all 7 supported formats: SVGA, VAP, MP4, PAG, JSON, WEBP, MOV
  const hasSvga = Boolean(
    gift?.svgaUrl ||
      (gift?.animationUrl &&
        (gift.animationUrl.toLowerCase().includes('.svga') || gift.assetType === 'svga'))
  );
  const hasVap = Boolean(gift?.vapUrl || gift?.assetType === 'vap' || lowerPrimaryMedia.includes('.vap'));
  const hasPag = Boolean(gift?.pagUrl || gift?.assetType === 'pag' || lowerPrimaryMedia.includes('.pag'));
  const hasJson = Boolean(
    gift?.jsonUrl ||
      gift?.assetType === 'json' ||
      lowerPrimaryMedia.includes('.json') ||
      lowerPrimaryMedia.startsWith('data:application/json')
  );
  const hasMov = Boolean(gift?.movUrl || gift?.assetType === 'mov' || lowerPrimaryMedia.includes('.mov'));
  const hasVideo = Boolean(
    !hasSvga &&
      !hasVap &&
      !hasPag &&
      !hasJson &&
      (hasMov ||
        (gift?.videoUrl && gift.videoUrl.trim() !== '') ||
        lowerPrimaryMedia.includes('.mp4') ||
        lowerPrimaryMedia.includes('.webm') ||
        lowerPrimaryMedia.includes('.m4v') ||
        lowerPrimaryMedia.startsWith('data:video/'))
  );
  const resolvedVideoSrc = hasVideo
    ? (gift?.movUrl || gift?.videoUrl || gift?.animationUrl || '').trim()
    : '';
  const hasAnimation = Boolean(
    !hasSvga &&
      !hasVap &&
      !hasPag &&
      !hasJson &&
      !hasVideo &&
      (gift?.animationUrl || gift?.gifUrl || gift?.webpUrl)
  );
  const hasAnyUniversalAsset = Boolean(
    hasSvga || hasVap || hasPag || hasJson || hasVideo || hasAnimation || gift?.thumbnailUrl
  );
  const hasCustomSound = Boolean(gift?.soundUrl && gift.soundUrl.trim() !== '');
  const soundEnabled = gift?.soundEnabled ?? true;

  // Initialize playback duration and state when gift changes or modal opens
  useEffect(() => {
    if (!isOpen || !gift) return;

    const initialDur = gift.animationDuration && gift.animationDuration > 0
      ? gift.animationDuration
      : 5;
    setTotalDuration(initialDur);
    setCurrentTime(0);
    setActiveTab('stage');
    setIsPlaying(true);
    setVideoError(null);
    setAudioError(null);
    setHasUserStarted(true);
    setBackdropMode('room');

    const explicitBlend = gift.blendMode || gift.effectSettings?.blendMode;
    const isBlendRemoval =
      explicitBlend === 'screen' ||
      explicitBlend === 'lighten' ||
      explicitBlend === 'color-dodge';
    const shouldRemoveBlack =
      gift.removeBlackBg !== undefined
        ? Boolean(gift.removeBlackBg)
        : isBlendRemoval;
    setIsTransparentBg(shouldRemoveBlack);

    if (
      explicitBlend === 'normal' ||
      explicitBlend === 'lighten' ||
      explicitBlend === 'color-dodge' ||
      explicitBlend === 'screen'
    ) {
      setBlendMode(explicitBlend as any);
    } else {
      setBlendMode(shouldRemoveBlack ? 'screen' : 'normal');
    }

    // Play default fanfare only when not playing an MP4 video with native audio
    if (soundEnabled && !hasCustomSound && !hasVideo && !isMuted) {
      try {
        soundEngine.playGiftFanfare();
      } catch (err) {
        console.warn('Sound fanfare note:', err);
      }
    }
  }, [isOpen, gift?.id, gift?.videoUrl, gift?.animationUrl, gift?.removeBlackBg, gift?.transparentBg, gift?.blendMode]);

  // Handle Video element playback & synchronization
  useEffect(() => {
    if (!isOpen || !hasVideo || !videoRef.current) return;

    const video = videoRef.current;
    video.muted = isMuted;
    video.volume = Math.max(0, Math.min(1, (gift?.volume ?? 95) / 100));

    if (isPlaying) {
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // If browser blocks unmuted autoplay, retry muted so the real gift preview always plays
          if (!video.muted) {
            video.muted = true;
            setIsMuted(true);
            video.play().catch(() => setIsPlaying(false));
          } else {
            setIsPlaying(false);
          }
        });
      }
    } else {
      video.pause();
    }
  }, [isPlaying, isMuted, isOpen, hasVideo, resolvedVideoSrc, replayNonce]);

  // Handle Audio element playback & synchronization
  useEffect(() => {
    if (!isOpen || !hasCustomSound || !audioRef.current) return;

    const audio = audioRef.current;
    audio.muted = isMuted;

    if (isPlaying && soundEnabled) {
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          console.warn('Audio playback error (handled):', err);
        });
      }
    } else {
      audio.pause();
    }
  }, [isPlaying, isMuted, soundEnabled, isOpen, hasCustomSound, gift?.soundUrl]);

  // Simulated elapsed time timer for GIF / Animation / Static previews when not driven by HTML5 video
  useEffect(() => {
    if (!isOpen || hasVideo) {
      if (animTimerRef.current) clearInterval(animTimerRef.current);
      return;
    }

    if (isPlaying) {
      const intervalMs = 50;
      animTimerRef.current = setInterval(() => {
        setCurrentTime((prev) => {
          const next = prev + intervalMs / 1000;
          if (next >= totalDuration) {
            if (gift?.loopEnabled) {
              return 0;
            } else {
              setIsPlaying(false);
              return totalDuration;
            }
          }
          return next;
        });
      }, intervalMs);
    } else {
      if (animTimerRef.current) clearInterval(animTimerRef.current);
    }

    return () => {
      if (animTimerRef.current) clearInterval(animTimerRef.current);
    };
  }, [isPlaying, totalDuration, hasVideo, gift?.loopEnabled, isOpen]);

  // Video event handlers
  const handleVideoTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
    }
  };

  const handleVideoLoadedMetadata = () => {
    if (videoRef.current && videoRef.current.duration) {
      // Use video duration if larger or explicitly set
      setTotalDuration(Math.max(videoRef.current.duration, gift?.animationDuration || 3.5));
    }
    setVideoError(null);
  };

  const handleVideoEnded = () => {
    if (gift?.loopEnabled) {
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
        videoRef.current.play().catch(() => {});
      }
      if (audioRef.current && hasCustomSound) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }
      setCurrentTime(0);
    } else {
      setIsPlaying(false);
      setCurrentTime(totalDuration);
    }
  };

  const handleVideoError = () => {
    setVideoError('Unable to load video format or URL. Check link or re-upload MP4/WebM.');
    setIsPlaying(false);
  };

  // Play / Pause Toggle
  const handleTogglePlay = () => {
    soundEngine.playClick();
    if (!isPlaying && currentTime >= totalDuration) {
      handleReplay();
      return;
    }
    setIsPlaying(!isPlaying);
  };

  // Replay
  const handleReplay = () => {
    soundEngine.playClick();
    setCurrentTime(0);
    setIsPlaying(true);
    setReplayNonce((n) => n + 1);

    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }

    if (audioRef.current && hasCustomSound && soundEnabled) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    } else if (soundEnabled && !hasVideo && !isMuted) {
      try {
        soundEngine.playGiftFanfare();
      } catch (err) {}
    }
  };

  // Stop Playback
  const handleStop = () => {
    soundEngine.playClick();
    setIsPlaying(false);
    setCurrentTime(0);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  // Mute Toggle
  const handleToggleMute = () => {
    soundEngine.playClick();
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    if (videoRef.current) videoRef.current.muted = nextMute;
    if (audioRef.current) audioRef.current.muted = nextMute;
  };

  // Transparent Background Toggle (removes solid black background via CSS)
  const handleToggleTransparentBg = () => {
    soundEngine.playClick();
    const nextVal = !isTransparentBg;
    setIsTransparentBg(nextVal);
    const nextBlend = nextVal ? (blendMode === 'normal' ? 'screen' : blendMode) : 'normal';
    setBlendMode(nextBlend);
    if (onUpdateGift && gift) {
      onUpdateGift({
        ...gift,
        removeBlackBg: nextVal,
        transparentBg: nextVal,
        blendMode: nextBlend,
      });
    }
  };

  // Progress Bar Seek
  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
    }
    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
    }
  };

  if (!isOpen || !gift) return null;

  const scaleFactor = Number(gift.videoScale ?? 100) / 100;
  const edgeFadeVal = Number(gift.edgeFade ?? 50);
  const maskGradient =
    edgeFadeVal <= 0
      ? 'none'
      : `linear-gradient(to right, transparent 0%, rgba(0,0,0,0.5) ${edgeFadeVal * 0.15}%, black ${edgeFadeVal * 0.3}%, black ${100 - edgeFadeVal * 0.3}%, rgba(0,0,0,0.5) ${100 - edgeFadeVal * 0.15}%, transparent 100%), linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.5) ${edgeFadeVal * 0.15}%, black ${edgeFadeVal * 0.3}%, black ${100 - edgeFadeVal * 0.3}%, rgba(0,0,0,0.5) ${100 - edgeFadeVal * 0.15}%, transparent 100%)`;

  const effectiveVideoStyle: React.CSSProperties = {
    transform: `scale(${scaleFactor})`,
    transformOrigin: 'center center',
    mixBlendMode: (isTransparentBg && blendMode !== 'normal' ? blendMode : 'normal') as any,
    WebkitMaskImage: maskGradient,
    WebkitMaskComposite: 'destination-in',
    maskImage: maskGradient,
    maskComposite: 'intersect',
  };

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in select-none overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl bg-white border border-[#E2E8F0] text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.28)] overflow-hidden flex flex-col my-auto max-h-[95vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 py-3 bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
              <Eye className="w-3.5 h-3.5 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="text-xs font-black text-[#0F172A]">Gift Live Preview</span>
                <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Sync
                </span>
              </div>
              <span className="text-[10px] text-[#64748B] block truncate max-w-[200px]">
                {gift.name || 'Untitled Gift'}
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-1">
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#64748B] hover:text-[#0F172A] hover:bg-white/80 transition active:scale-95 cursor-pointer"
              title="Close Preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* View Switcher: Stage FX vs User Gift Panel Tray */}
        <div className="px-4 pt-2.5 pb-2 flex items-center justify-between bg-[#F8FAFC] border-b border-[#E2E8F0] shrink-0 gap-2 flex-wrap">
          <div className="flex items-center space-x-1 p-0.5 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('stage')}
              className={`px-3 py-1 rounded-lg font-bold text-[11px] transition flex items-center gap-1 cursor-pointer ${
                activeTab === 'stage'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Film className="w-3 h-3" /> Stage FX / Video
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tray')}
              className={`px-3 py-1 rounded-lg font-bold text-[11px] transition flex items-center gap-1 cursor-pointer ${
                activeTab === 'tray'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Gem className={`w-3 h-3 ${activeTab === 'tray' ? 'text-cyan-200' : 'text-cyan-600'}`} /> User Gift Panel
            </button>
          </div>

          {/* Header Action Controls */}
          <div className="flex items-center space-x-1.5">
            {/* Transparent Background Quick Pill */}
            <button
              type="button"
              id="btn-header-transparent-bg"
              onClick={handleToggleTransparentBg}
              className={`p-1.5 px-2.5 rounded-lg border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                isTransparentBg
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                  : 'bg-white border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
              }`}
              title={isTransparentBg ? 'Transparent Background is ON (Solid black removed via CSS)' : 'Solid Background (Black box visible)'}
            >
              <Sparkles className={`w-3.5 h-3.5 ${isTransparentBg ? 'text-emerald-600' : 'text-[#64748B]'}`} />
              <span className="text-[10px] hidden sm:inline">Transparent BG:</span>
              <span className={`text-[10px] font-black uppercase ${isTransparentBg ? 'text-emerald-700' : 'text-[#64748B]'}`}>
                {isTransparentBg ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* Sound Mute Toggle */}
            <button
              type="button"
              onClick={handleToggleMute}
              className={`p-1.5 rounded-lg border text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                isMuted
                  ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
              }`}
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-amber-500" />}
              <span className="text-[10px] hidden sm:inline">{isMuted ? 'Muted' : 'Sound ON'}</span>
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
          {/* TAB 1: STAGE FX & ACTUAL VIDEO / ANIMATION PLAYBACK */}
          {activeTab === 'stage' && (
            <div className="space-y-3 animate-in fade-in">
              {/* Transparent Background Toggle Bar (Requirement: CSS solid black background removal) */}
              <div className="p-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-2.5">
                    <button
                      type="button"
                      id="btn-toggle-transparent-bg"
                      onClick={handleToggleTransparentBg}
                      className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 p-0.5 ${
                        isTransparentBg ? 'bg-gradient-to-r from-[#6366F1] to-emerald-500' : 'bg-slate-300'
                      }`}
                      aria-label="Toggle Transparent Background"
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform duration-200 flex items-center justify-center text-[10px] ${
                          isTransparentBg ? 'translate-x-5 text-emerald-600' : 'translate-x-0 text-slate-500'
                        }`}
                      >
                        {isTransparentBg ? '✓' : '✕'}
                      </div>
                    </button>

                    <div>
                      <div className="flex items-center space-x-1.5 flex-wrap">
                        <span className="text-xs font-black text-[#0F172A]">Transparent Background</span>
                        <span
                          className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full border flex items-center gap-1 ${
                            isTransparentBg
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isTransparentBg ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                          {isTransparentBg ? 'Black Removed (CSS)' : 'Raw Solid BG'}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#64748B] leading-tight mt-0.5">
                        {isTransparentBg
                          ? 'CSS screen blend mode removes solid black pixels, leaving only gift animation visible.'
                          : 'Original solid black box from source MP4/GIF file is shown.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleTransparentBg}
                    className={`px-2.5 py-1 rounded-xl text-[10px] font-black transition border shrink-0 cursor-pointer ${
                      isTransparentBg
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                        : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {isTransparentBg ? 'Active' : 'Turn ON'}
                  </button>
                </div>

                {/* Sub-controls when Transparent Background is ON */}
                {isTransparentBg && (
                  <div className="mt-2.5 pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[10px]">
                    {/* Backdrop Pattern Selector */}
                    <div className="flex items-center space-x-1 text-[#64748B]">
                      <span className="font-bold text-[#1E293B] flex items-center gap-1">
                        <Grid className="w-3 h-3 text-cyan-600" /> Test Stage:
                      </span>
                      <button
                        type="button"
                        onClick={() => { soundEngine.playClick(); setBackdropMode('checkerboard'); }}
                        className={`px-2 py-0.5 rounded-lg font-bold transition cursor-pointer ${
                          backdropMode === 'checkerboard'
                            ? 'bg-cyan-50 text-cyan-700 border border-cyan-300'
                            : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        🏁 Alpha Grid
                      </button>
                      <button
                        type="button"
                        onClick={() => { soundEngine.playClick(); setBackdropMode('room'); }}
                        className={`px-2 py-0.5 rounded-lg font-bold transition cursor-pointer ${
                          backdropMode === 'room'
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-300'
                            : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        🎉 Party Room
                      </button>
                      <button
                        type="button"
                        onClick={() => { soundEngine.playClick(); setBackdropMode('dark'); }}
                        className={`px-2 py-0.5 rounded-lg font-bold transition cursor-pointer ${
                          backdropMode === 'dark'
                            ? 'bg-violet-50 text-violet-700 border border-violet-300'
                            : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        🌌 Deep Dark
                      </button>
                    </div>

                    {/* CSS Blend Mode Selector */}
                    <div className="flex items-center space-x-1">
                      <span className="text-[#64748B] font-bold">CSS Blend:</span>
                      <select
                        value={blendMode}
                        onChange={(e) => {
                          soundEngine.playClick();
                          setBlendMode(e.target.value as any);
                        }}
                        className="px-2 py-0.5 rounded-lg bg-white border border-[#E2E8F0] text-[#0F172A] text-[10px] focus:outline-none focus:border-[#6366F1] cursor-pointer"
                      >
                        <option value="normal">Normal (Full Color)</option>
                        <option value="screen">Screen (Remove Black BG)</option>
                        <option value="lighten">Lighten</option>
                        <option value="color-dodge">Color-Dodge (Glow)</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Screen Stage Frame */}
              <div
                className={`relative rounded-2xl border border-purple-500/30 overflow-hidden shadow-inner flex flex-col items-center justify-center ${
                  hasVideo ? 'h-[360px] sm:h-[420px]' : 'min-h-[260px] aspect-video'
                } transition-colors duration-200 ${
                  backdropMode === 'checkerboard'
                    ? 'bg-[#150a26]'
                    : backdropMode === 'room'
                    ? 'bg-gradient-to-b from-[#1b0838] via-[#0c031c] to-[#05010d]'
                    : 'bg-gradient-to-b from-[#1c0c38] via-[#100721] to-[#0a0417]'
                }`}
                style={
                  backdropMode === 'checkerboard'
                    ? CHECKERBOARD_BACKGROUND_STYLE
                    : undefined
                }
              >
                {/* Background Ambient FX / Atmosphere */}
                {backdropMode === 'dark' && (
                  <>
                    <div className="absolute inset-0 bg-gradient-to-tr from-fuchsia-950/30 via-purple-950/40 to-amber-950/30 pointer-events-none" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-gradient-to-tr from-fuchsia-500/20 via-purple-600/15 to-amber-400/20 rounded-full blur-2xl pointer-events-none animate-pulse" />
                  </>
                )}

                {/* Simulated Party Room Backdrop when in Room test mode */}
                {backdropMode === 'room' && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden select-none">
                    <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between opacity-50 text-[9px] text-purple-300">
                      <span className="flex items-center gap-1 font-bold">🎵 Party Stage #402 • Live Room</span>
                      <span className="text-amber-300 font-bold">👑 VIP Lounge</span>
                    </div>
                    <div className="absolute top-1/4 left-1/4 w-32 h-32 bg-fuchsia-600/20 rounded-full blur-2xl animate-pulse" />
                    <div className="absolute top-1/3 right-1/4 w-32 h-32 bg-cyan-600/20 rounded-full blur-2xl animate-pulse delay-300" />
                    <div className="absolute bottom-6 inset-x-4 flex justify-around opacity-35">
                      {[1, 2, 3, 4, 5].map((seat) => (
                        <div key={seat} className="flex flex-col items-center">
                          <div className="w-6 h-6 rounded-full border border-purple-400/40 bg-purple-900/40 flex items-center justify-center text-[9px]">
                            🎤
                          </div>
                          <span className="text-[7px] text-purple-300 mt-0.5">Seat {seat}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 1. REAL VIDEO GIFT PLAYBACK (Directly attached ref for Play/Pause/Seek/Duration/Audio) */}
                {hasVideo && resolvedVideoSrc ? (
                  <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
                    <video
                      key={`${gift.id}-${replayNonce}`}
                      ref={videoRef}
                      src={resolvedVideoSrc}
                      autoPlay
                      playsInline
                      loop={Boolean(gift.loopEnabled)}
                      muted={isMuted}
                      onTimeUpdate={handleVideoTimeUpdate}
                      onLoadedMetadata={handleVideoLoadedMetadata}
                      onEnded={handleVideoEnded}
                      onError={handleVideoError}
                      style={effectiveVideoStyle}
                      className="w-full h-full object-cover"
                    />

                    {/* Format Badge Indicator */}
                    <div className="absolute top-2 right-2 z-20">
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-950/80 text-fuchsia-300 border border-purple-500/40 backdrop-blur-sm">
                        {(gift.assetType || (hasMov ? 'MOV' : 'MP4')).toUpperCase()}
                      </span>
                    </div>

                    {videoError && (
                      <div className="absolute inset-0 p-4 bg-black/80 flex flex-col items-center justify-center text-center z-30">
                        <AlertCircle className="w-6 h-6 text-red-400 mb-1" />
                        <span className="text-xs font-bold text-red-300">{videoError}</span>
                      </div>
                    )}
                  </div>
                ) : hasAnyUniversalAsset && (gift.svgaUrl || gift.vapUrl || gift.pagUrl || gift.jsonUrl || gift.webpUrl || gift.gifUrl || gift.animationUrl) ? (
                  <div className="relative w-full h-full flex items-center justify-center p-3">
                    <UniversalGiftPlayer
                      key={`${gift.id}-${replayNonce}`}
                      src={
                        gift.svgaUrl ||
                        gift.vapUrl ||
                        gift.pagUrl ||
                        gift.jsonUrl ||
                        gift.webpUrl ||
                        gift.gifUrl ||
                        gift.animationUrl ||
                        ''
                      }
                      format={
                        gift.assetType ||
                        (hasSvga
                          ? 'svga'
                          : hasVap
                          ? 'vap'
                          : hasPag
                          ? 'pag'
                          : hasJson
                          ? 'json'
                          : hasAnimation
                          ? 'webp'
                          : undefined)
                      }
                      loop={Boolean(gift.loopEnabled)}
                      muted={isMuted}
                      removeBlackBg={isTransparentBg}
                      blendMode={blendMode}
                      className="w-full h-full max-h-[300px]"
                      onError={() => setVideoError('Error rendering animation asset')}
                    />

                    {/* Format Badge Indicator */}
                    <div className="absolute top-2 right-2 z-20">
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-950/80 text-fuchsia-300 border border-purple-500/40 backdrop-blur-sm">
                        {(gift.assetType || (hasSvga ? 'SVGA' : hasVap ? 'VAP' : hasPag ? 'PAG' : hasJson ? 'JSON' : 'ANIM')).toUpperCase()}
                      </span>
                    </div>

                    {videoError && (
                      <div className="absolute inset-0 p-4 bg-black/80 flex flex-col items-center justify-center text-center z-30">
                        <AlertCircle className="w-6 h-6 text-red-400 mb-1" />
                        <span className="text-xs font-bold text-red-300">{videoError}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  /* 3. REAL VISUAL ICON / THUMBNAIL FALLBACK */
                  <div className="relative z-10 flex flex-col items-center justify-center p-4 text-center max-w-xs space-y-2">
                    <div className="w-24 h-24 rounded-2xl bg-gradient-to-tr from-amber-400/20 via-fuchsia-500/20 to-purple-600/20 border border-purple-500/30 flex items-center justify-center shadow-lg mb-1 overflow-hidden">
                      {gift.thumbnailUrl && !gift.thumbnailUrl.startsWith('data:image/svg+xml') && (gift.thumbnailUrl.startsWith('http') || gift.thumbnailUrl.startsWith('data:') || gift.thumbnailUrl.startsWith('blob:') || gift.thumbnailUrl.startsWith('/')) ? (
                        <img
                          src={gift.thumbnailUrl}
                          alt={gift.name}
                          className="w-16 h-16 object-contain drop-shadow-[0_0_12px_rgba(245,158,11,0.5)]"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <GiftVisualIcon id={gift.id} name={gift.name} icon={gift.icon} size={76} />
                      )}
                    </div>
                    <span className="text-xs font-black text-white">{gift.name}</span>
                  </div>
                )}

                {/* Optional Custom Audio Tag */}
                {hasCustomSound && (
                  <audio
                    ref={audioRef}
                    src={gift.soundUrl}
                    preload="auto"
                    onError={() => setAudioError('Audio playback failed or format unsupported')}
                  />
                )}

                {/* Independent Gift Effect Overlay Layer (Supports Helicopter, Light Burst, etc.) */}
                {gift.effectSettings && (
                  <GiftEffectLayer
                    effectSettings={gift.effectSettings}
                    isPlaying={isPlaying}
                  />
                )}

                {/* Sender & Recipient Stage Overlay Banner */}
                <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between pointer-events-none">
                  <div className="flex items-center space-x-1.5 px-2 py-1 rounded-full bg-black/70 backdrop-blur-md border border-purple-500/30 text-[10px]">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                    <span className="font-bold text-gray-300">Admin Preview</span>
                    <span className="text-purple-400">➔</span>
                    <span className="font-bold text-amber-300">Party Stage</span>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    {/* Live Stage Transparency Badge Switcher */}
                    <button
                      type="button"
                      onClick={handleToggleTransparentBg}
                      className={`pointer-events-auto px-2 py-0.5 rounded-full text-[9px] font-black uppercase transition flex items-center gap-1 border shadow-xs cursor-pointer ${
                        isTransparentBg
                          ? 'bg-emerald-500/30 text-emerald-300 border-emerald-400/50 hover:bg-emerald-500/40'
                          : 'bg-red-500/20 text-red-300 border-red-500/30 hover:bg-red-500/30'
                      }`}
                      title="Click to toggle transparent background"
                    >
                      <span>{isTransparentBg ? '✨ Transparent BG ON' : '⚠️ Black BG Visible'}</span>
                    </button>

                    {gift.effectType && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-gradient-to-r from-fuchsia-600 to-amber-500 text-white shadow-xs">
                        {gift.effectType}
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom Overlay Info Tag */}
                <div className="absolute bottom-2 left-2 right-2 z-20 flex items-center justify-between pointer-events-none">
                  <span className="text-[10px] font-black text-white/90 drop-shadow-md">
                    {gift.name || 'Gift'}
                  </span>
                  <span className="text-[10px] font-black text-cyan-300 drop-shadow-md flex items-center gap-0.5">
                    <Gem className="w-2.5 h-2.5 text-cyan-400" />
                    {(gift.coinPrice ?? gift.price ?? gift.diamondPrice ?? 0).toLocaleString()} 💎
                  </span>
                </div>
              </div>

              {/* Progress Scrubbing Bar & Duration (Requirement 5) */}
              <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                  <span className="text-indigo-600 flex items-center gap-1 font-bold">
                    <Clock className="w-3 h-3 text-[#6366F1]" />
                    {currentTime.toFixed(1)}s
                  </span>
                  <span className="text-[#64748B]">
                    / {totalDuration.toFixed(1)}s {gift.loopEnabled ? '(Loop ON 🔁)' : ''}
                  </span>
                </div>

                {/* Interactive / Visual Slider */}
                <div className="relative w-full flex items-center">
                  <input
                    type="range"
                    min="0"
                    max={totalDuration || 3.5}
                    step="0.05"
                    value={currentTime}
                    onChange={handleSeek}
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#6366F1]"
                  />
                </div>
              </div>

              {/* Playback Controls Deck (Requirement 7: Play / Stop / Replay) */}
              <div className="grid grid-cols-3 gap-2">
                {/* Play / Pause Toggle */}
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-xs font-black text-white flex items-center justify-center gap-1.5 shadow-md shadow-indigo-500/20 transition active:scale-95 cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-white" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-white" /> Play
                    </>
                  )}
                </button>

                {/* Stop Button */}
                <button
                  type="button"
                  onClick={handleStop}
                  className="py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold text-rose-700 flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current text-rose-600" /> Stop
                </button>

                {/* Replay Button */}
                <button
                  type="button"
                  onClick={handleReplay}
                  className="py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-xs font-bold text-indigo-700 flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-indigo-600" /> Replay
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: USER GIFT PANEL ITEM (Requirement 10) */}
          {activeTab === 'tray' && (
            <div className="space-y-3 animate-in fade-in">
              <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold flex items-center gap-1.5 text-[#0F172A]">
                    <Sparkles className="w-3.5 h-3.5 text-[#6366F1]" /> User Gift Tray Card
                  </span>
                  <span className="text-[10px] text-indigo-600 font-semibold">4-Column Grid Preview</span>
                </div>

                {/* Simulated 4-Column Tray Mockup */}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 p-3 rounded-xl bg-white border border-[#E2E8F0]">
                  {/* The Actual User-Facing Gift Item */}
                  <div className="relative rounded-2xl p-2 flex flex-col items-center text-center bg-indigo-50/90 border-2 border-[#6366F1] shadow-md cursor-pointer">
                    {/* Top Badges */}
                    {gift.isNew && (
                      <span className="absolute -top-1.5 left-1 px-1.5 py-0.2 rounded-full text-[7px] font-black bg-gradient-to-r from-amber-400 to-orange-500 text-white shadow-xs">
                        NEW
                      </span>
                    )}

                    {gift.svipOnly ? (
                      <span className="absolute -top-1.5 right-1 px-1.5 py-0.2 rounded-full text-[7px] font-black bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 shadow-xs">
                        SVIP
                      </span>
                    ) : gift.vipOnly ? (
                      <span className="absolute -top-1.5 right-1 px-1.5 py-0.2 rounded-full text-[7px] font-black bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs">
                        VIP
                      </span>
                    ) : gift.badge ? (
                      <span className="absolute -top-1.5 right-1 px-1 py-0.2 rounded-full text-[7px] font-black bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-xs">
                        {gift.badge}
                      </span>
                    ) : null}

                    {/* Icon, Video Preview, or Visual Icon */}
                    <div className="h-11 flex items-center justify-center mb-1 filter drop-shadow">
                      {hasVideo && resolvedVideoSrc ? (
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-900 border border-indigo-200">
                          <video
                            src={`${resolvedVideoSrc}#t=0.1`}
                            autoPlay
                            loop
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : gift.thumbnailUrl && !gift.thumbnailUrl.startsWith('data:image/svg+xml') && (gift.thumbnailUrl.startsWith('http') || gift.thumbnailUrl.startsWith('data:') || gift.thumbnailUrl.startsWith('blob:') || gift.thumbnailUrl.startsWith('/')) ? (
                        <img
                          src={gift.thumbnailUrl}
                          alt={gift.name}
                          className="w-9 h-9 object-contain"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <GiftVisualIcon id={gift.id} name={gift.name} icon={gift.icon} size={38} />
                      )}
                    </div>

                    <span className="text-[10px] font-bold text-[#0F172A] truncate w-full">
                      {gift.name || 'Untitled Gift'}
                    </span>

                    <div className="flex items-center space-x-1 text-cyan-700 text-[10px] font-extrabold mt-0.5 tabular-nums">
                      <Gem className="w-2.5 h-2.5 text-cyan-600" />
                      <span>{(gift.coinPrice ?? gift.price ?? gift.diamondPrice ?? 0).toLocaleString()}</span>
                    </div>
                  </div>

                  {/* Neighboring Sample Slots to visually verify contrast */}
                  {[
                    { name: 'Rose', icon: '🌹', price: 10 },
                    { name: 'Diamond Ring', icon: '💍', price: 500 },
                    { name: 'Supercar', icon: '🏎️', price: 10000 },
                  ].map((sample, idx) => (
                    <div
                      key={idx}
                      className="relative rounded-2xl p-2 flex flex-col items-center text-center bg-[#F8FAFC] border border-[#E2E8F0] opacity-75"
                    >
                      <div className="h-10 flex items-center justify-center mb-1">
                        <span className="text-2xl">{sample.icon}</span>
                      </div>
                      <span className="text-[9px] font-bold text-[#475569] truncate w-full">
                        {sample.name}
                      </span>
                      <div className="flex items-center space-x-0.5 text-cyan-700 text-[9px] font-bold mt-0.5 tabular-nums">
                        <Gem className="w-2 h-2 text-cyan-600" />
                        <span>{sample.price}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-[#64748B] text-center">
                  This preview renders the actual layout, typography, and badges users see when opening the Gift Tray in party rooms.
                </p>
              </div>
            </div>
          )}

          {/* Quick Specs Overview Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[#64748B] block text-[10px]">Category / Tags</span>
              <span className="font-bold text-indigo-700 truncate block" title={gift.categories?.join(', ') || gift.category || 'Popular'}>
                {gift.categories && gift.categories.length > 0 ? gift.categories.join(', ') : (gift.category || 'Popular')}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[#64748B] block text-[10px]">Gift Price</span>
              <span className="font-bold text-sky-700 flex items-center gap-1 font-mono tabular-nums">
                💎 {(gift.coinPrice || (gift.price ? gift.price * 10 : 0)).toLocaleString()}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[#64748B] block text-[10px]">Diamond Price</span>
              <span className="font-bold text-cyan-700 flex items-center gap-1 font-mono tabular-nums">
                <Gem className="w-3 h-3 text-cyan-600" />
                {(gift.diamondPrice || gift.price || 0).toLocaleString()} 💎
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[#64748B] block text-[10px]">Animation Asset</span>
              <span className="font-bold text-emerald-700 truncate block">
                {hasVideo ? 'Cinematic Video (MP4) 🎥' : hasAnimation ? 'Animated (GIF/WebP) ✨' : 'Static Icon / Thumb 🏷️'}
              </span>
            </div>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="p-4 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center space-x-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#0F172A] transition active:scale-95 cursor-pointer"
          >
            Close Preview
          </button>

          {onTriggerFullPreview && (
            <button
              type="button"
              onClick={() => {
                onTriggerFullPreview({
                  ...gift,
                  removeBlackBg: isTransparentBg,
                  transparentBg: isTransparentBg,
                  blendMode: isTransparentBg ? blendMode : 'normal',
                });
                onClose();
              }}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-xs font-black text-white flex items-center justify-center gap-1.5 shadow-md shadow-indigo-500/20 transition active:scale-95 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> Room Stage FX
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
