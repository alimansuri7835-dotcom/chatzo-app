import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { LookedUpUserForGrant } from './entryStudioService';

export type FrameStudioCategory = 'vip' | 'cp' | 'role' | 'event' | 'store';
export type FrameStudioMediaType =
  | 'png'
  | 'webp'
  | 'apng'
  | 'gif'
  | 'mp4'
  | 'webm'
  | 'svga';

export const FRAME_SCALE_MIN = 0.6;
export const FRAME_SCALE_MAX = 1.6;
export const FRAME_SCALE_DEFAULT = 1.0;

export const FRAME_NAME_OFFSET_MIN = -25;
export const FRAME_NAME_OFFSET_MAX = 25;
export const FRAME_NAME_OFFSET_DEFAULT = 0;

export interface FrameStudioConfig {
  url: string;
  mediaType: FrameStudioMediaType;
  maskInnerPct: number;
  maskOuterPct: number;
  useVideoBlend: boolean;
  /** Toggleable luma/alpha-key fallback for URLs with a solid black background (off by default for alpha formats). */
  removeBlackBgFallback?: boolean;
  /** Frame transform scale (0.6x–1.6x, default 1.0x) applied around center without resizing avatar/seat. */
  frameScale?: number;
  /** Show styled purple ribbon name overlay over the frame's lower ribbon. */
  showNameOverlay?: boolean;
  /** Custom horizontal offset (% of frame width, -25..25) for the name ribbon badge. */
  nameOffsetX?: number;
  /** Custom vertical offset (% of frame height, -25..25, relative to bottom-[15%]) for the name ribbon badge. */
  nameOffsetY?: number;
  name?: string;
}

export interface FrameStudioItem extends FrameStudioConfig {
  id: string;
  name: string;
  category: FrameStudioCategory;
  price: number;
  durationDays: number;
  isActive: boolean;
  createdBy: string;
  createdAt?: any;
}

export interface CreateFrameStudioInput {
  name: string;
  category: FrameStudioCategory;
  price: number;
  mediaType: FrameStudioMediaType;
  url: string;
  durationDays: number;
  maskInnerPct: number;
  maskOuterPct: number;
  useVideoBlend: boolean;
  removeBlackBgFallback?: boolean;
  frameScale?: number;
  showNameOverlay?: boolean;
  nameOffsetX?: number;
  nameOffsetY?: number;
}

const FRAMES_COLLECTION = 'frames';

export function clampFrameScale(raw?: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return FRAME_SCALE_DEFAULT;
  return Math.max(FRAME_SCALE_MIN, Math.min(FRAME_SCALE_MAX, Math.round(num * 100) / 100));
}

export function clampFrameNameOffset(raw?: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return FRAME_NAME_OFFSET_DEFAULT;
  return Math.max(
    FRAME_NAME_OFFSET_MIN,
    Math.min(FRAME_NAME_OFFSET_MAX, Math.round(num * 10) / 10)
  );
}

