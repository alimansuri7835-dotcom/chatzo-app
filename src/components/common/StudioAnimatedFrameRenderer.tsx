import React, { useEffect, useRef, useState } from 'react';
// @ts-ignore
import SVGAModule from 'svgaplayerweb';
import {
  FrameStudioMediaType,
  buildVideoRingMask,
  clampFrameScale,
  detectFrameStudioMediaType,
  isFrameSvgaType,
  isFrameVideoType,
} from '../../services/frameStudioService';

const SVGA: any =
  (SVGAModule as any)?.default ||
  SVGAModule ||
  (typeof window !== 'undefined' ? (window as any).SVGA : null);

const CANVAS_SIZE = 256;
const VIDEO_FRAME_INTERVAL_MS = 42; // ~24 fps smooth animation with low CPU overhead

/**
 * Smooth luma/alpha-key removal for animated frames with a solid black background
 * (no real alpha channel). Multiplies existing alpha so native semi-transparency
 * is preserved while dark pixels drop out cleanly on both light and dark rooms.
 */
function applyLumaAlphaKey(data: Uint8ClampedArray, low = 18, high = 64) {
  const span = Math.max(1, high - low);
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 0) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    const energy = Math.max(luma, maxC * 0.85);
    if (energy <= low) {
      data[i + 3] = 0;
    } else if (energy < high) {
      const factor = (energy - low) / span;
      data[i + 3] = Math.round(a * factor * factor);
    }
  }
}

function computeContainRect(srcW: number, srcH: number, dstW: number, dstH: number) {
  if (!srcW || !srcH) return { dx: 0, dy: 0, dw: dstW, dh: dstH };
  const scale = Math.min(dstW / srcW, dstH / srcH);
  const dw = srcW * scale;
  const dh = srcH * scale;
  return { dx: (dstW - dw) / 2, dy: (dstH - dh) / 2, dw, dh };
}

function styleContainerCanvases(container: HTMLElement | null) {
  if (!container) return;
  const canvases = container.querySelectorAll('canvas');
  canvases.forEach((canvas) => {
    canvas.style.background = 'transparent';
    canvas.style.backgroundColor = 'transparent';
    canvas.style.objectFit = 'contain';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
  });
}

function clearContainerCanvases(container: HTMLElement | null) {
  if (!container) return;
  const canvases = container.querySelectorAll('canvas');
  canvases.forEach((canvas) => {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  });
  styleContainerCanvases(container);
}

interface StudioAnimatedFrameRendererProps {
  url: string;
  mediaType: FrameStudioMediaType;
  name?: string;
  maskInnerPct: number;
  maskOuterPct: number;
  /** Toggleable luma/alpha-key removal fallback for URLs with no real alpha channel. */
  removeBlackBgFallback: boolean;
  /** Scale factor (0.6x–1.6x) transforming only the frame layer around center. */
  frameScale?: number;
}

const StudioSvgaFrame: React.FC<{
  url: string;
  removeBlackBgFallback: boolean;
  scaleStyle: React.CSSProperties;
}> = ({ url, removeBlackBgFallback, scaleStyle }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!url || !container) return;

    let cancelled = false;
    setHasError(false);
    clearContainerCanvases(container);
    container.innerHTML = '';

    try {
      if (!SVGA || !SVGA.Player || !SVGA.Parser) {
        throw new Error('SVGA player unavailable');
      }

      const player = new SVGA.Player(container);
      const parser = new SVGA.Parser();
      playerRef.current = player;

      player.loops = 0;
      player.clearsAfterStop = true;
      player.setContentMode?.('AspectFit');

      // Ensure any created canvas is strictly transparent and cleared before first draw.
      clearContainerCanvases(container);

      parser.load(
        url,
        (videoItem: any) => {
          if (cancelled) return;
          try {
            clearContainerCanvases(container);
            player.clear();
            player.setVideoItem(videoItem);
            styleContainerCanvases(container);
            player.startAnimation();
            styleContainerCanvases(container);
          } catch {
            if (!cancelled) setHasError(true);
          }
        },
        () => {
          if (!cancelled) setHasError(true);
        }
      );
    } catch {
      if (!cancelled) setHasError(true);
    }

    return () => {
      cancelled = true;
      try {
        if (playerRef.current) {
          playerRef.current.stopAnimation();
          playerRef.current.clear();
        }
      } catch {}
      clearContainerCanvases(container);
      if (container) container.innerHTML = '';
      playerRef.current = null;
    };
  }, [url]);

  if (hasError) return null;

  return (
    <div
      ref={containerRef}
      className="w-full h-full bg-transparent pointer-events-none select-none overflow-visible flex items-center justify-center"
      style={{
        background: 'transparent',
        backgroundColor: 'transparent',
        mixBlendMode: removeBlackBgFallback ? 'screen' : 'normal',
        ...scaleStyle,
      }}
    />
  );
};

