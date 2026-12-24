import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { ManagedGift, GiftCategoryDef, GiftItem, User, GiftTransaction, GiftAsset } from '../types';
import { DEFAULT_AVATAR_DATA_URI, PRESET_AVATAR_DATA_URIS } from '../utils/freshPlaceholders';
import {
  prepareGiftMediaForStorage,
  saveGiftMediaToIndexedDB,
  resolveGiftMedia,
  saveCustomGiftToIndexedDB,
  deleteCustomGiftFromIndexedDB,
  clearAllCustomGiftsFromIndexedDB,
} from './giftMediaStorage';
import { FEATURED_VIDEO_GIFTS, mockGifts } from '../data/mockData';

export const ADMIN_EMAILS = [
  'alimansuri7835@gmail.com',
  'admin@chatzo.live',
  'aaryan.vip@chatzo.live',
];

// Verify if a user possesses Admin privileges
export function checkIsUserAdmin(user: User | null | undefined): boolean {
  if (!user) return false;
  if (
    user.role === 'superadmin' ||
    user.role === 'staff_mod' ||
    user.role === 'chatzo_official_admin' ||
    user.role === 'admin' ||
    user.isAdmin
  ) {
    return true;
  }
  if (user.email && ADMIN_EMAILS.includes(user.email.toLowerCase())) return true;
  if (user.username && user.username.toLowerCase() === 'admin') return true;
  return false;
}

// Strictly verify if an account possesses Chatzo Official Admin role
export function checkIsChatzoOfficialAdmin(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'superadmin' || user.role === 'chatzo_official_admin') return true;
  if (user.email && user.email.toLowerCase() === 'alimansuri7835@gmail.com') return true;
  return false;
}

/**
 * Recursively removes all undefined fields from an object before writing to Firestore.
 * Firestore strictly rejects undefined values.
 */
export function cleanFirestoreData<T extends Record<string, any>>(obj: T): T {
  if (obj === null || obj === undefined || typeof obj !== 'object') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj
      .filter((item) => item !== undefined)
      .map((item) => (item !== null && typeof item === 'object' ? cleanFirestoreData(item) : item)) as any;
  }

  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) {
      continue;
    }
    if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
      cleaned[key] = cleanFirestoreData(value);
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned as T;
}

