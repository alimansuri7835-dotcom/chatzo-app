import React, { useEffect, useRef } from 'react';
import {
  OfficialRoleBannerOverlay,
  OfficialRoleFrameConfig,
} from '../../config/officialRoleFrames';

interface OfficialRoleVideoFrameProps {
  config: OfficialRoleFrameConfig;
  className?: string;
}

// Internal processing canvas dimension (retina-crisp nameplate text & smooth ~24fps playback)
const CANVAS_SIZE = 256;
const TARGET_FRAME_INTERVAL_MS = 42; // ~24 fps smooth animation with minimal CPU overhead

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawRoleBannerOverlay(
  ctx: CanvasRenderingContext2D,
  size: number,
  overlay: OfficialRoleBannerOverlay
) {
  ctx.save();

  // 1. Optional inner plaque fill (e.g., replaces foreign placeholder text inside Official Host banner)
  if (overlay.coverPlaque) {
    const p = overlay.coverPlaque;
    const px = (p.leftPct / 100) * size;
    const py = (p.topPct / 100) * size;
    const pw = (p.widthPct / 100) * size;
    const ph = (p.heightPct / 100) * size;
    const pr = (p.radiusPct / 100) * size;

    const plaqueGrad = ctx.createLinearGradient(px, py, px, py + ph);
    plaqueGrad.addColorStop(0, p.fillGradient[0]);
    plaqueGrad.addColorStop(0.5, p.fillGradient[1]);
    plaqueGrad.addColorStop(1, p.fillGradient[2]);

    drawRoundedRectPath(ctx, px, py, pw, ph, pr);
    ctx.fillStyle = plaqueGrad;
    ctx.fill();

    if (p.borderColor) {
      ctx.strokeStyle = p.borderColor;
      ctx.lineWidth = Math.max(0.8, size * 0.004);
      ctx.stroke();
    }
  }

  // 2. Crisp role title centered inside the frame's nameplate banner
  const cx = (overlay.centerX / 100) * size;
  const cy = (overlay.centerY / 100) * size;
  const maxWidth = (overlay.maxWidthPct / 100) * size;
  const fontSize = Math.max(9, (overlay.fontSizePct / 100) * size);

  ctx.font = `900 ${fontSize.toFixed(1)}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  // Subtle shadow for crisp legibility
  ctx.shadowColor = overlay.shadowColor;
  ctx.shadowBlur = Math.max(1.5, size * 0.012);
  ctx.shadowOffsetY = Math.max(0.6, size * 0.004);

  // Crisp outline stroke
  ctx.strokeStyle = overlay.strokeColor;
  ctx.lineWidth = Math.max(1.5, fontSize * 0.17);
  ctx.strokeText(overlay.text, cx, cy, maxWidth);

  // Metallic / luminous text fill gradient
  const textGrad = ctx.createLinearGradient(cx, cy - fontSize * 0.55, cx, cy + fontSize * 0.55);
  textGrad.addColorStop(0, overlay.textGradient[0]);
  textGrad.addColorStop(1, overlay.textGradient[1]);

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = textGrad;
  ctx.fillText(overlay.text, cx, cy, maxWidth);

  ctx.restore();
}

/**
 * Flood-fill removes connected background pixels (white or black) starting from the 4 outer corners
 * plus the circular center DP opening so inner details (like white "Super Admin" text or dark maroon
 * banner fills) remain 100% crisp and opaque.
 */
function applyFloodChromaKey(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  mode: 'white' | 'black',
  dpCenterXNorm: number,
  dpCenterYNorm: number
) {
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgPixel = (idx4: number): boolean => {
    const r = data[idx4];
    const g = data[idx4 + 1];
    const b = data[idx4 + 2];
    if (mode === 'white') {
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      return minC >= 218 && maxC - minC <= 34;
    } else {
      return r <= 24 && g <= 24 && b <= 24;
    }
  };

  const enqueueIfBg = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const p = y * width + x;
    if (visited[p]) return;
    if (!isBgPixel(p * 4)) return;
    visited[p] = 1;
    queue[tail++] = p;
  };

  // Seed outer perimeter pixels (4 borders)
  for (let x = 0; x < width; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(width - 1, y);
  }

  // Seed center DP opening area (small cross around dpCenter so the hole inside the ring always opens cleanly)
  const cx = Math.round(dpCenterXNorm * width);
  const cy = Math.round(dpCenterYNorm * height);
  for (let dy = -12; dy <= 12; dy += 4) {
    for (let dx = -12; dx <= 12; dx += 4) {
      enqueueIfBg(cx + dx, cy + dy);
    }
  }

  // BFS flood fill
  while (head < tail) {
    const p = queue[head++];
    data[p * 4 + 3] = 0;

    const x = p % width;
    const y = (p - x) / width;

    if (x > 0) {
      const n = p - 1;
      if (!visited[n] && isBgPixel(n * 4)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (x < width - 1) {
      const n = p + 1;
      if (!visited[n] && isBgPixel(n * 4)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y > 0) {
      const n = p - width;
      if (!visited[n] && isBgPixel(n * 4)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y < height - 1) {
      const n = p + width;
      if (!visited[n] && isBgPixel(n * 4)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // Soft 1-pixel anti-alias feather on pixels directly bordering transparent background
  for (let y = 1; y < height - 1; y++) {
    const rowOff = y * width;
    for (let x = 1; x < width - 1; x++) {
      const p = rowOff + x;
      if (visited[p]) continue;
      if (
        visited[p - 1] ||
        visited[p + 1] ||
        visited[p - width] ||
        visited[p + width]
      ) {
        const idx4 = p * 4;
        const r = data[idx4];
        const g = data[idx4 + 1];
        const b = data[idx4 + 2];
        if (mode === 'white') {
          const minC = Math.min(r, g, b);
          const maxC = Math.max(r, g, b);
          if (minC > 185 && maxC - minC < 50) {
            const factor = Math.max(0, Math.min(1, (235 - minC) / 50));
            data[idx4 + 3] = Math.round(data[idx4 + 3] * factor);
          }
        } else {
          const maxC = Math.max(r, g, b);
          if (maxC < 48) {
            const factor = Math.max(0, Math.min(1, (maxC - 16) / 32));
            data[idx4 + 3] = Math.round(data[idx4 + 3] * factor);
          }
        }
      }
    }
  }
}

/**
 * Smooth green-screen chroma key + spill suppression for `#00ff00` green background frames (Agency Owner).
 */
function applyGreenScreenChromaKey(data: Uint8ClampedArray) {
  const len = data.length;
  for (let i = 0; i < len; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const maxRB = r > b ? r : b;
    const greenExcess = g - maxRB;

    if (g > 75 && greenExcess > 24) {
      if (greenExcess >= 58) {
        data[i + 3] = 0;
      } else {
        const t = (58 - greenExcess) / 34; // 0..1
        data[i + 3] = Math.round(255 * t);
        // Despill green halo from metallic gold edges
        data[i + 1] = maxRB;
      }
    } else if (g > 65 && greenExcess > 12) {
      // Gentle despill on borderline pixels so golden wings have zero green tint
      data[i + 1] = Math.round(maxRB + (greenExcess - 12) * 0.45);
    }
  }
}

/**
 * Real-time Canvas Chroma-Key Animated Video Frame Renderer.
 * Renders the user-uploaded Master Admin Console role video (Super Admin, Staff/Mod, Agency Owner,
 * Official Host) with 100% transparent background & center cutout and zero audio playback.
 */
export const OfficialRoleVideoFrame: React.FC<OfficialRoleVideoFrameProps> = ({
  config,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    let rafId = 0;
    let lastDrawTime = 0;
    let cancelled = false;

    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;

    const tryPlay = () => {
      video.play().catch(() => {});
    };

    tryPlay();

    const renderFrame = (timestamp: number) => {
      if (cancelled) return;
      rafId = window.requestAnimationFrame(renderFrame);

      if (timestamp - lastDrawTime < TARGET_FRAME_INTERVAL_MS) return;
      if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
        return;
      }

      // Trim loop before background demo color change (e.g. Super Admin video switches colors at 7.5s)
      if (config.loopEndSec && video.currentTime >= config.loopEndSec) {
        video.currentTime = 0.04;
      }

      lastDrawTime = timestamp;

      // Center-crop square from source video to avoid aspect distortion
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const side = Math.min(vw, vh);
      const sx = (vw - side) / 2;
      const sy = (vh - side) / 2;

      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.drawImage(video, sx, sy, side, side, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

      try {
        const frame = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        if (config.keyType === 'green') {
          applyGreenScreenChromaKey(frame.data);
        } else {
          applyFloodChromaKey(
            frame.data,
            CANVAS_SIZE,
            CANVAS_SIZE,
            config.keyType,
            config.dpCenterX / 100,
            config.dpCenterY / 100
          );
        }
        ctx.putImageData(frame, 0, 0);

        if (config.bannerOverlay) {
          drawRoleBannerOverlay(ctx, CANVAS_SIZE, config.bannerOverlay);
        }
      } catch {
        // Fallback: keep drawn frame if canvas read fails
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);

    const handleCanPlay = () => tryPlay();
    video.addEventListener('canplay', handleCanPlay);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      video.removeEventListener('canplay', handleCanPlay);
      try {
        video.pause();
      } catch {}
    };
  }, [
    config.videoUrl,
    config.keyType,
    config.loopEndSec,
    config.dpCenterX,
    config.dpCenterY,
    config.bannerOverlay,
  ]);

  return (
    <div
      className={`relative w-full h-full pointer-events-none select-none overflow-visible flex items-center justify-center ${className}`}
      style={{ background: 'transparent' }}
    >
      {/* Hidden muted source video driving the chroma-keyed canvas */}
      <video
        ref={videoRef}
        src={config.videoUrl}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        className="sr-only pointer-events-none"
        aria-hidden="true"
      />

      {/* Transparent chroma-keyed animated frame canvas */}
      <canvas
        ref={canvasRef}
        width={CANVAS_SIZE}
        height={CANVAS_SIZE}
        className="w-full h-full object-contain pointer-events-none select-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.6)]"
        style={{
          transform: `scale(${config.frameScale})`,
          transformOrigin: 'center center',
        }}
      />
    </div>
  );
};
