import {
  doc,
  getDoc,
  increment,
  onSnapshot,
  runTransaction,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { User } from '../types';
import { getTodayDateKey } from '../utils/vipHelper';
import { isOfficialDiamondAdmin, OFFICIAL_DIAMOND_ADMIN_ID } from './adminDiamondGrantService';

export type ControlledGameId = 'crazy_zoo' | 'diamond_hunt' | 'animal_safari' | 'rocket_crash';

export type WinControlMode = 'strict' | 'balanced' | 'promo';
export type GameModeOverride = 'inherit' | WinControlMode;

export interface PerGameWinControlConfig {
  enabled: boolean;
  modeOverride: GameModeOverride;
}

export interface GameWinControlConfig {
  masterEnabled: boolean;
  mode: WinControlMode;
  games: Record<ControlledGameId, PerGameWinControlConfig>;
  updatedAtMs: number;
  updatedByAdminId: string;
}

export interface GameWinCounterRecord {
  gameId: 'global' | ControlledGameId;
  totalBet: number;
  totalPayout: number;
  netProfit: number;
  roundsPlayed: number;
  updatedAtMs: number;
}

export interface AllGameWinStats {
  global: GameWinCounterRecord;
  games: Record<ControlledGameId, GameWinCounterRecord>;
}

export interface UserDailyGameNetStats {
  dateKey: string;
  dailyCoinsBet: number;
  dailyCoinsWon: number;
  totalBet: number;
  totalWon: number;
  netProfit: number; // dailyCoinsWon - dailyCoinsBet
  roundsPlayed: number;
  cycleStartedAtMs: number;
  expiresAtMs: number;
  updatedAtMs: number;
}

export interface PoolBetOption {
  id: string;
  multiplier: number;
  betAmount: number;
}

export interface SafariAnimalCandidate {
  id: string;
  row: 'top' | 'bottom';
  multiplier: number;
}

export interface SafariOutcomeResolution {
  winningIds: string[];
  luckyMode: 'none' | 'top_all' | 'bottom_multi';
}

export interface CrazyZooSymbolLike {
  id: string;
  minMatch: 2 | 3;
  payouts: Record<number, number>;
}

export interface CrazyZooGridEvalLike {
  totalWin: number;
}

export interface RealGameWinnerEntry {
  userId: string;
  name: string;
  avatar: string;
  winnings: number;
  updatedAtMs?: number;
}

export interface SharedGameRoundBroadcast {
  roomId: string;
  gameId: ControlledGameId;
  roundId: string;
  status: 'locked';
  winningOptionId?: string;
  winningIds?: string[];
  luckyMode?: 'none' | 'top_all' | 'bottom_multi';
  crashMultiplier?: number;
  gridSymbolIds?: string[]; // flattened 5x3 = 15 symbol IDs for Crazy Zoo
  totalPoolBet: number;
  maxRoundPayoutCap: number;
  expectedTotalPayout: number;
  roundWinners?: RealGameWinnerEntry[];
  dailyDateKey?: string;
  dailyWinners?: RealGameWinnerEntry[];
  lockedAtMs: number;
  lockedByUid: string;
}

export interface LockedDiamondHuntResult {
  roundId: string;
  winningIndex: number;
  totalPoolBet: number;
  maxRoundPayoutCap: number;
  roundWinners: RealGameWinnerEntry[];
  lockedFromShared: boolean;
}

export interface LockedAnimalSafariResult {
  roundId: string;
  winningIds: string[];
  luckyMode: 'none' | 'top_all' | 'bottom_multi';
  totalPoolBet: number;
  maxRoundPayoutCap: number;
  lockedFromShared: boolean;
}

export interface LockedRocketCrashResult {
  roundId: string;
  crashMultiplier: number;
  totalPoolBet: number;
  maxRoundPayoutCap: number;
  lockedFromShared: boolean;
}

export interface LockedCrazyZooResult<TSymbol extends CrazyZooSymbolLike> {
  roundId: string;
  grid: TSymbol[][];
  totalWin: number;
  maxRoundPayoutCap: number;
  lockedFromShared: boolean;
}

export const CONTROLLED_GAME_IDS: ControlledGameId[] = [
  'crazy_zoo',
  'diamond_hunt',
  'animal_safari',
  'rocket_crash',
];

export const CONTROLLED_GAME_META: Record<
  ControlledGameId,
  { name: string; shortLabel: string; accent: string }
> = {
  crazy_zoo: { name: 'Crazy Zoo', shortLabel: 'Slot 5×3', accent: 'amber' },
  diamond_hunt: { name: 'Diamond Hunt', shortLabel: '8-Animal Wheel', accent: 'sky' },
  animal_safari: { name: 'Animal Safari', shortLabel: 'Safari Arena', accent: 'emerald' },
  rocket_crash: { name: 'Rocket Crash', shortLabel: 'Crash Flight', accent: 'indigo' },
};

export const WIN_CONTROL_MODE_META: Record<
  WinControlMode,
  { label: string; targetRtpLabel: string; targetRtp: number; description: string }
> = {
  strict: {
    label: 'Strict Profit',
    targetRtpLabel: '~65% RTP',
    targetRtp: 0.65,
    description: 'Strong house margin (~78% least-bet bias, rare 10x+ hits, earlier rocket crashes).',
  },
  balanced: {
    label: 'Balanced',
    targetRtpLabel: '~78% RTP',
    targetRtp: 0.78,
    description: 'Default controlled balance (~72% least-bet bias, 2–5% rare 10x+ hits, natural swings).',
  },
  promo: {
    label: 'Promo',
    targetRtpLabel: '~88% RTP',
    targetRtp: 0.88,
    description: 'Generous event mode (~62% least-bet bias, more frequent varied wins & mid-high flights).',
  },
};

export const WIN_CONTROL_CONFIG_DOC_PATH = ['official_content', 'game_win_controller_config'] as const;
export const GAME_WIN_STATS_COLLECTION = 'game_win_stats';
export const GAME_ROUNDS_COLLECTION = 'game_rounds';
export const GAME_ROUND_BROADCASTS_COLLECTION = 'game_round_broadcasts';

const DAILY_CYCLE_MS = 24 * 60 * 60 * 1000;
const USER_DAILY_CACHE_PREFIX = 'chatzo_game_daily_net_v2_';

export function createDefaultWinControlConfig(): GameWinControlConfig {
  return {
    masterEnabled: true,
    mode: 'balanced',
    games: {
      crazy_zoo: { enabled: true, modeOverride: 'inherit' },
      diamond_hunt: { enabled: true, modeOverride: 'inherit' },
      animal_safari: { enabled: true, modeOverride: 'inherit' },
      rocket_crash: { enabled: true, modeOverride: 'inherit' },
    },
    updatedAtMs: 0,
    updatedByAdminId: OFFICIAL_DIAMOND_ADMIN_ID,
  };
}

export function createEmptyCounter(gameId: 'global' | ControlledGameId): GameWinCounterRecord {
  return {
    gameId,
    totalBet: 0,
    totalPayout: 0,
    netProfit: 0,
    roundsPlayed: 0,
    updatedAtMs: 0,
  };
}

export function createEmptyAllGameWinStats(): AllGameWinStats {
  return {
    global: createEmptyCounter('global'),
    games: {
      crazy_zoo: createEmptyCounter('crazy_zoo'),
      diamond_hunt: createEmptyCounter('diamond_hunt'),
      animal_safari: createEmptyCounter('animal_safari'),
      rocket_crash: createEmptyCounter('rocket_crash'),
    },
  };
}

function normalizeMode(raw: unknown): WinControlMode {
  if (raw === 'strict' || raw === 'balanced' || raw === 'promo') return raw;
  return 'balanced';
}

function normalizeOverride(raw: unknown): GameModeOverride {
  if (raw === 'inherit' || raw === 'strict' || raw === 'balanced' || raw === 'promo') return raw;
  return 'inherit';
}

export function normalizeWinControlConfig(raw: any): GameWinControlConfig {
  const defaults = createDefaultWinControlConfig();
  if (!raw || typeof raw !== 'object') return defaults;

  const rawGames = raw.games && typeof raw.games === 'object' ? raw.games : {};
  const games = { ...defaults.games };

  for (const gid of CONTROLLED_GAME_IDS) {
    const entry = rawGames[gid];
    games[gid] = {
      enabled: typeof entry?.enabled === 'boolean' ? entry.enabled : true,
      modeOverride: normalizeOverride(entry?.modeOverride),
    };
  }

  return {
    masterEnabled: typeof raw.masterEnabled === 'boolean' ? raw.masterEnabled : true,
    mode: normalizeMode(raw.mode),
    games,
    updatedAtMs: Math.max(0, Math.floor(Number(raw.updatedAtMs) || 0)),
    updatedByAdminId:
      typeof raw.updatedByAdminId === 'string' ? raw.updatedByAdminId : OFFICIAL_DIAMOND_ADMIN_ID,
  };
}

function normalizeCounter(gameId: 'global' | ControlledGameId, raw: any): GameWinCounterRecord {
  const totalBet = Math.max(0, Math.floor(Number(raw?.totalBet) || 0));
  const totalPayout = Math.max(0, Math.floor(Number(raw?.totalPayout) || 0));
  const roundsPlayed = Math.max(0, Math.floor(Number(raw?.roundsPlayed) || 0));
  return {
    gameId,
    totalBet,
    totalPayout,
    netProfit: totalBet - totalPayout,
    roundsPlayed,
    updatedAtMs: Math.max(0, Math.floor(Number(raw?.updatedAtMs) || 0)),
  };
}

function sanitizeRoomKey(rawRoomId?: string): string {
  const clean = String(rawRoomId || 'global_lobby')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  return clean || 'global_lobby';
}

const lastIssuedRoundEpochByKey = new Map<string, number>();

/**
 * Deterministic shared round key per room & game cycle so all players in the same room
 * converge on the same Firestore round lock document while guaranteeing that consecutive
 * rounds on a client never collide onto an already-locked round ID.
 */
export function getSharedRoomRoundId(
  roomId: string | undefined,
  gameId: ControlledGameId,
  cycleDurationMs: number,
  nowMs: number = Date.now()
): string {
  const cleanRoom = sanitizeRoomKey(roomId);
  const bucketMs = Math.max(5000, cycleDurationMs);
  const wallEpoch = Math.floor(nowMs / bucketMs);
  const mapKey = `${cleanRoom}__${gameId}`;
  const prevEpoch = lastIssuedRoundEpochByKey.get(mapKey) || 0;
  const nextEpoch = wallEpoch <= prevEpoch ? prevEpoch + 1 : wallEpoch;
  lastIssuedRoundEpochByKey.set(mapKey, nextEpoch);
  return `${cleanRoom}__${gameId}__${nextEpoch}`;
}

export function getRoomBroadcastDocId(roomId: string | undefined, gameId: ControlledGameId): string {
  return `${sanitizeRoomKey(roomId)}__${gameId}`;
}

// ---------------------------------------------------------------------------
// Live Singleton State (Zero-latency reads + Real-time Firestore sync)
// ---------------------------------------------------------------------------

let liveConfig: GameWinControlConfig = createDefaultWinControlConfig();
let liveGlobalStats: GameWinCounterRecord = createEmptyCounter('global');
let livePerGameStats: Record<ControlledGameId, GameWinCounterRecord> = {
  crazy_zoo: createEmptyCounter('crazy_zoo'),
  diamond_hunt: createEmptyCounter('diamond_hunt'),
  animal_safari: createEmptyCounter('animal_safari'),
  rocket_crash: createEmptyCounter('rocket_crash'),
};

let configUnsub: Unsubscribe | null = null;
let globalStatsUnsub: Unsubscribe | null = null;
const perGameStatsUnsubs = new Map<ControlledGameId, Unsubscribe>();
const configListeners = new Set<(cfg: GameWinControlConfig) => void>();

const userDailyStatsCache = new Map<string, UserDailyGameNetStats>();
const loadedUserDailyKeys = new Set<string>();

function notifyConfigListeners() {
  configListeners.forEach((cb) => {
    try {
      cb(liveConfig);
    } catch {
      // ignore listener errors
    }
  });
}

export function getLiveWinControlConfig(): GameWinControlConfig {
  return liveConfig;
}

export function ensureGameWinControllerSubscribed(): void {
  if (!configUnsub) {
    try {
      const cfgRef = doc(db, WIN_CONTROL_CONFIG_DOC_PATH[0], WIN_CONTROL_CONFIG_DOC_PATH[1]);
      configUnsub = onSnapshot(
        cfgRef,
        (snap) => {
          liveConfig = snap.exists()
            ? normalizeWinControlConfig(snap.data())
            : createDefaultWinControlConfig();
          notifyConfigListeners();
        },
        () => {
          // Keep defaults gracefully if offline
        }
      );
    } catch {
      // Fallback to in-memory defaults
    }
  }

  if (!globalStatsUnsub && auth.currentUser) {
    try {
      const globalRef = doc(db, GAME_WIN_STATS_COLLECTION, 'global');
      globalStatsUnsub = onSnapshot(
        globalRef,
        (snap) => {
          if (snap.exists()) {
            liveGlobalStats = normalizeCounter('global', snap.data());
          }
        },
        () => {
          // Keep local counter gracefully
        }
      );
    } catch {
      // Ignore offline errors
    }
  }

  if (auth.currentUser) {
    for (const gid of CONTROLLED_GAME_IDS) {
      if (!perGameStatsUnsubs.has(gid)) {
        try {
          const gameRef = doc(db, GAME_WIN_STATS_COLLECTION, gid);
          const unsub = onSnapshot(
            gameRef,
            (snap) => {
              if (snap.exists()) {
                livePerGameStats[gid] = normalizeCounter(gid, snap.data());
              }
            },
            () => {
              // Keep local counter gracefully
            }
          );
          perGameStatsUnsubs.set(gid, unsub);
        } catch {
          // Ignore offline errors
        }
      }
    }
  }
}

export function subscribeToGameWinControlConfig(
  callback: (config: GameWinControlConfig) => void
): () => void {
  ensureGameWinControllerSubscribed();
  configListeners.add(callback);
  callback(liveConfig);
  return () => {
    configListeners.delete(callback);
  };
}

export function subscribeToAllGameWinStats(
  callback: (stats: AllGameWinStats) => void
): () => void {
  ensureGameWinControllerSubscribed();
  const state: AllGameWinStats = {
    global: { ...liveGlobalStats },
    games: {
      crazy_zoo: { ...livePerGameStats.crazy_zoo },
      diamond_hunt: { ...livePerGameStats.diamond_hunt },
      animal_safari: { ...livePerGameStats.animal_safari },
      rocket_crash: { ...livePerGameStats.rocket_crash },
    },
  };

  const emit = () => {
    callback({
      global: { ...state.global },
      games: {
        crazy_zoo: { ...state.games.crazy_zoo },
        diamond_hunt: { ...state.games.diamond_hunt },
        animal_safari: { ...state.games.animal_safari },
        rocket_crash: { ...state.games.rocket_crash },
      },
    });
  };

  emit();

  const unsubs: Unsubscribe[] = [];
  const docIds: Array<'global' | ControlledGameId> = ['global', ...CONTROLLED_GAME_IDS];

  for (const statId of docIds) {
    try {
      const ref = doc(db, GAME_WIN_STATS_COLLECTION, statId);
      const unsub = onSnapshot(
        ref,
        (snap) => {
          const parsed = snap.exists()
            ? normalizeCounter(statId, snap.data())
            : createEmptyCounter(statId);
          if (statId === 'global') {
            state.global = parsed;
            liveGlobalStats = parsed;
          } else {
            state.games[statId] = parsed;
            livePerGameStats[statId] = parsed;
          }
          emit();
        },
        () => {
          // ignore permission/offline errors
        }
      );
      unsubs.push(unsub);
    } catch {
      // ignore
    }
  }

  return () => {
    unsubs.forEach((u) => {
      try {
        u();
      } catch {
        // ignore
      }
    });
  };
}

// ---------------------------------------------------------------------------
// Safeguard 3: Per-User 24h / Daily Cycle Auto-Resetting Net-Win Tracker
// ---------------------------------------------------------------------------

function createFreshDailyUserStats(
  dateKey: string = getTodayDateKey(),
  nowMs: number = Date.now()
): UserDailyGameNetStats {
  return {
    dateKey,
    dailyCoinsBet: 0,
    dailyCoinsWon: 0,
    totalBet: 0,
    totalWon: 0,
    netProfit: 0,
    roundsPlayed: 0,
    cycleStartedAtMs: nowMs,
    expiresAtMs: nowMs + DAILY_CYCLE_MS,
    updatedAtMs: nowMs,
  };
}

/**
 * Returns true whenever either:
 *  (a) the calendar day (`YYYY-MM-DD`) has rolled over, OR
 *  (b) 24 hours have elapsed since `cycleStartedAtMs` / `expiresAtMs`.
 * Guarantees yesterday's winnings NEVER permanently throttle today's gameplay.
 */
export function isUserDailyCycleExpired(
  stats: Partial<UserDailyGameNetStats> | null | undefined,
  nowMs: number = Date.now(),
  todayKey: string = getTodayDateKey()
): boolean {
  if (!stats) return true;
  if (stats.dateKey !== todayKey) return true;
  const startedAt = Number(stats.cycleStartedAtMs) || 0;
  const expiresAt = Number(stats.expiresAtMs) || 0;
  if (expiresAt > 0 && nowMs >= expiresAt) return true;
  if (startedAt > 0 && nowMs - startedAt >= DAILY_CYCLE_MS) return true;
  return false;
}

function readUserDailyFromStorage(uid: string, nowMs: number = Date.now()): UserDailyGameNetStats {
  const todayKey = getTodayDateKey();
  const fresh = createFreshDailyUserStats(todayKey, nowMs);
  try {
    const raw = localStorage.getItem(`${USER_DAILY_CACHE_PREFIX}${uid}`);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw);
    if (isUserDailyCycleExpired(parsed, nowMs, todayKey)) {
      // Auto-reset expired cycle immediately
      saveUserDailyToStorage(uid, fresh);
      return fresh;
    }
    const dailyCoinsBet = Math.max(0, Math.floor(Number(parsed.dailyCoinsBet ?? parsed.totalBet) || 0));
    const dailyCoinsWon = Math.max(0, Math.floor(Number(parsed.dailyCoinsWon ?? parsed.totalWon) || 0));
    const cycleStartedAtMs = Math.max(0, Math.floor(Number(parsed.cycleStartedAtMs) || nowMs));
    const expiresAtMs = Math.max(
      cycleStartedAtMs + DAILY_CYCLE_MS,
      Math.floor(Number(parsed.expiresAtMs) || cycleStartedAtMs + DAILY_CYCLE_MS)
    );
    return {
      dateKey: todayKey,
      dailyCoinsBet,
      dailyCoinsWon,
      totalBet: dailyCoinsBet,
      totalWon: dailyCoinsWon,
      netProfit: dailyCoinsWon - dailyCoinsBet,
      roundsPlayed: Math.max(0, Math.floor(Number(parsed.roundsPlayed) || 0)),
      cycleStartedAtMs,
      expiresAtMs,
      updatedAtMs: Math.max(0, Math.floor(Number(parsed.updatedAtMs) || nowMs)),
    };
  } catch {
    return fresh;
  }
}

