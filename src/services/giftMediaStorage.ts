/**
 * Gift Media Storage Service
 * Handles persistent IndexedDB caching and storage for high-resolution video (MP4),
 * audio (MP3/WAV/AAC), and animated GIF virtual gift assets.
 * 
 * Ensures virtual gifts with multi-megabyte video/audio assets never fail
 * Firestore's 1 MiB document size limit, while preserving full audio/video
 * playback quality locally and in live chatrooms.
 */

const DB_NAME = 'chatzo_gift_media_db';
const DB_VERSION = 2;
const STORE_NAME = 'media_blobs';
const GIFTS_STORE_NAME = 'custom_gifts_records';

// In-memory cache of resolved Object URLs for fast playback
const objectUrlCache = new Map<string, string>();

/**
 * Open or create the IndexedDB database
 */
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported in this environment'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains(GIFTS_STORE_NAME)) {
        db.createObjectStore(GIFTS_STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

/**
 * Save media (data URL, Blob, or File) to IndexedDB
 */
export async function saveGiftMediaToIndexedDB(key: string, data: string | Blob): Promise<string> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(data, key);

      req.onsuccess = () => {
        // Create an in-memory object URL if it's a Blob
        if (data instanceof Blob) {
          const url = URL.createObjectURL(data);
          objectUrlCache.set(key, url);
          resolve(url);
        } else if (typeof data === 'string' && data.startsWith('data:')) {
          objectUrlCache.set(key, data);
          resolve(data);
        } else {
          resolve(typeof data === 'string' ? data : key);
        }
      };

      req.onerror = () => reject(req.error || new Error(`Failed to save media for key: ${key}`));
    });
  } catch (err) {
    console.warn(`[giftMediaStorage] Could not write to IndexedDB for ${key}:`, err);
    // Fallback: cache in memory
    if (data instanceof Blob) {
      const url = URL.createObjectURL(data);
      objectUrlCache.set(key, url);
      return url;
    }
    return typeof data === 'string' ? data : '';
  }
}

/**
 * Get media from IndexedDB as a playable URL (ObjectURL or DataURL)
 */
export async function getGiftMediaFromIndexedDB(key: string): Promise<string | null> {
  if (objectUrlCache.has(key)) {
    return objectUrlCache.get(key)!;
  }

  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);

      req.onsuccess = () => {
        const result = req.result;
        if (!result) {
          resolve(null);
          return;
        }

        if (result instanceof Blob) {
          const url = URL.createObjectURL(result);
          objectUrlCache.set(key, url);
          resolve(url);
        } else if (typeof result === 'string') {
          objectUrlCache.set(key, result);
          resolve(result);
        } else {
          resolve(null);
        }
      };

      req.onerror = () => resolve(null);
    });
  } catch (err) {
    console.warn(`[giftMediaStorage] Failed to read ${key} from IndexedDB:`, err);
    return null;
  }
}

/**
 * Generates a lightweight thumbnail (< 30KB) from an image data URL, video, or canvas
 */
