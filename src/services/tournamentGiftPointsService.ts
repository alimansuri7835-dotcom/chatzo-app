import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';

const TOURNAMENT_TEAMS_COLLECTION = 'tournament_teams';
const ALL_INDIA_TOURNAMENT_CONFIG_REF = doc(db, 'official_content', 'all_india_tournament');
const DEFAULT_SEASON_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

export interface AllIndiaTournamentSeasonConfig {
  id: string;
  title: string;
  seasonNumber: number;
  isLive: boolean;
  startTimeMs: number;
  endTimeMs: number;
  diamondsPerPoint: number;
  pointsPerDiamond: number;
  ratioVersion?: number;
  prizePoolLabel: string;
  startedBy?: string;
  updatedAtMs: number;
}

export function calculateTournamentPointsFromDiamonds(
  diamondAmount: number,
  diamondsPerPoint: number = 10
): number {
  const cleanDiamonds = Math.max(0, Math.floor(Number(diamondAmount) || 0));
  const cleanRatio = Math.max(1, Math.floor(Number(diamondsPerPoint) || 10));
  return Math.floor(cleanDiamonds / cleanRatio);
}

export const createDefaultAllIndiaTournamentSeason = (
  nowMs: number = Date.now()
): AllIndiaTournamentSeasonConfig => ({
  id: 'all_india_tournament',
  title: 'All-India Tournament • Season 4',
  seasonNumber: 4,
  isLive: true,
  startTimeMs: nowMs,
  endTimeMs: nowMs + DEFAULT_SEASON_DURATION_MS,
  diamondsPerPoint: 10,
  pointsPerDiamond: 0.1,
  ratioVersion: 2,
  prizePoolLabel: '₹60,000 + Royal Frames',
  startedBy: 'system',
  updatedAtMs: nowMs,
});

export const DEFAULT_ALL_INDIA_TOURNAMENT_SEASON: AllIndiaTournamentSeasonConfig =
  createDefaultAllIndiaTournamentSeason(1765800000000);

let cachedSeasonConfig: AllIndiaTournamentSeasonConfig | null = null;

function normalizeSeasonConfig(
  raw: Record<string, any> | null | undefined,
  fallbackNowMs: number = Date.now()
): AllIndiaTournamentSeasonConfig {
  const d = raw || {};
  const seasonNumber = Math.max(1, Math.floor(Number(d.seasonNumber ?? 4)));
  const startTimeMs = Number(d.startTimeMs) > 0 ? Number(d.startTimeMs) : fallbackNowMs;
  const endTimeMs =
    Number(d.endTimeMs) > startTimeMs
      ? Number(d.endTimeMs)
      : startTimeMs + DEFAULT_SEASON_DURATION_MS;
  const isLive = typeof d.isLive === 'boolean' ? d.isLive : true;
  const hasV2Ratio = Number(d.ratioVersion || 0) >= 2;
  const diamondsPerPoint = hasV2Ratio
    ? Math.max(1, Math.floor(Number(d.diamondsPerPoint ?? 10)))
    : 10;
  const pointsPerDiamond = Number((1 / diamondsPerPoint).toFixed(4));
  return {
    id: 'all_india_tournament',
    title: String(d.title || `All-India Tournament • Season ${seasonNumber}`),
    seasonNumber,
    isLive,
    startTimeMs,
    endTimeMs,
    diamondsPerPoint,
    pointsPerDiamond,
    ratioVersion: 2,
    prizePoolLabel: String(d.prizePoolLabel || '₹60,000 + Royal Frames'),
    startedBy: d.startedBy ? String(d.startedBy) : 'system',
    updatedAtMs: Number(d.updatedAtMs) > 0 ? Number(d.updatedAtMs) : fallbackNowMs,
  };
}

