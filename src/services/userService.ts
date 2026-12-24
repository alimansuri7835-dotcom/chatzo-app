import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { DEFAULT_AVATAR_DATA_URI } from '../utils/freshPlaceholders';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  collection,
  query,
  where,
  getDocs,
  limit,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  isFirestoreQuotaError,
  FIRESTORE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
} from '../lib/firebase';
import { Capacitor } from '@capacitor/core';
import {
  User,
  OfficialUserRole,
  AdminRolePermissions,
  BackpackInventoryItem,
  ManagedGift,
} from '../types';
import { calculateVipProgress, getUserVipRechargeExp, resolveEffectiveVipFrame } from '../utils/vipHelper';
import { appendReceivedMedal } from '../utils/medalWallHelper';
import { upsertBagInventoryItem } from '../utils/bagFlowHelper';
import {
  resolveValidUserAvatarFrame,
  resolveValidUserEntryEffect,
  evaluateUserInventoryExpiry,
} from '../utils/inventoryHelper';
import {
  getOfficialFrameIdForRole,
  OFFICIAL_ROLE_FRAME_IDS,
  getOfficialEntryIdForRole,
  OFFICIAL_ENTRY_EFFECT_IDS,
} from '../config/officialRoleFrames';
import {
  calculateRoomLevelProgress,
  clampRoomLevel,
  getRoomNextLevelExp,
  getSafeRoomPoints,
} from '../config/roomLevels';
import {
  CHATZO_OFFICIAL_ROOM_ID,
  CHATZO_OFFICIAL_MAIN_ADMIN_ID,
  CHATZO_OFFICIAL_SEAT_COUNT,
  CHATZO_OFFICIAL_ROOM_LEVEL,
  CHATZO_OFFICIAL_AVATAR,
  CHATZO_OFFICIAL_WALLPAPER,
  buildDefaultChatzoOfficialHost,
  buildEmptyOfficialSeats,
  isMainOfficialRoomAdmin,
} from '../config/officialChatroom';

const USERS_COLLECTION = 'users';
const ADMINS_COLLECTION = 'admins';
const ROOMS_COLLECTION = 'rooms';

// Recursively remove undefined fields while preserving null, Dates, arrays, and Firestore FieldValues (e.g. serverTimestamp())
function stripUndefinedDeep<T>(value: T): T {
  if (value === undefined || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== undefined) {
      out[k] = stripUndefinedDeep(v);
    }
  }
  return out as T;
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ROLE_PERMISSION_PRESETS: Record<
  OfficialUserRole,
  {
    label: string;
    badgeText: string;
    isOfficialVerified: boolean;
    permissions: AdminRolePermissions;
  }
> = {
  superadmin: {
    label: 'Super Admin',
    badgeText: 'SUPER ADMIN',
    isOfficialVerified: true,
    permissions: {
      canBypassRoomLock: true,
      canForceMute: true,
      canBanUser: true,
      canReviewAvatars: true,
      canAdjustCoins: true,
    },
  },
  staff_mod: {
    label: 'Operation Staff / Mod',
    badgeText: 'STAFF / MOD',
    isOfficialVerified: true,
    permissions: {
      canBypassRoomLock: true,
      canForceMute: true,
      canBanUser: true,
      canReviewAvatars: true,
      canAdjustCoins: false,
    },
  },
  agency_owner: {
    label: 'Agency Owner',
    badgeText: 'AGENCY OWNER',
    isOfficialVerified: true,
    permissions: {
      canBypassRoomLock: false,
      canForceMute: true,
      canBanUser: false,
      canReviewAvatars: true,
      canAdjustCoins: false,
    },
  },
  official_host: {
    label: 'Official Host',
    badgeText: 'OFFICIAL HOST',
    isOfficialVerified: true,
    permissions: {
      canBypassRoomLock: false,
      canForceMute: true,
      canBanUser: false,
      canReviewAvatars: false,
      canAdjustCoins: false,
    },
  },
  host: {
    label: 'Host (10% Referral)',
    badgeText: 'HOST',
    isOfficialVerified: true,
    permissions: {
      canBypassRoomLock: false,
      canForceMute: true,
      canBanUser: false,
      canReviewAvatars: false,
      canAdjustCoins: false,
    },
  },
  official: {
    label: 'Official (10% Referral)',
    badgeText: 'OFFICIAL',
    isOfficialVerified: true,
    permissions: {
      canBypassRoomLock: false,
      canForceMute: true,
      canBanUser: false,
      canReviewAvatars: true,
      canAdjustCoins: false,
    },
  },
  user: {
    label: 'Regular User',
    badgeText: 'REGULAR USER',
    isOfficialVerified: false,
    permissions: {
      canBypassRoomLock: false,
      canForceMute: false,
      canBanUser: false,
      canReviewAvatars: false,
      canAdjustCoins: false,
    },
  },
};

/**
 * Normalizes any legacy role string to one of the authoritative OfficialUserRoles
 */
export function normalizeOfficialRole(role?: string): OfficialUserRole {
  if (role === 'superadmin' || role === 'chatzo_official_admin') return 'superadmin';
  if (role === 'staff_mod' || role === 'admin') return 'staff_mod';
  if (role === 'agency_owner') return 'agency_owner';
  if (role === 'official_host') return 'official_host';
  if (role === 'host') return 'host';
  if (role === 'official') return 'official';
  return 'user';
}

/**
 * Generates a stable 8-digit numeric Chatzo ID for users (e.g., 78350001 or 7835XXXX).
 */
export function generateUniqueNumericId(uid: string, email?: string): string {
  const cleanEmail = (email || '').toLowerCase().trim();
  if (cleanEmail === 'alimansuri7835@gmail.com') {
    return '78350001';
  }

  let hash = 0;
  const seed = `${uid}_${cleanEmail || uid}`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }

  const suffix = 1000 + (hash % 9000);
  return `7835${suffix}`;
}

/**
 * Allocates a true sequential 8-digit Chatzo ID starting with '7835'
 * (preserving '78350001' for official admin alimansuri7835@gmail.com -> 78350002, 78350003, ...).
 */
