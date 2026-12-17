/**
 * Frame Transparency Utility for Chatzo
 * 
 * Ensures that any uploaded or configured avatar frame:
 * 1. Has a 100% transparent background (no black, white, purple, or solid rectangular box).
 * 2. Has a 100% transparent center opening so the user's DP is fully visible.
 * 3. Preserves all decorative elements (glowing wreaths, wings, crown, dragon, particles, ornaments).
 */

const transparencyCache = new Map<string, string>();

export interface FrameTransparencyOptions {
  forceCleanBlackBg?: boolean;
  threshold?: number;
  cutoutCenter?: boolean;
}

/**
 * Removes solid black or dark backgrounds from an image using canvas pixel manipulation,
 * with anti-aliasing on glowing edges and optional center aperture cutout.
 * Returns a transparent PNG DataURL.
 */
export async function removeBlackBackgroundFromImage(
  sourceUrl: string,
  threshold = 45,
  cutoutCenter = true
): Promise<string> {
  if (!sourceUrl) return sourceUrl;

  const cacheKey = `black-clean-${threshold}-${cutoutCenter}-${sourceUrl.slice(0, 100)}`;
  if (transparencyCache.has(cacheKey)) {
    return transparencyCache.get(cacheKey)!;
  }

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = () => {
        try {
          const width = img.naturalWidth || img.width || 400;
          const height = img.naturalHeight || img.height || 400;

          if (width === 0 || height === 0) {
            resolve(sourceUrl);
            return;
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });

          if (!ctx) {
            resolve(sourceUrl);
            return;
          }

          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const imgData = ctx.getImageData(0, 0, width, height);
          const data = imgData.data;

          const cx = width / 2;
          const cy = height / 2;
          const maxRadius = Math.min(width, height) / 2;
          const innerApertureRadius = maxRadius * 0.58;

          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              const i = (y * width + x) * 4;
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              const a = data[i + 3];

              if (a === 0) continue;

              const dist = Math.hypot(x - cx, y - cy);
              const brightness = Math.max(r, g, b);

              // 1. Center opening for User's DP face
              if (cutoutCenter && dist < innerApertureRadius) {
                if (brightness < 90) {
                  data[i + 3] = 0;
                  continue;
                } else {
                  const edgeFactor = dist / innerApertureRadius;
                  data[i + 3] = Math.round(a * Math.min(1, Math.max(0, edgeFactor)));
                }
              }

              // 2. Remove black / dark pixels
              if (brightness < threshold) {
                data[i + 3] = 0;
              } else if (brightness < threshold + 35) {
                // Smooth falloff for glowing or semi-dark edges
                const factor = (brightness - threshold) / 35;
                data[i + 3] = Math.round(a * Math.max(0, Math.min(1, factor)));
              }
            }
          }

          ctx.putImageData(imgData, 0, 0);
          const transparentDataUrl = canvas.toDataURL('image/png');
          transparencyCache.set(cacheKey, transparentDataUrl);
          resolve(transparentDataUrl);
        } catch (err) {
          console.warn('Canvas remove black background error:', err);
          resolve(sourceUrl);
        }
      };

      img.onerror = () => {
        resolve(sourceUrl);
      };

      img.src = sourceUrl;
    } catch {
      resolve(sourceUrl);
    }
  });
}

/**
 * Processes an image and removes solid dark/black rectangular backgrounds,
 * cuts out the center aperture for the DP, and returns a transparent PNG DataURL.
 */