function saveUserDailyToStorage(uid: string, stats: UserDailyGameNetStats): void {
  try {
    localStorage.setItem(`${USER_DAILY_CACHE_PREFIX}${uid}`, JSON.stringify(stats));
  } catch {
    // ignore storage quota errors
  }
}

function persistResetUserDailyCycleToFirestore(uid: string, fresh: UserDailyGameNetStats): void {
  if (!auth.currentUser) return;
  const currentRef = doc(db, 'users', uid, 'game_daily_stats', 'current');
  void setDoc(currentRef, fresh, { merge: false }).catch(() => {
    // non-blocking
  });
}

export function getCachedUserDailyGameStats(uid?: string): UserDailyGameNetStats {
  const nowMs = Date.now();
  const todayKey = getTodayDateKey();
  if (!uid) {
    return createFreshDailyUserStats(todayKey, nowMs);
  }
  const existing = userDailyStatsCache.get(uid);
  if (existing && !isUserDailyCycleExpired(existing, nowMs, todayKey)) {
    return existing;
  }
  if (existing && isUserDailyCycleExpired(existing, nowMs, todayKey)) {
    // Auto-reset expired 24h / daily cycle cleanly
    const fresh = createFreshDailyUserStats(todayKey, nowMs);
    userDailyStatsCache.set(uid, fresh);
    saveUserDailyToStorage(uid, fresh);
    persistResetUserDailyCycleToFirestore(uid, fresh);
    return fresh;
  }
  const hydrated = readUserDailyFromStorage(uid, nowMs);
  userDailyStatsCache.set(uid, hydrated);
  return hydrated;
}

export async function preloadUserDailyGameStats(uid?: string): Promise<void> {
  ensureGameWinControllerSubscribed();
  if (!uid) return;

  const nowMs = Date.now();
  const todayKey = getTodayDateKey();
  const cacheKey = `${uid}:${todayKey}`;

  // Always check & auto-reset local cache first
  const localCurrent = getCachedUserDailyGameStats(uid);

  if (loadedUserDailyKeys.has(cacheKey)) return;
  loadedUserDailyKeys.add(cacheKey);

  if (!auth.currentUser) return;

  try {
    // Read single compact pointer doc `users/{uid}/game_daily_stats/current`
    const currentRef = doc(db, 'users', uid, 'game_daily_stats', 'current');
    const snap = await getDoc(currentRef);

    if (snap.exists()) {
      const data = snap.data();
      if (isUserDailyCycleExpired(data, nowMs, todayKey)) {
        // Yesterday's cycle expired -> auto-reset Firestore doc to zero for today!
        const fresh = createFreshDailyUserStats(todayKey, nowMs);
        userDailyStatsCache.set(uid, fresh);
        saveUserDailyToStorage(uid, fresh);
        await setDoc(currentRef, fresh, { merge: false });
        return;
      }

      const dailyCoinsBet = Math.max(
        localCurrent.dailyCoinsBet,
        Math.floor(Number(data?.dailyCoinsBet ?? data?.totalBet) || 0)
      );
      const dailyCoinsWon = Math.max(
        localCurrent.dailyCoinsWon,
        Math.floor(Number(data?.dailyCoinsWon ?? data?.totalWon) || 0)
      );
      const cycleStartedAtMs = Math.max(0, Math.floor(Number(data?.cycleStartedAtMs) || nowMs));
      const expiresAtMs = Math.max(
        cycleStartedAtMs + DAILY_CYCLE_MS,
        Math.floor(Number(data?.expiresAtMs) || cycleStartedAtMs + DAILY_CYCLE_MS)
      );

      const merged: UserDailyGameNetStats = {
        dateKey: todayKey,
        dailyCoinsBet,
        dailyCoinsWon,
        totalBet: dailyCoinsBet,
        totalWon: dailyCoinsWon,
        netProfit: dailyCoinsWon - dailyCoinsBet,
        roundsPlayed: Math.max(localCurrent.roundsPlayed, Math.floor(Number(data?.roundsPlayed) || 0)),
        cycleStartedAtMs,
        expiresAtMs,
        updatedAtMs: Math.max(localCurrent.updatedAtMs, Math.floor(Number(data?.updatedAtMs) || nowMs)),
      };
      userDailyStatsCache.set(uid, merged);
      saveUserDailyToStorage(uid, merged);
    } else {
      // Fallback check legacy dateKey doc if present
      const legacyRef = doc(db, 'users', uid, 'game_daily_stats', todayKey);
      const legacySnap = await getDoc(legacyRef);
      if (legacySnap.exists()) {
        const data = legacySnap.data();
        const dailyCoinsBet = Math.max(0, Math.floor(Number(data?.dailyCoinsBet ?? data?.totalBet) || 0));
        const dailyCoinsWon = Math.max(0, Math.floor(Number(data?.dailyCoinsWon ?? data?.totalWon) || 0));
        const merged: UserDailyGameNetStats = {
          dateKey: todayKey,
          dailyCoinsBet,
          dailyCoinsWon,
          totalBet: dailyCoinsBet,
          totalWon: dailyCoinsWon,
          netProfit: dailyCoinsWon - dailyCoinsBet,
          roundsPlayed: Math.max(0, Math.floor(Number(data?.roundsPlayed) || 0)),
          cycleStartedAtMs: nowMs,
          expiresAtMs: nowMs + DAILY_CYCLE_MS,
          updatedAtMs: nowMs,
        };
        userDailyStatsCache.set(uid, merged);
        saveUserDailyToStorage(uid, merged);
        await setDoc(currentRef, merged, { merge: false });
      }
    }
  } catch {
    // Offline or guest fallback stays cleanly in local cache
  }
}

interface UserGuardrailProfile {
  leastBetBoost: number;
  highMultScale: number;
  earlyCrashShift: number;
  payoutCapMultiplier: number;
}