export async function ensureLiveAllIndiaTournamentConfig(): Promise<AllIndiaTournamentSeasonConfig> {
  const nowMs = Date.now();
  try {
    const snap = await getDoc(ALL_INDIA_TOURNAMENT_CONFIG_REF);
    if (!snap.exists()) {
      const initial = createDefaultAllIndiaTournamentSeason(nowMs);
      await setDoc(ALL_INDIA_TOURNAMENT_CONFIG_REF, {
        ...initial,
        updatedAt: serverTimestamp(),
      });
      cachedSeasonConfig = initial;
      return initial;
    }
    const rawData = snap.data() as Record<string, any>;
    const normalized = normalizeSeasonConfig(rawData, nowMs);
    const needsRatioMigration = Number(rawData?.ratioVersion || 0) < 2;
    const isExpiredWhileLive = normalized.isLive && normalized.endTimeMs <= nowMs;

    if (needsRatioMigration || isExpiredWhileLive) {
      const renewed: AllIndiaTournamentSeasonConfig = {
        ...normalized,
        ...(isExpiredWhileLive
          ? {
              startTimeMs: nowMs,
              endTimeMs: nowMs + DEFAULT_SEASON_DURATION_MS,
            }
          : {}),
        diamondsPerPoint: 10,
        pointsPerDiamond: 0.1,
        ratioVersion: 2,
        updatedAtMs: nowMs,
      };
      await setDoc(
        ALL_INDIA_TOURNAMENT_CONFIG_REF,
        { ...renewed, updatedAt: serverTimestamp() },
        { merge: true }
      );
      cachedSeasonConfig = renewed;
      return renewed;
    }
    cachedSeasonConfig = normalized;
    return normalized;
  } catch (err) {
    console.warn('[Tournament] ensureLiveAllIndiaTournamentConfig fallback:', err);
    const fallback = cachedSeasonConfig || createDefaultAllIndiaTournamentSeason(nowMs);
    cachedSeasonConfig = fallback;
    return fallback;
  }
}

export function subscribeAllIndiaTournamentConfig(
  onChange: (config: AllIndiaTournamentSeasonConfig) => void
): () => void {
  return onSnapshot(
    ALL_INDIA_TOURNAMENT_CONFIG_REF,
    (snap) => {
      if (!snap.exists()) {
        const fallback = cachedSeasonConfig || createDefaultAllIndiaTournamentSeason();
        cachedSeasonConfig = fallback;
        onChange(fallback);
        return;
      }
      const normalized = normalizeSeasonConfig(snap.data() as Record<string, any>);
      cachedSeasonConfig = normalized;
      onChange(normalized);
    },
    (err) => {
      console.warn('[Tournament] Live season config snapshot error:', err);
    }
  );
}