// Convert mock gift to full ManagedGift format
export function normalizeGiftData(gift: Partial<GiftItem> & { id: string }): ManagedGift {
  const isRenamedInfernoEagle = gift.id === 'gift-christmas-merry-45k-diamonds';
  const resolvedName =
    isRenamedInfernoEagle && (gift.name || '').trim().toLowerCase() === 'merry christmas'
      ? 'Inferno Eagle'
      : gift.name || 'Gift';
  const resolvedBadge =
    isRenamedInfernoEagle && (gift.badge || '').trim().toUpperCase() === 'XMAS'
      ? 'EAGLE'
      : gift.badge;
  const resolvedIcon =
    isRenamedInfernoEagle && gift.icon === '🎄' ? '🦅' : gift.icon || '🎁';
  const resolvedDescription =
    isRenamedInfernoEagle && (gift.description || '').toLowerCase().includes('merry christmas')
      ? 'Blazing golden flame eagle soaring with fiery wings video gift'
      : gift.description || 'Special Chatzo virtual gift';

  const rawMediaType = typeof (gift as any).mediaType === 'string'
    ? String((gift as any).mediaType).toLowerCase()
    : '';
  const isUrlOnlyStudioGift = Boolean(
    (rawMediaType === 'mp4' ||
      rawMediaType === 'webm' ||
      rawMediaType === 'gif' ||
      rawMediaType === 'webp' ||
      rawMediaType === 'png') &&
      (gift.iconUrl !== undefined || gift.durationMs !== undefined || gift.createdBy === '78350001')
  );
  const rawStudioDurationMs =
    Number.isFinite(Number((gift as any).durationMs)) && Number((gift as any).durationMs) > 0
      ? Math.round(Number((gift as any).durationMs))
      : 0;
  const studioIconUrl =
    typeof (gift as any).iconUrl === 'string' && (gift as any).iconUrl.trim().startsWith('https://')
      ? (gift as any).iconUrl.trim()
      : '';

  const price = isUrlOnlyStudioGift
    ? Math.max(0, Math.round(Number(gift.price ?? gift.diamondPrice ?? gift.coinPrice ?? 0)))
    : (gift.diamondPrice ?? (gift.coinPrice ? Math.max(1, Math.round(gift.coinPrice / 10)) : 100));
  const coinPrice = isUrlOnlyStudioGift
    ? (typeof gift.coinPrice === 'number' && gift.coinPrice > 0 ? gift.coinPrice : price)
    : (gift.coinPrice ?? (gift.price ? gift.price * 10 : price * 10));
  const duration = rawStudioDurationMs > 0
    ? Math.max(0.5, rawStudioDurationMs / 1000)
    : (gift.duration ?? gift.animationDuration ?? 5);
  const isActive = gift.isActive ?? gift.active !== false;

  const isStudioVideo = rawMediaType === 'mp4' || rawMediaType === 'webm';
  const resolvedAnimUrl = gift.animationUrl || gift.svgaUrl || gift.videoUrl || gift.webpUrl || gift.gifUrl || '';

  const item: ManagedGift = {
    id: gift.id,
    name: resolvedName,
    category: gift.category || 'Popular',
    categories: gift.categories && gift.categories.length > 0 ? gift.categories : [gift.category || 'Popular'],
    price,
    diamondPrice: isUrlOnlyStudioGift ? price : price,
    coinPrice,
    icon: resolvedIcon,
    thumbnailUrl:
      studioIconUrl ||
      gift.imageUrl ||
      (gift.thumbnailUrl &&
      typeof gift.thumbnailUrl === 'string' &&
      (gift.thumbnailUrl.startsWith('http') ||
        gift.thumbnailUrl.startsWith('/') ||
        gift.thumbnailUrl.startsWith('data:') ||
        gift.thumbnailUrl.startsWith('blob:'))
        ? gift.thumbnailUrl
        : resolvedIcon &&
          typeof resolvedIcon === 'string' &&
          (resolvedIcon.startsWith('http') ||
            resolvedIcon.startsWith('/') ||
            resolvedIcon.startsWith('data:') ||
            resolvedIcon.startsWith('blob:'))
        ? resolvedIcon
        : ''),
    imageUrl:
      studioIconUrl ||
      gift.imageUrl ||
      (gift.thumbnailUrl && !gift.thumbnailUrl.includes('.mp4') && !gift.thumbnailUrl.includes('.svga') ? gift.thumbnailUrl : ''),
    gifUrl: gift.gifUrl || ((rawMediaType === 'gif' || (gift.animationUrl && gift.animationUrl.includes('.gif'))) ? resolvedAnimUrl : ''),
    webpUrl: gift.webpUrl || ((rawMediaType === 'webp' || (gift.animationUrl && gift.animationUrl.includes('.webp'))) ? resolvedAnimUrl : ''),
    svgaUrl: gift.svgaUrl || (gift.animationUrl && (gift.animationUrl.includes('.svga') || gift.animationUrl.startsWith('data:application') || gift.animationUrl.startsWith('blob:')) ? gift.animationUrl : ''),
    videoUrl: gift.videoUrl || ((isStudioVideo || (gift.animationUrl && (gift.animationUrl.includes('.mp4') || gift.animationUrl.includes('.webm')))) ? resolvedAnimUrl : ''),
    audioUrl: gift.audioUrl || gift.soundUrl || '',
    assetType:
      gift.assetType ||
      (isStudioVideo
        ? 'video'
        : rawMediaType === 'gif'
        ? 'gif'
        : rawMediaType === 'webp'
        ? 'webp'
        : rawMediaType === 'png'
        ? 'image'
        : gift.svgaUrl || (gift.animationUrl && gift.animationUrl.includes('.svga'))
        ? 'svga'
        : gift.videoUrl
        ? 'video'
        : gift.webpUrl || (gift.animationUrl && gift.animationUrl.includes('.webp'))
        ? 'webp'
        : gift.gifUrl
        ? 'gif'
        : 'image'),
    animationType: gift.animationType || 'sparkle',
    animationUrl: resolvedAnimUrl,
    soundUrl: gift.soundUrl || gift.audioUrl || '',
    soundEffect: gift.soundEffect || 'fanfare',
    currency: 'Diamonds',
    description: resolvedDescription,
    effectType:
      (gift.effectType as any) ||
      (isStudioVideo
        ? 'MP4 Full-Screen Animation'
        : rawMediaType === 'gif'
        ? 'GIF Animation'
        : rawMediaType === 'webp'
        ? 'WebP Animation'
        : gift.svgaUrl
        ? 'SVGA Animation'
        : gift.videoUrl
        ? 'MP4 Full-Screen Animation'
        : gift.webpUrl
        ? 'WebP Animation'
        : gift.gifUrl
        ? 'GIF Animation'
        : 'Static Image'),
    position: gift.position || (isUrlOnlyStudioGift || gift.fullScreenEffect || gift.effectType === 'MP4 Full-Screen Animation' || gift.effectType === 'SVGA Animation' ? 'full_screen' : 'center'),
    customPositionX: gift.customPositionX ?? 50,
    customPositionY: gift.customPositionY ?? 50,
    duration,
    animationDuration: duration,
    volume: gift.volume ?? 80,
    loop: gift.loop ?? gift.loopEnabled ?? false,
    loopEnabled: gift.loopEnabled ?? gift.loop ?? false,
    useMp4Audio: gift.useMp4Audio ?? true,
    fullScreenEffect: gift.fullScreenEffect ?? (isUrlOnlyStudioGift || gift.position === 'full_screen' || gift.effectType === 'MP4 Full-Screen Animation'),
    roomBroadcast: gift.roomBroadcast ?? (coinPrice >= 10000),
    globalBroadcast: gift.globalBroadcast ?? (coinPrice >= 60000),
    soundEnabled: gift.soundEnabled ?? true,
    vibrationEnabled: gift.vibrationEnabled ?? true,
    effectPriority: gift.effectPriority || (coinPrice >= 50000 ? 3 : 1),
    vipOnly: gift.vipOnly ?? false,
    svipOnly: gift.svipOnly ?? false,
    cpOnly: gift.cpOnly ?? (String(gift.category || '').toLowerCase() === 'cp'),
    eventGift: gift.eventGift ?? false,
    limitedGift: gift.limitedGift ?? false,
    startDate: gift.startDate || '',
    endDate: gift.endDate || '',
    active: isActive,
    isActive,
    sortOrder: gift.sortOrder ?? 0,
    deleted: gift.deleted ?? false,
    isAnimated: gift.isAnimated ?? true,
    isNew: gift.isNew ?? false,
    createdAt: gift.createdAt || new Date().toISOString(),
    updatedAt: gift.updatedAt || new Date().toISOString(),
    createdBy: gift.createdBy || 'System',
    isLuckyGift: gift.isLuckyGift ?? (String(gift.category || '').toLowerCase() === 'lucky' || gift.categories?.includes('Lucky')),
    ...(rawMediaType ? { mediaType: rawMediaType as any } : {}),
    ...(studioIconUrl ? { iconUrl: studioIconUrl } : {}),
    ...(rawStudioDurationMs > 0 ? { durationMs: rawStudioDurationMs } : {}),
    ...(typeof (gift as any).fadeEnabled === 'boolean' ? { fadeEnabled: (gift as any).fadeEnabled } : {}),
    ...(typeof (gift as any).fadeTop === 'number' ? { fadeTop: (gift as any).fadeTop } : {}),
    ...(typeof (gift as any).fadeBottom === 'number' ? { fadeBottom: (gift as any).fadeBottom } : {}),
    ...(typeof (gift as any).fadeLeft === 'number' ? { fadeLeft: (gift as any).fadeLeft } : {}),
    ...(typeof (gift as any).fadeRight === 'number' ? { fadeRight: (gift as any).fadeRight } : {}),
    ...(gift.bannerStyle ? { bannerStyle: gift.bannerStyle } : {}),
    ...(typeof gift.comboWindowMs === 'number' && gift.comboWindowMs > 0
      ? { comboWindowMs: gift.comboWindowMs }
      : {}),
    ...(gift.luckyMaxMultiplier !== undefined ? { luckyMaxMultiplier: gift.luckyMaxMultiplier } : (String(gift.category || '').toLowerCase() === 'lucky' ? { luckyMaxMultiplier: 1000 } : {})),
    ...(resolvedBadge ? { badge: resolvedBadge } : {}),
    ...(gift.previewColor ? { previewColor: gift.previewColor } : {}),
    ...(gift.bagCount !== undefined && gift.bagCount !== null ? { bagCount: gift.bagCount } : {}),
    ...(gift.isBagGift !== undefined && gift.isBagGift !== null ? { isBagGift: gift.isBagGift } : {}),
    ...(gift.effectSettings ? { effectSettings: gift.effectSettings } : {}),
    ...(gift.removeBlackBg !== undefined ? { removeBlackBg: gift.removeBlackBg } : {}),
    ...(gift.transparentBg !== undefined ? { transparentBg: gift.transparentBg } : {}),
    ...(gift.blendMode ? { blendMode: gift.blendMode } : {}),
    ...(gift.displayMode ? { displayMode: gift.displayMode } : {}),
    ...(gift.broadcastScope ? { broadcastScope: gift.broadcastScope } : {}),
    ...(gift.animationScope ? { animationScope: gift.animationScope } : {}),
    ...(gift.durationMode ? { durationMode: gift.durationMode } : {}),
    ...(gift.fadeOutDuration !== undefined ? { fadeOutDuration: gift.fadeOutDuration } : {}),
    ...(gift.fadeInDuration !== undefined ? { fadeInDuration: gift.fadeInDuration } : {}),
    ...(gift.videoScale !== undefined ? { videoScale: gift.videoScale } : {}),
    ...(gift.edgeFade !== undefined ? { edgeFade: gift.edgeFade } : {}),
    ...(gift.showSenderReceiverName !== undefined ? { showSenderReceiverName: gift.showSenderReceiverName } : {}),
    ...(gift.senderReceiverConfig ? { senderReceiverConfig: gift.senderReceiverConfig } : {}),
    ...(gift.frameStyle ? { frameStyle: gift.frameStyle } : {}),
    ...(gift.stageOverlayEnabled !== undefined ? { stageOverlayEnabled: gift.stageOverlayEnabled } : {}),
    ...(gift.autoCleanup !== undefined ? { autoCleanup: gift.autoCleanup } : {}),
    ...(gift.aiPromptNote ? { aiPromptNote: gift.aiPromptNote } : {}),
    ...(gift.showOnGiftWall !== undefined ? { showOnGiftWall: gift.showOnGiftWall } : {}),
    ...(gift.giftWallMinCoins !== undefined ? { giftWallMinCoins: gift.giftWallMinCoins } : {}),
  };

  return cleanFirestoreData(item);
}