export async function allocateSequentialUniqueId(uid: string, email?: string): Promise<string> {
  const cleanEmail = (email || '').toLowerCase().trim();
  if (cleanEmail === 'alimansuri7835@gmail.com') {
    return '78350001';
  }

  const counterRef = doc(db, 'system_counters', 'user_ids');
  const usersRef = collection(db, USERS_COLLECTION);

  // Discover the real highest existing 7835xxxx suffix so counter never resets or collides
  let floorSeq = 5;
  try {
    const existingAllSnap = await withTimeout(getDocs(query(usersRef, limit(200))), 4000);
    existingAllSnap.docs.forEach((d) => {
      const raw = String(d.data()?.uniqueId || '').trim();
      const m = raw.match(/^7835(\d{4})$/);
      if (m) {
        const num = Number(m[1]);
        if (Number.isFinite(num) && num > floorSeq) {
          floorSeq = num;
        }
      }
    });
  } catch {
    // Keep safe minimum floor of 5
  }

  for (let attempt = 0; attempt < 15; attempt++) {
    const candidateId = await withTimeout(
      runTransaction(db, async (tx) => {
        const snap = await tx.get(counterRef);
        const storedSeq = snap.exists() ? Math.max(1, Number(snap.data()?.lastSeq) || 1) : 1;
        const baseSeq = Math.max(storedSeq, floorSeq);
        const nextSeq = baseSeq + 1;
        tx.set(
          counterRef,
          {
            lastSeq: nextSeq,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        return `7835${String(nextSeq).padStart(4, '0')}`;
      }),
      6000
    );

    try {
      const numericCandidate = Number(candidateId);
      const [strSnap, numSnap] = await Promise.all([
        withTimeout(getDocs(query(usersRef, where('uniqueId', '==', candidateId), limit(3))), 4000),
        Number.isSafeInteger(numericCandidate)
          ? withTimeout(
              getDocs(query(usersRef, where('uniqueId', '==', numericCandidate), limit(3))),
              4000
            )
          : Promise.resolve(null),
      ]);
      const alreadyOwnedByOther =
        strSnap.docs.some((d) => d.id !== uid) ||
        Boolean(numSnap?.docs.some((d) => d.id !== uid));
      if (!alreadyOwnedByOther) {
        return candidateId;
      }
      // Advance floorSeq past collided ID before retrying
      const seqNum = Number(candidateId.slice(4));
      if (Number.isFinite(seqNum) && seqNum > floorSeq) {
        floorSeq = seqNum;
      }
    } catch {
      // Retry instead of silently returning an unverified ID that could duplicate
      floorSeq += 1;
    }
  }

  return generateUniqueNumericId(uid, cleanEmail);
}

const PROFILE_CACHE_STORAGE_KEY = 'chatzo_profiles_by_email_v2';
const RECENT_ACCOUNTS_STORAGE_KEY = 'chatzo_recent_accounts_v1';

export interface RecentLoginAccount {
  uid: string;
  uniqueId: string;
  name: string;
  email: string;
  avatar: string;
  level?: number;
  vipLevel?: number;
  lastLoginAt: number;
}

export function getRecentLoginAccounts(): RecentLoginAccount[] {
  try {
    const raw =
      localStorage.getItem(RECENT_ACCOUNTS_STORAGE_KEY) ||
      localStorage.getItem('chatzo_recent_accounts');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const byEmail = new Map<string, RecentLoginAccount>();
    for (const item of parsed) {
      if (!item || typeof item.email !== 'string' || !item.email.includes('@')) continue;
      const cleanEmail = item.email.trim().toLowerCase();
      const uid = String(item.uid || item.id || '').trim();
      if (!uid || isFakeUserRecord(uid, item)) continue;
      const entry: RecentLoginAccount = {
        uid,
        uniqueId: String(item.uniqueId || ''),
        name: String(item.name || 'Chatzo User'),
        email: cleanEmail,
        avatar:
          String(item.avatar || '') ||
          DEFAULT_AVATAR_DATA_URI,
        level: Number(item.level || 1),
        vipLevel: Number(item.vipLevel || 0),
        lastLoginAt: Number(item.lastLoginAt || Date.now()),
      };
      const existing = byEmail.get(cleanEmail);
      if (!existing || entry.lastLoginAt > existing.lastLoginAt) {
        byEmail.set(cleanEmail, entry);
      }
    }

    const sorted = Array.from(byEmail.values())
      .sort((a, b) => b.lastLoginAt - a.lastLoginAt)
      .slice(0, 5);
    return sorted;
  } catch {
    return [];
  }
}

export function saveRecentLoginAccount(user: Partial<User> & { id?: string; email?: string }): void {
  try {
    const cleanEmail = (user?.email || '').trim().toLowerCase();
    const uid = String(user?.id || '').trim();
    if (!cleanEmail || !cleanEmail.includes('@') || !uid || isFakeUserRecord(uid, user)) {
      return;
    }

    const current = getRecentLoginAccounts().filter(
      (acc) => acc.email !== cleanEmail && acc.uid !== uid
    );
    const updated: RecentLoginAccount[] = [
      {
        uid,
        uniqueId: String(user.uniqueId || ''),
        name: String(user.name || 'Chatzo User'),
        email: cleanEmail,
        avatar:
          String(user.avatar || '') ||
          DEFAULT_AVATAR_DATA_URI,
        level: Number(user.level || 1),
        vipLevel: Number(user.vipLevel || 0),
        lastLoginAt: Date.now(),
      },
      ...current,
    ].slice(0, 5);

    localStorage.setItem(RECENT_ACCOUNTS_STORAGE_KEY, JSON.stringify(updated));
  } catch {}
}

export function removeRecentLoginAccount(emailOrUid: string): RecentLoginAccount[] {
  const target = (emailOrUid || '').trim().toLowerCase();
  if (!target) return getRecentLoginAccounts();
  try {
    const filtered = getRecentLoginAccounts().filter(
      (acc) => acc.email.toLowerCase() !== target && acc.uid.toLowerCase() !== target
    );
    localStorage.setItem(RECENT_ACCOUNTS_STORAGE_KEY, JSON.stringify(filtered));
    return filtered;
  } catch {
    return [];
  }
}

export function getCachedProfileByEmailOrUid(uid?: string, email?: string): Partial<User> | null {
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, Partial<User>>;
    const cleanEmail = (email || '').toLowerCase().trim();
    if (cleanEmail && map[`email:${cleanEmail}`]) {
      return map[`email:${cleanEmail}`];
    }
    if (uid && map[`uid:${uid}`]) {
      return map[`uid:${uid}`];
    }
  } catch {}
  return null;
}

export function saveCachedProfile(profile: Partial<User> & { id?: string; email?: string }): void {
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_STORAGE_KEY);
    const map: Record<string, Partial<User>> = raw ? JSON.parse(raw) : {};
    const cleanEmail = (profile.email || '').toLowerCase().trim();
    const uid = profile.id || '';
    if (cleanEmail) {
      map[`email:${cleanEmail}`] = { ...(map[`email:${cleanEmail}`] || {}), ...profile };
    }
    if (uid) {
      map[`uid:${uid}`] = { ...(map[`uid:${uid}`] || {}), ...profile };
    }
    localStorage.setItem(PROFILE_CACHE_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/**
 * Generates a deterministic UID for a Gmail address so logging in with the same Gmail
 * always resolves to the exact same Chatzo account and Firestore document.
 */
export function getDeterministicUidForEmail(email: string): string {
  const cleanEmail = email.toLowerCase().trim();
  if (cleanEmail === 'alimansuri7835@gmail.com') {
    return 'u_master_78350001';
  }
  const slug = cleanEmail.replace(/[^a-z0-9]/g, '_').slice(0, 28);
  let hash = 0;
  for (let i = 0; i < cleanEmail.length; i++) {
    hash = (hash * 31 + cleanEmail.charCodeAt(i)) >>> 0;
  }
  return `gmail_${slug}_${(hash % 10000).toString().padStart(4, '0')}`;
}

function parseTimestampToMs(val: any): number {
  if (!val) return Number.MAX_SAFE_INTEGER;
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const t = Date.parse(val);
    return Number.isNaN(t) ? Number.MAX_SAFE_INTEGER : t;
  }
  if (typeof val?.toMillis === 'function') {
    try {
      return val.toMillis();
    } catch {
      return Number.MAX_SAFE_INTEGER;
    }
  }
  if (typeof val?.seconds === 'number') {
    return val.seconds * 1000;
  }
  return Number.MAX_SAFE_INTEGER;
}

function scoreCanonicalAccountCandidate(
  docId: string,
  data: Record<string, any>,
  cleanEmail: string
): number {
  const isSuperAdminEmail = cleanEmail === 'alimansuri7835@gmail.com';
  let score = 0;

  if (isSuperAdminEmail) {
    if (docId === 'u_master_78350001') score += 1_000_000_000;
    if (String(data?.uniqueId || '') === '78350001') score += 500_000_000;
  }

  // Real accumulated progress & assets always win
  score += Math.max(0, Number(data?.diamonds) || 0) * 20;
  score += Math.max(0, Number(data?.coins) || 0) * 2;
  score += Math.max(0, Number(data?.earningsBalance) || 0) * 5;
  score += Math.max(0, Number(data?.totalCoinsSpent ?? data?.totalExp) || 0) * 2;
  score += Math.max(0, Number(data?.totalRechargeInr) || 0) * 100;
  score += Math.max(0, Number(data?.friendsCount) || 0) * 3000;
  score += Math.max(0, Number(data?.followersCount) || 0) * 1500;
  score += Math.max(0, Number(data?.followingCount) || 0) * 1000;
  if (Array.isArray(data?.backpackItems)) {
    score += data.backpackItems.length * 2500;
  }
  if (data?.hasClaimedFirstRecharge) score += 25000;
  if (data?.isProfileCompleted === true) score += 50000;
  if (data?.uniqueId && /^7835\d{4,}$/.test(String(data.uniqueId))) score += 10000;
  if (data?.name && data.name !== 'Chatzo User' && data.name !== 'Chatzo Star') score += 5000;

  return score;
}

type CanonicalLookupResult =
  | { status: 'found'; docId: string; data: Partial<User> & Record<string, any> }
  | { status: 'not_found' }
  | { status: 'error'; error?: unknown; isQuotaError?: boolean };

/**
 * Looks up a user's permanent canonical Firestore document across all possible keys
 * (candidate UID, deterministic Gmail UID, and `emailLower`) while tracking true errors
 * (quota exceeded vs offline) so returning Gmail users ALWAYS restore their exact ID & data.
 */
async function findCanonicalUserDocInFirestore(
  candidateUid?: string,
  rawEmail?: string
): Promise<CanonicalLookupResult> {
  const cleanEmail = (rawEmail || '').trim().toLowerCase();
  const isSuperAdminEmail = cleanEmail === 'alimansuri7835@gmail.com';
  const usersRef = collection(db, USERS_COLLECTION);
  const cleanCandidateUid = String(candidateUid || '').trim();

  let directReadSucceeded = false;
  let lastError: unknown = null;

  // Fast path: 1 single Firestore read for the verified Firebase Auth UID (also hits IndexedDB persistent cache)
  if (cleanCandidateUid && cleanCandidateUid !== 'u-me' && !isFakeUserId(cleanCandidateUid)) {
    try {
      const directSnap = await withTimeout(getDoc(doc(db, USERS_COLLECTION, cleanCandidateUid)), 5000);
      directReadSucceeded = true;
      if (directSnap.exists()) {
        const directData = directSnap.data() as Record<string, any>;
        if (!isFakeUserRecord(directSnap.id, directData)) {
          return { status: 'found', docId: directSnap.id, data: directData };
        }
      }
    } catch (err) {
      lastError = err;
    }
  }

  const foundDocs = new Map<string, Record<string, any>>();
  let completedTasks = 0;
  let totalTasks = 0;
  const tasks: Promise<void>[] = [];

  const recordSnap = (docId: string, data: Record<string, any> | undefined) => {
    if (!docId || !data || isFakeUserRecord(docId, data)) return;
    foundDocs.set(docId, data);
  };

  if (isSuperAdminEmail) {
    totalTasks += 1;
    tasks.push(
      withTimeout(getDoc(doc(db, USERS_COLLECTION, 'u_master_78350001')), 5000)
        .then((snap) => {
          completedTasks += 1;
          if (snap.exists()) {
            recordSnap(snap.id, snap.data() as Record<string, any>);
          }
        })
        .catch((err) => {
          lastError = err;
        })
    );
  }

  if (cleanEmail) {
    const legacyEmailUid = getDeterministicUidForEmail(cleanEmail);
    if (legacyEmailUid !== cleanCandidateUid && legacyEmailUid !== 'u_master_78350001') {
      totalTasks += 1;
      tasks.push(
        withTimeout(getDoc(doc(db, USERS_COLLECTION, legacyEmailUid)), 5000)
          .then((snap) => {
            completedTasks += 1;
            if (snap.exists()) {
              recordSnap(snap.id, snap.data() as Record<string, any>);
            }
          })
          .catch((err) => {
            lastError = err;
          })
      );
    }

    totalTasks += 1;
    tasks.push(
      withTimeout(getDocs(query(usersRef, where('emailLower', '==', cleanEmail), limit(3))), 5500)
        .then((snap) => {
          completedTasks += 1;
          snap.docs.forEach((d) => recordSnap(d.id, d.data() as Record<string, any>));
        })
        .catch((err) => {
          lastError = err;
        })
    );
  }

  if (tasks.length > 0) {
    await Promise.all(tasks);
  }

  if (foundDocs.size > 0) {
    const entries = Array.from(foundDocs.entries());
    entries.sort(([idA, dataA], [idB, dataB]) => {
      const scoreDiff =
        scoreCanonicalAccountCandidate(idB, dataB, cleanEmail) -
        scoreCanonicalAccountCandidate(idA, dataA, cleanEmail);
      if (scoreDiff !== 0) return scoreDiff;
      return parseTimestampToMs(dataA.createdAt) - parseTimestampToMs(dataB.createdAt);
    });

    const [bestDocId, bestData] = entries[0];
    return { status: 'found', docId: bestDocId, data: bestData };
  }

  // Only treat as brand-new user when ALL lookup checks genuinely completed without quota/network errors
  if (directReadSucceeded && completedTasks === totalTasks && !lastError) {
    return { status: 'not_found' };
  }

  return {
    status: 'error',
    error: lastError,
    isQuotaError: isFirestoreQuotaError(lastError),
  };
}

/**
 * Transforms Firebase User into application User.
 */
export function buildAppUser(
  firebaseUser: FirebaseUser,
  profileData?: Partial<User>,
  options?: { skipLocalCache?: boolean }
): User {
  const isSuperAdminEmail =
    firebaseUser.email?.toLowerCase().trim() === 'alimansuri7835@gmail.com';

  const cached = options?.skipLocalCache
    ? null
    : getCachedProfileByEmailOrUid(firebaseUser.uid, firebaseUser.email || undefined);
  const mergedProfile: Partial<User> & Record<string, any> = {
    ...(cached || {}),
    ...(profileData || {}),
  };
  if (!mergedProfile.economyResetV1) {
    mergedProfile.vipLevel = 0;
    mergedProfile.level = 0;
    mergedProfile.chatzoLevel = 0;
    mergedProfile.vipTitle = 'Member';
    mergedProfile.vipTier = 'none';
    mergedProfile.totalRechargeDiamonds = 0;
    mergedProfile.vipRechargeExp = 0;
    mergedProfile.totalRechargeInr = 0;
    mergedProfile.totalVipSpendInr = 0;
    mergedProfile.totalExp = 0;
    mergedProfile.exp = 0;
    mergedProfile.economyResetV1 = true;
  }

  const assignedUniqueId = isSuperAdminEmail
    ? '78350001'
    : mergedProfile?.uniqueId && /^7835\d{4,}$/.test(String(mergedProfile.uniqueId))
    ? String(mergedProfile.uniqueId)
    : generateUniqueNumericId(firebaseUser.uid, firebaseUser.email || undefined);

  const isCompleted =
    mergedProfile?.isProfileCompleted !== undefined
      ? Boolean(mergedProfile.isProfileCompleted)
      : Boolean(mergedProfile?.birthday || mergedProfile?.dob);

  const username =
    mergedProfile?.username && !mergedProfile.username.includes('@')
      ? mergedProfile.username
      : firebaseUser.displayName
      ? firebaseUser.displayName.toLowerCase().replace(/[^a-z0-9_]/g, '_')
      : `user_${assignedUniqueId}`;

  const emailPrefix = firebaseUser.email ? firebaseUser.email.split('@')[0] : '';
  const formattedEmailName = emailPrefix
    ? emailPrefix
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (l) => l.toUpperCase())
        .trim()
    : '';

  const displayName =
    mergedProfile?.name && !mergedProfile.name.includes('@')
      ? mergedProfile.name
      : firebaseUser.displayName && !firebaseUser.displayName.includes('@')
      ? firebaseUser.displayName
      : formattedEmailName || (isSuperAdminEmail ? 'Aaryan Sharma' : 'Chatzo User');

  const resolvedRole: OfficialUserRole = isSuperAdminEmail
    ? 'superadmin'
    : normalizeOfficialRole(mergedProfile?.role);

  const defaultPreset = ROLE_PERMISSION_PRESETS[resolvedRole];

  const realVipRechargeExp = getUserVipRechargeExp(mergedProfile);
  const vipProg = calculateVipProgress(realVipRechargeExp);
  const resolvedVipTier =
    vipProg.currentLevel >= 10 ? 'SVIP' : vipProg.currentLevel >= 1 ? 'VIP' : 'none';

  const expiryEval = evaluateUserInventoryExpiry(mergedProfile as User);
  const resolvedFrame =
    resolveValidUserAvatarFrame(mergedProfile as User) ||
    resolveEffectiveVipFrame(mergedProfile?.avatarFrame, vipProg.currentLevel);
  const resolvedEntry = resolveValidUserEntryEffect(mergedProfile as User);

  const cleanEmailVal = (firebaseUser.email || mergedProfile?.email || '').trim().toLowerCase() || undefined;

  const baseUser: User = {
    id: firebaseUser.uid,
    uniqueId: assignedUniqueId,
    name: displayName,
    username: username,
    email: cleanEmailVal,
    emailLower: cleanEmailVal,
    avatar:
      mergedProfile?.avatar ||
      firebaseUser.photoURL ||
      DEFAULT_AVATAR_DATA_URI,
    gender: mergedProfile?.gender || 'male',
    birthday: mergedProfile?.birthday || mergedProfile?.dob || '',
    dob: mergedProfile?.dob || mergedProfile?.birthday || '',
    age: mergedProfile?.age || 21,
    zodiac: mergedProfile?.zodiac || 'Capricorn',
    isProfileCompleted: isCompleted,
    role: resolvedRole,
    isOfficialVerified:
      mergedProfile?.isOfficialVerified !== undefined
        ? mergedProfile.isOfficialVerified
        : defaultPreset.isOfficialVerified,
    permissions: mergedProfile?.permissions || defaultPreset.permissions,
    assignedBy: mergedProfile?.assignedBy,
    isAdmin: isSuperAdminEmail || resolvedRole === 'superadmin' || resolvedRole === 'staff_mod' || Boolean(mergedProfile?.isAdmin),
    isOfficialAdmin: isSuperAdminEmail || resolvedRole !== 'user' || Boolean(mergedProfile?.isOfficialAdmin),
    followersCount: mergedProfile?.followersCount !== undefined ? mergedProfile.followersCount : 0,
    followingCount: mergedProfile?.followingCount !== undefined ? mergedProfile.followingCount : 0,
    friendsCount: mergedProfile?.friendsCount !== undefined ? mergedProfile.friendsCount : 0,
    coins: mergedProfile?.coins !== undefined ? mergedProfile.coins : 0,
    diamonds: mergedProfile?.diamonds !== undefined ? mergedProfile.diamonds : 0,
    earningsBalance: mergedProfile?.earningsBalance !== undefined ? mergedProfile.earningsBalance : 0,
    level: vipProg.currentLevel,
    chatzoLevel: vipProg.currentLevel,
    totalCoinsSpent: Number(mergedProfile?.totalCoinsSpent ?? 0),
    totalExp: realVipRechargeExp,
    totalRechargeDiamonds: realVipRechargeExp,
    vipRechargeExp: realVipRechargeExp,
    economyResetV1: true,
    vipLevel: vipProg.currentLevel,
    vipTitle: vipProg.currentTitle,
    vipTier: resolvedVipTier,
    hasClaimedFirstRecharge: Boolean(mergedProfile?.hasClaimedFirstRecharge),
    activeAvatarFrame: resolvedFrame,
    avatarFrame: resolvedFrame,
    activeEntryEffect: resolvedEntry,
    entranceEffect: resolvedEntry,
    backpackItems: expiryEval.updatedBackpackItems,
    exp: realVipRechargeExp,
    nextLevelExp: vipProg.nextLevelExp,
    charisma: mergedProfile?.charisma !== undefined ? mergedProfile.charisma : 0,
    contribution: mergedProfile?.contribution !== undefined ? mergedProfile.contribution : 0,
    totalVipSpendInr: mergedProfile?.totalVipSpendInr !== undefined ? mergedProfile.totalVipSpendInr : 0,
    totalRechargeInr: mergedProfile?.totalRechargeInr !== undefined ? mergedProfile.totalRechargeInr : 0,
    bio: mergedProfile?.bio || 'Hello! I am on Chatzo ✨',
    state: mergedProfile?.state || 'India',
    followedRoomIds: Array.isArray(mergedProfile?.followedRoomIds) ? mergedProfile.followedRoomIds : [],
    blockedUserIds: Array.isArray(mergedProfile?.blockedUserIds) ? mergedProfile.blockedUserIds : [],
    cpPartnerId: mergedProfile?.cpPartnerId,
    cpPartnerName: mergedProfile?.cpPartnerName,
    cpPartnerAvatar: mergedProfile?.cpPartnerAvatar,
    cpLevel: mergedProfile?.cpLevel ?? 0,
    cpPoints: mergedProfile?.cpPoints ?? 0,
    cpDays: mergedProfile?.cpDays ?? 0,
    teamId: mergedProfile?.teamId,
    teamRole: mergedProfile?.teamRole,
    teamPoints: mergedProfile?.teamPoints ?? 0,
    tournamentPoints: mergedProfile?.tournamentPoints ?? 0,
    rocketLevel: mergedProfile?.rocketLevel ?? 1,
    rocketPoints: mergedProfile?.rocketPoints ?? 0,
    badges: Array.isArray(mergedProfile?.badges) ? mergedProfile.badges : [],
    wornMedals: Array.isArray(mergedProfile?.wornMedals) ? mergedProfile.wornMedals : [],
    medalWall: Array.isArray(mergedProfile?.medalWall) ? mergedProfile.medalWall : [],
    unlockedFrames: mergedProfile?.unlockedFrames || [],
    unlockedBadges: mergedProfile?.unlockedBadges || [],
    unlockedItems: mergedProfile?.unlockedItems || [],
    tags: mergedProfile?.tags || ['Music', 'Party'],
    tag: mergedProfile?.tag || 'Music',
    isHost: Boolean(mergedProfile?.isHost || false),
  };

  const finalUser: User = {
    ...baseUser,
    ...mergedProfile,
    id: firebaseUser.uid,
    name: displayName,
    email: cleanEmailVal,
    emailLower: cleanEmailVal,
    level: vipProg.currentLevel,
    chatzoLevel: vipProg.currentLevel,
    vipLevel: vipProg.currentLevel,
    vipTitle: vipProg.currentTitle,
    vipTier: resolvedVipTier,
    hasClaimedFirstRecharge: Boolean(mergedProfile?.hasClaimedFirstRecharge),
    activeAvatarFrame: resolvedFrame,
    avatarFrame: resolvedFrame,
    activeEntryEffect: resolvedEntry,
    entranceEffect: resolvedEntry,
    backpackItems: expiryEval.updatedBackpackItems,
    totalCoinsSpent: Number(mergedProfile?.totalCoinsSpent ?? 0),
    totalExp: realVipRechargeExp,
    totalRechargeDiamonds: realVipRechargeExp,
    vipRechargeExp: realVipRechargeExp,
    economyResetV1: true,
    exp: realVipRechargeExp,
    nextLevelExp: vipProg.nextLevelExp,
    role: resolvedRole,
    uniqueId: assignedUniqueId,
    isProfileCompleted: isCompleted,
    isOfficialVerified: baseUser.isOfficialVerified,
    permissions: baseUser.permissions,
    followedRoomIds: Array.isArray(mergedProfile?.followedRoomIds) ? mergedProfile.followedRoomIds : [],
    blockedUserIds: Array.isArray(mergedProfile?.blockedUserIds) ? mergedProfile.blockedUserIds : [],
  };

  saveCachedProfile(finalUser);
  return finalUser;
}