const StudioVideoFrame: React.FC<{
  url: string;
  maskInnerPct: number;
  maskOuterPct: number;
  removeBlackBgFallback: boolean;
  scaleStyle: React.CSSProperties;
}> = ({ url, maskInnerPct, maskOuterPct, removeBlackBgFallback, scaleStyle }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Attempt real-time canvas luma/alpha-key when fallback is toggled on; drop to
  // screen-blend <video> automatically if the remote host blocks CORS reads.
  const [canvasFailed, setCanvasFailed] = useState(false);

  useEffect(() => {
    setCanvasFailed(false);
  }, [url, removeBlackBgFallback]);

  const useCanvasLumaKey = removeBlackBgFallback && !canvasFailed;
  const ringMask = buildVideoRingMask(maskInnerPct, maskOuterPct);

  useEffect(() => {
    if (!useCanvasLumaKey) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      setCanvasFailed(true);
      return;
    }

    let rafId = 0;
    let lastDrawTime = 0;
    let cancelled = false;
    let corsTainted = false;

    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;
    video.play().catch(() => {});

    const drawLoop = (timestamp: number) => {
      if (cancelled || corsTainted) return;
      rafId = window.requestAnimationFrame(drawLoop);

      if (timestamp - lastDrawTime < VIDEO_FRAME_INTERVAL_MS) return;
      if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return;

      lastDrawTime = timestamp;
      const { dx, dy, dw, dh } = computeContainRect(
        video.videoWidth,
        video.videoHeight,
        CANVAS_SIZE,
        CANVAS_SIZE
      );

      // Clear previous frame completely so alpha areas never smear or ghost.
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.drawImage(video, dx, dy, dw, dh);

      try {
        const frame = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        applyLumaAlphaKey(frame.data);
        ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        ctx.putImageData(frame, 0, 0);
      } catch {
        // Remote host lacks CORS Access-Control-Allow-Origin: switch to screen-blend fallback.
        corsTainted = true;
        ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        setCanvasFailed(true);
      }
    };

    const handleCanPlay = () => {
      video.play().catch(() => {});
    };
    const handleError = () => {
      if (!cancelled) setCanvasFailed(true);
    };

    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('error', handleError);
    rafId = window.requestAnimationFrame(drawLoop);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('error', handleError);
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      try {
        video.pause();
      } catch {}
    };
  }, [url, useCanvasLumaKey]);

  const maskStyle: React.CSSProperties = {
    maskImage: ringMask,
    WebkitMaskImage: ringMask,
  };

  if (useCanvasLumaKey) {
    return (
      <div
        className="relative w-full h-full bg-transparent pointer-events-none select-none overflow-visible flex items-center justify-center"
        style={{ background: 'transparent', backgroundColor: 'transparent' }}
      >
        <video
          key={`luma-src-${url}`}
          ref={videoRef}
          src={url}
          crossOrigin="anonymous"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className="sr-only pointer-events-none"
          aria-hidden="true"
        />
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          className="w-full h-full object-contain bg-transparent pointer-events-none select-none"
          style={{
            background: 'transparent',
            backgroundColor: 'transparent',
            ...maskStyle,
            ...scaleStyle,
          }}
        />
      </div>
    );
  }

  return (
    <video
      key={`direct-${url}-${removeBlackBgFallback ? 'screen' : 'alpha'}`}
      src={url}
      autoPlay
      loop
      muted
      playsInline
      className="w-full h-full object-contain bg-transparent pointer-events-none select-none"
      style={{
        background: 'transparent',
        backgroundColor: 'transparent',
        mixBlendMode: removeBlackBgFallback ? 'screen' : 'normal',
        ...maskStyle,
        ...scaleStyle,
      }}
    />
  );
};

