import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  DEFAULT_LUMA_SOFTNESS,
  DEFAULT_LUMA_THRESHOLD,
  clampLumaSoftness,
  clampLumaThreshold,
  shouldDefaultRemoveBlackBg,
} from '../utils/giftLumaMatte';

export type GiftStudioCategory = 'standard' | 'luxury' | 'special' | 'cp' | 'lucky';
export type GiftStudioMediaType = 'mp4' | 'webm' | 'gif' | 'webp' | 'png';
export type GiftBroadcastScope = 'room_only' | 'global_and_room';
export type GiftBannerStyle = 'royal_gold' | 'cp_neon' | 'vip_crown';

export interface GiftFadeConfig {
  fadeEnabled: boolean;
  fadeTop: number;
  fadeBottom: number;
  fadeLeft: number;
  fadeRight: number;
}

export interface GiftStudioPlaybackConfig {
  broadcastScope: GiftBroadcastScope;
  bannerStyle: GiftBannerStyle;
  showOnGiftWall: boolean;
  comboWindowMs: number;
  removeBlackBg: boolean;
  lumaThreshold: number;
  lumaSoftness: number;
}

export interface GiftStudioItem extends GiftFadeConfig, GiftStudioPlaybackConfig {
  id: string;
  name: string;
  category: GiftStudioCategory;
  price: number;
  mediaType: GiftStudioMediaType;
  iconUrl: string;
  animationUrl: string;
  durationMs: number;
  isActive: boolean;
  createdBy: string;
  createdAt?: any;
}

export interface CreateGiftStudioInput
  extends Partial<GiftFadeConfig>,
    Partial<GiftStudioPlaybackConfig> {
  name: string;
  category: GiftStudioCategory;
  price: number;
  mediaType: GiftStudioMediaType;
  iconUrl: string;
  animationUrl: string;
  durationMs: number;
}

const GIFTS_COLLECTION = 'gifts';

export function clampEdgeFadePct(value: unknown, fallback = 12): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(45, Math.round(num)));
}

export function normalizeBroadcastScope(value: unknown): GiftBroadcastScope {
  const s = String(value || '').toLowerCase().trim();
  return s === 'global_and_room' || s === 'global' ? 'global_and_room' : 'room_only';
}

export function normalizeBannerStyle(value: unknown): GiftBannerStyle {
  const s = String(value || '').toLowerCase().trim();
  if (s === 'cp_neon' || s === 'vip_crown') return s;
  return 'royal_gold';
}

export function clampComboWindowMs(value: unknown, fallback = 4000): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.max(1000, Math.min(15000, Math.round(num)));
}

export const GIFT_STUDIO_PREVIEW_EDGE_FADE_STYLE = {
  maskImage: 'linear-gradient(to right, transparent, black 12%, black 88%, transparent)',
  WebkitMaskImage: 'linear-gradient(to right, transparent, black 12%, black 88%, transparent)',
} as const;

export const GIFT_STUDIO_CENTER_RADIAL_FADE_STYLE = {
  maskImage: 'radial-gradient(ellipse 68% 72% at 50% 50%, black 48%, transparent 95%)',
  WebkitMaskImage: 'radial-gradient(ellipse 68% 72% at 50% 50%, black 48%, transparent 95%)',
} as const;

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

export function isGiftStudioVideoType(mediaType?: string): boolean {
  const m = String(mediaType || '').toLowerCase();
  return m === 'mp4' || m === 'webm';
}

export function isGiftStudioItem(gift: any): boolean {
  if (!gift) return false;
  const mediaType = String(gift.mediaType || '').toLowerCase();
  const hasStudioMediaType =
    mediaType === 'mp4' ||
    mediaType === 'webm' ||
    mediaType === 'gif' ||
    mediaType === 'webp' ||
    mediaType === 'png';
  const animUrl = String(gift.animationUrl || '').trim();
  return (
    hasStudioMediaType &&
    animUrl.startsWith('https://') &&
    (gift.createdBy === '78350001' || Boolean(gift.iconUrl) || Number(gift.durationMs) > 0)
  );
}