/**
 * Safely ensures any logged-in or restored User object resolves to their single permanent
 * Cloud Firestore account (by Gmail / UID) WITHOUT ever overwriting existing saved ID,
 * diamonds, coins, profile, or progress.
 */
export async function ensureUserPersistedInFirestore(rawUser: User): Promise<User> {
  const authedUser = auth.currentUser;
  if (!authedUser || !authedUser.email) {
    throw new Error('Verified Google / Gmail authentication is required.');
  }
  const cached = sessionUserCache.get(authedUser.uid);
  if (cached) {
    return cached;
  }
  return syncUserProfileInFirestore(authedUser);
}

const sessionUserCache = new Map<string, User>();
const inFlightProfileSyncs = new Map<string, Promise<User>>();

export function getSessionCachedUser(uid?: string): User | null {
  if (!uid) return null;
  return sessionUserCache.get(uid) || null;
}

export function clearSessionUserCache(): void {
  sessionUserCache.clear();
  inFlightProfileSyncs.clear();
}

// Legacy non-auth persistence body removed; real Firebase Google Auth drives syncUserProfileInFirestore.

/**
 * Resolves a user's permanent Cloud Firestore account by Gmail (`email`/`emailLower`) and UID.
 * - Existing Gmail account: ALWAYS restores the exact same canonical UID, 8-digit ID, profile,
 *   diamonds, coins, friends, messages, and chatroom with zero resets.
 * - Brand-new Gmail account: Allocates a permanent 8-digit `7835XXXX` ID and persists it to Firestore.
 * - Offline/Network failure on fresh install: Fails safely without inventing a duplicate new ID.
 */
export async function syncUserProfileInFirestore(
  firebaseUser: FirebaseUser,
  options?: { forceRefresh?: boolean }
): Promise<User> {
  const cleanEmail = (firebaseUser?.email || '').trim().toLowerCase();
  if (!firebaseUser?.uid || !cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('A verified Google / Gmail account is required to sign in.');
  }

  if (!options?.forceRefresh) {
    const sessionCached = sessionUserCache.get(firebaseUser.uid);
    if (sessionCached) {
      return sessionCached;
    }
    const existingPromise = inFlightProfileSyncs.get(firebaseUser.uid);
    if (existingPromise) {
      return existingPromise;
    }
  }

  const syncTask = (async (): Promise<User> => {
    const cachedProfile = getCachedProfileByEmailOrUid(firebaseUser.uid, cleanEmail);
    const isSuperAdminEmail = cleanEmail === 'alimansuri7835@gmail.com';
    const hasFirebaseAuthSession = Boolean(auth.currentUser);

    const lookup = await findCanonicalUserDocInFirestore(firebaseUser.uid, cleanEmail);

    if (lookup.status === 'found') {
      const canonicalUid = lookup.docId;
      const userRef = doc(db, USERS_COLLECTION, canonicalUid);
      const existingData: Partial<User> & Record<string, any> = { ...lookup.data };

      if (
        existingData.isProfileCompleted === undefined &&
        (existingData.dob ||
          existingData.birthday ||
          cachedProfile?.isProfileCompleted ||
          (existingData.name && existingData.name !== 'Chatzo User' && existingData.name !== 'Chatzo Star'))
      ) {
        existingData.isProfileCompleted = true;
      }

      const needsUpdate: Record<string, any> = {};

      // Preserve existing user diamonds strictly; reset VIP level & recharge progress to 0 once
      if (!existingData.economyResetV1) {
        existingData.vipLevel = 0;
        existingData.level = 0;
        existingData.chatzoLevel = 0;
        existingData.vipTitle = 'Member';
        existingData.vipTier = 'none';
        existingData.vipBadgeUrl = '';
        existingData.totalRechargeDiamonds = 0;
        existingData.vipRechargeExp = 0;
        existingData.totalRechargeInr = 0;
        existingData.totalVipSpendInr = 0;
        existingData.totalExp = 0;
        existingData.exp = 0;
        existingData.economyResetV1 = true;

        needsUpdate.vipLevel = 0;
        needsUpdate.level = 0;
        needsUpdate.chatzoLevel = 0;
        needsUpdate.vipTitle = 'Member';
        needsUpdate.vipTier = 'none';
        needsUpdate.vipBadgeUrl = '';
        needsUpdate.totalRechargeDiamonds = 0;
        needsUpdate.vipRechargeExp = 0;
        needsUpdate.totalRechargeInr = 0;
        needsUpdate.totalVipSpendInr = 0;
        needsUpdate.totalExp = 0;
        needsUpdate.exp = 0;
        needsUpdate.economyResetV1 = true;
      }

      // Strictly preserve existing user's uniqueId! Never regenerate a new ID if one is already assigned.
      const existingUniqueStr = String(existingData.uniqueId || '').trim();
      const existingNameLower = String(existingData.name || '').trim().toLowerCase();
      if (isSuperAdminEmail) {
        if (existingUniqueStr !== '78350001') {
          existingData.uniqueId = '78350001';
          needsUpdate.uniqueId = '78350001';
        }
      } else if (
        existingUniqueStr === '78350002' &&
        (existingNameLower === 'nimi' || existingNameLower.startsWith('nimi '))
      ) {
        // Resolve known duplicate ID 78350002 for Nimi -> 78350005 if 78350005 is available
        const isTaken = await isUniqueIdOwnedByAnotherUser('78350005', canonicalUid);
        if (!isTaken) {
          existingData.uniqueId = '78350005';
          needsUpdate.uniqueId = '78350005';
          propagateUserUniqueIdAcrossRooms(canonicalUid, '78350005').catch(() => {});
        }
      } else if (!existingUniqueStr || existingUniqueStr === '78350001') {
        let assignedId =
          cachedProfile?.uniqueId && cachedProfile.uniqueId !== '78350001'
            ? String(cachedProfile.uniqueId)
            : '';
        if (assignedId && (await isUniqueIdOwnedByAnotherUser(assignedId, canonicalUid))) {
          assignedId = '';
        }
        if (!assignedId) {
          try {
            assignedId = await allocateSequentialUniqueId(canonicalUid, cleanEmail);
          } catch {
            assignedId = generateUniqueNumericId(canonicalUid, cleanEmail);
          }
        }
        existingData.uniqueId = assignedId;
        needsUpdate.uniqueId = assignedId;
      }

      const canonicalFirebaseLike = {
        ...firebaseUser,
        uid: canonicalUid,
        email: cleanEmail,
      } as FirebaseUser;
      const appUser = buildAppUser(canonicalFirebaseLike, existingData, { skipLocalCache: true });

      if (existingData.id !== canonicalUid) needsUpdate.id = canonicalUid;
      if (existingData.uid !== canonicalUid) needsUpdate.uid = canonicalUid;
      if (existingData.emailLower !== cleanEmail) {
        needsUpdate.email = cleanEmail;
        needsUpdate.emailLower = cleanEmail;
      }
      if (existingData.isProfileCompleted === undefined && appUser.isProfileCompleted) {
        needsUpdate.isProfileCompleted = true;
      }
      if (isSuperAdminEmail && hasFirebaseAuthSession && existingData.role !== 'superadmin') {
        needsUpdate.isAdmin = true;
        needsUpdate.role = 'superadmin';
        needsUpdate.isOfficialAdmin = true;
        needsUpdate.isOfficialVerified = true;
        needsUpdate.permissions = ROLE_PERMISSION_PRESETS.superadmin.permissions;
      }

      if (Object.keys(needsUpdate).length > 0) {
        needsUpdate.updatedAt = serverTimestamp();
        setDoc(userRef, stripUndefinedDeep(needsUpdate), { merge: true }).catch(() => {});
      }

      sessionUserCache.set(firebaseUser.uid, appUser);
      if (canonicalUid !== firebaseUser.uid) {
        sessionUserCache.set(canonicalUid, appUser);
      }
      saveCachedProfile(appUser);
      saveRecentLoginAccount(appUser);
      return appUser;
    }

    if (lookup.status === 'not_found') {
      // Brand-new authenticated Google user in the active Firebase project
      const canonicalUid = firebaseUser.uid;
      const userRef = doc(db, USERS_COLLECTION, canonicalUid);

      let sequentialId = isSuperAdminEmail
        ? '78350001'
        : cachedProfile?.uniqueId &&
          cachedProfile.uniqueId !== '78350001' &&
          /^7835\d{4,}$/.test(String(cachedProfile.uniqueId))
        ? String(cachedProfile.uniqueId)
        : '';

      if (
        !isSuperAdminEmail &&
        sequentialId &&
        (await isUniqueIdOwnedByAnotherUser(sequentialId, canonicalUid))
      ) {
        sequentialId = '';
      }

      if (!sequentialId) {
        try {
          sequentialId = await allocateSequentialUniqueId(canonicalUid, cleanEmail);
        } catch {
          sequentialId = generateUniqueNumericId(canonicalUid, cleanEmail);
        }
      }

      const newAppUser = buildAppUser(
        {
          ...firebaseUser,
          uid: canonicalUid,
          email: cleanEmail,
        } as FirebaseUser,
        {
          ...(cachedProfile || {}),
          uniqueId: sequentialId,
          isProfileCompleted: Boolean(cachedProfile?.isProfileCompleted),
        },
        { skipLocalCache: true }
      );

      const userPayload: Record<string, any> = {
        id: newAppUser.id,
        uid: newAppUser.id,
        uniqueId: newAppUser.uniqueId,
        name: newAppUser.name,
        username: newAppUser.username,
        email: cleanEmail,
        emailLower: cleanEmail,
        avatar: newAppUser.avatar,
        gender: newAppUser.gender || 'male',
        birthday: newAppUser.birthday || '',
        dob: newAppUser.dob || '',
        bio: newAppUser.bio || 'Hello! I am on Chatzo ✨',
        state: newAppUser.state || 'India',
        isProfileCompleted: Boolean(newAppUser.isProfileCompleted),
        isAdmin: Boolean(newAppUser.isAdmin),
        isOfficialAdmin: Boolean(newAppUser.isOfficialAdmin),
        coins: 0,
        diamonds: 0,
        earningsBalance: Number(newAppUser.earningsBalance ?? 0),
        coinsResetV2: true,
        coinsResetV3: true,
        economyResetV1: true,
        level: 0,
        chatzoLevel: 0,
        vipLevel: 0,
        vipTitle: 'Member',
        vipTier: 'none',
        totalRechargeDiamonds: 0,
        vipRechargeExp: 0,
        totalExp: 0,
        exp: 0,
        totalVipSpendInr: 0,
        totalRechargeInr: 0,
        followersCount: Number(newAppUser.followersCount ?? 0),
        followingCount: Number(newAppUser.followingCount ?? 0),
        friendsCount: Number(newAppUser.friendsCount ?? 0),
        charisma: Number(newAppUser.charisma ?? 0),
        contribution: Number(newAppUser.contribution ?? 0),
        followedRoomIds: Array.isArray(newAppUser.followedRoomIds) ? newAppUser.followedRoomIds : [],
        blockedUserIds: Array.isArray(newAppUser.blockedUserIds) ? newAppUser.blockedUserIds : [],
        backpackItems: Array.isArray(newAppUser.backpackItems) ? newAppUser.backpackItems : [],
        badges: Array.isArray(newAppUser.badges) ? newAppUser.badges : [],
        wornMedals: Array.isArray(newAppUser.wornMedals) ? newAppUser.wornMedals : [],
        medalWall: Array.isArray(newAppUser.medalWall) ? newAppUser.medalWall : [],
        createdAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      };

      if (hasFirebaseAuthSession && isSuperAdminEmail) {
        userPayload.role = 'superadmin';
        userPayload.isOfficialVerified = true;
        userPayload.permissions = ROLE_PERMISSION_PRESETS.superadmin.permissions;
      }

      await withTimeout(setDoc(userRef, stripUndefinedDeep(userPayload), { merge: true }), 6000).catch(() => {});

      if (hasFirebaseAuthSession && isSuperAdminEmail) {
        setDoc(
          doc(db, ADMINS_COLLECTION, canonicalUid),
          stripUndefinedDeep({
            id: canonicalUid,
            email: cleanEmail,
            role: 'superadmin',
            addedAt: new Date().toISOString(),
          }),
          { merge: true }
        ).catch(() => {});
      }

      sessionUserCache.set(firebaseUser.uid, newAppUser);
      if (canonicalUid !== firebaseUser.uid) {
        sessionUserCache.set(canonicalUid, newAppUser);
      }
      saveCachedProfile(newAppUser);
      saveRecentLoginAccount(newAppUser);
      firestoreUsersScanCache = null;
      return newAppUser;
    }

    // Lookup errored (e.g. Firestore daily quota limit or temporary backend outage):
    // For a verified returning Google user already cached locally, restore their exact saved ID & data seamlessly!
    const recentMatch = getRecentLoginAccounts().find(
      (acc) => acc.email === cleanEmail || acc.uid === firebaseUser.uid
    );
    const localSeed: Partial<User> | null =
      cachedProfile ||
      (recentMatch
        ? {
            id: recentMatch.uid,
            uniqueId: recentMatch.uniqueId,
            name: recentMatch.name,
            email: recentMatch.email,
            avatar: recentMatch.avatar,
            level: recentMatch.level,
            vipLevel: recentMatch.vipLevel,
            isProfileCompleted: true,
          }
        : null);

    if (localSeed && (localSeed.uniqueId || localSeed.id)) {
      const preservedUid =
        localSeed.id && !isFakeUserId(localSeed.id)
          ? localSeed.id
          : isSuperAdminEmail
          ? 'u_master_78350001'
          : firebaseUser.uid;
      const restoredUser = buildAppUser(
        {
          ...firebaseUser,
          uid: preservedUid,
          email: cleanEmail,
        } as FirebaseUser,
        localSeed,
        { skipLocalCache: true }
      );
      sessionUserCache.set(firebaseUser.uid, restoredUser);
      if (preservedUid !== firebaseUser.uid) {
        sessionUserCache.set(preservedUid, restoredUser);
      }
      saveCachedProfile(restoredUser);
      saveRecentLoginAccount(restoredUser);
      return restoredUser;
    }

    if (lookup.isQuotaError) {
      throw new Error(
        `Chatzo database daily read limit reached. Check billing/quota for ${FIRESTORE_PROJECT_ID} in Firebase Console.`
      );
    }

    const errCode = String((lookup.error as any)?.code || '').toLowerCase();
    const errMsg = String((lookup.error as any)?.message || '').toLowerCase();
    if (errCode.includes('permission-denied') || errMsg.includes('missing or insufficient permissions')) {
      throw new Error(
        `Firestore rules in ${FIRESTORE_PROJECT_ID} blocked access. Publish firestore.rules in Firebase Console → Firestore Database → Rules.`
      );
    }
    if (errCode.includes('not-found') || errMsg.includes('database (default) does not exist')) {
      throw new Error(
        `Cloud Firestore database is not created yet in ${FIRESTORE_PROJECT_ID}. Create the (default) Firestore database in Firebase Console.`
      );
    }

    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    throw new Error(
      isOffline
        ? 'No internet connection detected. Please check your Wi-Fi or mobile data and try again.'
        : 'Unable to reach Chatzo account servers right now. Please wait a moment and try again.'
    );
  })();

  inFlightProfileSyncs.set(firebaseUser.uid, syncTask);
  try {
    return await syncTask;
  } finally {
    inFlightProfileSyncs.delete(firebaseUser.uid);
  }
}