function getUserGuardrailProfile(uid?: string): UserGuardrailProfile {
  const stats = getCachedUserDailyGameStats(uid);
  const net = stats.netProfit; // dailyCoinsWon - dailyCoinsBet (auto-reset every 24h/day)

  if (net <= 0) {
    return {
      leastBetBoost: 0,
      highMultScale: 1.0,
      earlyCrashShift: 0,
      payoutCapMultiplier: 1.0,
    };
  }
  if (net < 5000) {
    return {
      leastBetBoost: 0.03,
      highMultScale: 0.78,
      earlyCrashShift: 0.03,
      payoutCapMultiplier: 0.9,
    };
  }
  if (net < 20000) {
    return {
      leastBetBoost: 0.08,
      highMultScale: 0.45,
      earlyCrashShift: 0.08,
      payoutCapMultiplier: 0.72,
    };
  }
  if (net < 60000) {
    return {
      leastBetBoost: 0.13,
      highMultScale: 0.22,
      earlyCrashShift: 0.13,
      payoutCapMultiplier: 0.55,
    };
  }
  return {
    leastBetBoost: 0.17,
    highMultScale: 0.08,
    earlyCrashShift: 0.17,
    payoutCapMultiplier: 0.4,
  };
}

// ---------------------------------------------------------------------------
// Safeguard 2: True RTP Calibration & Full Bet * Multiplier Payout Support
// ---------------------------------------------------------------------------

interface EffectiveControllerParams {
  active: boolean;
  mode: WinControlMode;
  leastBetChance: number;
  highMultChance: number;
  targetRtp: number;
}

function getEffectiveControllerParams(
  gameId: ControlledGameId,
  overrideConfig?: GameWinControlConfig
): EffectiveControllerParams {
  const cfg = overrideConfig || liveConfig;
  const gameCfg = cfg.games[gameId];
  const active = Boolean(cfg.masterEnabled && gameCfg?.enabled);
  const mode: WinControlMode =
    gameCfg && gameCfg.modeOverride !== 'inherit' ? gameCfg.modeOverride : cfg.mode;

  if (mode === 'strict') {
    return {
      active,
      mode,
      leastBetChance: 0.35,
      highMultChance: 0.05,
      targetRtp: 0.65,
    };
  }
  if (mode === 'promo') {
    return {
      active,
      mode,
      leastBetChance: 0.15,
      highMultChance: 0.14,
      targetRtp: 0.88,
    };
  }
  return {
    active,
    mode: 'balanced',
    leastBetChance: 0.22,
    highMultChance: 0.09,
    targetRtp: 0.78,
  };
}

/**
 * Computes the dynamically compensated target RTP for the current round so that
 * active user bets converge to ~75-80% of total wagered value in Balanced (~78% RTP) mode
 * over both short user sessions and global/per-game counters.
 */
function computeDynamicTargetRtp(params: {
  gameId: ControlledGameId;
  baseTargetRtp: number;
  mode: WinControlMode;
  userId?: string;
  houseStats?: Pick<GameWinCounterRecord, 'totalBet' | 'totalPayout'>;
}): { effectiveRtp: number; isBehindOnRtp: boolean } {
  const { gameId, baseTargetRtp, mode, userId, houseStats } = params;

  const perGame = livePerGameStats[gameId];
  const gameBet = (perGame?.totalBet || 0) > 0 ? perGame.totalBet : houseStats?.totalBet || 0;
  const gamePayout =
    (perGame?.totalBet || 0) > 0 ? perGame.totalPayout : houseStats?.totalPayout || 0;
  const hasGameHistory = gameBet >= 200;
  const liveGameRtp = hasGameHistory ? gamePayout / Math.max(1, gameBet) : baseTargetRtp;

  let userSessionRtp = baseTargetRtp;
  let hasUserHistory = false;
  if (userId) {
    const uStats = getCachedUserDailyGameStats(userId);
    if (uStats.dailyCoinsBet >= 100) {
      hasUserHistory = true;
      userSessionRtp = uStats.dailyCoinsWon / Math.max(1, uStats.dailyCoinsBet);
    }
  }

  // Blend user session RTP (60% weight) and game RTP (40% weight) so short sessions feel fair
  const observedRtp =
    hasUserHistory && hasGameHistory
      ? userSessionRtp * 0.6 + liveGameRtp * 0.4
      : hasUserHistory
      ? userSessionRtp
      : hasGameHistory
      ? liveGameRtp
      : baseTargetRtp;

  const rtpDeficit = baseTargetRtp - observedRtp;
  const isBehindOnRtp = rtpDeficit > 0.03;

  // Compensate for deficit or surplus smoothly while keeping regular wins active
  const maxBoost = mode === 'promo' ? 1.05 : mode === 'strict' ? 0.82 : 0.96;
  const minFloor = mode === 'promo' ? 0.76 : mode === 'strict' ? 0.52 : 0.68;
  const effectiveRtp = clamp(baseTargetRtp + rtpDeficit * 0.75, minFloor, maxBoost);

  return { effectiveRtp, isBehindOnRtp };
}

/**
 * Round Payout Ceiling:
 * Allows full `bet * multiplier` payouts up to 50x of round bets so winning bets are NEVER
 * truncated to 0 or shortchanged below their advertised multiplier.
 */
export function computeStrictRoundPayoutCap(params: {
  totalCollectedBet: number;
  mode: WinControlMode;
  guardrail: UserGuardrailProfile;
  houseStats?: Pick<GameWinCounterRecord, 'totalBet' | 'totalPayout'>;
  allowRareHighMultStretch?: boolean;
}): number {
  const { totalCollectedBet } = params;
  if (totalCollectedBet <= 0) return 0;
  return Math.max(Math.floor(totalCollectedBet * 50), 500000);
}

/**
 * Preserves the exact full `Math.floor(bet * multiplier)` payout so the player's wallet credit
 * and the Master Admin Console Payout counter always match the full winning multiplier.
 */
