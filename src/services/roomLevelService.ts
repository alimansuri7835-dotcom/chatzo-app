import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  calculateRoomLevelProgress,
  clampRoomLevel,
  getRoomTaskDifficultyTier,
  getSafeRoomPoints,
  RoomDailyTaskDefinition,
  RoomDailyTaskId,
} from '../config/roomLevels';
import { RoomDailyCycleStats, RoomDailyGiftContributor } from '../types';
import { getTodayDateKey } from '../utils/vipHelper';

const MAX_DAILY_CONTRIBUTORS = 50;
const MAX_UNIQUE_JOIN_IDS = 200;

export function createEmptyRoomDailyStats(dateKey: string = getTodayDateKey()): RoomDailyCycleStats {
  return {
    dateKey,
    dailyGiftDiamonds: 0,
    contributors: [],
    uniqueJoinUserIds: [],
    combinedActiveMinutes: 0,
    hostDailyGiftDiamonds: 0,
    chestsOpenedToday: 0,
    completedTaskIds: [],
    updatedAtMs: Date.now(),
  };
}

/**
 * Normalizes stored `dailyRoomStats`.
 * - Cumulative `roomPoints`, `exp`, and `roomLevel` are NEVER reset.
 * - On date rollover (`dateKey !== todayKey`), ALL unfinished task progress carries over from the
 *   previous day so the room continues exactly where it left off. Only tasks that were already
 *   completed & claimed refresh for the new day so the room can keep earning XP to level up.
 */
export function normalizeRoomDailyStats(
  rawStats?: Partial<RoomDailyCycleStats> | null,
  todayKey: string = getTodayDateKey()
): RoomDailyCycleStats {
  if (!rawStats || typeof rawStats !== 'object') {
    return createEmptyRoomDailyStats(todayKey);
  }

  const isSameDay = rawStats.dateKey === todayKey;
  const completedTaskIdsRaw = Array.isArray(rawStats.completedTaskIds)
    ? Array.from(new Set(rawStats.completedTaskIds.map((id) => String(id)).filter(Boolean)))
    : [];
  const completedSet = new Set(completedTaskIdsRaw);

  const normalizedContributors: RoomDailyGiftContributor[] = Array.isArray(rawStats.contributors)
    ? rawStats.contributors
        .filter((c) => c && typeof c.userId === 'string' && c.userId.length > 0)
        .map((c) => ({
          userId: String(c.userId),
          uniqueId: String(c.uniqueId || ''),
          name: String(c.name || 'Chatzo User'),
          avatar: typeof c.avatar === 'string' && c.avatar.length <= 16000 ? c.avatar : '',
          vipLevel: Math.max(0, Math.floor(Number(c.vipLevel) || 0)),
          diamondsGifted: Math.max(0, Math.floor(Number(c.diamondsGifted) || 0)),
          lastGiftAtMs: Number(c.lastGiftAtMs) || Date.now(),
        }))
        .sort((a, b) => b.diamondsGifted - a.diamondsGifted)
        .slice(0, MAX_DAILY_CONTRIBUTORS)
    : [];

  const normalizedJoinIds = Array.isArray(rawStats.uniqueJoinUserIds)
    ? Array.from(new Set(rawStats.uniqueJoinUserIds.map((id) => String(id)).filter(Boolean))).slice(
        0,
        MAX_UNIQUE_JOIN_IDS
      )
    : [];

  const keepGifts = isSameDay || !completedSet.has('daily_room_gifts');
  const keepTime = isSameDay || !completedSet.has('combined_room_time');
  const keepJoins = isSameDay || !completedSet.has('unique_room_joins');
  const keepHostGift = isSameDay || !completedSet.has('host_daily_gift');
  const keepChests = isSameDay || !completedSet.has('chest_box_open');

  return {
    dateKey: todayKey,
    dailyGiftDiamonds: keepGifts
      ? Math.max(0, Math.floor(Number(rawStats.dailyGiftDiamonds) || 0))
      : 0,
    contributors: keepGifts ? normalizedContributors : [],
    uniqueJoinUserIds: keepJoins ? normalizedJoinIds : [],
    combinedActiveMinutes: keepTime
      ? Math.max(0, Math.floor(Number(rawStats.combinedActiveMinutes) || 0))
      : 0,
    hostDailyGiftDiamonds: keepHostGift
      ? Math.max(0, Math.floor(Number(rawStats.hostDailyGiftDiamonds) || 0))
      : 0,
    chestsOpenedToday: keepChests
      ? Math.max(0, Math.floor(Number(rawStats.chestsOpenedToday) || 0))
      : 0,
    completedTaskIds: isSameDay ? completedTaskIdsRaw : [],
    updatedAtMs: Number(rawStats.updatedAtMs) || Date.now(),
  };
}

