import { BackpackInventoryItem, BagFlowItemType, ManagedGift } from '../types';
import { getAllVaultEntries, getAllVaultFrames } from '../config/adminFrameVault';
import { INITIAL_BAG_ITEMS } from '../data/bagItems';

const MAX_BACKPACK_ITEMS = 80;

/**
 * Classifies any BackpackInventoryItem (including legacy records) into a clean BagFlowItemType.
 */
export function resolveBagFlowType(item: BackpackInventoryItem): BagFlowItemType {
  if (item.bagType) return item.bagType;
  const cat = String(item.category || '').toLowerCase();
  const src = String(item.source || '').toLowerCase();
  if (cat === 'avatar-frame' || cat === 'frame') return 'frame';
  if (cat === 'entrance-effect' || cat === 'entry' || cat === 'couple-entrance') return 'entry';
  if (cat === 'medal-wear' || cat === 'medal') return 'medal';
  if (cat === 'lucky-gift' || src.includes('lucky gift')) return 'lucky-gift';
  if (cat === 'chest-bonus' || src.includes('chest box')) return 'chest-bonus';
  if (cat === 'bonus' || cat === 'diamond-bonus' || (item.diamondAmount && !item.giftId)) return 'bonus';
  if (cat === 'received-gift') return 'received-gift';
  if (cat === 'gift' || item.giftId) return 'gift';
  return 'bonus';
}

/**
 * Strips undefined values from a BackpackInventoryItem so Firestore never rejects writes.
 */
export function cleanBagInventoryItem(item: BackpackInventoryItem): BackpackInventoryItem {
  const cleaned: Record<string, any> = {};
  for (const [key, val] of Object.entries(item)) {
    if (val !== undefined) {
      cleaned[key] = val;
    }
  }
  return cleaned as BackpackInventoryItem;
}

/**
 * Upserts a BackpackInventoryItem into a user's backpackItems array.
 * - For stackable gifts (same giftId/itemId + same bagType), increments quantity cleanly.
 * - For frames/entries/medals, updates existing item in place without duplicates.
 * - For diamond/event bonuses, appends newest first and caps list length cleanly.
 */
export function upsertBagInventoryItem(
  existing: BackpackInventoryItem[] | undefined | null,
  incoming: BackpackInventoryItem,
  options?: { stackQuantity?: boolean; maxItems?: number }
): BackpackInventoryItem[] {
  const list: BackpackInventoryItem[] = Array.isArray(existing) ? [...existing] : [];
  const cleanIncoming = cleanBagInventoryItem(incoming);
  const stackQuantity = Boolean(options?.stackQuantity);
  const maxItems = options?.maxItems ?? MAX_BACKPACK_ITEMS;
  const incomingType = resolveBagFlowType(cleanIncoming);

  if (stackQuantity) {
    const matchIdx = list.findIndex((b) => {
      const bType = resolveBagFlowType(b);
      const sameKey =
        (cleanIncoming.giftId && b.giftId === cleanIncoming.giftId) ||
        b.itemId === cleanIncoming.itemId ||
        b.id === cleanIncoming.id;
      return sameKey && bType === incomingType && b.status !== 'expired';
    });

    if (matchIdx >= 0) {
      const prev = list[matchIdx];
      const prevQty = Math.max(1, Number(prev.quantity || 1));
      const addQty = Math.max(1, Number(cleanIncoming.quantity || 1));
      const merged: BackpackInventoryItem = cleanBagInventoryItem({
        ...prev,
        ...cleanIncoming,
        id: prev.id,
        quantity: prevQty + addQty,
        obtainedAt: cleanIncoming.obtainedAt || Date.now(),
        status: 'active',
      });
      const rest = list.filter((_, i) => i !== matchIdx);
      return [merged, ...rest].slice(0, maxItems);
    }
  } else if (incomingType === 'frame' || incomingType === 'entry' || incomingType === 'medal') {
    const rest = list.filter((b) => b.itemId !== cleanIncoming.itemId && b.id !== cleanIncoming.id);
    return [cleanIncoming, ...rest].slice(0, maxItems);
  }

  const deduped = list.filter((b) => b.id !== cleanIncoming.id);
  return [cleanIncoming, ...deduped].slice(0, maxItems);
}

/**
 * Decrements quantity of a sendable Bag gift after it is sent from the Gift Modal Bag tab.
 * Removes the item if quantity reaches 0.
 */