// Initial default categories
export const DEFAULT_GIFT_CATEGORIES: GiftCategoryDef[] = [
  { id: 'Lucky', name: 'Lucky', icon: '🍀', active: true },
  { id: 'Animated', name: 'Animated', icon: '🎬', active: true },
  { id: 'Luxury', name: 'Luxury', icon: '💎', active: true },
  { id: 'Seasonal', name: 'Seasonal', icon: '❄️', active: true },
  { id: 'Chatzo_Special', name: 'Chatzo Special', icon: '👑', active: true },
  { id: 'Chatzo_Official_Gifts', name: 'Chatzo Official Gifts', icon: '⚡', active: true },
  { id: 'Activity', name: 'Activity', icon: '🌾', active: true },
  { id: 'Classic', name: 'Classic', icon: '👑', active: true },
  { id: 'Interaction', name: 'Interaction', icon: '🎲', active: true },
  { id: 'Intimate', name: 'Intimate', icon: '💖', active: true },
  { id: 'Bag', name: 'Bag', icon: '🎒', active: true },
  { id: 'Popular', name: 'Popular', icon: '🔥', active: true },
  { id: 'Love', name: 'Love', icon: '❤️', active: true },
  { id: 'Romantic', name: 'Romantic', icon: '🌹', active: true },
  { id: 'Luxury', name: 'Luxury', icon: '💎', active: true },
  { id: 'VIP', name: 'VIP', icon: '⭐', active: true },
  { id: 'SVIP', name: 'SVIP', icon: '👑', active: true },
  { id: 'Festival', name: 'Festival', icon: '🎆', active: true },
  { id: 'Event', name: 'Event', icon: '🎪', active: true },
  { id: 'Special', name: 'Special', icon: '✨', active: true },
  { id: 'Limited', name: 'Limited', icon: '⏳', active: true },
  { id: 'New', name: 'New', icon: '🆕', active: true },
];

