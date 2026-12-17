import { useState, useEffect, useRef, useCallback } from 'react';
import {
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  getDoc,
  getDocs,
  collection,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, isFirestoreFatalAssertionError } from '../lib/firebase';
import { voiceAudioMixer } from '../utils/voiceAudioMixer';

export interface RoomPlaylistTrack {
  id: string;
  title: string;
  artist?: string;
  url: string;
  duration: number;
  category?: string;
  mimeType?: string;
  isLocalFile?: boolean;
  addedByUid?: string;
}

export interface RoomMusicState {
  currentTrackId: string | null;
  currentTrackUrl: string | null;
  trackId?: string | null;
  audioUrl?: string | null;
  title: string;
  artist: string;
  duration: number;
  isPlaying: boolean;
  startedAt: number;
  startedAtServerTime: number;
  pausedAt?: number | null;
  playbackPositionSec: number;
  volume: number;
  updatedByUid: string;
  updatedBy?: string;
  activeControllerUid: string | null;
  activeControllerName: string | null;
  activeControllerRole: 'host' | 'admin' | null;
  isLocalStream?: boolean;
  blobReadyAt?: number;
  changeNonce?: number;
  isLooping: boolean;
  isShuffle: boolean;
  playlist: RoomPlaylistTrack[];
}

function getPrivatePlaylistStorageKey(userId: string): string {
  return `chatzo_private_music_playlist_v2_${userId || 'guest'}`;
}

function loadPrivateUserPlaylist(userId: string): RoomPlaylistTrack[] {
  if (!userId || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getPrivatePlaylistStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t) =>
        t &&
        typeof t.id === 'string' &&
        typeof t.title === 'string' &&
        typeof t.url === 'string' &&
        !t.id.startsWith('preset-') &&
        (!t.addedByUid || t.addedByUid === userId)
    );
  } catch {
    return [];
  }
}

function savePrivateUserPlaylist(userId: string, list: RoomPlaylistTrack[]): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    const clean = list
      .filter((t) => t && !String(t.id || '').startsWith('preset-'))
      .map((t) => ({ ...t, addedByUid: userId }));
    window.localStorage.setItem(getPrivatePlaylistStorageKey(userId), JSON.stringify(clean));
  } catch {}
}

function mergeUserPlaylists(
  primary: RoomPlaylistTrack[],
  secondary: RoomPlaylistTrack[],
  userId: string
): RoomPlaylistTrack[] {
  const byId = new Map<string, RoomPlaylistTrack>();
  [...primary, ...secondary].forEach((t) => {
    if (
      t &&
      typeof t.id === 'string' &&
      typeof t.title === 'string' &&
      typeof t.url === 'string' &&
      !t.id.startsWith('preset-')
    ) {
      if (!byId.has(t.id)) {
        byId.set(t.id, { ...t, addedByUid: userId });
      }
    }
  });
  return Array.from(byId.values());
}

async function savePrivateUserCloudPlaylist(
  userId: string,
  list: RoomPlaylistTrack[]
): Promise<void> {
  if (!userId) return;
  try {
    const clean = list
      .filter((t) => t && !String(t.id || '').startsWith('preset-'))
      .map((t) =>
        stripUndefinedDeep({
          id: t.id,
          title: t.title,
          artist: t.artist || 'My Phone Music',
          url: t.url,
          duration: Number(t.duration) || 240,
          category: t.category || 'Local File',
          mimeType: t.mimeType || 'audio/mpeg',
          isLocalFile: Boolean(t.isLocalFile),
          addedByUid: userId,
        })
      );
    await setDoc(
      doc(db, 'users', userId, 'music_library', 'default'),
      {
        tracks: clean,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {}
}

async function loadPrivateUserCloudPlaylist(userId: string): Promise<RoomPlaylistTrack[]> {
  if (!userId) return [];
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'music_library', 'default'));
    if (!snap.exists()) return [];
    const data = snap.data() as { tracks?: unknown };
    if (!Array.isArray(data?.tracks)) return [];
    return (data.tracks as RoomPlaylistTrack[]).filter(
      (t) =>
        t &&
        typeof t.id === 'string' &&
        typeof t.title === 'string' &&
        typeof t.url === 'string' &&
        !t.id.startsWith('preset-')
    );
  } catch {
    return [];
  }
}

const MUSIC_IDB_NAME = 'chatzo_user_music_idb_v1';
const MUSIC_IDB_STORE = 'tracks';

function openMusicLibraryIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (dbInstance: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      resolve(dbInstance);
    };
    const timer = window.setTimeout(() => finish(null), 1200);
    try {
      const req = window.indexedDB.open(MUSIC_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(MUSIC_IDB_STORE)) {
          database.createObjectStore(MUSIC_IDB_STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => {
        window.clearTimeout(timer);
        finish(req.result);
      };
      req.onerror = () => {
        window.clearTimeout(timer);
        finish(null);
      };
      req.onblocked = () => {
        window.clearTimeout(timer);
        finish(null);
      };
    } catch {
      window.clearTimeout(timer);
      finish(null);
    }
  });
}

async function saveTrackAudioToIdb(
  userId: string,
  trackId: string,
  bufferOrBlob: ArrayBuffer | Blob,
  mimeType: string
): Promise<void> {
  if (!userId || !trackId || !bufferOrBlob) return;
  const isBlob = bufferOrBlob instanceof Blob;
  if (!isBlob && (bufferOrBlob as ArrayBuffer).byteLength === 0) return;
  const database = await openMusicLibraryIdb();
  if (!database) return;
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      try {
        database.close();
      } catch {}
      resolve();
    };
    const timer = window.setTimeout(finish, 3000);
    try {
      const tx = database.transaction(MUSIC_IDB_STORE, 'readwrite');
      const store = tx.objectStore(MUSIC_IDB_STORE);
      const effectiveMime = mimeType || (isBlob ? bufferOrBlob.type : 'audio/mpeg') || 'audio/mpeg';
      // For Blobs/Files, write directly to disk without memory cloning.
      store.put({
        key: `${userId}:${trackId}`,
        userId,
        trackId,
        mimeType: effectiveMime,
        blob: isBlob ? bufferOrBlob : new Blob([bufferOrBlob], { type: effectiveMime }),
        buffer: !isBlob && (bufferOrBlob as ArrayBuffer).byteLength <= MAX_FIRESTORE_AUDIO_BYTES ? bufferOrBlob.slice(0) : undefined,
        savedAt: Date.now(),
      });
      tx.oncomplete = () => {
        window.clearTimeout(timer);
        finish();
      };
      tx.onerror = () => {
        window.clearTimeout(timer);
        finish();
      };
      tx.onabort = () => {
        window.clearTimeout(timer);
        finish();
      };
    } catch {
      window.clearTimeout(timer);
      finish();
    }
  });
}

async function loadTrackAudioFromIdb(
  userId: string,
  trackId: string
): Promise<{ buffer?: ArrayBuffer; blob?: Blob; mimeType: string } | null> {
  if (!userId || !trackId) return null;
  const database = await openMusicLibraryIdb();
  if (!database) return null;
  return await new Promise((resolve) => {
    let settled = false;
    const finish = (val: { buffer?: ArrayBuffer; blob?: Blob; mimeType: string } | null) => {
      if (settled) return;
      settled = true;
      try {
        database.close();
      } catch {}
      resolve(val);
    };
    const timer = window.setTimeout(() => finish(null), 2500);
    try {
      const tx = database.transaction(MUSIC_IDB_STORE, 'readonly');
      const store = tx.objectStore(MUSIC_IDB_STORE);
      const req = store.get(`${userId}:${trackId}`);
      req.onsuccess = () => {
        window.clearTimeout(timer);
        const res = req.result as { buffer?: ArrayBuffer; blob?: Blob; mimeType?: string } | undefined;
        if (res?.blob) {
          finish({
            blob: res.blob,
            buffer: res.buffer,
            mimeType: res.mimeType || res.blob.type || 'audio/mpeg',
          });
        } else if (res?.buffer && res.buffer.byteLength > 0) {
          finish({
            buffer: res.buffer,
            mimeType: res.mimeType || 'audio/mpeg',
          });
        } else {
          finish(null);
        }
      };
      req.onerror = () => {
        window.clearTimeout(timer);
        finish(null);
      };
      tx.onabort = () => {
        window.clearTimeout(timer);
        finish(null);
      };
    } catch {
      window.clearTimeout(timer);
      finish(null);
    }
  });
}

async function deleteTrackAudioFromIdb(userId: string, trackId: string): Promise<void> {
  if (!userId || !trackId) return;
  const database = await openMusicLibraryIdb();
  if (!database) return;
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      try {
        database.close();
      } catch {}
      resolve();
    };
    const timer = window.setTimeout(finish, 1200);
    try {
      const tx = database.transaction(MUSIC_IDB_STORE, 'readwrite');
      tx.objectStore(MUSIC_IDB_STORE).delete(`${userId}:${trackId}`);
      tx.oncomplete = () => {
        window.clearTimeout(timer);
        finish();
      };
      tx.onerror = () => {
        window.clearTimeout(timer);
        finish();
      };
      tx.onabort = () => {
        window.clearTimeout(timer);
        finish();
      };
    } catch {
      window.clearTimeout(timer);
      finish();
    }
  });
}

// Empty by design: only user-added songs exist in the chatroom music player
export const DEFAULT_ROOM_PLAYLIST: RoomPlaylistTrack[] = [];

const INITIAL_MUSIC_STATE: RoomMusicState = {
  currentTrackId: null,
  currentTrackUrl: null,
  trackId: null,
  audioUrl: null,
  title: 'No Song Selected',
  artist: 'Tap ADD to add your song',
  duration: 0,
  isPlaying: false,
  startedAt: 0,
  startedAtServerTime: 0,
  pausedAt: null,
  playbackPositionSec: 0,
  volume: 0.8,
  updatedByUid: 'system',
  updatedBy: 'system',
  activeControllerUid: null,
  activeControllerName: null,
  activeControllerRole: null,
  isLocalStream: false,
  changeNonce: 0,
  isLooping: true,
  isShuffle: false,
  playlist: [],
};

function readTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number' && isFinite(val)) return val;
  if (typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    try {
      return (val as { toMillis: () => number }).toMillis();
    } catch {
      return 0;
    }
  }
  if (typeof (val as { seconds?: number }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return 0;
}

function appendCacheBusterIfSafe(rawUrl: string, token: string | number): string {
  if (!rawUrl || !token) return rawUrl;
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  // Never mutate signed cloud URLs whose query signature would break on extra params
  if (/(?:[?&](?:Signature|X-Amz-Signature|GoogleAccessId|token|Expires)=)/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    parsed.searchParams.set('_cb', String(token));
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

function buildTrackIdentityKey(state: Pick<RoomMusicState, 'currentTrackId' | 'currentTrackUrl' | 'changeNonce'>): string {
  return `${state.currentTrackId || ''}|${state.currentTrackUrl || ''}|${state.changeNonce || 0}`;
}

function buildSyncAnchorKey(
  trackId: string | null | undefined,
  startTs: number,
  playbackPositionSec: number,
  changeNonce?: number
): string {
  return `${trackId || ''}:${startTs || 0}:${playbackPositionSec || 0}:${changeNonce || 0}`;
}

function parseFirestoreAudioUrl(
  rawUrl: string | null | undefined,
  fallbackRoomId: string | null | undefined,
  fallbackTrackId: string | null | undefined
): { targetRoomId: string; targetTrackId: string; ownerUid?: string } | null {
  if (!rawUrl) return null;
  if (rawUrl.startsWith('firestore-audio://')) {
    const parts = rawUrl.replace('firestore-audio://', '').split('/');
    const targetRoomId = parts[0] || fallbackRoomId || '';
    const targetTrackId = parts[1] || fallbackTrackId || '';
    if (!targetRoomId || !targetTrackId) return null;
    return { targetRoomId, targetTrackId };
  }
  if (rawUrl.startsWith('firestore-user-audio://')) {
    const parts = rawUrl.replace('firestore-user-audio://', '').split('/');
    const ownerUid = parts[0] || '';
    const targetTrackId = parts[1] || fallbackTrackId || '';
    if (!ownerUid || !targetTrackId) return null;
    return { targetRoomId: '', targetTrackId, ownerUid };
  }
  return null;
}

function isLocalSharedTrack(track: Pick<RoomPlaylistTrack, 'url' | 'isLocalFile'>): boolean {
  return Boolean(
    track.isLocalFile ||
      track.url.startsWith('blob:') ||
      track.url.startsWith('firestore-audio://') ||
      track.url.startsWith('firestore-user-audio://')
  );
}

function resolveBroadcastUrlForRoom(
  roomId: string | null | undefined,
  track: Pick<RoomPlaylistTrack, 'id' | 'url' | 'isLocalFile'>
): string {
  if (roomId && isLocalSharedTrack(track)) {
    return `firestore-audio://${roomId}/${track.id}`;
  }
  return track.url;
}

// Recursively remove undefined fields while preserving null, arrays, and Firestore FieldValues (e.g. serverTimestamp())
function stripUndefinedDeep<T>(value: T): T {
  if (value === undefined || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = stripUndefinedDeep(v);
    }
  }
  return out as T;
}

// In-memory cache of local/reconstructed blob URLs, raw ArrayBuffers, decoded AudioBuffers, & File refs per trackId
const localTrackBlobCache = new Map<string, string>();
const localTrackArrayBufferCache = new Map<string, ArrayBuffer>();
const localTrackMimeCache = new Map<string, string>();
const localTrackFileCache = new Map<string, File>();
const localTrackDecodedBufferCache = new Map<string, AudioBuffer>();
// Room-scoped & user-scoped upload tracking (`${roomId}:${trackId}` / `user:${uid}:${trackId}`)
const uploadedTrackIds = new Set<string>();
const inFlightTrackUploads = new Set<string>();
const inFlightTrackDownloads = new Map<string, Promise<string | null>>();
const failedDownloadCooldownMap = new Map<string, number>();

// Tiny valid 44-byte silent PCM WAV data URI used to gesture-prime <audio> elements on mobile browsers
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return window.btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Explicit audio extensions with application/octet-stream (NO generic audio/*, NO audio/*-only MIME list, NO capture)
// so Android Chrome opens the direct Files picker with multi-select instead of the "Choose an action" Voice Recorder popup.
export const AUDIO_FILE_ACCEPT = 'application/octet-stream,.mp3,.m4a,.wav,.aac,.ogg';

const AUDIO_FILE_EXTENSION_REGEX =
  /\.(mp3|m4a|wav|ogg|aac|opus|flac|webm|wma|mp4|3gp|amr|mid|midi)$/i;

const NON_AUDIO_EXTENSION_REGEX =
  /\.(jpg|jpeg|png|gif|webp|bmp|svg|pdf|txt|doc|docx|xls|xlsx|ppt|pptx|zip|rar|7z|apk|exe|html|css|js|json|xml|csv)$/i;

export function isValidAudioFile(file: File): boolean {
  if (!file || file.size <= 0) return false;
  const mime = (file.type || '').trim().toLowerCase();
  if (mime.startsWith('audio/')) {
    return true;
  }
  const name = (file.name || '').trim();
  if (AUDIO_FILE_EXTENSION_REGEX.test(name)) {
    return true;
  }
  if (NON_AUDIO_EXTENSION_REGEX.test(name)) {
    return false;
  }
  // Android multi-select content:// URIs for audio files often report empty type,
  // application/octet-stream, or video/mp4 (for .m4a/.aac containers) without a file extension
  if (
    mime === '' ||
    mime === 'application/octet-stream' ||
    mime === 'video/mp4' ||
    mime === 'video/webm' ||
    mime === 'video/3gpp' ||
    mime === 'video/ogg'
  ) {
    return true;
  }
  return false;
}

export function inferAudioMimeType(file: File): string {
  const mime = (file.type || '').trim();
  if (mime.toLowerCase().startsWith('audio/')) {
    return mime;
  }
  const lowerName = (file.name || '').trim().toLowerCase();
  if (lowerName.endsWith('.m4a')) return 'audio/mp4';
  if (lowerName.endsWith('.wav')) return 'audio/wav';
  if (lowerName.endsWith('.ogg')) return 'audio/ogg';
  if (lowerName.endsWith('.aac')) return 'audio/aac';
  if (lowerName.endsWith('.opus')) return 'audio/opus';
  if (lowerName.endsWith('.flac')) return 'audio/flac';
  if (lowerName.endsWith('.webm')) return 'audio/webm';
  return 'audio/mpeg';
}

const MAX_FIRESTORE_AUDIO_BYTES = 14 * 1024 * 1024;
const inFlightBlobUploads = new Map<string, Promise<boolean>>();

async function writeChunkWithRetry(
  chunkDocRef: ReturnType<typeof doc>,
  payload: Record<string, unknown>,
  maxAttempts: number = 4
): Promise<void> {
  let lastErr: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await setDoc(chunkDocRef, payload);
      return;
    } catch (err) {
      lastErr = err;
      if (isFirestoreFatalAssertionError(err)) {
        throw err;
      }
      if (attempt < maxAttempts) {
        const delayMs = 350 * Math.pow(2, attempt - 1);
        await new Promise((r) => window.setTimeout(r, delayMs));
      }
    }
  }
  throw lastErr;
}

async function uploadAudioBufferToFirestoreBlobs(
  scopeType: 'rooms' | 'users',
  scopeId: string,
  trackId: string,
  buffer: ArrayBuffer,
  mimeType: string,
  onProgress?: (percent: number) => void
): Promise<boolean> {
  if (!scopeId || !trackId || !buffer || buffer.byteLength === 0) return false;
  if (buffer.byteLength > MAX_FIRESTORE_AUDIO_BYTES) {
    return false;
  }

  const uploadKey = `${scopeType}:${scopeId}:${trackId}`;
  const existingUpload = inFlightBlobUploads.get(uploadKey);
  if (existingUpload) {
    return existingUpload;
  }

  const uploadTask = (async (): Promise<boolean> => {
    try {
      localTrackArrayBufferCache.set(trackId, buffer);
      localTrackMimeCache.set(trackId, mimeType);
      const base64Full = arrayBufferToBase64(buffer);
      // 240KB base64 chunks (~180KB raw) upload reliably sequentially over Firestore long-polling
      // without overflowing Firestore's internal writePipeline queue.
      const CHUNK_CHAR_SIZE = 240000;
      const totalChunks = Math.ceil(base64Full.length / CHUNK_CHAR_SIZE);
      const metaDocRef = doc(db, scopeType, scopeId, 'music_blobs', trackId);

      await setDoc(
        metaDocRef,
        {
          trackId,
          status: 'uploading',
          totalChunks,
          uploadedChunks: 0,
          mimeType,
          startedAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(() => {});

      onProgress?.(2);

      let completedChunks = 0;
      for (let sub = 0; sub < totalChunks; sub++) {
        const slice = base64Full.slice(
          sub * CHUNK_CHAR_SIZE,
          (sub + 1) * CHUNK_CHAR_SIZE
        );
        const chunkDocRef = doc(
          db,
          scopeType,
          scopeId,
          'music_blobs',
          trackId,
          'chunks',
          String(sub).padStart(4, '0')
        );
        await writeChunkWithRetry(chunkDocRef, {
          index: sub,
          totalChunks,
          mimeType,
          data: slice,
          createdAt: serverTimestamp(),
        });
        completedChunks++;
        onProgress?.(Math.min(99, Math.round((completedChunks / totalChunks) * 100)));
        if (sub + 1 < totalChunks) {
          await new Promise((r) => window.setTimeout(r, 20));
        }
      }

      await setDoc(
        metaDocRef,
        {
          trackId,
          status: 'ready',
          totalChunks,
          uploadedChunks: totalChunks,
          mimeType,
          readyAt: Date.now(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      onProgress?.(100);
      return true;
    } catch (err) {
      console.error(`[useRoomMusic] Failed to upload audio chunks to ${scopeType}/${scopeId}:`, err);
      return false;
    } finally {
      inFlightBlobUploads.delete(uploadKey);
    }
  })();

  inFlightBlobUploads.set(uploadKey, uploadTask);
  return uploadTask;
}

async function resolveFirestoreAudioFromCollection(
  scopeType: 'rooms' | 'users',
  scopeId: string,
  trackId: string,
  forceBypassCooldown: boolean = false
): Promise<string | null> {
  const cached = localTrackBlobCache.get(trackId);
  if (cached) return cached;

  const cacheKey = `${scopeType}:${scopeId}:${trackId}`;
  const now = Date.now();
  if (!forceBypassCooldown) {
    const cooldownUntil = failedDownloadCooldownMap.get(cacheKey) || 0;
    if (now < cooldownUntil) {
      return null;
    }
  }

  const existingPromise = inFlightTrackDownloads.get(cacheKey);
  if (existingPromise) return existingPromise;

  const downloadPromise = (async (): Promise<string | null> => {
    try {
      // Check lightweight metadata doc first so listeners don't download partial chunks mid-upload
      try {
        const metaSnap = await getDoc(doc(db, scopeType, scopeId, 'music_blobs', trackId));
        if (metaSnap.exists()) {
          const metaData = metaSnap.data() as { status?: string; startedAtMs?: number };
          const uploadAgeMs = metaData?.startedAtMs ? Date.now() - Number(metaData.startedAtMs) : 0;
          if (metaData?.status === 'uploading' && uploadAgeMs >= 0 && uploadAgeMs < 25000) {
            failedDownloadCooldownMap.set(cacheKey, Date.now() + 450);
            return null;
          }
        }
      } catch {
        // Legacy tracks may not have a metadata doc -> fall through to chunks collection
      }

      const chunksRef = collection(
        db,
        scopeType,
        scopeId,
        'music_blobs',
        trackId,
        'chunks'
      );
      const snap = await getDocs(chunksRef);
      if (snap.empty) {
        failedDownloadCooldownMap.set(cacheKey, Date.now() + 550);
        return null;
      }

      const sortedDocs = snap.docs
        .map((d) => d.data() as { index: number; totalChunks: number; mimeType?: string; data: string })
        .filter((d) => typeof d?.data === 'string' && d.data.length > 0)
        .sort((a, b) => Number(a.index || 0) - Number(b.index || 0));

      if (sortedDocs.length === 0) {
        failedDownloadCooldownMap.set(cacheKey, Date.now() + 550);
        return null;
      }

      const expectedTotal = Number(sortedDocs[0]?.totalChunks || sortedDocs.length);
      if (sortedDocs.length < expectedTotal) {
        failedDownloadCooldownMap.set(cacheKey, Date.now() + 600);
        return null;
      }

      const mimeType = sortedDocs[0]?.mimeType || 'audio/mpeg';
      const byteArrays: Uint8Array[] = sortedDocs.map((item) =>
        base64ToUint8Array(item.data)
      );
      let totalByteLen = 0;
      for (const arr of byteArrays) {
        totalByteLen += arr.byteLength;
      }
      const combinedBytes = new Uint8Array(totalByteLen);
      let writeOffset = 0;
      for (const arr of byteArrays) {
        combinedBytes.set(arr, writeOffset);
        writeOffset += arr.byteLength;
      }
      localTrackArrayBufferCache.set(trackId, combinedBytes.buffer);
      localTrackMimeCache.set(trackId, mimeType);

      const blob = new Blob([combinedBytes], { type: mimeType });
      const objectUrl = URL.createObjectURL(blob);
      localTrackBlobCache.set(trackId, objectUrl);
      failedDownloadCooldownMap.delete(cacheKey);
      return objectUrl;
    } catch (err) {
      console.warn('[useRoomMusic] Error reconstructing room audio track:', err);
      failedDownloadCooldownMap.set(cacheKey, Date.now() + 700);
      return null;
    } finally {
      inFlightTrackDownloads.delete(cacheKey);
    }
  })();

  inFlightTrackDownloads.set(cacheKey, downloadPromise);
  return downloadPromise;
}

async function resolveFirestoreAudioTrackUrl(
  roomId: string,
  trackId: string,
  forceBypassCooldown: boolean = false
): Promise<string | null> {
  return resolveFirestoreAudioFromCollection('rooms', roomId, trackId, forceBypassCooldown);
}

interface UseRoomMusicOptions {
  roomId: string | null | undefined;
  currentUserId: string;
  currentUserName?: string;
  currentUserAvatar?: string;
  userRole?: 'host' | 'admin' | 'listener';
  canControlMusic: boolean;
  isSpeakerMuted?: boolean;
  activeRoomMemberIds?: string[];
  hasLoadedRoomMembers?: boolean;
  onLockBlocked?: (message: string) => void;
}

export interface UseRoomMusicReturn {
  musicState: RoomMusicState;
  currentTimeSec: number;
  durationSec: number;
  localVolume: number;
  isAutoplayBlocked: boolean;
  isSyncingAudio: boolean;
  uploadProgress: number | null;
  canControlMusic: boolean;
  canStopRoomMusic: boolean;
  isHostRole: boolean;
  myPlaylist: RoomPlaylistTrack[];
  isLockedByOther: boolean;
  activeControllerLabel: string | null;
  lockNotice: string | null;
  bindAudioElement: (el: HTMLAudioElement | null) => void;
  unlockAutoplay: () => void;
  setLocalVolume: (val: number) => void;
  playPause: () => Promise<void>;
  stopAndCloseMusic: () => Promise<void>;
  seekTo: (positionSec: number) => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  selectTrack: (track: RoomPlaylistTrack) => Promise<void>;
  toggleLoop: () => Promise<void>;
  toggleShuffle: () => Promise<void>;
  addTrackToPlaylist: (track: Omit<RoomPlaylistTrack, 'id'>, playImmediately?: boolean) => Promise<void>;
  addMultipleTracksToPlaylist: (
    tracks: Array<Omit<RoomPlaylistTrack, 'id'>>,
    playFirstImmediately?: boolean
  ) => Promise<void>;
  addLocalFilesToPlaylist: (
    files: FileList | File[],
    playFirstImmediately?: boolean
  ) => Promise<number>;
  removeTrackFromPlaylist: (trackId: string) => Promise<void>;
  reorderPlaylistTrack: (fromIndex: number, toIndex: number) => Promise<void>;
}

/**
 * Real-time Synchronized Room Music Hook (`rooms/{roomId}` -> `musicState`).
 *
 * - Playlist starts completely empty: ONLY songs added by room users are loaded & played.
 * - Both direct URL songs AND phone-uploaded local files (`firestore-audio://`) play
 *   synchronously across EVERY user in the chatroom (host, seated speakers, and audience listeners)
 *   without routing through WebRTC mic streams so voice chat stays crystal clear and echo-free.
 */
export function useRoomMusic({
  roomId,
  currentUserId,
  currentUserName = 'Room DJ',
  currentUserAvatar = '',
  userRole = 'admin',
  canControlMusic,
  isSpeakerMuted = false,
  activeRoomMemberIds,
  hasLoadedRoomMembers = false,
  onLockBlocked,
}: UseRoomMusicOptions): UseRoomMusicReturn {
  const [musicState, setMusicState] = useState<RoomMusicState>(INITIAL_MUSIC_STATE);
  const [myPlaylist, setMyPlaylist] = useState<RoomPlaylistTrack[]>(() =>
    loadPrivateUserPlaylist(currentUserId)
  );
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [durationSec, setDurationSec] = useState<number>(0);
  const [localVolume, setLocalVolumeState] = useState<number>(0.8);
  const [isAutoplayBlocked, setIsAutoplayBlocked] = useState<boolean>(false);
  const [isSyncingAudio, setIsSyncingAudio] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [lockNotice, setLockNotice] = useState<string | null>(null);

  // Dual audio elements:
  // - blobAudioRef: same-origin blob: URLs played directly via native DOM audio
  // - urlAudioRef: external https:// audio links played directly (zero CORS tainting)
  const blobAudioRef = useRef<HTMLAudioElement | null>(null);
  const urlAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeLoadedSrcRef = useRef<string>('');
  const activeLoadedTrackKeyRef = useRef<string>('');
  const inFlightLoadTrackKeyRef = useRef<string>('');
  const isPlayAttemptInFlightRef = useRef<boolean>(false);
  const lastGestureAttemptAtRef = useRef<number>(0);
  const loadGenerationRef = useRef<number>(0);
  const isPrimedRef = useRef<boolean>(false);
  const lastBlobReadyAtRef = useRef<number>(0);
  const musicStateRef = useRef<RoomMusicState>(INITIAL_MUSIC_STATE);
  const myPlaylistRef = useRef<RoomPlaylistTrack[]>(myPlaylist);
  const canControlRef = useRef<boolean>(canControlMusic);
  const activeRoomMemberIdsRef = useRef<string[]>(activeRoomMemberIds || []);
  const controllerSeenInRoomRef = useRef<string | null>(null);
  const isSeekingLocallyRef = useRef<boolean>(false);
  const isSpeakerMutedRef = useRef<boolean>(isSpeakerMuted);
  const localVolumeRef = useRef<number>(localVolume);
  const lockNoticeTimerRef = useRef<number | null>(null);
  const volumeSyncTimerRef = useRef<number | null>(null);
  // Web Audio API AudioBufferSourceNode fallback for Admin / Seated Users / Listeners when
  // mobile/desktop browsers block remote <audio>.play() while AudioContext is already unlocked.
  const webAudioFallbackRef = useRef<{
    trackKey: string;
    trackId: string;
    ctx: AudioContext;
    source: AudioBufferSourceNode;
    gain: GainNode;
    duration: number;
    startedAtCtxTime: number;
    startOffsetSec: number;
    isLooping: boolean;
  } | null>(null);
  // Clock-skew-proof local anchor so Phone A & Phone B with different system clocks stay perfectly synced
  const localSyncAnchorRef = useRef<{
    anchorKey: string;
    basePosSec: number;
    anchoredAtLocalMs: number;
  } | null>(null);

  const isHostRole = userRole === 'host';
  canControlRef.current = canControlMusic;
  activeRoomMemberIdsRef.current = activeRoomMemberIds || [];

  // Reload & cloud-sync the current user's permanent private playlist so songs added once
  // stay available in EVERY chatroom where they are Host or Admin (even newly appointed Admin).
  useEffect(() => {
    const localLoaded = loadPrivateUserPlaylist(currentUserId);
    myPlaylistRef.current = localLoaded;
    setMyPlaylist(localLoaded);
    if (!currentUserId) return;

    let cancelled = false;
    loadPrivateUserCloudPlaylist(currentUserId).then((cloudLoaded) => {
      if (cancelled || cloudLoaded.length === 0) return;
      const merged = mergeUserPlaylists(myPlaylistRef.current, cloudLoaded, currentUserId);
      if (merged.length !== myPlaylistRef.current.length) {
        myPlaylistRef.current = merged;
        setMyPlaylist(merged);
        savePrivateUserPlaylist(currentUserId, merged);
        setMusicState((prev) => ({ ...prev, playlist: merged }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentUserId]);

  const updateMyPrivatePlaylist = useCallback(
    (nextList: RoomPlaylistTrack[]) => {
      const tagged = nextList.map((t) => ({ ...t, addedByUid: currentUserId }));
      myPlaylistRef.current = tagged;
      setMyPlaylist(tagged);
      savePrivateUserPlaylist(currentUserId, tagged);
      savePrivateUserCloudPlaylist(currentUserId, tagged).catch(() => {});
    },
    [currentUserId]
  );

  useEffect(() => {
    musicStateRef.current = musicState;
  }, [musicState]);

  useEffect(() => {
    myPlaylistRef.current = myPlaylist;
  }, [myPlaylist]);

  useEffect(() => {
    canControlRef.current = canControlMusic;
  }, [canControlMusic]);

  useEffect(() => {
    isSpeakerMutedRef.current = isSpeakerMuted;
  }, [isSpeakerMuted]);

  useEffect(() => {
    localVolumeRef.current = localVolume;
  }, [localVolume]);

  const showLockWarning = useCallback(
    (msg: string) => {
      setLockNotice(msg);
      if (lockNoticeTimerRef.current) {
        window.clearTimeout(lockNoticeTimerRef.current);
      }
      lockNoticeTimerRef.current = window.setTimeout(() => {
        setLockNotice(null);
      }, 3800);
      onLockBlocked?.(msg);
    },
    [onLockBlocked]
  );

  const isControllerStillInRoom = useCallback(
    (controllerUid: string | null | undefined): boolean => {
      if (!controllerUid) return false;
      if (!activeRoomMemberIds || activeRoomMemberIds.length === 0) return true;
      return activeRoomMemberIds.includes(controllerUid);
    },
    [activeRoomMemberIds]
  );

  const sendMusicActionMessage = useCallback(
    async (text: string) => {
      if (!roomId || !currentUserId) return;
      try {
        await addDoc(collection(db, 'rooms', roomId, 'messages'), {
          userId: currentUserId,
          userName: currentUserName || 'User',
          userAvatar: currentUserAvatar || '',
          type: 'action',
          text,
          createdTimeMs: Date.now(),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });
      } catch (err) {
        console.warn('[useRoomMusic] Failed to send music action message:', err);
      }
    },
    [roomId, currentUserId, currentUserName, currentUserAvatar]
  );

  // Strict Host Priority Rules:
  // 1) When Host is playing or has active control, NO Admin can stop or play music until Host explicitly taps X.
  // 2) When an Admin is playing, the Host is NEVER locked (Host can stop or override with their own song anytime),
  //    while OTHER Admins are locked until the playing Admin or Host stops the music.
  const isLockedByOther = Boolean(
    musicState.activeControllerUid &&
      musicState.activeControllerUid !== currentUserId &&
      isControllerStillInRoom(musicState.activeControllerUid) &&
      (musicState.activeControllerRole === 'host' ||
        (!isHostRole && musicState.isPlaying))
  );

  const canStopRoomMusic = Boolean(
    canControlMusic &&
      (!musicState.activeControllerUid ||
        musicState.activeControllerUid === currentUserId ||
        isHostRole ||
        !isControllerStillInRoom(musicState.activeControllerUid))
  );

  const activeControllerLabel = musicState.activeControllerUid
    ? `${musicState.activeControllerRole === 'host' ? 'Host' : 'Admin'}: ${
        musicState.activeControllerName || 'DJ'
      }`
    : null;

  const checkCanTakeControl = useCallback((): boolean => {
    if (!canControlRef.current) {
      showLockWarning('Sirf Room Host ya Admin chatroom me music play kar sakte hain.');
      return false;
    }
    const current = musicStateRef.current;
    const hasOtherActiveController =
      Boolean(current.activeControllerUid) &&
      current.activeControllerUid !== currentUserId &&
      isControllerStillInRoom(current.activeControllerUid);

    if (hasOtherActiveController) {
      // If Host holds active music control (playing or paused before X), NO Admin can take over or stop it
      if (current.activeControllerRole === 'host') {
        const hostName = current.activeControllerName || 'Host';
        showLockWarning(
          `Host (${hostName}) abhi music play kar raha hai. Jab Host music X (band) karega tabhi Admin apna song play kar sakega!`
        );
        return false;
      }

      // If an Admin is playing: Host CAN override or stop anytime, but another Admin cannot interrupt
      if (!isHostRole && current.isPlaying) {
        const adminName = current.activeControllerName || 'Admin';
        showLockWarning(
          `Admin (${adminName}) abhi music play kar raha hai. Unke band karne ke baad aap apna song play kar sakte hain!`
        );
        return false;
      }
    }
    return true;
  }, [currentUserId, isHostRole, isControllerStillInRoom, showLockWarning]);

  const computeSyncedPositionSec = useCallback((state: RoomMusicState, trackDuration: number): number => {
    const safeDuration = Math.max(1, trackDuration || state.duration || 300);
    const startTs = state.startedAtServerTime || state.startedAt || 0;
    if (!state.isPlaying || !startTs || startTs <= 0) {
      return Math.min(safeDuration, Math.max(0, state.playbackPositionSec || 0));
    }

    const anchorKey = buildSyncAnchorKey(
      state.currentTrackId,
      startTs,
      state.playbackPositionSec || 0,
      state.changeNonce
    );
    const anchor = localSyncAnchorRef.current;
    if (anchor && anchor.anchorKey === anchorKey) {
      const localElapsedSec = Math.max(0, (Date.now() - anchor.anchoredAtLocalMs) / 1000);
      const pos = anchor.basePosSec + localElapsedSec;
      return state.isLooping ? pos % safeDuration : Math.min(Math.max(0, safeDuration - 1), pos);
    }

    const rawElapsedSec = (Date.now() - startTs) / 1000;
    // Guard against phone clock skew causing an immediate jump past the end of the song
    const elapsedSec =
      rawElapsedSec < 0 || rawElapsedSec > safeDuration
        ? 0
        : rawElapsedSec;
    const rawPos = (state.playbackPositionSec || 0) + elapsedSec;
    return state.isLooping ? rawPos % safeDuration : Math.min(Math.max(0, safeDuration - 1), rawPos);
  }, []);

  const syncMusicStateToFirestore = useCallback(
    async (nextState: RoomMusicState, throwOnError: boolean = false) => {
      const now = Date.now();
      const effectiveStartTs = nextState.startedAtServerTime || nextState.startedAt || now;
      const effectiveNonce =
        typeof nextState.changeNonce === 'number' && nextState.changeNonce > 0
          ? nextState.changeNonce
          : now;
      // Never broadcast a user's full private playlist array to Firestore so another Admin or Host
      // can NEVER see someone else's added songs. Only broadcast the single currently active track!
      const activeBroadcastTrack: RoomPlaylistTrack[] =
        nextState.currentTrackId && nextState.currentTrackUrl
          ? [
              stripUndefinedDeep({
                id: nextState.currentTrackId,
                title: nextState.title || 'Room Music',
                artist: nextState.artist || 'My Phone Music',
                url: nextState.currentTrackUrl,
                duration: nextState.duration || 240,
                isLocalFile: Boolean(nextState.isLocalStream),
                addedByUid: nextState.activeControllerUid || currentUserId,
              }),
            ]
          : [];

      const localState: RoomMusicState = stripUndefinedDeep({
        ...nextState,
        trackId: nextState.currentTrackId ?? null,
        audioUrl: nextState.currentTrackUrl ?? null,
        startedAt: effectiveStartTs,
        startedAtServerTime: effectiveStartTs,
        pausedAt: nextState.isPlaying ? null : (nextState.pausedAt ?? now),
        updatedBy: nextState.updatedByUid || currentUserId,
        changeNonce: effectiveNonce,
        volume: typeof nextState.volume === 'number' ? nextState.volume : localVolumeRef.current,
        playlist: myPlaylistRef.current,
      });

      const firestorePayload: RoomMusicState = stripUndefinedDeep({
        ...localState,
        playlist: activeBroadcastTrack,
      });

      if (localState.isPlaying && localState.currentTrackId) {
        localSyncAnchorRef.current = {
          anchorKey: buildSyncAnchorKey(
            localState.currentTrackId,
            effectiveStartTs,
            localState.playbackPositionSec || 0,
            effectiveNonce
          ),
          basePosSec: Math.max(0, localState.playbackPositionSec || 0),
          anchoredAtLocalMs: Date.now(),
        };
      } else {
        localSyncAnchorRef.current = null;
      }
      setMusicState(localState);
      musicStateRef.current = localState;
      if (!roomId) return;
      try {
        await setDoc(
          doc(db, 'rooms', roomId),
          {
            musicState: firestorePayload,
            musicStartedAtServer: firestorePayload.isPlaying ? serverTimestamp() : null,
            musicUpdatedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        console.error('[useRoomMusic] Failed to update musicState in Firestore:', err);
        if (throwOnError) {
          throw err;
        }
      }
    },
    [roomId, currentUserId]
  );

  /**
   * Callback ref retained for API compatibility; playback always uses the single persistent
   * `#chatzo-room-music-public-audio` element owned by `useRoomMusic` so modal state changes
   * never unmount or replace the active audio element.
   */
  const bindAudioElement = useCallback((el: HTMLAudioElement | null) => {
    if (el && !urlAudioRef.current) {
      el.style.position = 'fixed';
      el.style.top = '-9999px';
      el.style.left = '-9999px';
      el.style.width = '1px';
      el.style.height = '1px';
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
      el.controls = false;
      (el as any).playsInline = true;
      urlAudioRef.current = el;
      if (!audioRef.current) audioRef.current = el;
    }
  }, []);

  /**
   * Selects the clean native persistent audio element for `playableUrl`.
   * Both `blob:` phone tracks and `http(s):` links play directly via native DOM `<audio>`
   * without `createMediaElementSource` so sound is never silenced on Chrome/Android/iOS.
   */
  const selectAudioElementForUrl = useCallback((playableUrl: string): HTMLAudioElement | null => {
    const isBlob = playableUrl.startsWith('blob:');
    const target = isBlob ? blobAudioRef.current : urlAudioRef.current;
    const other = isBlob ? urlAudioRef.current : blobAudioRef.current;

    if (other && other !== target && !other.paused) {
      try {
        other.pause();
      } catch {}
    }

    if (target) {
      audioRef.current = target;
      const effectiveMuted = Boolean(isSpeakerMutedRef.current);
      const effectiveVol = Math.max(0, Math.min(1, localVolumeRef.current));
      target.muted = effectiveMuted;
      target.volume = effectiveMuted ? 0 : effectiveVol;
      voiceAudioMixer.syncLocalRoomMusicOutput(
        target,
        effectiveVol,
        effectiveMuted
      );
    }

    return target;
  }, []);

  const stopWebAudioFallback = useCallback(() => {
    const active = webAudioFallbackRef.current;
    if (!active) return;
    webAudioFallbackRef.current = null;
    try {
      active.source.onended = null;
      active.source.stop();
    } catch {}
    try {
      active.source.disconnect();
      active.gain.disconnect();
    } catch {}
  }, []);

  const syncWebAudioFallbackGain = useCallback((vol: number, muted: boolean) => {
    const active = webAudioFallbackRef.current;
    if (!active) return;
    try {
      const targetGain = muted ? 0 : Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.8));
      active.gain.gain.setValueAtTime(targetGain, active.ctx.currentTime);
    } catch {}
  }, []);

  const startWebAudioFallback = useCallback(
    async (trackId: string, trackKey: string, fallbackPosSec?: number): Promise<boolean> => {
      try {
        const ctx = voiceAudioMixer.initAudioSession();
        if (!ctx) return false;
        if (ctx.state === 'suspended') {
          try {
            await ctx.resume();
          } catch {}
        }
        if (ctx.state !== 'running') return false;

        // Protect against OOM crashes on long/large audio files (1h-2h MP3s expand to 2+ GB uncompressed float PCM)
        const fileRef = localTrackFileCache.get(trackId);
        if (fileRef && fileRef.size > 15 * 1024 * 1024) {
          return false;
        }
        if (musicStateRef.current.duration > 600) {
          return false;
        }

        let audioBuffer = localTrackDecodedBufferCache.get(trackId) || null;
        if (!audioBuffer) {
          let rawBuf = localTrackArrayBufferCache.get(trackId) || null;
          if (rawBuf && rawBuf.byteLength > 15 * 1024 * 1024) {
            return false;
          }
          if (!rawBuf) {
            const blobUrl = localTrackBlobCache.get(trackId);
            if (blobUrl) {
              try {
                const resp = await fetch(blobUrl);
                rawBuf = await resp.arrayBuffer();
                localTrackArrayBufferCache.set(trackId, rawBuf);
              } catch {}
            }
          }
          if (!rawBuf || rawBuf.byteLength > 15 * 1024 * 1024) return false;
          // decodeAudioData detaches the passed ArrayBuffer, so always pass a copy
          audioBuffer = await ctx.decodeAudioData(rawBuf.slice(0));
          localTrackDecodedBufferCache.set(trackId, audioBuffer);
        }

        const latest = musicStateRef.current;
        if (!latest.isPlaying || buildTrackIdentityKey(latest) !== trackKey) {
          return false;
        }

        // Stop any native <audio> playback and any previous Web Audio node so audio NEVER doubles
        stopWebAudioFallback();
        [blobAudioRef.current, urlAudioRef.current].forEach((el) => {
          if (el && !el.paused) {
            try {
              el.pause();
            } catch {}
          }
        });

        const dur = audioBuffer.duration > 0 ? audioBuffer.duration : latest.duration || 240;
        const computedSec =
          typeof fallbackPosSec === 'number' && isFinite(fallbackPosSec)
            ? fallbackPosSec
            : computeSyncedPositionSec(latest, dur);
        const safeOffset = latest.isLooping
          ? ((computedSec % dur) + dur) % dur
          : Math.max(0, Math.min(Math.max(0, dur - 0.25), computedSec));

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.loop = Boolean(latest.isLooping);

        const gain = ctx.createGain();
        const mutedNow = Boolean(isSpeakerMutedRef.current);
        const volNow = Math.max(0, Math.min(1, localVolumeRef.current));
        gain.gain.setValueAtTime(mutedNow ? 0 : volNow, ctx.currentTime);

        source.connect(gain);
        gain.connect(ctx.destination);
        source.start(0, safeOffset);

        const startedAtCtxTime = ctx.currentTime;
        webAudioFallbackRef.current = {
          trackKey,
          trackId,
          ctx,
          source,
          gain,
          duration: dur,
          startedAtCtxTime,
          startOffsetSec: safeOffset,
          isLooping: Boolean(latest.isLooping),
        };

        source.onended = () => {
          if (webAudioFallbackRef.current?.source === source) {
            webAudioFallbackRef.current = null;
          }
        };

        setDurationSec(Math.round(dur));
        setCurrentTimeSec(safeOffset);
        setIsAutoplayBlocked(false);
        setIsSyncingAudio(false);
        return true;
      } catch (err) {
        console.warn('[useRoomMusic] Web Audio fallback playback note:', err);
        return false;
      }
    },
    [computeSyncedPositionSec, stopWebAudioFallback]
  );

  const attemptPlayAudioElement = useCallback(
    async (el: HTMLAudioElement, targetPosSec?: number): Promise<boolean> => {
      if (isPlayAttemptInFlightRef.current) {
        return !el.paused || Boolean(webAudioFallbackRef.current);
      }
      isPlayAttemptInFlightRef.current = true;
      try {
        const effectiveMuted = Boolean(isSpeakerMutedRef.current);
        const effectiveVol = Math.max(0, Math.min(1, localVolumeRef.current));
        el.muted = effectiveMuted;
        el.volume = effectiveMuted ? 0 : effectiveVol;
        voiceAudioMixer.syncLocalRoomMusicOutput(el, effectiveVol, effectiveMuted);

        if (
          typeof targetPosSec === 'number' &&
          isFinite(targetPosSec) &&
          el.readyState >= 1 &&
          Math.abs((el.currentTime || 0) - targetPosSec) > 1.8
        ) {
          try {
            el.currentTime = targetPosSec;
          } catch {}
        }

        try {
          await el.play();
          // Native <audio> is now playing cleanly -> ensure Web Audio fallback is stopped (zero echo/double audio)
          stopWebAudioFallback();
          const stillMuted = Boolean(isSpeakerMutedRef.current);
          const curVol = Math.max(0, Math.min(1, localVolumeRef.current));
          el.muted = stillMuted;
          el.volume = stillMuted ? 0 : curVol;
          setIsAutoplayBlocked(false);
          return true;
        } catch (err: any) {
          const errName = String(err?.name || '');
          if (errName === 'AbortError') {
            return false;
          }
          // Native <audio>.play() was blocked by autoplay policy on Admin/Seated/Listener ->
          // seamlessly play via the already-unlocked Web Audio AudioContext so listeners hear music immediately!
          const latest = musicStateRef.current;
          if (latest.isPlaying && latest.currentTrackId) {
            const expectedKey = buildTrackIdentityKey(latest);
            const fallbackOk = await startWebAudioFallback(
              latest.currentTrackId,
              expectedKey,
              targetPosSec
            );
            if (fallbackOk) {
              return true;
            }
          }
          setIsAutoplayBlocked(true);
          return false;
        }
      } finally {
        isPlayAttemptInFlightRef.current = false;
      }
    },
    [startWebAudioFallback, stopWebAudioFallback]
  );

  // Initialize clean native <audio /> elements (NEVER attached to createMediaElementSource) and auto-recovery events
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    // Remove any legacy WebAudio-hijacked blob audio element from prior sessions so it is never reused
    try {
      const legacyBlobEl = document.getElementById('chatzo-room-music-blob-audio');
      if (legacyBlobEl && legacyBlobEl.parentNode) {
        legacyBlobEl.parentNode.removeChild(legacyBlobEl);
      }
    } catch {}

    const createHiddenAudio = (id: string): HTMLAudioElement => {
      let el = document.getElementById(id) as HTMLAudioElement | null;
      if (!el) {
        el = document.createElement('audio');
        el.id = id;
        el.style.position = 'fixed';
        el.style.top = '-9999px';
        el.style.left = '-9999px';
        el.style.width = '1px';
        el.style.height = '1px';
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        el.preload = 'auto';
        el.autoplay = false;
        el.controls = false;
        (el as any).playsInline = true;
        el.setAttribute('playsinline', 'true');
        el.setAttribute('webkit-playsinline', 'true');
        document.body.appendChild(el);
      }
      return el;
    };

    const blobAudio = createHiddenAudio('chatzo-room-music-native-blob-audio');
    const urlAudio = createHiddenAudio('chatzo-room-music-public-audio');
    blobAudioRef.current = blobAudio;
    urlAudioRef.current = urlAudio;
    audioRef.current = blobAudio;

    // Ensure WebRTC outgoing mic mix never carries music (zero mic echo & zero false DP blinking)
    voiceAudioMixer.setMusicMixGain(0, false);

    // Sync speaker mute/volume directly on both native elements
    voiceAudioMixer.syncLocalRoomMusicOutput(
      blobAudio,
      localVolumeRef.current,
      isSpeakerMutedRef.current
    );
    voiceAudioMixer.syncLocalRoomMusicOutput(
      urlAudio,
      localVolumeRef.current,
      isSpeakerMutedRef.current
    );

    const elements = [blobAudio, urlAudio];
    const pauseRecoverTimers = new WeakMap<HTMLAudioElement, number>();

    const makeLoadedMetadataHandler = (el: HTMLAudioElement) => () => {
      if (audioRef.current !== el) return;
      if (el.duration && isFinite(el.duration) && el.duration > 0) {
        setDurationSec(Math.round(el.duration));
      } else if (el.seekable && el.seekable.length > 0) {
        const seekEnd = el.seekable.end(el.seekable.length - 1);
        if (seekEnd && isFinite(seekEnd) && seekEnd > 0) {
          setDurationSec(Math.round(seekEnd));
        }
      }
      const state = musicStateRef.current;
      const syncedPos = computeSyncedPositionSec(
        state,
        el.duration && isFinite(el.duration) && el.duration > 0 ? el.duration : state.duration
      );
      try {
        if (Math.abs(el.currentTime - syncedPos) > 1.2) {
          el.currentTime = syncedPos;
        }
      } catch {}
      // Start playback immediately on first metadata frame so music plays in <1s
      if (state.isPlaying && el.paused && activeLoadedSrcRef.current) {
        attemptPlayAudioElement(el, syncedPos).catch(() => {});
      }
    };

    const makeCanPlayHandler = (el: HTMLAudioElement) => () => {
      if (audioRef.current !== el) return;
      const state = musicStateRef.current;
      if (state.isPlaying && el.paused && activeLoadedSrcRef.current) {
        const syncedPos = computeSyncedPositionSec(
          state,
          el.duration && isFinite(el.duration) ? el.duration : state.duration
        );
        attemptPlayAudioElement(el, syncedPos).catch(() => {});
      }
    };

    const makePauseRecoveryHandler = (el: HTMLAudioElement) => () => {
      if (audioRef.current !== el) return;
      // If Android/iOS OS AudioFocus paused the element while room music is still playing, recover automatically
      if (!musicStateRef.current.isPlaying || !activeLoadedSrcRef.current) return;
      const existing = pauseRecoverTimers.get(el);
      if (existing) window.clearTimeout(existing);
      const timer = window.setTimeout(() => {
        if (audioRef.current === el && musicStateRef.current.isPlaying && el.paused) {
          const syncedPos = computeSyncedPositionSec(
            musicStateRef.current,
            el.duration && isFinite(el.duration) ? el.duration : musicStateRef.current.duration
          );
          attemptPlayAudioElement(el, syncedPos).catch(() => {});
        }
      }, 180);
      pauseRecoverTimers.set(el, timer);
    };

    const makePlayingHandler = (el: HTMLAudioElement) => () => {
      if (audioRef.current !== el) return;
      const effectiveMuted = Boolean(isSpeakerMutedRef.current);
      const effectiveVol = Math.max(0, Math.min(1, localVolumeRef.current));
      el.muted = effectiveMuted;
      el.volume = effectiveMuted ? 0 : effectiveVol;
      setIsAutoplayBlocked(false);
      setIsSyncingAudio(false);
    };

    const makeTimeUpdateHandler = (el: HTMLAudioElement) => () => {
      if (audioRef.current !== el) return;
      if (!isSeekingLocallyRef.current) {
        setCurrentTimeSec(el.currentTime || 0);
      }
    };

    const makeEndedHandler = (el: HTMLAudioElement) => () => {
      if (audioRef.current !== el) return;
      const current = musicStateRef.current;
      const ownTracks = myPlaylistRef.current;

      const isSelfActiveController =
        current.activeControllerUid === currentUserId ||
        (!current.activeControllerUid && ownTracks.length > 0);

      if (canControlRef.current && isSelfActiveController && roomId && ownTracks.length > 0) {
        const now = Date.now();
        if (current.isLooping && ownTracks.length === 1) {
          const loopedState: RoomMusicState = {
            ...current,
            isPlaying: true,
            playbackPositionSec: 0,
            startedAt: now,
            startedAtServerTime: now,
            updatedByUid: currentUserId,
            playlist: ownTracks,
          };
          try {
            el.currentTime = 0;
            attemptPlayAudioElement(el, 0).catch(() => {});
          } catch {}
          syncMusicStateToFirestore(loopedState);
        } else {
          const currentIdx = ownTracks.findIndex(
            (t) => t.id === current.currentTrackId || t.url === current.currentTrackUrl
          );
          let nextIdx = 0;
          if (current.isShuffle && ownTracks.length > 1) {
            nextIdx = Math.floor(Math.random() * ownTracks.length);
            if (nextIdx === currentIdx) {
              nextIdx = (currentIdx + 1) % ownTracks.length;
            }
          } else {
            nextIdx = (currentIdx + 1) % ownTracks.length;
          }
          const nextItem = ownTracks[nextIdx] || ownTracks[0];
          const nextIsLocal = isLocalSharedTrack(nextItem);
          const nextBroadcastUrl = resolveBroadcastUrlForRoom(roomId, nextItem);
          const nextState: RoomMusicState = {
            ...current,
            currentTrackId: nextItem.id,
            currentTrackUrl: nextBroadcastUrl,
            trackId: nextItem.id,
            audioUrl: nextBroadcastUrl,
            title: nextItem.title,
            artist: nextItem.artist || 'My Phone Music',
            duration: nextItem.duration || 240,
            isPlaying: true,
            isLocalStream: nextIsLocal,
            playbackPositionSec: 0,
            startedAt: now,
            startedAtServerTime: now,
            pausedAt: null,
            changeNonce: now,
            updatedByUid: currentUserId,
            updatedBy: currentUserId,
            playlist: ownTracks,
          };
          syncMusicStateToFirestore(nextState);
        }
      } else if (current.isLooping) {
        try {
          el.currentTime = 0;
          attemptPlayAudioElement(el, 0).catch(() => {});
        } catch {}
      }
    };

    const makeErrorHandler = (el: HTMLAudioElement) => () => {
      if (audioRef.current !== el) return;
      const state = musicStateRef.current;
      if (!state.isPlaying || !activeLoadedSrcRef.current) return;
      const mediaErr = el.error;
      if (mediaErr) {
        if (mediaErr.code === MediaError.MEDIA_ERR_DECODE) {
          console.warn('[useRoomMusic] Audio decode error: file format or codec corrupted/unsupported on this device.');
        } else if (mediaErr.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
          console.warn('[useRoomMusic] Audio format not supported by device/browser codec.');
        }
      }
      if (state.currentTrackId && state.currentTrackUrl?.startsWith('firestore-audio://')) {
        localTrackBlobCache.delete(state.currentTrackId);
      }
      activeLoadedSrcRef.current = '';
      activeLoadedTrackKeyRef.current = '';
    };

    const cleanupFns: Array<() => void> = [];
    elements.forEach((el) => {
      const onMeta = makeLoadedMetadataHandler(el);
      const onCanPlay = makeCanPlayHandler(el);
      const onPause = makePauseRecoveryHandler(el);
      const onPlaying = makePlayingHandler(el);
      const onTime = makeTimeUpdateHandler(el);
      const onEnded = makeEndedHandler(el);
      const onError = makeErrorHandler(el);

      el.addEventListener('loadedmetadata', onMeta);
      el.addEventListener('durationchange', onMeta);
      el.addEventListener('canplay', onCanPlay);
      el.addEventListener('pause', onPause);
      el.addEventListener('stalled', onCanPlay);
      el.addEventListener('playing', onPlaying);
      el.addEventListener('timeupdate', onTime);
      el.addEventListener('ended', onEnded);
      el.addEventListener('error', onError);

      cleanupFns.push(() => {
        const t = pauseRecoverTimers.get(el);
        if (t) window.clearTimeout(t);
        el.removeEventListener('loadedmetadata', onMeta);
        el.removeEventListener('durationchange', onMeta);
        el.removeEventListener('canplay', onCanPlay);
        el.removeEventListener('pause', onPause);
        el.removeEventListener('stalled', onCanPlay);
        el.removeEventListener('playing', onPlaying);
        el.removeEventListener('timeupdate', onTime);
        el.removeEventListener('ended', onEnded);
        el.removeEventListener('error', onError);
      });
    });

    // Listen to mobile audio route resume events dispatched by voiceAudioMixer whenever mic/seats change
    const handleAudioRouteResume = () => {
      const state = musicStateRef.current;
      if (!state.isPlaying) return;
      const expectedTrackKey = buildTrackIdentityKey(state);
      if (webAudioFallbackRef.current?.trackKey === expectedTrackKey) {
        const ctx = voiceAudioMixer.initAudioSession();
        if (ctx && ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        syncWebAudioFallbackGain(localVolumeRef.current, isSpeakerMutedRef.current);
        setIsAutoplayBlocked(false);
        return;
      }
      const activeEl = audioRef.current;
      if (!activeEl || !activeLoadedSrcRef.current) return;
      voiceAudioMixer.syncLocalRoomMusicOutput(
        activeEl,
        localVolumeRef.current,
        isSpeakerMutedRef.current
      );
      if (activeEl.paused) {
        const syncedPos = computeSyncedPositionSec(
          state,
          activeEl.duration && isFinite(activeEl.duration) ? activeEl.duration : state.duration
        );
        attemptPlayAudioElement(activeEl, syncedPos).catch(() => {});
      } else {
        setIsAutoplayBlocked(false);
      }
    };
    window.addEventListener('chatzo-audio-route-resume', handleAudioRouteResume);

    return () => {
      cleanupFns.forEach((fn) => fn());
      window.removeEventListener('chatzo-audio-route-resume', handleAudioRouteResume);
      voiceAudioMixer.setMusicMixGain(0, false);
      stopWebAudioFallback();

      loadGenerationRef.current += 1;
      const latest = musicStateRef.current;
      if (
        roomId &&
        latest.activeControllerUid === currentUserId &&
        (latest.isPlaying || Boolean(latest.currentTrackId))
      ) {
        setDoc(
          doc(db, 'rooms', roomId),
          {
            musicState: stripUndefinedDeep({
              currentTrackId: null,
              currentTrackUrl: null,
              trackId: null,
              audioUrl: null,
              title: 'No Song Selected',
              artist: 'Tap ADD to add your song',
              duration: 0,
              isPlaying: false,
              isLocalStream: false,
              playbackPositionSec: 0,
              startedAt: 0,
              startedAtServerTime: 0,
              pausedAt: Date.now(),
              changeNonce: Date.now(),
              volume: typeof latest.volume === 'number' ? latest.volume : localVolumeRef.current,
              activeControllerUid: null,
              activeControllerName: null,
              activeControllerRole: null,
              updatedByUid: currentUserId,
              updatedBy: currentUserId,
              isLooping: latest.isLooping !== undefined ? Boolean(latest.isLooping) : true,
              isShuffle: Boolean(latest.isShuffle),
              playlist: [],
            }),
            musicStartedAtServer: null,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => {});
      }
      elements.forEach((el) => {
        try {
          el.dataset.activeTrack = '0';
          el.pause();
          el.removeAttribute('src');
          el.load();
        } catch {}
      });
      activeLoadedSrcRef.current = '';
      activeLoadedTrackKeyRef.current = '';
      localSyncAnchorRef.current = null;
      lastBlobReadyAtRef.current = 0;
      isSeekingLocallyRef.current = false;
      musicStateRef.current = INITIAL_MUSIC_STATE;
    };
  }, [
    roomId,
    currentUserId,
    computeSyncedPositionSec,
    syncMusicStateToFirestore,
    attemptPlayAudioElement,
  ]);

  // Keep local volume & room speaker mute state synced with both native audio elements + Web Audio fallback
  useEffect(() => {
    voiceAudioMixer.syncLocalRoomMusicOutput(blobAudioRef.current, localVolume, isSpeakerMuted);
    voiceAudioMixer.syncLocalRoomMusicOutput(urlAudioRef.current, localVolume, isSpeakerMuted);
    syncWebAudioFallbackGain(localVolume, isSpeakerMuted);
  }, [localVolume, isSpeakerMuted, syncWebAudioFallbackGain]);

  const resolvePlayableUrl = useCallback(
    async (
      trackId: string | null,
      rawUrl: string | null,
      forceBypassCooldown: boolean = false
    ): Promise<string | null> => {
      if (!rawUrl && !trackId) return null;
      if (trackId && localTrackBlobCache.has(trackId)) {
        return localTrackBlobCache.get(trackId)!;
      }

      // 1. Try persistent IndexedDB local vault first (works across reloads, sessions, & ALL rooms instantly!)
      if (trackId && currentUserId) {
        const idbAudio = await loadTrackAudioFromIdb(currentUserId, trackId);
        if (idbAudio) {
          if (idbAudio.buffer) {
            localTrackArrayBufferCache.set(trackId, idbAudio.buffer);
          }
          localTrackMimeCache.set(trackId, idbAudio.mimeType);
          const blob = idbAudio.blob || (idbAudio.buffer ? new Blob([idbAudio.buffer], { type: idbAudio.mimeType }) : null);
          if (blob) {
            const objectUrl = URL.createObjectURL(blob);
            localTrackBlobCache.set(trackId, objectUrl);
            return objectUrl;
          }
        }
      }

      if (!rawUrl) return null;

      // 2. Firestore shared / personal cloud audio vault
      const parsed = parseFirestoreAudioUrl(rawUrl, roomId, trackId);
      if (parsed) {
        if (parsed.ownerUid) {
          const fromUserVault = await resolveFirestoreAudioFromCollection(
            'users',
            parsed.ownerUid,
            parsed.targetTrackId,
            forceBypassCooldown
          );
          if (fromUserVault) return fromUserVault;
          if (roomId) {
            return await resolveFirestoreAudioTrackUrl(
              roomId,
              parsed.targetTrackId,
              forceBypassCooldown
            );
          }
          return null;
        }
        const fromRoom = await resolveFirestoreAudioTrackUrl(
          parsed.targetRoomId,
          parsed.targetTrackId,
          forceBypassCooldown
        );
        if (fromRoom) return fromRoom;

        // Fallback to active controller's / current user's personal cloud vault if room chunks weren't found
        const fallbackUid = musicStateRef.current.activeControllerUid || currentUserId;
        if (fallbackUid) {
          return await resolveFirestoreAudioFromCollection(
            'users',
            fallbackUid,
            parsed.targetTrackId,
            forceBypassCooldown
          );
        }
        return null;
      }
      return rawUrl;
    },
    [roomId, currentUserId]
  );

  const pauseAllMusicAudio = useCallback(
    (clearSrc: boolean = false) => {
      stopWebAudioFallback();
      const els = [blobAudioRef.current, urlAudioRef.current];
      els.forEach((el) => {
        if (!el) return;
        try {
          el.pause();
          if (clearSrc) {
            el.dataset.activeTrack = '0';
            el.removeAttribute('src');
            el.load();
          }
        } catch {}
      });
      if (clearSrc) {
        activeLoadedSrcRef.current = '';
        activeLoadedTrackKeyRef.current = '';
      }
    },
    [stopWebAudioFallback]
  );

  /**
   * Switches to a fresh track cleanly without calling removeAttribute('src') + load() on the
   * target element so mobile browser user-gesture activation stays intact for listeners.
   */
  const loadTrackIntoAudioElement = useCallback(
    (
      playableUrl: string,
      trackKey: string,
      cacheBustToken: string | number,
      forceReload: boolean = false
    ): HTMLAudioElement | null => {
      const finalUrl = appendCacheBusterIfSafe(playableUrl, cacheBustToken);
      const targetAudio = selectAudioElementForUrl(finalUrl);
      if (!targetAudio) return null;

      const needsFullReload =
        forceReload ||
        activeLoadedTrackKeyRef.current !== trackKey ||
        activeLoadedSrcRef.current !== finalUrl ||
        targetAudio.src !== finalUrl;

      if (needsFullReload) {
        // Stop any Web Audio fallback and pause the inactive <audio> element, but assign src
        // directly on the target element so its gesture-blessed state is preserved on mobile.
        stopWebAudioFallback();
        const other = targetAudio === blobAudioRef.current ? urlAudioRef.current : blobAudioRef.current;
        if (other) {
          try {
            other.pause();
            other.dataset.activeTrack = '0';
          } catch {}
        }
        try {
          if (!targetAudio.paused) {
            targetAudio.pause();
          }
        } catch {}
        targetAudio.dataset.activeTrack = '1';
        activeLoadedSrcRef.current = finalUrl;
        activeLoadedTrackKeyRef.current = trackKey;
        targetAudio.src = finalUrl;
        try {
          targetAudio.load();
        } catch {}
        return targetAudio;
      }

      targetAudio.dataset.activeTrack = '1';
      return targetAudio;
    },
    [selectAudioElementForUrl, stopWebAudioFallback]
  );

  const triggerBackgroundUploadIfNeeded = useCallback(
    (track: RoomPlaylistTrack) => {
      if (!roomId || !isLocalSharedTrack(track)) return;
      const roomUploadKey = `${roomId}:${track.id}`;
      if (uploadedTrackIds.has(roomUploadKey) || inFlightTrackUploads.has(roomUploadKey)) return;

      inFlightTrackUploads.add(roomUploadKey);
      setUploadProgress(1);

      (async () => {
        try {
          let buffer = localTrackArrayBufferCache.get(track.id) || null;
          let mimeType = localTrackMimeCache.get(track.id) || track.mimeType || 'audio/mpeg';

          const file = localTrackFileCache.get(track.id);
          if (file && file.size > MAX_FIRESTORE_AUDIO_BYTES) {
            inFlightTrackUploads.delete(roomUploadKey);
            setUploadProgress(null);
            return;
          }
          if (!buffer && file) {
            buffer = await file.arrayBuffer();
            mimeType = inferAudioMimeType(file);
          }
          if (!buffer && currentUserId) {
            const idbData = await loadTrackAudioFromIdb(currentUserId, track.id);
            if (idbData) {
              buffer = idbData.buffer || null;
              mimeType = idbData.mimeType || mimeType;
            }
          }
          if (!buffer) {
            await resolvePlayableUrl(track.id, track.url, true);
            buffer = localTrackArrayBufferCache.get(track.id) || null;
            mimeType = localTrackMimeCache.get(track.id) || mimeType;
          }

          if (!buffer || buffer.byteLength === 0) {
            inFlightTrackUploads.delete(roomUploadKey);
            setUploadProgress(null);
            return;
          }

          const uploaded = await uploadAudioBufferToFirestoreBlobs(
            'rooms',
            roomId,
            track.id,
            buffer,
            mimeType,
            (pct) => setUploadProgress(pct)
          );
          inFlightTrackUploads.delete(roomUploadKey);
          setUploadProgress(null);

          if (uploaded) {
            uploadedTrackIds.add(roomUploadKey);
            updateDoc(doc(db, 'rooms', roomId), {
              'musicState.blobReadyAt': Date.now(),
              updatedAt: serverTimestamp(),
            }).catch((err) => {
              console.error('[useRoomMusic] Failed to mark audio blobReadyAt:', err);
            });
          } else {
            showLockWarning('Song upload interrupted on slow network. Tap Play again to retry syncing.');
          }
        } catch {
          inFlightTrackUploads.delete(roomUploadKey);
          setUploadProgress(null);
        }
      })();
    },
    [roomId, currentUserId, resolvePlayableUrl, showLockWarning]
  );

  // Subscribe to `rooms/{roomId}` -> `musicState` via real-time `onSnapshot`
  useEffect(() => {
    // Always start clean when switching/leaving rooms so stale audio or sync anchors never leak across visits
    loadGenerationRef.current += 1;
    pauseAllMusicAudio(true);
    localSyncAnchorRef.current = null;
    lastBlobReadyAtRef.current = 0;
    isSeekingLocallyRef.current = false;

    if (!roomId) {
      setIsAutoplayBlocked(false);
      setIsSyncingAudio(false);
      setUploadProgress(null);
      setMusicState(INITIAL_MUSIC_STATE);
      musicStateRef.current = INITIAL_MUSIC_STATE;
      setCurrentTimeSec(0);
      setDurationSec(0);
      return;
    }

    let isCancelled = false;
    let isInitialMusicSnap = true;
    const roomDocRef = doc(db, 'rooms', roomId);

    const unsubscribe = onSnapshot(
      roomDocRef,
      async (docSnap) => {
        const wasInitialMusicSnap = isInitialMusicSnap;
        isInitialMusicSnap = false;
        if (!docSnap.exists() || isCancelled) return;
        const data = docSnap.data();
        const remoteMusic: Partial<RoomMusicState> | undefined = data.musicState;

        const ownTracks = myPlaylistRef.current;

        if (!remoteMusic) {
          loadGenerationRef.current += 1;
          pauseAllMusicAudio(true);
          localSyncAnchorRef.current = null;
          setIsSyncingAudio(false);
          setIsAutoplayBlocked(false);
          const idleState: RoomMusicState = {
            ...INITIAL_MUSIC_STATE,
            playlist: ownTracks,
          };
          setMusicState(idleState);
          musicStateRef.current = idleState;
          setCurrentTimeSec(0);
          setDurationSec(0);
          return;
        }

        const incomingTrackId = remoteMusic.currentTrackId || remoteMusic.trackId || null;
        const incomingTrackUrl = remoteMusic.currentTrackUrl || remoteMusic.audioUrl || null;
        const isCurrentLegacyPreset = String(incomingTrackId || '').startsWith('preset-');

        if (!incomingTrackId || !incomingTrackUrl || isCurrentLegacyPreset) {
          loadGenerationRef.current += 1;
          pauseAllMusicAudio(true);
          localSyncAnchorRef.current = null;
          setIsSyncingAudio(false);
          setIsAutoplayBlocked(false);
          const idleState: RoomMusicState = {
            ...INITIAL_MUSIC_STATE,
            activeControllerUid: null,
            activeControllerName: null,
            activeControllerRole: null,
            playlist: ownTracks,
          };
          setMusicState(idleState);
          musicStateRef.current = idleState;
          setCurrentTimeSec(0);
          setDurationSec(0);
          return;
        }

        // Prefer authoritative Firestore serverTimestamp when available, falling back to client timestamp
        const serverStartMs =
          readTimestampMs(data.musicStartedAtServer) ||
          readTimestampMs(remoteMusic.startedAt) ||
          Number(remoteMusic.startedAtServerTime) ||
          0;
        const syncedStartTs =
          serverStartMs || Number(remoteMusic.startedAtServerTime) || Number(remoteMusic.startedAt) || 0;
        const remoteVol =
          typeof remoteMusic.volume === 'number' && isFinite(remoteMusic.volume)
            ? Math.max(0, Math.min(1, remoteMusic.volume))
            : localVolumeRef.current;
        const changeNonce =
          typeof remoteMusic.changeNonce === 'number' && isFinite(remoteMusic.changeNonce)
            ? remoteMusic.changeNonce
            : syncedStartTs || 0;

        // CRITICAL PRIVACY RULE: `playlist` in local state ALWAYS remains strictly the current user's
        // own private playlist (`ownTracks`). Another Admin's or Host's playlist is NEVER merged or shown!
        const nextState: RoomMusicState = {
          currentTrackId: incomingTrackId,
          currentTrackUrl: incomingTrackUrl,
          trackId: incomingTrackId,
          audioUrl: incomingTrackUrl,
          title: remoteMusic.title || 'Room Music',
          artist: remoteMusic.artist || 'Phone Music',
          duration: Number(remoteMusic.duration) || 240,
          isPlaying: Boolean(remoteMusic.isPlaying),
          startedAt: syncedStartTs,
          startedAtServerTime: syncedStartTs,
          pausedAt: !remoteMusic.isPlaying
            ? readTimestampMs(remoteMusic.pausedAt) || null
            : null,
          playbackPositionSec: Number(remoteMusic.playbackPositionSec) || 0,
          volume: remoteVol,
          updatedByUid: remoteMusic.updatedByUid || remoteMusic.updatedBy || 'system',
          updatedBy: remoteMusic.updatedBy || remoteMusic.updatedByUid || 'system',
          activeControllerUid: remoteMusic.activeControllerUid ?? null,
          activeControllerName: remoteMusic.activeControllerName ?? null,
          activeControllerRole: remoteMusic.activeControllerRole ?? null,
          isLocalStream: Boolean(
            remoteMusic.isLocalStream ||
              incomingTrackUrl.startsWith('firestore-audio://')
          ),
          ...(typeof remoteMusic.blobReadyAt === 'number' && isFinite(remoteMusic.blobReadyAt)
            ? { blobReadyAt: remoteMusic.blobReadyAt }
            : {}),
          changeNonce,
          isLooping: remoteMusic.isLooping !== undefined ? Boolean(remoteMusic.isLooping) : true,
          isShuffle: Boolean(remoteMusic.isShuffle),
          playlist: ownTracks,
        };

        const incomingTrackKey = buildTrackIdentityKey(nextState);
        const didTrackIdentityChange =
          Boolean(activeLoadedTrackKeyRef.current) &&
          activeLoadedTrackKeyRef.current !== incomingTrackKey;

        // CRITICAL: Immediately stop and unload the old audio element BEFORE any async work
        // so the previous song NEVER continues playing when the host switches songs!
        if (didTrackIdentityChange) {
          pauseAllMusicAudio(true);
          localSyncAnchorRef.current = null;
        }

        setMusicState(nextState);
        musicStateRef.current = nextState;
        setDurationSec(nextState.duration);

        // Anchor playback locally using the exact same anchorKey format as computeSyncedPositionSec
        if (nextState.isPlaying && nextState.currentTrackId && syncedStartTs > 0) {
          const anchorKey = buildSyncAnchorKey(
            nextState.currentTrackId,
            syncedStartTs,
            nextState.playbackPositionSec || 0,
            changeNonce
          );
          if (!localSyncAnchorRef.current || localSyncAnchorRef.current.anchorKey !== anchorKey) {
            const safeDur = Math.max(1, nextState.duration || 300);
            if (!wasInitialMusicSnap && didTrackIdentityChange) {
              // Track switched live right now -> start from the fresh playbackPositionSec
              localSyncAnchorRef.current = {
                anchorKey,
                basePosSec: Math.min(safeDur - 1, Math.max(0, nextState.playbackPositionSec || 0)),
                anchoredAtLocalMs: Date.now(),
              };
            } else {
              // Joined/re-entered mid-song or resumed -> compute live elapsed offset from server timestamp
              const rawElapsedSec = (Date.now() - syncedStartTs) / 1000;
              const safeElapsed =
                rawElapsedSec >= 0 && rawElapsedSec < safeDur ? rawElapsedSec : 0;
              localSyncAnchorRef.current = {
                anchorKey,
                basePosSec: Math.min(
                  safeDur - 1,
                  Math.max(0, (nextState.playbackPositionSec || 0) + safeElapsed)
                ),
                anchoredAtLocalMs: Date.now(),
              };
            }
          }
        } else {
          localSyncAnchorRef.current = null;
        }

        // Sync remote volume across all room members when controller changes it (never silently zero-out listeners on song start)
        if (
          nextState.activeControllerUid &&
          nextState.activeControllerUid !== currentUserId &&
          remoteVol > 0.02 &&
          Math.abs(remoteVol - localVolumeRef.current) > 0.02
        ) {
          setLocalVolumeState(remoteVol);
          localVolumeRef.current = remoteVol;
        }

        if (!nextState.isPlaying || !nextState.currentTrackUrl) {
          loadGenerationRef.current += 1;
          inFlightLoadTrackKeyRef.current = '';
          pauseAllMusicAudio(didTrackIdentityChange);
          setIsAutoplayBlocked(false);
          setIsSyncingAudio(false);
          if (!nextState.isPlaying && nextState.playbackPositionSec === 0) {
            setCurrentTimeSec(0);
          }
          return;
        }

        const blobReadyUpdated = Boolean(
          nextState.blobReadyAt && nextState.blobReadyAt !== lastBlobReadyAtRef.current
        );
        if (blobReadyUpdated && nextState.blobReadyAt) {
          lastBlobReadyAtRef.current = nextState.blobReadyAt;
        }

        const isSharedPhoneTrack = nextState.currentTrackUrl.startsWith('firestore-audio://');
        if (
          isSharedPhoneTrack &&
          (!nextState.currentTrackId || !localTrackBlobCache.has(nextState.currentTrackId))
        ) {
          setIsSyncingAudio(true);
        }

        // If the exact same track is ALREADY actively playing via Web Audio fallback, just keep its gain synced
        if (
          !didTrackIdentityChange &&
          webAudioFallbackRef.current &&
          webAudioFallbackRef.current.trackKey === incomingTrackKey
        ) {
          syncWebAudioFallbackGain(localVolumeRef.current, isSpeakerMutedRef.current);
          return;
        }

        // Track async generation so a slow download for Song A can NEVER overwrite Song B
        const reqGen = ++loadGenerationRef.current;
        inFlightLoadTrackKeyRef.current = incomingTrackKey;

        // Resolve playable URL for ALL users in the room (direct URL OR reconstructed Firestore blob)
        const playableUrl = await resolvePlayableUrl(
          nextState.currentTrackId,
          nextState.currentTrackUrl,
          blobReadyUpdated || didTrackIdentityChange || wasInitialMusicSnap
        );
        if (inFlightLoadTrackKeyRef.current === incomingTrackKey) {
          inFlightLoadTrackKeyRef.current = '';
        }
        if (isCancelled || reqGen !== loadGenerationRef.current) return;
        if (!playableUrl) {
          if (isSharedPhoneTrack && musicStateRef.current.isPlaying) {
            setIsSyncingAudio(true);
          }
          return;
        }

        setIsSyncingAudio(false);
        const audio = loadTrackIntoAudioElement(
          playableUrl,
          incomingTrackKey,
          changeNonce || nextState.currentTrackId || Date.now(),
          didTrackIdentityChange || wasInitialMusicSnap
        );
        if (!audio || isCancelled || reqGen !== loadGenerationRef.current) return;

        const effectiveDuration =
          audio.duration && isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : nextState.duration;
        const targetPosSec = computeSyncedPositionSec(nextState, effectiveDuration);
        setCurrentTimeSec(targetPosSec);

        if (
          musicStateRef.current.isPlaying &&
          buildTrackIdentityKey(musicStateRef.current) === incomingTrackKey
        ) {
          const isFallbackPlaying = Boolean(
            webAudioFallbackRef.current &&
              webAudioFallbackRef.current.trackKey === incomingTrackKey
          );
          const needsPlayOrResume = !isFallbackPlaying && (audio.paused || didTrackIdentityChange);
          if (needsPlayOrResume) {
            await attemptPlayAudioElement(audio, targetPosSec);
          } else if (!isFallbackPlaying) {
            voiceAudioMixer.syncLocalRoomMusicOutput(
              audio,
              localVolumeRef.current,
              isSpeakerMutedRef.current
            );
            if (
              audio.readyState >= 1 &&
              Math.abs((audio.currentTime || 0) - targetPosSec) > 1.8
            ) {
              try {
                audio.currentTime = targetPosSec;
              } catch {}
            }
          }
        }
      },
      (err) => {
        console.warn('[useRoomMusic] Firestore onSnapshot error:', err);
      }
    );

    return () => {
      isCancelled = true;
      loadGenerationRef.current += 1;
      inFlightLoadTrackKeyRef.current = '';
      unsubscribe();
      pauseAllMusicAudio(true);
      localSyncAnchorRef.current = null;
      lastBlobReadyAtRef.current = 0;
    };
  }, [
    roomId,
    currentUserId,
    computeSyncedPositionSec,
    resolvePlayableUrl,
    loadTrackIntoAudioElement,
    attemptPlayAudioElement,
    pauseAllMusicAudio,
    syncWebAudioFallbackGain,
  ]);

  // Real-time watcher on `rooms/{targetRoomId}/music_blobs/{targetTrackId}` so Admin, seated users,
  // and listeners wake up within ~50ms the exact moment Host finishes uploading audio chunks!
  useEffect(() => {
    if (!roomId || !musicState.isPlaying || !musicState.currentTrackUrl) return;
    const parsed = parseFirestoreAudioUrl(
      musicState.currentTrackUrl,
      roomId,
      musicState.currentTrackId
    );
    if (!parsed || !parsed.targetRoomId) return;
    if (localTrackBlobCache.has(parsed.targetTrackId)) return;

    let cancelled = false;
    const metaRef = doc(db, 'rooms', parsed.targetRoomId, 'music_blobs', parsed.targetTrackId);
    const unsubscribeMeta = onSnapshot(
      metaRef,
      async (metaSnap) => {
        if (cancelled || !metaSnap.exists()) return;
        const meta = metaSnap.data() as { status?: string };
        if (meta?.status !== 'ready') return;

        const latest = musicStateRef.current;
        if (!latest.isPlaying || !latest.currentTrackUrl) return;
        const expectedTrackKey = buildTrackIdentityKey(latest);
        if (
          activeLoadedTrackKeyRef.current === expectedTrackKey &&
          ((audioRef.current && !audioRef.current.paused) ||
            webAudioFallbackRef.current?.trackKey === expectedTrackKey)
        ) {
          return;
        }
        if (inFlightLoadTrackKeyRef.current === expectedTrackKey) return;

        failedDownloadCooldownMap.delete(`rooms:${parsed.targetRoomId}:${parsed.targetTrackId}`);
        inFlightLoadTrackKeyRef.current = expectedTrackKey;
        const reqGen = ++loadGenerationRef.current;
        const playableUrl = await resolvePlayableUrl(
          latest.currentTrackId,
          latest.currentTrackUrl,
          true
        );
        if (inFlightLoadTrackKeyRef.current === expectedTrackKey) {
          inFlightLoadTrackKeyRef.current = '';
        }
        if (
          cancelled ||
          !playableUrl ||
          reqGen !== loadGenerationRef.current ||
          !musicStateRef.current.isPlaying ||
          buildTrackIdentityKey(musicStateRef.current) !== expectedTrackKey
        ) {
          return;
        }
        setIsSyncingAudio(false);
        const targetAudio = loadTrackIntoAudioElement(
          playableUrl,
          expectedTrackKey,
          latest.changeNonce || latest.currentTrackId || Date.now(),
          false
        );
        if (!targetAudio) return;
        const targetSec = computeSyncedPositionSec(
          musicStateRef.current,
          musicStateRef.current.duration || durationSec
        );
        await attemptPlayAudioElement(targetAudio, targetSec);
      },
      () => {}
    );

    return () => {
      cancelled = true;
      unsubscribeMeta();
    };
  }, [
    roomId,
    musicState.isPlaying,
    musicState.currentTrackId,
    musicState.currentTrackUrl,
    durationSec,
    computeSyncedPositionSec,
    resolvePlayableUrl,
    loadTrackIntoAudioElement,
    attemptPlayAudioElement,
  ]);

  // Automatic Music Stop when the playing Host or Admin leaves the room:
  // If the active controller exits or disconnects from the room, automatically clear the
  // music player so song stops for all listeners and another Admin or Host can play next.
  useEffect(() => {
    const controllerUid = musicState.activeControllerUid;
    if (!roomId || !controllerUid || (!musicState.isPlaying && !musicState.currentTrackId)) {
      controllerSeenInRoomRef.current = null;
      return;
    }
    if (controllerUid === currentUserId) {
      controllerSeenInRoomRef.current = controllerUid;
      return;
    }

    const memberIds = activeRoomMemberIds || [];
    if (memberIds.includes(controllerUid)) {
      controllerSeenInRoomRef.current = controllerUid;
      return;
    }

    const shouldVerifyDeparture =
      hasLoadedRoomMembers || controllerSeenInRoomRef.current === controllerUid;
    if (!shouldVerifyDeparture) return;

    const timer = window.setTimeout(async () => {
      const latest = musicStateRef.current;
      if (
        !latest.activeControllerUid ||
        latest.activeControllerUid !== controllerUid ||
        (!latest.isPlaying && !latest.currentTrackId)
      ) {
        return;
      }
      if (activeRoomMemberIdsRef.current.includes(controllerUid)) {
        return;
      }

      loadGenerationRef.current += 1;
      pauseAllMusicAudio(true);
      setIsAutoplayBlocked(false);
      setIsSyncingAudio(false);
      setCurrentTimeSec(0);
      setDurationSec(0);

      await syncMusicStateToFirestore({
        ...latest,
        currentTrackId: null,
        currentTrackUrl: null,
        trackId: null,
        audioUrl: null,
        title: 'No Song Selected',
        artist: 'Tap ADD to add your song',
        duration: 0,
        isPlaying: false,
        isLocalStream: false,
        playbackPositionSec: 0,
        startedAt: 0,
        startedAtServerTime: 0,
        pausedAt: Date.now(),
        changeNonce: Date.now(),
        activeControllerUid: null,
        activeControllerName: null,
        activeControllerRole: null,
        updatedByUid: currentUserId,
        updatedBy: currentUserId,
        playlist: myPlaylistRef.current,
      });
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [
    roomId,
    currentUserId,
    musicState.activeControllerUid,
    musicState.isPlaying,
    musicState.currentTrackId,
    activeRoomMemberIds,
    hasLoadedRoomMembers,
    pauseAllMusicAudio,
    syncMusicStateToFirestore,
  ]);

  // Automatic First-Tap Silent Priming & Global User Gesture Unlock for ALL seated speakers & audience ("niche") users
  useEffect(() => {
    if (!roomId) return;

    const handleGlobalRoomInteraction = () => {
      // Dedupe touchstart + pointerdown + click firing from the same single tap so el.play() never self-aborts
      const nowMs = Date.now();
      if (nowMs - lastGestureAttemptAtRef.current < 240) {
        return;
      }
      lastGestureAttemptAtRef.current = nowMs;

      voiceAudioMixer.initAudioSession();
      voiceAudioMixer.resumeAllPlayback();

      const state = musicStateRef.current;

      // One-time silent priming on the very first tap in the room (ONLY when no song is loaded/playing)
      // Keep the element ready without calling removeAttribute('src') so mobile activation stays valid
      if (!isPrimedRef.current && !state.isPlaying && !activeLoadedSrcRef.current) {
        isPrimedRef.current = true;
        const idleEls = [blobAudioRef.current, urlAudioRef.current];
        idleEls.forEach((el) => {
          if (!el || el.dataset.activeTrack === '1') return;
          if (activeLoadedSrcRef.current && audioRef.current === el) return;
          try {
            el.src = SILENT_WAV_DATA_URI;
            el.muted = true;
            const p = el.play();
            if (p && typeof p.then === 'function') {
              p.then(() => {
                if (el.dataset.activeTrack !== '1' && !activeLoadedSrcRef.current) {
                  try {
                    el.pause();
                  } catch {}
                }
                const mutedNow = Boolean(isSpeakerMutedRef.current);
                el.muted = mutedNow;
                el.volume = mutedNow ? 0 : Math.max(0, Math.min(1, localVolumeRef.current));
              }).catch(() => {
                const mutedNow = Boolean(isSpeakerMutedRef.current);
                el.muted = mutedNow;
                el.volume = mutedNow ? 0 : Math.max(0, Math.min(1, localVolumeRef.current));
                isPrimedRef.current = false;
              });
            }
          } catch {
            isPrimedRef.current = false;
          }
        });
      }

      if (!state.isPlaying || !state.currentTrackUrl) return;

      const expectedTrackKey = buildTrackIdentityKey(state);
      // If Web Audio fallback is already playing this song, just keep it synced — don't interrupt!
      if (webAudioFallbackRef.current?.trackKey === expectedTrackKey) {
        syncWebAudioFallbackGain(localVolumeRef.current, isSpeakerMutedRef.current);
        return;
      }

      // Fast synchronous resume path inside the direct user-gesture stack (zero await before el.play())
      const currentAudio = audioRef.current;
      if (
        currentAudio &&
        activeLoadedSrcRef.current &&
        activeLoadedTrackKeyRef.current === expectedTrackKey &&
        (currentAudio.paused || (!isSpeakerMutedRef.current && currentAudio.muted))
      ) {
        const targetSec = computeSyncedPositionSec(state, durationSec);
        attemptPlayAudioElement(currentAudio, targetSec).catch(() => {});
        return;
      }

      // If track isn't loaded into the element yet and no download is currently running, resolve & start
      if (
        inFlightLoadTrackKeyRef.current !== expectedTrackKey &&
        (!activeLoadedSrcRef.current ||
          activeLoadedTrackKeyRef.current !== expectedTrackKey ||
          !currentAudio ||
          currentAudio.paused)
      ) {
        inFlightLoadTrackKeyRef.current = expectedTrackKey;
        const reqGen = ++loadGenerationRef.current;
        resolvePlayableUrl(state.currentTrackId, state.currentTrackUrl, true)
          .then((playableUrl) => {
            if (inFlightLoadTrackKeyRef.current === expectedTrackKey) {
              inFlightLoadTrackKeyRef.current = '';
            }
            if (
              !playableUrl ||
              reqGen !== loadGenerationRef.current ||
              !musicStateRef.current.isPlaying ||
              buildTrackIdentityKey(musicStateRef.current) !== expectedTrackKey
            ) {
              return;
            }
            setIsSyncingAudio(false);
            const targetAudio = loadTrackIntoAudioElement(
              playableUrl,
              expectedTrackKey,
              state.changeNonce || state.currentTrackId || Date.now(),
              false
            );
            if (!targetAudio) return;
            const targetSec = computeSyncedPositionSec(musicStateRef.current, durationSec);
            attemptPlayAudioElement(targetAudio, targetSec).catch(() => {});
          })
          .catch(() => {
            if (inFlightLoadTrackKeyRef.current === expectedTrackKey) {
              inFlightLoadTrackKeyRef.current = '';
            }
          });
      }
    };

    window.addEventListener('pointerdown', handleGlobalRoomInteraction, { passive: true });
    window.addEventListener('touchstart', handleGlobalRoomInteraction, { passive: true });
    window.addEventListener('click', handleGlobalRoomInteraction, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', handleGlobalRoomInteraction);
      window.removeEventListener('touchstart', handleGlobalRoomInteraction);
      window.removeEventListener('click', handleGlobalRoomInteraction);
    };
  }, [
    roomId,
    durationSec,
    computeSyncedPositionSec,
    resolvePlayableUrl,
    loadTrackIntoAudioElement,
    attemptPlayAudioElement,
    syncWebAudioFallbackGain,
  ]);

  // Periodic drift correction + chunk arrival retry timer so ALL users stay synchronized
  // without ever cancelling an in-flight chunk download or play attempt!
  useEffect(() => {
    if (!roomId || !musicState.isPlaying) return;
    const interval = window.setInterval(async () => {
      const current = musicStateRef.current;
      if (!current.isPlaying || isSeekingLocallyRef.current || !current.currentTrackUrl) return;

      const expectedTrackKey = buildTrackIdentityKey(current);
      const elapsedSec = computeSyncedPositionSec(current, durationSec);

      // Case A: Web Audio fallback is actively playing this exact track -> sync gain & progress cleanly
      const fallback = webAudioFallbackRef.current;
      if (fallback && fallback.trackKey === expectedTrackKey) {
        syncWebAudioFallbackGain(localVolumeRef.current, isSpeakerMutedRef.current);
        const rawPos =
          fallback.startOffsetSec + Math.max(0, fallback.ctx.currentTime - fallback.startedAtCtxTime);
        const livePos = fallback.isLooping
          ? rawPos % Math.max(1, fallback.duration)
          : Math.min(fallback.duration, rawPos);
        setCurrentTimeSec(livePos);
        return;
      }

      const audio = audioRef.current;
      const needsAudioRecovery =
        !audio ||
        !activeLoadedSrcRef.current ||
        activeLoadedTrackKeyRef.current !== expectedTrackKey ||
        audio.paused;

      if (needsAudioRecovery) {
        setCurrentTimeSec(elapsedSec);
        // CRITICAL: Never cancel or race an already in-flight chunk download or play() call for the SAME track!
        if (
          inFlightLoadTrackKeyRef.current === expectedTrackKey ||
          isPlayAttemptInFlightRef.current
        ) {
          return;
        }
        inFlightLoadTrackKeyRef.current = expectedTrackKey;
        const reqGen = ++loadGenerationRef.current;
        const playableUrl = await resolvePlayableUrl(
          current.currentTrackId,
          current.currentTrackUrl
        );
        if (inFlightLoadTrackKeyRef.current === expectedTrackKey) {
          inFlightLoadTrackKeyRef.current = '';
        }
        if (
          reqGen !== loadGenerationRef.current ||
          !musicStateRef.current.isPlaying ||
          buildTrackIdentityKey(musicStateRef.current) !== expectedTrackKey
        ) {
          return;
        }
        if (!playableUrl) {
          if (current.currentTrackUrl.startsWith('firestore-audio://')) {
            setIsSyncingAudio(true);
          }
          return;
        }
        setIsSyncingAudio(false);
        const targetAudio = loadTrackIntoAudioElement(
          playableUrl,
          expectedTrackKey,
          current.changeNonce || current.currentTrackId || Date.now(),
          activeLoadedTrackKeyRef.current !== expectedTrackKey
        );
        if (!targetAudio) return;
        const expectedSec = computeSyncedPositionSec(
          musicStateRef.current,
          musicStateRef.current.duration || durationSec
        );
        await attemptPlayAudioElement(targetAudio, expectedSec);
        return;
      }

      // Guarantee active native <audio> element is never silently stuck muted while speaker is on
      voiceAudioMixer.syncLocalRoomMusicOutput(
        audio,
        localVolumeRef.current,
        isSpeakerMutedRef.current
      );

      const effectiveDur =
        audio.duration && isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : current.duration;
      const expectedSec = computeSyncedPositionSec(current, effectiveDur);
      if (!audio.paused && Math.abs(audio.currentTime - expectedSec) > 2.2) {
        try {
          audio.currentTime = expectedSec;
        } catch {}
      }
    }, 850);

    return () => window.clearInterval(interval);
  }, [
    roomId,
    durationSec,
    musicState.isPlaying,
    computeSyncedPositionSec,
    resolvePlayableUrl,
    loadTrackIntoAudioElement,
    attemptPlayAudioElement,
    syncWebAudioFallbackGain,
  ]);

  const unlockAutoplay = useCallback(() => {
    voiceAudioMixer.initAudioSession();
    voiceAudioMixer.resumeAllPlayback();
    const state = musicStateRef.current;
    if (!state.currentTrackUrl) return;

    const expectedTrackKey = buildTrackIdentityKey(state);
    if (webAudioFallbackRef.current?.trackKey === expectedTrackKey) {
      syncWebAudioFallbackGain(localVolumeRef.current, isSpeakerMutedRef.current);
      setIsAutoplayBlocked(false);
      return;
    }

    const currentAudio = audioRef.current;
    if (
      currentAudio &&
      activeLoadedSrcRef.current &&
      activeLoadedTrackKeyRef.current === expectedTrackKey
    ) {
      const targetSec = computeSyncedPositionSec(state, durationSec);
      attemptPlayAudioElement(currentAudio, targetSec).catch(() => {});
      return;
    }

    inFlightLoadTrackKeyRef.current = expectedTrackKey;
    const reqGen = ++loadGenerationRef.current;
    resolvePlayableUrl(state.currentTrackId, state.currentTrackUrl, true)
      .then((playableUrl) => {
        if (inFlightLoadTrackKeyRef.current === expectedTrackKey) {
          inFlightLoadTrackKeyRef.current = '';
        }
        if (
          !playableUrl ||
          reqGen !== loadGenerationRef.current ||
          buildTrackIdentityKey(musicStateRef.current) !== expectedTrackKey
        ) {
          return;
        }
        setIsSyncingAudio(false);
        const targetAudio = loadTrackIntoAudioElement(
          playableUrl,
          expectedTrackKey,
          state.changeNonce || state.currentTrackId || Date.now(),
          true
        );
        if (!targetAudio) return;
        const targetSec = computeSyncedPositionSec(musicStateRef.current, durationSec);
        attemptPlayAudioElement(targetAudio, targetSec).catch(() => {});
      })
      .catch((err) => {
        if (inFlightLoadTrackKeyRef.current === expectedTrackKey) {
          inFlightLoadTrackKeyRef.current = '';
        }
        console.warn('[useRoomMusic] Unlock play failed:', err);
      });
  }, [
    computeSyncedPositionSec,
    durationSec,
    resolvePlayableUrl,
    loadTrackIntoAudioElement,
    attemptPlayAudioElement,
    syncWebAudioFallbackGain,
  ]);

  const setLocalVolume = useCallback(
    (val: number) => {
      const clamped = Math.max(0, Math.min(1, val));
      setLocalVolumeState(clamped);
      localVolumeRef.current = clamped;

      voiceAudioMixer.syncLocalRoomMusicOutput(
        blobAudioRef.current,
        clamped,
        isSpeakerMutedRef.current
      );
      voiceAudioMixer.syncLocalRoomMusicOutput(
        urlAudioRef.current,
        clamped,
        isSpeakerMutedRef.current
      );
      syncWebAudioFallbackGain(clamped, isSpeakerMutedRef.current);

      const current = musicStateRef.current;
      if (
        roomId &&
        canControlRef.current &&
        (!current.activeControllerUid || current.activeControllerUid === currentUserId)
      ) {
        if (volumeSyncTimerRef.current) {
          window.clearTimeout(volumeSyncTimerRef.current);
        }
        volumeSyncTimerRef.current = window.setTimeout(() => {
          setDoc(
            doc(db, 'rooms', roomId),
            {
              musicState: stripUndefinedDeep({
                ...musicStateRef.current,
                volume: clamped,
              }),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          ).catch(() => {});
        }, 250);
      }
    },
    [roomId, currentUserId, syncWebAudioFallbackGain]
  );

  const effectiveRole: 'host' | 'admin' = userRole === 'host' ? 'host' : 'admin';

  const playPause = useCallback(async () => {
    if (!checkCanTakeControl()) return;

    const current = musicStateRef.current;
    const ownTracks = myPlaylistRef.current;
    const now = Date.now();
    voiceAudioMixer.initAudioSession();

    // Case 1: Music is currently playing -> Pause it (Host can pause Admin's music or their own; Admin can pause their own)
    if (current.isPlaying) {
      const activeAudio = audioRef.current;
      const pausedAtSec =
        activeAudio && !isNaN(activeAudio.currentTime)
          ? activeAudio.currentTime
          : computeSyncedPositionSec(current, durationSec);
      activeAudio?.pause();
      stopWebAudioFallback();

      // If Host pauses an Admin's playing music, release the Admin's controller lock so Host or Admin can play next
      const isHostStoppingAdmin =
        isHostRole &&
        current.activeControllerUid &&
        current.activeControllerUid !== currentUserId;

      await sendMusicActionMessage(`${currentUserName || 'User'} closed the music 🔇`);
      await syncMusicStateToFirestore({
        ...current,
        isPlaying: false,
        playbackPositionSec: isHostStoppingAdmin ? 0 : Math.round(pausedAtSec * 10) / 10,
        startedAt: now,
        startedAtServerTime: now,
        pausedAt: now,
        volume: localVolumeRef.current,
        updatedByUid: currentUserId,
        updatedBy: currentUserId,
        activeControllerUid: isHostStoppingAdmin ? null : current.activeControllerUid,
        activeControllerName: isHostStoppingAdmin ? null : current.activeControllerName,
        activeControllerRole: isHostStoppingAdmin ? null : current.activeControllerRole,
        playlist: ownTracks,
      });
      return;
    }

    // Case 2: Music is not playing -> Play from the current user's own private phone playlist ONLY
    if (!ownTracks || ownTracks.length === 0) {
      showLockWarning('Pehle + ADD par click karke apne phone se song add karein!');
      return;
    }

    const activeTrack =
      ownTracks.find(
        (t) => t.id === current.currentTrackId || t.url === current.currentTrackUrl
      ) || ownTracks[0];
    if (!activeTrack) return;

    const isResumingSameOwnTrack =
      activeTrack.id === current.currentTrackId &&
      current.activeControllerUid === currentUserId;
    const resumeSec = isResumingSameOwnTrack
      ? current.playbackPositionSec >= (current.duration || activeTrack.duration || durationSec) - 1
        ? 0
        : current.playbackPositionSec || 0
      : 0;

    const broadcastUrl = resolveBroadcastUrlForRoom(roomId, activeTrack);
    const nextTrackKey = buildTrackIdentityKey({
      currentTrackId: activeTrack.id,
      currentTrackUrl: broadcastUrl,
      changeNonce: now,
    });

    if (localVolumeRef.current < 0.05) {
      localVolumeRef.current = 0.8;
      setLocalVolumeState(0.8);
    }

    const reqGen = ++loadGenerationRef.current;
    const playableUrl = await resolvePlayableUrl(activeTrack.id, activeTrack.url, true);
    if (reqGen !== loadGenerationRef.current) return;
    const isLocalBlob = Boolean(
      isLocalSharedTrack(activeTrack) || (playableUrl && playableUrl.startsWith('blob:'))
    );

    if (playableUrl) {
      const targetAudio = loadTrackIntoAudioElement(
        playableUrl,
        nextTrackKey,
        now,
        !isResumingSameOwnTrack
      );
      if (targetAudio) {
        await attemptPlayAudioElement(targetAudio, resumeSec);
      }
    }

    // Ensure phone song's chunks are uploaded to THIS room so all listeners in ANY room hear it
    triggerBackgroundUploadIfNeeded(activeTrack);

    await sendMusicActionMessage(`${currentUserName || 'User'} played the music: ${activeTrack.title} 🎵`);
    await syncMusicStateToFirestore({
      ...current,
      currentTrackId: activeTrack.id,
      currentTrackUrl: broadcastUrl,
      trackId: activeTrack.id,
      audioUrl: broadcastUrl,
      title: activeTrack.title,
      artist: activeTrack.artist || 'My Phone Music',
      duration: activeTrack.duration || 240,
      isPlaying: true,
      isLocalStream: isLocalBlob,
      playbackPositionSec: Math.round(resumeSec * 10) / 10,
      startedAt: now,
      startedAtServerTime: now,
      pausedAt: null,
      changeNonce: now,
      volume: localVolumeRef.current,
      updatedByUid: currentUserId,
      updatedBy: currentUserId,
      activeControllerUid: currentUserId,
      activeControllerName: currentUserName,
      activeControllerRole: effectiveRole,
      playlist: ownTracks,
    });
  }, [
    checkCanTakeControl,
    roomId,
    currentUserId,
    currentUserName,
    effectiveRole,
    isHostRole,
    durationSec,
    computeSyncedPositionSec,
    resolvePlayableUrl,
    loadTrackIntoAudioElement,
    attemptPlayAudioElement,
    triggerBackgroundUploadIfNeeded,
    showLockWarning,
    syncMusicStateToFirestore,
  ]);

  const stopAndCloseMusic = useCallback(async () => {
    const current = musicStateRef.current;

    // Host can ALWAYS stop music (their own or any Admin's).
    // Admin can ONLY stop music if they are the active controller (NEVER when Host is playing).
    const allowedToStop =
      canControlRef.current &&
      (!current.activeControllerUid ||
        current.activeControllerUid === currentUserId ||
        isHostRole ||
        !isControllerStillInRoom(current.activeControllerUid));

    if (!allowedToStop && current.activeControllerRole === 'host' && (current.isPlaying || current.activeControllerUid)) {
      const hostName = current.activeControllerName || 'Host';
      showLockWarning(
        `Host (${hostName}) ka music koi band nahi kar sakta! Jab Host khud X karega tabhi music band hoga.`
      );
      return;
    }

    if (allowedToStop && (current.isPlaying || current.activeControllerUid)) {
      loadGenerationRef.current += 1;
      pauseAllMusicAudio(true);
      setIsAutoplayBlocked(false);
      setIsSyncingAudio(false);
      setCurrentTimeSec(0);
      await sendMusicActionMessage(`${currentUserName || 'User'} closed the music 🔇`);
      await syncMusicStateToFirestore({
        ...current,
        currentTrackId: null,
        currentTrackUrl: null,
        trackId: null,
        audioUrl: null,
        title: 'No Song Selected',
        artist: 'Tap ADD to add your song',
        duration: 0,
        isPlaying: false,
        isLocalStream: false,
        playbackPositionSec: 0,
        startedAt: 0,
        startedAtServerTime: 0,
        pausedAt: Date.now(),
        changeNonce: Date.now(),
        activeControllerUid: null,
        activeControllerName: null,
        activeControllerRole: null,
        updatedByUid: currentUserId,
        updatedBy: currentUserId,
        playlist: myPlaylistRef.current,
      });
    }
  }, [
    currentUserId,
    isHostRole,
    isControllerStillInRoom,
    pauseAllMusicAudio,
    showLockWarning,
    syncMusicStateToFirestore,
  ]);

  const seekTo = useCallback(
    async (positionSec: number) => {
      if (!checkCanTakeControl()) return;
      const current = musicStateRef.current;
      if (current.playlist.length === 0) return;

      const maxDur = Math.max(1, durationSec || current.duration || 300);
      const clampedSec = Math.max(0, Math.min(maxDur - 0.5, positionSec));
      const now = Date.now();

      isSeekingLocallyRef.current = true;
      setCurrentTimeSec(clampedSec);

      if (audioRef.current) {
        try {
          audioRef.current.currentTime = clampedSec;
        } catch {}
      }
      if (webAudioFallbackRef.current && current.currentTrackId && current.isPlaying) {
        const activeKey = buildTrackIdentityKey(current);
        startWebAudioFallback(current.currentTrackId, activeKey, clampedSec).catch(() => {});
      }

      await syncMusicStateToFirestore({
        ...current,
        playbackPositionSec: Math.round(clampedSec * 10) / 10,
        startedAt: now,
        startedAtServerTime: now,
        updatedByUid: currentUserId,
      });

      window.setTimeout(() => {
        isSeekingLocallyRef.current = false;
      }, 250);
    },
    [checkCanTakeControl, currentUserId, durationSec, startWebAudioFallback, syncMusicStateToFirestore]
  );

  const selectTrack = useCallback(
    async (track: RoomPlaylistTrack) => {
      if (!checkCanTakeControl()) return;
      const current = musicStateRef.current;
      const now = Date.now();
      voiceAudioMixer.initAudioSession();

      if (localVolumeRef.current < 0.05) {
        localVolumeRef.current = 0.8;
        setLocalVolumeState(0.8);
      }

      // Immediately stop & unload the previous song so zero stale audio bleeds during switch
      const reqGen = ++loadGenerationRef.current;
      pauseAllMusicAudio(true);
      localSyncAnchorRef.current = null;
      setCurrentTimeSec(0);
      setDurationSec(track.duration || 240);

      const broadcastUrl = resolveBroadcastUrlForRoom(roomId, track);
      const nextTrackKey = buildTrackIdentityKey({
        currentTrackId: track.id,
        currentTrackUrl: broadcastUrl,
        changeNonce: now,
      });

      const playableUrl = await resolvePlayableUrl(track.id, track.url, true);
      if (reqGen !== loadGenerationRef.current) return;

      const isLocalBlob = Boolean(
        isLocalSharedTrack(track) || (playableUrl && playableUrl.startsWith('blob:'))
      );

      if (playableUrl) {
        const targetAudio = loadTrackIntoAudioElement(playableUrl, nextTrackKey, now, true);
        if (targetAudio) {
          await attemptPlayAudioElement(targetAudio, 0);
        }
      }

      triggerBackgroundUploadIfNeeded(track);

      await sendMusicActionMessage(`${currentUserName || 'User'} played the music: ${track.title} 🎵`);
      await syncMusicStateToFirestore({
        ...current,
        currentTrackId: track.id,
        currentTrackUrl: broadcastUrl,
        trackId: track.id,
        audioUrl: broadcastUrl,
        title: track.title,
        artist: track.artist || 'Room Music',
        duration: track.duration || 240,
        isPlaying: true,
        isLocalStream: isLocalBlob,
        playbackPositionSec: 0,
        startedAt: now,
        startedAtServerTime: now,
        pausedAt: null,
        changeNonce: now,
        volume: localVolumeRef.current,
        updatedByUid: currentUserId,
        updatedBy: currentUserId,
        activeControllerUid: currentUserId,
        activeControllerName: currentUserName,
        activeControllerRole: effectiveRole,
      });
    },
    [
      checkCanTakeControl,
      roomId,
      currentUserId,
      currentUserName,
      effectiveRole,
      pauseAllMusicAudio,
      resolvePlayableUrl,
      loadTrackIntoAudioElement,
      attemptPlayAudioElement,
      triggerBackgroundUploadIfNeeded,
      syncMusicStateToFirestore,
    ]
  );

  const nextTrack = useCallback(async () => {
    if (!checkCanTakeControl()) return;
    const current = musicStateRef.current;
    const list = myPlaylistRef.current;
    if (!list || list.length === 0) return;

    const currentIdx = list.findIndex(
      (t) => t.id === current.currentTrackId || t.url === current.currentTrackUrl
    );

    let nextIdx = 0;
    if (current.isShuffle && list.length > 1) {
      nextIdx = Math.floor(Math.random() * list.length);
      if (nextIdx === currentIdx) {
        nextIdx = (currentIdx + 1) % list.length;
      }
    } else {
      nextIdx = (currentIdx + 1) % list.length;
    }

    await selectTrack(list[nextIdx]);
  }, [checkCanTakeControl, selectTrack]);

  const prevTrack = useCallback(async () => {
    if (!checkCanTakeControl()) return;
    const current = musicStateRef.current;
    const list = myPlaylistRef.current;
    if (!list || list.length === 0) return;

    const currentIdx = list.findIndex(
      (t) => t.id === current.currentTrackId || t.url === current.currentTrackUrl
    );
    const prevIdx = currentIdx <= 0 ? list.length - 1 : currentIdx - 1;
    await selectTrack(list[prevIdx]);
  }, [checkCanTakeControl, selectTrack]);

  const toggleLoop = useCallback(async () => {
    if (!checkCanTakeControl()) return;
    const current = musicStateRef.current;
    await syncMusicStateToFirestore({
      ...current,
      isLooping: !current.isLooping,
      updatedByUid: currentUserId,
    });
  }, [checkCanTakeControl, currentUserId, syncMusicStateToFirestore]);

  const toggleShuffle = useCallback(async () => {
    if (!checkCanTakeControl()) return;
    const current = musicStateRef.current;
    await syncMusicStateToFirestore({
      ...current,
      isShuffle: !current.isShuffle,
      updatedByUid: currentUserId,
    });
  }, [checkCanTakeControl, currentUserId, syncMusicStateToFirestore]);

  const addTrackToPlaylist = useCallback(
    async (trackInput: Omit<RoomPlaylistTrack, 'id'>, playImmediately: boolean = true) => {
      if (!canControlRef.current) {
        showLockWarning('Sirf Room Host ya Admin apna song add kar sakte hain.');
        return;
      }
      const current = musicStateRef.current;
      const now = Date.now();
      const newTrack: RoomPlaylistTrack = {
        ...trackInput,
        id: `track-${now}-${Math.random().toString(36).slice(2, 6)}`,
        duration: trackInput.duration && trackInput.duration > 0 ? trackInput.duration : 240,
        addedByUid: currentUserId,
      };

      const updatedPlaylist = [...myPlaylistRef.current, newTrack];
      updateMyPrivatePlaylist(updatedPlaylist);

      const canPlayRightNow = playImmediately && checkCanTakeControl();
      if (canPlayRightNow) {
        const reqGen = ++loadGenerationRef.current;
        pauseAllMusicAudio(true);
        localSyncAnchorRef.current = null;
        const nextTrackKey = buildTrackIdentityKey({
          currentTrackId: newTrack.id,
          currentTrackUrl: newTrack.url,
          changeNonce: now,
        });
        const playableUrl = await resolvePlayableUrl(newTrack.id, newTrack.url, true);
        if (reqGen !== loadGenerationRef.current) return;
        const isLocalBlob = Boolean(playableUrl && playableUrl.startsWith('blob:'));

        if (playableUrl) {
          const targetAudio = loadTrackIntoAudioElement(playableUrl, nextTrackKey, now, true);
          if (targetAudio) {
            await attemptPlayAudioElement(targetAudio, 0);
          }
        }
        await syncMusicStateToFirestore({
          ...current,
          currentTrackId: newTrack.id,
          currentTrackUrl: newTrack.url,
          trackId: newTrack.id,
          audioUrl: newTrack.url,
          title: newTrack.title,
          artist: newTrack.artist || 'Custom Audio',
          duration: newTrack.duration,
          isPlaying: true,
          isLocalStream: isLocalBlob,
          playbackPositionSec: 0,
          startedAt: now,
          startedAtServerTime: now,
          pausedAt: null,
          changeNonce: now,
          volume: localVolumeRef.current,
          updatedByUid: currentUserId,
          updatedBy: currentUserId,
          activeControllerUid: currentUserId,
          activeControllerName: currentUserName,
          activeControllerRole: effectiveRole,
          playlist: updatedPlaylist,
        });
      } else {
        setMusicState((prev) => ({
          ...prev,
          playlist: updatedPlaylist,
        }));
      }
    },
    [
      checkCanTakeControl,
      currentUserId,
      currentUserName,
      effectiveRole,
      updateMyPrivatePlaylist,
      pauseAllMusicAudio,
      resolvePlayableUrl,
      loadTrackIntoAudioElement,
      attemptPlayAudioElement,
      showLockWarning,
      syncMusicStateToFirestore,
    ]
  );

  const addMultipleTracksToPlaylist = useCallback(
    async (
      tracksInput: Array<Omit<RoomPlaylistTrack, 'id'>>,
      playFirstImmediately: boolean = true
    ) => {
      if (tracksInput.length === 0) return;
      if (!canControlRef.current) {
        showLockWarning('Sirf Room Host ya Admin apna song add kar sakte hain.');
        return;
      }
      const current = musicStateRef.current;
      const now = Date.now();
      const newTracks: RoomPlaylistTrack[] = tracksInput.map((t, idx) => ({
        ...t,
        id: `track-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        duration: t.duration && t.duration > 0 ? t.duration : 240,
        addedByUid: currentUserId,
      }));

      const updatedPlaylist = [...myPlaylistRef.current, ...newTracks];
      updateMyPrivatePlaylist(updatedPlaylist);
      const firstTrack = newTracks[0];

      const canPlayRightNow = playFirstImmediately && firstTrack && checkCanTakeControl();
      if (canPlayRightNow) {
        const reqGen = ++loadGenerationRef.current;
        pauseAllMusicAudio(true);
        localSyncAnchorRef.current = null;
        const nextTrackKey = buildTrackIdentityKey({
          currentTrackId: firstTrack.id,
          currentTrackUrl: firstTrack.url,
          changeNonce: now,
        });
        const playableUrl = await resolvePlayableUrl(firstTrack.id, firstTrack.url, true);
        if (reqGen !== loadGenerationRef.current) return;
        const isLocalBlob = Boolean(playableUrl && playableUrl.startsWith('blob:'));

        if (playableUrl) {
          const targetAudio = loadTrackIntoAudioElement(playableUrl, nextTrackKey, now, true);
          if (targetAudio) {
            await attemptPlayAudioElement(targetAudio, 0);
          }
        }
        await syncMusicStateToFirestore({
          ...current,
          currentTrackId: firstTrack.id,
          currentTrackUrl: firstTrack.url,
          trackId: firstTrack.id,
          audioUrl: firstTrack.url,
          title: firstTrack.title,
          artist: firstTrack.artist || 'Phone Music',
          duration: firstTrack.duration,
          isPlaying: true,
          isLocalStream: isLocalBlob,
          playbackPositionSec: 0,
          startedAt: now,
          startedAtServerTime: now,
          pausedAt: null,
          changeNonce: now,
          volume: localVolumeRef.current,
          updatedByUid: currentUserId,
          updatedBy: currentUserId,
          activeControllerUid: currentUserId,
          activeControllerName: currentUserName,
          activeControllerRole: effectiveRole,
          playlist: updatedPlaylist,
        });
      } else {
        setMusicState((prev) => ({
          ...prev,
          playlist: updatedPlaylist,
        }));
      }
    },
    [
      checkCanTakeControl,
      currentUserId,
      currentUserName,
      effectiveRole,
      updateMyPrivatePlaylist,
      pauseAllMusicAudio,
      resolvePlayableUrl,
      loadTrackIntoAudioElement,
      attemptPlayAudioElement,
      showLockWarning,
      syncMusicStateToFirestore,
    ]
  );

  /**
   * Import local audio files from phone storage into the user's OWN private playlist,
   * upload audio chunks to Firestore (`rooms/{roomId}/music_blobs/{trackId}/chunks`)
   * so EVERY user in the chatroom hears the synced song cleanly, and start playing
   * immediately when permitted.
   */
  const addLocalFilesToPlaylist = useCallback(
    async (files: FileList | File[], playFirstImmediately: boolean = true): Promise<number> => {
      if (!canControlRef.current) {
        showLockWarning('Sirf Room Host ya Admin apne phone se song add kar sakte hain.');
        return 0;
      }

      const incomingFiles = Array.from(files || []);
      if (incomingFiles.length === 0) return 0;

      const fileArray: File[] = [];
      const rejectedFiles: File[] = [];
      for (const file of incomingFiles) {
        if (!isValidAudioFile(file)) {
          rejectedFiles.push(file);
        } else {
          fileArray.push(file);
        }
      }

      if (rejectedFiles.length > 0) {
        console.warn(
          '[useRoomMusic] Unsupported non-audio file(s) skipped:',
          rejectedFiles.map((f) => ({ name: f.name, type: f.type, size: f.size }))
        );
      }

      if (fileArray.length === 0) {
        throw new Error(
          'Invalid audio file selected. Please choose MP3, M4A, WAV, OGG, AAC, OPUS, or FLAC audio.'
        );
      }

      const probeAudioDuration = (objectUrl: string, fallbackSecs: number = 240): Promise<number> =>
        new Promise((resolve) => {
          const tempAudio = new Audio();
          tempAudio.preload = 'metadata';
          let settled = false;
          let timer: number;
          const finalize = (val: number) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            tempAudio.onloadedmetadata = null;
            tempAudio.ondurationchange = null;
            tempAudio.onerror = null;
            try {
              tempAudio.src = '';
            } catch {}
            resolve(val > 0 && isFinite(val) ? Math.round(val) : fallbackSecs);
          };
          timer = window.setTimeout(() => {
            try {
              if (tempAudio.duration && isFinite(tempAudio.duration) && tempAudio.duration > 0) {
                finalize(tempAudio.duration);
                return;
              }
              if (tempAudio.seekable && tempAudio.seekable.length > 0) {
                const seekEnd = tempAudio.seekable.end(tempAudio.seekable.length - 1);
                if (seekEnd && isFinite(seekEnd) && seekEnd > 0) {
                  finalize(seekEnd);
                  return;
                }
              }
            } catch {}
            finalize(fallbackSecs);
          }, 4500);

          const checkDuration = () => {
            try {
              if (tempAudio.duration && isFinite(tempAudio.duration) && tempAudio.duration > 0) {
                finalize(tempAudio.duration);
                return;
              }
              if (tempAudio.seekable && tempAudio.seekable.length > 0) {
                const seekEnd = tempAudio.seekable.end(tempAudio.seekable.length - 1);
                if (seekEnd && isFinite(seekEnd) && seekEnd > 0) {
                  finalize(seekEnd);
                  return;
                }
              }
            } catch {}
          };

          tempAudio.onloadedmetadata = checkDuration;
          tempAudio.ondurationchange = checkDuration;
          tempAudio.onerror = () => {
            finalize(fallbackSecs);
          };
          try {
            tempAudio.src = objectUrl;
          } catch {
            finalize(fallbackSecs);
          }
        });

      try {
        const now = Date.now();
        const newTracks: RoomPlaylistTrack[] = [];
        const backgroundTasks: Array<{
          trackId: string;
          file: File;
          objectUrl: string;
          mimeType: string;
        }> = [];

        for (let idx = 0; idx < fileArray.length; idx++) {
          const file = fileArray[idx];
          const trackId = `track-${now}-${idx}-${Math.random().toString(36).slice(2, 7)}`;
          const objectUrl = URL.createObjectURL(file);
          const mimeType = inferAudioMimeType(file);
          localTrackBlobCache.set(trackId, objectUrl);
          localTrackFileCache.set(trackId, file);
          localTrackMimeCache.set(trackId, mimeType);

          const cleanTitle =
            file.name
              .replace(AUDIO_FILE_EXTENSION_REGEX, '')
              .replace(/[_-]+/g, ' ')
              .trim() || `Phone Song ${myPlaylistRef.current.length + idx + 1}`;

          // Estimate ~128kbps fallback duration for long audio files (e.g. 1h-2h)
          const estimatedDuration = Math.max(30, Math.round(file.size / 16000));

          // Store portable user-scoped URL in the private playlist so this track works across ALL rooms forever
          const portableUserUrl = currentUserId
            ? `firestore-user-audio://${currentUserId}/${trackId}`
            : roomId
            ? `firestore-audio://${roomId}/${trackId}`
            : objectUrl;

          newTracks.push({
            id: trackId,
            title: cleanTitle,
            artist: 'My Phone Music',
            url: portableUserUrl,
            duration: estimatedDuration,
            category: 'Local File',
            mimeType,
            isLocalFile: true,
            addedByUid: currentUserId,
          });

          backgroundTasks.push({ trackId, file, objectUrl, mimeType });
        }

        // Immediately add all new songs to the user's private playlist synchronously (0ms delay)
        const current = musicStateRef.current;
        const updatedPlaylist = [...myPlaylistRef.current, ...newTracks];
        updateMyPrivatePlaylist(updatedPlaylist);
        setMusicState((prev) => ({
          ...prev,
          playlist: updatedPlaylist,
        }));

        const firstTrack = newTracks[0];

        const uploadTrackTargets = async (
          task: { trackId: string; file: File; mimeType: string },
          showRoomProgress: boolean
        ) => {
          // If file is > MAX_FIRESTORE_AUDIO_BYTES (14MB), skip chunk upload to Firestore.
          // Large files (such as 1h-2h MP3s) stream directly from local blob / IndexedDB cache.
          if (task.file.size > MAX_FIRESTORE_AUDIO_BYTES) {
            return;
          }
          const buf =
            localTrackArrayBufferCache.get(task.trackId) || (await task.file.arrayBuffer());
          localTrackArrayBufferCache.set(task.trackId, buf);
          const mime = task.mimeType;

          if (roomId && buf.byteLength <= MAX_FIRESTORE_AUDIO_BYTES) {
            const roomUploadKey = `${roomId}:${task.trackId}`;
            if (!uploadedTrackIds.has(roomUploadKey) && !inFlightTrackUploads.has(roomUploadKey)) {
              inFlightTrackUploads.add(roomUploadKey);
              if (showRoomProgress) setUploadProgress(1);
              const roomOk = await uploadAudioBufferToFirestoreBlobs(
                'rooms',
                roomId,
                task.trackId,
                buf,
                mime,
                showRoomProgress ? (pct) => setUploadProgress(pct) : undefined
              );
              inFlightTrackUploads.delete(roomUploadKey);
              if (showRoomProgress) setUploadProgress(null);

              if (roomOk) {
                uploadedTrackIds.add(roomUploadKey);
                await updateDoc(doc(db, 'rooms', roomId), {
                  'musicState.blobReadyAt': Date.now(),
                  updatedAt: serverTimestamp(),
                }).catch((err) => {
                  console.error('[useRoomMusic] Failed to mark audio blobReadyAt:', err);
                });
              }
            }
          }

          // Also back up to user's personal cloud vault so the song remains playable in ANY future chatroom
          if (currentUserId && buf.byteLength <= MAX_FIRESTORE_AUDIO_BYTES) {
            const userKey = `user:${currentUserId}:${task.trackId}`;
            if (!uploadedTrackIds.has(userKey) && !inFlightTrackUploads.has(userKey)) {
              inFlightTrackUploads.add(userKey);
              const userOk = await uploadAudioBufferToFirestoreBlobs(
                'users',
                currentUserId,
                task.trackId,
                buf,
                mime
              );
              inFlightTrackUploads.delete(userKey);
              if (userOk) uploadedTrackIds.add(userKey);
            }
          }
        };

        // Only auto-start playback of the newly added song if NO song is currently playing in the room.
        // If a song is already playing, keep playing it uninterrupted and append the new songs to the playlist!
        const isAlreadyPlayingAnySong = Boolean(current.isPlaying && current.currentTrackId);
        const shouldAutoStartFirst =
          playFirstImmediately &&
          Boolean(firstTrack) &&
          !isAlreadyPlayingAnySong &&
          checkCanTakeControl();

        if (shouldAutoStartFirst && firstTrack) {
          if (localVolumeRef.current < 0.05) {
            localVolumeRef.current = 0.8;
            setLocalVolumeState(0.8);
          }
          loadGenerationRef.current += 1;
          pauseAllMusicAudio(true);
          localSyncAnchorRef.current = null;
          const localBlobUrl = localTrackBlobCache.get(firstTrack.id);
          const broadcastFirstUrl = resolveBroadcastUrlForRoom(roomId, firstTrack);
          const nextTrackKey = buildTrackIdentityKey({
            currentTrackId: firstTrack.id,
            currentTrackUrl: broadcastFirstUrl,
            changeNonce: now,
          });

          if (localBlobUrl) {
            const targetAudio = loadTrackIntoAudioElement(localBlobUrl, nextTrackKey, now, true);
            if (targetAudio) {
              attemptPlayAudioElement(targetAudio, 0).catch(() => {});
            }
          }

          // Non-blocking sync to Firestore so ongoing chunk uploads never cause song adding to stall or throw
          syncMusicStateToFirestore(
            {
              ...current,
              currentTrackId: firstTrack.id,
              currentTrackUrl: broadcastFirstUrl,
              trackId: firstTrack.id,
              audioUrl: broadcastFirstUrl,
              title: firstTrack.title,
              artist: firstTrack.artist || 'My Phone Music',
              duration: firstTrack.duration,
              isPlaying: true,
              isLocalStream: true,
              playbackPositionSec: 0,
              startedAt: now,
              startedAtServerTime: now,
              pausedAt: null,
              changeNonce: now,
              volume: localVolumeRef.current,
              updatedByUid: currentUserId,
              updatedBy: currentUserId,
              activeControllerUid: currentUserId,
              activeControllerName: currentUserName,
              activeControllerRole: effectiveRole,
              playlist: updatedPlaylist,
            },
            false
          ).catch(() => {});
        }

        // Background pipeline: probe real audio durations, persist raw audio in IndexedDB, and upload Firestore chunks
        (async () => {
          for (let i = 0; i < backgroundTasks.length; i++) {
            const task = backgroundTasks[i];
            try {
              if (currentUserId) {
                // For files > 14MB, save the File Blob directly into IDB without copying ArrayBuffers into RAM
                if (task.file.size > MAX_FIRESTORE_AUDIO_BYTES) {
                  await saveTrackAudioToIdb(currentUserId, task.trackId, task.file, task.mimeType);
                } else {
                  const rawBuf = await task.file.arrayBuffer();
                  localTrackArrayBufferCache.set(task.trackId, rawBuf);
                  await saveTrackAudioToIdb(currentUserId, task.trackId, rawBuf, task.mimeType);
                }
              }
            } catch {}

            try {
              const fallbackDuration = Math.max(30, Math.round(task.file.size / 16000));
              const realDuration = await probeAudioDuration(task.objectUrl, fallbackDuration);
              if (realDuration && realDuration > 0) {
                const latestList = myPlaylistRef.current.map((t) =>
                  t.id === task.trackId ? { ...t, duration: realDuration } : t
                );
                updateMyPrivatePlaylist(latestList);
                setMusicState((prev) => ({
                  ...prev,
                  duration: prev.currentTrackId === task.trackId ? realDuration : prev.duration,
                  playlist: latestList,
                }));
              }
            } catch {}
          }

          for (let i = 0; i < backgroundTasks.length; i++) {
            try {
              await uploadTrackTargets(
                backgroundTasks[i],
                shouldAutoStartFirst && i === 0
              );
            } catch (uploadErr) {
              setUploadProgress(null);
              console.warn('[useRoomMusic] Background audio chunk upload warning:', uploadErr);
            }
          }
        })();

        return newTracks.length;
      } catch (err) {
        console.error('[useRoomMusic] Error adding local audio files to room playlist:', err);
        throw err;
      }
    },
    [
      checkCanTakeControl,
      currentUserId,
      currentUserName,
      effectiveRole,
      roomId,
      updateMyPrivatePlaylist,
      pauseAllMusicAudio,
      loadTrackIntoAudioElement,
      attemptPlayAudioElement,
      showLockWarning,
      syncMusicStateToFirestore,
    ]
  );

  const removeTrackFromPlaylist = useCallback(
    async (trackId: string) => {
      if (!canControlRef.current) return;
      const current = musicStateRef.current;
      const nextPlaylist = myPlaylistRef.current.filter((t) => t.id !== trackId);
      updateMyPrivatePlaylist(nextPlaylist);
      if (currentUserId) {
        deleteTrackAudioFromIdb(currentUserId, trackId).catch(() => {});
      }

      const isSelfActiveController = current.activeControllerUid === currentUserId;
      const isRemovingCurrent = isSelfActiveController && current.currentTrackId === trackId;

      if (!isSelfActiveController) {
        setMusicState((prev) => ({
          ...prev,
          playlist: nextPlaylist,
        }));
        return;
      }

      if (nextPlaylist.length === 0) {
        pauseAllMusicAudio(true);
        setIsAutoplayBlocked(false);
        setIsSyncingAudio(false);
        setCurrentTimeSec(0);
        setDurationSec(0);
        await syncMusicStateToFirestore({
          ...current,
          currentTrackId: null,
          currentTrackUrl: null,
          title: 'No Song Selected',
          artist: 'Tap ADD to add your song',
          duration: 0,
          isPlaying: false,
          isLocalStream: false,
          playbackPositionSec: 0,
          startedAt: 0,
          startedAtServerTime: 0,
          activeControllerUid: null,
          activeControllerName: null,
          activeControllerRole: null,
          updatedByUid: currentUserId,
          playlist: [],
        });
        return;
      }

      const nextActive = isRemovingCurrent ? nextPlaylist[0] : null;
      const now = Date.now();
      if (isRemovingCurrent) {
        loadGenerationRef.current += 1;
        pauseAllMusicAudio(true);
        localSyncAnchorRef.current = null;
      }

      await syncMusicStateToFirestore({
        ...current,
        ...(nextActive
          ? {
              currentTrackId: nextActive.id,
              currentTrackUrl: nextActive.url,
              trackId: nextActive.id,
              audioUrl: nextActive.url,
              title: nextActive.title,
              artist: nextActive.artist || 'My Phone Music',
              duration: nextActive.duration,
              playbackPositionSec: 0,
              startedAt: now,
              startedAtServerTime: now,
              pausedAt: current.isPlaying ? null : now,
              changeNonce: now,
            }
          : {}),
        updatedByUid: currentUserId,
        updatedBy: currentUserId,
        playlist: nextPlaylist,
      });
    },
    [currentUserId, updateMyPrivatePlaylist, pauseAllMusicAudio, syncMusicStateToFirestore]
  );

  const reorderPlaylistTrack = useCallback(
    async (fromIndex: number, toIndex: number) => {
      if (!canControlRef.current) return;
      const list = myPlaylistRef.current;
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= list.length ||
        toIndex >= list.length
      ) {
        return;
      }
      const nextList = [...list];
      const [moved] = nextList.splice(fromIndex, 1);
      nextList.splice(toIndex, 0, moved);
      updateMyPrivatePlaylist(nextList);
      setMusicState((prev) => ({
        ...prev,
        playlist: nextList,
      }));
    },
    [updateMyPrivatePlaylist]
  );

  return {
    musicState,
    currentTimeSec,
    durationSec,
    localVolume,
    isAutoplayBlocked,
    isSyncingAudio,
    uploadProgress,
    canControlMusic,
    canStopRoomMusic,
    isHostRole,
    myPlaylist,
    isLockedByOther,
    activeControllerLabel,
    lockNotice,
    bindAudioElement,
    unlockAutoplay,
    setLocalVolume,
    playPause,
    stopAndCloseMusic,
    seekTo,
    nextTrack,
    prevTrack,
    selectTrack,
    toggleLoop,
    toggleShuffle,
    addTrackToPlaylist,
    addMultipleTracksToPlaylist,
    addLocalFilesToPlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTrack,
  };
}
