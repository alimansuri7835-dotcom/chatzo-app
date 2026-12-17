import { GiftItem, GiftWallEntry, GiftWallSendRecord, ManagedGift } from '../types';
import { mockGifts, REMOVED_NORMAL_GIFT_IDS } from '../data/mockData';

/**
 * Classic/Luxury & Chatzo Official gifts displayed on every receiver's Gift Wall,
 * in the requested priority order, followed by all remaining catalog gifts.
 */
export const GIFT_WALL_PRIORITY_IDS: string[] = [
  'gift-chatzo-special-kaaba-250k',
  'gift-chatzo-special-ram-mandir-250k',
  'gift-chatzo-special-golden-temple-250k',
  'gift-chatzo-special-sacred-cathedral-250k',
  'gift-royal-love-story-100k',
  'gift-sunset-rider-love-85k',
  'gift-rainy-bike-romance-80k',
  'gift-aurora-santa-sleigh-75k',
  'gift-moonlight-campfire-70k',
  'gift-merry-santa-dance-60k',
  'gift-starlight-santa-ride-55k',
  'gift-midnight-bouquet-love-40k',
  'gift-royal-palace-waltz-90k',
  'gift-golden-kingdom-2027-65k',
  'gift-birthday-ship-fiesta-50k',
  'gift-airoplain-heart-45k',
  'gift-christmas-merry-45k-diamonds',
  'gift-phoenix-fire-eagle-35k',
  'gift-fire-eagle-30k',
  'gift-black-panther-25k',
  'gift-red-saree-queen-20k',
  'gift-magic-genie-lamp-15k',
  // Chart 1 (16 gifts)
  'gift-pack-gift-box-10',
  'gift-pack-gold-coin-100',
  'gift-pack-crown-heart-150',
  'gift-pack-pink-rose-200',
  'gift-pack-love-hug-200',
  'gift-pack-love-hug-duo-200',
  'gift-pack-finger-heart-300',
  'gift-pack-finger-heart-purple-300',
  'gift-pack-red-rose-400',
  'gift-pack-i-love-u-400',
  'gift-pack-i-love-u-glow-400',
  'gift-pack-hand-heart-500',
  'gift-pack-hand-heart-glow-500',
  'gift-pack-treasure-chest-700',
  'gift-pack-planet-heart-850',
  'gift-pack-golden-pyramid-1000',
  // Chart 2 (22 gifts)
  'gift-pack2-ring-100000',
  'gift-pack2-necklace-70000',
  'gift-pack2-chest-50000',
  'gift-pack2-keys-10000',
  'gift-pack2-cake-5000',
  'gift-pack2-cigar-5000',
  'gift-pack2-axe-2000',
  'gift-pack2-bomb-2000',
  'gift-pack2-clock-1500',
  'gift-pack2-wilted-rose-1500',
  'gift-pack2-cat-1500',
  'gift-pack2-dog-1500',
  'gift-pack2-arrow-heart-1000',
  'gift-pack2-cocktail-800',
  'gift-pack2-teddy-800',
  'gift-pack2-flowers-600',
  'gift-pack2-ice-cream-500',
  'gift-pack2-beer-400',
  'gift-pack2-burger-400',
  'gift-pack2-shot-300',
  'gift-pack2-tea-coffee-200',
  'gift-pack2-glass-100',
];

export const GIFT_WALL_CP_IDS: string[] = [
  'gift-cp-candle-love-200k',
  'gift-cp-true-love-150k',
];

const ALIAS_ID_TO_CANONICAL: Record<string, string> = {};

export const GIFT_WALL_CLASSIC_IDS: string[] = Array.from(
  new Set([
    ...GIFT_WALL_PRIORITY_IDS,
    ...mockGifts
      .map((g) => g.id)
      .filter((id) => !ALIAS_ID_TO_CANONICAL[id]),
  ])
);

