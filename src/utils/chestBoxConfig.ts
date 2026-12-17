import { RoomChestState } from '../types';

export type ChestBoxTierNumber = 1 | 2 | 3;

export const T1_TARGET = 35000;
export const T2_TARGET = 300000;
export const T3_TARGET = 500000;
export const ROUND_TOTAL_TARGET = T1_TARGET + T2_TARGET + T3_TARGET; // 835,000

export interface ChestTopBonusDef {
  rank: 1 | 2 | 3;
  giftId: string;
  giftName: string;
  giftIcon: string;
  bonusDiamonds: number;
}

export interface ChestTierConfig {
  tier: ChestBoxTierNumber;
  name: string;
  shortLabel: string;
  targetCoins: number;
  icon: string;
  imageUrl: string;
  openImageUrl: string;
  gradient: string;
  borderColor: string;
  glowColor: string;
  openGlowColor: string;
  visitorDiamondMin: number;
  visitorDiamondMax: number;
  topBonuses: [ChestTopBonusDef, ChestTopBonusDef, ChestTopBonusDef];
}

export const CHEST_BOX_TIERS: ChestTierConfig[] = [
  {
    tier: 1,
    name: '1st Chest Box',
    shortLabel: '35K',
    targetCoins: T1_TARGET,
    icon: '🧰',
    imageUrl: '/assets/aistudio/1ST_BOX_95c00722.png',
    openImageUrl: '/assets/aistudio/1ST_BOX_95c00722.png',
    gradient: 'from-sky-500 via-blue-500 to-cyan-400',
    borderColor: 'border-sky-400/85',
    glowColor: 'rgba(56,189,248,0.8)',
    openGlowColor: 'rgba(56,189,248,0.9)',
    visitorDiamondMin: 20,
    visitorDiamondMax: 80,
    topBonuses: [
      { rank: 1, giftId: 'gift-pack2-cake-5000', giftName: 'Cake', giftIcon: '🎂', bonusDiamonds: 500 },
      { rank: 2, giftId: 'gift-pack2-arrow-heart-1000', giftName: 'Arrow Heart', giftIcon: '💘', bonusDiamonds: 300 },
      { rank: 3, giftId: 'gift-pack2-cocktail-800', giftName: 'Cocktail', giftIcon: '🍹', bonusDiamonds: 150 },
    ],
  },
  {
    tier: 2,
    name: '2nd Chest Box',
    shortLabel: '300K',
    targetCoins: T2_TARGET,
    icon: '👑',
    imageUrl: '/assets/aistudio/2ND_BOX_04f7c788.png',
    openImageUrl: '/assets/aistudio/2ND_BOX_04f7c788.png',
    gradient: 'from-fuchsia-600 via-purple-500 to-amber-400',
    borderColor: 'border-fuchsia-400/85',
    glowColor: 'rgba(217,70,239,0.8)',
    openGlowColor: 'rgba(217,70,239,0.92)',
    visitorDiamondMin: 80,
    visitorDiamondMax: 250,
    topBonuses: [
      { rank: 1, giftId: 'gift-magic-genie-lamp-15k', giftName: 'Magic Genie Lamp', giftIcon: '🧞', bonusDiamonds: 2500 },
      { rank: 2, giftId: 'gift-pack2-keys-10000', giftName: 'Keys', giftIcon: '🔑', bonusDiamonds: 1500 },
      { rank: 3, giftId: 'gift-pack2-cake-5000', giftName: 'Cake', giftIcon: '🎂', bonusDiamonds: 800 },
    ],
  },
  {
    tier: 3,
    name: '3rd Royal Chest Box',
    shortLabel: '500K',
    targetCoins: T3_TARGET,
    icon: '💎',
    imageUrl: '/assets/aistudio/3RD_BOX_7273a540.png',
    openImageUrl: '/assets/aistudio/3RD_BOX_7273a540.png',
    gradient: 'from-amber-400 via-orange-500 to-rose-500',
    borderColor: 'border-amber-400/95',
    glowColor: 'rgba(251,191,36,0.88)',
    openGlowColor: 'rgba(251,191,36,0.95)',
    visitorDiamondMin: 200,
    visitorDiamondMax: 500,
    topBonuses: [
      { rank: 1, giftId: 'gift-birthday-surprise-50k', giftName: 'Birthday Surprise', giftIcon: '🎂', bonusDiamonds: 5000 },
      { rank: 2, giftId: 'gift-fire-eagle-30k', giftName: 'Fire Eagle', giftIcon: '🦅', bonusDiamonds: 3000 },
      { rank: 3, giftId: 'gift-golden-lion-20k', giftName: 'Golden Lion', giftIcon: '🦁', bonusDiamonds: 1500 },
    ],
  },
];