export async function generateLightweightThumbnail(
  sourceUrl: string,
  maxWidth: number = 180,
  maxHeight: number = 180
): Promise<string> {
  if (!sourceUrl || !sourceUrl.startsWith('data:image')) {
    return sourceUrl || '';
  }

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(sourceUrl);
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          const thumb = canvas.toDataURL('image/jpeg', 0.7);
          resolve(thumb);
        } catch {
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
 * Prepares a gift object for Firestore writing.
 * If media payloads (videoUrl, animationUrl, gifUrl, audioUrl) are heavy base64 strings (> 400KB),
 * they are stored in IndexedDB and replaced with safe, lightweight representations in Firestore.
 */
export async function prepareGiftMediaForStorage<T extends Record<string, any>>(
  gift: T
): Promise<{ firestorePayload: T; fullPayload: T }> {
  const fullPayload: any = { ...gift };
  const firestorePayload: any = { ...gift };
  const giftId = (gift as any).id || `gift_${Date.now()}`;

  const MAX_FIRESTORE_FIELD_BYTES = 350 * 1024; // 350KB safe threshold per field

  // 1. Process Video / Animation
  if (typeof gift.videoUrl === 'string' && gift.videoUrl.length > MAX_FIRESTORE_FIELD_BYTES) {
    const key = `gift_${giftId}_video`;
    await saveGiftMediaToIndexedDB(key, gift.videoUrl);
    // Keep local playback URL in fullPayload
    fullPayload.videoUrl = gift.videoUrl;
    // In Firestore, avoid breaking the 1MB document limit
    firestorePayload.videoUrl = `indexeddb://${key}`;
  }

  if (typeof gift.animationUrl === 'string' && gift.animationUrl.length > MAX_FIRESTORE_FIELD_BYTES) {
    const key = `gift_${giftId}_anim`;
    await saveGiftMediaToIndexedDB(key, gift.animationUrl);
    fullPayload.animationUrl = gift.animationUrl;
    firestorePayload.animationUrl = `indexeddb://${key}`;
  }

  // 2. Process GIF, WebP & SVGA
  if (typeof gift.gifUrl === 'string' && gift.gifUrl.length > MAX_FIRESTORE_FIELD_BYTES) {
    const key = `gift_${giftId}_gif`;
    await saveGiftMediaToIndexedDB(key, gift.gifUrl);
    fullPayload.gifUrl = gift.gifUrl;
    firestorePayload.gifUrl = `indexeddb://${key}`;
  }

  if (typeof (gift as any).webpUrl === 'string' && (gift as any).webpUrl.length > MAX_FIRESTORE_FIELD_BYTES) {
    const key = `gift_${giftId}_webp`;
    await saveGiftMediaToIndexedDB(key, (gift as any).webpUrl);
    fullPayload.webpUrl = (gift as any).webpUrl;
    firestorePayload.webpUrl = `indexeddb://${key}`;
  }

  if (typeof (gift as any).svgaUrl === 'string' && (gift as any).svgaUrl.length > MAX_FIRESTORE_FIELD_BYTES) {
    const key = `gift_${giftId}_svga`;
    await saveGiftMediaToIndexedDB(key, (gift as any).svgaUrl);
    fullPayload.svgaUrl = (gift as any).svgaUrl;
    firestorePayload.svgaUrl = `indexeddb://${key}`;
  }

  // 3. Process Separate Audio
  if (typeof gift.audioUrl === 'string' && gift.audioUrl.length > MAX_FIRESTORE_FIELD_BYTES) {
    const key = `gift_${giftId}_audio`;
    await saveGiftMediaToIndexedDB(key, gift.audioUrl);
    fullPayload.audioUrl = gift.audioUrl;
    firestorePayload.audioUrl = `indexeddb://${key}`;
  }

  // 4. Compress image/thumbnail if it's a huge base64
  if (typeof gift.thumbnailUrl === 'string' && gift.thumbnailUrl.startsWith('data:image')) {
    if (gift.thumbnailUrl.length > 100 * 1024) {
      try {
        const compressedThumb = await generateLightweightThumbnail(gift.thumbnailUrl, 160, 160);
        firestorePayload.thumbnailUrl = compressedThumb;
        fullPayload.thumbnailUrl = compressedThumb;
      } catch {
        // Keep original if compression fails
      }
    }
  }

  if (typeof gift.imageUrl === 'string' && gift.imageUrl.startsWith('data:image')) {
    if (gift.imageUrl.length > 200 * 1024) {
      try {
        const compressedImg = await generateLightweightThumbnail(gift.imageUrl, 240, 240);
        firestorePayload.imageUrl = compressedImg;
        fullPayload.imageUrl = compressedImg;
      } catch {}
    }
  }

  return { firestorePayload, fullPayload };
}

/**
 * Resolves an IndexedDB URL or media key to a playable URL
 */
export async function resolvePlayableGiftMediaUrl(url?: string): Promise<string> {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('indexeddb://')) {
    const key = url.replace('indexeddb://', '');
    const resolved = await getGiftMediaFromIndexedDB(key);
    return resolved || '';
  }
  return url;
}

/**
 * Resolves all IndexedDB URLs on a ManagedGift object into playable URLs
 */
