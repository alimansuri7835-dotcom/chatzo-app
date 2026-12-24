import { GiftItem, ManagedGift } from '../types';

/**
 * Calculates the authoritative unit coin price of a gift.
 * In Chatzo, 1 Diamond = 10 Coins.
 */
export function getGiftCoinPrice(gift: GiftItem | ManagedGift | null | undefined): number {
  if (!gift) return 0;
  if (typeof gift.coinPrice === 'number' && gift.coinPrice > 0) {
    return gift.coinPrice;
  }
  if (typeof gift.diamondPrice === 'number' && gift.diamondPrice > 0) {
    return gift.diamondPrice * 10;
  }
  if (typeof gift.price === 'number' && gift.price > 0) {
    return gift.price >= 1000 ? gift.price : gift.price * 10;
  }
  return 0;
}

/**
 * Returns true only if the gift actually contains playable animated video/SVGA/VAP/PAG/JSON media.
 * Static PNG/image and emoji gifts stay strictly clean seat-to-seat without triggering full-screen FX overlays.
 */
export function hasAnimatedGiftMedia(gift: GiftItem | ManagedGift | null | undefined): boolean {
  if (!gift) return false;
  const g = gift as ManagedGift;
  const assetType = String(g.assetType || '').toLowerCase();
  const studioMediaType = String((g as any).mediaType || '').toLowerCase();
  const animUrl = String(g.animationUrl || '').toLowerCase();
  const videoUrl = String(g.videoUrl || '').toLowerCase();
  const svgaUrl = String(g.svgaUrl || '').toLowerCase();
  const vapUrl = String(g.vapUrl || '').toLowerCase();
  const pagUrl = String(g.pagUrl || '').toLowerCase();
  const jsonUrl = String(g.jsonUrl || '').toLowerCase();
  const movUrl = String(g.movUrl || '').toLowerCase();
  const gifUrl = String(g.gifUrl || '').toLowerCase();
  const isUrlStudioGift =
    animUrl.startsWith('https://') &&
    (studioMediaType === 'mp4' ||
      studioMediaType === 'webm' ||
      studioMediaType === 'gif' ||
      studioMediaType === 'webp' ||
      studioMediaType === 'png');
  const hasExplicitStageImage =
    Boolean(g.stageOverlayEnabled || g.fullScreenEffect) &&
    Boolean(g.gifUrl || g.webpUrl || g.imageUrl || g.thumbnailUrl || animUrl);

  return Boolean(
    isUrlStudioGift ||
      videoUrl ||
      svgaUrl ||
      vapUrl ||
      pagUrl ||
      jsonUrl ||
      movUrl ||
      gifUrl ||
      hasExplicitStageImage ||
      assetType === 'mp4' ||
      assetType === 'video' ||
      assetType === 'svga' ||
      assetType === 'vap' ||
      assetType === 'pag' ||
      assetType === 'json' ||
      assetType === 'mov' ||
      assetType === 'gif' ||
      animUrl.includes('.mp4') ||
      animUrl.includes('.webm') ||
      animUrl.includes('.mov') ||
      animUrl.includes('.svga') ||
      animUrl.includes('.vap') ||
      animUrl.includes('.pag') ||
      animUrl.includes('.json') ||
      animUrl.includes('.gif') ||
      animUrl.startsWith('data:video') ||
      animUrl.startsWith('data:application')
  );
}

export const COMBO_RAIN_DIAMOND_THRESHOLD = 99;

/**
 * Resolves a gift's unit price in Diamonds across studio and legacy gift formats.
 * In Chatzo, 1 Diamond = 10 Coins (and Gift Add Studio stores Diamonds directly in `price`).
 */