export async function setAllIndiaTournamentLiveState(
  updates: Partial<AllIndiaTournamentSeasonConfig> & { restartCountdown?: boolean }
): Promise<AllIndiaTournamentSeasonConfig> {
  const nowMs = Date.now();
  const current = cachedSeasonConfig || (await ensureLiveAllIndiaTournamentConfig());
  const nextSeasonNum =
    typeof updates.seasonNumber === 'number' && updates.seasonNumber >= 1
      ? Math.floor(updates.seasonNumber)
      : current.seasonNumber;
  const shouldRestartTimer =
    Boolean(updates.restartCountdown) ||
    (updates.isLive === true && current.endTimeMs <= nowMs);
  const nextStart = shouldRestartTimer
    ? nowMs
    : Number(updates.startTimeMs || current.startTimeMs || nowMs);
  const nextEnd = shouldRestartTimer
    ? nowMs + DEFAULT_SEASON_DURATION_MS
    : Number(updates.endTimeMs || current.endTimeMs || nextStart + DEFAULT_SEASON_DURATION_MS);
  const nextDiamondsPerPoint = Math.max(
    1,
    Math.floor(Number(updates.diamondsPerPoint ?? current.diamondsPerPoint ?? 10))
  );

  const nextConfig: AllIndiaTournamentSeasonConfig = {
    id: 'all_india_tournament',
    title: updates.title || `All-India Tournament • Season ${nextSeasonNum}`,
    seasonNumber: nextSeasonNum,
    isLive: typeof updates.isLive === 'boolean' ? updates.isLive : current.isLive,
    startTimeMs: nextStart,
    endTimeMs: nextEnd,
    diamondsPerPoint: nextDiamondsPerPoint,
    pointsPerDiamond: Number((1 / nextDiamondsPerPoint).toFixed(4)),
    ratioVersion: 2,
    prizePoolLabel: updates.prizePoolLabel || current.prizePoolLabel,
    startedBy: updates.startedBy || current.startedBy || '78350001',
    updatedAtMs: nowMs,
  };

  await setDoc(
    ALL_INDIA_TOURNAMENT_CONFIG_REF,
    {
      ...nextConfig,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  cachedSeasonConfig = nextConfig;
  return nextConfig;
}

export interface KnownTournamentTeamHint {
  id: string;
  ownerId?: string;
  status?: string;
  members?: Array<{ userId: string }>;
}

export interface AwardTournamentGiftPointsParams {
  roomId?: string;
  senderId: string;
  receiverId: string;
  diamondAmount: number;
  senderTeamIdHint?: string;
  receiverTeamIdHint?: string;
  knownTeams?: KnownTournamentTeamHint[];
}

export interface AwardTournamentGiftPointsResult {
  pointsAwarded: number;
  senderTeamId: string | null;
  senderCredited: boolean;
  senderPersonalCredited: boolean;
  receiverTeamId: string | null;
  receiverCredited: boolean;
}

function isValidUid(uid?: string | null): boolean {
  const clean = String(uid || '').trim();
  if (!clean) return false;
  if (clean.startsWith('u-') || clean.startsWith('master-') || clean === 'host-id') return false;
  return true;
}

function isApprovedActiveTeamData(data: Record<string, any> | null | undefined): boolean {
  if (!data || !data.name) return false;
  const status = String(data.status || 'approved').toLowerCase().trim();
  return status !== 'pending' && status !== 'rejected';
}

function isUserActiveInTeamData(data: Record<string, any>, uid: string): boolean {
  if (String(data.ownerId || '') === uid) return true;
  if (Array.isArray(data.members)) {
    return data.members.some((m: any) => m && String(m.userId || '') === uid);
  }
  return false;
}

async function resolveRealUserUid(uidOrUniqueId?: string | null): Promise<string> {
  const clean = String(uidOrUniqueId || '').trim();
  if (!isValidUid(clean)) return '';
  if (/^\d{6,12}$/.test(clean)) {
    try {
      const directSnap = await getDoc(doc(db, 'users', clean));
      if (directSnap.exists()) return directSnap.id;
      const byUnique = await getDocs(
        query(collection(db, 'users'), where('uniqueId', '==', clean), limit(1))
      );
      if (!byUnique.empty) return byUnique.docs[0].id;
    } catch {
      return clean;
    }
  }
  return clean;
}

async function resolveActiveTeamIdForUser(
  uid: string,
  teamIdHint?: string,
  knownTeams?: KnownTournamentTeamHint[]
): Promise<string | null> {
  if (!isValidUid(uid)) return null;

  // 1. Fast path: check live in-memory teams snapshot (already filtered to approved/active teams)
  if (Array.isArray(knownTeams) && knownTeams.length > 0) {
    const matched = knownTeams.find((t) => {
      if (!t || !t.id) return false;
      const status = String(t.status || 'approved').toLowerCase().trim();
      if (status === 'pending' || status === 'rejected') return false;
      return (
        t.ownerId === uid ||
        (Array.isArray(t.members) && t.members.some((m) => m && m.userId === uid))
      );
    });
    if (matched) return matched.id;
  }

  // 2. Hint from caller or user's Firestore profile document
  const cleanHint = String(teamIdHint || '').trim();
  if (cleanHint) {
    return cleanHint;
  }

  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      const userData = userSnap.data() as Record<string, any>;
      const profileTeamId = String(userData?.teamId || '').trim();
      if (profileTeamId) {
        return profileTeamId;
      }
    }
  } catch (err) {
    console.warn('[TournamentPoints] Failed reading user profile for team lookup:', err);
  }

  // 3. Fallback scan if live knownTeams cache was empty
  if (!knownTeams || knownTeams.length === 0) {
    try {
      const teamsSnap = await getDocs(query(collection(db, TOURNAMENT_TEAMS_COLLECTION), limit(50)));
      for (const teamDoc of teamsSnap.docs) {
        const d = teamDoc.data() as Record<string, any>;
        if (!isApprovedActiveTeamData(d)) continue;
        if (isUserActiveInTeamData(d, uid)) {
          return teamDoc.id;
        }
      }
    } catch (err) {
      console.warn('[TournamentPoints] Fallback team scan failed:', err);
    }
  }

  return null;
}