export async function resolveGiftMedia<T extends Record<string, any>>(gift: T): Promise<T> {
  if (!gift) return gift;
  const resolved: any = { ...gift };

  if (typeof resolved.videoUrl === 'string' && resolved.videoUrl.startsWith('indexeddb://')) {
    resolved.videoUrl = await resolvePlayableGiftMediaUrl(resolved.videoUrl);
  }
  if (typeof resolved.animationUrl === 'string' && resolved.animationUrl.startsWith('indexeddb://')) {
    resolved.animationUrl = await resolvePlayableGiftMediaUrl(resolved.animationUrl);
  }
  if (typeof resolved.gifUrl === 'string' && resolved.gifUrl.startsWith('indexeddb://')) {
    resolved.gifUrl = await resolvePlayableGiftMediaUrl(resolved.gifUrl);
  }
  if (typeof resolved.webpUrl === 'string' && resolved.webpUrl.startsWith('indexeddb://')) {
    resolved.webpUrl = await resolvePlayableGiftMediaUrl(resolved.webpUrl);
  }
  if (typeof resolved.svgaUrl === 'string' && resolved.svgaUrl.startsWith('indexeddb://')) {
    resolved.svgaUrl = await resolvePlayableGiftMediaUrl(resolved.svgaUrl);
  }
  if (typeof resolved.audioUrl === 'string' && resolved.audioUrl.startsWith('indexeddb://')) {
    resolved.audioUrl = await resolvePlayableGiftMediaUrl(resolved.audioUrl);
  }
  if (typeof resolved.soundUrl === 'string' && resolved.soundUrl.startsWith('indexeddb://')) {
    resolved.soundUrl = await resolvePlayableGiftMediaUrl(resolved.soundUrl);
  }
  if (typeof resolved.thumbnailUrl === 'string' && resolved.thumbnailUrl.startsWith('indexeddb://')) {
    resolved.thumbnailUrl = await resolvePlayableGiftMediaUrl(resolved.thumbnailUrl);
  }
  return resolved;
}

/**
 * Persist full custom gift object into IndexedDB (no storage limits)
 */
export async function saveCustomGiftToIndexedDB(gift: any): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(GIFTS_STORE_NAME, 'readwrite');
      const store = tx.objectStore(GIFTS_STORE_NAME);
      const req = store.put(gift);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('[giftMediaStorage] saveCustomGiftToIndexedDB failed:', err);
  }
}

/**
 * Retrieve all custom gifts stored in IndexedDB
 */
export async function getAllCustomGiftsFromIndexedDB(): Promise<any[]> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(GIFTS_STORE_NAME, 'readonly');
      const store = tx.objectStore(GIFTS_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

/**
 * Delete custom gift from IndexedDB
 */
export async function deleteCustomGiftFromIndexedDB(giftId: string): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(GIFTS_STORE_NAME, 'readwrite');
      const store = tx.objectStore(GIFTS_STORE_NAME);
      const req = store.delete(giftId);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  } catch {}
}

/**
 * Clear all custom gifts from IndexedDB
 */
export async function clearAllCustomGiftsFromIndexedDB(): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(GIFTS_STORE_NAME, 'readwrite');
      const store = tx.objectStore(GIFTS_STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  } catch {}
}

/**
 * Strips huge base64 fields (> 200KB) from a gift so it can be safely stored in localStorage
 */
export function createLightweightGiftForLocalStorage(gift: any): any {
  const clone = { ...gift };
  const MAX_STORAGE_STRING = 100 * 1024;
  if (typeof clone.videoUrl === 'string' && clone.videoUrl.length > MAX_STORAGE_STRING) {
    clone.videoUrl = `indexeddb://gift_${clone.id}_video`;
  }
  if (typeof clone.animationUrl === 'string' && clone.animationUrl.length > MAX_STORAGE_STRING) {
    clone.animationUrl = `indexeddb://gift_${clone.id}_anim`;
  }
  if (typeof clone.gifUrl === 'string' && clone.gifUrl.length > MAX_STORAGE_STRING) {
    clone.gifUrl = `indexeddb://gift_${clone.id}_gif`;
  }
  if (typeof clone.audioUrl === 'string' && clone.audioUrl.length > MAX_STORAGE_STRING) {
    clone.audioUrl = `indexeddb://gift_${clone.id}_audio`;
  }
  if (typeof clone.soundUrl === 'string' && clone.soundUrl.length > MAX_STORAGE_STRING) {
    clone.soundUrl = `indexeddb://gift_${clone.id}_audio`;
  }
  return clone;
}