export const GLOBAL_TOP_BROADCAST_GIFT_IDS: string[] = [
  'gift-chatzo-special-kaaba-250k',
  'gift-chatzo-special-ram-mandir-250k',
  'gift-chatzo-special-golden-temple-250k',
  'gift-chatzo-special-sacred-cathedral-250k',
  'gift-royal-love-story-100k',
  'gift-sunset-rider-love-85k',
  'gift-rainy-bike-romance-80k',
  'gift-aurora-santa-sleigh-75k',
  'gift-moonlight-campfire-70k',
  'gift-merry-santa-dance-60k',
  'gift-starlight-santa-ride-55k',
  'gift-midnight-bouquet-love-40k',
  'gift-royal-palace-waltz-90k',
  'gift-golden-kingdom-2027-65k',
  'gift-birthday-ship-fiesta-50k',
  'gift-airoplain-heart-45k',
  'gift-christmas-merry-45k-diamonds',
  'gift-phoenix-fire-eagle-35k',
  'gift-fire-eagle-30k',
  'gift-black-panther-25k',
  'gift-red-saree-queen-20k',
  'gift-magic-genie-lamp-15k',
  'gift-cp-candle-love-200k',
  'gift-cp-true-love-150k',
];

export function isGlobalTopBroadcastGift(
  gift:
    | (Pick<GiftItem, 'id' | 'name' | 'cpOnly' | 'videoUrl'> &
        Partial<Pick<GiftItem, 'broadcastScope' | 'animationScope' | 'globalBroadcast'>>)
    | null
    | undefined
): boolean {
  if (!gift) return false;
  // Explicit Broadcast Scope from Master Admin Console (78350001):
  if (gift.broadcastScope === 'room_only' || gift.animationScope === 'room') {
    return false;
  }
  if (gift.broadcastScope === 'global' || gift.animationScope === 'global' || gift.globalBroadcast === true) {
    return true;
  }
  const rawId = String(gift.id || '').trim();
  if (GLOBAL_TOP_BROADCAST_GIFT_IDS.includes(rawId) || gift.cpOnly) {
    return true;
  }
  const normalizedName = String(gift.name || '').trim().toLowerCase();
  if (
    normalizedName.includes('holy kaaba') ||
    normalizedName.includes('shree ram mandir') ||
    normalizedName.includes('ram mandir') ||
    normalizedName.includes('golden temple') ||
    normalizedName.includes('sacred cathedral') ||
    normalizedName.includes('royal love story') ||
    normalizedName.includes('sunset rider love') ||
    normalizedName.includes('rainy bike romance') ||
    normalizedName.includes('aurora santa sleigh') ||
    normalizedName.includes('moonlight campfire') ||
    normalizedName.includes('santa dance party') ||
    normalizedName.includes('starlight santa ride') ||
    normalizedName.includes('midnight bouquet') ||
    normalizedName.includes('royal palace waltz') ||
    normalizedName.includes('2027 golden kingdom') ||
    normalizedName.includes('birthday ship fiesta') ||
    normalizedName.includes('inferno eagle') ||
    normalizedName.includes('merry christmas') ||
    normalizedName.includes('christmas') ||
    normalizedName.includes('blazing phoenix eagle') ||
    normalizedName.includes('phoenix eagle') ||
    normalizedName.includes('red saree queen') ||
    normalizedName.includes('airoplain') ||
    normalizedName.includes('aeroplane') ||
    normalizedName.includes('fire eagle') ||
    normalizedName.includes('black panther') ||
    normalizedName.includes('magic genie') ||
    normalizedName.includes('i love you forever') ||
    normalizedName.includes('true love embrace')
  ) {
    return true;
  }
  const vid = String(gift.videoUrl || '');
  if (
    vid.includes('muslim_46s2BSJb') ||
    vid.includes('hindu_24ysW9RL') ||
    vid.includes('sikh_O3tg79Qs') ||
    vid.includes('christan_ohKFMl8b') ||
    vid.includes('mranalqasm204_ssspin') ||
    vid.includes('nadinelove7560_ssspin') ||
    vid.includes('heather19920509_ssspin') ||
    vid.includes('beclena54_ssspin') ||
    vid.includes('zulfiqarali95_ssspin') ||
    vid.includes('Luceroleon1_ssspin') ||
    vid.includes('sanask400_ssspin') ||
    vid.includes('54606a0ffb3d708c9cbc0f8c015f8f72') ||
    vid.includes('aspennepas-ssspinio') ||
    vid.includes('gemini-generated-video-a72c57b3') ||
    vid.includes('f36ab9f3ab759055411e3b68e0483db6') ||
    vid.includes('airoplain-heart') ||
    vid.includes('oqmpo-ssspinio') ||
    vid.includes('from-klickpincom-800726008799616647') ||
    vid.includes('yishmaeljr-ssspinio') ||
    vid.includes('black-panther') ||
    vid.includes('djhitskrishna-ssspinio') ||
    vid.includes('1890ttt-ssspinio') ||
    vid.includes('1796449780_8f44d1c9') ||
    vid.includes('1796449843_ce090c59')
  ) {
    return true;
  }
  return false;
}