/**
 * Persist user updates to Firestore and local email cache immediately
 */
export async function updateUserProfileInFirestore(userId: string, updates: Partial<User>): Promise<boolean> {
  if (!userId) return false;
  const userRef = doc(db, USERS_COLLECTION, userId);
  const normalizedUpdates: Partial<User> = { ...updates };
  if (normalizedUpdates.email) {
    const cleanEmail = normalizedUpdates.email.trim().toLowerCase();
    normalizedUpdates.email = cleanEmail;
    normalizedUpdates.emailLower = cleanEmail;
  }
  saveCachedProfile({ id: userId, ...normalizedUpdates });
  firestoreUsersScanCache = null;
  const safeUpdates = stripUndefinedDeep({ ...normalizedUpdates }) as Record<string, unknown>;
  // Never mutate protected RBAC or immutable referral lock fields via general profile updates (enforced by firestore.rules)
  delete safeUpdates.role;
  delete safeUpdates.permissions;
  delete safeUpdates.isOfficialVerified;
  delete safeUpdates.assignedBy;
  delete safeUpdates.referredBy;
  delete safeUpdates.referredByUniqueId;
  delete safeUpdates.referredByName;
  delete safeUpdates.referredByRole;
  delete safeUpdates.referredAt;
  delete safeUpdates.referredAtMs;

  const cleanPayload = {
    ...safeUpdates,
    updatedAt: serverTimestamp(),
  };

  try {
    // Do not block UI if Firestore is temporarily reconnecting
    await withTimeout(setDoc(userRef, cleanPayload, { merge: true }), 4000);
    return true;
  } catch {
    // Background write continues automatically via Firestore offline persistence
    setDoc(userRef, cleanPayload, { merge: true }).catch(() => {});
    return true;
  }
}

/**
 * Subscribe to real-time updates for user profile
 */
export function subscribeToUserProfile(
  userId: string,
  onUpdate: (userData: Partial<User>) => void,
  onError?: (err: Error) => void
) {
  const userRef = doc(db, USERS_COLLECTION, userId);
  return onSnapshot(
    userRef,
    (snap) => {
      if (snap.exists()) {
        onUpdate(snap.data() as Partial<User>);
      }
    },
    (error) => {
      console.warn('Realtime profile subscription notice:', error.message);
      if (onError) onError(error);
    }
  );
}

type SearchableUser = User & { uid?: string };

const FIRESTORE_USERS_CACHE_TTL_MS = 5 * 60 * 1000;
let firestoreUsersScanCache: { fetchedAt: number; users: SearchableUser[] } | null = null;

function normalizeSearchUserRecord(docId: string, raw: Record<string, any>): SearchableUser {
  const role = normalizeOfficialRole(raw?.role);
  const resolvedId = String(docId || raw?.id || raw?.uid || '').trim();
  const resolvedUid = raw?.uid ? String(raw.uid).trim() : resolvedId;
  const rawUniqueStr =
    raw?.uniqueId !== undefined && raw?.uniqueId !== null && String(raw.uniqueId).trim() !== ''
      ? String(raw.uniqueId).trim()
      : '';
  const resolvedUniqueId =
    rawUniqueStr ||
    (String(raw?.email || '').toLowerCase().trim() === 'alimansuri7835@gmail.com'
      ? '78350001'
      : resolvedId
      ? generateUniqueNumericId(resolvedId, raw?.email)
      : '');

  return {
    ...(raw as User),
    id: resolvedId,
    uid: resolvedUid,
    uniqueId: resolvedUniqueId,
    name: raw?.name || raw?.displayName || 'Chatzo User',
    username:
      raw?.username ||
      (resolvedUniqueId ? `user_${resolvedUniqueId}` : `user_${resolvedId.slice(0, 6)}`),
    avatar:
      raw?.avatar ||
      raw?.photoURL ||
      DEFAULT_AVATAR_DATA_URI,
    vipTier: raw?.vipTier || 'none',
    level: Number(raw?.level || raw?.chatzoLevel || 1),
    coins: Number(raw?.coins ?? 0),
    diamonds: Number(raw?.diamonds ?? 0),
    earningsBalance: Number(raw?.earningsBalance ?? 0),
    followersCount: Number(raw?.followersCount ?? 0),
    followingCount: Number(raw?.followingCount ?? 0),
    friendsCount: Number(raw?.friendsCount ?? 0),
    charisma: Number(raw?.charisma ?? 0),
    contribution: Number(raw?.contribution ?? 0),
    bio: raw?.bio || '',
    gender: raw?.gender || 'other',
    state: raw?.state || 'All India',
    badges: Array.isArray(raw?.badges) ? raw.badges : [],
    medalWall: Array.isArray(raw?.medalWall) ? raw.medalWall : [],
    role,
    isOfficialVerified:
      raw?.isOfficialVerified ?? ROLE_PERMISSION_PRESETS[role].isOfficialVerified,
    permissions: raw?.permissions || ROLE_PERMISSION_PRESETS[role].permissions,
  };
}

function scoreSearchUserMatch(candidate: SearchableUser, cleanQuery: string): number {
  const q = cleanQuery.toLowerCase();
  if (!q) return 0;

  const uniqueIdStr = String(candidate.uniqueId || '').trim().toLowerCase();
  const idStr = String(candidate.id || '').trim().toLowerCase();
  const uidStr = String(candidate.uid || '').trim().toLowerCase();
  const usernameStr = String(candidate.username || '').trim().replace(/^@/, '').toLowerCase();
  const nameStr = String(candidate.name || '').trim().toLowerCase();

  // Exact matches (highest priority)
  if (uniqueIdStr && uniqueIdStr === q) return 100;
  if ((idStr && idStr === q) || (uidStr && uidStr === q)) return 95;
  if (usernameStr && usernameStr === q) return 90;
  if (nameStr && nameStr === q) return 85;

  // Prefix matches
  if (uniqueIdStr && uniqueIdStr.startsWith(q)) return 75;
  if ((idStr && idStr.startsWith(q)) || (uidStr && uidStr.startsWith(q))) return 70;
  if (usernameStr && usernameStr.startsWith(q)) return 65;
  if (nameStr && nameStr.startsWith(q)) return 60;

  // Substring matches
  if (uniqueIdStr && uniqueIdStr.includes(q)) return 50;
  if ((idStr && idStr.includes(q)) || (uidStr && uidStr.includes(q))) return 45;
  if (usernameStr && usernameStr.includes(q)) return 40;
  if (nameStr && nameStr.includes(q)) return 35;

  return 0;
}

function collectLocalFallbackUsers(extraFallbacks: User[] = []): SearchableUser[] {
  const byKey = new Map<string, SearchableUser>();

  const register = (raw: Partial<SearchableUser> | null | undefined) => {
    if (!raw) return;
    const id = String(raw.id || raw.uid || '').trim();
    if (!id || isFakeUserRecord(id, raw)) return;
    const normalized = normalizeSearchUserRecord(id, raw as Record<string, any>);
    if (!byKey.has(normalized.id)) {
      byKey.set(normalized.id, normalized);
    }
  };

  extraFallbacks.forEach((u) => register(u));

  try {
    const currentRaw = localStorage.getItem('chatzo_current_user');
    if (currentRaw) {
      register(JSON.parse(currentRaw));
    }
  } catch {}

  try {
    const rawCache = localStorage.getItem(PROFILE_CACHE_STORAGE_KEY);
    if (rawCache) {
      const parsed = JSON.parse(rawCache) as Record<string, Partial<User>>;
      Object.values(parsed).forEach((cachedUser) => register(cachedUser));
    }
  } catch {}

  return Array.from(byKey.values());
}

/**
 * Query Cloud Firestore `users` collection where `id`, `uniqueId`, or `uid` matches the search query,
 * and also support prefix/substring matching on `id`, `uniqueId`, `uid`, `name`, and `username`
 * across Firestore `users` documents, active `rooms` documents, and local fallback users.
 */
export async function findUsersByQuery(
  searchQuery: string,
  localFallbackUsers: User[] = []
): Promise<User[]> {
  const clean = searchQuery.trim().replace(/^@/, '');
  if (!clean) return [];

  const cleanLower = clean.toLowerCase();
  const isNumericQuery = /^\d+$/.test(clean);
  const resultsById = new Map<string, SearchableUser>();
  const seenUniqueIds = new Set<string>();

  const upsertCandidate = (candidate: SearchableUser, fromFirestore: boolean) => {
    if (!candidate.id || isFakeUserRecord(candidate.id, candidate)) return;
    if (scoreSearchUserMatch(candidate, clean) <= 0) return;

    const existing = resultsById.get(candidate.id);
    if (existing) {
      if (fromFirestore) {
        resultsById.set(candidate.id, candidate);
      }
      return;
    }

    const uKey = String(candidate.uniqueId || '').trim().toLowerCase();
    if (!fromFirestore && uKey && seenUniqueIds.has(uKey)) {
      return;
    }

    resultsById.set(candidate.id, candidate);
    if (uKey) {
      seenUniqueIds.add(uKey);
    }
  };

  try {
    const usersRef = collection(db, USERS_COLLECTION);

    // Quota-efficient targeted lookup: 2-3 queries max instead of 12+ parallel collection scans
    const queryTasks: Promise<void>[] = [];

    if (isNumericQuery) {
      queryTasks.push(
        withTimeout(getDocs(query(usersRef, where('uniqueId', '==', clean), limit(10))), 3500).then(
          (snap) => {
            snap.docs.forEach((d) =>
              upsertCandidate(normalizeSearchUserRecord(d.id, d.data()), true)
            );
          }
        )
      );
      const numericVal = Number(clean);
      if (Number.isSafeInteger(numericVal)) {
        queryTasks.push(
          withTimeout(
            getDocs(query(usersRef, where('uniqueId', '==', numericVal), limit(5))),
            3500
          ).then((snap) => {
            snap.docs.forEach((d) =>
              upsertCandidate(normalizeSearchUserRecord(d.id, d.data()), true)
            );
          })
        );
      }
    } else {
      queryTasks.push(
        withTimeout(getDoc(doc(db, USERS_COLLECTION, clean)), 3500).then((snap) => {
          if (snap.exists()) {
            upsertCandidate(normalizeSearchUserRecord(snap.id, snap.data()), true);
          }
        }),
        withTimeout(
          getDocs(
            query(
              usersRef,
              where('username', '>=', cleanLower),
              where('username', '<=', `${cleanLower}\uf8ff`),
              limit(15)
            )
          ),
          3500
        ).then((snap) => {
          snap.docs.forEach((d) =>
            upsertCandidate(normalizeSearchUserRecord(d.id, d.data()), true)
          );
        })
      );
    }

    // Bounded cached scan (5 min TTL, max 80 docs) only if targeted queries haven't populated cache recently
    const now = Date.now();
    const scanTask = (async () => {
      let cachedDocs: SearchableUser[] | null = null;
      if (
        firestoreUsersScanCache &&
        now - firestoreUsersScanCache.fetchedAt < FIRESTORE_USERS_CACHE_TTL_MS
      ) {
        cachedDocs = firestoreUsersScanCache.users;
      }

      if (!cachedDocs) {
        const scanSnap = await withTimeout(getDocs(query(usersRef, limit(80))), 4000);
        cachedDocs = scanSnap.docs
          .map((d) => normalizeSearchUserRecord(d.id, d.data()))
          .filter((u) => !isFakeUserRecord(u.id, u));
        firestoreUsersScanCache = {
          fetchedAt: Date.now(),
          users: cachedDocs,
        };
      }

      cachedDocs.forEach((u) => upsertCandidate(u, true));
    })();

    queryTasks.push(scanTask);
    await Promise.allSettled(queryTasks);
  } catch (error) {
    console.warn('Firestore user search notice:', error);
  }

  // 4. Merge matching local fallback users (room/current users, local profile cache, official master fallback)
  const localUsers = collectLocalFallbackUsers(localFallbackUsers);
  localUsers.forEach((u) => upsertCandidate(u, false));

  return Array.from(resultsById.values()).sort((a, b) => {
    const scoreDiff = scoreSearchUserMatch(b, clean) - scoreSearchUserMatch(a, clean);
    if (scoreDiff !== 0) return scoreDiff;
    return (b.level || 0) - (a.level || 0);
  });
}

/**
 * Search user by 8-digit Chatzo ID (e.g., 7835XXXX), Firestore UID/id, name, or Username
 * across Cloud Firestore `users` and local fallback users.
 */
export async function searchUserByUniqueId(
  searchQuery: string,
  localFallbackUsers: User[] = []
): Promise<User | null> {
  const clean = searchQuery.trim();
  if (!clean) return null;

  try {
    const matches = await findUsersByQuery(clean, localFallbackUsers);
    return matches.length > 0 ? matches[0] : null;
  } catch (error) {
    console.error('Error searching user:', error);
    return null;
  }
}

/**
 * Super Admin Function: Updates target user document in 'users/{uid}' with:
 * role, isOfficialVerified (boolean), permissions (object), assignedBy (admin's 8-digit ID), updatedAt (timestamp).
 */
