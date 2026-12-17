import React, { useEffect, useRef } from 'react';
import {
  MONTHLY_TOP_FRAMES_VIDEO_URL,
  MonthlyTopFrameConfig,
  MonthlyTopRibbonOverlay,
} from '../../config/monthlyTopFrames';

interface MonthlyTopVideoFrameProps {
  config: MonthlyTopFrameConfig;
  className?: string;
}

const CANVAS_SIZE = 240;
const TARGET_FRAME_INTERVAL_MS = 42; // ~24 fps smooth animation

function drawRoundedRibbonPath(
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

function drawMonthlyRibbonOverlay(
  ctx: CanvasRenderingContext2D,
  size: number,
  ribbon: MonthlyTopRibbonOverlay
) {
  ctx.save();

  const x = (ribbon.leftPct / 100) * size;
  const y = (ribbon.topPct / 100) * size;
  const w = (ribbon.widthPct / 100) * size;
  const h = (ribbon.heightPct / 100) * size;
  const radius = h * 0.42;

  // 1. Clean matching ribbon plaque covering the original video label
  const plaqueGrad = ctx.createLinearGradient(x, y, x, y + h);
  plaqueGrad.addColorStop(0, ribbon.plaqueGradient[0]);
  plaqueGrad.addColorStop(0.5, ribbon.plaqueGradient[1]);
  plaqueGrad.addColorStop(1, ribbon.plaqueGradient[2]);

  drawRoundedRibbonPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = plaqueGrad;
  ctx.fill();

  ctx.strokeStyle = ribbon.borderColor;
  ctx.lineWidth = Math.max(1.1, size * 0.006);
  ctx.stroke();

  // 2. Crisp metallic TOP1 / TOP2 / TOP3 text centered inside the ribbon
  const cx = size * 0.5;
  const cy = (ribbon.centerY / 100) * size;
  const fontSize = Math.max(12, h * 0.72);

  ctx.font = `900 ${fontSize.toFixed(1)}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
  ctx.shadowBlur = Math.max(1.5, size * 0.012);
  ctx.shadowOffsetY = Math.max(0.8, size * 0.005);

  ctx.strokeStyle = ribbon.strokeColor;
  ctx.lineWidth = Math.max(2, fontSize * 0.18);
  ctx.strokeText(ribbon.text, cx, cy, w * 0.86);

  const textGrad = ctx.createLinearGradient(cx, cy - fontSize * 0.5, cx, cy + fontSize * 0.5);
  textGrad.addColorStop(0, ribbon.textGradient[0]);
  textGrad.addColorStop(1, ribbon.textGradient[1]);

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = textGrad;
  ctx.fillText(ribbon.text, cx, cy, w * 0.86);

  ctx.restore();
}

// Exact vertical crop bands for the 3 rows inside the 720x1280 3x3 sprite video
// Row 0 (Top): Monthly Top 3 Recharge
// Row 1 (Middle): Monthly Top 3 Tournament User
// Row 2 (Bottom): Monthly Top 3 Broad Owner
const ROW_TOP_PCT: Record<0 | 1 | 2, number> = {
  0: 0.068,
  1: 0.397,
  2: 0.727,
};
const ROW_HEIGHT_PCT = 0.205;

// Singleton shared muted video element so rendering all 9 frames simultaneously decodes only ONE stream
let sharedVideoEl: HTMLVideoElement | null = null;
let sharedRefCount = 0;

function acquireSharedMonthlyVideo(): HTMLVideoElement {
  sharedRefCount += 1;
  if (!sharedVideoEl) {
    const video = document.createElement('video');
    video.src = MONTHLY_TOP_FRAMES_VIDEO_URL;
    video.autoplay = true;
    video.loop = true;
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;
    video.playsInline = true;
    video.preload = 'auto';
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.style.position = 'fixed';
    video.style.width = '1px';
    video.style.height = '1px';
    video.style.opacity = '0.001';
    video.style.pointerEvents = 'none';
    video.style.left = '-9999px';
    video.style.top = '-9999px';
    document.body.appendChild(video);
    sharedVideoEl = video;
  }

  sharedVideoEl.muted = true;
  sharedVideoEl.volume = 0;
  sharedVideoEl.play().catch(() => {});
  return sharedVideoEl;
}

function releaseSharedMonthlyVideo() {
  sharedRefCount = Math.max(0, sharedRefCount - 1);
  if (sharedRefCount === 0 && sharedVideoEl) {
    try {
      sharedVideoEl.pause();
      sharedVideoEl.remove();
    } catch {}
    sharedVideoEl = null;
  }
}

/**
 * Flood-fill removes the dark/black background from the 4 outer edges AND the circular center
 * DP opening of a cropped frame cell, preserving all glowing neon flames, wings, crowns, and ribbons.
 */
function applyDarkFloodChromaKey(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  dpCenterXNorm: number,
  dpCenterYNorm: number
) {
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isDarkBg = (idx4: number): boolean => {
    const r = data[idx4];
    const g = data[idx4 + 1];
    const b = data[idx4 + 2];
    return r <= 28 && g <= 28 && b <= 34;
  };

  const enqueueIfBg = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const p = y * width + x;
    if (visited[p]) return;
    if (!isDarkBg(p * 4)) return;
    visited[p] = 1;
    queue[tail++] = p;
  };

  // Seed outer 4 edges
  for (let x = 0; x < width; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(width - 1, y);
  }

  // Seed center DP opening
  const cx = Math.floor(width * dpCenterXNorm);
  const cy = Math.floor(height * dpCenterYNorm);
  const span = Math.max(8, Math.floor(width * 0.1));
  for (let dy = -span; dy <= span; dy += 4) {
    for (let dx = -span; dx <= span; dx += 4) {
      enqueueIfBg(cx + dx, cy + dy);
    }
  }

  // BFS Flood-Fill
  while (head < tail) {
    const p = queue[head++];
    data[p * 4 + 3] = 0;

    const x = p % width;
    const y = (p - x) / width;

    if (x > 0) {
      const n = p - 1;
      if (!visited[n] && isDarkBg(n * 4)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (x < width - 1) {
      const n = p + 1;
      if (!visited[n] && isDarkBg(n * 4)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y > 0) {
      const n = p - width;
      if (!visited[n] && isDarkBg(n * 4)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
    if (y < height - 1) {
      const n = p + width;
      if (!visited[n] && isDarkBg(n * 4)) {
        visited[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // Soft 1-pixel anti-alias edge feather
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
        const maxC = Math.max(data[idx4], data[idx4 + 1], data[idx4 + 2]);
        if (maxC < 56) {
          const factor = Math.max(0, Math.min(1, (maxC - 20) / 36));
          data[idx4 + 3] = Math.round(data[idx4 + 3] * factor);
        }
      }
    }
  }
}

export const MonthlyTopVideoFrame: React.FC<MonthlyTopVideoFrameProps> = ({
  config,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const video = acquireSharedMonthlyVideo();
    let rafId = 0;
    let lastDrawTime = 0;
    let cancelled = false;

    const handleCanPlay = () => {
      video.muted = true;
      video.volume = 0;
      video.play().catch(() => {});
    };
    video.addEventListener('canplay', handleCanPlay);

    const renderFrame = (timestamp: number) => {
      if (cancelled) return;
      rafId = window.requestAnimationFrame(renderFrame);

      if (timestamp - lastDrawTime < TARGET_FRAME_INTERVAL_MS) return;
      if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
        return;
      }

      lastDrawTime = timestamp;

      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const cellW = vw / 3;
      const sx = config.col * cellW;
      const sy = ROW_TOP_PCT[config.row] * vh;
      const sh = ROW_HEIGHT_PCT * vh;

      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.drawImage(video, sx, sy, cellW, sh, 0, 0, CANVAS_SIZE, CANVAS_SIZE);

      try {
        const frame = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        applyDarkFloodChromaKey(
          frame.data,
          CANVAS_SIZE,
          CANVAS_SIZE,
          config.dpCenterX / 100,
          config.dpCenterY / 100
        );
        ctx.putImageData(frame, 0, 0);

        if (config.ribbonOverlay) {
          drawMonthlyRibbonOverlay(ctx, CANVAS_SIZE, config.ribbonOverlay);
        }
      } catch {
        // Fallback: keep drawn frame
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      video.removeEventListener('canplay', handleCanPlay);
      releaseSharedMonthlyVideo();
    };
  }, [config.row, config.col, config.dpCenterX, config.dpCenterY, config.ribbonOverlay]);

  return (
    <div
      className={`relative w-full h-full pointer-events-none select-none overflow-visible flex items-center justify-center ${className}`}
      style={{ background: 'transparent' }}
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_SIZE}
        height={CANVAS_SIZE}
        className="w-full h-full object-contain pointer-events-none select-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.65)]"
        style={{
          transform: `scale(${config.frameScale})`,
          transformOrigin: 'center center',
        }}
      />
    </div>
  );
};
