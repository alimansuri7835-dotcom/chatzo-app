export const DEFAULT_LUMA_THRESHOLD = 28;
export const DEFAULT_LUMA_SOFTNESS = 28;

export type AlphaKeyStatus =
  | 'keyed'
  | 'already_transparent'
  | 'non_solid_bg'
  | 'cors_blocked'
  | 'decode_error';

export interface CornerBgDetection {
  shouldKey: boolean;
  status: 'keyed' | 'already_transparent' | 'non_solid_bg';
  bgR: number;
  bgG: number;
  bgB: number;
  reason?: string;
}

export interface LumaProcessResult {
  status: AlphaKeyStatus;
  url: string | null;
  reason?: string;
}

export function clampLumaThreshold(value: unknown, fallback = DEFAULT_LUMA_THRESHOLD): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(5, Math.min(100, Math.round(n)));
}

export function clampLumaSoftness(value: unknown, fallback = DEFAULT_LUMA_SOFTNESS): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(60, Math.round(n)));
}

/**
 * Default toggle state for "Remove Black / Solid Background":
 * Enabled by default for gif/mp4/webm; off for static transparent png/webp.
 */
export function shouldDefaultRemoveBlackBg(mediaType?: string): boolean {
  const m = String(mediaType || '').toLowerCase().trim();
  return m === 'mp4' || m === 'webm' || m === 'gif';
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

const warnedKeys = new Set<string>();
export function logAlphaKeyWarning(url: string, reason: string, context?: string): void {
  const key = `${context || 'matte'}::${url}::${reason}`;
  if (warnedKeys.has(key)) return;
  warnedKeys.add(key);
  if (warnedKeys.size > 150) {
    warnedKeys.clear();
  }
  console.warn('[AlphaKeyGiftMedia] Background removal fallback:', {
    url: url || '(empty)',
    reason,
    context: context || 'gift',
  });
}

/**
 * Samples a 3x3 patch around each of the 4 corners (0,0), (w-1,0), (0,h-1), (w-1,h-1)
 * using median RGB/alpha to resist compression noise, 1px borders, or stray sparks.
 */
export function detectSolidCornerBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  threshold: number
): CornerBgDetection {
  if (width < 2 || height < 2) {
    return {
      shouldKey: false,
      status: 'non_solid_bg',
      bgR: 0,
      bgG: 0,
      bgB: 0,
      reason: 'Frame dimensions too small for corner sampling',
    };
  }

  const cornerAnchors: Array<[number, number]> = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];

  let transparentCorners = 0;
  let darkOpaqueCorners = 0;
  const cornerRs: number[] = [];
  const cornerGs: number[] = [];
  const cornerBs: number[] = [];

  // Generous corner detection ceiling so compressed MP4/GIF near-black / dark navy
  // backgrounds (e.g. #0b0816, #14141c, #1f1f1f) are reliably detected.
  const cornerMaxChannel = Math.max(threshold + 22, 58);
  const cornerMaxLuma = Math.max(threshold + 16, 48);

  for (const [ax, ay] of cornerAnchors) {
    const rs: number[] = [];
    const gs: number[] = [];
    const bs: number[] = [];
    const as: number[] = [];

    const xDir = ax === 0 ? 1 : -1;
    const yDir = ay === 0 ? 1 : -1;

    for (let dy = 0; dy < 3; dy += 1) {
      for (let dx = 0; dx < 3; dx += 1) {
        const px = Math.min(width - 1, Math.max(0, ax + dx * xDir));
        const py = Math.min(height - 1, Math.max(0, ay + dy * yDir));
        const idx = (py * width + px) * 4;
        rs.push(data[idx]);
        gs.push(data[idx + 1]);
        bs.push(data[idx + 2]);
        as.push(data[idx + 3]);
      }
    }

    const r = median(rs);
    const g = median(gs);
    const b = median(bs);
    const a = median(as);

    if (a < 25) {
      transparentCorners += 1;
      continue;
    }

    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if ((r <= cornerMaxChannel && g <= cornerMaxChannel && b <= cornerMaxChannel) || luma <= cornerMaxLuma) {
      darkOpaqueCorners += 1;
      cornerRs.push(r);
      cornerGs.push(g);
      cornerBs.push(b);
    }
  }

  // Already has transparent alpha background — leave untouched
  if (transparentCorners >= 3) {
    return {
      shouldKey: false,
      status: 'already_transparent',
      bgR: 0,
      bgG: 0,
      bgB: 0,
    };
  }

  // At least 3 of 4 opaque corners are solid near-black / dark background
  if (darkOpaqueCorners >= 3) {
    return {
      shouldKey: true,
      status: 'keyed',
      bgR: median(cornerRs),
      bgG: median(cornerGs),
      bgB: median(cornerBs),
    };
  }

  return {
    shouldKey: false,
    status: 'non_solid_bg',
    bgR: 0,
    bgG: 0,
    bgB: 0,
    reason: 'Corner pixels are not dark/solid near-black',
  };
}