export async function processFrameTransparency(
  sourceUrl: string,
  options?: FrameTransparencyOptions
): Promise<string> {
  if (!sourceUrl) return sourceUrl;

  // IMPORTANT: For animated GIFs and WebPs, canvas drawImage flattens animation into a static frame.
  // Preserve animated GIFs and WebPs fully so all animation frames play naturally around avatar!
  if (
    !options?.forceCleanBlackBg &&
    (sourceUrl.startsWith('data:image/gif') ||
      sourceUrl.startsWith('data:image/webp') ||
      sourceUrl.toLowerCase().includes('.gif') ||
      sourceUrl.toLowerCase().includes('.webp') ||
      sourceUrl.includes('gif'))
  ) {
    return sourceUrl;
  }

  // If already processed and cached, return instantly
  const cacheKey = `frame-trans-${sourceUrl.slice(0, 100)}`;
  if (transparencyCache.has(cacheKey)) {
    return transparencyCache.get(cacheKey)!;
  }

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = () => {
        try {
          const width = img.naturalWidth || img.width || 400;
          const height = img.naturalHeight || img.height || 400;

          if (width === 0 || height === 0) {
            resolve(sourceUrl);
            return;
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });

          if (!ctx) {
            resolve(sourceUrl);
            return;
          }

          // Clear canvas with 100% transparent background
          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const imgData = ctx.getImageData(0, 0, width, height);
          const data = imgData.data;

          const cx = width / 2;
          const cy = height / 2;
          const maxRadius = Math.min(width, height) / 2;
          // Inner opening where the DP face resides (roughly 55-65% of frame radius)
          const innerApertureRadius = maxRadius * 0.58;
          // Outer bounds where corners and rectangular background sit
          const outerFrameRadius = maxRadius * 0.94;

          let hasDarkBackground = false;

          // Quick sample to check if the image has dark/black background
          const cornerIndices = [
            0,
            (width - 1) * 4,
            ((height - 1) * width) * 4,
            ((height - 1) * width + (width - 1)) * 4,
          ];

          for (const idx of cornerIndices) {
            if (idx < data.length) {
              const a = data[idx + 3];
              const maxC = Math.max(data[idx], data[idx + 1], data[idx + 2]);
              if (a > 150 && maxC < 60) {
                hasDarkBackground = true;
                break;
              }
            }
          }

          const blackThreshold = options?.threshold ?? (hasDarkBackground ? 45 : 32);

          // Process every pixel
          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              const i = (y * width + x) * 4;
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              const a = data[i + 3];

              // Skip already transparent pixels
              if (a === 0) continue;

              const dist = Math.hypot(x - cx, y - cy);
              const brightness = Math.max(r, g, b);

              // 1. Center opening for User's DP
              if (options?.cutoutCenter !== false && dist < innerApertureRadius) {
                if (brightness < 85) {
                  data[i + 3] = 0;
                  continue;
                } else {
                  const edgeFactor = (dist / innerApertureRadius);
                  data[i + 3] = Math.round(a * Math.min(1, Math.max(0, edgeFactor)));
                }
              }

              // 2. Outer rectangular corners
              if (dist > outerFrameRadius) {
                if (brightness < 75) {
                  data[i + 3] = 0;
                  continue;
                }
              }

              // 3. Remove black / dark background across the entire frame
              if (brightness < blackThreshold) {
                data[i + 3] = 0;
              } else if (brightness < blackThreshold + 40 && (hasDarkBackground || a > 200)) {
                const factor = (brightness - blackThreshold) / 40;
                data[i + 3] = Math.round(a * Math.max(0, Math.min(1, factor)));
              }
            }
          }

          ctx.putImageData(imgData, 0, 0);
          const transparentDataUrl = canvas.toDataURL('image/png');

          transparencyCache.set(cacheKey, transparentDataUrl);
          resolve(transparentDataUrl);
        } catch (err) {
          console.warn('Frame transparency canvas error:', err);
          resolve(sourceUrl);
        }
      };

      img.onerror = () => {
        resolve(sourceUrl);
      };

      img.src = sourceUrl;
    } catch {
      resolve(sourceUrl);
    }
  });
}

/**
 * Flood-fill removes white/light background from both the outer border AND the inner DP circle
 * of a JPG frame (like /assets/aistudio/VIP_Frame_24cd5833.jpg), with smooth edge anti-aliasing.
 */