export async function assignUserRoleAndPermissions(params: {
  targetUser: User;
  role: OfficialUserRole;
  isOfficialVerified: boolean;
  permissions: AdminRolePermissions;
  assignedByAdminId: string;
}): Promise<User> {
  const { targetUser, role, isOfficialVerified, permissions, assignedByAdminId } = params;
  const targetUid = targetUser.id;
  const userRef = doc(db, USERS_COLLECTION, targetUid);

  const sanitizedPermissions: AdminRolePermissions = {
    canBypassRoomLock: Boolean(permissions.canBypassRoomLock),
    canForceMute: Boolean(permissions.canForceMute),
    canBanUser: Boolean(permissions.canBanUser),
    canReviewAvatars: Boolean(permissions.canReviewAvatars),
    canAdjustCoins: role === 'superadmin' ? Boolean(permissions.canAdjustCoins) : false,
  };

  const assignedOfficialFrameId = getOfficialFrameIdForRole(role);
  const assignedOfficialEntryId = getOfficialEntryIdForRole(
    role,
    targetUser.uniqueId,
    targetUser.email
  );

  try {
    const snap = await getDoc(userRef);
    const existingData = snap.exists() ? (snap.data() as Record<string, any>) : {};
    const existingFrame =
      existingData.activeAvatarFrame ||
      existingData.avatarFrame ||
      targetUser.activeAvatarFrame ||
      targetUser.avatarFrame ||
      '';
    const existingEntry =
      existingData.activeEntryEffect ||
      existingData.entranceEffect ||
      targetUser.activeEntryEffect ||
      targetUser.entranceEffect ||
      '';

    const nextAvatarFrame = assignedOfficialFrameId
      ? assignedOfficialFrameId
      : OFFICIAL_ROLE_FRAME_IDS.has(existingFrame)
      ? ''
      : existingFrame;

    const nextEntryEffect = assignedOfficialEntryId
      ? assignedOfficialEntryId
      : OFFICIAL_ENTRY_EFFECT_IDS.has(existingEntry)
      ? ''
      : existingEntry;

    const rolePayload = stripUndefinedDeep({
      role,
      isOfficialVerified: Boolean(isOfficialVerified),
      permissions: sanitizedPermissions,
      assignedBy: assignedByAdminId,
      isAdmin: role === 'superadmin' || role === 'staff_mod',
      isOfficialAdmin: role !== 'user',
      avatarFrame: nextAvatarFrame,
      activeAvatarFrame: nextAvatarFrame,
      activeEntryEffect: nextEntryEffect,
      entranceEffect: nextEntryEffect,
      updatedAt: serverTimestamp(),
    });

    if (snap.exists()) {
      await updateDoc(userRef, rolePayload);
    } else {
      // Seed base profile fields together with role & permissions if the target user doc isn't created yet
      await setDoc(
        userRef,
        stripUndefinedDeep({
          id: targetUser.id,
          uniqueId: targetUser.uniqueId || generateUniqueNumericId(targetUser.id, targetUser.email),
          name: targetUser.name || 'Chatzo User',
          username: targetUser.username || `user_${targetUser.id}`,
          avatar: targetUser.avatar || '',
          vipTier: targetUser.vipTier || 'none',
          vipLevel: targetUser.vipLevel || 0,
          level: targetUser.level || 1,
          coins: targetUser.coins ?? 0,
          diamonds: targetUser.diamonds ?? 0,
          ...rolePayload,
        })
      );
    }

    return {
      ...targetUser,
      role,
      isOfficialVerified: Boolean(isOfficialVerified),
      permissions: sanitizedPermissions,
      assignedBy: assignedByAdminId,
      isAdmin: role === 'superadmin' || role === 'staff_mod',
      isOfficialAdmin: role !== 'user',
      avatarFrame: nextAvatarFrame,
      activeAvatarFrame: nextAvatarFrame,
      activeEntryEffect: nextEntryEffect,
      entranceEffect: nextEntryEffect,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${USERS_COLLECTION}/${targetUid}`);
    throw error;
  }
}

/**
 * Super Admin (78350001) Vault Grant:
 * Grants an Avatar Frame or Entry Effect to any target user (permanently or timed),
 * unlocks it in their Flo Bag / backpackItems, and optionally equips it immediately.
 */
export async function grantVaultAssetToUser(params: {
  targetUser: User;
  assetType: 'avatar-frame' | 'entrance-effect' | 'medal-wear';
  assetId: string;
  assetName: string;
  assetIcon?: string;
  assetImageUrl?: string;
  assetVideoUrl?: string;
  equipImmediately?: boolean;
  assignedByAdminId: string;
  durationDays?: number | null;
}): Promise<{ user: User; syncedToCloud: boolean }> {
  const {
    targetUser,
    assetType,
    assetId,
    assetName,
    assetIcon,
    assetImageUrl,
    assetVideoUrl,
    equipImmediately = true,
    assignedByAdminId,
    durationDays = null,
  } = params;

  const targetUid = targetUser.id;
  const nowMs = Date.now();
  const expiresAt =
    typeof durationDays === 'number' && durationDays > 0
      ? nowMs + durationDays * 24 * 60 * 60 * 1000
      : null;

  const existingBag = Array.isArray(targetUser.backpackItems)
    ? targetUser.backpackItems
    : [];

  const nextBagItem: BackpackInventoryItem = {
    id: assetId,
    itemId: assetId,
    name: assetName,
    category: assetType,
    bagType:
      assetType === 'avatar-frame'
        ? 'frame'
        : assetType === 'medal-wear'
        ? 'medal'
        : 'entry',
    icon:
      assetIcon ||
      (assetType === 'avatar-frame' ? '🖼️' : assetType === 'medal-wear' ? '🏅' : '🚀'),
    ...(assetImageUrl ? { imageUrl: assetImageUrl, thumbnailUrl: assetImageUrl } : {}),
    ...(assetVideoUrl ? { videoUrl: assetVideoUrl, animationUrl: assetVideoUrl } : {}),
    obtainedAt: nowMs,
    expiresAt,
    status: 'active',
    source: `Master Admin (${assignedByAdminId})`,
  };

  const nextBackpackItems: BackpackInventoryItem[] = upsertBagInventoryItem(
    existingBag,
    nextBagItem,
    { stackQuantity: false }
  );

  const existingUnlockedFrames = Array.isArray(targetUser.unlockedFrames)
    ? targetUser.unlockedFrames
    : [];
  const nextUnlockedFrames =
    assetType === 'avatar-frame' && !existingUnlockedFrames.includes(assetId)
      ? [...existingUnlockedFrames, assetId]
      : existingUnlockedFrames;

  const existingUnlockedItems = Array.isArray(targetUser.unlockedItems)
    ? targetUser.unlockedItems
    : [];
  const nextUnlockedItems = !existingUnlockedItems.includes(assetId)
    ? [...existingUnlockedItems, assetId]
    : existingUnlockedItems;

  const nextMedalWall =
    assetType === 'medal-wear'
      ? appendReceivedMedal(targetUser.medalWall, {
          id: assetId,
          name: assetName,
          icon: assetIcon || '🏅',
          imageUrl: assetImageUrl,
          source: `Admin Award (${assignedByAdminId})`,
          receivedAt: nowMs,
          expiresAt,
        })
      : Array.isArray(targetUser.medalWall)
      ? targetUser.medalWall
      : [];

  const nextFrameFields =
    assetType === 'avatar-frame' && equipImmediately
      ? { avatarFrame: assetId, activeAvatarFrame: assetId }
      : {};
  const nextEntryFields =
    assetType === 'entrance-effect' && equipImmediately
      ? { entranceEffect: assetId, activeEntryEffect: assetId }
      : {};
  const nextMedalFields =
    assetType === 'medal-wear'
      ? {
          medalWall: nextMedalWall,
          ...(equipImmediately
            ? {
                wornMedals: Array.from(
                  new Set([...(Array.isArray(targetUser.wornMedals) ? targetUser.wornMedals : []), assetId])
                ).slice(-3),
              }
            : {}),
        }
      : {};

  const updatedUser: User = {
    ...targetUser,
    ...nextFrameFields,
    ...nextEntryFields,
    ...nextMedalFields,
    unlockedFrames: nextUnlockedFrames,
    unlockedItems: nextUnlockedItems,
    backpackItems: nextBackpackItems,
    updatedAt: new Date().toISOString(),
  };

  // Keep local session/cache synchronized immediately
  if (targetUid && !targetUid.startsWith('u-')) {
    sessionUserCache.set(targetUid, updatedUser);
  }
  saveCachedProfile(updatedUser);

  const firestorePayload = stripUndefinedDeep({
    id: targetUid,
    uniqueId: targetUser.uniqueId,
    ...nextFrameFields,
    ...nextEntryFields,
    ...nextMedalFields,
    unlockedFrames: nextUnlockedFrames,
    unlockedItems: nextUnlockedItems,
    backpackItems: nextBackpackItems,
    lastVaultGrantBy: assignedByAdminId,
    updatedAt: serverTimestamp(),
  });

  try {
    const userRef = doc(db, USERS_COLLECTION, targetUid);
    await withTimeout(setDoc(userRef, firestorePayload, { merge: true }), 6000);
    return { user: updatedUser, syncedToCloud: true };
  } catch (error: any) {
    if (isFirestoreQuotaError(error) || error?.message === 'timeout') {
      console.warn('Firestore quota/timeout during vault grant; kept in cache:', error);
      return { user: updatedUser, syncedToCloud: false };
    }
    handleFirestoreError(error, OperationType.UPDATE, `${USERS_COLLECTION}/${targetUid}`);
    throw error;
  }
}

/**
 * Super Admin (78350001) Gift Grant to User Bag:
 * Sends any catalog gift directly into a target user's Bag (`users/{uid}.backpackItems`)
 * by their 8-digit Chatzo ID or UID, stacking quantity cleanly in a Firestore transaction.
 */
export async function grantGiftToUserBag(params: {
  targetUniqueIdOrUid: string;
  gift: ManagedGift;
  quantity: number;
  assignedByAdminId: string;
  note?: string;
}): Promise<{
  targetUid: string;
  targetUniqueId: string;
  targetName: string;
  backpackItems: BackpackInventoryItem[];
}> {
  const cleanTarget = String(params.targetUniqueIdOrUid || '').trim();
  const safeQty = Math.max(1, Math.min(999, Math.floor(Number(params.quantity) || 1)));
  const cleanNote = String(params.note || '').trim().slice(0, 140);

  if (!cleanTarget) {
    throw new Error('Please enter a valid target Chatzo User ID (e.g. 7835xxxx).');
  }

  // Resolve target user document by uniqueId or direct UID
  let targetUid = '';
  let targetUniqueId = cleanTarget;
  let targetName = 'Chatzo User';

  const q = query(
    collection(db, USERS_COLLECTION),
    where('uniqueId', '==', cleanTarget),
    limit(1)
  );
  const qSnap = await getDocs(q);
  if (!qSnap.empty) {
    const d = qSnap.docs[0];
    const data = d.data() as Record<string, any>;
    targetUid = d.id;
    targetUniqueId = String(data.uniqueId || cleanTarget);
    targetName = String(data.name || data.displayName || 'Chatzo User');
  } else {
    const directSnap = await getDoc(doc(db, USERS_COLLECTION, cleanTarget));
    if (directSnap.exists()) {
      const data = directSnap.data() as Record<string, any>;
      targetUid = directSnap.id;
      targetUniqueId = String(data.uniqueId || cleanTarget);
      targetName = String(data.name || data.displayName || 'Chatzo User');
    }
  }

  if (!targetUid) {
    throw new Error(`No user found with Chatzo ID "${cleanTarget}".`);
  }

  const nowMs = Date.now();
  const userRef = doc(db, USERS_COLLECTION, targetUid);
  const notifRef = doc(collection(db, USERS_COLLECTION, targetUid, 'notifications'));
  const isLucky =
    Boolean(params.gift.isLuckyGift) ||
    String(params.gift.category || '').toLowerCase() === 'lucky' ||
    (Array.isArray(params.gift.categories) &&
      params.gift.categories.some((c) => String(c).toLowerCase() === 'lucky'));

  const bagItem: BackpackInventoryItem = {
    id: `bag-gift-${params.gift.id}`,
    itemId: params.gift.id,
    giftId: params.gift.id,
    name: params.gift.name,
    category: isLucky ? 'lucky-gift' : 'gift',
    bagType: isLucky ? 'lucky-gift' : 'gift',
    icon: params.gift.icon || '🎁',
    ...(params.gift.thumbnailUrl ? { thumbnailUrl: params.gift.thumbnailUrl } : {}),
    ...(params.gift.imageUrl ? { imageUrl: params.gift.imageUrl } : {}),
    ...(params.gift.videoUrl ? { videoUrl: params.gift.videoUrl } : {}),
    ...(params.gift.animationUrl ? { animationUrl: params.gift.animationUrl } : {}),
    ...(params.gift.svgaUrl ? { svgaUrl: params.gift.svgaUrl } : {}),
    coinPrice: Number(params.gift.coinPrice || params.gift.diamondPrice || 100),
    quantity: safeQty,
    isSendable: true,
    obtainedAt: nowMs,
    expiresAt: null,
    status: 'active',
    source: `Master Admin (${params.assignedByAdminId})`,
    senderName: `Master Admin (${params.assignedByAdminId})`,
    ...(cleanNote ? { note: cleanNote } : {}),
  };

  let updatedBackpack: BackpackInventoryItem[] = [];

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) {
        throw new Error(`Target user "${cleanTarget}" no longer exists.`);
      }
      const existingData = snap.data() as Record<string, any>;
      const existingBag = Array.isArray(existingData.backpackItems)
        ? (existingData.backpackItems as BackpackInventoryItem[])
        : [];
      updatedBackpack = upsertBagInventoryItem(existingBag, bagItem, { stackQuantity: true });

      tx.update(userRef, {
        backpackItems: stripUndefinedDeep(updatedBackpack),
        updatedAt: serverTimestamp(),
      });

      tx.set(notifRef, {
        title: 'Gift Added to Your Bag 🎒',
        message: cleanNote
          ? `Master Admin sent ${params.gift.name} x${safeQty} to your Bag (${cleanNote}).`
          : `Master Admin sent ${params.gift.name} x${safeQty} to your Bag! Open Gifting → Bag to send it.`,
        type: 'gift',
        timestamp: new Date(nowMs).toLocaleString(),
        isRead: false,
        read: false,
        senderName: `Master Admin (${params.assignedByAdminId})`,
        createdAtMs: nowMs,
        createdAt: serverTimestamp(),
      });
    });

    const cached = sessionUserCache.get(targetUid);
    if (cached) {
      sessionUserCache.set(targetUid, { ...cached, backpackItems: updatedBackpack });
    }

    return {
      targetUid,
      targetUniqueId,
      targetName,
      backpackItems: updatedBackpack,
    };
  } catch (error: any) {
    handleFirestoreError(error, OperationType.UPDATE, `${USERS_COLLECTION}/${targetUid}`);
    throw error;
  }
}

/**
 * Automatically adds a received medal directly into a user's Firestore `medalWall`
 * so it appears immediately on their profile Medal Wall in real time.
 */
export async function awardMedalToUser(params: {
  targetUserId: string;
  medal: {
    id: string;
    name: string;
    icon?: string;
    imageUrl?: string;
    source?: string;
    bg?: string;
    ring?: string;
    expiresAt?: number | null;
  };
}): Promise<{ syncedToCloud: boolean }> {
  const { targetUserId, medal } = params;
  if (!targetUserId || targetUserId.startsWith('u-')) {
    return { syncedToCloud: false };
  }
  const userRef = doc(db, USERS_COLLECTION, targetUserId);
  try {
    const snap = await withTimeout(getDoc(userRef), 6000);
    const existingData = snap.exists() ? (snap.data() as Partial<User>) : {};
    const nextMedalWall = appendReceivedMedal(existingData.medalWall, {
      ...medal,
      receivedAt: Date.now(),
    });
    await withTimeout(
      setDoc(
        userRef,
        stripUndefinedDeep({
          medalWall: nextMedalWall,
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      ),
      6000
    );
    return { syncedToCloud: true };
  } catch (error: any) {
    if (isFirestoreQuotaError(error) || error?.message === 'timeout') {
      console.warn('Firestore quota/timeout while awarding medal:', error);
      return { syncedToCloud: false };
    }
    handleFirestoreError(error, OperationType.UPDATE, `${USERS_COLLECTION}/${targetUserId}`);
    return { syncedToCloud: false };
  }
}

export async function ensureChatzoOfficialRoomInFirestore(
  currentUser?: Partial<User> | null
): Promise<void> {
  try {
    const isAdmin = Boolean(currentUser && isMainOfficialRoomAdmin(currentUser));
    if (!isAdmin) {
      try {
        const lastChecked = Number(localStorage.getItem('chatzo_official_room_checked_at_v1') || 0);
        if (Date.now() - lastChecked < 15 * 60 * 1000) {
          return;
        }
        localStorage.setItem('chatzo_official_room_checked_at_v1', String(Date.now()));
      } catch {}
    }

    const roomRef = doc(db, ROOMS_COLLECTION, CHATZO_OFFICIAL_ROOM_ID);
    const snap = await withTimeout(getDoc(roomRef), 4500);

    // Resolve Main Admin 78350001 real Firestore profile if available
    let resolvedMainAdminHost: User | null = null;
    if (currentUser && isMainOfficialRoomAdmin(currentUser)) {
      resolvedMainAdminHost = buildDefaultChatzoOfficialHost(currentUser);
    } else {
      try {
        const qMain = query(
          collection(db, USERS_COLLECTION),
          where('uniqueId', '==', CHATZO_OFFICIAL_MAIN_ADMIN_ID),
          limit(1)
        );
        const qSnap = await withTimeout(getDocs(qMain), 3500);
        if (!qSnap.empty) {
          const d = qSnap.docs[0].data() as Partial<User>;
          resolvedMainAdminHost = buildDefaultChatzoOfficialHost({
            ...d,
            id: qSnap.docs[0].id,
            uniqueId: CHATZO_OFFICIAL_MAIN_ADMIN_ID,
          });
        }
      } catch {
        // ignore lookup errors
      }
    }

    if (!snap.exists()) {
      const host = resolvedMainAdminHost || buildDefaultChatzoOfficialHost(currentUser);
      const initialSeats = buildEmptyOfficialSeats(CHATZO_OFFICIAL_SEAT_COUNT).map((s) => ({
        index: s.index,
        user: null,
        isMuted: false,
        isLocked: false,
        charisma: 0,
        charismaContributors: [],
      }));

      await setDoc(
        roomRef,
        stripUndefinedDeep({
          id: CHATZO_OFFICIAL_ROOM_ID,
          title: '👑 Chatzo Official Chatroom',
          description: 'Official 20-Seat Global Party Chatroom • Main Admin ID: 78350001',
          notice:
            '👑 Welcome to Chatzo Official Global Party Chatroom (20 Seats)! Main Admin ID: 78350001 — Only admins appointed by 78350001 can manage room controls.',
          category: 'Party',
          tag: '👑 Chatzo Official',
          tags: ['Official', 'Party', '20 Seats'],
          avatar: CHATZO_OFFICIAL_AVATAR,
          wallpaper: CHATZO_OFFICIAL_WALLPAPER,
          backgroundTemplate: 'bg-royal-crown',
          bgTheme: 'royal-crown',
          theme: 'Royal Crown Stage',
          host: {
            id: host.id,
            uniqueId: CHATZO_OFFICIAL_MAIN_ADMIN_ID,
            name: host.name,
            username: host.username,
            avatar: host.avatar,
            level: host.level,
            vipLevel: host.vipLevel,
            vipTier: host.vipTier,
            role: 'superadmin',
            isAdmin: true,
            isOfficialAdmin: true,
            isOfficialVerified: true,
          },
          hostUid: host.id,
          hostCustomId: CHATZO_OFFICIAL_MAIN_ADMIN_ID,
          hostName: host.name,
          hostUsername: host.username,
          hostAvatar: host.avatar,
          seats: initialSeats,
          level: CHATZO_OFFICIAL_ROOM_LEVEL,
          roomLevel: CHATZO_OFFICIAL_ROOM_LEVEL,
          exp: 0,
          roomPoints: 0,
          nextLevelExp: getRoomNextLevelExp(CHATZO_OFFICIAL_ROOM_LEVEL),
          roomLevelResetV1: true,
          seatCapacity: CHATZO_OFFICIAL_SEAT_COUNT,
          onlineCount: 1,
          isLive: true,
          isRealUserRoom: true,
          isOfficialChatroom: true,
          isOfficialOffice: false,
          isPinnedTop: true,
          isVipOnly: false,
          isCharismaVisible: true,
          lockMode: 'public',
          seatMode: 'free',
          adminOnlyMusic: true,
          roomAdmins: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      );
      return;
    }

    // Existing official room: ensure 20 seats, top-pin flag, and sync real 78350001 host info if needed
    const data = snap.data() as Record<string, any>;
    const existingSeats: any[] = Array.isArray(data.seats) ? [...data.seats] : [];
    let needsUpdate = false;
    const patch: Record<string, any> = {};

    if (existingSeats.length < CHATZO_OFFICIAL_SEAT_COUNT) {
      while (existingSeats.length < CHATZO_OFFICIAL_SEAT_COUNT) {
        existingSeats.push({
          index: existingSeats.length,
          user: null,
          isMuted: false,
          isLocked: false,
          charisma: 0,
          charismaContributors: [],
        });
      }
      patch.seats = existingSeats;
      needsUpdate = true;
    }

    if (Number(data.seatCapacity) !== CHATZO_OFFICIAL_SEAT_COUNT) {
      patch.seatCapacity = CHATZO_OFFICIAL_SEAT_COUNT;
      needsUpdate = true;
    }
    if (data.isOfficialChatroom !== true) {
      patch.isOfficialChatroom = true;
      needsUpdate = true;
    }
    if (data.isOfficialOffice === true) {
      patch.isOfficialOffice = false;
      needsUpdate = true;
    }
    if (data.isPinnedTop !== true) {
      patch.isPinnedTop = true;
      needsUpdate = true;
    }
    if (data.isLive === false) {
      patch.isLive = true;
      needsUpdate = true;
    }
    const preservedPoints = getSafeRoomPoints(data);
    const preservedProgress = calculateRoomLevelProgress(preservedPoints);
    const preservedLevel = Math.max(
      clampRoomLevel(Number(data.level ?? data.roomLevel ?? 0) || 0),
      preservedProgress.currentLevel
    );
    if (
      data.roomLevelResetV1 !== true ||
      Number(data.roomPoints) !== preservedPoints ||
      Number(data.exp) !== preservedPoints ||
      Number(data.level) !== preservedLevel ||
      Number(data.roomLevel) !== preservedLevel ||
      Number(data.nextLevelExp) !== preservedProgress.nextLevelPoints
    ) {
      patch.level = preservedLevel;
      patch.roomLevel = preservedLevel;
      patch.exp = preservedPoints;
      patch.roomPoints = preservedPoints;
      patch.nextLevelExp = preservedProgress.nextLevelPoints;
      patch.roomLevelResetV1 = true;
      needsUpdate = true;
    }
    if (String(data.hostCustomId || '').trim() !== CHATZO_OFFICIAL_MAIN_ADMIN_ID) {
      patch.hostCustomId = CHATZO_OFFICIAL_MAIN_ADMIN_ID;
      needsUpdate = true;
    }
    if (!data.avatar || String(data.avatar).startsWith('data:image/svg+xml')) {
      patch.avatar = CHATZO_OFFICIAL_AVATAR;
      needsUpdate = true;
    }
    if (!data.wallpaper || String(data.wallpaper).startsWith('data:image/svg+xml')) {
      patch.wallpaper = CHATZO_OFFICIAL_WALLPAPER;
      patch.backgroundTemplate = 'bg-royal-crown';
      patch.bgTheme = 'royal-crown';
      patch.theme = 'Royal Crown Stage';
      needsUpdate = true;
    }
    if (
      resolvedMainAdminHost &&
      (!data.hostUid ||
        String(data.hostUid).startsWith('master-') ||
        (currentUser && isMainOfficialRoomAdmin(currentUser) && data.hostUid !== resolvedMainAdminHost.id))
    ) {
      patch.host = {
        id: resolvedMainAdminHost.id,
        uniqueId: CHATZO_OFFICIAL_MAIN_ADMIN_ID,
        name: resolvedMainAdminHost.name,
        username: resolvedMainAdminHost.username,
        avatar: resolvedMainAdminHost.avatar,
        level: resolvedMainAdminHost.level,
        vipLevel: resolvedMainAdminHost.vipLevel,
        vipTier: resolvedMainAdminHost.vipTier,
        role: 'superadmin',
        isAdmin: true,
        isOfficialAdmin: true,
        isOfficialVerified: true,
      };
      patch.hostUid = resolvedMainAdminHost.id;
      patch.hostCustomId = CHATZO_OFFICIAL_MAIN_ADMIN_ID;
      patch.hostName = resolvedMainAdminHost.name;
      patch.hostUsername = resolvedMainAdminHost.username;
      patch.hostAvatar = resolvedMainAdminHost.avatar;
      needsUpdate = true;
    }

    if (needsUpdate) {
      patch.updatedAt = serverTimestamp();
      await updateDoc(roomRef, stripUndefinedDeep(patch)).catch(() => {});
    }
  } catch (err) {
    console.warn('ensureChatzoOfficialRoomInFirestore notice:', err);
  }
}

/**
 * Subscribe to live rooms globally across all users
 */
export function subscribeToLiveRooms(onRoomsUpdate: (rooms: any[]) => void) {
  const roomsRef = query(collection(db, ROOMS_COLLECTION), limit(40));
  return onSnapshot(
    roomsRef,
    (snapshot) => {
      const rooms: any[] = [];
      const seenRoomIds = new Set<string>();
      const seenHostUids = new Set<string>();

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const docId = docSnap.id;
        const hostUid = String(data.hostUid || data.host?.id || '').trim();
        const isOfficialChatroomDoc =
          docId === CHATZO_OFFICIAL_ROOM_ID || Boolean(data.isOfficialChatroom);

        // Filter out only explicitly closed rooms or legacy mock/fake rooms (never filter Chatzo Official Chatroom)
        const isClosed = !isOfficialChatroomDoc && data.isLive === false;
        const isLegacyMockRoom =
          !isOfficialChatroomDoc &&
          (docId.startsWith('room-') ||
            docId.startsWith('mock-') ||
            docId.startsWith('fake-') ||
            (hostUid && isFakeUserId(hostUid) && hostUid !== 'u-me'));

        if (isClosed || isLegacyMockRoom) {
          return;
        }

        const dedupeHostKey =
          hostUid && hostUid !== 'u-me' && hostUid !== 'host-id' ? hostUid : docId;

        if (isOfficialChatroomDoc) {
          if (!seenRoomIds.has(docId)) {
            seenRoomIds.add(docId);
            rooms.push({ id: docId, ...data, isOfficialChatroom: true, isPinnedTop: true });
          }
          return;
        }

        if (!seenRoomIds.has(docId) && !seenHostUids.has(dedupeHostKey)) {
          seenRoomIds.add(docId);
          seenHostUids.add(dedupeHostKey);
          rooms.push({ id: docId, ...data });
        }
      });

      onRoomsUpdate(rooms);
    },
    (err) => {
      console.warn('Live rooms listener notice:', err?.message || err);
    }
  );
}

/**
 * Create or update the user's single live chatroom (1 room per user)
 */
export async function createLiveChatroom(hostUser: User, roomTitle?: string): Promise<string> {
  const hostUid = hostUser?.id || 'host-id';
  const roomId = `user_room_${hostUid}`;
  const title = roomTitle?.trim() || `${hostUser?.name || 'Chatzo'}'s Room`;
  const safeHostObj = {
    id: hostUid,
    uniqueId: hostUser?.uniqueId || '783501',
    name: hostUser?.name || 'Chatzo Host',
    username: hostUser?.username || 'chatzo_host',
    avatar: hostUser?.avatar || '',
    level: hostUser?.level || 1,
    vipLevel: hostUser?.vipLevel || 0,
    vipTier: hostUser?.vipTier || 'none',
    role: hostUser?.role || 'user',
    avatarFrame: hostUser?.avatarFrame || '',
    badges: Array.isArray(hostUser?.badges) ? hostUser.badges : [],
  };

  let existingRoomData: Record<string, any> | null = null;
  try {
    const existingSnap = await withTimeout(getDoc(doc(db, ROOMS_COLLECTION, roomId)), 3000);
    if (existingSnap.exists()) {
      existingRoomData = existingSnap.data() as Record<string, any>;
    }
  } catch {}

  const seatCount = Math.max(8, Number(existingRoomData?.seatCapacity) || 8);
  const initialSeats = Array.from({ length: seatCount }, (_, i) => ({
    index: i,
    uid: null,
    name: null,
    avatar: null,
    user: null,
    isMuted: false,
    isLocked: false,
    locked: false,
  }));

  const preservedPoints = getSafeRoomPoints(existingRoomData);
  const preservedProgress = calculateRoomLevelProgress(preservedPoints);
  const preservedLevel = Math.max(
    clampRoomLevel(Number(existingRoomData?.level ?? existingRoomData?.roomLevel ?? 0) || 0),
    preservedProgress.currentLevel
  );

  await setDoc(
    doc(db, ROOMS_COLLECTION, roomId),
    stripUndefinedDeep({
      title: existingRoomData?.title || title,
      host: safeHostObj,
      hostUid: hostUid,
      hostCustomId: hostUser?.uniqueId || '783501',
      hostName: hostUser?.name || 'Chatzo Host',
      hostAvatar: hostUser?.avatar || '',
      isLive: true,
      isRealUserRoom: true,
      seats: initialSeats,
      category: existingRoomData?.category || 'Party',
      level: preservedLevel,
      roomLevel: preservedLevel,
      exp: preservedPoints,
      roomPoints: preservedPoints,
      nextLevelExp: preservedProgress.nextLevelPoints,
      roomLevelResetV1: true,
      ...(existingRoomData?.dailyRoomStats ? { dailyRoomStats: existingRoomData.dailyRoomStats } : {}),
      seatCapacity: seatCount,
      ...(existingRoomData?.createdAt ? {} : { createdAt: serverTimestamp() }),
      updatedAt: serverTimestamp(),
    }),
    { merge: true }
  );

  return roomId;
}

// =========================================================================
// AUTH ACTIONS
// =========================================================================

function formatGoogleAuthError(err: any): string {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || err || '');
  const lowerMsg = msg.toLowerCase();

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    code === '12501' ||
    code === '16' ||
    lowerMsg.includes('cancel') ||
    lowerMsg.includes('closed') ||
    lowerMsg.includes('dismissed')
  ) {
    return 'Google Sign-In was cancelled. Please select your Gmail account to continue.';
  }

  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by your browser. Please allow popups and try again.';
  }

  if (code === 'auth/unauthorized-domain' || lowerMsg.includes('unauthorized-domain')) {
    const currentHost =
      typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : '';
    return currentHost
      ? `Domain "${currentHost}" is not authorized for Google Sign-In in Firebase Console.`
      : 'This preview or web domain is not authorized for Google Sign-In in Firebase Console.';
  }

  if (code === 'auth/operation-not-allowed') {
    return 'Google Sign-In is not enabled in Firebase Authentication settings.';
  }

  if (code === 'auth/network-request-failed' || lowerMsg.includes('network')) {
    return 'Network error during Google Sign-In. Please check your internet connection and try again.';
  }

  if (code === 'auth/account-exists-with-different-credential') {
    return 'This email is already linked with another sign-in method. Please sign in with Google.';
  }

  if (msg && msg.trim().length > 0 && msg.trim().length < 180) {
    return msg;
  }

  return 'Google Sign-In failed. Please try again with a valid Gmail account.';
}

