import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { inferAudioMimeType, isValidAudioFile } from '../hooks/useRoomMusic';

// Including application/octet-stream alongside explicit audio extensions prevents Android Chrome's
// SelectFileDialog from treating the input as audio-only and adding Voice Recorder ("Choose an action").
export const DIRECT_AUDIO_PICKER_ACCEPT = 'application/octet-stream,.mp3,.m4a,.wav,.aac,.ogg';

export type ScannedTrackSource = 'capacitor' | 'mediastore' | 'directory' | 'file_picker';

export interface ScannedDeviceTrack {
  id: string;
  title: string;
  artist: string;
  duration: number;
  fileName: string;
  mimeType: string;
  size: number;
  folder: string;
  source: ScannedTrackSource;
  fileUri?: string;
  nativePath?: string;
  nativeDirectory?: Directory;
  scannedAtMs: number;
}

interface StoredScannerRecord extends ScannedDeviceTrack {
  blob?: Blob;
}

const SCANNER_IDB_NAME = 'chatzo_device_music_scanner_v1';
const SCANNER_IDB_STORE = 'scanned_tracks';
const SUPPORTED_AUDIO_EXT_REGEX = /\.(mp3|m4a|wav|aac|ogg|flac|opus)$/i;

// Runtime memory map of Blobs/Files for zero-latency conversion when adding to playlist
const memoryBlobMap = new Map<string, Blob>();

function openScannerDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (database: IDBDatabase | null) => {
      if (!settled) {
        settled = true;
        resolve(database);
      }
    };
    const timeout = window.setTimeout(() => finish(null), 2500);
    try {
      const req = window.indexedDB.open(SCANNER_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SCANNER_IDB_STORE)) {
          db.createObjectStore(SCANNER_IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        window.clearTimeout(timeout);
        finish(req.result);
      };
      req.onerror = () => {
        window.clearTimeout(timeout);
        finish(null);
      };
    } catch {
      window.clearTimeout(timeout);
      finish(null);
    }
  });
}

export function isNativeAndroidCapacitor(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function supportsDirectoryPicker(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function'
  );
}

export function parseTrackMetadataFromFilename(fileName: string): {
  title: string;
  artist: string;
} {
  const base = (fileName || '')
    .replace(SUPPORTED_AUDIO_EXT_REGEX, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!base) {
    return { title: 'Unknown Song', artist: 'Device Music' };
  }

  // Common "Artist - Track Title" pattern
  const dashSplit = base.split(/\s+-\s+/);
  if (dashSplit.length >= 2 && dashSplit[0].length <= 42) {
    const artist = dashSplit[0].trim();
    const title = dashSplit.slice(1).join(' - ').trim();
    if (artist && title) {
      return { title, artist };
    }
  }

  return { title: base, artist: 'Device Music' };
}