export async function creditUserPersonalTournamentPointsAtomic(
  uid: string,
  pointsToAdd: number
): Promise<boolean> {
  const cleanUid = String(uid || '').trim();
  const points = Math.max(0, Math.floor(Number(pointsToAdd) || 0));
  if (!isValidUid(cleanUid) || points <= 0) return false;

  try {
    await setDoc(
      doc(db, 'users', cleanUid),
      {
        tournamentPoints: increment(points),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch (err) {
    console.warn('[TournamentPoints] Failed incrementing personal tournamentPoints:', {
      uid: cleanUid,
      points,
      err,
    });
    return false;
  }
}

/**
 * Atomically increments both the member's contributedPoints/tournamentPoints
 * inside the team AND the team's totalPoints/totalTournamentPoints by `pointsToAdd`.
 * Uses Firebase atomic `increment()` inside a Firestore transaction so concurrent
 * gifts never drop points and departed members' points remain permanently preserved.
 */
export async function creditTournamentTeamPointsAtomic(
  teamId: string,
  memberUid: string,
  pointsToAdd: number
): Promise<boolean> {
  const cleanTeamId = String(teamId || '').trim();
  const cleanMemberUid = String(memberUid || '').trim();
  const points = Math.max(0, Math.floor(Number(pointsToAdd) || 0));
  if (!cleanTeamId || !isValidUid(cleanMemberUid) || points <= 0) {
    return false;
  }

  const teamRef = doc(db, TOURNAMENT_TEAMS_COLLECTION, cleanTeamId);
  let credited = false;

  try {
    credited = await runTransaction(db, async (tx) => {
      const teamSnap = await tx.get(teamRef);
      if (!teamSnap.exists()) return false;

      const data = teamSnap.data() as Record<string, any>;
      if (!isApprovedActiveTeamData(data)) return false;
      if (!isUserActiveInTeamData(data, cleanMemberUid)) return false;

      const existingMembers: any[] = Array.isArray(data.members) ? data.members : [];
      const memberContribsMap =
        data.memberContributions && typeof data.memberContributions === 'object'
          ? (data.memberContributions as Record<string, number>)
          : {};

      const memberIdx = existingMembers.findIndex(
        (m) => m && String(m.userId || '') === cleanMemberUid
      );

      const prevMemberPoints = Math.max(
        0,
        Math.floor(
          Math.max(
            memberIdx >= 0 ? Number(existingMembers[memberIdx]?.contributedPoints ?? 0) : 0,
            memberIdx >= 0 ? Number(existingMembers[memberIdx]?.tournamentPoints ?? 0) : 0,
            Number(memberContribsMap[cleanMemberUid] ?? 0)
          )
        )
      );
      const nextMemberPoints = prevMemberPoints + points;

      const updatedMembers =
        memberIdx >= 0
          ? existingMembers.map((m, idx) =>
              idx === memberIdx
                ? {
                    ...m,
                    tournamentPoints: nextMemberPoints,
                    contributedPoints: nextMemberPoints,
                  }
                : m
            )
          : existingMembers;

      const prevTotalTournamentPoints = Math.max(
        0,
        Math.floor(Number(data.totalTournamentPoints ?? 0))
      );
      const hasTotalPointsField =
        typeof data.totalPoints === 'number' && Number.isFinite(data.totalPoints);
      const hasSafeUidKey = /^[a-zA-Z0-9_-]{1,128}$/.test(cleanMemberUid);
      const hasMemberContribKey =
        hasSafeUidKey &&
        typeof memberContribsMap[cleanMemberUid] === 'number' &&
        Number.isFinite(memberContribsMap[cleanMemberUid]);

      const updatePayload: Record<string, any> = {
        totalTournamentPoints: increment(points),
        totalPoints: hasTotalPointsField
          ? increment(points)
          : prevTotalTournamentPoints + points,
        members: updatedMembers,
        updatedAtMs: Date.now(),
      };

      if (hasSafeUidKey) {
        updatePayload[`memberContributions.${cleanMemberUid}`] = hasMemberContribKey
          ? increment(points)
          : nextMemberPoints;
      }

      tx.update(teamRef, updatePayload);
      return true;
    });
  } catch (err) {
    console.warn('[TournamentPoints] Atomic team points update failed:', {
      teamId: cleanTeamId,
      memberUid: cleanMemberUid,
      points,
      err,
    });
    return false;
  }

  if (credited) {
    await creditUserPersonalTournamentPointsAtomic(cleanMemberUid, points);
  }

  return credited;
}

/**
 * Automatic Voice Chatroom Gift -> All-India Tournament Points bridge (10 Diamonds = +1 Point).
 * - Sender Check: ALWAYS credits sender's personal `tournamentPoints` even if solo/without a team,
 *   and if sender is in an approved/active Tournament Team, atomically credits team + member totals too.
 * - Receiver Check: If receiver is in an approved/active Tournament Team AND not in the exact same
 *   team as the sender (prevents double-counting intra-team / self gifts), credit receiver's team & contributedPoints.
 */
export async function awardTournamentPointsForChatroomGift(
  params: AwardTournamentGiftPointsParams
): Promise<AwardTournamentGiftPointsResult> {
  const cleanRoomId = String(params.roomId || '').trim();
  const baseAmount = Math.max(0, Math.floor(Number(params.diamondAmount) || 0));

  if (!cleanRoomId || baseAmount <= 0) {
    return {
      pointsAwarded: 0,
      senderTeamId: null,
      senderCredited: false,
      senderPersonalCredited: false,
      receiverTeamId: null,
      receiverCredited: false,
    };
  }

  const seasonConfig = cachedSeasonConfig || (await ensureLiveAllIndiaTournamentConfig());
  if (!seasonConfig.isLive) {
    return {
      pointsAwarded: 0,
      senderTeamId: null,
      senderCredited: false,
      senderPersonalCredited: false,
      receiverTeamId: null,
      receiverCredited: false,
    };
  }

  const points = calculateTournamentPointsFromDiamonds(
    baseAmount,
    seasonConfig.diamondsPerPoint
  );

  const [senderId, receiverId] = await Promise.all([
    resolveRealUserUid(params.senderId),
    resolveRealUserUid(params.receiverId),
  ]);

  if (!senderId || points <= 0) {
    return {
      pointsAwarded: 0,
      senderTeamId: null,
      senderCredited: false,
      senderPersonalCredited: false,
      receiverTeamId: null,
      receiverCredited: false,
    };
  }

  const [senderTeamId, receiverTeamId] = await Promise.all([
    resolveActiveTeamIdForUser(senderId, params.senderTeamIdHint, params.knownTeams),
    receiverId && receiverId !== senderId
      ? resolveActiveTeamIdForUser(receiverId, params.receiverTeamIdHint, params.knownTeams)
      : Promise.resolve(null),
  ]);

  let senderCredited = false;
  let senderPersonalCredited = false;
  let receiverCredited = false;

  // 1. Sender Team + Personal Check (always credit personal points even if solo/no team!)
  if (senderTeamId) {
    senderCredited = await creditTournamentTeamPointsAtomic(senderTeamId, senderId, points);
    senderPersonalCredited = senderCredited;
  }

  if (!senderCredited) {
    senderPersonalCredited = await creditUserPersonalTournamentPointsAtomic(senderId, points);
  }

  // 2. Receiver Team Check (skip if receiver is in the exact same team already credited by sender)
  const isSameCreditedTeam = Boolean(
    senderCredited && senderTeamId && receiverTeamId === senderTeamId
  );
  if (receiverTeamId && receiverId && receiverId !== senderId && !isSameCreditedTeam) {
    receiverCredited = await creditTournamentTeamPointsAtomic(receiverTeamId, receiverId, points);
  }

  return {
    pointsAwarded: points,
    senderTeamId: senderCredited ? senderTeamId : null,
    senderCredited,
    senderPersonalCredited,
    receiverTeamId: receiverCredited ? receiverTeamId : null,
    receiverCredited,
  };
}