/**
 * Real Google / Gmail Authentication ONLY.
 * - Native Capacitor (Android/iOS): FirebaseAuthentication.signInWithGoogle({ useCredentialManager: false })
 *   -> GoogleAuthProvider.credential(idToken) -> signInWithCredential(auth, credential)
 * - Web / Preview: signInWithPopup(auth, googleProvider)
 * Never creates a dummy, guest, or typed-text user ID on cancellation or failure.
 */
export async function loginWithGoogle(hintEmail?: string): Promise<{
  success: boolean;
  user?: User;
  error?: string;
  isNewUser?: boolean;
}> {
  try {
    let firebaseUser: FirebaseUser | null = null;
    const cleanHint = (hintEmail || '').trim().toLowerCase();

    if (Capacitor.isNativePlatform()) {
      const nativeResult = await FirebaseAuthentication.signInWithGoogle({
        useCredentialManager: false,
      });
      const idToken = nativeResult?.credential?.idToken;
      if (!idToken) {
        return {
          success: false,
          error: 'Google Sign-In was cancelled or did not return a verified Google token.',
        };
      }
      const credential = GoogleAuthProvider.credential(idToken);
      const userCredential = await signInWithCredential(auth, credential);
      firebaseUser = userCredential.user;
    } else {
      const provider = new GoogleAuthProvider();
      provider.addScope('email');
      provider.addScope('profile');
      provider.setCustomParameters(
        cleanHint
          ? { prompt: 'select_account', login_hint: cleanHint }
          : { prompt: 'select_account' }
      );
      const userCredential = await signInWithPopup(auth, provider);
      firebaseUser = userCredential.user;
    }

    const verifiedEmail = (firebaseUser?.email || '').trim().toLowerCase();
    if (!firebaseUser || !firebaseUser.uid || !verifiedEmail || !verifiedEmail.includes('@')) {
      await signOut(auth).catch(() => {});
      return {
        success: false,
        error: 'Google account verification failed. Only a verified Gmail / Google account can sign in.',
      };
    }

    const appUser = await syncUserProfileInFirestore(firebaseUser);
    return {
      success: true,
      user: appUser,
      isNewUser: !appUser.isProfileCompleted,
    };
  } catch (err: any) {
    return {
      success: false,
      error: formatGoogleAuthError(err),
    };
  }
}