/**
 * Applies a smooth Canvas Alpha-Key / Luma Matte to an ImageData buffer.
 * Returns structured detection status so UI can show accurate fallback diagnostics.
 */
export function applyLumaMatteToImageData(
  frame: ImageData,
  threshold: number = DEFAULT_LUMA_THRESHOLD,
  softness: number = DEFAULT_LUMA_SOFTNESS
): CornerBgDetection {
  const { data, width, height } = frame;
  const safeThreshold = clampLumaThreshold(threshold);
  const safeSoftness = clampLumaSoftness(softness);

  const detection = detectSolidCornerBackground(data, width, height, safeThreshold);
  if (!detection.shouldKey) return detection;

  const { bgR, bgG, bgB } = detection;
  const bgMax = Math.max(bgR, bgG, bgB);
  const low = Math.max(safeThreshold, Math.min(bgMax + 10, safeThreshold + 24));
  const featherSpan = Math.max(1, safeSoftness * 1.6);
  const high = low + featherSpan;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 0) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    const dr = r - bgR;
    const dg = g - bgG;
    const db = b - bgB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);

    // Combine peak channel brightness & color distance from corner RGB so bright
    // sparks / gold / cyan highlights and colorful subjects always stay crisp.
    const metric = maxC < dist ? maxC : dist;

    if (metric <= low) {
      data[i + 3] = 0;
    } else if (metric < high) {
      const t = (metric - low) / featherSpan;
      const smooth = t * t * (3 - 2 * t);
      data[i + 3] = Math.round(a * smooth);

      // Gentle un-premultiply lift to eliminate dark fringes on light/blue Gift Tray cards
      const inv = Math.min(1 / Math.max(0.32, smooth), 1.85);
      data[i] = Math.min(255, Math.round(r * inv));
      data[i + 1] = Math.min(255, Math.round(g * inv));
      data[i + 2] = Math.min(255, Math.round(b * inv));
    }
  }

  return detection;
}

const processedThumbCache = new Map<string, LumaProcessResult>();
const MAX_CACHE_ENTRIES = 120;

export function buildLumaCacheKey(src: string, threshold: number, softness: number): string {
  return `${src}::t${clampLumaThreshold(threshold)}::s${clampLumaSoftness(softness)}`;
}

export function getCachedTransparentResult(
  src: string,
  threshold: number,
  softness: number
): LumaProcessResult | null {
  if (!src) return null;
  return processedThumbCache.get(buildLumaCacheKey(src, threshold, softness)) || null;
}

export function getCachedTransparentThumb(
  src: string,
  threshold: number,
  softness: number
): string | null {
  const res = getCachedTransparentResult(src, threshold, softness);
  return res?.url || null;
}

function storeCachedResult(key: string, result: LumaProcessResult): void {
  if (processedThumbCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = processedThumbCache.keys().next().value;
    if (firstKey) processedThumbCache.delete(firstKey);
  }
  processedThumbCache.set(key, result);
}

/**
 * Exports a clean transparent PNG data URL for a static/GIF/WebP frame,
 * returning structured status and logging exact URL + reason on CORS/decode failures.
 */