const NAME_MATCHERS: Array<{ canonicalId: string; keywords: string[] }> = [
  { canonicalId: 'gift-chatzo-special-kaaba-250k', keywords: ['holy kaaba', 'kaaba'] },
  { canonicalId: 'gift-chatzo-special-ram-mandir-250k', keywords: ['shree ram mandir', 'ram mandir'] },
  { canonicalId: 'gift-chatzo-special-golden-temple-250k', keywords: ['golden temple'] },
  { canonicalId: 'gift-chatzo-special-sacred-cathedral-250k', keywords: ['sacred cathedral', 'cathedral'] },
  { canonicalId: 'gift-royal-love-story-100k', keywords: ['royal love story'] },
  { canonicalId: 'gift-sunset-rider-love-85k', keywords: ['sunset rider love', 'sunset rider'] },
  { canonicalId: 'gift-rainy-bike-romance-80k', keywords: ['rainy bike romance', 'rainy bike'] },
  { canonicalId: 'gift-aurora-santa-sleigh-75k', keywords: ['aurora santa sleigh', 'santa sleigh'] },
  { canonicalId: 'gift-moonlight-campfire-70k', keywords: ['moonlight campfire'] },
  { canonicalId: 'gift-merry-santa-dance-60k', keywords: ['santa dance party', 'santa dance'] },
  { canonicalId: 'gift-starlight-santa-ride-55k', keywords: ['starlight santa ride', 'starlight santa'] },
  { canonicalId: 'gift-midnight-bouquet-love-40k', keywords: ['midnight bouquet'] },
  { canonicalId: 'gift-royal-palace-waltz-90k', keywords: ['royal palace waltz', 'palace waltz'] },
  { canonicalId: 'gift-golden-kingdom-2027-65k', keywords: ['2027 golden kingdom', 'golden kingdom'] },
  { canonicalId: 'gift-birthday-ship-fiesta-50k', keywords: ['birthday ship fiesta', 'birthday ship'] },
  { canonicalId: 'gift-airoplain-heart-45k', keywords: ['aeroplane heart', 'airoplain heart'] },
  { canonicalId: 'gift-christmas-merry-45k-diamonds', keywords: ['inferno eagle', 'merry christmas', 'christmas'] },
  { canonicalId: 'gift-phoenix-fire-eagle-35k', keywords: ['blazing phoenix eagle', 'phoenix eagle'] },
  { canonicalId: 'gift-fire-eagle-30k', keywords: ['fire eagle'] },
  { canonicalId: 'gift-black-panther-25k', keywords: ['black panther'] },
  { canonicalId: 'gift-red-saree-queen-20k', keywords: ['red saree queen', 'red saree'] },
  { canonicalId: 'gift-magic-genie-lamp-15k', keywords: ['magic genie lamp', 'magic genie'] },
  // Chart 1 name matchers (more specific prefixes before shorter ones)
  { canonicalId: 'gift-pack-gift-box-10', keywords: ['gift box'] },
  { canonicalId: 'gift-pack-gold-coin-100', keywords: ['gold coin'] },
  { canonicalId: 'gift-pack-crown-heart-150', keywords: ['crown heart'] },
  { canonicalId: 'gift-pack-pink-rose-200', keywords: ['pink rose'] },
  { canonicalId: 'gift-pack-love-hug-duo-200', keywords: ['love hug duo'] },
  { canonicalId: 'gift-pack-love-hug-200', keywords: ['love hug'] },
  { canonicalId: 'gift-pack-finger-heart-purple-300', keywords: ['finger heart purple'] },
  { canonicalId: 'gift-pack-finger-heart-300', keywords: ['finger heart'] },
  { canonicalId: 'gift-pack2-wilted-rose-1500', keywords: ['wilted rose'] },
  { canonicalId: 'gift-pack-red-rose-400', keywords: ['red rose'] },
  { canonicalId: 'gift-pack-i-love-u-glow-400', keywords: ['i love u glow'] },
  { canonicalId: 'gift-pack-i-love-u-400', keywords: ['i love u'] },
  { canonicalId: 'gift-pack-hand-heart-glow-500', keywords: ['hand heart glow'] },
  { canonicalId: 'gift-pack-hand-heart-500', keywords: ['hand heart'] },
  { canonicalId: 'gift-pack-treasure-chest-700', keywords: ['treasure chest'] },
  { canonicalId: 'gift-pack-planet-heart-850', keywords: ['planet heart'] },
  { canonicalId: 'gift-pack-golden-pyramid-1000', keywords: ['golden pyramid'] },
  // Chart 2 name matchers
  { canonicalId: 'gift-pack2-ring-100000', keywords: ['ring'] },
  { canonicalId: 'gift-pack2-necklace-70000', keywords: ['necklace'] },
  { canonicalId: 'gift-pack2-chest-50000', keywords: ['chest'] },
  { canonicalId: 'gift-pack2-keys-10000', keywords: ['keys', 'key'] },
  { canonicalId: 'gift-pack2-cake-5000', keywords: ['cake'] },
  { canonicalId: 'gift-pack2-cigar-5000', keywords: ['cigar'] },
  { canonicalId: 'gift-pack2-axe-2000', keywords: ['axe'] },
  { canonicalId: 'gift-pack2-bomb-2000', keywords: ['bomb'] },
  { canonicalId: 'gift-pack2-clock-1500', keywords: ['clock'] },
  { canonicalId: 'gift-pack2-cat-1500', keywords: ['cat'] },
  { canonicalId: 'gift-pack2-dog-1500', keywords: ['dog'] },
  { canonicalId: 'gift-pack2-arrow-heart-1000', keywords: ['arrow heart', 'arrow hear'] },
  { canonicalId: 'gift-pack2-cocktail-800', keywords: ['cocktail'] },
  { canonicalId: 'gift-pack2-teddy-800', keywords: ['teddy'] },
  { canonicalId: 'gift-pack2-flowers-600', keywords: ['flowers', 'flower'] },
  { canonicalId: 'gift-pack2-ice-cream-500', keywords: ['ice cream'] },
  { canonicalId: 'gift-pack2-beer-400', keywords: ['beer'] },
  { canonicalId: 'gift-pack2-burger-400', keywords: ['burger'] },
  { canonicalId: 'gift-pack2-shot-300', keywords: ['shot'] },
  { canonicalId: 'gift-pack2-tea-coffee-200', keywords: ['tea/coffee', 'tea'] },
  { canonicalId: 'gift-pack2-glass-100', keywords: ['glass'] },
];