export function clampPayoutToRoundCap(rawPayout: number, _maxRoundPayoutCap?: number): number {
  return Math.max(0, Math.floor(Number(rawPayout) || 0));
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function pickWeightedNaturalOption(options: PoolBetOption[], highMultShare: number): string {
  const high = options.filter((o) => o.multiplier >= 10);
  const low = options.filter((o) => o.multiplier < 10);
  if (high.length > 0 && (low.length === 0 || Math.random() < highMultShare)) {
    return pickInverseMultiplierWeighted(high).id;
  }
  return pickRandom(low.length > 0 ? low : options).id;
}

function pickInverseMultiplierWeighted<T extends { multiplier: number }>(items: T[]): T {
  const weights = items.map((item) => 1 / Math.max(1, item.multiplier));
  const totalWeight = weights.reduce((s, w) => s + w, 0);
  let cursor = Math.random() * totalWeight;
  for (let i = 0; i < items.length; i++) {
    cursor -= weights[i];
    if (cursor <= 0) return items[i];
  }
  return items[items.length - 1];
}

// ---------------------------------------------------------------------------
// Core Outcome Resolvers (Used both inside Atomic Firestore Transactions & offline fallback)
// ---------------------------------------------------------------------------

export function resolvePoolSlotWinner(params: {
  gameId: ControlledGameId;
  userId?: string;
  options: PoolBetOption[];
  overrideConfig?: GameWinControlConfig;
  houseStats?: Pick<GameWinCounterRecord, 'totalBet' | 'totalPayout'>;
}): string {
  const { gameId, userId, options, overrideConfig, houseStats } = params;
  if (!options.length) return '';

  const ctrl = getEffectiveControllerParams(gameId, overrideConfig);
  const totalRoundBet = options.reduce((sum, opt) => sum + Math.max(0, opt.betAmount), 0);

  if (!ctrl.active || totalRoundBet <= 0) {
    return pickWeightedNaturalOption(options, 0.16);
  }

  const { effectiveRtp, isBehindOnRtp } = computeDynamicTargetRtp({
    gameId,
    baseTargetRtp: ctrl.targetRtp,
    mode: ctrl.mode,
    userId,
    houseStats,
  });

  const enriched = options.map((opt) => {
    const bet = Math.max(0, opt.betAmount);
    const liability = Math.floor(bet * opt.multiplier);
    const isHighMult = opt.multiplier >= 10;
    return { ...opt, bet, liability, isHighMult };
  });

  const bettedOptions = enriched.filter((o) => o.bet > 0);
  const unbetOptions = enriched.filter((o) => o.bet === 0);

  if (bettedOptions.length === 0) {
    return pickWeightedNaturalOption(options, 0.16);
  }

  // If the player placed bets on every single slot, pick via inverse-multiplier weighting
  if (unbetOptions.length === 0) {
    return pickInverseMultiplierWeighted(bettedOptions).id;
  }

  // True RTP-calibrated selection:
  // When picking among betted options with weight w_i = 1 / mult_i,
  // the conditional expected payout is E[payout | win] = totalRoundBet / sum(1 / mult_i).
  // Setting winProbability = effectiveRtp * sum(1 / mult_i) guarantees E[payout] = effectiveRtp * totalRoundBet!
  const sumInverseMult = bettedOptions.reduce(
    (sum, o) => sum + 1 / Math.max(1, o.multiplier),
    0
  );
  const rawWinProb = effectiveRtp * sumInverseMult;

  const minWinFloor = isBehindOnRtp
    ? ctrl.mode === 'strict'
      ? 0.30
      : 0.42
    : ctrl.mode === 'strict'
    ? 0.20
    : 0.28;
  const maxWinCeiling = ctrl.mode === 'promo' ? 0.88 : ctrl.mode === 'strict' ? 0.72 : 0.82;
  const winProbability = clamp(rawWinProb, minWinFloor, maxWinCeiling);

  if (Math.random() < winProbability) {
    return pickInverseMultiplierWeighted(bettedOptions).id;
  }

  // Non-winning round: pick naturally among unbet slots (mostly x5 slots, occasional high-mult slot)
  const unbetLow = unbetOptions.filter((o) => !o.isHighMult);
  const unbetHigh = unbetOptions.filter((o) => o.isHighMult);
  if (unbetHigh.length > 0 && (unbetLow.length === 0 || Math.random() < 0.22)) {
    return pickInverseMultiplierWeighted(unbetHigh).id;
  }
  return pickRandom(unbetLow.length > 0 ? unbetLow : unbetOptions).id;
}

/**
 * Normalizes Animal Safari bet keys (supports lowercase animal IDs, numeric indices 0..7,
 * and category keys `top_category` / `bottom_category`).
 */
export function normalizeSafariBetsMap(
  rawBets: Record<string, number> | undefined,
  animals: SafariAnimalCandidate[]
): Record<string, number> {
  const normalized: Record<string, number> = {};
  if (!rawBets || typeof rawBets !== 'object') return normalized;

  for (const [rawKey, rawVal] of Object.entries(rawBets)) {
    const amt = Math.max(0, Math.floor(Number(rawVal) || 0));
    if (amt <= 0) continue;
    const key = String(rawKey).trim().toLowerCase();
    const numericIdx = Number(key);
    if (Number.isInteger(numericIdx) && numericIdx >= 0 && numericIdx < animals.length) {
      const mappedId = animals[numericIdx].id;
      normalized[mappedId] = (normalized[mappedId] || 0) + amt;
    } else {
      normalized[key] = (normalized[key] || 0) + amt;
    }
  }
  return normalized;
}

/**
 * Shared exact payout calculator for Animal Safari used by BOTH the Win Controller and the UI settlement
 * so that `expectedTotalPayout`, `awardGameWin`, and `recordGameRoundSettlement` are 100% identical.
 * - Direct animal bet: `directBet * animal.multiplier`
 * - `top_category` ("ALL TOP 4 x5"): pays `topCatBet * 5` on a single top winner (or `1.25x` per animal on `top_all` 4-animal sweep = `5x` total)
 * - `bottom_category` ("ALL BOTTOM 4 High x"): pays `bottomCatBet * 5` per winning bottom animal
 */
export function calculateAnimalSafariPayout(params: {
  winningIds: string[];
  animals: SafariAnimalCandidate[];
  userBets: Record<string, number>;
}): number {
  const { winningIds, animals } = params;
  const cleanBets = normalizeSafariBetsMap(params.userBets, animals);
  const topCatBet = Math.max(0, cleanBets['top_category'] || 0);
  const bottomCatBet = Math.max(0, cleanBets['bottom_category'] || 0);

  const topWinnersCount = winningIds.filter(
    (id) => animals.find((a) => a.id === id)?.row === 'top'
  ).length;

  let payout = 0;
  for (const rawId of winningIds) {
    const cleanId = String(rawId).trim().toLowerCase();
    const animal = animals.find((a) => a.id.toLowerCase() === cleanId);
    if (!animal) continue;

    const direct = Math.max(0, cleanBets[animal.id.toLowerCase()] || 0);
    if (direct > 0) {
      payout += direct * animal.multiplier;
    }

    if (animal.row === 'top' && topCatBet > 0) {
      // Single top winner pays full 5x (matching "ALL TOP 4 x5"); if all 4 open together in top_all, total across 4 animals is also 5x
      if (topWinnersCount > 1) {
        payout += Math.floor((topCatBet * 5) / topWinnersCount);
      } else {
        payout += topCatBet * 5;
      }
    } else if (animal.row === 'bottom' && bottomCatBet > 0) {
      payout += bottomCatBet * 5;
    }
  }
  return Math.max(0, Math.floor(payout));
}

export function resolveAnimalSafariOutcome(params: {
  userId?: string;
  animals: SafariAnimalCandidate[];
  userBets: Record<string, number>;
  overrideConfig?: GameWinControlConfig;
  houseStats?: Pick<GameWinCounterRecord, 'totalBet' | 'totalPayout'>;
}): SafariOutcomeResolution {
  const { userId, animals, overrideConfig, houseStats } = params;
  const cleanBets = normalizeSafariBetsMap(params.userBets, animals);
  const topAnimals = animals.filter((a) => a.row === 'top');
  const bottomAnimals = animals.filter((a) => a.row === 'bottom');

  const totalRoundBet = Object.values(cleanBets).reduce((s, v) => s + Math.max(0, v || 0), 0);
  const ctrl = getEffectiveControllerParams('animal_safari', overrideConfig);

  const computeOutcomePayout = (winningIds: string[]): number =>
    calculateAnimalSafariPayout({
      winningIds,
      animals,
      userBets: cleanBets,
    });

  if (!ctrl.active || totalRoundBet <= 0) {
    const luckyRoll = Math.random();
    if (luckyRoll < 0.06 && topAnimals.length > 0) {
      return { winningIds: topAnimals.map((a) => a.id), luckyMode: 'top_all' };
    }
    if (luckyRoll < 0.10 && bottomAnimals.length >= 2) {
      const shuffled = [...bottomAnimals].sort(() => Math.random() - 0.5);
      const count = Math.random() < 0.7 ? 2 : 3;
      return { winningIds: shuffled.slice(0, count).map((a) => a.id), luckyMode: 'bottom_multi' };
    }
    const singleId = pickWeightedNaturalOption(
      animals.map((a) => ({ id: a.id, multiplier: a.multiplier, betAmount: 0 })),
      0.18
    );
    return { winningIds: [singleId], luckyMode: 'none' };
  }

  const { effectiveRtp, isBehindOnRtp } = computeDynamicTargetRtp({
    gameId: 'animal_safari',
    baseTargetRtp: ctrl.targetRtp,
    mode: ctrl.mode,
    userId,
    houseStats,
  });

  const candidates = animals.map((a) => {
    const directBet = Math.max(0, cleanBets[a.id.toLowerCase()] || 0);
    const payout = computeOutcomePayout([a.id]);
    const isHighMult = a.multiplier >= 10;
    return { ...a, directBet, payout, isHighMult };
  });

  const winningCandidates = candidates.filter((c) => c.payout > 0);
  const losingCandidates = candidates.filter((c) => c.payout === 0);

  if (winningCandidates.length === 0) {
    const singleId = pickWeightedNaturalOption(
      animals.map((a) => ({ id: a.id, multiplier: a.multiplier, betAmount: 0 })),
      0.18
    );
    return { winningIds: [singleId], luckyMode: 'none' };
  }

  // Weight each winning candidate by inverse effective multiplier (totalRoundBet / c.payout)
  // so that every winning animal contributes fairly and expected payout conditional on win is exact:
  const weights = winningCandidates.map((c) => {
    const effectiveMult = Math.max(1.2, c.payout / Math.max(1, totalRoundBet));
    return 1 / effectiveMult;
  });
  const totalWeight = weights.reduce((s, w) => s + w, 0);

  const expectedPayoutGivenWin =
    winningCandidates.reduce((sum, c, idx) => sum + (weights[idx] / totalWeight) * c.payout, 0) ||
    totalRoundBet;

  // Exact win probability needed so E[payout] = effectiveRtp * totalRoundBet
  const rawWinProbability = (effectiveRtp * totalRoundBet) / Math.max(1, expectedPayoutGivenWin);
  const minWinFloor = isBehindOnRtp
    ? ctrl.mode === 'strict'
      ? 0.35
      : 0.52
    : ctrl.mode === 'strict'
    ? 0.22
    : 0.32;
  const maxWinCeiling = ctrl.mode === 'promo' ? 0.90 : ctrl.mode === 'strict' ? 0.74 : 0.85;
  const winProbability =
    losingCandidates.length === 0 ? 1.0 : clamp(rawWinProbability, minWinFloor, maxWinCeiling);

  if (Math.random() < winProbability) {
    // Occasional Lucky Multi-Open when player wins (~6% chance)
    const topAllIds = topAnimals.map((a) => a.id);
    if (topAllIds.length > 0 && computeOutcomePayout(topAllIds) > 0 && Math.random() < 0.045) {
      return { winningIds: topAllIds, luckyMode: 'top_all' };
    }
    if (bottomAnimals.length >= 2 && Math.random() < 0.025) {
      const winningBottoms = bottomAnimals.filter((a) => computeOutcomePayout([a.id]) > 0);
      if (winningBottoms.length > 0) {
        const partner =
          bottomAnimals.find((a) => a.id !== winningBottoms[0].id) || bottomAnimals[0];
        return {
          winningIds: Array.from(new Set([winningBottoms[0].id, partner.id])),
          luckyMode: 'bottom_multi',
        };
      }
    }

    // Weighted random selection among active winning bets
    let cursor = Math.random() * totalWeight;
    for (let i = 0; i < winningCandidates.length; i++) {
      cursor -= weights[i];
      if (cursor <= 0) {
        return { winningIds: [winningCandidates[i].id], luckyMode: 'none' };
      }
    }
    return {
      winningIds: [winningCandidates[winningCandidates.length - 1].id],
      luckyMode: 'none',
    };
  }

  // Non-winning round: pick naturally among unbet animals
  const losingLow = losingCandidates.filter((c) => !c.isHighMult);
  const losingHigh = losingCandidates.filter((c) => c.isHighMult);
  if (losingHigh.length > 0 && (losingLow.length === 0 || Math.random() < 0.22)) {
    return { winningIds: [pickInverseMultiplierWeighted(losingHigh).id], luckyMode: 'none' };
  }
  return {
    winningIds: [pickRandom(losingLow.length > 0 ? losingLow : losingCandidates).id],
    luckyMode: 'none',
  };
}

function buildRandomSlotGrid<TSymbol extends CrazyZooSymbolLike>(symbols: TSymbol[]): TSymbol[][] {
  return Array.from({ length: 5 }, () =>
    Array.from({ length: 3 }, () => symbols[Math.floor(Math.random() * symbols.length)])
  );
}

function buildGuaranteedLossGrid<TSymbol extends CrazyZooSymbolLike>(symbols: TSymbol[]): TSymbol[][] {
  const shuffled = [...symbols].sort(() => Math.random() - 0.5);
  const col0 = [shuffled[0], shuffled[1 % shuffled.length], shuffled[2 % shuffled.length]];
  const col0Ids = new Set(col0.map((s) => s.id));
  const disjointPool = symbols.filter((s) => !col0Ids.has(s.id));
  const col1Source = disjointPool.length >= 3 ? disjointPool : symbols;
  const col1Shuffled = [...col1Source].sort(() => Math.random() - 0.5);
  const col1 = [
    col1Shuffled[0],
    col1Shuffled[1 % col1Shuffled.length],
    col1Shuffled[2 % col1Shuffled.length],
  ];
  const col2 = Array.from({ length: 3 }, () => symbols[Math.floor(Math.random() * symbols.length)]);
  const col3 = Array.from({ length: 3 }, () => symbols[Math.floor(Math.random() * symbols.length)]);
  const col4 = Array.from({ length: 3 }, () => symbols[Math.floor(Math.random() * symbols.length)]);

  return [col0, col1, col2, col3, col4];
}

function buildSeededWinGrid<TSymbol extends CrazyZooSymbolLike>(
  symbols: TSymbol[],
  lines: number,
  paylineRowsList: number[][],
  targetSymbol: TSymbol,
  matchLen: 2 | 3 | 4 | 5
): TSymbol[][] {
  const grid = buildGuaranteedLossGrid(symbols);
  const activeCount = Math.max(1, Math.min(lines, paylineRowsList.length));
  const lineIdx = Math.floor(Math.random() * activeCount);
  const rows = paylineRowsList[lineIdx] || [1, 1, 1, 1, 1];
  for (let c = 0; c < matchLen; c++) {
    grid[c][rows[c]] = targetSymbol;
  }
  if (matchLen < 5) {
    const nextRow = rows[matchLen];
    if (grid[matchLen][nextRow]?.id === targetSymbol.id) {
      const alt = symbols.find((s) => s.id !== targetSymbol.id);
      if (alt) grid[matchLen][nextRow] = alt;
    }
  }
  return grid;
}

export function resolveCrazyZooControlledGrid<TSymbol extends CrazyZooSymbolLike>(params: {
  userId?: string;
  symbols: TSymbol[];
  lines: number;
  lineCost: number;
  totalBet: number;
  paylineRowsList: number[][];
  evaluateGrid: (grid: TSymbol[][], activeLines: number, lineCost: number) => CrazyZooGridEvalLike;
  overrideConfig?: GameWinControlConfig;
  houseStats?: Pick<GameWinCounterRecord, 'totalBet' | 'totalPayout'>;
}): TSymbol[][] {
  const {
    userId,
    symbols,
    lines,
    lineCost,
    totalBet,
    paylineRowsList,
    evaluateGrid,
    overrideConfig,
    houseStats,
  } = params;
  const ctrl = getEffectiveControllerParams('crazy_zoo', overrideConfig);

  if (!ctrl.active || totalBet <= 0) {
    const grid = buildRandomSlotGrid(symbols);
    if (Math.random() < 0.52) {
      const activeCount = Math.max(1, Math.min(lines, paylineRowsList.length));
      const rows = paylineRowsList[Math.floor(Math.random() * activeCount)] || [1, 1, 1, 1, 1];
      const sym = symbols[Math.floor(Math.random() * symbols.length)];
      const len = sym.minMatch === 2 ? (Math.random() < 0.6 ? 2 : 3) : Math.random() < 0.75 ? 3 : 4;
      for (let c = 0; c < len; c++) {
        grid[c][rows[c]] = sym;
      }
    }
    return grid;
  }

  const { effectiveRtp, isBehindOnRtp } = computeDynamicTargetRtp({
    gameId: 'crazy_zoo',
    baseTargetRtp: ctrl.targetRtp,
    mode: ctrl.mode,
    userId,
    houseStats,
  });

  const sortedByPower = [...symbols].sort((a, b) => (a.payouts[3] || 0) - (b.payouts[3] || 0));
  const twoMatchSymbols = sortedByPower.filter((s) => s.minMatch === 2);
  const lowSymbols = sortedByPower.slice(0, Math.max(1, Math.ceil(sortedByPower.length * 0.45)));
  const midSymbols = sortedByPower.slice(0, Math.max(1, Math.ceil(sortedByPower.length * 0.75)));
  const highSymbols = sortedByPower.slice(Math.max(0, Math.floor(sortedByPower.length * 0.55)));

  // Calibrate spin win rate so average return across winning + non-winning spins hits ~75-80% in Balanced mode
  // With average winning spin ~1.42x totalBet, winProbability = effectiveRtp / 1.42 (~55% in Balanced, up to 68% when behind on RTP)
  const baseWinProb = effectiveRtp / 1.42;
  const winProbability = clamp(
    isBehindOnRtp ? Math.max(baseWinProb, 0.58) : baseWinProb,
    ctrl.mode === 'strict' ? 0.42 : 0.50,
    ctrl.mode === 'promo' ? 0.72 : 0.68
  );

  if (Math.random() >= winProbability) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const candidate = buildGuaranteedLossGrid(symbols);
      if (evaluateGrid(candidate, lines, lineCost).totalWin === 0) {
        return candidate;
      }
    }
    return buildGuaranteedLossGrid(symbols);
  }

  // Winning spin! Decide between Big Hit (~12%), Medium Win (~35%), and Regular Win (~53%)
  const winBandRoll = Math.random();

  if (winBandRoll < 0.12 && highSymbols.length > 0) {
    for (let attempt = 0; attempt < 10; attempt++) {
      const sym = pickRandom(highSymbols);
      const len: 3 | 4 | 5 = Math.random() < 0.70 ? 3 : Math.random() < 0.92 ? 4 : 5;
      const grid = buildSeededWinGrid(symbols, lines, paylineRowsList, sym, len);
      const evalRes = evaluateGrid(grid, lines, lineCost);
      if (evalRes.totalWin >= totalBet * 2.0 && evalRes.totalWin <= totalBet * 18) {
        return grid;
      }
    }
  }

  if (winBandRoll < 0.47) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const sym = pickRandom(midSymbols.length > 0 ? midSymbols : sortedByPower);
      const len: 3 | 4 = Math.random() < 0.78 ? 3 : 4;
      const grid = buildSeededWinGrid(symbols, lines, paylineRowsList, sym, len);
      const evalRes = evaluateGrid(grid, lines, lineCost);
      if (evalRes.totalWin >= totalBet * 1.1 && evalRes.totalWin <= totalBet * 5.0) {
        return grid;
      }
    }
  }

  for (let attempt = 0; attempt < 12; attempt++) {
    const useTwoMatch = twoMatchSymbols.length > 0 && Math.random() < 0.55;
    const sym = useTwoMatch
      ? pickRandom(twoMatchSymbols)
      : pickRandom(midSymbols.length > 0 ? midSymbols : sortedByPower);
    const len: 2 | 3 =
      sym.minMatch === 2 ? (Math.random() < 0.55 ? 2 : 3) : 3;
    const grid = buildSeededWinGrid(symbols, lines, paylineRowsList, sym, len);
    const evalRes = evaluateGrid(grid, lines, lineCost);
    if (evalRes.totalWin > 0 && evalRes.totalWin <= totalBet * 4.0) {
      return grid;
    }
  }

  const safePool = twoMatchSymbols.length > 0 ? twoMatchSymbols : lowSymbols;
  if (safePool.length > 0) {
    const sym = safePool[0];
    return buildSeededWinGrid(symbols, lines, paylineRowsList, sym, sym.minMatch);
  }

  return buildRandomSlotGrid(symbols);
}