export async function logoutUser(): Promise<void> {
  clearSessionUserCache();
  try {
    localStorage.removeItem('chatzo_current_user');
  } catch {}
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut().catch(() => {});
  }
  await signOut(auth);
}

export function listenToAuthState(onUserChanged: (firebaseUser: FirebaseUser | null) => void) {
  return onAuthStateChanged(auth, onUserChanged);
}

const FAKE_USER_EXACT_IDS = new Set<string>([
  'u-1',
  'u-2',
  'u-3',
  'u-4',
  'u-5',
  'u-raja',
  'u-vishu',
  'u-sara',
  'u-rakibul',
  'u-me',
  'user-ali-monarch',
  'user-zara-queen',
  'user-kabir-sheikh',
  'user-aarav-legend',
  'user-priya-star',
  'room-bot-1',
  'room-bot-2',
  'admin-test',
]);

const FAKE_SAMPLE_UNIQUE_IDS = new Set<string>([
  '78351001',
  '78351002',
  '78351003',
  '78351004',
  '78351005',
  '78351006',
  '78351007',
]);

const FAKE_SAMPLE_USERNAMES = new Set<string>([
  'zara_queen',
  'kabir_rockstar',
  'pooja_sharma',
  'dev_music',
  'riya_mystic',
  'raja_01',
  'vishu_hero',
  'sara_rose',
  'rakibul_star',
]);

export function isFakeUserId(uid: string): boolean {
  const lowerId = String(uid || '').toLowerCase().trim();
  return (
    FAKE_USER_EXACT_IDS.has(lowerId) ||
    lowerId.startsWith('aud-') ||
    lowerId.startsWith('audience-sim-') ||
    lowerId.startsWith('room-bot-') ||
    lowerId.startsWith('admin-') ||
    lowerId.startsWith('mock-') ||
    lowerId.startsWith('fake-') ||
    lowerId.startsWith('test-') ||
    lowerId.startsWith('guest') ||
    /^u-\d+$/.test(lowerId) ||
    /^u\d+$/.test(lowerId)
  );
}

export function isFakeUserRecord(
  uid: string,
  data?: Partial<User> | null,
  options?: { checkMissingEmail?: boolean }
): boolean {
  const email = String(data?.email || '').toLowerCase().trim();
  const uniqueId = String(data?.uniqueId || '').trim();
  const username = String(data?.username || '').toLowerCase().trim();

  // Never classify the official Super Admin as fake
  if (email === 'alimansuri7835@gmail.com' || uniqueId === '78350001' || data?.role === 'superadmin') {
    return false;
  }

  if (isFakeUserId(uid)) {
    return true;
  }

  if (FAKE_SAMPLE_UNIQUE_IDS.has(uniqueId) && (!email || FAKE_SAMPLE_USERNAMES.has(username))) {
    return true;
  }

  if (
    email &&
    (email.endsWith('@example.com') || email.endsWith('@test.com') || email.endsWith('@fake.com'))
  ) {
    return true;
  }

  if (options?.checkMissingEmail && (!email || !email.includes('@'))) {
    return true;
  }

  return false;
}

function scrubLocalFakeCaches(): void {
  try {
    if (!localStorage.getItem('chatzo_cleanup_fake_local_v1')) {
      localStorage.removeItem('chatzo_recent_rooms_24h');
      localStorage.removeItem('chatzo-rocket-global-leaderboard');
      localStorage.removeItem('chatzo-rocket-global-notifs');

      const rawRecent = localStorage.getItem('chatzo_recent_accounts');
      if (rawRecent) {
        try {
          const parsed = JSON.parse(rawRecent);
          if (Array.isArray(parsed)) {
            const realOnly = parsed.filter(
              (acc: any) =>
                acc &&
                typeof acc.email === 'string' &&
                acc.email.includes('@') &&
                !isFakeUserRecord(acc.id || '', acc)
            );
            localStorage.setItem('chatzo_recent_accounts', JSON.stringify(realOnly));
          }
        } catch {
          localStorage.removeItem('chatzo_recent_accounts');
        }
      }

      const rawCache = localStorage.getItem(PROFILE_CACHE_STORAGE_KEY);
      if (rawCache) {
        try {
          const cacheMap = JSON.parse(rawCache) as Record<string, any>;
          const cleanedMap: Record<string, any> = {};
          Object.entries(cacheMap).forEach(([k, v]) => {
            if (v && typeof v.email === 'string' && v.email.includes('@') && !isFakeUserRecord(v.id || k, v)) {
              cleanedMap[k] = v;
            }
          });
          localStorage.setItem(PROFILE_CACHE_STORAGE_KEY, JSON.stringify(cleanedMap));
        } catch {
          localStorage.removeItem(PROFILE_CACHE_STORAGE_KEY);
        }
      }

      localStorage.setItem('chatzo_cleanup_fake_local_v1', '1');
    }
  } catch {}
}

let cleanupInFlightPromise: Promise<{ roomsCleanedNow: boolean; fakeUsersCleanedNow: boolean }> | null = null;

/**
 * One-time idempotent cleanup across legacy fake Firestore `rooms`, `direct_chats` bot entries,
 * and (when authenticated as Super Admin) fake/test docs in `users`.
 * NEVER deletes real user rooms (`user_room_*` or `isRealUserRoom === true`).
 */
