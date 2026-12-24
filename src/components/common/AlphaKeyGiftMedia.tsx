import React, { useEffect, useRef, useState } from 'react';
import {
  AlphaKeyStatus,
  DEFAULT_LUMA_SOFTNESS,
  DEFAULT_LUMA_THRESHOLD,
  applyLumaMatteToImageData,
  cacheVideoFrameTransparentResult,
  clampLumaSoftness,
  clampLumaThreshold,
  getCachedTransparentResult,
  logAlphaKeyWarning,
  processImageToTransparentResult,
} from '../../utils/giftLumaMatte';

export interface AlphaKeyGiftMediaProps {
  src: string;
  isVideo: boolean;
  /** Enables Canvas Alpha-Key / Luma Matte solid-black removal */
  enabled: boolean;
  threshold?: number;
  softness?: number;
  /** Optimized single-frame cached transparent thumbnail mode for Gift Tray / Rain / Studio cards */
  thumbnailMode?: boolean;
  /** Clean static transparent iconUrl used in tray cards if pixel removal fails on animated asset */
  fallbackIconUrl?: string;
  loop?: boolean;
  muted?: boolean;
  autoPlay?: boolean;
  playsInline?: boolean;
  className?: string;
  style?: React.CSSProperties;
  alt?: string;
  /** Diagnostic label used in console warnings */
  debugContext?: string;
  /** Reports matte processing status so Add Gift Studio can display "Needs SVGA / Alpha WebM" badge */
  onAlphaKeyStatus?: (status: AlphaKeyStatus, reason?: string) => void;
  /** Optional ref forwarded to the underlying HTMLVideoElement (e.g. for volume/mute sync in Room Overlay) */
  videoRef?: React.MutableRefObject<HTMLVideoElement | null>;
  onLoadedMetadata?: (e: React.SyntheticEvent<HTMLVideoElement>) => void;
  onEnded?: () => void;
  onError?: () => void;
}

/**
 * Renders GIF/MP4/WebP/PNG gift assets with real-time Canvas Alpha-Key / Luma Matte
 * background removal. Logs clear warnings on CORS or decode failures, prevents hidden
 * source decode throttling, and always keeps `bg-transparent object-contain` with
 * `mix-blend-mode` strictly OFF.
 */