export interface EvaluatedRoomTask extends RoomDailyTaskDefinition {
  currentValue: number;
  progressPercent: number;
  isCompleted: boolean;
}

export interface EvaluatedRoomDailySummary {
  difficultyTier: ReturnType<typeof getRoomTaskDifficultyTier>;
  tasks: EvaluatedRoomTask[];
  completedCount: number;
  totalCount: number;
  dailyGiftDiamonds: number;
  contributors: RoomDailyGiftContributor[];
}

export function evaluateRoomDailyTasks(
  roomLevel: number = 0,
  rawStats?: Partial<RoomDailyCycleStats> | null,
  todayKey: string = getTodayDateKey()
): EvaluatedRoomDailySummary {
  const stats = normalizeRoomDailyStats(rawStats, todayKey);
  const difficultyTier = getRoomTaskDifficultyTier(roomLevel);

  const tasks: EvaluatedRoomTask[] = difficultyTier.tasks.map((def) => {
    let currentValue = 0;
    switch (def.id) {
      case 'daily_room_gifts':
        currentValue = stats.dailyGiftDiamonds;
        break;
      case 'combined_room_time':
        currentValue = stats.combinedActiveMinutes;
        break;
      case 'unique_room_joins':
        currentValue = stats.uniqueJoinUserIds.length;
        break;
      case 'host_daily_gift':
        currentValue = stats.hostDailyGiftDiamonds;
        break;
      case 'chest_box_open':
        currentValue = stats.chestsOpenedToday;
        break;
    }

    const isCompleted =
      stats.completedTaskIds.includes(def.id) || currentValue >= def.target;
    const progressPercent = Math.min(
      100,
      Math.max(0, Math.round((currentValue / Math.max(1, def.target)) * 100))
    );

    return {
      ...def,
      currentValue,
      progressPercent,
      isCompleted,
    };
  });

  const completedCount = tasks.filter((t) => t.isCompleted).length;

  return {
    difficultyTier,
    tasks,
    completedCount,
    totalCount: tasks.length,
    dailyGiftDiamonds: stats.dailyGiftDiamonds,
    contributors: stats.contributors,
  };
}

export interface RoomLevelMutationResult {
  roomPoints: number;
  roomLevel: number;
  prevLevel: number;
  leveledUp: boolean;
  seatCapacity: number;
  prevSeatCapacity: number;
  seatsUnlocked: boolean;
  newlyCompletedTasks: RoomDailyTaskDefinition[];
  pointsAdded: number;
  dailyRoomStats: RoomDailyCycleStats;
}

interface RoomMutationOptions {
  addPoints?: number;
  giftEvent?: {
    diamonds: number;
    sender: {
      userId: string;
      uniqueId: string;
      name: string;
      avatar: string;
      vipLevel: number;
    };
    isHostSender: boolean;
  };
  uniqueJoinUserId?: string;
  addActiveMinutes?: number;
  chestsOpenedDelta?: number;
  isOfficialChatroom?: boolean;
  isOfficialOffice?: boolean;
}

function getEffectiveRoomPointsFromDoc(data: Record<string, any> | undefined): number {
  return getSafeRoomPoints(data);
}

function compactAvatarForContributor(avatar?: string): string {
  if (!avatar || typeof avatar !== 'string') return '';
  if (avatar.length > 16000) return '';
  return avatar;
}

/**
 * Atomically mutates cumulative `roomPoints`, recalculates `roomLevel` (0–20) & dynamic seat capacity (8/10/16/20),
 * updates 24h `dailyRoomStats` (auto-resetting on date rollover without touching cumulative points),
 * and awards completion points for any newly completed tasks in the 0/5 daily tracker.
 */