/**
 * Rocket Crash Multiplier Curve:
 * Generates realistic multipliers where the majority land between 1.40x and 5.00x,
 * with occasional 10.00x+ flights, instead of crashing immediately at 1.00x-1.15x.
 */
export function resolveRocketCrashMultiplier(params: {
  userId?: string;
  hasPlacedBet: boolean;
  betAmount: number;
  overrideConfig?: GameWinControlConfig;
  houseStats?: Pick<GameWinCounterRecord, 'totalBet' | 'totalPayout'>;
}): number {
  const { userId, overrideConfig, houseStats } = params;
  const ctrl = getEffectiveControllerParams('rocket_crash', overrideConfig);

  const { isBehindOnRtp } = computeDynamicTargetRtp({
    gameId: 'rocket_crash',
    baseTargetRtp: ctrl.targetRtp,
    mode: ctrl.mode,
    userId,
    houseStats,
  });

  // Probability distribution across multiplier bands:
  // - Early band (1.05x - 1.39x): ~15% in Balanced (~8% when behind on RTP)
  // - Majority band (1.40x - 5.00x): ~68% in Balanced (split into 1.40x-2.60x and 2.61x-5.00x)
  // - High band (5.01x - 9.99x): ~9% in Balanced
  // - 10x+ band (10.00x - 25.00x): ~8% in Balanced
  let pEarly = 0.15;
  let pMidLow = 0.40; // 1.40x - 2.60x
  let pMidHigh = 0.28; // 2.61x - 5.00x
  let pHigh = 0.09; // 5.01x - 9.99x
  let pMega = 0.08; // 10.00x - 25.00x

  if (ctrl.mode === 'strict') {
    pEarly = 0.22;
    pMidLow = 0.42;
    pMidHigh = 0.23;
    pHigh = 0.08;
    pMega = 0.05;
  } else if (ctrl.mode === 'promo') {
    pEarly = 0.10;
    pMidLow = 0.34;
    pMidHigh = 0.32;
    pHigh = 0.12;
    pMega = 0.12;
  }

  if (isBehindOnRtp) {
    const shift = Math.min(0.07, pEarly - 0.06);
    if (shift > 0) {
      pEarly -= shift;
      pMidLow += shift * 0.55;
      pMidHigh += shift * 0.45;
    }
  }

  const sum = pEarly + pMidLow + pMidHigh + pHigh + pMega;
  const cEarly = pEarly / sum;
  const cMidLow = cEarly + pMidLow / sum;
  const cMidHigh = cMidLow + pMidHigh / sum;
  const cHigh = cMidHigh + pHigh / sum;

  const r = Math.random();
  let point: number;

  if (r < cEarly) {
    // 1.05x - 1.39x (spread evenly, rarely near 1.00x)
    point = 1.05 + Math.random() * 0.34;
  } else if (r < cMidLow) {
    // 1.40x - 2.60x (core sweet spot)
    point = 1.40 + Math.random() * 1.20;
  } else if (r < cMidHigh) {
    // 2.61x - 5.00x (strong mid-range flight)
    point = 2.61 + Math.random() * 2.39;
  } else if (r < cHigh) {
    // 5.01x - 9.99x
    point = 5.01 + Math.random() * 4.98;
  } else {
    // Occasional 10.00x+ flight (10.00x - 25.00x)
    const maxMega = ctrl.mode === 'promo' ? 30.0 : ctrl.mode === 'strict' ? 18.0 : 25.0;
    const u = Math.pow(Math.random(), 1.35);
    point = 10.0 + u * (maxMega - 10.0);
  }

  return Math.max(1.05, Math.round(point * 100) / 100);
}

// ---------------------------------------------------------------------------
// Safeguard 1: Shared Firestore Round-Lock Transactions & Room Broadcasts
// ---------------------------------------------------------------------------

/**
 * Subscribes to the live locked outcome broadcast for a room & game so all players
 * inside the chatroom see the exact same centrally-locked winning outcome.
 */
export function subscribeToRoomGameBroadcast(
  roomId: string | undefined,
  gameId: ControlledGameId,
  onBroadcast: (broadcast: SharedGameRoundBroadcast) => void
): () => void {
  if (!auth.currentUser) return () => {};
  const broadcastId = getRoomBroadcastDocId(roomId, gameId);
  try {
    const ref = doc(db, GAME_ROUND_BROADCASTS_COLLECTION, broadcastId);
    return onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as SharedGameRoundBroadcast;
        if (data && data.status === 'locked' && data.roundId) {
          onBroadcast(data);
        }
      },
      () => {
        // Gracefully ignore permission/offline errors
      }
    );
  } catch {
    return () => {};
  }
}

/**
 * Records a player's bet into the shared room round document (`game_rounds/{roundId}`)
 * while the round is still in `betting` status so the central transaction resolves
 * against the TRUE combined room bet pool across all players.
 */
export async function submitSharedRoundBet(params: {
  roomId?: string;
  gameId: ControlledGameId;
  roundId: string;
  userId?: string;
  userName?: string;
  userAvatar?: string;
  betsDelta: Record<string, number>;
}): Promise<void> {
  if (!auth.currentUser || !params.roundId) return;
  const entries = Object.entries(params.betsDelta).filter(([, amt]) => Number(amt) !== 0);
  if (entries.length === 0) return;

  const cleanRoomId = sanitizeRoomKey(params.roomId);
  const roundRef = doc(db, GAME_ROUNDS_COLLECTION, params.roundId);
  const playerKey = String(params.userId || auth.currentUser.uid || 'player').slice(0, 64);
  const safeName = String(params.userName || 'Player').slice(0, 60);
  const safeAvatar = String(params.userAvatar || '').slice(0, 150000);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roundRef);
      const nowMs = Date.now();

      if (snap.exists()) {
        const data = snap.data();
        // Once locked, bets cannot modify this round
        if (data?.status === 'locked') return;

        const prevBets: Record<string, number> =
          data?.betsByOption && typeof data.betsByOption === 'object' ? { ...data.betsByOption } : {};
        let totalPoolBet = Math.max(0, Math.floor(Number(data?.totalPoolBet) || 0));

        const prevPlayerBets: Record<
          string,
          { userId: string; name: string; avatar: string; betsByOption: Record<string, number> }
        > = data?.playerBets && typeof data.playerBets === 'object' ? { ...data.playerBets } : {};

        const existingPlayer = prevPlayerBets[playerKey] || {
          userId: playerKey,
          name: safeName,
          avatar: safeAvatar,
          betsByOption: {},
        };
        const nextPlayerOptionBets: Record<string, number> = {
          ...(existingPlayer.betsByOption || {}),
        };

        for (const [key, deltaRaw] of entries) {
          const delta = Math.floor(Number(deltaRaw) || 0);
          const nextVal = Math.max(0, (prevBets[key] || 0) + delta);
          prevBets[key] = nextVal;
          totalPoolBet = Math.max(0, totalPoolBet + delta);
          nextPlayerOptionBets[key] = Math.max(0, (nextPlayerOptionBets[key] || 0) + delta);
        }

        prevPlayerBets[playerKey] = {
          userId: playerKey,
          name: safeName || existingPlayer.name || 'Player',
          avatar: safeAvatar || existingPlayer.avatar || '',
          betsByOption: nextPlayerOptionBets,
        };

        tx.update(roundRef, {
          betsByOption: prevBets,
          playerBets: prevPlayerBets,
          totalPoolBet,
          updatedAtMs: nowMs,
        });
      } else {
        const betsByOption: Record<string, number> = {};
        let totalPoolBet = 0;
        for (const [key, deltaRaw] of entries) {
          const amt = Math.max(0, Math.floor(Number(deltaRaw) || 0));
          if (amt > 0) {
            betsByOption[key] = amt;
            totalPoolBet += amt;
          }
        }
        const playerBets = {
          [playerKey]: {
            userId: playerKey,
            name: safeName,
            avatar: safeAvatar,
            betsByOption: { ...betsByOption },
          },
        };
        tx.set(roundRef, {
          roomId: cleanRoomId,
          gameId: params.gameId,
          roundId: params.roundId,
          status: 'betting',
          betsByOption,
          playerBets,
          totalPoolBet,
          createdAtMs: nowMs,
          updatedAtMs: nowMs,
        });
      }
    });
  } catch {
    // Non-blocking: local bet still succeeds and merges on lock transaction
  }
}

function mergePoolBets(
  sharedBets: Record<string, number> | undefined,
  localBets: Record<string, number>
): Record<string, number> {
  const merged: Record<string, number> = sharedBets ? { ...sharedBets } : {};
  for (const [key, amt] of Object.entries(localBets)) {
    const cleanAmt = Math.max(0, Math.floor(Number(amt) || 0));
    if (cleanAmt > (merged[key] || 0)) {
      merged[key] = cleanAmt;
    }
  }
  return merged;
}

/**
 * Centrally locks & resolves a Diamond Hunt round inside a single atomic Firestore transaction
 * and broadcasts the locked winning animal and real round winners to all players in the room.
 */
