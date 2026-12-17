import {
  VIP_MATRIX,
  VIP_LEVEL_ZERO,
  VipTierConfig,
  VipTierBadgeGroup,
  MAX_VIP_DIAMONDS,
  getVipTierGroupByLevel,
} from '../config/vipMatrix';

export interface VipProgressResult {
  currentLevel: number;
  currentTitle: string;
  currentTierName: string;
  currentTierGroup: VipTierBadgeGroup;
  nextLevel: number;
  currentLevelExp: number;
  nextLevelExp: number;
  currentLevelDiamonds: number;
  nextLevelDiamonds: number;
  progressPercent: number;
  expRemaining: number;
  diamondsRemaining: number;
  currentTierConfig: VipTierConfig;
  nextTierConfig: VipTierConfig;
}

/**
 * Returns a user's cumulative recharged diamonds (`totalRechargeDiamonds`) strictly from
 * verified real-money recharges only.
 * Gifting, receiving gifts, and game plays NEVER increase VIP level.
 */
export function getUserTotalRechargeDiamonds(
  userObj?: {
    totalRechargeDiamonds?: number;
    vipRechargeExp?: number;
    economyResetV1?: boolean;
  } | null
): number {
  if (!userObj) return 0;
  // Users not yet migrated to economyResetV1 start at 0 until they recharge with real money
  if (userObj.economyResetV1 === false) return 0;
  if (
    typeof userObj.totalRechargeDiamonds === 'number' &&
    Number.isFinite(userObj.totalRechargeDiamonds) &&
    userObj.totalRechargeDiamonds >= 0
  ) {
    return Math.floor(userObj.totalRechargeDiamonds);
  }
  if (
    typeof userObj.vipRechargeExp === 'number' &&
    Number.isFinite(userObj.vipRechargeExp) &&
    userObj.vipRechargeExp >= 0
  ) {
    return Math.floor(userObj.vipRechargeExp);
  }
  return 0;
}

/**
 * Backward-compatible alias for getUserTotalRechargeDiamonds.
 */
export function getUserVipRechargeExp(
  userObj?: {
    totalRechargeDiamonds?: number;
    vipRechargeExp?: number;
    totalRechargeInr?: number;
    economyResetV1?: boolean;
  } | null
): number {
  return getUserTotalRechargeDiamonds(userObj);
}

/**
 * Calculates a user's real-time VIP level (0 to 50) and progression towards the next level
 * based strictly on cumulative recharged diamonds (`totalRechargeDiamonds`).
 * Lv 1 starts at 15,000 recharged diamonds; Lv 50 unlocks at 535,000,000 recharged diamonds.
 */
export function calculateVipProgress(totalDiamondsInput: number = 0): VipProgressResult {
  const totalDiamonds = Math.max(0, Math.floor(Number(totalDiamondsInput) || 0));
  const maxTier = VIP_MATRIX[VIP_MATRIX.length - 1];

  // Lock at VIP 50 with 100% progress when >= 535,000,000 cumulative recharged diamonds
  if (totalDiamonds >= MAX_VIP_DIAMONDS) {
    const maxGroup = getVipTierGroupByLevel(50);
    return {
      currentLevel: 50,
      currentTitle: maxTier.title,
      currentTierName: maxGroup.name,
      currentTierGroup: maxGroup,
      nextLevel: 50,
      currentLevelExp: maxTier.requiredDiamonds,
      nextLevelExp: maxTier.requiredDiamonds,
      currentLevelDiamonds: maxTier.requiredDiamonds,
      nextLevelDiamonds: maxTier.requiredDiamonds,
      progressPercent: 100,
      expRemaining: 0,
      diamondsRemaining: 0,
      currentTierConfig: maxTier,
      nextTierConfig: maxTier,
    };
  }

  let currentTier: VipTierConfig = VIP_LEVEL_ZERO;
  let nextTier: VipTierConfig = VIP_MATRIX[0];

  for (let i = 0; i < VIP_MATRIX.length; i++) {
    const tier = VIP_MATRIX[i];
    if (totalDiamonds >= tier.requiredDiamonds) {
      currentTier = tier;
      nextTier = VIP_MATRIX[i + 1] || maxTier;
    } else {
      nextTier = tier;
      break;
    }
  }

  const span = Math.max(1, nextTier.requiredDiamonds - currentTier.requiredDiamonds);
  const gainedInSpan = Math.max(0, totalDiamonds - currentTier.requiredDiamonds);
  const progressPercent = Math.min(
    100,
    Math.max(0, Number(((gainedInSpan / span) * 100).toFixed(1)))
  );
  const diamondsRemaining = Math.max(0, nextTier.requiredDiamonds - totalDiamonds);
  const currentGroup = getVipTierGroupByLevel(currentTier.level);

  return {
    currentLevel: currentTier.level,
    currentTitle: currentTier.title,
    currentTierName: currentGroup.name,
    currentTierGroup: currentGroup,
    nextLevel: nextTier.level,
    currentLevelExp: currentTier.requiredDiamonds,
    nextLevelExp: nextTier.requiredDiamonds,
    currentLevelDiamonds: currentTier.requiredDiamonds,
    nextLevelDiamonds: nextTier.requiredDiamonds,
    progressPercent,
    expRemaining: diamondsRemaining,
    diamondsRemaining,
    currentTierConfig: currentTier,
    nextTierConfig: nextTier,
  };
}

