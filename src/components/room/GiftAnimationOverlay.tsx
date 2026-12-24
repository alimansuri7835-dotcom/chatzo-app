import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';
import { Volume2, VolumeX, Gem, Crown, Gift, Sparkles, Users } from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { UniversalGiftPlayer, detectGiftFormat } from '../common/UniversalGiftPlayer';
import { isLuxuryGift, hasAnimatedGiftMedia, isComboRainGift } from '../../utils/giftTypes';
import { ComboRainGiftOverlay } from './ComboRainGiftOverlay';
import {
  isGiftStudioItem,
  isGiftStudioVideoType,
} from '../../services/giftAddStudioService';
import { GiftFourSideFeatherMask } from '../common/GiftFourSideFeatherMask';
import { AlphaKeyGiftMedia } from '../common/AlphaKeyGiftMedia';
import { shouldDefaultRemoveBlackBg } from '../../utils/giftLumaMatte';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

const FRAME_STAGE_BORDER_CLASS: Record<string, string> = {
  royal_gold: 'border-2 border-amber-400/70 shadow-[0_0_28px_rgba(245,158,11,0.35)] rounded-[28px]',
  neon_cyber: 'border-2 border-cyan-400/70 shadow-[0_0_28px_rgba(34,211,238,0.35)] rounded-[28px]',
  romantic_rose: 'border-2 border-pink-400/70 shadow-[0_0_28px_rgba(244,63,94,0.35)] rounded-[28px]',
  crystal_glass: 'border border-white/45 shadow-[0_0_22px_rgba(255,255,255,0.2)] rounded-[28px]',
  minimal: 'border border-white/20 rounded-[28px]',
  none: '',
};

const BANNER_STYLE_TINT_CLASS: Record<string, string> = {
  royal_gold: 'ring-1 ring-amber-400/45 bg-amber-950/35 rounded-2xl',
  neon: 'ring-1 ring-cyan-400/45 bg-indigo-950/35 rounded-2xl',
  glass: 'ring-1 ring-white/25 bg-slate-950/30 rounded-2xl',
  minimal: 'rounded-2xl',
};