export function isValidHttpsUrl(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed.startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Detects frame media type from an HTTPS URL's pathname/query while preserving
 * an explicit fallback when the URL has no recognizable extension (e.g. signed CDN links).
 */
export function detectFrameStudioMediaType(
  url?: string,
  fallback: FrameStudioMediaType = 'png'
): FrameStudioMediaType {
  const raw = String(url || '').trim().toLowerCase();
  if (raw) {
    let pathname = raw.split('?')[0].split('#')[0];
    let search = '';
    try {
      const parsed = new URL(raw);
      pathname = parsed.pathname.toLowerCase();
      search = parsed.search.toLowerCase();
    } catch {
      const qIdx = raw.indexOf('?');
      if (qIdx >= 0) search = raw.slice(qIdx);
    }

    if (pathname.endsWith('.svga') || search.includes('format=svga') || search.includes('f_svga')) {
      return 'svga';
    }
    if (pathname.endsWith('.webm') || search.includes('format=webm') || search.includes('f_webm')) {
      return 'webm';
    }
    if (
      pathname.endsWith('.mp4') ||
      pathname.endsWith('.m4v') ||
      search.includes('format=mp4') ||
      search.includes('f_mp4')
    ) {
      return 'mp4';
    }
    if (pathname.endsWith('.apng') || search.includes('format=apng') || search.includes('f_apng')) {
      return 'apng';
    }
    if (pathname.endsWith('.webp') || search.includes('format=webp') || search.includes('f_webp')) {
      return 'webp';
    }
    if (pathname.endsWith('.gif') || search.includes('format=gif') || search.includes('f_gif')) {
      return 'gif';
    }
    if (pathname.endsWith('.png') || search.includes('format=png') || search.includes('f_png')) {
      return 'png';
    }
  }
  return fallback;
}

export function isFrameVideoType(mediaType?: string, url?: string): boolean {
  const resolved = url
    ? detectFrameStudioMediaType(url, (String(mediaType || 'png').toLowerCase() as FrameStudioMediaType))
    : String(mediaType || '').toLowerCase();
  return resolved === 'mp4' || resolved === 'webm';
}

export function isFrameSvgaType(mediaType?: string, url?: string): boolean {
  const resolved = url
    ? detectFrameStudioMediaType(url, (String(mediaType || 'png').toLowerCase() as FrameStudioMediaType))
    : String(mediaType || '').toLowerCase();
  return resolved === 'svga';
}

export function isFrameRasterAnimatedType(mediaType?: string, url?: string): boolean {
  const resolved = url
    ? detectFrameStudioMediaType(url, (String(mediaType || 'png').toLowerCase() as FrameStudioMediaType))
    : String(mediaType || '').toLowerCase();
  return resolved === 'webp' || resolved === 'apng' || resolved === 'gif';
}

export function isFrameAnimatedType(mediaType?: string, url?: string): boolean {
  return (
    isFrameVideoType(mediaType, url) ||
    isFrameSvgaType(mediaType, url) ||
    isFrameRasterAnimatedType(mediaType, url)
  );
}

export function buildVideoRingMask(innerPct: number, outerPct: number): string {
  const inner = Math.max(0, Math.min(80, Math.round(innerPct)));
  const outer = Math.max(inner + 10, Math.min(100, Math.round(outerPct)));
  const innerSoft = Math.min(outer - 6, inner + 4);
  const outerSoft = Math.max(innerSoft + 1, outer - 6);
  return `radial-gradient(circle, transparent ${inner}%, black ${innerSoft}%, black ${outerSoft}%, transparent ${outer}%)`;
}

export const STATIC_FRAME_OUTER_FADE_MASK =
  'radial-gradient(circle, black 82%, transparent 100%)';

function normalizeMediaType(raw: unknown): FrameStudioMediaType {
  const m = String(raw || 'png').toLowerCase();
  if (
    m === 'webp' ||
    m === 'apng' ||
    m === 'gif' ||
    m === 'mp4' ||
    m === 'webm' ||
    m === 'svga'
  ) {
    return m;
  }
  return 'png';
}

function parseFrameDoc(id: string, data: Record<string, any>): FrameStudioItem | null {
  const url = typeof data.url === 'string' ? data.url.trim() : '';
  if (!url.startsWith('https://')) return null;
  const rawCategory = String(data.category || 'vip').toLowerCase();
  const category: FrameStudioCategory =
    rawCategory === 'cp' ||
    rawCategory === 'role' ||
    rawCategory === 'event' ||
    rawCategory === 'store'
      ? rawCategory
      : 'vip';
  const explicitMedia = normalizeMediaType(data.mediaType);
  const mediaType = detectFrameStudioMediaType(url, explicitMedia);
  const isVideo = isFrameVideoType(mediaType);

  // Preserve real alpha transparency by default for non-video animated formats.
  // Video frames default to existing useVideoBlend setting for backwards compatibility.
  const removeBlackBgFallback =
    typeof data.removeBlackBgFallback === 'boolean'
      ? data.removeBlackBgFallback
      : isVideo
      ? data.useVideoBlend !== false
      : false;

  return {
    id,
    name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : 'Untitled Frame',
    category,
    price: Number.isFinite(Number(data.price)) && Number(data.price) >= 0 ? Math.round(Number(data.price)) : 0,
    mediaType,
    url,
    durationDays:
      Number.isFinite(Number(data.durationDays)) && Number(data.durationDays) > 0
        ? Math.round(Number(data.durationDays))
        : 30,
    maskInnerPct:
      Number.isFinite(Number(data.maskInnerPct))
        ? Math.max(15, Math.min(55, Math.round(Number(data.maskInnerPct))))
        : 33,
    maskOuterPct:
      Number.isFinite(Number(data.maskOuterPct))
        ? Math.max(55, Math.min(100, Math.round(Number(data.maskOuterPct))))
        : 74,
    useVideoBlend: data.useVideoBlend !== false,
    removeBlackBgFallback,
    frameScale: clampFrameScale(data.frameScale),
    showNameOverlay:
      typeof data.showNameOverlay === 'boolean' ? data.showNameOverlay : undefined,
    nameOffsetX: clampFrameNameOffset(data.nameOffsetX),
    nameOffsetY: clampFrameNameOffset(data.nameOffsetY),
    isActive: data.isActive !== false,
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '78350001',
    createdAt: data.createdAt,
  };
}

export function subscribeToFrames(
  onUpdate: (frames: FrameStudioItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(collection(db, FRAMES_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: FrameStudioItem[] = [];
      snapshot.forEach((docSnap) => {
        const parsed = parseFrameDoc(docSnap.id, docSnap.data() || {});
        if (parsed) items.push(parsed);
      });
      onUpdate(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}

// Shared singleton subscription so AvatarWithFrame instances across room seats, profile,
// and leaderboards do NOT open duplicate Firestore listeners.
let sharedFrames: FrameStudioItem[] = [];
let sharedUnsub: (() => void) | null = null;
const sharedListeners = new Set<(frames: FrameStudioItem[]) => void>();

function ensureSharedFramesListener() {
  if (sharedUnsub) return;
  sharedUnsub = subscribeToFrames(
    (items) => {
      sharedFrames = items;
      sharedListeners.forEach((cb) => cb(items));
    },
    () => {}
  );
}

export function useStudioFramesCatalog(): FrameStudioItem[] {
  const [frames, setFrames] = useState<FrameStudioItem[]>(sharedFrames);

  useEffect(() => {
    ensureSharedFramesListener();
    setFrames(sharedFrames);
    sharedListeners.add(setFrames);
    return () => {
      sharedListeners.delete(setFrames);
    };
  }, []);

  return frames;
}

export function findActiveStudioFrameByIdOrUrl(
  frames: FrameStudioItem[],
  frameIdOrUrl?: string
): FrameStudioItem | null {
  if (!frameIdOrUrl || !frames.length) return null;
  const target = frameIdOrUrl.trim();
  if (!target) return null;
  return (
    frames.find((f) => f.isActive && f.id === target) ||
    frames.find((f) => f.isActive && f.url === target) ||
    null
  );
}

export async function createFrameDoc(input: CreateFrameStudioInput): Promise<string> {
  const name = input.name.trim();
  const url = input.url.trim();
  if (!name) {
    throw new Error('Frame name is required.');
  }
  if (!isValidHttpsUrl(url)) {
    throw new Error('Frame URL must start with "https://" and be a valid URL.');
  }

  const resolvedMediaType = detectFrameStudioMediaType(url, input.mediaType);
  const isVideo = isFrameVideoType(resolvedMediaType);
  const safeScale = clampFrameScale(input.frameScale);
  const removeBlackBgFallback =
    typeof input.removeBlackBgFallback === 'boolean'
      ? input.removeBlackBgFallback
      : isVideo
      ? Boolean(input.useVideoBlend)
      : false;

  const ref = await addDoc(collection(db, FRAMES_COLLECTION), {
    name,
    category: input.category,
    price: Number.isFinite(input.price) && input.price >= 0 ? Math.round(input.price) : 0,
    mediaType: resolvedMediaType,
    url,
    durationDays:
      Number.isFinite(input.durationDays) && input.durationDays > 0
        ? Math.round(input.durationDays)
        : 30,
    maskInnerPct: Math.max(15, Math.min(55, Math.round(input.maskInnerPct))),
    maskOuterPct: Math.max(55, Math.min(100, Math.round(input.maskOuterPct))),
    useVideoBlend: removeBlackBgFallback,
    removeBlackBgFallback,
    frameScale: safeScale,
    showNameOverlay: input.showNameOverlay !== false,
    nameOffsetX: clampFrameNameOffset(input.nameOffsetX),
    nameOffsetY: clampFrameNameOffset(input.nameOffsetY),
    isActive: true,
    createdBy: '78350001',
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function toggleFrameActive(frameId: string, isActive: boolean): Promise<void> {
  await updateDoc(doc(db, FRAMES_COLLECTION, frameId), {
    isActive: Boolean(isActive),
  });
}

export async function deleteFrameDoc(frameId: string): Promise<void> {
  await deleteDoc(doc(db, FRAMES_COLLECTION, frameId));
}

export type FrameGrantFilterType = 'event_participants' | 'all_active_users' | 'vip_min_level';

export interface FrameGrantLogItem {
  id: string;
  kind: 'direct' | 'event';
  frameId: string;
  targetLabel: string;
  expiresAtMs: number | null;
  equipped?: boolean;
  createdAtMs: number;
}

const EVENT_FRAME_GRANTS_COLLECTION = 'eventFrameGrants';
const FRAME_GRANT_LOGS_COLLECTION = 'frameGrantLogs';

function toMillis(val: any): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (typeof val?.toMillis === 'function') return val.toMillis();
  if (typeof val?.seconds === 'number') return val.seconds * 1000;
  return 0;
}

/**
 * Grant a saved Frame Studio frame directly to a specific user via Firestore batch.
 * Writes ownership under `users/{userDocId}/frames/{frameId}` and optionally equips it
 * as `activeAvatarFrame` + `avatarFrame`.
 */
export async function grantFrameToSpecificUser(params: {
  frame: FrameStudioItem;
  targetUser: LookedUpUserForGrant;
  validityDays: number;
  autoEquip: boolean;
}): Promise<{ expiresAt: number }> {
  const { frame, targetUser, validityDays, autoEquip } = params;
  const safeDays =
    Number.isFinite(validityDays) && validityDays > 0
      ? Math.round(validityDays)
      : frame.durationDays || 30;
  const expiresAt = Date.now() + safeDays * 24 * 60 * 60 * 1000;
  const safeScale = clampFrameScale(frame.frameScale);
  const removeBlackBgFallback =
    typeof frame.removeBlackBgFallback === 'boolean'
      ? frame.removeBlackBgFallback
      : isFrameVideoType(frame.mediaType)
      ? Boolean(frame.useVideoBlend)
      : false;

  const batch = writeBatch(db);
  const userFrameRef = doc(db, 'users', targetUser.docId, 'frames', frame.id);

  batch.set(
    userFrameRef,
    {
      frameId: frame.id,
      name: frame.name,
      category: frame.category,
      url: frame.url,
      mediaType: frame.mediaType,
      frameScale: safeScale,
      showNameOverlay: frame.showNameOverlay === true,
      nameOffsetX: clampFrameNameOffset(frame.nameOffsetX),
      nameOffsetY: clampFrameNameOffset(frame.nameOffsetY),
      maskInnerPct: frame.maskInnerPct,
      maskOuterPct: frame.maskOuterPct,
      useVideoBlend: removeBlackBgFallback,
      removeBlackBgFallback,
      grantedBy: '78350001',
      source: 'admin_direct',
      expiresAt,
      equipped: Boolean(autoEquip),
      grantedAt: serverTimestamp(),
    },
    { merge: true }
  );

  if (autoEquip) {
    const userRef = doc(db, 'users', targetUser.docId);
    batch.update(userRef, {
      activeAvatarFrame: frame.id,
      avatarFrame: frame.id,
      updatedAt: serverTimestamp(),
    });
  }

  const logRef = doc(collection(db, FRAME_GRANT_LOGS_COLLECTION));
  batch.set(logRef, {
    frameId: frame.id,
    name: frame.name,
    targetUserDocId: targetUser.docId,
    targetUniqueId: targetUser.uniqueId,
    targetName: targetUser.name,
    expiresAt,
    equipped: Boolean(autoEquip),
    source: 'admin_direct',
    grantedBy: '78350001',
    createdAt: serverTimestamp(),
  });

  await batch.commit();
  return { expiresAt };
}

/**
 * Save a deterministic event/batch grant rule in `eventFrameGrants/${frameId}_${eventId}`.
 */
export async function createEventFrameGrant(params: {
  frame: FrameStudioItem;
  eventId: string;
  eventTitle: string;
  filterType: FrameGrantFilterType;
  minVipLevel?: number;
  validityDays: number;
}): Promise<{ grantId: string; expiresAt: number }> {
  const { frame, eventId, eventTitle, filterType, minVipLevel, validityDays } = params;
  const safeDays =
    Number.isFinite(validityDays) && validityDays > 0
      ? Math.round(validityDays)
      : frame.durationDays || 30;
  const expiresAt = Date.now() + safeDays * 24 * 60 * 60 * 1000;
  const cleanEventId = eventId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const grantId = `${frame.id}_${cleanEventId}`;

  await setDoc(
    doc(db, EVENT_FRAME_GRANTS_COLLECTION, grantId),
    {
      frameId: frame.id,
      name: frame.name,
      category: frame.category,
      url: frame.url,
      mediaType: frame.mediaType,
      frameScale: clampFrameScale(frame.frameScale),
      showNameOverlay: frame.showNameOverlay === true,
      nameOffsetX: clampFrameNameOffset(frame.nameOffsetX),
      nameOffsetY: clampFrameNameOffset(frame.nameOffsetY),
      eventId,
      eventTitle,
      filterType,
      minVipLevel:
        filterType === 'vip_min_level'
          ? Math.max(0, Math.round(Number(minVipLevel || 1)))
          : 0,
      expiresAt,
      grantedBy: '78350001',
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );

  return { grantId, expiresAt };
}

/**
 * Live Granted Logs subscription combining direct user grants and event/batch rules for a frame.
 */
export function subscribeToFrameGrantLogs(
  frameId: string,
  onUpdate: (logs: FrameGrantLogItem[]) => void
): () => void {
  let directLogs: FrameGrantLogItem[] = [];
  let eventLogs: FrameGrantLogItem[] = [];

  const emit = () => {
    const merged = [...directLogs, ...eventLogs].sort(
      (a, b) => b.createdAtMs - a.createdAtMs
    );
    onUpdate(merged);
  };

  const unsubDirect = onSnapshot(
    query(
      collection(db, FRAME_GRANT_LOGS_COLLECTION),
      where('frameId', '==', frameId),
      limit(30)
    ),
    (snap) => {
      directLogs = snap.docs.map((docSnap) => {
        const d = docSnap.data() || {};
        return {
          id: `direct-${docSnap.id}`,
          kind: 'direct',
          frameId: String(d.frameId || frameId),
          targetLabel: `${d.targetName || 'User'} (ID: ${d.targetUniqueId || d.targetUserDocId || '-'})`,
          expiresAtMs: Number(d.expiresAt || 0) || null,
          equipped: Boolean(d.equipped),
          createdAtMs: toMillis(d.createdAt),
        };
      });
      emit();
    },
    () => {}
  );

  const unsubEvent = onSnapshot(
    query(
      collection(db, EVENT_FRAME_GRANTS_COLLECTION),
      where('frameId', '==', frameId),
      limit(30)
    ),
    (snap) => {
      eventLogs = snap.docs.map((docSnap) => {
        const d = docSnap.data() || {};
        const filterDesc =
          d.filterType === 'all_active_users'
            ? 'All Active Users'
            : d.filterType === 'vip_min_level'
            ? `VIP >= ${d.minVipLevel || 1}`
            : `Event: ${d.eventTitle || d.eventId || 'Event'}`;
        return {
          id: `event-${docSnap.id}`,
          kind: 'event',
          frameId: String(d.frameId || frameId),
          targetLabel: filterDesc,
          expiresAtMs: Number(d.expiresAt || 0) || null,
          createdAtMs: toMillis(d.createdAt),
        };
      });
      emit();
    },
    () => {}
  );

  return () => {
    unsubDirect();
    unsubEvent();
  };
}