export interface GiftWallSlotDef {
  id: string;
  name: string;
  icon: string;
  coinPrice: number;
  videoUrl?: string;
  imageUrl?: string;
  isCpOnly?: boolean;
}

export const GIFT_WALL_SLOTS: GiftWallSlotDef[] = GIFT_WALL_CLASSIC_IDS.map((id): GiftWallSlotDef | null => {
  const found = mockGifts.find((g) => g.id === id);
  if (!found) return null;
  return {
    id,
    name: found.name,
    icon: found.icon || '🎁',
    coinPrice: found.coinPrice || found.diamondPrice || 0,
    videoUrl: found.videoUrl || '',
    imageUrl: found.imageUrl || found.thumbnailUrl || '',
    isCpOnly: Boolean(found.cpOnly || GIFT_WALL_CP_IDS.includes(id)),
  };
}).filter((slot): slot is GiftWallSlotDef => slot !== null);

export function isValidGiftWallImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.length < 5) return false;
  if (
    trimmed.startsWith('blob:') ||
    trimmed.includes('.mp4') ||
    trimmed.includes('.webm') ||
    trimmed.includes('.svga') ||
    trimmed.startsWith('data:video')
  ) {
    return false;
  }
  return (
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  );
}

export function isValidGiftWallVideoUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.length < 5 || trimmed.startsWith('blob:')) return false;
  const isVideo =
    trimmed.includes('.mp4') ||
    trimmed.includes('.webm') ||
    trimmed.startsWith('data:video');
  if (!isVideo) return false;
  return (
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:video')
  );
}