export async function lockAndResolveDiamondHuntRound(params: {
  roomId?: string;
  roundId: string;
  userId?: string;
  userName?: string;
  userAvatar?: string;
  options: Array<{ id: number; multiplier: number }>;
  localBets: Record<number, number>;
}): Promise<LockedDiamondHuntResult> {
  const cleanRoomId = sanitizeRoomKey(params.roomId);
  const localBetMap: Record<string, number> = {};
  for (const [k, v] of Object.entries(params.localBets)) {
    if (v > 0) localBetMap[String(k)] = v;
  }

  const computeLocalWinnerEntry = (
    winningIndex: number,
    maxCap: number
  ): RealGameWinnerEntry[] => {
    const myBetOnWin = Math.max(0, Math.floor(Number(localBetMap[String(winningIndex)]) || 0));
    if (myBetOnWin <= 0) return [];
    const winOpt = params.options[winningIndex];
    const mult = winOpt?.multiplier || 5;
    const payout = clampPayoutToRoundCap(myBetOnWin * mult, maxCap);
    if (payout <= 0) return [];
    return [
      {
        userId: String(params.userId || 'local_user'),
        name: String(params.userName || 'You'),
        avatar: String(params.userAvatar || ''),
        winnings: payout,
        updatedAtMs: Date.now(),
      },
    ];
  };

  const runLocalFallback = (): LockedDiamondHuntResult => {
    const totalPoolBet = Object.values(localBetMap).reduce((s, v) => s + v, 0);
    const ctrl = getEffectiveControllerParams('diamond_hunt');
    const guardrail = getUserGuardrailProfile(params.userId);
    const maxCap = computeStrictRoundPayoutCap({
      totalCollectedBet: totalPoolBet,
      mode: ctrl.mode,
      guardrail,
      allowRareHighMultStretch: true,
    });
    const resolvedId = resolvePoolSlotWinner({
      gameId: 'diamond_hunt',
      userId: params.userId,
      options: params.options.map((o) => ({
        id: String(o.id),
        multiplier: o.multiplier,
        betAmount: localBetMap[String(o.id)] || 0,
      })),
    });
    const parsed = Number(resolvedId);
    const winningIndex =
      Number.isInteger(parsed) && parsed >= 0 && parsed < params.options.length ? parsed : 0;
    return {
      roundId: params.roundId,
      winningIndex,
      totalPoolBet,
      maxRoundPayoutCap: maxCap,
      roundWinners: computeLocalWinnerEntry(winningIndex, maxCap),
      lockedFromShared: false,
    };
  };

  if (!auth.currentUser) {
    return runLocalFallback();
  }

  const roundRef = doc(db, GAME_ROUNDS_COLLECTION, params.roundId);
  const broadcastRef = doc(
    db,
    GAME_ROUND_BROADCASTS_COLLECTION,
    getRoomBroadcastDocId(cleanRoomId, 'diamond_hunt')
  );
  const cfgRef = doc(db, WIN_CONTROL_CONFIG_DOC_PATH[0], WIN_CONTROL_CONFIG_DOC_PATH[1]);
  const statsRef = doc(db, GAME_WIN_STATS_COLLECTION, 'global');

  try {
    return await runTransaction(db, async (tx) => {
      const [roundSnap, cfgSnap, statsSnap] = await Promise.all([
        tx.get(roundRef),
        tx.get(cfgRef),
        tx.get(statsRef),
      ]);

      const localTotalBet = Object.values(localBetMap).reduce((s, v) => s + v, 0);

      // If another player already locked this room round with active pool bets (or caller also has 0 bets), honor the locked outcome!
      if (
        roundSnap.exists() &&
        roundSnap.data()?.status === 'locked' &&
        (Math.max(0, Math.floor(Number(roundSnap.data()?.totalPoolBet) || 0)) > 0 ||
          localTotalBet === 0)
      ) {
        const locked = roundSnap.data();
        const parsed = Number(locked.winningOptionId);
        const winningIndex =
          Number.isInteger(parsed) && parsed >= 0 && parsed < params.options.length ? parsed : 0;
        const maxCap = Math.max(
          Math.floor(localTotalBet * 50),
          Math.floor(Number(locked.maxRoundPayoutCap) || 0)
        );
        const sharedWinners: RealGameWinnerEntry[] = Array.isArray(locked.roundWinners)
          ? [...locked.roundWinners]
          : [];
        const localWinEntries = computeLocalWinnerEntry(winningIndex, maxCap);
        for (const lw of localWinEntries) {
          if (!sharedWinners.some((sw) => sw.userId === lw.userId)) {
            sharedWinners.push(lw);
          }
        }
        sharedWinners.sort((a, b) => b.winnings - a.winnings);
        return {
          roundId: params.roundId,
          winningIndex,
          totalPoolBet: Math.max(localTotalBet, Math.floor(Number(locked.totalPoolBet) || 0)),
          maxRoundPayoutCap: maxCap,
          roundWinners: sharedWinners,
          lockedFromShared: true,
        };
      }

      const freshConfig = cfgSnap.exists()
        ? normalizeWinControlConfig(cfgSnap.data())
        : liveConfig;
      const freshStats = statsSnap.exists()
        ? normalizeCounter('global', statsSnap.data())
        : liveGlobalStats;

      const mergedBets = mergePoolBets(
        roundSnap.exists() ? roundSnap.data()?.betsByOption : undefined,
        localBetMap
      );
      const totalPoolBet = Object.values(mergedBets).reduce((s, v) => s + v, 0);

      // Merge per-player bets map so we know every real user who bet on the winning animal
      const mergedPlayerBets: Record<
        string,
        { userId: string; name: string; avatar: string; betsByOption: Record<string, number> }
      > =
        roundSnap.exists() &&
        roundSnap.data()?.playerBets &&
        typeof roundSnap.data()?.playerBets === 'object'
          ? { ...roundSnap.data()?.playerBets }
          : {};

      const callerKey = String(params.userId || auth.currentUser?.uid || 'player').slice(0, 64);
      if (Object.keys(localBetMap).length > 0) {
        const existingCaller = mergedPlayerBets[callerKey];
        const mergedCallerBets = mergePoolBets(existingCaller?.betsByOption, localBetMap);
        mergedPlayerBets[callerKey] = {
          userId: callerKey,
          name: String(params.userName || existingCaller?.name || 'Player').slice(0, 60),
          avatar: String(params.userAvatar || existingCaller?.avatar || '').slice(0, 150000),
          betsByOption: mergedCallerBets,
        };
      }

      const ctrl = getEffectiveControllerParams('diamond_hunt', freshConfig);
      const guardrail = getUserGuardrailProfile(params.userId);
      const maxRoundPayoutCap = computeStrictRoundPayoutCap({
        totalCollectedBet: totalPoolBet,
        mode: ctrl.mode,
        guardrail,
        houseStats: freshStats,
        allowRareHighMultStretch: true,
      });

      const resolvedId = resolvePoolSlotWinner({
        gameId: 'diamond_hunt',
        userId: params.userId,
        options: params.options.map((o) => ({
          id: String(o.id),
          multiplier: o.multiplier,
          betAmount: mergedBets[String(o.id)] || 0,
        })),
        overrideConfig: freshConfig,
        houseStats: freshStats,
      });

      const parsed = Number(resolvedId);
      const winningIndex =
        Number.isInteger(parsed) && parsed >= 0 && parsed < params.options.length ? parsed : 0;
      const winOpt = params.options[winningIndex];
      const winMult = winOpt?.multiplier || 5;
      const expectedTotalPayout = clampPayoutToRoundCap(
        (mergedBets[String(winningIndex)] || 0) * winMult,
        maxRoundPayoutCap
      );

      const nowMs = Date.now();
      const lockedByUid = auth.currentUser?.uid || params.userId || 'system';

      // Build real round winners list from actual players who bet on `winningIndex`
      const roundWinners: RealGameWinnerEntry[] = [];
      for (const p of Object.values(mergedPlayerBets)) {
        if (!p || !p.betsByOption) continue;
        const betOnWin = Math.max(0, Math.floor(Number(p.betsByOption[String(winningIndex)]) || 0));
        if (betOnWin > 0) {
          const rawWin = betOnWin * winMult;
          const cappedWin = clampPayoutToRoundCap(rawWin, maxRoundPayoutCap);
          if (cappedWin > 0) {
            roundWinners.push({
              userId: p.userId,
              name: p.name || 'Player',
              avatar: p.avatar || '',
              winnings: cappedWin,
              updatedAtMs: nowMs,
            });
          }
        }
      }
      roundWinners.sort((a, b) => b.winnings - a.winnings);
      const topRoundWinners = roundWinners.slice(0, 10);

      tx.set(roundRef, {
        roomId: cleanRoomId,
        gameId: 'diamond_hunt',
        roundId: params.roundId,
        status: 'locked',
        betsByOption: mergedBets,
        playerBets: mergedPlayerBets,
        roundWinners: topRoundWinners,
        totalPoolBet,
        winningOptionId: String(winningIndex),
        expectedTotalPayout,
        maxRoundPayoutCap,
        lockedAtMs: nowMs,
        lockedByUid,
        updatedAtMs: nowMs,
      });

      tx.set(broadcastRef, {
        roomId: cleanRoomId,
        gameId: 'diamond_hunt',
        roundId: params.roundId,
        status: 'locked',
        winningOptionId: String(winningIndex),
        roundWinners: topRoundWinners,
        totalPoolBet,
        maxRoundPayoutCap,
        expectedTotalPayout,
        lockedAtMs: nowMs,
        lockedByUid,
      });

      return {
        roundId: params.roundId,
        winningIndex,
        totalPoolBet,
        maxRoundPayoutCap,
        roundWinners: topRoundWinners,
        lockedFromShared: true,
      };
    });
  } catch {
    return runLocalFallback();
  }
}

/**
 * Centrally locks & resolves an Animal Safari round inside a single atomic Firestore transaction
 * and broadcasts the locked winning animal(s) & lucky mode to all players in the room.
 */
export async function lockAndResolveAnimalSafariRound(params: {
  roomId?: string;
  roundId: string;
  userId?: string;
  animals: SafariAnimalCandidate[];
  localBets: Record<string, number>;
}): Promise<LockedAnimalSafariResult> {
  const cleanRoomId = sanitizeRoomKey(params.roomId);
  const normalizedLocalBets = normalizeSafariBetsMap(params.localBets, params.animals);
  const localTotalBet = Object.values(normalizedLocalBets).reduce((s, v) => s + v, 0);

  const runLocalFallback = (): LockedAnimalSafariResult => {
    const ctrl = getEffectiveControllerParams('animal_safari');
    const guardrail = getUserGuardrailProfile(params.userId);
    const maxRoundPayoutCap = computeStrictRoundPayoutCap({
      totalCollectedBet: localTotalBet,
      mode: ctrl.mode,
      guardrail,
      allowRareHighMultStretch: true,
    });
    const res = resolveAnimalSafariOutcome({
      userId: params.userId,
      animals: params.animals,
      userBets: normalizedLocalBets,
    });
    return {
      roundId: params.roundId,
      winningIds: res.winningIds,
      luckyMode: res.luckyMode,
      totalPoolBet: localTotalBet,
      maxRoundPayoutCap,
      lockedFromShared: false,
    };
  };

  if (!auth.currentUser) {
    return runLocalFallback();
  }

  const roundRef = doc(db, GAME_ROUNDS_COLLECTION, params.roundId);
  const broadcastRef = doc(
    db,
    GAME_ROUND_BROADCASTS_COLLECTION,
    getRoomBroadcastDocId(cleanRoomId, 'animal_safari')
  );
  const cfgRef = doc(db, WIN_CONTROL_CONFIG_DOC_PATH[0], WIN_CONTROL_CONFIG_DOC_PATH[1]);
  const statsRef = doc(db, GAME_WIN_STATS_COLLECTION, 'global');

  try {
    return await runTransaction(db, async (tx) => {
      const [roundSnap, cfgSnap, statsSnap] = await Promise.all([
        tx.get(roundRef),
        tx.get(cfgRef),
        tx.get(statsRef),
      ]);

      if (
        roundSnap.exists() &&
        roundSnap.data()?.status === 'locked' &&
        (Math.max(0, Math.floor(Number(roundSnap.data()?.totalPoolBet) || 0)) > 0 ||
          localTotalBet === 0)
      ) {
        const locked = roundSnap.data();
        const winningIds = Array.isArray(locked.winningIds) && locked.winningIds.length > 0
          ? locked.winningIds.map(String)
          : [params.animals[0]?.id || 'rabbit'];
        const luckyMode =
          locked.luckyMode === 'top_all' || locked.luckyMode === 'bottom_multi'
            ? locked.luckyMode
            : 'none';
        return {
          roundId: params.roundId,
          winningIds,
          luckyMode,
          totalPoolBet: Math.max(localTotalBet, Math.floor(Number(locked.totalPoolBet) || 0)),
          maxRoundPayoutCap: Math.max(
            Math.floor(localTotalBet * 50),
            Math.floor(Number(locked.maxRoundPayoutCap) || 0)
          ),
          lockedFromShared: true,
        };
      }

      const freshConfig = cfgSnap.exists()
        ? normalizeWinControlConfig(cfgSnap.data())
        : liveConfig;
      const freshStats = statsSnap.exists()
        ? normalizeCounter('global', statsSnap.data())
        : liveGlobalStats;

      const existingSharedBets = normalizeSafariBetsMap(
        roundSnap.exists() ? roundSnap.data()?.betsByOption : undefined,
        params.animals
      );
      const mergedBets = mergePoolBets(existingSharedBets, normalizedLocalBets);
      const totalPoolBet = Object.values(mergedBets).reduce((s, v) => s + v, 0);

      const ctrl = getEffectiveControllerParams('animal_safari', freshConfig);
      const guardrail = getUserGuardrailProfile(params.userId);
      const maxRoundPayoutCap = computeStrictRoundPayoutCap({
        totalCollectedBet: totalPoolBet,
        mode: ctrl.mode,
        guardrail,
        houseStats: freshStats,
        allowRareHighMultStretch: true,
      });

      const resolved = resolveAnimalSafariOutcome({
        userId: params.userId,
        animals: params.animals,
        userBets: mergedBets,
        overrideConfig: freshConfig,
        houseStats: freshStats,
      });

      const expectedTotalPayout = calculateAnimalSafariPayout({
        winningIds: resolved.winningIds,
        animals: params.animals,
        userBets: mergedBets,
      });

      const nowMs = Date.now();
      const lockedByUid = auth.currentUser?.uid || params.userId || 'system';

      tx.set(roundRef, {
        roomId: cleanRoomId,
        gameId: 'animal_safari',
        roundId: params.roundId,
        status: 'locked',
        betsByOption: mergedBets,
        totalPoolBet,
        winningIds: resolved.winningIds,
        luckyMode: resolved.luckyMode,
        expectedTotalPayout,
        maxRoundPayoutCap,
        lockedAtMs: nowMs,
        lockedByUid,
        updatedAtMs: nowMs,
      });

      tx.set(broadcastRef, {
        roomId: cleanRoomId,
        gameId: 'animal_safari',
        roundId: params.roundId,
        status: 'locked',
        winningIds: resolved.winningIds,
        luckyMode: resolved.luckyMode,
        totalPoolBet,
        maxRoundPayoutCap,
        expectedTotalPayout,
        lockedAtMs: nowMs,
        lockedByUid,
      });

      return {
        roundId: params.roundId,
        winningIds: resolved.winningIds,
        luckyMode: resolved.luckyMode,
        totalPoolBet,
        maxRoundPayoutCap,
        lockedFromShared: true,
      };
    });
  } catch {
    return runLocalFallback();
  }
}

