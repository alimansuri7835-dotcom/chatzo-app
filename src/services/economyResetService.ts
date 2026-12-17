import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getRoomNextLevelExp } from '../config/roomLevels';

export const ECONOMY_RESET_SENTINEL_ID = 'economy_reset_v1';

/**
 * Builds the exact Firestore patch to reset a user's VIP level to 0
 * WITHOUT ever modifying or touching their existing `diamonds` balance.
 */
export function buildUserVipResetPatch(): Record<string, any> {
  return {
    vipLevel: 0,
    level: 0,
    chatzoLevel: 0,
    vipTitle: 'Member',
    vipTier: 'none',
    vipBadgeUrl: '',
    totalRechargeDiamonds: 0,
    vipRechargeExp: 0,
    totalRechargeInr: 0,
    totalVipSpendInr: 0,
    totalExp: 0,
    exp: 0,
    nextLevelExp: 15000,
    economyResetV1: true,
    updatedAt: serverTimestamp(),
  };
}

/**
 * Builds the exact Firestore patch to reset a chatroom's level to 0
 * (only gifting inside the chatroom will increase its level going forward).
 */
export function buildRoomLevelResetPatch(existingRoomData?: Record<string, any> | null): Record<string, any> {
  const patch: Record<string, any> = {
    level: 0,
    roomLevel: 0,
    exp: 0,
    roomPoints: 0,
    nextLevelExp: getRoomNextLevelExp(0),
    roomLevelResetV1: true,
    updatedAt: serverTimestamp(),
  };

  if (existingRoomData?.host && typeof existingRoomData.host === 'object') {
    patch.host = {
      ...existingRoomData.host,
      vipLevel: 0,
      level: 0,
      chatzoLevel: 0,
      vipTier: 'none',
    };
  }

  return patch;
}

const patchedRoomIdsThisSession = new Set<string>();
const patchedUserIdsThisSession = new Set<string>();

/**
 * Self-healing one-time VIP reset for a single user document if `economyResetV1 !== true`.
 * Strictly preserves existing `diamonds` balance.
 */
export function ensureSingleUserVipResetV1(
  uid: string,
  rawData?: Record<string, any> | null
): boolean {
  if (!uid || uid.startsWith('u-') || !rawData) return false;
  if (rawData.economyResetV1 === true) return false;
  if (patchedUserIdsThisSession.has(uid)) return true;

  patchedUserIdsThisSession.add(uid);
  setDoc(doc(db, 'users', uid), buildUserVipResetPatch(), { merge: true }).catch((err) => {
    patchedUserIdsThisSession.delete(uid);
    console.warn('[economyResetV1] single user reset notice:', err?.message || err);
  });
  return true;
}

/**
 * Self-healing one-time room level reset for a single chatroom document if `roomLevelResetV1 !== true`.
 */
export function ensureSingleRoomLevelResetV1(
  roomId: string,
  rawData?: Record<string, any> | null
): boolean {
  if (!roomId || !rawData) return false;
  if (rawData.roomLevelResetV1 === true) return false;
  if (patchedRoomIdsThisSession.has(roomId)) return true;

  patchedRoomIdsThisSession.add(roomId);
  setDoc(doc(db, 'rooms', roomId), buildRoomLevelResetPatch(rawData), { merge: true }).catch(
    (err) => {
      patchedRoomIdsThisSession.delete(roomId);
      console.warn('[economyResetV1] single room reset notice:', err?.message || err);
    }
  );
  return true;
}

let globalMigrationStarted = false;

/**
 * Idempotent one-time global migration triggered automatically once on app load (and safe to re-verify).
 * - Resets ALL existing users' VIP Level & VIP recharge progress to 0 while strictly keeping
 *   every existing user's `diamonds` balance untouched.
 * - Resets ALL existing chatrooms' levels & EXP to 0 (including Chatzo Official Chatroom).
 * - Marks `system_counters/economy_reset_v1` so future real-money recharges & room gifts are never overwritten.
 */
export async function runGlobalEconomyResetV1(): Promise<{
  skipped: boolean;
  usersReset: number;
  roomsReset: number;
}> {
  if (globalMigrationStarted) {
    return { skipped: true, usersReset: 0, roomsReset: 0 };
  }
  globalMigrationStarted = true;

  try {
    const sentinelRef = doc(db, 'system_counters', ECONOMY_RESET_SENTINEL_ID);
    const sentinelSnap = await getDoc(sentinelRef);
    if (sentinelSnap.exists() && sentinelSnap.data()?.completed === true) {
      return { skipped: true, usersReset: 0, roomsReset: 0 };
    }

    let usersReset = 0;
    let roomsReset = 0;

    // 1. Reset VIP level to 0 on all existing user docs (NEVER touch `diamonds`)
    const usersSnap = await getDocs(query(collection(db, 'users'), limit(500)));
    const userDocsToReset = usersSnap.docs.filter((d) => d.data()?.economyResetV1 !== true);

    for (let i = 0; i < userDocsToReset.length; i += 350) {
      const chunk = userDocsToReset.slice(i, i + 350);
      const batch = writeBatch(db);
      for (const userDoc of chunk) {
        batch.set(userDoc.ref, buildUserVipResetPatch(), { merge: true });
        patchedUserIdsThisSession.add(userDoc.id);
        usersReset += 1;
      }
      await batch.commit();
    }

    // 2. Reset chatroom level & EXP to 0 on all existing room docs
    const roomsSnap = await getDocs(query(collection(db, 'rooms'), limit(500)));
    const roomDocsToReset = roomsSnap.docs.filter((d) => d.data()?.roomLevelResetV1 !== true);

    for (let i = 0; i < roomDocsToReset.length; i += 350) {
      const chunk = roomDocsToReset.slice(i, i + 350);
      const batch = writeBatch(db);
      for (const roomDoc of chunk) {
        batch.set(roomDoc.ref, buildRoomLevelResetPatch(roomDoc.data()), { merge: true });
        patchedRoomIdsThisSession.add(roomDoc.id);
        roomsReset += 1;
      }
      await batch.commit();
    }

    await setDoc(
      sentinelRef,
      {
        completed: true,
        usersReset,
        roomsReset,
        preservedDiamonds: true,
        completedAtMs: Date.now(),
        completedAt: serverTimestamp(),
      },
      { merge: true }
    );

    return { skipped: false, usersReset, roomsReset };
  } catch (err: any) {
    globalMigrationStarted = false;
    console.warn('[economyResetV1] global migration notice:', err?.message || err);
    return { skipped: false, usersReset: 0, roomsReset: 0 };
  }
}