export function getGiftDiamondPrice(gift: GiftItem | ManagedGift | null | undefined): number {
  if (!gift) return 0;
  const g = gift as any;
  if (typeof g.diamonds === 'number' && Number.isFinite(g.diamonds) && g.diamonds > 0) {
    return g.diamonds;
  }
  if (typeof gift.diamondPrice === 'number' && Number.isFinite(gift.diamondPrice) && gift.diamondPrice > 0) {
    return gift.diamondPrice;
  }
  const mediaType = String(g.mediaType || '').toLowerCase();
  const isStudioPriceInDiamonds =
    g.createdBy === '78350001' ||
    mediaType === 'mp4' ||
    mediaType === 'webm' ||
    mediaType === 'gif' ||
    mediaType === 'webp' ||
    mediaType === 'png';
  if (isStudioPriceInDiamonds && typeof gift.price === 'number' && Number.isFinite(gift.price) && gift.price > 0) {
    return gift.price;
  }
  if (typeof gift.coinPrice === 'number' && Number.isFinite(gift.coinPrice) && gift.coinPrice > 0) {
    return Math.round(gift.coinPrice / 10);
  }
  if (typeof gift.price === 'number' && Number.isFinite(gift.price) && gift.price > 0) {
    return gift.price >= 1000 ? Math.round(gift.price / 10) : gift.price;
  }
  return 0;
}

export const COMBO_RAIN_COUNT_THRESHOLD = 99;

/**
 * Returns true ONLY when the sent/stacked gift combo count reaches >= 99 (e.g. x99, x520, x1314).
 * Sending a single gift (x1) or any combo below 99 keeps its normal animation regardless of diamond price.
 */
export function isComboRainGift(
  gift: GiftItem | ManagedGift | null | undefined,
  combo: number = 1
): boolean {
  if (!gift) return false;
  return Number(combo || 0) >= COMBO_RAIN_COUNT_THRESHOLD;
}

/**
 * Animated media gifts (and admin-configured stage overlay gifts) trigger the GiftAnimationOverlay stage.
 * All static image & emoji gifts stay cleanly seat-to-seat.
 */
export function isLuxuryGift(gift: GiftItem | ManagedGift | null | undefined, _combo: number = 1): boolean {
  if (!gift) return false;
  return hasAnimatedGiftMedia(gift);
}

/**
 * Verifies whether sender and receiver are an active Couple (CP) pair.
 * Self-gifting is never allowed for couple-to-couple gifts.
 */
export function isCouplePair(
  sender: { id?: string; uniqueId?: string; cpPartnerId?: string } | null | undefined,
  receiver: { id?: string; uniqueId?: string; cpPartnerId?: string } | null | undefined
): boolean {
  if (!sender || !receiver) return false;
  const senderId = String(sender.id || '').trim();
  const senderUnique = String(sender.uniqueId || '').trim();
  const receiverId = String(receiver.id || '').trim();
  const receiverUnique = String(receiver.uniqueId || '').trim();

  if ((senderId && receiverId && senderId === receiverId) || (senderUnique && receiverUnique && senderUnique === receiverUnique)) {
    return false;
  }

  const senderPartner = String(sender.cpPartnerId || '').trim();
  const receiverPartner = String(receiver.cpPartnerId || '').trim();

  const senderMatchesReceiver =
    Boolean(senderPartner) &&
    (senderPartner === receiverId || (Boolean(receiverUnique) && senderPartner === receiverUnique));
  const receiverMatchesSender =
    Boolean(receiverPartner) &&
    (receiverPartner === senderId || (Boolean(senderUnique) && receiverPartner === senderUnique));

  return senderMatchesReceiver || receiverMatchesSender;
}

export interface SeatGiftFlightEvent {
  id: string;
  gift: GiftItem | ManagedGift;
  combo: number;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderSeatIndex?: number | null;
  receiverId: string;
  receiverName: string;
  receiverAvatar: string;
  receiverSeatIndex?: number | null;
  timestamp: number;
}

export interface SeatGiftBadge {
  id: string;
  giftIcon: string;
  giftName: string;
  combo: number;
  senderName: string;
  senderAvatar: string;
  seatIndex: number;
  createdAt: number;
  isLuxury: boolean;
}