/**
 * Centrally locks & resolves a Rocket Crash round's crash multiplier inside a single
 * atomic Firestore transaction and broadcasts it to all players in the room.
 */
export async function lockAndResolveRocketCrashRound(params: {
  roomId?: string;
  roundId: string;
  userId?: string;
  hasPlacedBet: boolean;
  betAmount: number;
}): Promise<LockedRocketCrashResult> {
  const cleanRoomId = sanitizeRoomKey(params.roomId);
  const localBet = params.hasPlacedBet ? Math.max(0, Math.floor(params.betAmount || 0)) : 0;

  const runLocalFallback = (): LockedRocketCrashResult => {
    const ctrl = getEffectiveControllerParams('rocket_crash');
    const guardrail = getUserGuardrailProfile(params.userId);
    const maxRoundPayoutCap = computeStrictRoundPayoutCap({
      totalCollectedBet: localBet,
      mode: ctrl.mode,
      guardrail,
      allowRareHighMultStretch: true,
    });
    const crashMultiplier = resolveRocketCrashMultiplier({
      userId: params.userId,
      hasPlacedBet: params.hasPlacedBet,
      betAmount: localBet,
    });
    return {
      roundId: params.roundId,
      crashMultiplier,
      totalPoolBet: localBet,
      maxRoundPayoutCap,
      lockedFromShared: false,
    };
  };

  if (!auth.currentUser) {
    return runLocalFallback();
  }

  const roundRef = doc(db, GAME_ROUNDS_COLLECTION, params.roundId);
  const broadcastRef = doc(
    db,
    GAME_ROUND_BROADCASTS_COLLECTION,
    getRoomBroadcastDocId(cleanRoomId, 'rocket_crash')
  );
  const cfgRef = doc(db, WIN_CONTROL_CONFIG_DOC_PATH[0], WIN_CONTROL_CONFIG_DOC_PATH[1]);
  const statsRef = doc(db, GAME_WIN_STATS_COLLECTION, 'global');

  try {
    return await runTransaction(db, async (tx) => {
      const [roundSnap, cfgSnap, statsSnap] = await Promise.all([
        tx.get(roundRef),
        tx.get(cfgRef),
        tx.get(statsRef),
      ]);

      if (roundSnap.exists() && roundSnap.data()?.status === 'locked') {
        const locked = roundSnap.data();
        const mult = Math.max(1.0, Math.round((Number(locked.crashMultiplier) || 1.2) * 100) / 100);
        return {
          roundId: params.roundId,
          crashMultiplier: mult,
          totalPoolBet: Math.max(0, Math.floor(Number(locked.totalPoolBet) || 0)),
          maxRoundPayoutCap: Math.max(0, Math.floor(Number(locked.maxRoundPayoutCap) || 0)),
          lockedFromShared: true,
        };
      }

      const freshConfig = cfgSnap.exists()
        ? normalizeWinControlConfig(cfgSnap.data())
        : liveConfig;
      const freshStats = statsSnap.exists()
        ? normalizeCounter('global', statsSnap.data())
        : liveGlobalStats;

      const existingPoolBet = roundSnap.exists()
        ? Math.max(0, Math.floor(Number(roundSnap.data()?.totalPoolBet) || 0))
        : 0;
      const totalPoolBet = Math.max(existingPoolBet, localBet);

      const ctrl = getEffectiveControllerParams('rocket_crash', freshConfig);
      const guardrail = getUserGuardrailProfile(params.userId);
      const maxRoundPayoutCap = computeStrictRoundPayoutCap({
        totalCollectedBet: totalPoolBet,
        mode: ctrl.mode,
        guardrail,
        houseStats: freshStats,
        allowRareHighMultStretch: true,
      });

      const crashMultiplier = resolveRocketCrashMultiplier({
        userId: params.userId,
        hasPlacedBet: totalPoolBet > 0,
        betAmount: totalPoolBet,
        overrideConfig: freshConfig,
        houseStats: freshStats,
      });

      const expectedTotalPayout = clampPayoutToRoundCap(
        Math.floor(totalPoolBet * crashMultiplier),
        maxRoundPayoutCap
      );
      const nowMs = Date.now();
      const lockedByUid = auth.currentUser?.uid || params.userId || 'system';

      tx.set(roundRef, {
        roomId: cleanRoomId,
        gameId: 'rocket_crash',
        roundId: params.roundId,
        status: 'locked',
        betsByOption: { flight: totalPoolBet },
        totalPoolBet,
        crashMultiplier,
        expectedTotalPayout,
        maxRoundPayoutCap,
        lockedAtMs: nowMs,
        lockedByUid,
        updatedAtMs: nowMs,
      });

      tx.set(broadcastRef, {
        roomId: cleanRoomId,
        gameId: 'rocket_crash',
        roundId: params.roundId,
        status: 'locked',
        crashMultiplier,
        totalPoolBet,
        maxRoundPayoutCap,
        expectedTotalPayout,
        lockedAtMs: nowMs,
        lockedByUid,
      });

      return {
        roundId: params.roundId,
        crashMultiplier,
        totalPoolBet,
        maxRoundPayoutCap,
        lockedFromShared: true,
      };
    });
  } catch {
    return runLocalFallback();
  }
}

/**
 * Centrally locks & resolves a Crazy Zoo spin inside a single atomic Firestore transaction
 * and broadcasts the locked outcome to the room.
 */
export async function lockAndResolveCrazyZooRound<TSymbol extends CrazyZooSymbolLike>(params: {
  roomId?: string;
  roundId: string;
  userId?: string;
  symbols: TSymbol[];
  lines: number;
  lineCost: number;
  totalBet: number;
  paylineRowsList: number[][];
  evaluateGrid: (grid: TSymbol[][], activeLines: number, lineCost: number) => CrazyZooGridEvalLike;
}): Promise<LockedCrazyZooResult<TSymbol>> {
  const cleanRoomId = sanitizeRoomKey(params.roomId);

  const runLocalFallback = (): LockedCrazyZooResult<TSymbol> => {
    const ctrl = getEffectiveControllerParams('crazy_zoo');
    const guardrail = getUserGuardrailProfile(params.userId);
    const maxRoundPayoutCap = computeStrictRoundPayoutCap({
      totalCollectedBet: params.totalBet,
      mode: ctrl.mode,
      guardrail,
      allowRareHighMultStretch: true,
    });
    const grid = resolveCrazyZooControlledGrid({
      userId: params.userId,
      symbols: params.symbols,
      lines: params.lines,
      lineCost: params.lineCost,
      totalBet: params.totalBet,
      paylineRowsList: params.paylineRowsList,
      evaluateGrid: params.evaluateGrid,
    });
    const rawWin = params.evaluateGrid(grid, params.lines, params.lineCost).totalWin;
    const cappedWin = clampPayoutToRoundCap(rawWin, maxRoundPayoutCap);
    return {
      roundId: params.roundId,
      grid,
      totalWin: cappedWin,
      maxRoundPayoutCap,
      lockedFromShared: false,
    };
  };

  if (!auth.currentUser) {
    return runLocalFallback();
  }

  const roundRef = doc(db, GAME_ROUNDS_COLLECTION, params.roundId);
  const broadcastRef = doc(
    db,
    GAME_ROUND_BROADCASTS_COLLECTION,
    getRoomBroadcastDocId(cleanRoomId, 'crazy_zoo')
  );
  const cfgRef = doc(db, WIN_CONTROL_CONFIG_DOC_PATH[0], WIN_CONTROL_CONFIG_DOC_PATH[1]);
  const statsRef = doc(db, GAME_WIN_STATS_COLLECTION, 'global');

  try {
    return await runTransaction(db, async (tx) => {
      const [roundSnap, cfgSnap, statsSnap] = await Promise.all([
        tx.get(roundRef),
        tx.get(cfgRef),
        tx.get(statsRef),
      ]);

      if (roundSnap.exists() && roundSnap.data()?.status === 'locked') {
        const locked = roundSnap.data();
        const flatIds: string[] = Array.isArray(locked.gridSymbolIds) ? locked.gridSymbolIds : [];
        const rebuilt: TSymbol[][] = [];
        for (let c = 0; c < 5; c++) {
          const col: TSymbol[] = [];
          for (let r = 0; r < 3; r++) {
            const symId = flatIds[c * 3 + r];
            col.push(params.symbols.find((s) => s.id === symId) || params.symbols[0]);
          }
          rebuilt.push(col);
        }
        return {
          roundId: params.roundId,
          grid: rebuilt,
          totalWin: Math.max(0, Math.floor(Number(locked.expectedTotalPayout) || 0)),
          maxRoundPayoutCap: Math.max(0, Math.floor(Number(locked.maxRoundPayoutCap) || 0)),
          lockedFromShared: true,
        };
      }

      const freshConfig = cfgSnap.exists()
        ? normalizeWinControlConfig(cfgSnap.data())
        : liveConfig;
      const freshStats = statsSnap.exists()
        ? normalizeCounter('global', statsSnap.data())
        : liveGlobalStats;

      const ctrl = getEffectiveControllerParams('crazy_zoo', freshConfig);
      const guardrail = getUserGuardrailProfile(params.userId);
      const maxRoundPayoutCap = computeStrictRoundPayoutCap({
        totalCollectedBet: params.totalBet,
        mode: ctrl.mode,
        guardrail,
        houseStats: freshStats,
        allowRareHighMultStretch: true,
      });

      const grid = resolveCrazyZooControlledGrid({
        userId: params.userId,
        symbols: params.symbols,
        lines: params.lines,
        lineCost: params.lineCost,
        totalBet: params.totalBet,
        paylineRowsList: params.paylineRowsList,
        evaluateGrid: params.evaluateGrid,
        overrideConfig: freshConfig,
        houseStats: freshStats,
      });

      const rawWin = params.evaluateGrid(grid, params.lines, params.lineCost).totalWin;
      const cappedWin = clampPayoutToRoundCap(rawWin, maxRoundPayoutCap);
      const flatSymbolIds: string[] = [];
      for (let c = 0; c < 5; c++) {
        for (let r = 0; r < 3; r++) {
          flatSymbolIds.push(grid[c][r].id);
        }
      }

      const nowMs = Date.now();
      const lockedByUid = auth.currentUser?.uid || params.userId || 'system';

      tx.set(roundRef, {
        roomId: cleanRoomId,
        gameId: 'crazy_zoo',
        roundId: params.roundId,
        status: 'locked',
        betsByOption: { spin: params.totalBet },
        totalPoolBet: params.totalBet,
        gridSymbolIds: flatSymbolIds,
        expectedTotalPayout: cappedWin,
        maxRoundPayoutCap,
        lockedAtMs: nowMs,
        lockedByUid,
        updatedAtMs: nowMs,
      });

      tx.set(broadcastRef, {
        roomId: cleanRoomId,
        gameId: 'crazy_zoo',
        roundId: params.roundId,
        status: 'locked',
        gridSymbolIds: flatSymbolIds,
        totalPoolBet: params.totalBet,
        maxRoundPayoutCap,
        expectedTotalPayout: cappedWin,
        lockedAtMs: nowMs,
        lockedByUid,
      });

      return {
        roundId: params.roundId,
        grid,
        totalWin: cappedWin,
        maxRoundPayoutCap,
        lockedFromShared: true,
      };
    });
  } catch {
    return runLocalFallback();
  }
}

// ---------------------------------------------------------------------------
// Real-Time Daily Winner Leaderboard Tracking (Zero Fake IDs)
// ---------------------------------------------------------------------------

const REAL_DAILY_WINNERS_STORAGE_PREFIX = 'chatzo_real_daily_game_winners_v1_';
const liveDailyWinnersByGame: Record<ControlledGameId, RealGameWinnerEntry[]> = {
  crazy_zoo: [],
  diamond_hunt: [],
  animal_safari: [],
  rocket_crash: [],
};
const dailyWinnersListenersByGame: Record<
  ControlledGameId,
  Set<(winners: RealGameWinnerEntry[]) => void>