export function decrementBagInventoryItem(
  existing: BackpackInventoryItem[] | undefined | null,
  bagItemId: string,
  amount: number = 1
): BackpackInventoryItem[] {
  const list: BackpackInventoryItem[] = Array.isArray(existing) ? [...existing] : [];
  const qtyToUse = Math.max(1, Math.floor(amount));
  const next: BackpackInventoryItem[] = [];

  for (const item of list) {
    if (item.id === bagItemId) {
      const currentQty = Math.max(1, Number(item.quantity || 1));
      const remaining = currentQty - qtyToUse;
      if (remaining > 0) {
        next.push(
          cleanBagInventoryItem({
            ...item,
            quantity: remaining,
          })
        );
      }
    } else {
      next.push(item);
    }
  }

  return next;
}

export interface ResolvedBagItemMedia {
  imageUrl?: string;
  videoUrl?: string;
  svgaUrl?: string;
  matchedGift?: ManagedGift;
}

/**
 * Resolves the authentic image / video media for any Bag item from liveGifts,
 * Admin Frame Vault, Admin Entry Vault, or INITIAL_BAG_ITEMS.
 */
export function resolveBagItemMedia(
  item: BackpackInventoryItem,
  catalogGifts: ManagedGift[]
): ResolvedBagItemMedia {
  const flowType = resolveBagFlowType(item);

  // 1. Gift-like items: match canonical catalog gift for latest media & animation
  if (
    flowType === 'gift' ||
    flowType === 'lucky-gift' ||
    flowType === 'received-gift' ||
    (flowType === 'chest-bonus' && item.giftId)
  ) {
    const targetGiftId = item.giftId || item.itemId;
    const matchedGift =
      catalogGifts.find((g) => g.id === targetGiftId) ||
      catalogGifts.find(
        (g) => g.name.trim().toLowerCase() === String(item.name || '').trim().toLowerCase()
      );

    const candidateImage = [
      item.thumbnailUrl,
      item.imageUrl,
      matchedGift?.thumbnailUrl,
      matchedGift?.imageUrl,
      matchedGift?.gifUrl,
      matchedGift?.webpUrl,
    ].find(
      (u) =>
        typeof u === 'string' &&
        u.trim().length > 4 &&
        !u.toLowerCase().includes('.mp4') &&
        !u.toLowerCase().includes('.webm') &&
        !u.toLowerCase().includes('.svga') &&
        !u.toLowerCase().startsWith('data:image/svg+xml')
    );

    const candidateVideo = [
      item.videoUrl,
      item.animationUrl,
      matchedGift?.videoUrl,
      matchedGift?.animationUrl,
    ].find(
      (u) =>
        typeof u === 'string' &&
        (u.toLowerCase().includes('.mp4') ||
          u.toLowerCase().includes('.webm') ||
          u.toLowerCase().startsWith('data:video'))
    );

    return {
      imageUrl: candidateImage,
      videoUrl: candidateVideo,
      svgaUrl: item.svgaUrl || matchedGift?.svgaUrl,
      matchedGift,
    };
  }

  // 2. Avatar Frames: check Admin Frame Vault & INITIAL_BAG_ITEMS
  if (flowType === 'frame') {
    const vaultFrame = getAllVaultFrames().find(
      (f) => f.id === item.itemId || f.id === item.id
    );
    const baseBag = INITIAL_BAG_ITEMS.find((b) => b.id === item.itemId || b.id === item.id);
    return {
      imageUrl:
        item.imageUrl ||
        item.thumbnailUrl ||
        vaultFrame?.imageUrl ||
        baseBag?.customIconUrl ||
        undefined,
      videoUrl: item.videoUrl || vaultFrame?.videoUrl || baseBag?.videoUrl || undefined,
    };
  }

  // 3. Entry Effects: check Admin Entry Vault & INITIAL_BAG_ITEMS
  if (flowType === 'entry') {
    const vaultEntry = getAllVaultEntries().find(
      (e) => e.id === item.itemId || e.id === item.id
    );
    const baseBag = INITIAL_BAG_ITEMS.find((b) => b.id === item.itemId || b.id === item.id);
    return {
      imageUrl: item.imageUrl || item.thumbnailUrl || baseBag?.customIconUrl || undefined,
      videoUrl:
        item.videoUrl ||
        item.animationUrl ||
        vaultEntry?.videoUrl ||
        baseBag?.videoUrl ||
        baseBag?.animationUrl ||
        undefined,
    };
  }

  return {
    imageUrl: item.imageUrl || item.thumbnailUrl,
    videoUrl: item.videoUrl || item.animationUrl,
  };
}