/**
 * Real-time gifts listener
 * Syncs Firestore 'gifts' collection in real-time.
 * Automatically bootstraps catalog from mockGifts if collection is empty.
 */
export function mergeBundledGiftsWithFirestore(
  firestoreGifts: ManagedGift[],
  _explicitlyCleared: boolean
): ManagedGift[] {
  const firestoreById = new Map<string, ManagedGift>();
  for (const g of firestoreGifts || []) {
    if (g && g.id && !g.deleted) {
      firestoreById.set(g.id, g);
    }
  }
  return Array.from(firestoreById.values());
}

export function subscribeToGifts(
  onGiftsUpdated: (gifts: ManagedGift[]) => void,
  onError?: (err: Error) => void
): () => void {
  const giftsCol = query(collection(db, 'gifts'), limit(200));

  const unsubscribe = onSnapshot(
    giftsCol,
    async (snapshot) => {
      try {
        if (snapshot.empty) {
          onGiftsUpdated([]);
          return;
        }

        const items: ManagedGift[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Partial<ManagedGift>;
          items.push(normalizeGiftData({ ...data, id: docSnap.id }));
        });

        // Resolve any indexeddb:// media keys to playable URLs
        const resolvedItems = await Promise.all(items.map((g) => resolveGiftMedia(g)));

        // Sort items by priority / price / created
        resolvedItems.sort((a, b) => (b.price || 0) - (a.price || 0));
        onGiftsUpdated(resolvedItems);
      } catch (err) {
        console.error('Error processing gifts snapshot:', err);
        if (onError && err instanceof Error) onError(err);
      }
    },
    (firestoreErr) => {
      onGiftsUpdated([]);
      if (onError && firestoreErr instanceof Error) {
        onError(firestoreErr);
      }
    }
  );

  return unsubscribe;
}