export function getChestTierConfig(tier: number): ChestTierConfig {
  return CHEST_BOX_TIERS.find((c) => c.tier === tier) || CHEST_BOX_TIERS[0];
}

export const CHEST_BROADCAST_TTL_MS = 5 * 60 * 1000; // 5 minutes live diamond drop window
export const CHEST_CYCLE_DURATION_MS = 86_400_000; // 24 hours in milliseconds

export function getISTDateKey(nowMs: number = Date.now()): string {
  try {
    const d = new Date(nowMs);
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(d);
  } catch {
    const d = new Date(nowMs + (5.5 * 3600 * 1000));
    return d.toISOString().slice(0, 10);
  }
}

export function getBoxProgress(
  tier: ChestBoxTierNumber,
  cycleGiftedDiamonds: number
): { current: number; target: number; percent: number; isCompleted: boolean; remaining: number } {
  const gifted = Math.max(0, cycleGiftedDiamonds);
  let current = 0;
  let target = T1_TARGET;
  if (tier === 1) {
    target = T1_TARGET;
    current = Math.min(target, gifted);
  } else if (tier === 2) {
    target = T2_TARGET;
    const excessAfterT1 = Math.max(0, gifted - T1_TARGET);
    current = Math.min(target, excessAfterT1);
  } else {
    target = T3_TARGET;
    const excessAfterT1T2 = Math.max(0, gifted - T1_TARGET - T2_TARGET);
    current = Math.min(target, excessAfterT1T2);
  }
  const remaining = Math.max(0, target - current);
  const percent = Math.min(100, Math.round((current / target) * 100));
  return { current, target, percent, isCompleted: current >= target, remaining };
}

export function formatChestOpenCountdownMMSS(countdownEndsAt: number, nowMs: number = Date.now()): string {
  const remaining = Math.max(0, countdownEndsAt - nowMs);
  const totalSeconds = Math.floor(remaining / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getDetectedUserTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (typeof resolved === 'string' && resolved.trim().length > 0) {
      return resolved.trim();
    }
  } catch {}
  return 'UTC';
}

export function formatChestCountdownHMS(remainingMs: number): string {
  const clampedMs = Math.max(0, Math.min(CHEST_CYCLE_DURATION_MS, Math.floor(remainingMs)));
  const totalSeconds = Math.floor(clampedMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [
    String(hours).padStart(2, '0'),
    String(minutes).padStart(2, '0'),
    String(seconds).padStart(2, '0'),
  ].join(':');
}

export function formatChestTimestampInLocalTimeZone(
  epochMs: number,
  options?: { includeDate?: boolean; includeSeconds?: boolean; includeTimeZoneName?: boolean }
): string {
  const safeMs = Number.isFinite(epochMs) && epochMs > 0 ? epochMs : Date.now();
  const dateObj = new Date(safeMs);
  const detectedZone = getDetectedUserTimeZone();
  const includeDate = options?.includeDate ?? false;
  const includeSeconds = options?.includeSeconds ?? false;
  const includeTimeZoneName = options?.includeTimeZoneName ?? true;

  const buildFormatOptions = (timeZone: string): Intl.DateTimeFormatOptions => ({
    timeZone,
    ...(includeDate ? { month: 'short', day: '2-digit' } : {}),
    hour: '2-digit',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
    ...(includeTimeZoneName ? { timeZoneName: 'short' } : {}),
  });

  try {
    return new Intl.DateTimeFormat(undefined, buildFormatOptions(detectedZone)).format(dateObj);
  } catch {
    try {
      return new Intl.DateTimeFormat('en-US', buildFormatOptions('UTC')).format(dateObj);
    } catch {
      return dateObj.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    }
  }
}

function extractEpochFromCycleId(cycleId: unknown): number | null {
  if (typeof cycleId !== 'string') return null;
  const match = cycleId.match(/chest-cycle-(\d{10,15})/);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 1_600_000_000_000 ? parsed : null;
}

function resolveRawCycleStartMs(raw: any, nowMs: number): number {
  if (!raw || typeof raw !== 'object') return nowMs;
  const explicitStart = Number(raw.cycleStartedAt || 0);
  if (Number.isFinite(explicitStart) && explicitStart > 1_600_000_000_000) {
    return explicitStart;
  }
  const explicitExpires = Number(raw.cycleExpiresAt || 0);
  if (Number.isFinite(explicitExpires) && explicitExpires > 1_600_000_000_000) {
    return explicitExpires - CHEST_CYCLE_DURATION_MS;
  }
  const fromId = extractEpochFromCycleId(raw.cycleId);
  if (fromId) return fromId;
  const updated = Number(raw.updatedAt || 0);
  if (Number.isFinite(updated) && updated > 1_600_000_000_000) {
    return updated;
  }
  return nowMs;
}

export function hasChestCycleExpired(raw: any, nowMs: number = Date.now()): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const startedAt = resolveRawCycleStartMs(raw, nowMs);
  const expiresAt =
    Number.isFinite(Number(raw.cycleExpiresAt)) && Number(raw.cycleExpiresAt) > startedAt
      ? Number(raw.cycleExpiresAt)
      : startedAt + CHEST_CYCLE_DURATION_MS;
  return nowMs >= expiresAt;
}