/**
 * Builds the authoritative Gift Wall catalog STRICTLY from currently LIVE active gifts.
 * Deleted, inactive, removed, showOnGiftWall === false, or broken/missing-media gifts are excluded.
 */
export function buildLiveGiftWallCatalog(
  liveGifts: ManagedGift[] | undefined | null
): GiftWallSlotDef[] {
  const source = Array.isArray(liveGifts) ? liveGifts : [];
  const byCanonicalId = new Map<string, GiftWallSlotDef & { _sortOrder: number }>();

  for (const lg of source) {
    if (!lg || !lg.id) continue;
    if (REMOVED_NORMAL_GIFT_IDS.has(lg.id)) continue;
    if (lg.deleted) continue;
    if (lg.active === false || lg.isActive === false) continue;
    if (lg.showOnGiftWall === false) continue;

    const canonicalId =
      resolveGiftWallCanonicalId({
        id: lg.id,
        name: lg.name,
        cpOnly: lg.cpOnly,
      }) || lg.id;

    if (REMOVED_NORMAL_GIFT_IDS.has(canonicalId)) continue;

    // Resolve valid non-broken live image/video URLs (preferring live gift record, falling back to canonical catalog asset)
    const fallbackMock = mockGifts.find((m) => m.id === canonicalId || m.id === lg.id);

    const rawVideoCandidates = [
      lg.videoUrl,
      lg.assetType === 'mp4' ? lg.animationUrl : '',
      lg.animationUrl && String(lg.animationUrl).includes('.mp4') ? lg.animationUrl : '',
      fallbackMock?.videoUrl,
    ];
    const validVideoUrl =
      rawVideoCandidates.find((u) => isValidGiftWallVideoUrl(u))?.trim() || '';

    const rawImageCandidates = [
      lg.imageUrl,
      lg.thumbnailUrl,
      fallbackMock?.imageUrl,
      fallbackMock?.thumbnailUrl,
    ];
    const validImageUrl =
      rawImageCandidates.find((u) => isValidGiftWallImageUrl(u))?.trim() || '';

    // Only show gifts that have a real, valid live image or video asset
    if (!validVideoUrl && !validImageUrl) continue;

    if (!byCanonicalId.has(canonicalId)) {
      byCanonicalId.set(canonicalId, {
        id: canonicalId,
        name: lg.name || fallbackMock?.name || 'Gift',
        icon: lg.icon || fallbackMock?.icon || '🎁',
        coinPrice: Number(lg.coinPrice || lg.diamondPrice || fallbackMock?.coinPrice || 0),
        videoUrl: validVideoUrl,
        imageUrl: validImageUrl,
        isCpOnly: Boolean(lg.cpOnly || GIFT_WALL_CP_IDS.includes(canonicalId)),
        _sortOrder: Number(lg.sortOrder ?? 999),
      });
    }
  }

  const priorityIndex = new Map<string, number>();
  GIFT_WALL_PRIORITY_IDS.forEach((id, idx) => priorityIndex.set(id, idx));

  return Array.from(byCanonicalId.values())
    .sort((a, b) => {
      const pa = priorityIndex.has(a.id) ? priorityIndex.get(a.id)! : 10000;
      const pb = priorityIndex.has(b.id) ? priorityIndex.get(b.id)! : 10000;
      if (pa !== pb) return pa - pb;
      if (a._sortOrder !== b._sortOrder) return a._sortOrder - b._sortOrder;
      return b.coinPrice - a.coinPrice;
    })
    .map(({ _sortOrder: _ignored, ...slot }) => slot);
}