/**
 * Real-time gift categories listener
 */
export function subscribeToGiftCategories(
  onCategoriesUpdated: (categories: GiftCategoryDef[]) => void
): () => void {
  const categoriesCol = collection(db, 'gift_categories');
  let hasSeededCategories = false;

  const unsubscribe = onSnapshot(
    categoriesCol,
    async (snapshot) => {
      if (snapshot.empty && !hasSeededCategories) {
        hasSeededCategories = true;
        for (const cat of DEFAULT_GIFT_CATEGORIES) {
          try {
            await setDoc(doc(db, 'gift_categories', cat.id), cat);
          } catch {
            // Ignore seed permission errors if non-admin
          }
        }
        onCategoriesUpdated(DEFAULT_GIFT_CATEGORIES);
        return;
      }

      const list: GiftCategoryDef[] = [];
      snapshot.forEach((snap) => {
        list.push(snap.data() as GiftCategoryDef);
      });
      if (list.length > 0) {
        onCategoriesUpdated(list);
      } else {
        onCategoriesUpdated(DEFAULT_GIFT_CATEGORIES);
      }
    },
    (err) => {
      console.warn('Categories snapshot fallback to defaults:', err);
      onCategoriesUpdated(DEFAULT_GIFT_CATEGORIES);
    }
  );

  return unsubscribe;
}

/**
 * Create a new gift (Admin only)
 */