export const AlphaKeyGiftMedia: React.FC<AlphaKeyGiftMediaProps> = ({
  src,
  isVideo,
  enabled,
  threshold = DEFAULT_LUMA_THRESHOLD,
  softness = DEFAULT_LUMA_SOFTNESS,
  thumbnailMode = false,
  fallbackIconUrl,
  loop = true,
  muted = true,
  autoPlay = true,
  playsInline = true,
  className = '',
  style,
  alt = '',
  debugContext,
  onAlphaKeyStatus,
  videoRef,
  onLoadedMetadata,
  onEnded,
  onError,
}) => {
  const safeThreshold = clampLumaThreshold(threshold);
  const safeSoftness = clampLumaSoftness(softness);

  const internalVideoRef = useRef<HTMLVideoElement | null>(null);
  const internalImgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const statusReportedRef = useRef<string>('');

  const [corsBlocked, setCorsBlocked] = useState(false);
  const [thumbDataUrl, setThumbDataUrl] = useState<string | null>(() => {
    if (!enabled || !thumbnailMode) return null;
    return getCachedTransparentResult(src, safeThreshold, safeSoftness)?.url || null;
  });

  const emitStatus = (status: AlphaKeyStatus, reason?: string) => {
    const key = `${src}::${status}::${reason || ''}`;
    if (statusReportedRef.current !== key) {
      statusReportedRef.current = key;
      onAlphaKeyStatus?.(status, reason);
    }
  };

  const setMergedVideoRef = (el: HTMLVideoElement | null) => {
    internalVideoRef.current = el;
    if (videoRef) {
      videoRef.current = el;
    }
  };

  useEffect(() => {
    setCorsBlocked(false);
    statusReportedRef.current = '';
    if (enabled && thumbnailMode) {
      const cached = getCachedTransparentResult(src, safeThreshold, safeSoftness);
      setThumbDataUrl(cached?.url || null);
      if (cached) {
        if (cached.status === 'cors_blocked' || cached.status === 'decode_error') {
          setCorsBlocked(true);
        }
        emitStatus(cached.status, cached.reason);
      }
    } else {
      setThumbDataUrl(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, enabled, thumbnailMode, safeThreshold, safeSoftness]);

  // Mode A: Static / GIF / WebP thumbnail mode — export & cache transparent PNG data URL
  useEffect(() => {
    if (!enabled || !thumbnailMode || isVideo || !src) return;
    let cancelled = false;
    const cached = getCachedTransparentResult(src, safeThreshold, safeSoftness);
    if (cached) {
      setThumbDataUrl(cached.url);
      if (cached.status === 'cors_blocked' || cached.status === 'decode_error') {
        setCorsBlocked(true);
      }
      emitStatus(cached.status, cached.reason);
      return;
    }

    processImageToTransparentResult(
      src,
      safeThreshold,
      safeSoftness,
      160,
      debugContext || alt || 'tray-img'
    ).then((res) => {
      if (cancelled) return;
      emitStatus(res.status, res.reason);
      if (res.url) {
        setThumbDataUrl(res.url);
      } else {
        setCorsBlocked(true);
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, thumbnailMode, isVideo, src, safeThreshold, safeSoftness]);

  // Mode B: Video thumbnail mode — extract decoded frame, key out black bg, cache transparent PNG
  useEffect(() => {
    if (!enabled || !thumbnailMode || !isVideo || !src || thumbDataUrl || corsBlocked) return;
    let cancelled = false;

    const vid = document.createElement('video');
    vid.crossOrigin = 'anonymous';
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';

    const captureFrame = () => {
      if (cancelled) return;
      const res = cacheVideoFrameTransparentResult(
        src,
        vid,
        safeThreshold,
        safeSoftness,
        160,
        debugContext || alt || 'tray-video'
      );
      emitStatus(res.status, res.reason);
      if (res.url) {
        setThumbDataUrl(res.url);
      } else {
        setCorsBlocked(true);
      }
      try {
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
      } catch {
        // Ignore cleanup errors
      }
    };

    const handleLoaded = () => {
      if (cancelled) return;
      try {
        const targetTime =
          Number.isFinite(vid.duration) && vid.duration > 0.35 ? 0.2 : 0.02;
        vid.currentTime = targetTime;
      } catch {
        captureFrame();
      }
    };

    const handleSeeked = () => captureFrame();
    const handleErr = () => {
      if (cancelled) return;
      const reason =
        'Video crossOrigin="anonymous" decode failed (missing CORS headers or unsupported codec)';
      logAlphaKeyWarning(src, reason, debugContext || alt || 'tray-video');
      emitStatus('cors_blocked', reason);
      setCorsBlocked(true);
    };

    vid.addEventListener('loadeddata', handleLoaded, { once: true });
    vid.addEventListener('seeked', handleSeeked, { once: true });
    vid.addEventListener('error', handleErr, { once: true });
    vid.src = src;

    return () => {
      cancelled = true;
      vid.removeEventListener('loadeddata', handleLoaded);
      vid.removeEventListener('seeked', handleSeeked);
      vid.removeEventListener('error', handleErr);
      try {
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
      } catch {
        // Ignore cleanup errors
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, thumbnailMode, isVideo, src, thumbDataUrl, corsBlocked, safeThreshold, safeSoftness]);

  // Mode C: Live video alpha-keying canvas loop (Room Overlay, Combo Hero, Gift Studio live preview)
  useEffect(() => {
    if (!enabled || thumbnailMode || !isVideo || corsBlocked || !src) return;

    let cancelled = false;
    let rafId = 0;
    let lastDrawMs = 0;
    let reportedKeyed = false;
    const maxCanvasDim = 420;
    const targetIntervalMs = 1000 / 30;

    const renderFrame = (ts: number) => {
      if (cancelled) return;
      rafId = window.requestAnimationFrame(renderFrame);

      if (ts - lastDrawMs < targetIntervalMs) return;
      const vid = internalVideoRef.current;
      const canvas = canvasRef.current;
      if (!vid || !canvas || vid.readyState < 2 || !vid.videoWidth || !vid.videoHeight) {
        return;
      }

      lastDrawMs = ts;
      const scale = Math.min(1, maxCanvasDim / Math.max(vid.videoWidth, vid.videoHeight));
      const cw = Math.max(2, Math.round(vid.videoWidth * scale));
      const ch = Math.max(2, Math.round(vid.videoHeight * scale));

      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(vid, 0, 0, cw, ch);

      try {
        const frame = ctx.getImageData(0, 0, cw, ch);
        const detection = applyLumaMatteToImageData(frame, safeThreshold, safeSoftness);
        if (detection.shouldKey) {
          ctx.putImageData(frame, 0, 0);
        }
        if (!reportedKeyed) {
          reportedKeyed = true;
          emitStatus(detection.status, detection.reason);
        }
      } catch (err: any) {
        const isSecurity = err?.name === 'SecurityError';
        const reason = isSecurity
          ? 'Live video canvas tainted by CORS (missing Access-Control-Allow-Origin header)'
          : err?.message || 'Live video pixel read failed';
        logAlphaKeyWarning(src, reason, debugContext || alt || 'live-video');
        emitStatus(isSecurity ? 'cors_blocked' : 'decode_error', reason);
        setCorsBlocked(true);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, thumbnailMode, isVideo, corsBlocked, src, safeThreshold, safeSoftness]);

  // Mode D: Live image/GIF/WebP alpha-keying canvas loop (Room Overlay, Combo Hero, Studio preview)
  useEffect(() => {
    if (!enabled || thumbnailMode || isVideo || corsBlocked || !src) return;

    let cancelled = false;
    let rafId = 0;
    let lastDrawMs = 0;
    let reportedKeyed = false;
    const maxCanvasDim = 420;
    const targetIntervalMs = 1000 / 24;

    const renderFrame = (ts: number) => {
      if (cancelled) return;
      rafId = window.requestAnimationFrame(renderFrame);

      if (ts - lastDrawMs < targetIntervalMs) return;
      const img = internalImgRef.current;
      const canvas = canvasRef.current;
      if (!img || !canvas || !img.complete || !img.naturalWidth || !img.naturalHeight) {
        return;
      }

      lastDrawMs = ts;
      const scale = Math.min(1, maxCanvasDim / Math.max(img.naturalWidth, img.naturalHeight));
      const cw = Math.max(2, Math.round(img.naturalWidth * scale));
      const ch = Math.max(2, Math.round(img.naturalHeight * scale));

      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, cw, ch);

      try {
        const frame = ctx.getImageData(0, 0, cw, ch);
        const detection = applyLumaMatteToImageData(frame, safeThreshold, safeSoftness);
        if (detection.shouldKey) {
          ctx.putImageData(frame, 0, 0);
        }
        if (!reportedKeyed) {
          reportedKeyed = true;
          emitStatus(detection.status, detection.reason);
        }
      } catch (err: any) {
        const isSecurity = err?.name === 'SecurityError';
        const reason = isSecurity
          ? 'Live image/GIF canvas tainted by CORS (missing Access-Control-Allow-Origin header)'
          : err?.message || 'Live image/GIF pixel read failed';
        logAlphaKeyWarning(src, reason, debugContext || alt || 'live-img');
        emitStatus(isSecurity ? 'cors_blocked' : 'decode_error', reason);
        setCorsBlocked(true);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, thumbnailMode, isVideo, corsBlocked, src, safeThreshold, safeSoftness]);

  const baseStyle: React.CSSProperties = {
    ...style,
    mixBlendMode: 'normal',
  };

  // Thumbnail mode with cached transparent PNG data URL
  if (enabled && thumbnailMode && thumbDataUrl) {
    return (
      <img
        src={thumbDataUrl}
        alt={alt}
        draggable={false}
        onError={onError}
        className={`bg-transparent object-contain ${className}`}
        style={baseStyle}
      />
    );
  }

  // If pixel removal failed in thumbnailMode and a distinct clean static fallback iconUrl exists, prefer it
  const cleanStaticFallback =
    enabled &&
    corsBlocked &&
    fallbackIconUrl &&
    fallbackIconUrl.trim() &&
    fallbackIconUrl.trim() !== src.trim()
      ? fallbackIconUrl.trim()
      : '';

  if (cleanStaticFallback) {
    return (
      <img
        src={cleanStaticFallback}
        alt={alt}
        draggable={false}
        onError={onError}
        className={`bg-transparent object-contain ${className}`}
        style={baseStyle}
      />
    );
  }

  // Disabled or CORS fallback — clean native element (mix-blend-mode strictly OFF)
  if (!enabled || corsBlocked) {
    return isVideo ? (
      <video
        ref={setMergedVideoRef}
        src={src}
        autoPlay={autoPlay}
        loop={loop}
        muted={muted}
        playsInline={playsInline}
        onLoadedMetadata={onLoadedMetadata}
        onEnded={onEnded}
        onError={onError}
        className={`bg-transparent object-contain ${className}`}
        style={baseStyle}
      />
    ) : (
      <img
        src={src}
        alt={alt}
        draggable={false}
        onError={onError}
        className={`bg-transparent object-contain ${className}`}
        style={baseStyle}
      />
    );
  }

  // Thumbnail mode while processing first frame — keep completely clean transparent box
  if (thumbnailMode && isVideo) {
    return (
      <div
        className={`bg-transparent flex items-center justify-center ${className}`}
        style={baseStyle}
        aria-label={alt}
      />
    );
  }

  if (thumbnailMode && !isVideo) {
    return (
      <div
        className={`bg-transparent flex items-center justify-center ${className}`}
        style={baseStyle}
        aria-label={alt}
      />
    );
  }

  // Live Canvas Alpha-Key Mode (Overlay, Combo Hero, & Studio Live Preview)
  // Keep decode element sized >= 64px at opacity 0.001 so Chromium/WebKit never throttle GIF/MP4 decoding.
  return (
    <div
      className={`relative bg-transparent flex items-center justify-center ${className}`}
      style={baseStyle}
    >
      {isVideo ? (
        <video
          ref={setMergedVideoRef}
          src={src}
          crossOrigin="anonymous"
          autoPlay={autoPlay}
          loop={loop}
          muted={muted}
          playsInline={playsInline}
          onLoadedMetadata={onLoadedMetadata}
          onEnded={onEnded}
          onError={() => {
            const reason =
              'Live video crossOrigin="anonymous" failed (missing CORS headers or unsupported codec)';
            logAlphaKeyWarning(src, reason, debugContext || alt || 'live-video');
            emitStatus('cors_blocked', reason);
            setCorsBlocked(true);
          }}
          className="fixed -left-[9999px] top-0 w-16 h-16 opacity-[0.001] pointer-events-none"
          aria-hidden="true"
        />
      ) : (
        <img
          ref={internalImgRef}
          src={src}
          alt={alt}
          crossOrigin="anonymous"
          draggable={false}
          onError={() => {
            const reason =
              'Live image/GIF crossOrigin="anonymous" failed (missing CORS headers or decode error)';
            logAlphaKeyWarning(src, reason, debugContext || alt || 'live-img');
            emitStatus('cors_blocked', reason);
            setCorsBlocked(true);
          }}
          className="fixed -left-[9999px] top-0 w-16 h-16 opacity-[0.001] pointer-events-none"
          aria-hidden="true"
        />
      )}
      <canvas
        ref={canvasRef}
        className="w-full h-full object-contain bg-transparent pointer-events-none"
        style={{ mixBlendMode: 'normal' }}
      />
    </div>
  );
};