export function processImageToTransparentResult(
  src: string,
  threshold: number = DEFAULT_LUMA_THRESHOLD,
  softness: number = DEFAULT_LUMA_SOFTNESS,
  maxDim = 192,
  context?: string
): Promise<LumaProcessResult> {
  if (!src) {
    return Promise.resolve({
      status: 'decode_error',
      url: null,
      reason: 'Missing asset URL',
    });
  }

  const cacheKey = buildLumaCacheKey(src, threshold, softness);
  const existing = processedThumbCache.get(cacheKey);
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';

    img.onload = () => {
      try {
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        if (!iw || !ih) {
          const res: LumaProcessResult = {
            status: 'decode_error',
            url: null,
            reason: 'Image decoded with zero dimensions',
          };
          logAlphaKeyWarning(src, res.reason!, context);
          storeCachedResult(cacheKey, res);
          resolve(res);
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(iw, ih));
        const cw = Math.max(2, Math.round(iw * scale));
        const ch = Math.max(2, Math.round(ih * scale));

        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          const res: LumaProcessResult = {
            status: 'decode_error',
            url: null,
            reason: 'Canvas 2D context unavailable',
          };
          logAlphaKeyWarning(src, res.reason!, context);
          resolve(res);
          return;
        }

        ctx.clearRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        const frame = ctx.getImageData(0, 0, cw, ch);
        const detection = applyLumaMatteToImageData(frame, threshold, softness);
        if (!detection.shouldKey) {
          const res: LumaProcessResult = {
            status: detection.status,
            url: src,
            reason: detection.reason,
          };
          storeCachedResult(cacheKey, res);
          resolve(res);
          return;
        }
        ctx.putImageData(frame, 0, 0);
        const outUrl = canvas.toDataURL('image/png');
        const res: LumaProcessResult = {
          status: 'keyed',
          url: outUrl,
        };
        storeCachedResult(cacheKey, res);
        resolve(res);
      } catch (err: any) {
        const isSecurity = err?.name === 'SecurityError';
        const res: LumaProcessResult = {
          status: isSecurity ? 'cors_blocked' : 'decode_error',
          url: null,
          reason: isSecurity
            ? 'Canvas tainted by CORS (server missing Access-Control-Allow-Origin header)'
            : err?.message || 'Canvas pixel processing failed',
        };
        logAlphaKeyWarning(src, res.reason!, context);
        storeCachedResult(cacheKey, res);
        resolve(res);
      }
    };

    img.onerror = () => {
      const res: LumaProcessResult = {
        status: 'cors_blocked',
        url: null,
        reason: 'crossOrigin="anonymous" load rejected (CORS headers missing or image decode error)',
      };
      logAlphaKeyWarning(src, res.reason!, context);
      storeCachedResult(cacheKey, res);
      resolve(res);
    };

    img.src = src;
  });
}

export function processImageToTransparentDataUrl(
  src: string,
  threshold: number = DEFAULT_LUMA_THRESHOLD,
  softness: number = DEFAULT_LUMA_SOFTNESS,
  maxDim = 192
): Promise<string | null> {
  return processImageToTransparentResult(src, threshold, softness, maxDim).then((r) => r.url);
}

/**
 * Exports a clean transparent PNG thumbnail from a decoded video frame,
 * returning structured status and logging exact URL + reason on CORS/decode errors.
 */
export function cacheVideoFrameTransparentResult(
  src: string,
  video: HTMLVideoElement,
  threshold: number = DEFAULT_LUMA_THRESHOLD,
  softness: number = DEFAULT_LUMA_SOFTNESS,
  maxDim = 160,
  context?: string
): LumaProcessResult {
  if (!src || !video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
    return {
      status: 'decode_error',
      url: null,
      reason: 'Video frame not ready for pixel read',
    };
  }
  const cacheKey = buildLumaCacheKey(src, threshold, softness);
  const existing = processedThumbCache.get(cacheKey);
  if (existing) return existing;

  try {
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const cw = Math.max(2, Math.round(video.videoWidth * scale));
    const ch = Math.max(2, Math.round(video.videoHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return {
        status: 'decode_error',
        url: null,
        reason: 'Canvas 2D context unavailable',
      };
    }

    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(video, 0, 0, cw, ch);
    const frame = ctx.getImageData(0, 0, cw, ch);
    const detection = applyLumaMatteToImageData(frame, threshold, softness);
    if (detection.shouldKey) {
      ctx.putImageData(frame, 0, 0);
    }
    const outUrl = canvas.toDataURL('image/png');
    const res: LumaProcessResult = {
      status: detection.status,
      url: outUrl,
      reason: detection.reason,
    };
    storeCachedResult(cacheKey, res);
    return res;
  } catch (err: any) {
    const isSecurity = err?.name === 'SecurityError';
    const res: LumaProcessResult = {
      status: isSecurity ? 'cors_blocked' : 'decode_error',
      url: null,
      reason: isSecurity
        ? 'Video canvas tainted by CORS (server missing Access-Control-Allow-Origin header)'
        : err?.message || 'Video frame extraction failed',
    };
    logAlphaKeyWarning(src, res.reason!, context);
    storeCachedResult(cacheKey, res);
    return res;
  }
}

export function cacheVideoFrameTransparentThumb(
  src: string,
  video: HTMLVideoElement,
  threshold: number = DEFAULT_LUMA_THRESHOLD,
  softness: number = DEFAULT_LUMA_SOFTNESS,
  maxDim = 160
): string | null {
  return cacheVideoFrameTransparentResult(src, video, threshold, softness, maxDim).url;
}
