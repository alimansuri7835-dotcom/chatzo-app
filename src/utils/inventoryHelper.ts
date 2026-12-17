import { User, BackpackInventoryItem } from '../types';
import { resolveEffectiveVipFrame } from './vipHelper';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;

/**
 * Checks if an inventory/backpack item has an expiration timestamp and is currently expired.
 */
export function isInventoryItemExpired(
  item?: { expiresAt?: number | null; status?: string } | null,
  nowMs: number = Date.now()
): boolean {
  if (!item) return false;
  if (item.status === 'expired') return true;
  if (typeof item.expiresAt === 'number' && item.expiresAt > 0) {
    return nowMs > item.expiresAt;
  }
  return false;
}

/**
 * Formats the countdown badge for User Backpack items (e.g., "10d left", "9d left", "Expired", or "Permanent").
 */
export function getRemainingDaysLabel(
  expiresAt?: number | null,
  nowMs: number = Date.now()
): string {
  if (expiresAt === null || expiresAt === undefined) {
    return 'Permanent';
  }
  if (typeof expiresAt !== 'number' || expiresAt <= 0) {
    return 'Permanent';
  }
  const diffMs = expiresAt - nowMs;
  if (diffMs <= 0) {
    return 'Expired';
  }

  const daysLeft = Math.ceil(diffMs / ONE_DAY_MS);
  if (daysLeft >= 1) {
    return `${daysLeft}d left`;
  }

  const hoursLeft = Math.max(1, Math.ceil(diffMs / ONE_HOUR_MS));
  return `${hoursLeft}h left`;
}

/**
 * Finds a backpack item record for a user by itemId (e.g. 'neon_wings_starter' or 'cyber_car_entry').
 */
export function findUserBackpackItem(
  user?: Partial<User> | null,
  itemId?: string
): BackpackInventoryItem | undefined {
  if (!user || !itemId || !Array.isArray(user.backpackItems)) return undefined;
  return user.backpackItems.find((b) => b.itemId === itemId || b.id === itemId);
}

/**
 * Resolves the user's active avatar frame for PartyRoom.tsx and AvatarWithFrame.tsx.
 * If the equipped frame has an `expiresAt` in the user's backpack and `Date.now() > item.expiresAt`,
 * it automatically falls back to the default/VIP frame.
 */
export function resolveValidUserAvatarFrame(
  user?: Partial<User> | null,
  explicitFrameId?: string,
  vipLevelOverride?: number,
  nowMs: number = Date.now()
): string | undefined {
  let candidateFrameId =
    explicitFrameId || user?.activeAvatarFrame || user?.avatarFrame;
  const effectiveVipLevel = vipLevelOverride ?? user?.vipLevel ?? 0;

  if (
    candidateFrameId === '1st_recharge_avatar_frame' ||
    candidateFrameId === 'chatzo_super_admin_avatar_frame'
  ) {
    candidateFrameId = undefined;
  }

  if (candidateFrameId) {
    const bagRecord = findUserBackpackItem(user, candidateFrameId);
    if (bagRecord && isInventoryItemExpired(bagRecord, nowMs)) {
      // Expired starter/timed frame -> fallback to default/VIP frame
      return resolveEffectiveVipFrame(undefined, effectiveVipLevel);
    }
  }

  return resolveEffectiveVipFrame(candidateFrameId, effectiveVipLevel);
}

/**
 * Resolves the user's active room entry effect when joining a room.
 * If the equipped entry effect has an `expiresAt` in the user's backpack and `Date.now() > item.expiresAt`,
 * it falls back to undefined (default entry).
 */
export function resolveValidUserEntryEffect(
  user?: Partial<User> | null,
  explicitEntryId?: string,
  nowMs: number = Date.now()
): string | undefined {
  const candidateEntryId =
    explicitEntryId || user?.activeEntryEffect || user?.entranceEffect;

  if (!candidateEntryId) {
    return undefined;
  }

  const normalizedEntryId =
    candidateEntryId === '1st_recharge_entry' ? 'cyber_car_entry' : candidateEntryId;

  const bagRecord = findUserBackpackItem(user, normalizedEntryId);
  if (bagRecord && isInventoryItemExpired(bagRecord, nowMs)) {
    return undefined;
  }

  return normalizedEntryId;
}

/**
 * Scans a user's `backpackItems` array and marks any item where `Date.now() > item.expiresAt`
 * as `status: 'expired'`. Also clears expired `activeAvatarFrame`/`avatarFrame` or `activeEntryEffect`/`entranceEffect`.
 */
export function evaluateUserInventoryExpiry(
  user?: Partial<User> | null,
  nowMs: number = Date.now()
): {
  hasChanges: boolean;
  hasExpiredChanges: boolean;
  backpackItems: BackpackInventoryItem[];
  updatedBackpackItems: BackpackInventoryItem[];
  activeAvatarFrame?: string;
  avatarFrame?: string;
  validAvatarFrame?: string;
  activeEntryEffect?: string;
  entranceEffect?: string;
  validEntryEffect?: string;
} {
  const currentBag = Array.isArray(user?.backpackItems) ? user!.backpackItems! : [];
  let hasChanges = false;

  const updatedBag: BackpackInventoryItem[] = currentBag.map((item) => {
    if (
      item.status !== 'expired' &&
      typeof item.expiresAt === 'number' &&
      item.expiresAt > 0 &&
      nowMs > item.expiresAt
    ) {
      hasChanges = true;
      return {
        ...item,
        status: 'expired',
      };
    }
    return item;
  });

  let nextActiveFrame = user?.activeAvatarFrame;
  let nextAvatarFrame = user?.avatarFrame;
  let nextActiveEntry = user?.activeEntryEffect;
  let nextEntranceEffect = user?.entranceEffect;

  const isFrameIdExpired = (fid?: string) => {
    if (!fid) return false;
    const match = updatedBag.find((b) => b.itemId === fid || b.id === fid);
    return Boolean(match && match.status === 'expired');
  };

  if (isFrameIdExpired(nextActiveFrame)) {
    nextActiveFrame = undefined;
    hasChanges = true;
  }
  if (isFrameIdExpired(nextAvatarFrame)) {
    nextAvatarFrame = resolveEffectiveVipFrame(undefined, user?.vipLevel ?? 0);
    hasChanges = true;
  }
  if (isFrameIdExpired(nextActiveEntry)) {
    nextActiveEntry = undefined;
    hasChanges = true;
  }
  if (isFrameIdExpired(nextEntranceEffect)) {
    nextEntranceEffect = undefined;
    hasChanges = true;
  }

  const validFrame =
    nextActiveFrame ||
    nextAvatarFrame ||
    resolveEffectiveVipFrame(undefined, user?.vipLevel ?? 0);
  const validEntry = nextActiveEntry || nextEntranceEffect;

  return {
    hasChanges,
    hasExpiredChanges: hasChanges,
    backpackItems: updatedBag,
    updatedBackpackItems: updatedBag,
    activeAvatarFrame: nextActiveFrame,
    avatarFrame: nextAvatarFrame,
    validAvatarFrame: validFrame,
    activeEntryEffect: nextActiveEntry,
    entranceEffect: nextEntranceEffect,
    validEntryEffect: validEntry,
  };
}