export async function mutateRoomProgressAndDailyStats(
  roomId: string,
  options: RoomMutationOptions
): Promise<RoomLevelMutationResult | null> {
  if (!roomId) return null;
  const todayKey = getTodayDateKey();
  const roomRef = doc(db, 'rooms', roomId);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return null;

      const data = snap.data() as Record<string, any>;
      const prevPoints = getEffectiveRoomPointsFromDoc(data);
      const prevProgress = calculateRoomLevelProgress(prevPoints);
      const storedPrevLevel = clampRoomLevel(Number(data.level ?? data.roomLevel ?? 0) || 0);
      const prevLevel = Math.max(storedPrevLevel, prevProgress.currentLevel);

      const stats = normalizeRoomDailyStats(data.dailyRoomStats, todayKey);
      // STRICT TASK-ONLY ROOM XP: roomPoints & roomLevel ONLY increase when a room task is completed.
      // Unfinished task progress carries over into the next day instead of resetting to 0.
      let pointsDelta = 0;
      const fieldsOutOfSync =
        Number(data.roomPoints) !== prevPoints ||
        Number(data.exp) !== prevPoints ||
        Number(data.nextLevelExp) !== prevProgress.nextLevelPoints;
      let dailyStatsChanged = data.dailyRoomStats?.dateKey !== todayKey || fieldsOutOfSync;

      // 1. Gift event: tracks 24h room gift diamonds, contributor leaderboard, & host gift progress toward daily tasks
      //    (does NOT directly add raw gift diamonds to roomPoints)
      if (options.giftEvent && options.giftEvent.diamonds > 0) {
        const diamonds = Math.floor(options.giftEvent.diamonds);
        stats.dailyGiftDiamonds += diamonds;
        if (options.giftEvent.isHostSender) {
          stats.hostDailyGiftDiamonds += diamonds;
        }

        const sender = options.giftEvent.sender;
        if (sender.userId) {
          const nextContributors = [...stats.contributors];
          const existingIdx = nextContributors.findIndex((c) => c.userId === sender.userId);
          const safeAvatar = compactAvatarForContributor(sender.avatar);

          if (existingIdx >= 0) {
            const prevEntry = nextContributors[existingIdx];
            nextContributors[existingIdx] = {
              userId: sender.userId,
              uniqueId: sender.uniqueId || prevEntry.uniqueId || '',
              name: sender.name || prevEntry.name || 'Chatzo User',
              avatar: safeAvatar || prevEntry.avatar || '',
              vipLevel: Math.max(prevEntry.vipLevel || 0, Math.floor(sender.vipLevel || 0)),
              diamondsGifted: prevEntry.diamondsGifted + diamonds,
              lastGiftAtMs: Date.now(),
            };
          } else {
            nextContributors.push({
              userId: sender.userId,
              uniqueId: sender.uniqueId || '',
              name: sender.name || 'Chatzo User',
              avatar: safeAvatar,
              vipLevel: Math.max(0, Math.floor(sender.vipLevel || 0)),
              diamondsGifted: diamonds,
              lastGiftAtMs: Date.now(),
            });
          }

          nextContributors.sort((a, b) => b.diamondsGifted - a.diamondsGifted);
          stats.contributors = nextContributors.slice(0, MAX_DAILY_CONTRIBUTORS);
        }
        dailyStatsChanged = true;
      }

      // 2. Unique room join (deduplicated per userId per 24h cycle)
      if (options.uniqueJoinUserId && !options.uniqueJoinUserId.startsWith('u-')) {
        if (!stats.uniqueJoinUserIds.includes(options.uniqueJoinUserId)) {
          stats.uniqueJoinUserIds = [
            ...stats.uniqueJoinUserIds,
            options.uniqueJoinUserId,
          ].slice(0, MAX_UNIQUE_JOIN_IDS);
          dailyStatsChanged = true;
        }
      }

      // 3. Combined multi-user room time (+1 minute per active user heartbeat toward daily task)
      if (options.addActiveMinutes && options.addActiveMinutes > 0) {
        stats.combinedActiveMinutes += Math.floor(options.addActiveMinutes);
        dailyStatsChanged = true;
      }

      // 4. Treasure Chest Box Opened: increments daily chest task progress only (XP awarded once when task completes below)
      const tierAtStart = getRoomTaskDifficultyTier(prevLevel);
      if (options.chestsOpenedDelta && options.chestsOpenedDelta > 0) {
        const openedCount = Math.floor(options.chestsOpenedDelta);
        stats.chestsOpenedToday += openedCount;
        dailyStatsChanged = true;
      }

      // 5. Evaluate all 5 daily tasks against current difficulty tier & award XP ONLY on newly completed tasks
      const newlyCompletedTasks: RoomDailyTaskDefinition[] = [];
      const taskCurrentMap: Record<RoomDailyTaskId, number> = {
        daily_room_gifts: stats.dailyGiftDiamonds,
        combined_room_time: stats.combinedActiveMinutes,
        unique_room_joins: stats.uniqueJoinUserIds.length,
        host_daily_gift: stats.hostDailyGiftDiamonds,
        chest_box_open: stats.chestsOpenedToday,
      };

      for (const taskDef of tierAtStart.tasks) {
        const alreadyDone = stats.completedTaskIds.includes(taskDef.id);
        const currentVal = taskCurrentMap[taskDef.id] ?? 0;
        if (!alreadyDone && currentVal >= taskDef.target) {
          stats.completedTaskIds = [...stats.completedTaskIds, taskDef.id];
          pointsDelta += taskDef.rewardPoints;
          newlyCompletedTasks.push(taskDef);
          dailyStatsChanged = true;
        }
      }

      // If nothing actually changed (e.g., returning user already in uniqueJoinUserIds), skip write to save quota!
      if (!dailyStatsChanged && pointsDelta <= 0) {
        return {
          roomPoints: prevPoints,
          roomLevel: prevLevel,
          prevLevel,
          leveledUp: false,
          seatCapacity: prevProgress.seatCapacity,
          prevSeatCapacity: prevProgress.seatCapacity,
          seatsUnlocked: false,
          newlyCompletedTasks: [],
          pointsAdded: 0,
          dailyRoomStats: stats,
        };
      }

      stats.updatedAtMs = Date.now();
      const nextPoints = Math.max(prevPoints, prevPoints + Math.max(0, pointsDelta));
      const nextProgress = calculateRoomLevelProgress(nextPoints);
      const nextLevel = Math.max(prevLevel, nextProgress.currentLevel);

      const isOfficialChatroom = Boolean(options.isOfficialChatroom || data.isOfficialChatroom || roomId === 'chatzo_official_room');
      const isOfficialOffice = !isOfficialChatroom && Boolean(options.isOfficialOffice || data.isOfficialOffice);

      const prevSeatCapacity = isOfficialChatroom
        ? 20
        : isOfficialOffice
        ? 10
        : prevProgress.seatCapacity;
      const nextSeatCapacity = isOfficialChatroom
        ? 20
        : isOfficialOffice
        ? 10
        : nextProgress.seatCapacity;

      const updatePayload: Record<string, any> = {
        roomPoints: nextPoints,
        roomLevel: nextLevel,
        exp: nextPoints,
        level: nextLevel,
        nextLevelExp: nextProgress.nextLevelPoints,
        seatCapacity: nextSeatCapacity,
        roomLevelResetV1: true,
        dailyRoomStats: stats,
        updatedAt: serverTimestamp(),
      };

      // Dynamically expand mic seats array in Firestore whenever a new seat milestone (10, 16, 20) unlocks
      const existingSeats = Array.isArray(data.seats) ? [...data.seats] : [];
      if (existingSeats.length < nextSeatCapacity) {
        while (existingSeats.length < nextSeatCapacity) {
          existingSeats.push({
            index: existingSeats.length,
            user: null,
            isMuted: false,
            isLocked: false,
            charisma: 0,
            charismaContributors: [],
          });
        }
        updatePayload.seats = existingSeats;
      }

      tx.set(roomRef, updatePayload, { merge: true });

      return {
        roomPoints: nextPoints,
        roomLevel: nextLevel,
        prevLevel,
        leveledUp: nextLevel > prevLevel,
        seatCapacity: nextSeatCapacity,
        prevSeatCapacity,
        seatsUnlocked: nextSeatCapacity > prevSeatCapacity,
        newlyCompletedTasks,
        pointsAdded: pointsDelta,
        dailyRoomStats: stats,
      };
    });
  } catch (err: any) {
    console.warn('[roomLevelService] mutation notice:', err?.message || err);
    return null;
  }
}

export async function recordRoomUniqueJoin(
  roomId: string,
  userId: string
): Promise<RoomLevelMutationResult | null> {
  if (!roomId || !userId || userId.startsWith('u-')) return null;
  return mutateRoomProgressAndDailyStats(roomId, {
    uniqueJoinUserId: userId,
  });
}

export async function recordRoomActiveMinute(
  roomId: string
): Promise<RoomLevelMutationResult | null> {
  if (!roomId) return null;
  return mutateRoomProgressAndDailyStats(roomId, {
    addActiveMinutes: 1,
  });
}

export async function recordRoomChestOpened(
  roomId: string,
  openedCount: number = 1
): Promise<RoomLevelMutationResult | null> {
  if (!roomId || openedCount <= 0) return null;
  return mutateRoomProgressAndDailyStats(roomId, {
    chestsOpenedDelta: openedCount,
  });
}