/**
 * Returns the VipTierConfig for a given VIP level (0 to 50)
 */
export function getVipTierByLevel(vipLevel: number = 0): VipTierConfig {
  if (!vipLevel || vipLevel <= 0) return VIP_LEVEL_ZERO;
  const clamped = Math.min(50, Math.max(1, Math.floor(vipLevel)));
  return VIP_MATRIX.find((t) => t.level === clamped) || VIP_LEVEL_ZERO;
}

/**
 * Determines whether the target user is protected from being kicked by the acting user.
 * - VIP 45+: Complete Host Kick Immunity (immune even from room hosts, except Master Admin 78350001).
 * - VIP 15+: Immune to normal room admin kicks (only Room Host or Master Admin 78350001 can kick).
 * - VIP 7+: Immune to visitor vote kicks.
 */
export function hasKickShield(
  actorVipLevel: number = 0,
  targetVipLevel: number = 0,
  isRoomHost: boolean = false,
  actorUniqueId?: string
): { isProtected: boolean; reason?: string } {
  // Master Admin 78350001 can always moderate
  if (actorUniqueId === '78350001') {
    return { isProtected: false };
  }

  if (targetVipLevel >= 45) {
    return {
      isProtected: true,
      reason: `🛡️ VIP.${targetVipLevel} Complete Host Kick Immunity active!`,
    };
  }

  if (targetVipLevel >= 15 && !isRoomHost) {
    return {
      isProtected: true,
      reason: `🛡️ VIP.${targetVipLevel} Full Admin Kick Shield active! Only the Room Host can remove this user.`,
    };
  }

  if (targetVipLevel >= 7 && !isRoomHost && actorVipLevel <= targetVipLevel) {
    return {
      isProtected: true,
      reason: `🛡️ VIP.${targetVipLevel} Visitor Kick Shield active!`,
    };
  }

  return { isProtected: false };
}

/**
 * Resolves automatic VIP frame if user has VIP >= 40 (Solar Emperor Lv.40 Golden Wings frame)
 * or VIP >= 4 (Silver Wing Frame) and hasn't equipped a custom frame.
 */
export function resolveEffectiveVipFrame(
  explicitFrameId?: string,
  vipLevel: number = 0
): string | undefined {
  if (explicitFrameId && explicitFrameId.trim().length > 0) {
    return explicitFrameId;
  }
  if (vipLevel >= 40) {
    return 'frame-solar-phoenix';
  }
  if (vipLevel >= 4) {
    return 'frame-celestial-wing-crown';
  }
  return explicitFrameId;
}

/**
 * Resolves the number of voice seats in a chatroom based on the 20 Chatroom Levels:
 * - Chatroom Lv.0 to Lv.5: 8 mic seats (Starter & Bronze Tier)
 * - Chatroom Lv.6 to Lv.8: 10 mic seats (Silver & Iron Golem Tier)
 * - Chatroom Lv.9 to Lv.12: 16 mic seats (Gold & Royal Grand Tier)
 * - Chatroom Lv.13 to Lv.20: 20 mic seats (Diamond, Elite, Mythic & Sovereign Tiers)
 */
export function getSeatCapacityForRoomLevel(roomLevel: number = 0): 8 | 10 | 16 | 20 {
  const lvl = Math.max(0, Math.floor(Number(roomLevel) || 0));
  if (lvl >= 13) return 20;
  if (lvl >= 9) return 16;
  if (lvl >= 6) return 10;
  return 8;
}

/**
 * Returns local calendar date key 'YYYY-MM-DD' for the 24-hour cycle (12:00 AM to 11:59:59 PM).
 * Automatically rolls over at 12:00 AM midnight.
 */
export function getTodayDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Computes effective daily coins received and sent for the current 24h day (12:00 AM - 12:00 AM).
 * If the stored dailyCoinDate does not match today's date key, both counters reset to 0.
 */
export function getEffectiveDailyCoinStats(
  userObj?: {
    dailyCoinDate?: string;
    dailyCoinsReceived?: number;
    dailyCoinsSent?: number;
  } | null,
  todayKeyOverride?: string
): {
  dailyCoinDate: string;
  dailyCoinsReceived: number;
  dailyCoinsSent: number;
} {
  const todayKey = todayKeyOverride || getTodayDateKey();
  if (!userObj || userObj.dailyCoinDate !== todayKey) {
    return {
      dailyCoinDate: todayKey,
      dailyCoinsReceived: 0,
      dailyCoinsSent: 0,
    };
  }
  return {
    dailyCoinDate: todayKey,
    dailyCoinsReceived: Math.max(0, Math.floor(Number(userObj.dailyCoinsReceived) || 0)),
    dailyCoinsSent: Math.max(0, Math.floor(Number(userObj.dailyCoinsSent) || 0)),
  };
}