export const GiftAnimationOverlay: React.FC = () => {
  const { activeGiftAnimation, dismissGiftAnimation, activeRoom } = useApp();
  const [isMuted, setIsMuted] = useState(false);
  const [isFadedIn, setIsFadedIn] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [senderImgFailed, setSenderImgFailed] = useState(false);
  const [receiverImgFailed, setReceiverImgFailed] = useState(false);
  const [bannerVideoFailed, setBannerVideoFailed] = useState(false);
  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const [studioIconFailed, setStudioIconFailed] = useState(false);
  const customAudioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const bannerVideoRef = useRef<HTMLVideoElement | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const dismissTimerRef = useRef<number | null>(null);
  const watchdogTimerRef = useRef<number | null>(null);
  const rafInRef = useRef<number | null>(null);
  const hasTriggeredDismissRef = useRef<boolean>(false);

  const fadeInMs = Math.max(0, Math.min(2000, Number(activeGiftAnimation?.gift?.fadeInDuration ?? 300)));
  const fadeOutMs = Number(activeGiftAnimation?.gift?.fadeOutDuration || 600);
  const fadeOutSec = Math.max(0.2, Math.min(3.0, fadeOutMs > 10 ? fadeOutMs / 1000 : fadeOutMs));

  const clearAllTimers = () => {
    if (rafInRef.current) {
      window.cancelAnimationFrame(rafInRef.current);
      rafInRef.current = null;
    }
    if (fadeTimerRef.current) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (dismissTimerRef.current) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    if (watchdogTimerRef.current) {
      window.clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
  };

  const cleanupMediaElements = () => {
    const vEl = videoRef.current;
    if (vEl) {
      try {
        vEl.pause();
        vEl.removeAttribute('src');
        vEl.load();
      } catch {}
    }
    const bvEl = bannerVideoRef.current;
    if (bvEl) {
      try {
        bvEl.pause();
        bvEl.removeAttribute('src');
        bvEl.load();
      } catch {}
    }
    const aEl = customAudioRef.current;
    if (aEl) {
      try {
        aEl.pause();
        aEl.currentTime = 0;
      } catch {}
    }
  };

  const scheduleEndTimers = (targetDurationSec: number) => {
    if (fadeTimerRef.current) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (dismissTimerRef.current) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }

    const safeDurSec = Math.max(1.2, Math.min(24, targetDurationSec));
    const fadeStartMs = Math.max(250, Math.round((safeDurSec - fadeOutSec) * 1000));
    fadeTimerRef.current = window.setTimeout(() => {
      hasTriggeredDismissRef.current = true;
      setIsFadingOut(true);
    }, fadeStartMs);

    dismissTimerRef.current = window.setTimeout(() => {
      cleanupMediaElements();
      dismissGiftAnimation();
    }, Math.round(safeDurSec * 1000));
  };

  const triggerSmoothDismiss = () => {
    if (hasTriggeredDismissRef.current) return;
    hasTriggeredDismissRef.current = true;
    clearAllTimers();
    setIsFadingOut(true);
    dismissTimerRef.current = window.setTimeout(() => {
      cleanupMediaElements();
      dismissGiftAnimation();
    }, Math.round(fadeOutSec * 1000));
  };

  const forceImmediateDismiss = () => {
    clearAllTimers();
    cleanupMediaElements();
    dismissGiftAnimation();
  };

  useEffect(() => {
    hasTriggeredDismissRef.current = false;
    setIsFadingOut(false);
    setIsFadedIn(fadeInMs === 0);
    setSenderImgFailed(false);
    setReceiverImgFailed(false);
    setBannerVideoFailed(false);
    setBannerImgFailed(false);
    setStudioIconFailed(false);
    clearAllTimers();

    if (!activeGiftAnimation || !activeGiftAnimation.gift) return;

    if (fadeInMs > 0) {
      rafInRef.current = window.requestAnimationFrame(() => {
        setIsFadedIn(true);
      });
    }

    const currentGift = activeGiftAnimation.gift;
    const studioDurationMs = Number((currentGift as any).durationMs || 0);
    const explicitAnimDur =
      studioDurationMs > 0
        ? studioDurationMs / 1000
        : Number(
            currentGift.animationDuration ??
              (currentGift.durationMode && currentGift.durationMode !== 'auto'
                ? Number(currentGift.durationMode)
                : currentGift.duration || 0)
          );
    const hasVideoSource = Boolean(
      currentGift.videoUrl ||
        currentGift.movUrl ||
        isGiftStudioVideoType((currentGift as any).mediaType) ||
        (currentGift.animationUrl && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(currentGift.animationUrl))
    );
    const targetDurationSec =
      explicitAnimDur > 0
        ? explicitAnimDur
        : hasVideoSource
        ? 16
        : isComboRainGift(currentGift, activeGiftAnimation.combo)
        ? 3.8
        : 3.5;

    scheduleEndTimers(targetDurationSec);

    // Hard watchdog guarantee so overlays never stay stuck on screen if media stalls
    const watchdogMs = Math.round((Math.min(24, targetDurationSec) + fadeOutSec + 1.5) * 1000);
    watchdogTimerRef.current = window.setTimeout(() => {
      forceImmediateDismiss();
    }, watchdogMs);

    return () => {
      clearAllTimers();
      cleanupMediaElements();
    };
  }, [activeGiftAnimation?.id]);

  useEffect(() => {
    if (!activeGiftAnimation || !activeGiftAnimation.gift) return;

    const currentGift = activeGiftAnimation.gift;
    if (
      !isLuxuryGift(currentGift, activeGiftAnimation.combo) &&
      !isComboRainGift(currentGift, activeGiftAnimation.combo)
    )
      return;

    const customAudioUrl = currentGift.audioUrl || currentGift.soundUrl;
    const hasNativeVideoSound = Boolean(
      (currentGift.videoUrl || (currentGift.animationUrl && currentGift.animationUrl.includes('.mp4'))) &&
        currentGift.useMp4Audio !== false
    );
    if (customAudioUrl && currentGift.soundEnabled !== false && !isMuted && customAudioRef.current) {
      customAudioRef.current.currentTime = 0;
      customAudioRef.current.volume = (currentGift.volume ?? 80) / 100;
      customAudioRef.current.play().catch((err) => {
        console.warn('Audio playback note:', err);
      });
    } else if (
      !hasNativeVideoSound &&
      currentGift.soundEnabled !== false &&
      !isMuted &&
      currentGift.soundEffect !== 'wow-banana' &&
      currentGift.soundEffect !== 'kiss'
    ) {
      soundEngine.playGiftFanfare();
    }
  }, [activeGiftAnimation, isMuted]);

  // Reliable MP4 autoplay: try playing with sound first; if browser blocks unmuted autoplay, fallback to muted so video never freezes
  useEffect(() => {
    const el = videoRef.current;
    if (!activeGiftAnimation?.id || !el) return;
    const vol = Math.max(0, Math.min(1, (activeGiftAnimation.gift?.volume ?? 95) / 100));
    el.volume = vol;
    el.currentTime = 0;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (!videoRef.current) return;
        videoRef.current.muted = true;
        setIsMuted(true);
        videoRef.current.play().catch(() => {});
      });
    }
  }, [activeGiftAnimation?.id, activeGiftAnimation?.gift?.volume]);

  if (!activeGiftAnimation || !activeGiftAnimation.gift) return null;

  const gift = activeGiftAnimation.gift;

  // Strictly only render overlay for genuine animated video/SVGA/VAP/PAG/JSON/GIF media,
  // explicit stage-configured gifts, or combo rain streaks (combo >= 99).
  if (!hasAnimatedGiftMedia(gift) && !isComboRainGift(gift, activeGiftAnimation.combo)) return null;

  const {
    senderId,
    senderName,
    senderAvatar: rawSenderAvatar,
    receiverId,
    receiverName,
    receiverAvatar: rawReceiverAvatar,
    combo,
  } = activeGiftAnimation;
  const senderAvatar =
    rawSenderAvatar ||
    activeRoom?.seats?.find((s) => s?.user?.id === senderId || (senderName && s?.user?.name === senderName))?.user?.avatar ||
    (activeRoom?.host?.id === senderId ? activeRoom?.host?.avatar : '') ||
    '';
  const receiverAvatar =
    rawReceiverAvatar ||
    activeRoom?.seats?.find((s) => s?.user?.id === receiverId || (receiverName && s?.user?.name === receiverName))?.user?.avatar ||
    (activeRoom?.host?.id === receiverId ? activeRoom?.host?.avatar : '') ||
    '';

  const isHalfScreen =
    gift.displayMode === 'half_screen' || gift.fullScreenEffect === false;
  const scaleFactor = Number(gift.videoScale ?? 100) / 100;
  const edgeFadeVal = Number(gift.edgeFade ?? 50);
  const blendMode = gift.blendMode || 'screen';
  const frameStyleClass =
    FRAME_STAGE_BORDER_CLASS[String(gift.frameStyle || 'none')] || '';

  const showSenderReceiverBanner =
    gift.showSenderReceiverName !== false &&
    gift.senderReceiverConfig?.enabled !== false &&
    activeGiftAnimation.showSenderReceiverName !== false;
  const bannerCfg = gift.senderReceiverConfig;
  const showSenderDp = bannerCfg?.showSenderDp !== false;
  const showReceiverDp = bannerCfg?.showReceiverDp !== false;
  const showSenderName = bannerCfg?.showSenderName !== false;
  const showReceiverName = bannerCfg?.showReceiverName !== false;
  const bannerBgTint =
    BANNER_STYLE_TINT_CLASS[String(bannerCfg?.backgroundStyle || '')] || '';

  const maskGradient = edgeFadeVal <= 0
    ? 'none'
    : `linear-gradient(to right, transparent 0%, rgba(0,0,0,0.5) ${edgeFadeVal * 0.15}%, black ${edgeFadeVal * 0.3}%, black ${100 - edgeFadeVal * 0.3}%, rgba(0,0,0,0.5) ${100 - edgeFadeVal * 0.15}%, transparent 100%), linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.5) ${edgeFadeVal * 0.15}%, black ${edgeFadeVal * 0.3}%, black ${100 - edgeFadeVal * 0.3}%, rgba(0,0,0,0.5) ${100 - edgeFadeVal * 0.15}%, transparent 100%)`;

  const fourSideFadeStyle: React.CSSProperties = {
    transform: `scale(${scaleFactor})`,
    transformOrigin: 'center center',
    mixBlendMode: blendMode as any,
    WebkitMaskImage: maskGradient,
    WebkitMaskComposite: 'destination-in',
    maskImage: maskGradient,
    maskComposite: 'intersect',
  };

  const overlayOpacityStyle: React.CSSProperties = {
    opacity: isFadingOut ? 0 : isFadedIn ? 1 : 0,
    transition: `opacity ${isFadingOut ? Math.round(fadeOutSec * 1000) : fadeInMs}ms ease-in-out`,
  };

  const handleVideoMetadataSync = () => {
    const el = videoRef.current;
    if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;
    if (gift.durationMode === 'auto' || !gift.animationDuration) {
      const targetSec = Math.max(1.5, Math.min(24, el.duration));
      if (!hasTriggeredDismissRef.current) {
        scheduleEndTimers(targetSec);
      }
    }
  };

  // Exclusive Couple-to-Couple (CP) Video Gift check (kept on dedicated couple display)
  const isCpVideoGiftCheck =
    Boolean(gift.cpOnly) ||
    gift.id === 'gift-cp-candle-love-200k' ||
    gift.id === 'gift-cp-true-love-150k' ||
    Boolean(
      gift.videoUrl &&
        (gift.videoUrl.includes('1796449780_8f44d1c9') ||
          gift.videoUrl.includes('1796449843_ce090c59'))
    );

  // Tier-based Combo Rain effect ONLY when combo count reaches >= 99 (x1..x98 keep normal animation)
  if (!isCpVideoGiftCheck && isComboRainGift(gift, combo)) {
    const isAllSeatsGift =
      Boolean(activeGiftAnimation.isAllSeats) ||
      String(receiverId || '').toLowerCase() === 'all_seats';
    const displayReceiverName = isAllSeatsGift ? 'All Seats' : receiverName || '';
    const handleRainVideoMetadata = (el: HTMLVideoElement) => {
      if (!Number.isFinite(el.duration) || el.duration <= 0) return;
      if (gift.durationMode === 'auto' || !gift.animationDuration) {
        const targetSec = Math.max(1.8, Math.min(24, el.duration));
        if (!hasTriggeredDismissRef.current) {
          scheduleEndTimers(targetSec);
        }
      }
    };

    return (
      <ComboRainGiftOverlay
        animationId={activeGiftAnimation.id}
        gift={gift}
        senderName={senderName || 'Member'}
        senderAvatar={senderAvatar}
        receiverName={displayReceiverName}
        combo={Math.max(1, Number(combo || 1))}
        comboPulseKey={activeGiftAnimation.comboPulseKey}
        isMuted={isMuted}
        onToggleMute={() => setIsMuted((prev) => !prev)}
        onVideoMetadata={handleRainVideoMetadata}
        onEnded={triggerSmoothDismiss}
        onError={forceImmediateDismiss}
        overlayOpacityStyle={overlayOpacityStyle}
      />
    );
  }

  // 3-Layer Transparent Gift Overlay for URL-only Gift Add Studio gifts
  if (isGiftStudioItem(gift)) {
    const studioMediaSrc = String(gift.animationUrl || gift.videoUrl || '').trim();
    const isVideoStudioGift = isGiftStudioVideoType((gift as any).mediaType);
    const unitDiamonds = Number(gift.price ?? gift.diamondPrice ?? gift.coinPrice ?? 0);
    const totalCount = Math.max(1, Number(combo || 1));
    const isAllSeatsGift =
      Boolean(activeGiftAnimation.isAllSeats) ||
      String(receiverId || '').toLowerCase() === 'all_seats';
    const displayReceiverName = isAllSeatsGift ? 'All Seats' : receiverName || 'Member';
    const senderSeatUser = activeRoom?.seats?.find(
      (s) => s?.user?.id === senderId || (senderName && s?.user?.name === senderName)
    )?.user;
    const receiverSeatUser = activeRoom?.seats?.find(
      (s) => s?.user?.id === receiverId || (receiverName && s?.user?.name === receiverName)
    )?.user;
    const resolvedSenderFrame =
      activeGiftAnimation.senderFrame ||
      senderSeatUser?.avatarFrame ||
      (senderSeatUser as any)?.activeAvatarFrame ||
      (activeRoom?.host?.id === senderId ? activeRoom?.host?.avatarFrame : '') ||
      '';
    const resolvedReceiverFrame = isAllSeatsGift
      ? ''
      : activeGiftAnimation.receiverFrame ||
        receiverSeatUser?.avatarFrame ||
        (receiverSeatUser as any)?.activeAvatarFrame ||
        (activeRoom?.host?.id === receiverId ? activeRoom?.host?.avatarFrame : '') ||
        '';
    const resolvedSenderUniqueId =
      activeGiftAnimation.senderUniqueId ||
      senderSeatUser?.uniqueId ||
      (activeRoom?.host?.id === senderId ? activeRoom?.host?.uniqueId : '') ||
      '';
    const rawGiftIcon = String(gift.iconUrl || gift.thumbnailUrl || gift.imageUrl || '').trim();
    const safeGiftIconUrl = rawGiftIcon.startsWith('https://') ? rawGiftIcon : '';

    const studioBannerStyle = gift.bannerStyle || 'royal_gold';
    const bannerAccentFilter =
      studioBannerStyle === 'cp_neon'
        ? 'drop-shadow(0 6px 18px rgba(236,72,153,0.65))'
        : studioBannerStyle === 'vip_crown'
        ? 'drop-shadow(0 6px 20px rgba(250,204,21,0.72))'
        : 'drop-shadow(0 6px 18px rgba(0,0,0,0.7))';
    const senderInitial = (senderName || 'S').trim().charAt(0).toUpperCase() || 'S';
    const receiverInitial = displayReceiverName.trim().charAt(0).toUpperCase() || 'R';
    const studioRemoveBlackBg =
      typeof gift.removeBlackBg === 'boolean'
        ? gift.removeBlackBg
        : shouldDefaultRemoveBlackBg((gift as any).mediaType);
    const studioLumaThreshold = (gift as any).lumaThreshold;
    const studioLumaSoftness = (gift as any).lumaSoftness;

    return (
      <div
        className="fixed inset-0 z-[42] flex flex-col items-center justify-between px-2 select-none pointer-events-none"
        style={{
          ...overlayOpacityStyle,
          paddingTop: 'calc(var(--safe-top) + 3.75rem)',
          paddingBottom: 'calc(var(--safe-bottom) + 4rem)',
        }}
      >
        {/* Top Floating Mute Toggle for Video Gifts */}
        {isVideoStudioGift && (
          <div
            className="pointer-events-auto absolute right-3 z-30"
            style={{ top: 'calc(var(--safe-top) + 4rem)' }}
          >
            <button
              type="button"
              onClick={() => setIsMuted(!isMuted)}
              className="p-2 rounded-full bg-black/55 hover:bg-black/75 border border-amber-300/40 text-white transition cursor-pointer"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-gray-300" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-amber-300" />
              )}
            </button>
          </div>
        )}

        {/* Layer 1 (Top Restored Ornate Banner): Sender Wreath DP + Name/ID | Center Octagon Gift + xCombo Pill | Receiver Blue Frame DP + Name */}
        <motion.div
          key={`studio-banner-${activeGiftAnimation.id}`}
          initial={{ y: -18, opacity: 0, scale: 0.94 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          className="relative z-20 w-full max-w-[404px] aspect-[628/216] mx-auto select-none"
        >
          <img
            src="/assets/banners/gift_sender_receiver_banner.webp"
            alt={`${senderName || 'Sender'} sent ${gift.name} to ${displayReceiverName}`}
            draggable={false}
            style={{ filter: bannerAccentFilter }}
            className="pointer-events-none relative z-[1] w-full h-full object-contain"
          />

          {/* Left Circular Sender Avatar inside Crowned Gold Wreath */}
          <div className="pointer-events-none absolute left-[12.50%] top-[49.31%] -translate-x-1/2 -translate-y-1/2 z-[5] w-[9.08%] aspect-square rounded-full overflow-hidden bg-[#1a142e] ring-1 ring-amber-300/35 flex items-center justify-center">
            {senderAvatar && !senderImgFailed ? (
              <img
                src={senderAvatar}
                alt={senderName || 'Sender'}
                onError={() => setSenderImgFailed(true)}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-amber-500/80 via-purple-800 to-indigo-950 flex items-center justify-center text-amber-100 font-black text-[clamp(11px,3.1vw,14px)]">
                {senderInitial}
              </div>
            )}
          </div>

          {/* Left Sender Name above baked "Sender ->" */}
          <div className="pointer-events-none absolute left-[21.1%] top-[38.6%] z-[5] w-[17.6%] h-[13.8%] flex items-center overflow-hidden">
            <span
              className="w-full truncate font-extrabold text-[clamp(9.5px,2.7vw,12px)] leading-none tracking-wide text-amber-100"
              style={{
                textShadow: '0 1px 3px rgba(0,0,0,0.95), 0 0 8px rgba(245,158,11,0.45)',
              }}
            >
              {senderName || 'Sender'}
            </span>
          </div>

          {/* Optional Sender ID tucked cleanly below baked "Sender ->" */}
          {resolvedSenderUniqueId && (
            <div className="pointer-events-none absolute left-[21.1%] top-[62.2%] z-[5] w-[17.6%] flex items-center overflow-hidden">
              <span className="px-1 py-[1px] rounded bg-amber-500/20 border border-amber-300/40 text-amber-200 font-mono font-bold text-[clamp(6.5px,1.9vw,8px)] leading-none truncate">
                ID {resolvedSenderUniqueId}
              </span>
            </div>
          )}

          {/* Center Octagon Live Gift Effect / HTTPS Icon */}
          <div
            className="pointer-events-none absolute left-[50.0%] top-[45.2%] -translate-x-1/2 -translate-y-1/2 z-[5] w-[13.4%] aspect-square flex items-center justify-center overflow-hidden bg-[#181214]"
            style={{
              clipPath:
                'polygon(18% 0%, 82% 0%, 100% 18%, 100% 82%, 82% 100%, 18% 100%, 0% 82%, 0% 18%)',
            }}
          >
            {safeGiftIconUrl && !studioIconFailed ? (
              <img
                src={safeGiftIconUrl}
                alt={gift.name}
                onError={() => setStudioIconFailed(true)}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : isVideoStudioGift && studioMediaSrc && !bannerVideoFailed ? (
              <video
                key={`studio-banner-vid-${activeGiftAnimation.id}`}
                ref={bannerVideoRef}
                src={studioMediaSrc}
                autoPlay
                loop
                muted
                playsInline
                preload="auto"
                disablePictureInPicture
                disableRemotePlayback
                onError={() => setBannerVideoFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : studioMediaSrc && !isVideoStudioGift && !bannerImgFailed ? (
              <img
                src={studioMediaSrc}
                alt={gift.name}
                onError={() => setBannerImgFailed(true)}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <Gift className="w-5 h-5 text-amber-300" />
            )}
          </div>

          {/* Center Bottom Orange Pill Combo Counter: x{totalCount} */}
          <div className="pointer-events-none absolute left-[50.0%] top-[73.8%] -translate-x-1/2 -translate-y-1/2 z-[6] w-[8.2%] h-[9.2%] flex items-center justify-center">
            <motion.span
              key={`${activeGiftAnimation.id}-combo-${totalCount}-${activeGiftAnimation.comboPulseKey || 0}`}
              initial={{ scale: 1.5, rotate: -6 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 16 }}
              className="font-black italic text-[clamp(8.5px,2.4vw,11px)] leading-none tracking-tight text-white tabular-nums"
              style={{
                textShadow: '0 1px 2px rgba(120,53,15,0.95), 0 0 4px rgba(180,83,9,0.85)',
              }}
            >
              x{totalCount}
            </motion.span>
          </div>

          {/* Right Receiver Name */}
          <div className="pointer-events-none absolute left-[62.6%] top-[42.2%] z-[5] w-[18.4%] h-[15.2%] flex items-center justify-end overflow-hidden text-right">
            <span
              className="w-full truncate font-extrabold text-[clamp(9.5px,2.7vw,12px)] leading-none tracking-wide text-sky-300"
              style={{
                textShadow: '0 1px 3px rgba(0,0,0,0.95), 0 0 8px rgba(56,189,248,0.45)',
              }}
            >
              {displayReceiverName}
            </span>
          </div>

          {/* Right Circular Receiver Avatar inside Ornate Blue Frame */}
          <div className="pointer-events-none absolute left-[87.50%] top-[49.07%] -translate-x-1/2 -translate-y-1/2 z-[5] w-[9.40%] aspect-square rounded-full overflow-hidden bg-[#161220] ring-1 ring-sky-300/35 flex items-center justify-center">
            {isAllSeatsGift ? (
              <div className="w-full h-full bg-gradient-to-br from-amber-300 via-yellow-500 to-purple-700 flex items-center justify-center">
                <Users className="w-[60%] h-[60%] text-[#2E1065]" />
              </div>
            ) : receiverAvatar && !receiverImgFailed ? (
              <img
                src={receiverAvatar}
                alt={displayReceiverName}
                onError={() => setReceiverImgFailed(true)}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-sky-500/80 via-indigo-800 to-slate-950 flex items-center justify-center text-sky-100 font-black text-[clamp(11px,3.1vw,14px)]">
                {receiverInitial}
              </div>
            )}
          </div>
        </motion.div>

        {/* Layer 2 (Center SVG Multiplied Linear 4-Side Edge Fade Mask) */}
        <div className="relative z-10 flex-1 w-full flex items-center justify-center my-2 isolate">
          <GiftFourSideFeatherMask
            fadeEnabled={
              typeof gift.fadeEnabled === 'boolean'
                ? gift.fadeEnabled
                : (gift as any).mediaType !== 'png'
            }
            fadeTop={Number(gift.fadeTop ?? 12)}
            fadeBottom={Number(gift.fadeBottom ?? 12)}
            fadeLeft={Number(gift.fadeLeft ?? 12)}
            fadeRight={Number(gift.fadeRight ?? 12)}
            className="w-full h-full max-w-[460px] max-h-[68vh]"
          >
            <AlphaKeyGiftMedia
              key={activeGiftAnimation.id}
              src={studioMediaSrc || DEFAULT_AVATAR_DATA_URI}
              isVideo={isVideoStudioGift}
              enabled={studioRemoveBlackBg}
              threshold={studioLumaThreshold}
              softness={studioLumaSoftness}
              videoRef={isVideoStudioGift ? videoRef : undefined}
              autoPlay
              playsInline
              loop={false}
              muted={isMuted}
              alt={gift.name}
              onLoadedMetadata={isVideoStudioGift ? handleVideoMetadataSync : undefined}
              onEnded={isVideoStudioGift ? triggerSmoothDismiss : undefined}
              onError={forceImmediateDismiss}
              className="w-full h-full bg-transparent object-contain"
            />
          </GiftFourSideFeatherMask>
        </div>

        {/* Layer 3 (Bottom Pill): Translucent pill showing gift name & price */}
        <div className="relative z-20 px-4 py-1.5 rounded-full bg-black/55 backdrop-blur-md border border-amber-300/45 shadow-lg flex items-center gap-2 text-xs font-black text-amber-100 whitespace-nowrap max-w-[92vw]">
          <span className="truncate">{gift.name}</span>
          <span className="text-amber-300/70">•</span>
          <span className="flex items-center gap-1 text-amber-300 tabular-nums shrink-0">
            <Gem className="w-3.5 h-3.5" />
            <span>{unitDiamonds.toLocaleString()} Diamonds</span>
          </span>
        </div>
      </div>
    );
  }

  // Exclusive Couple-to-Couple (CP) Video Gift Full-Screen Display with Sender & Receiver Name Banner
  const isCpCoupleVideoGift =
    Boolean(gift.cpOnly) ||
    gift.id === 'gift-cp-candle-love-200k' ||
    gift.id === 'gift-cp-true-love-150k' ||
    Boolean(
      gift.videoUrl &&
        (gift.videoUrl.includes('1796449780_8f44d1c9') ||
          gift.videoUrl.includes('1796449843_ce090c59'))
    );

  const resolvedGiftEffectSrc =
    gift.svgaUrl ||
    gift.vapUrl ||
    gift.pagUrl ||
    gift.jsonUrl ||
    gift.movUrl ||
    gift.videoUrl ||
    gift.gifUrl ||
    gift.webpUrl ||
    gift.animationUrl ||
    (gift.stageOverlayEnabled || gift.fullScreenEffect ? gift.imageUrl || gift.thumbnailUrl || '' : '') ||
    '';
  const resolvedGiftImageSrc = gift.thumbnailUrl || gift.imageUrl || '';

  const renderSenderReceiverBanner = (mediaSrcOverride?: string) => {
    if (!showSenderReceiverBanner) return null;
    const activeEffectSrc = mediaSrcOverride || resolvedGiftEffectSrc;
    const displayReceiverName = receiverName || 'Member';
    const senderInitial = (senderName || 'S').trim().charAt(0).toUpperCase() || 'S';
    const receiverInitial = displayReceiverName.trim().charAt(0).toUpperCase() || 'R';

    return (
      <div className={`relative w-full max-w-[404px] aspect-[628/216] mx-auto select-none ${bannerBgTint}`}>
        <img
          src="/assets/banners/gift_sender_receiver_banner.webp"
          alt={`${senderName} sent ${gift.name} to ${displayReceiverName}`}
          draggable={false}
          className="pointer-events-none relative z-[1] w-full h-full object-contain drop-shadow-[0_6px_18px_rgba(0,0,0,0.7)]"
        />

        {/* Left Circular Sender Avatar inside Crowned Gold Wreath */}
        {showSenderDp && (
          <div className="pointer-events-none absolute left-[12.50%] top-[49.31%] -translate-x-1/2 -translate-y-1/2 z-[5] w-[9.08%] aspect-square rounded-full overflow-hidden bg-[#1a142e] ring-1 ring-amber-300/35 flex items-center justify-center">
            {senderAvatar && !senderImgFailed ? (
              <img
                src={senderAvatar}
                alt={senderName}
                onError={() => setSenderImgFailed(true)}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-amber-500/80 via-purple-800 to-indigo-950 flex items-center justify-center text-amber-100 font-black text-[clamp(11px,3.1vw,14px)]">
                {senderInitial}
              </div>
            )}
          </div>
        )}

        {/* Left Sender Name above baked "Sender ->" */}
        {showSenderName && (
          <div className="pointer-events-none absolute left-[21.1%] top-[38.6%] z-[5] w-[17.6%] h-[13.8%] flex items-center overflow-hidden">
            <span
              className="w-full truncate font-extrabold text-[clamp(9.5px,2.7vw,12px)] leading-none tracking-wide text-amber-100"
              style={{
                textShadow: '0 1px 3px rgba(0,0,0,0.95), 0 0 8px rgba(245,158,11,0.45)',
              }}
            >
              {senderName}
            </span>
          </div>
        )}

        {/* Center Octagon Live Gift Effect */}
        <div
          className="pointer-events-none absolute left-[50.0%] top-[45.2%] -translate-x-1/2 -translate-y-1/2 z-[5] w-[13.4%] aspect-square flex items-center justify-center overflow-hidden bg-[#181214]"
          style={{
            clipPath:
              'polygon(18% 0%, 82% 0%, 100% 18%, 100% 82%, 82% 100%, 18% 100%, 0% 82%, 0% 18%)',
          }}
        >
          {activeEffectSrc && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(activeEffectSrc) && !bannerVideoFailed ? (
            <video
              key={`banner-vid-${activeGiftAnimation.id}`}
              ref={bannerVideoRef}
              src={activeEffectSrc}
              poster={resolvedGiftImageSrc || undefined}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              disablePictureInPicture
              disableRemotePlayback
              onError={() => setBannerVideoFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : activeEffectSrc && !/\.(mp4|webm|mov|m4v)(\?|$)/i.test(activeEffectSrc) ? (
            <UniversalGiftPlayer
              src={activeEffectSrc}
              format={gift.assetType || detectGiftFormat(activeEffectSrc)}
              loop
              muted
              removeBlackBg={false}
              blendMode="normal"
              className="w-full h-full object-cover"
              alt={gift.name}
            />
          ) : resolvedGiftImageSrc && !bannerImgFailed ? (
            <img
              src={resolvedGiftImageSrc}
              alt={gift.name}
              onError={() => setBannerImgFailed(true)}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="text-lg leading-none">{gift.icon || '🎁'}</span>
          )}
        </div>

        {/* Center Bottom Orange Pill Combo Counter: x{combo} */}
        <div className="pointer-events-none absolute left-[50.0%] top-[73.8%] -translate-x-1/2 -translate-y-1/2 z-[6] w-[6.8%] h-[8.5%] flex items-center justify-center">
          <span
            className="font-black italic text-[clamp(8.5px,2.4vw,11px)] leading-none tracking-tight text-white tabular-nums"
            style={{
              textShadow: '0 1px 2px rgba(120,53,15,0.95), 0 0 4px rgba(180,83,9,0.85)',
            }}
          >
            x{combo || 1}
          </span>
        </div>

        {/* Right Receiver Name */}
        {showReceiverName && (
          <div className="pointer-events-none absolute left-[62.6%] top-[42.2%] z-[5] w-[18.4%] h-[15.2%] flex items-center justify-end overflow-hidden text-right">
            <span
              className="w-full truncate font-extrabold text-[clamp(9.5px,2.7vw,12px)] leading-none tracking-wide text-sky-300"
              style={{
                textShadow: '0 1px 3px rgba(0,0,0,0.95), 0 0 8px rgba(56,189,248,0.45)',
              }}
            >
              {displayReceiverName}
            </span>
          </div>
        )}

        {/* Right Circular Receiver Avatar inside Ornate Blue Frame */}
        {showReceiverDp && (
          <div className="pointer-events-none absolute left-[87.50%] top-[49.07%] -translate-x-1/2 -translate-y-1/2 z-[5] w-[9.40%] aspect-square rounded-full overflow-hidden bg-[#161220] ring-1 ring-sky-300/35 flex items-center justify-center">
            {receiverAvatar && !receiverImgFailed ? (
              <img
                src={receiverAvatar}
                alt={displayReceiverName}
                onError={() => setReceiverImgFailed(true)}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-sky-500/80 via-indigo-800 to-slate-950 flex items-center justify-center text-sky-100 font-black text-[clamp(11px,3.1vw,14px)]">
                {receiverInitial}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  if (isCpCoupleVideoGift) {
    const cpMediaSrc = gift.videoUrl || gift.animationUrl || '';
    return (
      <div
        className="fixed inset-0 z-[42] flex items-center justify-center p-2.5 sm:p-3 overflow-hidden select-none bg-black/80 pointer-events-none"
        style={overlayOpacityStyle}
      >
        <div
          className={`relative flex items-center justify-center w-[95vw] max-w-[430px] h-[88vh] max-h-[800px] rounded-[28px] overflow-hidden bg-black/40 ${
            frameStyleClass || 'border border-pink-400/40 shadow-[0_0_45px_rgba(244,63,94,0.4)]'
          }`}
        >
          {/* Full-screen CP Couple Video with 4-Side Feathered Fade & Scale */}
          <div className="relative w-full h-full rounded-[28px] overflow-hidden flex items-center justify-center">
            <video
              key={activeGiftAnimation.id}
              ref={videoRef}
              src={cpMediaSrc}
              autoPlay
              playsInline
              loop={false}
              muted={isMuted}
              onLoadedMetadata={handleVideoMetadataSync}
              onEnded={triggerSmoothDismiss}
              onError={forceImmediateDismiss}
              className="w-full h-full object-cover"
              style={fourSideFadeStyle}
            />
          </div>

          {/* Top Audio Control */}
          <div className="pointer-events-auto absolute top-3 right-3 z-30 flex items-center">
            <button
              type="button"
              onClick={() => setIsMuted(!isMuted)}
              className="p-2 rounded-full bg-black/60 hover:bg-black/80 border border-pink-400/40 text-white transition cursor-pointer"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-gray-300" />
              ) : (
                <Volume2 className="w-4 h-4 text-pink-300" />
              )}
            </button>
          </div>

          {/* Prominent Couple DP + Name Banner */}
          <div className="absolute top-12 left-1.5 right-1.5 z-30 flex flex-col items-center">
            {renderSenderReceiverBanner(cpMediaSrc)}
          </div>

          {/* Bottom Romantic Gift Name & Price Pill */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full bg-gradient-to-r from-rose-950/95 via-pink-900/95 to-rose-950/95 border border-pink-400/50 flex items-center space-x-2 text-xs font-black text-white shadow-lg whitespace-nowrap">
            <span className="text-pink-100">{gift.name}</span>
            <span className="text-pink-300/60">•</span>
            <Gem className="w-3.5 h-3.5 text-cyan-300" />
            <span className="text-cyan-200">{((gift.coinPrice || gift.diamondPrice || 0) * combo).toLocaleString()}</span>
          </div>
        </div>
      </div>
    );
  }

  const framedClassicVideoIds = [
    'gift-royal-love-story-100k',
    'gift-sunset-rider-love-85k',
    'gift-rainy-bike-romance-80k',
    'gift-aurora-santa-sleigh-75k',
    'gift-moonlight-campfire-70k',
    'gift-merry-santa-dance-60k',
    'gift-starlight-santa-ride-55k',
    'gift-midnight-bouquet-love-40k',
    'gift-royal-palace-waltz-90k',
    'gift-golden-kingdom-2027-65k',
    'gift-birthday-ship-fiesta-50k',
    'gift-airoplain-heart-45k',
    'gift-christmas-merry-45k-diamonds',
    'gift-phoenix-fire-eagle-35k',
    'gift-fire-eagle-30k',
    'gift-black-panther-25k',
    'gift-red-saree-queen-20k',
    'gift-magic-genie-lamp-15k',
    'gift-chatzo-special-kaaba-250k',
    'gift-chatzo-special-ram-mandir-250k',
    'gift-chatzo-special-golden-temple-250k',
    'gift-chatzo-special-sacred-cathedral-250k',
    'gift-official-holy-kaaba-150k',
    'gift-official-golden-temple-150k',
    'gift-official-ram-mandir-150k',
    'gift-official-sacred-cathedral-150k',
    'gift-birthday-angel-cake-100k',
    'gift-golden-birthday-bouquet-75k',
    'gift-birthday-kitten-wish-50k',
    'gift-birthday-surprise-50k',
    'gift-golden-lion-20k',
  ];

  const isFramedTransparentVideoGift =
    framedClassicVideoIds.includes(gift.id) ||
    Boolean(
      gift.videoUrl &&
        (gift.videoUrl.includes('muslim_46s2BSJb') ||
          gift.videoUrl.includes('hindu_24ysW9RL') ||
          gift.videoUrl.includes('sikh_O3tg79Qs') ||
          gift.videoUrl.includes('christan_ohKFMl8b') ||
          gift.videoUrl.includes('mranalqasm204_ssspin') ||
          gift.videoUrl.includes('nadinelove7560_ssspin') ||
          gift.videoUrl.includes('heather19920509_ssspin') ||
          gift.videoUrl.includes('beclena54_ssspin') ||
          gift.videoUrl.includes('zulfiqarali95_ssspin') ||
          gift.videoUrl.includes('Luceroleon1_ssspin') ||
          gift.videoUrl.includes('sanask400_ssspin') ||
          gift.videoUrl.includes('54606a0ffb3d708c9cbc0f8c015f8f72') ||
          gift.videoUrl.includes('.mp4') ||
          gift.videoUrl.includes('.webm') ||
          gift.videoUrl.includes('muslim_ab5c3f1c') ||
          gift.videoUrl.includes('sikh_e2731d9e') ||
          gift.videoUrl.includes('hindu_066f8c1d') ||
          gift.videoUrl.includes('christan_868a861a') ||
          gift.videoUrl.includes('elitepixelss_ssspin.io_1796489683_6145c4e7') ||
          gift.videoUrl.includes('EGONH2326_ssspin.io_1796489567_c922d5c4') ||
          gift.videoUrl.includes('sakhiabbas589_ssspin.io_1796489628_3048e4c6') ||
          gift.videoUrl.includes('yishmaeljr_ssspin') ||
          gift.videoUrl.includes('1890ttt_ssspin') ||
          gift.videoUrl.includes('Birthday_Surprise') ||
          gift.videoUrl.includes('Airoplain_heart') ||
          gift.videoUrl.includes('Black_Panther') ||
          gift.videoUrl.includes('Golden_Lion'))
    );

  if (isFramedTransparentVideoGift) {
    const mediaSrc = gift.videoUrl || gift.animationUrl || '';
    return (
      <div
        className="fixed inset-0 z-[42] flex items-center justify-center p-2.5 sm:p-3 overflow-hidden select-none bg-black/25 pointer-events-none"
        style={overlayOpacityStyle}
      >
        <div
          className={`relative flex items-center justify-center w-[95vw] max-w-[430px] ${
            isHalfScreen ? 'h-[45vh] max-h-[380px]' : 'h-[86vh] max-h-[780px]'
          } ${frameStyleClass}`}
        >
          {/* Top Audio Control */}
          <div className="pointer-events-auto absolute top-2.5 right-2.5 z-40 flex items-center">
            <button
              type="button"
              onClick={() => setIsMuted(!isMuted)}
              className="p-1.5 rounded-full bg-black/65 hover:bg-black/85 border border-amber-400/40 text-white transition cursor-pointer"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-gray-300" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-amber-300" />
              )}
            </button>
          </div>

          {/* Sender DP + Name & Receiver DP + Name Banner */}
          <div className="absolute top-11 left-1.5 right-1.5 z-30 flex flex-col items-center">
            {renderSenderReceiverBanner(mediaSrc)}
          </div>

          {/* 4-Side Feathered Fade Video Container & Scale */}
          <div className="relative w-full h-full rounded-[28px] overflow-hidden flex items-center justify-center">
            <video
              key={activeGiftAnimation.id}
              ref={videoRef}
              src={mediaSrc}
              autoPlay
              playsInline
              loop={false}
              muted={isMuted}
              onLoadedMetadata={handleVideoMetadataSync}
              onEnded={triggerSmoothDismiss}
              onError={forceImmediateDismiss}
              style={fourSideFadeStyle}
              className={`w-full h-full object-cover ${
                mediaSrc.includes('gemini_generated_video_a72c57b3_aa3fc200') || mediaSrc.includes('alioss_9_2024120401245015718_d4962960')
                  ? 'filter contrast-145 brightness-106 saturate-125'
                  : 'opacity-92'
              }`}
            />
            {(mediaSrc.includes('gemini_generated_video_a72c57b3_aa3fc200') || mediaSrc.includes('alioss_9_2024120401245015718_d4962960')) && (
              <div className="absolute inset-0 pointer-events-none mix-blend-overlay bg-gradient-to-tr from-indigo-950/25 via-transparent to-purple-950/25" />
            )}
          </div>

          {/* Bottom Floating Coin Badge */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full bg-black/80 border border-amber-400/40 flex items-center space-x-2 text-xs font-black text-amber-300 shadow-lg whitespace-nowrap">
            <span>{gift.name}</span>
            <span className="text-white/40">•</span>
            <Gem className="w-3.5 h-3.5 text-cyan-300" />
            <span>{((gift.coinPrice || gift.diamondPrice || 0) * combo).toLocaleString()} Diamonds</span>
          </div>
        </div>
      </div>
    );
  }

  // Universal SVGA / MP4 / WebM / VAP / PAG / JSON / GIF / PNG animated gift overlay
  const primaryMediaSrc = resolvedGiftEffectSrc;
  if (!primaryMediaSrc) return null;

  const detectedUniversalFmt = gift.assetType && gift.assetType !== 'image'
    ? gift.assetType
    : detectGiftFormat(primaryMediaSrc);

  return (
    <div
      className="fixed inset-0 z-[42] flex items-center justify-center p-3 overflow-hidden select-none pointer-events-none"
      style={overlayOpacityStyle}
    >
      <div
        className={`relative flex flex-col items-center justify-center w-[94vw] max-w-[430px] ${
          isHalfScreen
            ? 'h-[44vh] max-h-[360px] rounded-3xl bg-black/40 border border-amber-400/25 shadow-xl'
            : 'h-[82vh] max-h-[740px]'
        } ${frameStyleClass}`}
      >
        {/* Top Floating Audio Control */}
        <div className="pointer-events-auto absolute top-2 right-2 z-30 flex items-center">
          <button
            type="button"
            onClick={() => setIsMuted(!isMuted)}
            className="p-1.5 rounded-full bg-black/60 hover:bg-black/80 border border-white/20 text-white transition cursor-pointer"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-gray-300" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-amber-300" />
            )}
          </button>
        </div>

        {/* Sender DP + Name | Real Gift Effect | Receiver Name + DP */}
        <div
          className={`absolute ${
            isHalfScreen ? 'top-2 left-1.5 right-10' : 'top-10 left-1.5 right-1.5'
          } z-30 flex flex-col items-center`}
        >
          {renderSenderReceiverBanner(primaryMediaSrc)}
        </div>

        <div
          className="w-full h-full flex items-center justify-center overflow-hidden rounded-3xl"
          style={fourSideFadeStyle}
        >
          <UniversalGiftPlayer
            key={activeGiftAnimation.id}
            src={primaryMediaSrc}
            format={detectedUniversalFmt}
            loop={false}
            muted={isMuted || gift.soundEnabled === false || gift.useMp4Audio === false}
            volume={gift.volume ?? 80}
            removeBlackBg={gift.removeBlackBg !== false && gift.transparentBg !== false}
            blendMode={(gift.blendMode as any) || 'normal'}
            onEnded={triggerSmoothDismiss}
            onError={forceImmediateDismiss}
            className="w-full h-full"
          />
        </div>

        {/* Bottom Gift Name & Coins/Diamonds Pill */}
        <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-full bg-black/80 border border-cyan-400/40 flex items-center space-x-1.5 text-xs font-black text-cyan-200 shadow-lg whitespace-nowrap">
          <span>{gift.name}</span>
          <span className="text-white/40">•</span>
          <Gem className="w-3.5 h-3.5 text-cyan-300" />
          <span>{((gift.coinPrice || gift.diamondPrice || 0) * combo).toLocaleString()}</span>
        </div>

        {(gift.audioUrl || gift.soundUrl) && (
          <audio
            ref={customAudioRef}
            src={gift.audioUrl || gift.soundUrl}
            preload="auto"
            className="hidden"
          />
        )}
      </div>
    </div>
  );
};