export function subscribeToStudioGifts(
  onUpdate: (items: GiftStudioItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(collection(db, GIFTS_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: GiftStudioItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() || {};
        if (data.deleted === true) return;
        const animationUrl = typeof data.animationUrl === 'string' ? data.animationUrl.trim() : '';
        const iconUrl = typeof data.iconUrl === 'string' ? data.iconUrl.trim() : '';
        const rawCategory = String(data.category || 'standard').toLowerCase();
        const category: GiftStudioCategory =
          rawCategory === 'luxury' ||
          rawCategory === 'special' ||
          rawCategory === 'cp' ||
          rawCategory === 'lucky'
            ? rawCategory
            : 'standard';
        const rawMedia = String(data.mediaType || 'mp4').toLowerCase();
        const mediaType: GiftStudioMediaType =
          rawMedia === 'webm' || rawMedia === 'gif' || rawMedia === 'webp' || rawMedia === 'png'
            ? rawMedia
            : 'mp4';

        // Include URL-only Gift Add Studio items (valid https:// animationUrl or iconUrl)
        if (!animationUrl.startsWith('https://') && !iconUrl.startsWith('https://')) {
          return;
        }

        items.push({
          id: docSnap.id,
          name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : 'Untitled Gift',
          category,
          price:
            Number.isFinite(Number(data.price)) && Number(data.price) >= 0
              ? Math.round(Number(data.price))
              : Number(data.diamondPrice || data.coinPrice || 0),
          mediaType,
          iconUrl,
          animationUrl,
          durationMs:
            Number.isFinite(Number(data.durationMs)) && Number(data.durationMs) > 0
              ? Math.round(Number(data.durationMs))
              : 3500,
          fadeEnabled:
            typeof data.fadeEnabled === 'boolean'
              ? data.fadeEnabled
              : mediaType !== 'png',
          fadeTop: clampEdgeFadePct(data.fadeTop, 12),
          fadeBottom: clampEdgeFadePct(data.fadeBottom, 12),
          fadeLeft: clampEdgeFadePct(data.fadeLeft, 12),
          fadeRight: clampEdgeFadePct(data.fadeRight, 12),
          broadcastScope: normalizeBroadcastScope(data.broadcastScope),
          bannerStyle: normalizeBannerStyle(data.bannerStyle),
          showOnGiftWall: data.showOnGiftWall !== false,
          comboWindowMs: clampComboWindowMs(data.comboWindowMs, 4000),
          removeBlackBg:
            typeof data.removeBlackBg === 'boolean'
              ? data.removeBlackBg
              : shouldDefaultRemoveBlackBg(mediaType),
          lumaThreshold: clampLumaThreshold(data.lumaThreshold, DEFAULT_LUMA_THRESHOLD),
          lumaSoftness: clampLumaSoftness(data.lumaSoftness, DEFAULT_LUMA_SOFTNESS),
          isActive: data.isActive !== false && data.active !== false,
          createdBy: typeof data.createdBy === 'string' ? data.createdBy : '78350001',
          createdAt: data.createdAt,
        });
      });
      onUpdate(items);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function createStudioGiftDoc(input: CreateGiftStudioInput): Promise<string> {
  const name = input.name.trim();
  const iconUrl = input.iconUrl.trim();
  const animationUrl = input.animationUrl.trim();

  if (!name) {
    throw new Error('Gift name is required.');
  }
  if (!Number.isFinite(input.price) || input.price <= 0) {
    throw new Error('Price in Diamonds must be a positive number.');
  }
  if (iconUrl && !isValidHttpsUrl(iconUrl)) {
    throw new Error('Icon URL must start with "https://" and be a valid URL.');
  }
  if (!isValidHttpsUrl(animationUrl)) {
    throw new Error('Animation URL must start with "https://" and be a valid URL.');
  }

  const durationMs =
    Number.isFinite(input.durationMs) && input.durationMs > 0
      ? Math.round(input.durationMs)
      : 3500;

  const docRef = await addDoc(collection(db, GIFTS_COLLECTION), {
    name,
    category: input.category,
    price: Math.round(input.price),
    mediaType: input.mediaType,
    iconUrl: iconUrl || animationUrl,
    animationUrl,
    durationMs,
    fadeEnabled:
      typeof input.fadeEnabled === 'boolean'
        ? input.fadeEnabled
        : input.mediaType !== 'png',
    fadeTop: clampEdgeFadePct(input.fadeTop, 12),
    fadeBottom: clampEdgeFadePct(input.fadeBottom, 12),
    fadeLeft: clampEdgeFadePct(input.fadeLeft, 12),
    fadeRight: clampEdgeFadePct(input.fadeRight, 12),
    broadcastScope: normalizeBroadcastScope(input.broadcastScope),
    bannerStyle: normalizeBannerStyle(input.bannerStyle),
    showOnGiftWall: input.showOnGiftWall !== false,
    comboWindowMs: clampComboWindowMs(input.comboWindowMs, 4000),
    removeBlackBg:
      typeof input.removeBlackBg === 'boolean'
        ? input.removeBlackBg
        : shouldDefaultRemoveBlackBg(input.mediaType),
    lumaThreshold: clampLumaThreshold(input.lumaThreshold, DEFAULT_LUMA_THRESHOLD),
    lumaSoftness: clampLumaSoftness(input.lumaSoftness, DEFAULT_LUMA_SOFTNESS),
    isActive: true,
    createdBy: '78350001',
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateStudioGiftDoc(
  giftId: string,
  input: CreateGiftStudioInput
): Promise<void> {
  const name = input.name.trim();
  const iconUrl = input.iconUrl.trim();
  const animationUrl = input.animationUrl.trim();

  if (!giftId) {
    throw new Error('Gift ID is missing.');
  }
  if (!name) {
    throw new Error('Gift name is required.');
  }
  if (!Number.isFinite(input.price) || input.price <= 0) {
    throw new Error('Price in Diamonds must be a positive number.');
  }
  if (iconUrl && !isValidHttpsUrl(iconUrl)) {
    throw new Error('Icon URL must start with "https://" and be a valid URL.');
  }
  if (!isValidHttpsUrl(animationUrl)) {
    throw new Error('Animation URL must start with "https://" and be a valid URL.');
  }

  const durationMs =
    Number.isFinite(input.durationMs) && input.durationMs > 0
      ? Math.round(input.durationMs)
      : 3500;
  const resolvedIconUrl = iconUrl || animationUrl;
  const isVideo = isGiftStudioVideoType(input.mediaType);

  await updateDoc(doc(db, GIFTS_COLLECTION, giftId), {
    name,
    category: input.category,
    price: Math.round(input.price),
    diamondPrice: Math.round(input.price),
    mediaType: input.mediaType,
    assetType: isVideo ? 'video' : input.mediaType === 'gif' ? 'gif' : 'image',
    iconUrl: resolvedIconUrl,
    imageUrl: resolvedIconUrl,
    thumbnailUrl: resolvedIconUrl,
    animationUrl,
    animUrl: animationUrl,
    videoUrl: isVideo ? animationUrl : '',
    durationMs,
    duration: Number((durationMs / 1000).toFixed(2)),
    animationDuration: Number((durationMs / 1000).toFixed(2)),
    fadeEnabled:
      typeof input.fadeEnabled === 'boolean'
        ? input.fadeEnabled
        : input.mediaType !== 'png',
    fadeTop: clampEdgeFadePct(input.fadeTop, 12),
    fadeBottom: clampEdgeFadePct(input.fadeBottom, 12),
    fadeLeft: clampEdgeFadePct(input.fadeLeft, 12),
    fadeRight: clampEdgeFadePct(input.fadeRight, 12),
    broadcastScope: normalizeBroadcastScope(input.broadcastScope),
    bannerStyle: normalizeBannerStyle(input.bannerStyle),
    showOnGiftWall: input.showOnGiftWall !== false,
    comboWindowMs: clampComboWindowMs(input.comboWindowMs, 4000),
    removeBlackBg:
      typeof input.removeBlackBg === 'boolean'
        ? input.removeBlackBg
        : shouldDefaultRemoveBlackBg(input.mediaType),
    lumaThreshold: clampLumaThreshold(input.lumaThreshold, DEFAULT_LUMA_THRESHOLD),
    lumaSoftness: clampLumaSoftness(input.lumaSoftness, DEFAULT_LUMA_SOFTNESS),
    updatedAt: serverTimestamp(),
  });
}

export async function updateStudioGiftFade(
  giftId: string,
  fade: GiftFadeConfig
): Promise<void> {
  await updateDoc(doc(db, GIFTS_COLLECTION, giftId), {
    fadeEnabled: Boolean(fade.fadeEnabled),
    fadeTop: clampEdgeFadePct(fade.fadeTop, 0),
    fadeBottom: clampEdgeFadePct(fade.fadeBottom, 0),
    fadeLeft: clampEdgeFadePct(fade.fadeLeft, 0),
    fadeRight: clampEdgeFadePct(fade.fadeRight, 0),
  });
}

export async function updateStudioGiftSettings(
  giftId: string,
  settings: Partial<GiftStudioPlaybackConfig>
): Promise<void> {
  const patch: Record<string, any> = {};
  if (settings.broadcastScope !== undefined) {
    patch.broadcastScope = normalizeBroadcastScope(settings.broadcastScope);
  }
  if (settings.bannerStyle !== undefined) {
    patch.bannerStyle = normalizeBannerStyle(settings.bannerStyle);
  }
  if (settings.showOnGiftWall !== undefined) {
    patch.showOnGiftWall = Boolean(settings.showOnGiftWall);
  }
  if (settings.comboWindowMs !== undefined) {
    patch.comboWindowMs = clampComboWindowMs(settings.comboWindowMs, 4000);
  }
  if (settings.removeBlackBg !== undefined) {
    patch.removeBlackBg = Boolean(settings.removeBlackBg);
  }
  if (settings.lumaThreshold !== undefined) {
    patch.lumaThreshold = clampLumaThreshold(settings.lumaThreshold, DEFAULT_LUMA_THRESHOLD);
  }
  if (settings.lumaSoftness !== undefined) {
    patch.lumaSoftness = clampLumaSoftness(settings.lumaSoftness, DEFAULT_LUMA_SOFTNESS);
  }
  if (Object.keys(patch).length > 0) {
    await updateDoc(doc(db, GIFTS_COLLECTION, giftId), patch);
  }
}

export async function toggleStudioGiftActive(giftId: string, isActive: boolean): Promise<void> {
  await updateDoc(doc(db, GIFTS_COLLECTION, giftId), {
    isActive: Boolean(isActive),
  });
}

export async function deleteStudioGiftDoc(giftId: string): Promise<void> {
  await deleteDoc(doc(db, GIFTS_COLLECTION, giftId));
}