> = {
  crazy_zoo: new Set(),
  diamond_hunt: new Set(),
  animal_safari: new Set(),
  rocket_crash: new Set(),
};

function readLocalDailyWinners(gameId: ControlledGameId): RealGameWinnerEntry[] {
  const todayKey = getTodayDateKey();
  try {
    const raw = localStorage.getItem(`${REAL_DAILY_WINNERS_STORAGE_PREFIX}${gameId}_${todayKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.userId === 'string' && Number(item.winnings) > 0)
      .map((item) => ({
        userId: String(item.userId),
        name: String(item.name || 'Player'),
        avatar: String(item.avatar || ''),
        winnings: Math.max(0, Math.floor(Number(item.winnings) || 0)),
        updatedAtMs: Number(item.updatedAtMs || 0),
      }))
      .sort((a, b) => b.winnings - a.winnings)
      .slice(0, 20);
  } catch {
    return [];
  }
}

function writeLocalDailyWinners(gameId: ControlledGameId, list: RealGameWinnerEntry[]): void {
  const todayKey = getTodayDateKey();
  try {
    localStorage.setItem(
      `${REAL_DAILY_WINNERS_STORAGE_PREFIX}${gameId}_${todayKey}`,
      JSON.stringify(list.slice(0, 20))
    );
  } catch {
    // ignore storage errors
  }
}

function mergeDailyWinnerLists(
  listA: RealGameWinnerEntry[],
  listB: RealGameWinnerEntry[]
): RealGameWinnerEntry[] {
  const byUser = new Map<string, RealGameWinnerEntry>();
  for (const item of [...listA, ...listB]) {
    if (!item || !item.userId || Number(item.winnings) <= 0) continue;
    const prev = byUser.get(item.userId);
    if (!prev || item.winnings > prev.winnings) {
      byUser.set(item.userId, {
        userId: item.userId,
        name: item.name || prev?.name || 'Player',
        avatar: item.avatar || prev?.avatar || '',
        winnings: Math.max(prev?.winnings || 0, Math.floor(Number(item.winnings) || 0)),
        updatedAtMs: Math.max(prev?.updatedAtMs || 0, Number(item.updatedAtMs || 0)),
      });
    }
  }
  return Array.from(byUser.values())
    .sort((a, b) => b.winnings - a.winnings)
    .slice(0, 20);
}

function notifyDailyWinnersListeners(gameId: ControlledGameId): void {
  const snapshot = [...liveDailyWinnersByGame[gameId]];
  dailyWinnersListenersByGame[gameId].forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeToRealDailyGameWinners(
  gameId: ControlledGameId,
  callback: (winners: RealGameWinnerEntry[]) => void
): () => void {
  const todayKey = getTodayDateKey();
  const localHydrated = readLocalDailyWinners(gameId);
  liveDailyWinnersByGame[gameId] = mergeDailyWinnerLists(
    liveDailyWinnersByGame[gameId],
    localHydrated
  );

  dailyWinnersListenersByGame[gameId].add(callback);
  callback([...liveDailyWinnersByGame[gameId]]);

  let unsubFirestore: Unsubscribe | null = null;
  if (auth.currentUser) {
    try {
      const statRef = doc(db, GAME_WIN_STATS_COLLECTION, gameId);
      unsubFirestore = onSnapshot(
        statRef,
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data();
          if (data?.dailyDateKey === todayKey && Array.isArray(data?.dailyWinners)) {
            const remoteList: RealGameWinnerEntry[] = data.dailyWinners
              .filter((w: any) => w && typeof w.userId === 'string' && Number(w.winnings) > 0)
              .map((w: any) => ({
                userId: String(w.userId),
                name: String(w.name || 'Player'),
                avatar: String(w.avatar || ''),
                winnings: Math.max(0, Math.floor(Number(w.winnings) || 0)),
                updatedAtMs: Number(w.updatedAtMs || 0),
              }));
            const merged = mergeDailyWinnerLists(liveDailyWinnersByGame[gameId], remoteList);
            liveDailyWinnersByGame[gameId] = merged;
            writeLocalDailyWinners(gameId, merged);
            notifyDailyWinnersListeners(gameId);
          }
        },
        () => {
          // ignore offline/permission errors
        }
      );
    } catch {
      // ignore
    }
  }

  return () => {
    dailyWinnersListenersByGame[gameId].delete(callback);
    if (unsubFirestore) {
      try {
        unsubFirestore();
      } catch {
        // ignore
      }
    }
  };
}

// ---------------------------------------------------------------------------
// Settlement Recording (Auto-Resetting 24h User Tracker + Live House Counters)
// ---------------------------------------------------------------------------

export function recordGameRoundSettlement(params: {
  gameId: ControlledGameId;
  userId?: string;
  userName?: string;
  userAvatar?: string;
  totalBet: number;
  totalPayout: number;
}): void {
  const { gameId, userId, userName, userAvatar } = params;
  const safeBet = Math.max(0, Math.floor(Number(params.totalBet) || 0));
  const safePayout = Math.max(0, Math.floor(Number(params.totalPayout) || 0));

  if (safeBet <= 0 && safePayout <= 0) return;

  const nowMs = Date.now();
  const todayKey = getTodayDateKey();

  // 1) Update local in-memory house counters immediately
  liveGlobalStats = {
    ...liveGlobalStats,
    totalBet: liveGlobalStats.totalBet + safeBet,
    totalPayout: liveGlobalStats.totalPayout + safePayout,
    netProfit: liveGlobalStats.totalBet + safeBet - (liveGlobalStats.totalPayout + safePayout),
    roundsPlayed: liveGlobalStats.roundsPlayed + 1,
    updatedAtMs: nowMs,
  };

  const prevGame = livePerGameStats[gameId];
  livePerGameStats[gameId] = {
    ...prevGame,
    totalBet: prevGame.totalBet + safeBet,
    totalPayout: prevGame.totalPayout + safePayout,
    netProfit: prevGame.totalBet + safeBet - (prevGame.totalPayout + safePayout),
    roundsPlayed: prevGame.roundsPlayed + 1,
    updatedAtMs: nowMs,
  };

  // 2) Update per-user daily net-win tracker (auto-resetting if 24h / calendar day rolled over!)
  let updatedDailyListForGame: RealGameWinnerEntry[] | null = null;
  if (userId) {
    const prevUser = getCachedUserDailyGameStats(userId);
    const nextBet = prevUser.dailyCoinsBet + safeBet;
    const nextWon = prevUser.dailyCoinsWon + safePayout;
    const updatedUserStats: UserDailyGameNetStats = {
      dateKey: todayKey,
      dailyCoinsBet: nextBet,
      dailyCoinsWon: nextWon,
      totalBet: nextBet,
      totalWon: nextWon,
      netProfit: nextWon - nextBet,
      roundsPlayed: prevUser.roundsPlayed + 1,
      cycleStartedAtMs: prevUser.cycleStartedAtMs || nowMs,
      expiresAtMs: prevUser.expiresAtMs || nowMs + DAILY_CYCLE_MS,
      updatedAtMs: nowMs,
    };
    userDailyStatsCache.set(userId, updatedUserStats);
    saveUserDailyToStorage(userId, updatedUserStats);

    // If user won diamonds in this round, update real-time daily winners leaderboard for this game
    if (safePayout > 0) {
      const currentList = mergeDailyWinnerLists(
        liveDailyWinnersByGame[gameId],
        readLocalDailyWinners(gameId)
      );
      const existingWinner = currentList.find((w) => w.userId === userId);
      const cumulativeGameWinnings = (existingWinner?.winnings || 0) + safePayout;
      const updatedWinnerEntry: RealGameWinnerEntry = {
        userId,
        name: String(userName || existingWinner?.name || 'Player').slice(0, 60),
        avatar: String(userAvatar || existingWinner?.avatar || '').slice(0, 150000),
        winnings: cumulativeGameWinnings,
        updatedAtMs: nowMs,
      };
      const nextList = [
        updatedWinnerEntry,
        ...currentList.filter((w) => w.userId !== userId),
      ]
        .sort((a, b) => b.winnings - a.winnings)
        .slice(0, 20);
      liveDailyWinnersByGame[gameId] = nextList;
      writeLocalDailyWinners(gameId, nextList);
      notifyDailyWinnersListeners(gameId);
      updatedDailyListForGame = nextList;
    }

    if (auth.currentUser) {
      // Persist to single auto-resetting `current` pointer + daily archive doc
      const currentRef = doc(db, 'users', userId, 'game_daily_stats', 'current');
      void setDoc(currentRef, updatedUserStats, { merge: false }).catch(() => {
        // non-blocking
      });

      const dayRef = doc(db, 'users', userId, 'game_daily_stats', todayKey);
      void setDoc(
        dayRef,
        {
          dateKey: todayKey,
          dailyCoinsBet: increment(safeBet),
          dailyCoinsWon: increment(safePayout),
          totalBet: increment(safeBet),
          totalWon: increment(safePayout),
          netProfit: increment(safePayout - safeBet),
          roundsPlayed: increment(1),
          cycleStartedAtMs: updatedUserStats.cycleStartedAtMs,
          expiresAtMs: updatedUserStats.expiresAtMs,
          updatedAtMs: nowMs,
        },
        { merge: true }
      ).catch(() => {
        // non-blocking
      });
    }
  }

  // 3) Persist asynchronously to Firestore game_win_stats/global and game_win_stats/{gameId}
  if (!auth.currentUser) return;

  const deltaProfit = safeBet - safePayout;
  const globalRef = doc(db, GAME_WIN_STATS_COLLECTION, 'global');
  void setDoc(
    globalRef,
    {
      gameId: 'global',
      totalBet: increment(safeBet),
      totalPayout: increment(safePayout),
      netProfit: increment(deltaProfit),
      roundsPlayed: increment(1),
      updatedAtMs: nowMs,
    },
    { merge: true }
  ).catch(() => {
    // non-blocking
  });

  const perGameRef = doc(db, GAME_WIN_STATS_COLLECTION, gameId);
  void setDoc(
    perGameRef,
    {
      gameId,
      totalBet: increment(safeBet),
      totalPayout: increment(safePayout),
      netProfit: increment(deltaProfit),
      roundsPlayed: increment(1),
      ...(updatedDailyListForGame
        ? {
            dailyDateKey: todayKey,
            dailyWinners: updatedDailyListForGame,
          }
        : {}),
      updatedAtMs: nowMs,
    },
    { merge: true }
  ).catch(() => {
    // non-blocking
  });
}

// ---------------------------------------------------------------------------
// Master Admin (78350001) Live Control Actions
// ---------------------------------------------------------------------------

export async function saveGameWinControlConfig(
  adminUser: Pick<User, 'uniqueId'> | null | undefined,
  nextConfig: Omit<GameWinControlConfig, 'updatedAtMs' | 'updatedByAdminId'>
): Promise<GameWinControlConfig> {
  if (!isOfficialDiamondAdmin(adminUser)) {
    throw new Error('Only Master Admin (78350001) can update Winning Controller settings.');
  }

  const sanitized = normalizeWinControlConfig({
    ...nextConfig,
    updatedAtMs: Date.now(),
    updatedByAdminId: OFFICIAL_DIAMOND_ADMIN_ID,
  });

  const cfgRef = doc(db, WIN_CONTROL_CONFIG_DOC_PATH[0], WIN_CONTROL_CONFIG_DOC_PATH[1]);
  await setDoc(cfgRef, sanitized, { merge: false });
  liveConfig = sanitized;
  notifyConfigListeners();
  return sanitized;
}

export async function resetGameWinStats(
  adminUser: Pick<User, 'uniqueId'> | null | undefined
): Promise<void> {
  if (!isOfficialDiamondAdmin(adminUser)) {
    throw new Error('Only Master Admin (78350001) can reset game profit counters.');
  }

  const nowMs = Date.now();
  const docIds: Array<'global' | ControlledGameId> = ['global', ...CONTROLLED_GAME_IDS];

  await Promise.all(
    docIds.map((statId) => {
      const ref = doc(db, GAME_WIN_STATS_COLLECTION, statId);
      return setDoc(
        ref,
        {
          gameId: statId,
          totalBet: 0,
          totalPayout: 0,
          netProfit: 0,
          roundsPlayed: 0,
          updatedAtMs: nowMs,
        },
        { merge: false }
      );
    })
  );

  liveGlobalStats = createEmptyCounter('global');
  for (const gid of CONTROLLED_GAME_IDS) {
    livePerGameStats[gid] = createEmptyCounter(gid);
  }
}