const StudioAnimatedRasterFrame: React.FC<{
  url: string;
  mediaType: FrameStudioMediaType;
  name?: string;
  removeBlackBgFallback: boolean;
  scaleStyle: React.CSSProperties;
}> = ({ url, mediaType, name, removeBlackBgFallback, scaleStyle }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [useDecoderCanvas, setUseDecoderCanvas] = useState(false);

  useEffect(() => {
    setUseDecoderCanvas(false);
    if (!removeBlackBgFallback) return;

    const ImageDecoderCtor = (typeof window !== 'undefined' && (window as any).ImageDecoder) || null;
    if (!ImageDecoderCtor) return;

    const mimeMap: Record<string, string> = {
      webp: 'image/webp',
      apng: 'image/apng',
      gif: 'image/gif',
    };
    const mimeType = mimeMap[mediaType];
    if (!mimeType) return;

    let cancelled = false;
    let timerId: number | null = null;
    let decoder: any = null;
    const controller = new AbortController();

    const startDecoder = async () => {
      try {
        const res = await fetch(url, { mode: 'cors', signal: controller.signal });
        if (!res.ok || !res.body) return;
        const isSupported =
          typeof ImageDecoderCtor.isTypeSupported === 'function'
            ? await ImageDecoderCtor.isTypeSupported(mimeType)
            : true;
        if (!isSupported || cancelled) return;

        const buffer = await res.arrayBuffer();
        if (cancelled) return;

        decoder = new ImageDecoderCtor({ data: buffer, type: mimeType });
        await decoder.completed.catch(() => {});
        if (cancelled) return;

        const track = decoder.tracks?.selectedTrack;
        const frameCount = Math.max(1, track?.frameCount || 1);
        setUseDecoderCanvas(true);

        let frameIndex = 0;

        const renderNext = async () => {
          if (cancelled || !decoder) return;
          const canvas = canvasRef.current;
          if (!canvas) {
            timerId = window.setTimeout(renderNext, 32);
            return;
          }
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;

          try {
            const result = await decoder.decode({ frameIndex });
            const frame = result.image;
            const { dx, dy, dw, dh } = computeContainRect(
              frame.displayWidth || frame.codedWidth || CANVAS_SIZE,
              frame.displayHeight || frame.codedHeight || CANVAS_SIZE,
              CANVAS_SIZE,
              CANVAS_SIZE
            );

            // Always clear previous sprite/animation frame before drawing the next one.
            ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
            ctx.drawImage(frame, dx, dy, dw, dh);
            const imgData = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
            applyLumaAlphaKey(imgData.data);
            ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
            ctx.putImageData(imgData, 0, 0);

            const durationUs = Number(frame.duration) || 80000;
            frame.close?.();
            if (frameCount <= 1 || cancelled) return;
            frameIndex = (frameIndex + 1) % frameCount;
            const delayMs = Math.max(16, Math.min(500, Math.round(durationUs / 1000)));
            timerId = window.setTimeout(renderNext, delayMs);
          } catch {
            if (!cancelled) setUseDecoderCanvas(false);
          }
        };

        renderNext();
      } catch {
        // Fallback to native animated <img> with screen-blend removal
        if (!cancelled) setUseDecoderCanvas(false);
      }
    };

    startDecoder();

    return () => {
      cancelled = true;
      controller.abort();
      if (timerId !== null) window.clearTimeout(timerId);
      try {
        decoder?.close?.();
      } catch {}
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [url, mediaType, removeBlackBgFallback]);

  return (
    <div
      className="relative w-full h-full bg-transparent pointer-events-none select-none overflow-visible flex items-center justify-center"
      style={{ background: 'transparent', backgroundColor: 'transparent' }}
    >
      {removeBlackBgFallback && useDecoderCanvas ? (
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          className="w-full h-full object-contain bg-transparent pointer-events-none select-none"
          style={{
            background: 'transparent',
            backgroundColor: 'transparent',
            ...scaleStyle,
          }}
        />
      ) : (
        <img
          key={`raster-${url}-${removeBlackBgFallback ? 'screen' : 'alpha'}`}
          src={url}
          alt={name || 'Animated Avatar Frame'}
          className="w-full h-full object-contain bg-transparent pointer-events-none select-none"
          style={{
            background: 'transparent',
            backgroundColor: 'transparent',
            mixBlendMode: removeBlackBgFallback ? 'screen' : 'normal',
            ...scaleStyle,
          }}
          referrerPolicy="no-referrer"
        />
      )}
    </div>
  );
};

export const StudioAnimatedFrameRenderer: React.FC<StudioAnimatedFrameRendererProps> = ({
  url,
  mediaType,
  name,
  maskInnerPct,
  maskOuterPct,
  removeBlackBgFallback,
  frameScale = 1,
}) => {
  const effectiveType = detectFrameStudioMediaType(url, mediaType);
  const safeScale = clampFrameScale(frameScale);

  const scaleStyle: React.CSSProperties = {
    transform: `scale(${safeScale})`,
    transformOrigin: 'center center',
  };

  return (
    <div
      className="w-full h-full bg-transparent pointer-events-none select-none overflow-visible flex items-center justify-center"
      style={{ background: 'transparent', backgroundColor: 'transparent' }}
    >
      {isFrameSvgaType(effectiveType) ? (
        <StudioSvgaFrame
          url={url}
          removeBlackBgFallback={removeBlackBgFallback}
          scaleStyle={scaleStyle}
        />
      ) : isFrameVideoType(effectiveType) ? (
        <StudioVideoFrame
          url={url}
          maskInnerPct={maskInnerPct}
          maskOuterPct={maskOuterPct}
          removeBlackBgFallback={removeBlackBgFallback}
          scaleStyle={scaleStyle}
        />
      ) : (
        <StudioAnimatedRasterFrame
          url={url}
          mediaType={effectiveType}
          name={name}
          removeBlackBgFallback={removeBlackBgFallback}
          scaleStyle={scaleStyle}
        />
      )}
    </div>
  );
};