/**
 * Resolves a sent gift (from mockGifts or Firestore liveGifts) to its canonical Gift Wall ID.
 */
export function resolveGiftWallCanonicalId(
  gift: Pick<GiftItem, 'id' | 'name' | 'cpOnly'> | null | undefined
): string | null {
  if (!gift) return null;
  const rawId = String(gift.id || '').trim();

  if (ALIAS_ID_TO_CANONICAL[rawId]) {
    return ALIAS_ID_TO_CANONICAL[rawId];
  }
  if (GIFT_WALL_CP_IDS.includes(rawId)) {
    return rawId;
  }
  if (GIFT_WALL_CLASSIC_IDS.includes(rawId)) {
    return rawId;
  }

  const normalizedName = String(gift.name || '').trim().toLowerCase();
  if (normalizedName) {
    for (const matcher of NAME_MATCHERS) {
      if (
        matcher.keywords.some((kw) =>
          kw.length <= 4
            ? normalizedName === kw ||
              normalizedName.startsWith(`${kw}/`) ||
              normalizedName.endsWith(`/${kw}`)
            : normalizedName.includes(kw)
        )
      ) {
        return matcher.canonicalId;
      }
    }

    const exactCatalogMatch = mockGifts.find(
      (g) => String(g.name || '').trim().toLowerCase() === normalizedName
    );
    if (exactCatalogMatch) {
      return ALIAS_ID_TO_CANONICAL[exactCatalogMatch.id] || exactCatalogMatch.id;
    }
  }

  if (gift.cpOnly) {
    return rawId || 'gift-cp-exclusive';
  }
  if (rawId) {
    return rawId;
  }

  return null;
}

export function isGiftWallEligible(
  gift:
    | (Pick<GiftItem, 'id' | 'name' | 'cpOnly'> &
        Partial<Pick<GiftItem, 'showOnGiftWall' | 'giftWallMinCoins' | 'coinPrice' | 'diamondPrice'>>)
    | null
    | undefined,
  combo = 1
): boolean {
  if (!gift) return false;
  if (gift.showOnGiftWall === false) {
    return false;
  }
  const minThreshold = Number(gift.giftWallMinCoins || 0);
  if (minThreshold > 0) {
    const unitCoins = Number(gift.coinPrice || gift.diamondPrice || 0);
    const totalCoins = unitCoins * Math.max(1, Number(combo || 1));
    if (totalCoins < minThreshold) {
      return false;
    }
  }
  if (gift.showOnGiftWall === true) {
    return true;
  }
  return resolveGiftWallCanonicalId(gift) !== null;
}

/**
 * Merges a newly received Gift Wall eligible gift into the receiver's giftWall array.
 * Preserves full sender transaction history (records), First Gifter, Light Up Gifter,
 * and accumulates received counts so Top Gifter and All Records work 100% in real time.
 */