function buildDeterministicTrackId(
  source: ScannedTrackSource,
  folder: string,
  fileName: string,
  size: number
): string {
  const raw = `${source}|${folder.toLowerCase()}|${fileName.toLowerCase()}|${size}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash * 31 + raw.charCodeAt(i)) | 0;
  }
  return `scan_${source}_${Math.abs(hash).toString(36)}_${size.toString(36)}`;
}

export function probeAudioDurationFromUrl(
  srcUrl: string,
  timeoutMs = 4500,
  fallbackSecs = 0
): Promise<number> {
  return new Promise((resolve) => {
    if (!srcUrl || typeof Audio === 'undefined') {
      resolve(fallbackSecs);
      return;
    }
    const audio = new Audio();
    audio.preload = 'metadata';
    let done = false;
    let timer: number;
    const finish = (val: number) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.ondurationchange = null;
      audio.onerror = null;
      try {
        audio.src = '';
      } catch {}
      const finalVal = val > 0 && Number.isFinite(val) ? Math.round(val) : fallbackSecs;
      resolve(finalVal);
    };

    timer = window.setTimeout(() => {
      try {
        if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
          finish(audio.duration);
          return;
        }
        if (audio.seekable && audio.seekable.length > 0) {
          const seekEnd = audio.seekable.end(audio.seekable.length - 1);
          if (seekEnd && Number.isFinite(seekEnd) && seekEnd > 0) {
            finish(seekEnd);
            return;
          }
        }
      } catch {}
      finish(fallbackSecs);
    }, timeoutMs);

    const checkDuration = () => {
      try {
        if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
          finish(audio.duration);
          return;
        }
        if (audio.seekable && audio.seekable.length > 0) {
          const seekEnd = audio.seekable.end(audio.seekable.length - 1);
          if (seekEnd && Number.isFinite(seekEnd) && seekEnd > 0) {
            finish(seekEnd);
            return;
          }
        }
      } catch {}
    };

    audio.onloadedmetadata = checkDuration;
    audio.ondurationchange = checkDuration;
    audio.onerror = () => {
      finish(fallbackSecs);
    };

    try {
      audio.src = srcUrl;
    } catch {
      finish(fallbackSecs);
    }
  });
}

async function probeFileDuration(fileOrBlob: Blob): Promise<number> {
  // Estimate ~128kbps (16KB/s) fallback duration if probing times out or VBR index is sparse
  const fallbackSecs = Math.max(30, Math.round(fileOrBlob.size / 16000));
  if (typeof URL === 'undefined' || !URL.createObjectURL) return fallbackSecs;
  const objUrl = URL.createObjectURL(fileOrBlob);
  try {
    return await probeAudioDurationFromUrl(objUrl, 4500, fallbackSecs);
  } finally {
    try {
      URL.revokeObjectURL(objUrl);
    } catch {}
  }
}

export async function saveScannedTracksToCache(records: StoredScannerRecord[]): Promise<void> {
  if (records.length === 0) return;
  for (const rec of records) {
    if (rec.blob) {
      memoryBlobMap.set(rec.id, rec.blob);
    }
  }
  const db = await openScannerDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(SCANNER_IDB_STORE, 'readwrite');
      const store = tx.objectStore(SCANNER_IDB_STORE);
      for (const rec of records) {
        store.put(rec);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadCachedScannedTracks(): Promise<ScannedDeviceTrack[]> {
  const db = await openScannerDb();
  if (!db) return [];
  return new Promise<ScannedDeviceTrack[]>((resolve) => {
    try {
      const tx = db.transaction(SCANNER_IDB_STORE, 'readonly');
      const store = tx.objectStore(SCANNER_IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (Array.isArray(req.result) ? req.result : []) as StoredScannerRecord[];
        const tracks: ScannedDeviceTrack[] = rows
          .sort((a, b) => (b.scannedAtMs || 0) - (a.scannedAtMs || 0))
          .map((row) => {
            if (row.blob) {
              memoryBlobMap.set(row.id, row.blob);
            }
            const { blob: _blob, ...meta } = row;
            return meta;
          });
        resolve(tracks);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function clearCachedScannedTracks(): Promise<void> {
  memoryBlobMap.clear();
  const db = await openScannerDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(SCANNER_IDB_STORE, 'readwrite');
      tx.objectStore(SCANNER_IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function isSupportedAudioFileName(name: string): boolean {
  return SUPPORTED_AUDIO_EXT_REGEX.test((name || '').trim());
}

function inferMimeFromName(name: string): string {
  const lower = (name || '').toLowerCase();
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.aac')) return 'audio/aac';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.flac')) return 'audio/flac';
  if (lower.endsWith('.opus')) return 'audio/opus';
  return 'audio/mpeg';
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const cleaned = base64.includes(',') ? base64.split(',').pop() || '' : base64;
  const binary = window.atob(cleaned);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

/**
 * Scans native Android storage folders (Music, Download, Downloads, Audio, Podcasts, etc.)
 * via Capacitor Filesystem (and optional native MediaStore bridge if registered in the APK).
 */
export async function scanCapacitorAndroidMusic(
  onProgress?: (statusText: string) => void
): Promise<{ tracks: ScannedDeviceTrack[]; permissionDenied: boolean; notice?: string }> {
  if (!isNativeAndroidCapacitor()) {
    return { tracks: [], permissionDenied: false };
  }

  const collected = new Map<string, ScannedDeviceTrack>();

  // 1. Check for optional native MediaStore audio plugin if bundled in the Android APK
  try {
    const capAny = Capacitor as unknown as {
      Plugins?: Record<string, Record<string, (...args: unknown[]) => Promise<unknown>>>;
    };
    const mediaPlugin =
      capAny.Plugins?.MediaStore ||
      capAny.Plugins?.AudioScanner ||
      capAny.Plugins?.MusicControlsScanner;
    if (mediaPlugin) {
      const queryFn =
        mediaPlugin.getAudioFiles ||
        mediaPlugin.scanAudio ||
        mediaPlugin.listAudio ||
        mediaPlugin.queryAudio;
      if (typeof queryFn === 'function') {
        onProgress?.('Scanning Android MediaStore audio library...');
        const res = (await queryFn.call(mediaPlugin)) as {
          tracks?: Array<Record<string, unknown>>;
          files?: Array<Record<string, unknown>>;
          items?: Array<Record<string, unknown>>;
        };
        const list = res?.tracks || res?.files || res?.items || [];
        for (const item of list) {
          const uri = String(item.uri || item.fileUri || item.path || '');
          const fileName = String(item.fileName || item.displayName || item.title || 'song.mp3');
          if (!uri) continue;
          const parsed = parseTrackMetadataFromFilename(fileName);
          const title = String(item.title || parsed.title).trim();
          const artist = String(item.artist || parsed.artist || 'Device Music').trim();
          const rawDur = Number(item.duration || 0);
          const durationSec = rawDur > 10000 ? Math.round(rawDur / 1000) : Math.round(rawDur);
          const size = Number(item.size || 0);
          const folder = String(item.folder || item.album || 'Android MediaStore');
          const id = buildDeterministicTrackId('mediastore', folder, fileName, size);
          collected.set(id, {
            id,
            title,
            artist,
            duration: durationSec,
            fileName,
            mimeType: String(item.mimeType || inferMimeFromName(fileName)),
            size,
            folder,
            source: 'mediastore',
            fileUri: uri,
            scannedAtMs: Date.now(),
          });
        }
      }
    }
  } catch (err) {
    console.warn('[DeviceMusicScanner] Optional MediaStore bridge skipped:', err);
  }

  // 2. Request storage permission for Capacitor Filesystem (READ_MEDIA_AUDIO / READ_EXTERNAL_STORAGE)
  let permissionDenied = false;
  try {
    onProgress?.('Checking Android audio storage permission...');
    const permStatus = await Filesystem.checkPermissions();
    if (permStatus.publicStorage !== 'granted') {
      const requested = await Filesystem.requestPermissions();
      if (requested.publicStorage !== 'granted') {
        permissionDenied = true;
      }
    }
  } catch (err) {
    console.warn('[DeviceMusicScanner] Filesystem permission check notice:', err);
  }

  // 3. Scan standard Android Music, Download, WhatsApp, and custom user audio folders recursively
  const scanRoots: Array<{ directory: Directory; path: string; label: string }> = [
    { directory: Directory.ExternalStorage, path: 'Music', label: 'Music' },
    { directory: Directory.ExternalStorage, path: 'Download', label: 'Download' },
    { directory: Directory.ExternalStorage, path: 'Downloads', label: 'Downloads' },
    { directory: Directory.ExternalStorage, path: 'Audio', label: 'Audio' },
    { directory: Directory.ExternalStorage, path: 'Songs', label: 'Songs' },
    { directory: Directory.ExternalStorage, path: 'Podcasts', label: 'Podcasts' },
    { directory: Directory.ExternalStorage, path: 'Audiobooks', label: 'Audiobooks' },
    { directory: Directory.ExternalStorage, path: 'Recordings', label: 'Recordings' },
    { directory: Directory.ExternalStorage, path: 'Snaptube', label: 'Snaptube' },
    { directory: Directory.ExternalStorage, path: 'VidMate', label: 'VidMate' },
    { directory: Directory.ExternalStorage, path: 'Bluetooth', label: 'Bluetooth' },
    {
      directory: Directory.ExternalStorage,
      path: 'WhatsApp/Media/WhatsApp Audio',
      label: 'WhatsApp Audio',
    },
    {
      directory: Directory.ExternalStorage,
      path: 'Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Audio',
      label: 'WhatsApp Audio',
    },
    { directory: Directory.Documents, path: '', label: 'Documents' },
    { directory: Directory.Data, path: '', label: 'App Audio' },
  ];

  const SKIP_ROOT_FOLDERS = new Set([
    'android',
    'dcim',
    'pictures',
    'movies',
    'alarms',
    'notifications',
    'ringtones',
    'lost.dir',
    'miui',
    'coloros',
  ]);
  const visitedPaths = new Set<string>();

  const MAX_DEPTH = 3;
  const MAX_TRACKS = 500;

  const walkFolder = async (
    directory: Directory,
    relPath: string,
    label: string,
    depth: number
  ): Promise<void> => {
    if (depth > MAX_DEPTH || collected.size >= MAX_TRACKS) return;
    const visitKey = `${directory}:${relPath.toLowerCase()}`;
    if (visitedPaths.has(visitKey)) return;
    visitedPaths.add(visitKey);

    try {
      const listing = await Filesystem.readdir({ directory, path: relPath });
      const entries = Array.isArray(listing.files) ? listing.files : [];
      for (const entry of entries) {
        if (collected.size >= MAX_TRACKS) break;
        const entryName = typeof entry === 'string' ? entry : entry.name;
        if (!entryName || entryName.startsWith('.')) continue;

        const entryPath = relPath ? `${relPath}/${entryName}` : entryName;
        const entryType = typeof entry === 'string' ? 'file' : entry.type;

        if (entryType === 'directory') {
          if (depth === 0 && !relPath && SKIP_ROOT_FOLDERS.has(entryName.toLowerCase())) {
            continue;
          }
          await walkFolder(directory, entryPath, entryName, depth + 1);
          continue;
        }

        if (!isSupportedAudioFileName(entryName)) continue;

        let uri = typeof entry === 'object' && entry.uri ? entry.uri : '';
        if (!uri) {
          try {
            const uriRes = await Filesystem.getUri({ directory, path: entryPath });
            uri = uriRes.uri;
          } catch {
            uri = entryPath;
          }
        }

        const size = typeof entry === 'object' && typeof entry.size === 'number' ? entry.size : 0;
        const parsed = parseTrackMetadataFromFilename(entryName);
        const id = buildDeterministicTrackId('capacitor', label, entryName, size);

        if (!collected.has(id)) {
          collected.set(id, {
            id,
            title: parsed.title,
            artist: parsed.artist,
            duration: 0,
            fileName: entryName,
            mimeType: inferMimeFromName(entryName),
            size,
            folder: label,
            source: 'capacitor',
            fileUri: uri,
            nativePath: entryPath,
            nativeDirectory: directory,
            scannedAtMs: Date.now(),
          });
        }
      }
    } catch {
      // Folder may not exist on this Android device — skip silently
    }
  };

  for (const root of scanRoots) {
    if (collected.size >= MAX_TRACKS) break;
    onProgress?.(`Scanning ${root.label}...`);
    await walkFolder(root.directory, root.path, root.label, 0);
  }

  // Also scan any remaining custom top-level folders in Internal Storage (skipping system/photo dirs)
  if (collected.size < MAX_TRACKS) {
    onProgress?.('Scanning phone storage folders...');
    await walkFolder(Directory.ExternalStorage, '', 'Phone Storage', 0);
  }

  const tracks = Array.from(collected.values()).sort((a, b) => a.title.localeCompare(b.title));

  // Probe durations for the first 30 tracks in small batches using Capacitor.convertFileSrc
  const probeTargets = tracks.filter((t) => !t.duration && t.fileUri).slice(0, 30);
  for (let i = 0; i < probeTargets.length; i += 4) {
    const batch = probeTargets.slice(i, i + 4);
    await Promise.all(
      batch.map(async (track) => {
        try {
          const webSrc = Capacitor.convertFileSrc(track.fileUri!);
          const dur = await probeAudioDurationFromUrl(webSrc, 1200);
          if (dur > 0) {
            track.duration = dur;
          }
        } catch {}
      })
    );
  }

  if (tracks.length > 0) {
    await saveScannedTracksToCache(tracks);
  }

  return {
    tracks,
    permissionDenied,
    notice:
      tracks.length === 0 && permissionDenied
        ? 'Allow Audio/Storage permission in Android settings or tap "Browse Files" below.'
        : undefined,
  };
}

/**
 * Web / PWA folder scanner using the File System Access API (`showDirectoryPicker`) where supported.
 */
export async function scanFolderWithDirectoryPicker(
  onProgress?: (statusText: string) => void
): Promise<{ tracks: ScannedDeviceTrack[]; cancelled: boolean; unsupported?: boolean }> {
  if (!supportsDirectoryPicker()) {
    return { tracks: [], cancelled: false, unsupported: true };
  }

  try {
    const pickerFn = (
      window as unknown as {
        showDirectoryPicker: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<any>;
      }
    ).showDirectoryPicker;
    const rootHandle = await pickerFn({ mode: 'read' });
    const records: StoredScannerRecord[] = [];
    const MAX_FILES = 300;
    const MAX_DEPTH = 4;

    const traverse = async (dirHandle: any, folderLabel: string, depth: number): Promise<void> => {
      if (depth > MAX_DEPTH || records.length >= MAX_FILES) return;
      onProgress?.(`Scanning folder "${folderLabel}"...`);
      for await (const [, handle] of dirHandle.entries()) {
        if (records.length >= MAX_FILES) break;
        if (handle.kind === 'directory') {
          await traverse(handle, handle.name || folderLabel, depth + 1);
        } else if (handle.kind === 'file') {
          if (!isSupportedAudioFileName(handle.name || '')) continue;
          try {
            const file: File = await handle.getFile();
            if (!isValidAudioFile(file)) continue;
            const parsed = parseTrackMetadataFromFilename(file.name);
            const duration = await probeFileDuration(file);
            const id = buildDeterministicTrackId('directory', folderLabel, file.name, file.size);
            records.push({
              id,
              title: parsed.title,
              artist: parsed.artist,
              duration,
              fileName: file.name,
              mimeType: inferAudioMimeType(file),
              size: file.size,
              folder: folderLabel,
              source: 'directory',
              scannedAtMs: Date.now(),
              blob: file,
            });
          } catch {}
        }
      }
    };

    await traverse(rootHandle, rootHandle.name || 'Music Folder', 0);

    if (records.length > 0) {
      await saveScannedTracksToCache(records);
    }

    const tracks: ScannedDeviceTrack[] = records.map(({ blob: _b, ...meta }) => meta);
    return { tracks, cancelled: false };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return { tracks: [], cancelled: true };
    }
    throw err;
  }
}

/**
 * Ingests multi-selected MP3/audio Files from `<input type="file" accept="..." multiple>`,
 * caches them into IndexedDB, and returns ScannedDeviceTrack metadata.
 */
export async function ingestPickedAudioFiles(
  files: File[],
  onProgress?: (statusText: string) => void
): Promise<{ tracks: ScannedDeviceTrack[]; skippedCount: number }> {
  const valid = files.filter((f) => isValidAudioFile(f));
  const skippedCount = files.length - valid.length;
  const records: StoredScannerRecord[] = [];

  for (let i = 0; i < valid.length; i++) {
    const file = valid[i];
    onProgress?.(`Reading song ${i + 1} of ${valid.length}...`);
    const parsed = parseTrackMetadataFromFilename(file.name);
    const duration = await probeFileDuration(file);
    const folder = 'Device Files';
    const id = buildDeterministicTrackId('file_picker', folder, file.name, file.size);
    records.push({
      id,
      title: parsed.title,
      artist: parsed.artist,
      duration,
      fileName: file.name,
      mimeType: inferAudioMimeType(file),
      size: file.size,
      folder,
      source: 'file_picker',
      scannedAtMs: Date.now(),
      blob: file,
    });
  }

  if (records.length > 0) {
    await saveScannedTracksToCache(records);
  }

  return {
    tracks: records.map(({ blob: _b, ...meta }) => meta),
    skippedCount,
  };
}

async function loadBlobFromScannerIdb(trackId: string): Promise<Blob | null> {
  const mem = memoryBlobMap.get(trackId);
  if (mem) return mem;
  const db = await openScannerDb();
  if (!db) return null;
  return new Promise<Blob | null>((resolve) => {
    try {
      const tx = db.transaction(SCANNER_IDB_STORE, 'readonly');
      const req = tx.objectStore(SCANNER_IDB_STORE).get(trackId);
      req.onsuccess = () => {
        const row = req.result as StoredScannerRecord | undefined;
        if (row?.blob) {
          memoryBlobMap.set(trackId, row.blob);
          resolve(row.blob);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Resolves a scanned device track (from IndexedDB cache or Android Capacitor Filesystem / MediaStore URI)
 * into a standard browser `File` object so `useRoomMusic.addLocalFilesToPlaylist` handles
 * IndexedDB storage, room sync, and WebRTC playback seamlessly.
 */
export async function loadScannedTrackAsFile(track: ScannedDeviceTrack): Promise<File | null> {
  // 1. Check in-memory / IndexedDB cached Blob first (Web/PWA folder scan or previous file pick)
  const cachedBlob = await loadBlobFromScannerIdb(track.id);
  if (cachedBlob && cachedBlob.size > 0) {
    if (cachedBlob instanceof File) return cachedBlob;
    return new File([cachedBlob], track.fileName || `${track.title}.mp3`, {
      type: track.mimeType || cachedBlob.type || 'audio/mpeg',
    });
  }

  // 2. Native Android Capacitor URI / Filesystem read
  if (isNativeAndroidCapacitor()) {
    // Prefer Capacitor.convertFileSrc fetch (avoids base64 memory spike on large MP3s)
    if (track.fileUri) {
      try {
        const webUrl = Capacitor.convertFileSrc(track.fileUri);
        const resp = await fetch(webUrl);
        if (resp.ok) {
          const blob = await resp.blob();
          if (blob.size > 0) {
            return new File([blob], track.fileName || `${track.title}.mp3`, {
              type: track.mimeType || blob.type || 'audio/mpeg',
            });
          }
        }
      } catch (err) {
        console.warn('[DeviceMusicScanner] convertFileSrc fetch fallback to Filesystem.readFile:', err);
      }
    }

    if (track.nativePath && track.nativeDirectory) {
      try {
        const readRes = await Filesystem.readFile({
          directory: track.nativeDirectory,
          path: track.nativePath,
        });
        if (typeof readRes.data === 'string' && readRes.data.length > 0) {
          const blob = base64ToBlob(readRes.data, track.mimeType || 'audio/mpeg');
          return new File([blob], track.fileName || `${track.title}.mp3`, {
            type: track.mimeType || 'audio/mpeg',
          });
        } else if (readRes.data instanceof Blob) {
          return new File([readRes.data], track.fileName || `${track.title}.mp3`, {
            type: track.mimeType || 'audio/mpeg',
          });
        }
      } catch (err) {
        console.error('[DeviceMusicScanner] Failed to read native Android audio file:', err);
      }
    }
  }

  return null;
}