export async function runOneTimeFakeIdsAndRoomsCleanup(
  currentUserUid?: string,
  currentUserEmail?: string
): Promise<{ roomsCleanedNow: boolean; fakeUsersCleanedNow: boolean }> {
  scrubLocalFakeCaches();

  const isSuperAdmin =
    (currentUserEmail || '').toLowerCase().trim() === 'alimansuri7835@gmail.com' &&
    Boolean(auth.currentUser);

  try {
    const localDoneKey = isSuperAdmin
      ? 'chatzo_cleanup_admin_done_v1'
      : 'chatzo_cleanup_done_v1';
    if (localStorage.getItem(localDoneKey) === '1') {
      return { roomsCleanedNow: false, fakeUsersCleanedNow: false };
    }
  } catch {}

  if (cleanupInFlightPromise) {
    return cleanupInFlightPromise;
  }

  cleanupInFlightPromise = (async () => {
    const roomsCleanedNow = false;
    let fakeUsersCleanedNow = false;

    try {
      const markerRef = doc(db, 'system_counters', 'cleanup_all_fake_and_rooms_v1');
      const markerSnap = await withTimeout(getDoc(markerRef), 3000);
      const markerData = markerSnap.exists() ? markerSnap.data() : {};

      // 1. Delete ONLY legacy fake/seeded rooms (never delete real user rooms starting with `user_room_`)
      if (!markerData?.roomsCleaned) {
        const roomsSnap = await withTimeout(getDocs(collection(db, ROOMS_COLLECTION)), 4500);
        const subNames = ['messages', 'members', 'signals', 'voice_signals', 'game_state'];

        const legacyFakeRooms = roomsSnap.docs.filter((roomDoc) => {
          const rData = roomDoc.data() as Record<string, any>;
          const hostUid = String(rData?.hostUid || rData?.host?.id || '').trim();
          if (
            roomDoc.id === CHATZO_OFFICIAL_ROOM_ID ||
            rData?.isOfficialChatroom === true ||
            roomDoc.id.startsWith('user_room_') ||
            rData?.isRealUserRoom === true
          ) {
            return false;
          }
          return (
            roomDoc.id.startsWith('room-') ||
            roomDoc.id.startsWith('mock-') ||
            roomDoc.id.startsWith('fake-') ||
            (hostUid && isFakeUserId(hostUid))
          );
        });

        await Promise.all(
          legacyFakeRooms.map(async (roomDoc) => {
            await Promise.all(
              subNames.map(async (subName) => {
                try {
                  const subSnap = await getDocs(collection(db, ROOMS_COLLECTION, roomDoc.id, subName));
                  await Promise.all(
                    subSnap.docs.map((subDoc) =>
                      deleteDoc(doc(db, ROOMS_COLLECTION, roomDoc.id, subName, subDoc.id)).catch(() => {})
                    )
                  );
                } catch {}
              })
            );
            await deleteDoc(doc(db, ROOMS_COLLECTION, roomDoc.id)).catch(() => {});
          })
        );

        try {
          const chatsSnap = await getDocs(collection(db, 'direct_chats'));
          await Promise.all(
            chatsSnap.docs.map(async (chatDoc) => {
              const cData = chatDoc.data() as any;
              const parts: string[] = Array.isArray(cData?.participants) ? cData.participants : [];
              const isFakeChat =
                chatDoc.id.startsWith('conv-cr-') ||
                ['conv-1', 'conv-2', 'conv-3', 'conv-req-1'].includes(chatDoc.id) ||
                parts.some((p) => isFakeUserId(String(p)));
              if (isFakeChat) {
                await deleteDoc(doc(db, 'direct_chats', chatDoc.id)).catch(() => {});
              }
            })
          );
        } catch {}

        await setDoc(
          markerRef,
          {
            roomsCleaned: true,
            roomsDeletedCount: legacyFakeRooms.length,
            roomsCleanedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => {});
      }

      // 2. Wipe all fake/mock user profiles from Firestore `users` (Super Admin only per firestore.rules)
      if (isSuperAdmin && !markerData?.fakeUsersCleaned) {
        const usersSnap = await withTimeout(getDocs(collection(db, USERS_COLLECTION)), 4500);
        let deletedUsersCount = 0;

        await Promise.all(
          usersSnap.docs.map(async (uDoc) => {
            if (uDoc.id === currentUserUid) return;
            const uData = uDoc.data() as Partial<User>;
            if (isFakeUserRecord(uDoc.id, uData, { checkMissingEmail: true })) {
              try {
                await deleteDoc(doc(db, USERS_COLLECTION, uDoc.id));
                deletedUsersCount += 1;
              } catch {}
            }
          })
        );

        await setDoc(
          markerRef,
          {
            fakeUsersCleaned: true,
            fakeUsersDeletedCount: deletedUsersCount,
            fakeUsersCleanedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch(() => {});
        fakeUsersCleanedNow = true;
      }

      try {
        localStorage.setItem(
          isSuperAdmin ? 'chatzo_cleanup_admin_done_v1' : 'chatzo_cleanup_done_v1',
          '1'
        );
      } catch {}
    } catch (err) {
      console.warn('One-time cleanup notice:', err);
    } finally {
      cleanupInFlightPromise = null;
    }

    return { roomsCleanedNow, fakeUsersCleanedNow };
  })();

  return cleanupInFlightPromise;
}

/**
 * Checks whether an 8-digit uniqueId is already owned by any other Firestore user document.
 */
export async function isUniqueIdOwnedByAnotherUser(
  uniqueId: string,
  excludeUid?: string
): Promise<boolean> {
  const cleanId = String(uniqueId || '').trim();
  if (!cleanId) return false;
  try {
    const usersRef = collection(db, USERS_COLLECTION);
    const numVal = Number(cleanId);
    const [strSnap, numSnap] = await Promise.all([
      withTimeout(getDocs(query(usersRef, where('uniqueId', '==', cleanId), limit(5))), 4000),
      Number.isSafeInteger(numVal)
        ? withTimeout(getDocs(query(usersRef, where('uniqueId', '==', numVal), limit(5))), 4000)
        : Promise.resolve(null),
    ]);
    const inStr = strSnap.docs.some((d) => !excludeUid || d.id !== excludeUid);
    const inNum = Boolean(numSnap?.docs.some((d) => !excludeUid || d.id !== excludeUid));
    return inStr || inNum;
  } catch {
    return false;
  }
}

/**
 * Propagates a user's updated 8-digit uniqueId across active rooms (host, admins, seats, members)
 * so chatroom avatars, profiles, and seats immediately show the new ID everywhere.
 */
export async function propagateUserUniqueIdAcrossRooms(
  targetUid: string,
  newUniqueId: string
): Promise<void> {
  if (!targetUid || !newUniqueId) return;
  try {
    const roomsSnap = await withTimeout(
      getDocs(query(collection(db, ROOMS_COLLECTION), limit(60))),
      5000
    );

    await Promise.all(
      roomsSnap.docs.map(async (roomDoc) => {
        const data = roomDoc.data() as Record<string, any>;
        const patch: Record<string, any> = {};

        if (data.host && (data.host.id === targetUid || data.hostId === targetUid)) {
          patch.host = { ...data.host, uniqueId: newUniqueId };
        }

        if (Array.isArray(data.admins)) {
          let adminsChanged = false;
          const nextAdmins = data.admins.map((a: any) => {
            if (a && (a.id === targetUid || a.uid === targetUid) && a.uniqueId !== newUniqueId) {
              adminsChanged = true;
              return { ...a, uniqueId: newUniqueId };
            }
            return a;
          });
          if (adminsChanged) {
            patch.admins = nextAdmins;
          }
        }

        if (Array.isArray(data.seats)) {
          let seatsChanged = false;
          const nextSeats = data.seats.map((s: any) => {
            if (s?.user && (s.user.id === targetUid || s.user.uid === targetUid)) {
              if (s.user.uniqueId !== newUniqueId) {
                seatsChanged = true;
                return {
                  ...s,
                  user: { ...s.user, uniqueId: newUniqueId },
                };
              }
            }
            return s;
          });
          if (seatsChanged) {
            patch.seats = nextSeats;
          }
        }

        if (Object.keys(patch).length > 0) {
          await setDoc(doc(db, ROOMS_COLLECTION, roomDoc.id), patch, { merge: true }).catch(
            () => {}
          );
        }

        // Update member presence doc if user is currently inside this room
        try {
          const memberRef = doc(db, ROOMS_COLLECTION, roomDoc.id, 'members', targetUid);
          const memberSnap = await withTimeout(getDoc(memberRef), 2500);
          if (memberSnap.exists()) {
            await setDoc(
              memberRef,
              { uniqueId: newUniqueId, userId: newUniqueId },
              { merge: true }
            ).catch(() => {});
          }
        } catch {
          // Non-fatal
        }

        // Update any subcollection seat doc occupied by targetUid
        try {
          const seatsSubSnap = await withTimeout(
            getDocs(
              query(
                collection(db, ROOMS_COLLECTION, roomDoc.id, 'seats'),
                where('uid', '==', targetUid),
                limit(4)
              )
            ),
            2500
          );
          await Promise.all(
            seatsSubSnap.docs.map((seatDoc) =>
              setDoc(
                seatDoc.ref,
                { uniqueId: newUniqueId, userId: newUniqueId },
                { merge: true }
              ).catch(() => {})
            )
          );
        } catch {
          // Non-fatal
        }
      })
    );
  } catch (err) {
    console.warn('Room uniqueId propagation notice:', err);
  }
}

async function bumpUserIdCounterFloor(minSeq: number): Promise<void> {
  if (!Number.isFinite(minSeq) || minSeq <= 0) return;
  try {
    const counterRef = doc(db, 'system_counters', 'user_ids');
    await withTimeout(
      runTransaction(db, async (tx) => {
        const snap = await tx.get(counterRef);
        const currentSeq = snap.exists() ? Math.max(1, Number(snap.data()?.lastSeq) || 1) : 1;
        if (currentSeq < minSeq) {
          tx.set(
            counterRef,
            {
              lastSeq: minSeq,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
      }),
      4500
    );
  } catch {
    // Non-fatal
  }
}

let nimiMigrationInFlight: Promise<{
  migrated: boolean;
  migratedUid?: string;
  newUniqueId?: string;
}> | null = null;

/**
 * One-time idempotent repair: fixes the duplicate 78350002 ID shared by Nimi and Tera Fitoor
 * by moving Nimi's account to unused ID 78350005 across Firestore users, rooms, and counters.
 */
export async function repairDuplicateNimiIdTo78350005(): Promise<{
  migrated: boolean;
  migratedUid?: string;
  newUniqueId?: string;
}> {
  if (nimiMigrationInFlight) return nimiMigrationInFlight;

  const LS_KEY = 'chatzo_nimi_id_78350005_done_v1';
  try {
    if (localStorage.getItem(LS_KEY) === '1') {
      return { migrated: false };
    }
  } catch {}

  nimiMigrationInFlight = (async () => {
    try {
      const markerRef = doc(db, 'system_counters', 'nimi_id_migration_78350005');
      const markerSnap = await withTimeout(getDoc(markerRef), 3500);
      if (markerSnap.exists() && markerSnap.data()?.done === true) {
        try {
          localStorage.setItem(LS_KEY, '1');
        } catch {}
        return {
          migrated: false,
          migratedUid: String(markerSnap.data()?.migratedUid || ''),
          newUniqueId: '78350005',
        };
      }

      const usersRef = collection(db, USERS_COLLECTION);

      // 1. Check if 78350005 is already assigned
      const existing5Snap = await withTimeout(
        getDocs(query(usersRef, where('uniqueId', '==', '78350005'), limit(3))),
        4000
      );
      if (!existing5Snap.empty) {
        const nimiAlready5 = existing5Snap.docs.find((d) => {
          const n = String(d.data()?.name || '').trim().toLowerCase();
          return n === 'nimi' || n.startsWith('nimi ');
        });
        if (nimiAlready5) {
          await setDoc(
            markerRef,
            {
              done: true,
              migratedUid: nimiAlready5.id,
              oldUniqueId: '78350002',
              newUniqueId: '78350005',
              completedAt: serverTimestamp(),
            },
            { merge: true }
          ).catch(() => {});
          try {
            localStorage.setItem(LS_KEY, '1');
          } catch {}
          return { migrated: false, migratedUid: nimiAlready5.id, newUniqueId: '78350005' };
        }
        // Someone else already owns 78350005 — never overwrite
        return { migrated: false };
      }

      // 2. Find accounts currently holding 78350002 (string or numeric)
      const [strSnap, numSnap] = await Promise.all([
        withTimeout(getDocs(query(usersRef, where('uniqueId', '==', '78350002'), limit(10))), 4000),
        withTimeout(getDocs(query(usersRef, where('uniqueId', '==', 78350002), limit(10))), 4000),
      ]);

      const mergedById = new Map<string, Record<string, any>>();
      strSnap.docs.forEach((d) => mergedById.set(d.id, d.data()));
      numSnap.docs.forEach((d) => mergedById.set(d.id, d.data()));

      // Match Nimi specifically (never touch Tera Fitoor)
      let nimiUid: string | null = null;
      for (const [docId, data] of mergedById.entries()) {
        const nameLower = String(data?.name || '').trim().toLowerCase();
        if (
          (nameLower === 'nimi' || nameLower.startsWith('nimi ')) &&
          !nameLower.includes('tera fitoor')
        ) {
          nimiUid = docId;
          break;
        }
      }

      if (!nimiUid) {
        return { migrated: false };
      }

      // 3. Update Nimi's user document to 78350005
      await withTimeout(
        setDoc(
          doc(db, USERS_COLLECTION, nimiUid),
          {
            uniqueId: '78350005',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ),
        5000
      );

      // 4. Propagate to rooms/seats/members & ensure counter floor >= 5
      await Promise.all([
        propagateUserUniqueIdAcrossRooms(nimiUid, '78350005'),
        bumpUserIdCounterFloor(5),
      ]);

      // 5. Clear search scan cache and persist one-time marker
      firestoreUsersScanCache = null;
      await setDoc(
        markerRef,
        {
          done: true,
          migratedUid: nimiUid,
          oldUniqueId: '78350002',
          newUniqueId: '78350005',
          completedAt: serverTimestamp(),
        },
        { merge: true }
      ).catch(() => {});

      try {
        localStorage.setItem(LS_KEY, '1');
      } catch {}

      return { migrated: true, migratedUid: nimiUid, newUniqueId: '78350005' };
    } catch (err) {
      console.warn('Nimi ID migration notice:', err);
      return { migrated: false };
    } finally {
      nimiMigrationInFlight = null;
    }
  })();

  return nimiMigrationInFlight;
}

export interface AdminUserIdDirectoryEntry {
  uid: string;
  uniqueId: string;
  name: string;
  email: string;
  avatar: string;
  charisma: number;
  level: number;
  role: OfficialUserRole;
}

export interface AdminDuplicateIdGroup {
  uniqueId: string;
  users: AdminUserIdDirectoryEntry[];
}

/**
 * Official Master Admin (78350001) helper: scans up to 200 user accounts and identifies
 * any duplicate 8-digit Chatzo IDs so they can be inspected and reassigned safely.
 */
export async function scanUsersAndDuplicateIdsForAdmin(): Promise<{
  users: AdminUserIdDirectoryEntry[];
  duplicates: AdminDuplicateIdGroup[];
}> {
  const usersRef = collection(db, USERS_COLLECTION);
  const snap = await withTimeout(getDocs(query(usersRef, limit(200))), 6000);

  const list: AdminUserIdDirectoryEntry[] = [];
  const byUniqueId = new Map<string, AdminUserIdDirectoryEntry[]>();

  snap.docs.forEach((d) => {
    const raw = d.data() as Record<string, any>;
    if (isFakeUserRecord(d.id, raw)) return;

    const uid = d.id;
    const uniqueId = String(raw.uniqueId || '').trim();
    const entry: AdminUserIdDirectoryEntry = {
      uid,
      uniqueId,
      name: String(raw.name || 'Chatzo User').trim(),
      email: String(raw.email || '').trim(),
      avatar: String(raw.avatar || DEFAULT_AVATAR_DATA_URI),
      charisma: Math.max(0, Number(raw.charisma || 0)),
      level: Math.max(0, Number(raw.level ?? raw.vipLevel ?? 0)),
      role: normalizeOfficialRole(raw.role),
    };
    list.push(entry);

    if (uniqueId) {
      const bucket = byUniqueId.get(uniqueId) || [];
      bucket.push(entry);
      byUniqueId.set(uniqueId, bucket);
    }
  });

  list.sort((a, b) => a.uniqueId.localeCompare(b.uniqueId));

  const duplicates: AdminDuplicateIdGroup[] = [];
  byUniqueId.forEach((users, uniqueId) => {
    if (users.length > 1) {
      duplicates.push({ uniqueId, users });
    }
  });
  duplicates.sort((a, b) => a.uniqueId.localeCompare(b.uniqueId));

  return { users: list, duplicates };
}

/**
 * Official Master Admin (78350001) action: reassigns a specific user's 8-digit Chatzo ID
 * with strict collision checking and propagation across rooms, seats, and counters.
 */
export async function changeUserUniqueIdByAdmin(params: {
  adminUser: { id?: string; uniqueId?: string; email?: string };
  targetUid: string;
  newUniqueId: string;
}): Promise<{ oldUniqueId: string; newUniqueId: string; targetName: string }> {
  const cleanAdminEmail = (auth.currentUser?.email || params.adminUser.email || '')
    .trim()
    .toLowerCase();
  const isOfficialMaster =
    String(params.adminUser.uniqueId || '').trim() === '78350001' ||
    cleanAdminEmail === 'alimansuri7835@gmail.com';
  if (!isOfficialMaster) {
    throw new Error('Only Official Master Admin (ID: 78350001) can change user IDs.');
  }

  const cleanNewId = String(params.newUniqueId || '').replace(/\D/g, '').trim();
  if (!/^7835\d{4}$/.test(cleanNewId)) {
    throw new Error('Enter a valid 8-digit Chatzo ID starting with 7835 (e.g. 78350005).');
  }
  if (cleanNewId === '78350001') {
    throw new Error('ID 78350001 is reserved strictly for Official Master Admin.');
  }

  const targetRef = doc(db, USERS_COLLECTION, params.targetUid);
  const targetSnap = await withTimeout(getDoc(targetRef), 5000);
  if (!targetSnap.exists()) {
    throw new Error('Target user account not found in Firestore.');
  }
  const targetData = targetSnap.data() as Record<string, any>;
  const oldUniqueId = String(targetData.uniqueId || '').trim();
  const targetName = String(targetData.name || 'Chatzo User').trim();

  if (oldUniqueId === cleanNewId) {
    throw new Error(`${targetName} already has ID ${cleanNewId}.`);
  }

  const takenByAnother = await isUniqueIdOwnedByAnotherUser(cleanNewId, params.targetUid);
  if (takenByAnother) {
    throw new Error(`ID ${cleanNewId} is already assigned to another user. Choose an unused ID.`);
  }

  await withTimeout(
    setDoc(
      targetRef,
      {
        uniqueId: cleanNewId,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ),
    5000
  );

  const suffixNum = Number(cleanNewId.slice(4));
  await Promise.all([
    propagateUserUniqueIdAcrossRooms(params.targetUid, cleanNewId),
    bumpUserIdCounterFloor(suffixNum),
  ]);

  firestoreUsersScanCache = null;

  // Send a polite in-app notification so the user knows their updated ID
  try {
    const notifRef = doc(collection(db, USERS_COLLECTION, params.targetUid, 'notifications'));
    await setDoc(notifRef, {
      id: notifRef.id,
      type: 'system',
      title: 'Chatzo ID Updated',
      message: `Your Chatzo ID has been officially updated from ${oldUniqueId || 'old ID'} to ${cleanNewId}.`,
      isRead: false,
      createdAt: serverTimestamp(),
      createdAtMs: Date.now(),
    });
  } catch {
    // Non-fatal
  }

  return { oldUniqueId, newUniqueId: cleanNewId, targetName };
}