export function createInitialChestState(nowMs: number = Date.now()): RoomChestState {
  const safeNow = Number.isFinite(nowMs) && nowMs > 0 ? Math.floor(nowMs) : Date.now();
  const dayKey = getISTDateKey(safeNow);
  return {
    cycleId: `chest-cycle-${safeNow}`,
    cycleDateKey: dayKey,
    cycleStartedAt: safeNow,
    cycleExpiresAt: safeNow + CHEST_CYCLE_DURATION_MS,
    roundNumber: 1,
    cycleGiftedDiamonds: 0,
    progressCoins: 0,
    contributors: [],
    openedTiers: [],
    openedAtByTier: {},
    countdownEndsAtByTier: {},
    claimedByTier: {},
    winnersByTier: {},
    updatedAt: safeNow,
  };
}

export function normalizeChestState(raw: any, nowMs: number = Date.now()): RoomChestState {
  const safeNow = Number.isFinite(nowMs) && nowMs > 0 ? Math.floor(nowMs) : Date.now();
  const currentDayKey = getISTDateKey(safeNow);

  if (!raw || typeof raw !== 'object') {
    return createInitialChestState(safeNow);
  }

  const storedDayKey = raw.cycleDateKey || getISTDateKey(raw.cycleStartedAt || safeNow);

  // Midnight (12:00 AM) Auto-Reset for Incomplete Boxes
  if (currentDayKey !== storedDayKey) {
    return {
      cycleId: `chest-cycle-${safeNow}`,
      cycleDateKey: currentDayKey,
      cycleStartedAt: safeNow,
      cycleExpiresAt: safeNow + CHEST_CYCLE_DURATION_MS,
      roundNumber: 1,
      cycleGiftedDiamonds: 0,
      progressCoins: 0,
      contributors: [],
      openedTiers: [],
      openedAtByTier: {},
      countdownEndsAtByTier: {},
      claimedByTier: {},
      winnersByTier: {},
      updatedAt: safeNow,
    };
  }

  const rawStart = resolveRawCycleStartMs(raw, safeNow);
  const cycleStartedAt = rawStart > safeNow + 5 * 60 * 1000 ? safeNow : rawStart;
  const rawExpires = Number(raw.cycleExpiresAt || 0);
  const cycleExpiresAt =
    Number.isFinite(rawExpires) &&
    rawExpires > cycleStartedAt &&
    rawExpires <= cycleStartedAt + CHEST_CYCLE_DURATION_MS
      ? rawExpires
      : cycleStartedAt + CHEST_CYCLE_DURATION_MS;

  if (safeNow >= cycleExpiresAt) {
    const elapsedCycles = Math.max(
      1,
      Math.floor((safeNow - cycleStartedAt) / CHEST_CYCLE_DURATION_MS)
    );
    const alignedCycleStart = cycleStartedAt + elapsedCycles * CHEST_CYCLE_DURATION_MS;
    return {
      cycleId: `chest-cycle-${alignedCycleStart}`,
      cycleDateKey: getISTDateKey(alignedCycleStart),
      cycleStartedAt: alignedCycleStart,
      cycleExpiresAt: alignedCycleStart + CHEST_CYCLE_DURATION_MS,
      roundNumber: 1,
      cycleGiftedDiamonds: 0,
      progressCoins: 0,
      contributors: [],
      openedTiers: [],
      openedAtByTier: {},
      countdownEndsAtByTier: {},
      claimedByTier: {},
      winnersByTier: {},
      updatedAt: safeNow,
    };
  }

  const gifted = Math.max(0, Number(raw.cycleGiftedDiamonds ?? raw.progressCoins ?? 0));

  return {
    cycleId:
      typeof raw.cycleId === 'string' && raw.cycleId
        ? raw.cycleId
        : `chest-cycle-${cycleStartedAt}`,
    cycleDateKey: typeof raw.cycleDateKey === 'string' && raw.cycleDateKey ? raw.cycleDateKey : currentDayKey,
    cycleStartedAt,
    cycleExpiresAt,
    roundNumber: Math.max(1, Number(raw.roundNumber || 1)),
    cycleGiftedDiamonds: gifted,
    progressCoins: gifted,
    contributors: Array.isArray(raw.contributors) ? raw.contributors.slice(0, 15) : [],
    openedTiers: Array.isArray(raw.openedTiers)
      ? raw.openedTiers
          .map((n: any) => Number(n))
          .filter((n: number) => n === 1 || n === 2 || n === 3)
      : [],
    openedAtByTier:
      raw.openedAtByTier && typeof raw.openedAtByTier === 'object' ? { ...raw.openedAtByTier } : {},
    countdownEndsAtByTier:
      raw.countdownEndsAtByTier && typeof raw.countdownEndsAtByTier === 'object' ? { ...raw.countdownEndsAtByTier } : {},
    claimedByTier:
      raw.claimedByTier && typeof raw.claimedByTier === 'object' ? { ...raw.claimedByTier } : {},
    winnersByTier:
      raw.winnersByTier && typeof raw.winnersByTier === 'object' ? { ...raw.winnersByTier } : {},
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : safeNow,
  };
}