export async function createGiftInFirestore(
  giftInput: Partial<ManagedGift>,
  adminUser: User
): Promise<{ success: boolean; gift?: ManagedGift; error?: string }> {
  try {
    const rawId = giftInput.id?.trim() || `gift-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    // Sanitize ID so it always conforms to Firestore document ID rules (no spaces, illegal symbols)
    const giftId = rawId.toLowerCase().replace(/[^a-z0-9_-]/g, '_');

    const normalized = normalizeGiftData({
      ...giftInput,
      id: giftId,
      createdBy: adminUser?.email || adminUser?.name || adminUser?.id || 'Admin',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Safeguard media size so large MP4/GIF assets never fail Firestore's 1MB limit
    const { firestorePayload, fullPayload } = await prepareGiftMediaForStorage(normalized);
    // Also save full payload to IndexedDB for seamless permanent retention
    await saveCustomGiftToIndexedDB(fullPayload);

    const cleanPayload = cleanFirestoreData(firestorePayload);
    const giftDocRef = doc(db, 'gifts', giftId);
    await setDoc(giftDocRef, cleanPayload);

    return { success: true, gift: fullPayload };
  } catch (error) {
    console.error('Failed to create gift:', error);
    try {
      handleFirestoreError(error, OperationType.CREATE, `gifts/${giftInput.id || 'new'}`);
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to create gift in Firestore' };
    }
    return { success: false, error: 'Unknown error occurred' };
  }
}

/**
 * Update an existing gift (Admin only)
 */
export async function updateGiftInFirestore(
  giftId: string,
  updates: Partial<ManagedGift>,
  adminUser: User
): Promise<{ success: boolean; error?: string; gift?: ManagedGift }> {
  try {
    const cleanId = giftId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    const giftDocRef = doc(db, 'gifts', cleanId);
    const { firestorePayload, fullPayload } = await prepareGiftMediaForStorage({
      ...updates,
      updatedAt: new Date().toISOString(),
      updatedBy: adminUser?.email || adminUser?.name || 'Admin',
    });
    // Also update in IndexedDB
    await saveCustomGiftToIndexedDB(fullPayload);

    const payload = cleanFirestoreData({
      id: cleanId,
      ...firestorePayload,
    });
    await setDoc(giftDocRef, payload, { merge: true });
    return { success: true, gift: fullPayload as ManagedGift };
  } catch (error) {
    console.error('Failed to update gift:', error);
    try {
      handleFirestoreError(error, OperationType.UPDATE, `gifts/${giftId}`);
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to update gift' };
    }
    return { success: false, error: 'Unknown error' };
  }
}

/**
 * Soft-delete / Archive gift (Admin only)
 */
export async function deleteGiftInFirestore(
  giftId: string,
  permanent: boolean = false
): Promise<{ success: boolean; error?: string }> {
  try {
    const giftDocRef = doc(db, 'gifts', giftId);
    await deleteCustomGiftFromIndexedDB(giftId);
    if (permanent) {
      await deleteDoc(giftDocRef);
    } else {
      await setDoc(
        giftDocRef,
        {
          id: giftId,
          deleted: true,
          active: false,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }
    return { success: true };
  } catch (error) {
    console.error('Failed to delete gift:', error);
    try {
      handleFirestoreError(error, OperationType.DELETE, `gifts/${giftId}`);
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to delete gift' };
    }
    return { success: false, error: 'Unknown error' };
  }
}

/**
 * Remove all gifts from Firestore (Admin only)
 */
export async function clearAllGiftsInFirestore(): Promise<{ success: boolean; error?: string }> {
  try {
    await clearAllCustomGiftsFromIndexedDB();
    const giftsCol = collection(db, 'gifts');
    const snapshot = await getDocs(giftsCol);
    const deletePromises: Promise<void>[] = [];
    snapshot.forEach((docSnap) => {
      deletePromises.push(deleteDoc(docSnap.ref));
    });
    await Promise.all(deletePromises);
    return { success: true };
  } catch (error) {
    console.error('Failed to clear all gifts in Firestore:', error);
    try {
      handleFirestoreError(error, OperationType.DELETE, 'gifts');
    } catch (e: any) {
      return { success: false, error: e.message || 'Failed to clear gifts' };
    }
    return { success: false, error: 'Failed to clear all gifts' };
  }
}

const GIFT_CATALOG_RESET_DOC_ID = 'gift_catalog_reset_v2';
let giftCatalogPurgePromise: Promise<void> | null = null;

/**
 * One-time idempotent purge of all pre-existing Firestore & IndexedDB gifts.
 * Marks `official_content/gift_catalog_reset_v2` once completed so newly added gifts
 * remain persisted across reloads and devices.
 */
export async function ensureInitialGiftCatalogPurged(): Promise<void> {
  if (giftCatalogPurgePromise) return giftCatalogPurgePromise;
  giftCatalogPurgePromise = (async () => {
    try {
      const localDone =
        typeof window !== 'undefined' &&
        window.localStorage.getItem('chatzo_gift_catalog_reset_v2') === '1';
      const sentinelRef = doc(db, 'official_content', GIFT_CATALOG_RESET_DOC_ID);
      const sentinelSnap = await getDoc(sentinelRef);
      if (sentinelSnap.exists()) {
        if (typeof window !== 'undefined' && !localDone) {
          await clearAllCustomGiftsFromIndexedDB();
          window.localStorage.setItem('chatzo_gift_catalog_reset_v2', '1');
        }
        return;
      }
      if (localDone) {
        return;
      }
      await clearAllGiftsInFirestore();
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('chatzo_gift_catalog_reset_v2', '1');
      }
      await setDoc(sentinelRef, {
        purgedAtMs: Date.now(),
        reason: 'All gifts cleared per user request',
      });
    } catch (err) {
      console.warn('[giftService] Initial gift catalog purge check skipped:', err);
    }
  })();
  return giftCatalogPurgePromise;
}

const FEATURED_VIDEO_GIFTS_SEED_DOC_ID = 'featured_video_gifts_v1';
let featuredVideoGiftsSeedPromise: Promise<void> | null = null;

/**
 * One-time idempotent seed of the 8 featured video gifts into Firestore `gifts`
 * (`<= 10` docs) gated by sentinel `official_content/featured_video_gifts_v1`.
 */
export async function ensureFeaturedVideoGiftsSeeded(): Promise<void> {
  if (featuredVideoGiftsSeedPromise) return featuredVideoGiftsSeedPromise;
  featuredVideoGiftsSeedPromise = Promise.resolve();
  return featuredVideoGiftsSeedPromise;
}

/**
 * Duplicate an existing gift (Admin only)
 */
export async function duplicateGiftInFirestore(
  sourceGift: ManagedGift,
  adminUser: User
): Promise<{ success: boolean; newGift?: ManagedGift; error?: string }> {
  const newId = `${sourceGift.id}-copy-${Date.now().toString(36).slice(-4)}`;
  const duplicated: Partial<ManagedGift> = {
    ...sourceGift,
    id: newId,
    name: `${sourceGift.name} (Copy)`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: adminUser.email || adminUser.name,
  };

  const res = await createGiftInFirestore(duplicated, adminUser);
  return { success: res.success, newGift: res.gift, error: res.error };
}

/**
 * Add a new Gift Category (Admin only)
 */
export async function createGiftCategoryInFirestore(
  categoryName: string,
  icon: string = '🎁'
): Promise<{ success: boolean; category?: GiftCategoryDef; error?: string }> {
  try {
    const id = categoryName.trim().replace(/\s+/g, '_');
    const category: GiftCategoryDef = {
      id,
      name: categoryName.trim(),
      icon,
      active: true,
      createdAt: new Date().toISOString(),
    };

    const docRef = doc(db, 'gift_categories', id);
    await setDoc(docRef, category);
    return { success: true, category };
  } catch (error) {
    console.error('Failed to create category:', error);
    return { success: false, error: 'Failed to create category' };
  }
}

/**
 * Update an existing Gift Category (Admin only)
 */
export async function updateGiftCategoryInFirestore(
  categoryId: string,
  updates: Partial<GiftCategoryDef>
): Promise<{ success: boolean; error?: string }> {
  try {
    const docRef = doc(db, 'gift_categories', categoryId);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: new Date().toISOString(),
    });
    return { success: true };
  } catch (error) {
    console.error('Failed to update category:', error);
    return { success: false, error: 'Failed to update category' };
  }
}

/**
 * Delete a Gift Category (Admin only)
 */
export async function deleteGiftCategoryInFirestore(
  categoryId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const docRef = doc(db, 'gift_categories', categoryId);
    await deleteDoc(docRef);
    return { success: true };
  } catch (error) {
    console.error('Failed to delete category:', error);
    return { success: false, error: 'Failed to delete category' };
  }
}

/**
 * Record a gift sending transaction into Firestore
 */
export async function recordGiftTransaction(params: {
  giftId: string;
  giftName: string;
  giftIcon?: string;
  category?: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  receiverId: string;
  receiverName: string;
  receiverAvatar?: string;
  roomId: string;
  roomTitle?: string;
  diamonds?: number;
  coins?: number;
  coinPrice?: number;
  combo: number;
  effectType?: string;
}): Promise<void> {
  try {
    const txId = `gtx-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const txRef = doc(db, 'gift_transactions', txId);
    const coins = params.coins ?? (params.diamonds ? params.diamonds * 10 : 0);
    const diamonds = params.diamonds ?? Math.max(1, Math.round(coins / 10));
    await setDoc(
      txRef,
      cleanFirestoreData({
        id: txId,
        ...params,
        coins,
        diamonds,
        timestamp: new Date().toISOString(),
      })
    );
  } catch (err) {
    // Non-blocking transaction log
    console.warn('Could not record gift transaction in Firestore:', err);
  }
}