export function mergeGiftWallEntry(
  existingWall: GiftWallEntry[] | undefined,
  gift: GiftItem,
  combo: number,
  sender: { id: string; name: string; avatar: string }
): GiftWallEntry[] {
  const safeWall: GiftWallEntry[] = Array.isArray(existingWall) ? [...existingWall] : [];
  const canonicalId = resolveGiftWallCanonicalId(gift);
  if (!canonicalId) {
    return safeWall;
  }

  const isCp = Boolean(gift.cpOnly || GIFT_WALL_CP_IDS.includes(canonicalId));
  const canonicalCatalogItem = mockGifts.find((g) => g.id === canonicalId);

  const entryKey = canonicalId;

  const existingIdx = safeWall.findIndex((item) => {
    const itemCanonical = resolveGiftWallCanonicalId({
      id: item.giftId || item.id,
      name: item.name,
      cpOnly: item.isCpOnly,
    });
    return (
      item.id === canonicalId ||
      item.giftId === canonicalId ||
      itemCanonical === canonicalId
    );
  });

  const now = Date.now();
  const sendAmount = Math.max(1, Number(combo || 1));
  const existingEntry = existingIdx >= 0 ? safeWall[existingIdx] : undefined;
  const prevCount = existingEntry ? Number(existingEntry.count || 0) : 0;

  // Build existing records list, synthesizing a record if legacy entry existed without `records`
  const prevRecords: GiftWallSendRecord[] =
    existingEntry && Array.isArray(existingEntry.records) && existingEntry.records.length > 0
      ? [...existingEntry.records]
      : existingEntry && prevCount > 0 && existingEntry.senderName
      ? [
          {
            id: `legacy-${existingEntry.sentAt || now}`,
            senderId: existingEntry.senderId || existingEntry.senderName,
            senderName: existingEntry.senderName,
            senderAvatar: existingEntry.senderAvatar || '',
            count: prevCount,
            sentAt: Number(existingEntry.sentAt || now - 1000),
          },
        ]
      : [];

  const newRecord: GiftWallSendRecord = {
    id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
    senderId: sender.id || sender.name || 'member',
    senderName: sender.name || 'Member',
    senderAvatar: sender.avatar || '',
    count: sendAmount,
    sentAt: now,
  };

  const mergedRecords = [newRecord, ...prevRecords].slice(0, 50);

  // Determine earliest gifter (First Gifter)
  const earliestRecord = mergedRecords.reduce(
    (earliest, rec) => (rec.sentAt < earliest.sentAt ? rec : earliest),
    newRecord
  );

  const firstSenderId = existingEntry?.firstSenderId || earliestRecord.senderId;
  const firstSenderName = existingEntry?.firstSenderName || earliestRecord.senderName;
  const firstSenderAvatar = existingEntry?.firstSenderAvatar || earliestRecord.senderAvatar;
  const firstSentAt = existingEntry?.firstSentAt || earliestRecord.sentAt;

  // Determine Light Up gifter (the user who lit up the gift)
  const lightUpSenderId = existingEntry?.lightUpSenderId || earliestRecord.senderId;
  const lightUpSenderName = existingEntry?.lightUpSenderName || earliestRecord.senderName;
  const lightUpSenderAvatar = existingEntry?.lightUpSenderAvatar || earliestRecord.senderAvatar;
  const lightUpSentAt = existingEntry?.lightUpSentAt || earliestRecord.sentAt;

  const resolvedVideoUrl =
    gift.videoUrl ||
    (gift.animationUrl && gift.animationUrl.includes('.mp4') ? gift.animationUrl : '') ||
    canonicalCatalogItem?.videoUrl ||
    existingEntry?.videoUrl ||
    '';
  const resolvedImageUrl =
    gift.imageUrl ||
    gift.thumbnailUrl ||
    canonicalCatalogItem?.imageUrl ||
    canonicalCatalogItem?.thumbnailUrl ||
    existingEntry?.imageUrl ||
    '';

  const updatedEntry: GiftWallEntry = {
    id: entryKey,
    giftId: canonicalId,
    name: canonicalCatalogItem?.name || gift.name,
    icon: canonicalCatalogItem?.icon || gift.icon || '🎁',
    count: prevCount + sendAmount,
    videoUrl: resolvedVideoUrl,
    imageUrl: resolvedImageUrl,
    coinPrice: Number(
      gift.coinPrice ||
        canonicalCatalogItem?.coinPrice ||
        gift.diamondPrice ||
        existingEntry?.coinPrice ||
        0
    ),
    isCpOnly: isCp,
    senderId: sender.id,
    senderName: sender.name || 'Member',
    senderAvatar: sender.avatar || '',
    sentAt: now,
    firstSenderId,
    firstSenderName,
    firstSenderAvatar,
    firstSentAt,
    lightUpSenderId,
    lightUpSenderName,
    lightUpSenderAvatar,
    lightUpSentAt,
    records: mergedRecords,
  };

  if (existingIdx >= 0) {
    safeWall.splice(existingIdx, 1);
  }
  return [updatedEntry, ...safeWall].slice(0, 60);
}