export function getChestCycleRemainingMs(
  state: RoomChestState | null | undefined,
  nowMs: number = Date.now()
): number {
  const normalized = normalizeChestState(state, nowMs);
  return Math.max(0, normalized.cycleExpiresAt - nowMs);
}

export function getNextChestTier(state: RoomChestState): ChestTierConfig {
  for (const cfg of CHEST_BOX_TIERS) {
    if (!state.openedTiers.includes(cfg.tier)) {
      return cfg;
    }
  }
  return CHEST_BOX_TIERS[2];
}

export function getClaimableChestTiersForUser(
  state: RoomChestState | null | undefined,
  userId: string | undefined,
  nowMs: number = Date.now()
): ChestBoxTierNumber[] {
  if (!state || !userId) return [];
  const normalized = normalizeChestState(state, nowMs);
  const claimable: ChestBoxTierNumber[] = [];
  for (const tier of normalized.openedTiers || []) {
    if (tier !== 1 && tier !== 2 && tier !== 3) continue;
    const claimedList = Array.isArray(normalized.claimedByTier?.[String(tier)])
      ? normalized.claimedByTier[String(tier)]
      : [];
    if (!claimedList.includes(userId)) {
      claimable.push(tier);
    }
  }
  return claimable;
}

export function rollChestVisitorDiamonds(tier: ChestBoxTierNumber): number {
  const cfg = CHEST_BOX_TIERS.find((c) => c.tier === tier) || CHEST_BOX_TIERS[0];
  const span = Math.max(1, cfg.visitorDiamondMax - cfg.visitorDiamondMin);
  return cfg.visitorDiamondMin + Math.floor(Math.random() * (span + 1));
}