export async function removeWhiteBackgroundFromFrame(sourceUrl: string): Promise<string> {
  if (!sourceUrl) return sourceUrl;

  const cacheKey = `white-flood-clean-v1-${sourceUrl}`;
  if (transparencyCache.has(cacheKey)) {
    return transparencyCache.get(cacheKey)!;
  }

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = () => {
        try {
          const width = img.naturalWidth || img.width || 600;
          const height = img.naturalHeight || img.height || 600;

          if (width === 0 || height === 0) {
            resolve(sourceUrl);
            return;
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });

          if (!ctx) {
            resolve(sourceUrl);
            return;
          }

          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const imgData = ctx.getImageData(0, 0, width, height);
          const data = imgData.data;
          const totalPixels = width * height;
          const visited = new Uint8Array(totalPixels);

          const isWhiteBgCandidate = (idx: number): boolean => {
            const i = idx * 4;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const minC = Math.min(r, g, b);
            const maxC = Math.max(r, g, b);
            // Pure white or very light neutral/warm white near edges
            return minC >= 218 && maxC - minC <= 32;
          };

          const queue = new Int32Array(totalPixels);
          let head = 0;
          let tail = 0;

          const enqueue = (x: number, y: number) => {
            if (x < 0 || x >= width || y < 0 || y >= height) return;
            const p = y * width + x;
            if (visited[p]) return;
            if (isWhiteBgCandidate(p)) {
              visited[p] = 1;
              queue[tail++] = p;
            }
          };

          // Seed 1: All 4 outer edges of the image
          for (let x = 0; x < width; x++) {
            enqueue(x, 0);
            enqueue(x, height - 1);
          }
          for (let y = 0; y < height; y++) {
            enqueue(0, y);
            enqueue(width - 1, y);
          }

          // Seed 2: Center opening region where the circular DP sits (around cx=50%, cy=45%)
          const centerX = Math.floor(width * 0.5);
          const centerY = Math.floor(height * 0.45);
          for (let dy = -20; dy <= 20; dy += 4) {
            for (let dx = -20; dx <= 20; dx += 4) {
              enqueue(centerX + dx, centerY + dy);
            }
          }

          // BFS Flood-Fill through all connected white regions
          while (head < tail) {
            const p = queue[head++];
            const x = p % width;
            const y = (p - x) / width;

            // Knock out alpha
            data[p * 4 + 3] = 0;

            if (x > 0) enqueue(x - 1, y);
            if (x + 1 < width) enqueue(x + 1, y);
            if (y > 0) enqueue(x, y - 1);
            if (y + 1 < height) enqueue(x, y + 1);
          }

          // Soft anti-alias pass on boundary pixels adjacent to knocked-out white pixels
          for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
              const p = y * width + x;
              if (visited[p]) continue;

              // Check if adjacent to a transparent pixel
              const hasTransparentNeighbor =
                visited[p - 1] ||
                visited[p + 1] ||
                visited[p - width] ||
                visited[p + width];

              if (hasTransparentNeighbor) {
                const i = p * 4;
                const r = data[i];
                const g = data[i + 1];
                const b = data[i + 2];
                const minC = Math.min(r, g, b);
                const maxC = Math.max(r, g, b);
                if (minC > 190 && maxC - minC < 45) {
                  const alphaFactor = Math.max(0.15, (235 - minC) / 45);
                  data[i + 3] = Math.round(data[i + 3] * Math.min(1, alphaFactor));
                }
              }
            }
          }

          ctx.putImageData(imgData, 0, 0);
          const transparentUrl = canvas.toDataURL('image/png');
          transparencyCache.set(cacheKey, transparentUrl);
          resolve(transparentUrl);
        } catch (err) {
          console.warn('White background removal error:', err);
          resolve(sourceUrl);
        }
      };

      img.onerror = () => resolve(sourceUrl);
      img.src = sourceUrl;
    } catch {
      resolve(sourceUrl);
    }
  });
}

/**
 * Flood-fill removes baked-in white/gray PNG checkerboard backgrounds from both the
 * outer perimeter and the hollow interior opening of a jewelry ring JPG, then crops
 * tightly to the ring silhouette with clean anti-aliased edges.
 */