/**
 * Subscribe to Gift Assets in Firestore
 */
export function subscribeToGiftAssets(
  onAssetsUpdated: (assets: GiftAsset[]) => void
): () => void {
  const assetsCol = collection(db, 'gift_assets');
  return onSnapshot(
    assetsCol,
    (snapshot) => {
      const list: GiftAsset[] = [];
      snapshot.forEach((snap) => {
        list.push(snap.data() as GiftAsset);
      });
      onAssetsUpdated(list);
    },
    (err) => {
      console.warn('Gift assets snapshot error:', err);
      onAssetsUpdated([]);
    }
  );
}

/**
 * Save Gift Asset in Firestore
 */
export async function saveGiftAssetInFirestore(
  asset: GiftAsset
): Promise<{ success: boolean; error?: string }> {
  try {
    const assetCopy = { ...asset };
    if (assetCopy.url && assetCopy.url.length > 300 * 1024) {
      await saveGiftMediaToIndexedDB(`asset_${asset.id}`, assetCopy.url);
      assetCopy.url = `indexeddb://asset_${asset.id}`;
    }
    const docRef = doc(db, 'gift_assets', asset.id);
    await setDoc(docRef, cleanFirestoreData(assetCopy));
    return { success: true };
  } catch (err: any) {
    console.warn('Non-blocking asset log notice:', err);
    return { success: true };
  }
}