export async function removeCheckerboardBackgroundFromRing(sourceUrl: string): Promise<string> {
  if (!sourceUrl) return sourceUrl;

  const cacheKey = `ring-checker-clean-v1-${sourceUrl}`;
  if (transparencyCache.has(cacheKey)) {
    return transparencyCache.get(cacheKey)!;
  }

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = () => {
        try {
          const width = img.naturalWidth || img.width || 512;
          const height = img.naturalHeight || img.height || 512;

          if (width === 0 || height === 0) {
            resolve(sourceUrl);
            return;
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });

          if (!ctx) {
            resolve(sourceUrl);
            return;
          }

          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const imgData = ctx.getImageData(0, 0, width, height);
          const data = imgData.data;
          const totalPixels = width * height;
          const visited = new Uint8Array(totalPixels);

          const isCheckerBg = (idx: number): boolean => {
            const i = idx * 4;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
            const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
            // Neutral white (~255) & light gray (~224-245) checkerboard squares
            return minC >= 208 && maxC - minC <= 20;
          };

          const queue = new Int32Array(totalPixels);
          let head = 0;
          let tail = 0;

          const enqueue = (x: number, y: number) => {
            if (x < 0 || x >= width || y < 0 || y >= height) return;
            const p = y * width + x;
            if (visited[p]) return;
            if (isCheckerBg(p)) {
              visited[p] = 1;
              queue[tail++] = p;
            }
          };

          // Seed 1: All 4 outer borders
          for (let x = 0; x < width; x++) {
            enqueue(x, 0);
            enqueue(x, height - 1);
          }
          for (let y = 0; y < height; y++) {
            enqueue(0, y);
            enqueue(width - 1, y);
          }

          // Seed 2: Hollow interior center of the ring band (cx ~ 46%, cy ~ 62%)
          const innerCx = Math.floor(width * 0.46);
          const innerCy = Math.floor(height * 0.62);
          const seedSpanX = Math.max(12, Math.floor(width * 0.08));
          const seedSpanY = Math.max(12, Math.floor(height * 0.08));
          for (let dy = -seedSpanY; dy <= seedSpanY; dy += 4) {
            for (let dx = -seedSpanX; dx <= seedSpanX; dx += 4) {
              enqueue(innerCx + dx, innerCy + dy);
            }
          }

          // BFS Flood-Fill
          while (head < tail) {
            const p = queue[head++];
            const x = p % width;
            const y = (p - x) / width;

            data[p * 4 + 3] = 0;

            if (x > 0) enqueue(x - 1, y);
            if (x + 1 < width) enqueue(x + 1, y);
            if (y > 0) enqueue(x, y - 1);
            if (y + 1 < height) enqueue(x, y + 1);
          }

          // Soft 1px anti-alias pass on edges adjacent to removed checkerboard + compute tight bounds
          let minX = width;
          let minY = height;
          let maxX = 0;
          let maxY = 0;

          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              const p = y * width + x;
              if (visited[p]) continue;

              const i = p * 4;
              if (x > 0 && x < width - 1 && y > 0 && y < height - 1) {
                const bgNeighbors =
                  visited[p - 1] +
                  visited[p + 1] +
                  visited[p - width] +
                  visited[p + width];
                if (bgNeighbors > 0) {
                  const r = data[i];
                  const g = data[i + 1];
                  const b = data[i + 2];
                  const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
                  const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
                  if (minC >= 188 && maxC - minC <= 28) {
                    data[i + 3] = bgNeighbors >= 2 ? 48 : 130;
                  }
                }
              }

              if (data[i + 3] > 20) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }

          ctx.putImageData(imgData, 0, 0);

          let transparentUrl: string;
          if (maxX > minX && maxY > minY) {
            const pad = Math.max(4, Math.round(Math.max(maxX - minX, maxY - minY) * 0.03));
            const sx = Math.max(0, minX - pad);
            const sy = Math.max(0, minY - pad);
            const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
            const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

            const cropCanvas = document.createElement('canvas');
            cropCanvas.width = sw;
            cropCanvas.height = sh;
            const cropCtx = cropCanvas.getContext('2d');
            if (cropCtx) {
              cropCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
              transparentUrl = cropCanvas.toDataURL('image/png');
            } else {
              transparentUrl = canvas.toDataURL('image/png');
            }
          } else {
            transparentUrl = canvas.toDataURL('image/png');
          }

          transparencyCache.set(cacheKey, transparentUrl);
          resolve(transparentUrl);
        } catch (err) {
          console.warn('Ring checkerboard background removal error:', err);
          resolve(sourceUrl);
        }
      };

      img.onerror = () => resolve(sourceUrl);
      img.src = sourceUrl;
    } catch {
      resolve(sourceUrl);
    }
  });
}

/**
 * Removes solid white/near-white studio background connected ONLY to the outer 4 borders
 * of a solid game sprite (e.g., crowned Ludo pawns), anti-aliases 1px edges, crops tightly
 * to the opaque silhouette, and downscales cleanly to `maxDim` for crisp fast rendering.
 */
export async function removeOuterWhiteBackgroundFromSprite(
  sourceUrl: string,
  maxDim = 220
): Promise<string> {
  if (!sourceUrl || typeof document === 'undefined') return sourceUrl;

  const cacheKey = `sprite-outer-white-v1-${maxDim}-${sourceUrl}`;
  if (transparencyCache.has(cacheKey)) {
    return transparencyCache.get(cacheKey)!;
  }

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = () => {
        try {
          const natW = img.naturalWidth || img.width || 256;
          const natH = img.naturalHeight || img.height || 256;
          if (natW === 0 || natH === 0) {
            resolve(sourceUrl);
            return;
          }

          const scale = Math.min(1, maxDim / Math.max(natW, natH));
          const width = Math.max(32, Math.round(natW * scale));
          const height = Math.max(32, Math.round(natH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) {
            resolve(sourceUrl);
            return;
          }

          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          const imgData = ctx.getImageData(0, 0, width, height);
          const data = imgData.data;
          const totalPixels = width * height;
          const visited = new Uint8Array(totalPixels);

          const isOuterWhite = (idx: number): boolean => {
            const i = idx * 4;
            const a = data[i + 3];
            if (a < 24) return true;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
            const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
            return minC >= 220 && maxC - minC <= 34;
          };

          const queue = new Int32Array(totalPixels);
          let head = 0;
          let tail = 0;

          const enqueue = (x: number, y: number) => {
            if (x < 0 || x >= width || y < 0 || y >= height) return;
            const p = y * width + x;
            if (visited[p]) return;
            if (isOuterWhite(p)) {
              visited[p] = 1;
              queue[tail++] = p;
            }
          };

          // Seed ONLY the 4 outer edges so pawn centers/highlights stay solid
          for (let x = 0; x < width; x++) {
            enqueue(x, 0);
            enqueue(x, height - 1);
          }
          for (let y = 0; y < height; y++) {
            enqueue(0, y);
            enqueue(width - 1, y);
          }

          while (head < tail) {
            const p = queue[head++];
            const x = p % width;
            const y = (p - x) / width;

            data[p * 4 + 3] = 0;

            if (x > 0) enqueue(x - 1, y);
            if (x + 1 < width) enqueue(x + 1, y);
            if (y > 0) enqueue(x, y - 1);
            if (y + 1 < height) enqueue(x, y + 1);
          }

          let minX = width;
          let minY = height;
          let maxX = 0;
          let maxY = 0;

          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              const p = y * width + x;
              if (visited[p]) continue;
              const i = p * 4;

              if (x > 0 && x < width - 1 && y > 0 && y < height - 1) {
                const bgNeighbors =
                  visited[p - 1] +
                  visited[p + 1] +
                  visited[p - width] +
                  visited[p + width];
                if (bgNeighbors > 0) {
                  const r = data[i];
                  const g = data[i + 1];
                  const b = data[i + 2];
                  const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
                  const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
                  if (minC >= 195 && maxC - minC <= 36) {
                    const fade = Math.max(0.18, (238 - minC) / 48);
                    data[i + 3] = Math.round(data[i + 3] * Math.min(1, fade));
                  }
                }
              }

              if (data[i + 3] > 24) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }

          ctx.putImageData(imgData, 0, 0);

          let outUrl: string;
          if (maxX > minX && maxY > minY) {
            const pad = 2;
            const sx = Math.max(0, minX - pad);
            const sy = Math.max(0, minY - pad);
            const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
            const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

            const cropCanvas = document.createElement('canvas');
            cropCanvas.width = sw;
            cropCanvas.height = sh;
            const cropCtx = cropCanvas.getContext('2d');
            if (cropCtx) {
              cropCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
              outUrl = cropCanvas.toDataURL('image/png');
            } else {
              outUrl = canvas.toDataURL('image/png');
            }
          } else {
            outUrl = canvas.toDataURL('image/png');
          }

          transparencyCache.set(cacheKey, outUrl);
          resolve(outUrl);
        } catch (err) {
          console.warn('Sprite white background removal error:', err);
          resolve(sourceUrl);
        }
      };

      img.onerror = () => resolve(sourceUrl);
      img.src = sourceUrl;
    } catch {
      resolve(sourceUrl);
    }
  });
}