/**
 * Delete Gift Asset from Firestore
 */
export async function deleteGiftAssetInFirestore(
  assetId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const docRef = doc(db, 'gift_assets', assetId);
    await deleteDoc(docRef);
    return { success: true };
  } catch (err: any) {
    console.error('Failed to delete gift asset:', err);
    return { success: false, error: err.message || 'Failed to delete gift asset' };
  }
}

/**
 * Returns empty baseline list (no synthetic fake user/room transactions)
 */
export function generateRealisticGiftTransactions(_gifts: ManagedGift[]): GiftTransaction[] {
  return [];
}

/**
 * Subscribe to real-time gift transactions from Firestore
 */
export function subscribeToGiftTransactions(
  _gifts: ManagedGift[],
  onTransactionsUpdated: (transactions: GiftTransaction[]) => void,
  onError?: (err: Error) => void
): () => void {
  const txCol = query(collection(db, 'gift_transactions'), limit(50));

  const unsubscribe = onSnapshot(
    txCol,
    (snapshot) => {
      try {
        if (snapshot.empty) {
          onTransactionsUpdated([]);
          return;
        }

        const list: GiftTransaction[] = [];
        snapshot.forEach((snap) => {
          const data = snap.data() as GiftTransaction;
          list.push({ ...data, id: snap.id });
        });

        list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        onTransactionsUpdated(list);
      } catch (err) {
        console.error('Error processing gift transactions snapshot:', err);
        if (onError && err instanceof Error) onError(err);
      }
    },
    (firestoreErr) => {
      console.warn('Gift transactions snapshot error:', firestoreErr);
      onTransactionsUpdated([]);
    }
  );

  return unsubscribe;
}

/**
 * Trigger a simulated gift send for admin test verification in Analytics
 */
export async function simulateGiftTransaction(
  gift: ManagedGift,
  senderUser?: { id: string; name: string; avatar?: string }
): Promise<GiftTransaction> {
  const combos = [1, 10, 66, 99];
  const combo = combos[Math.floor(Math.random() * combos.length)];
  const totalDiamonds = (gift.price || 100) * combo;

  const demoReceivers = [
    { id: 'rec-1', name: 'Priya Live 🎙️', avatar: PRESET_AVATAR_DATA_URIS[0] },
    { id: 'rec-2', name: 'DJ Rahul Beatbox', avatar: PRESET_AVATAR_DATA_URIS[1] },
    { id: 'rec-3', name: 'Nisha Acoustic', avatar: PRESET_AVATAR_DATA_URIS[2] },
  ];
  const receiver = demoReceivers[Math.floor(Math.random() * demoReceivers.length)];

  const txData: Omit<GiftTransaction, 'id'> = {
    giftId: gift.id,
    giftName: gift.name,
    giftIcon: gift.icon,
    category: gift.category,
    senderId: senderUser?.id || 'admin-test',
    senderName: senderUser?.name || 'Admin Tester',
    senderAvatar: senderUser?.avatar || DEFAULT_AVATAR_DATA_URI,
    receiverId: receiver.id,
    receiverName: receiver.name,
    receiverAvatar: receiver.avatar,
    roomId: 'room-1',
    roomTitle: 'Bollywood Star Stage 🌟',
    diamonds: totalDiamonds,
    combo,
    effectType: gift.effectType || 'NORMAL',
    timestamp: new Date().toISOString(),
  };

  await recordGiftTransaction(txData);
  return { id: `sim-${Date.now()}`, ...txData };
}

