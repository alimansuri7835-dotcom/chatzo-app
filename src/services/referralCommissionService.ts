import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  PayoutHistoryRecord,
  ReferralCommissionRecord,
  ReferralEligibleRole,
  TeamJoinInvite,
  TeamMemberRecord,
  User,
} from '../types';
import { OFFICIAL_MASTER_ADMIN_EMAIL, OFFICIAL_MASTER_ADMIN_ID } from './paidRechargeRequestService';
import { CHATZO_LOGO_URL } from '../utils/freshPlaceholders';

export const REFERRAL_COMMISSIONS_COLLECTION = 'referralCommissions';
export const TEAM_RECHARGES_COLLECTION = 'teamRecharges';
export const TEAM_MEMBERS_COLLECTION = 'teamMembers';
export const TEAM_INVITES_COLLECTION = 'teamInvites';
export const PAYOUT_HISTORY_COLLECTION = 'payoutHistory';
const USERS_COLLECTION = 'users';

const PENDING_REF_STORAGE_KEY = 'chatzo_pending_ref_code_v1';
const DISMISSED_FIRST_LOGIN_REF_PREFIX = 'chatzo_dismissed_ref_prompt_v1_';

const OFFICIAL_TIER_ROLES = new Set(['official', 'official_host']);

const HOST_TIER_ROLES = new Set(['host']);

export const ALL_PARTNER_ROLES = ['official_host', 'host', 'official'] as const;

function normalizeRoleString(role?: string | null): string {
  return String(role || '')
    .trim()
    .toLowerCase();
}

export function isReferralEligibleRole(role?: string | null): boolean {
  const norm = normalizeRoleString(role);
  return OFFICIAL_TIER_ROLES.has(norm) || HOST_TIER_ROLES.has(norm);
}

/**
 * Strictly resolves ONLY accounts explicitly assigned Official Host, Official, or Host role
 * into a canonical Firestore-compatible role ('host' | 'official'), or null.
 * Regular/new users and non-host roles never qualify.
 */
export function resolveCanonicalReferralRole(
  userLike?: Partial<User> | Record<string, any> | null
): ReferralEligibleRole | null {
  if (!userLike || typeof userLike !== 'object') return null;

  const rec = userLike as Record<string, any>;
  const normRole = normalizeRoleString(rec.role);
  if (OFFICIAL_TIER_ROLES.has(normRole)) return 'official';
  if (HOST_TIER_ROLES.has(normRole)) return 'host';

  return null;
}

export function isReferralEligibleUser(
  userLike?: Partial<User> | Record<string, any> | null
): boolean {
  return resolveCanonicalReferralRole(userLike) !== null;
}

export function getReferralRoleLabel(
  roleOrUser?: string | Partial<User> | Record<string, any> | null
): string {
  if (!roleOrUser) return 'Partner';

  const rec = typeof roleOrUser === 'object' ? (roleOrUser as Record<string, any>) : null;
  const rawRole =
    typeof roleOrUser === 'string'
      ? normalizeRoleString(roleOrUser)
      : normalizeRoleString(rec?.role);

  if (rawRole === 'official_host') return 'Official Host';
  if (rawRole === 'official') return 'Official';
  if (rawRole === 'host') return 'Host';
  return 'Partner';
}

export function buildReferralInviteLink(uniqueId: string): string {
  const cleanId = String(uniqueId || '').trim();
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://chatzo.app';
  return `${origin}/?ref=${encodeURIComponent(cleanId)}`;
}

/* ━━━━━━━━━━━━━━━━━━━━ URL ?ref= CAPTURE & PROMPT STORAGE ━━━━━━━━━━━━━━━━━━━━ */

export function captureReferralCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    const rawRef = (url.searchParams.get('ref') || '').trim();
    if (/^\d{6,10}$/.test(rawRef)) {
      localStorage.setItem(PENDING_REF_STORAGE_KEY, rawRef);
      return rawRef;
    }
  } catch {}
  return null;
}

export function getPendingReferralCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = (localStorage.getItem(PENDING_REF_STORAGE_KEY) || '').trim();
    return /^\d{6,10}$/.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function clearPendingReferralCode(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(PENDING_REF_STORAGE_KEY);
    const url = new URL(window.location.href);
    if (url.searchParams.has('ref')) {
      url.searchParams.delete('ref');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {}
}

export function hasDismissedFirstLoginRefPrompt(userId: string): boolean {
  if (typeof window === 'undefined' || !userId) return false;
  try {
    return localStorage.getItem(`${DISMISSED_FIRST_LOGIN_REF_PREFIX}${userId}`) === '1';
  } catch {
    return false;
  }
}

export function markDismissedFirstLoginRefPrompt(userId: string): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    localStorage.setItem(`${DISMISSED_FIRST_LOGIN_REF_PREFIX}${userId}`, '1');
  } catch {}
}

/* ━━━━━━━━━━━━━━━━━━━━ VALIDATION & FORMATTING HELPERS ━━━━━━━━━━━━━━━━━━━━ */

export function validateUpiId(upiId: string): boolean {
  const trimmed = String(upiId || '').trim();
  return /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/.test(trimmed);
}

export function validateIfscCode(ifsc: string): boolean {
  const clean = String(ifsc || '').trim().toUpperCase();
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(clean);
}

export function maskAccountNumber(accountNumber?: string | null): string {
  const digits = String(accountNumber || '').replace(/\s+/g, '');
  if (!digits) return '—';
  if (digits.length <= 4) return digits;
  return `••••${digits.slice(-4)}`;
}

function parseTimestampMs(val: any): number {
  if (!val) return 0;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val?.toMillis === 'function') {
    try {
      return val.toMillis();
    } catch {
      return 0;
    }
  }
  if (typeof val?.seconds === 'number') {
    return val.seconds * 1000;
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

/* ━━━━━━━━━━━━━━━━━━━━ INVITER LOOKUP & PERMANENT LINK ━━━━━━━━━━━━━━━━━━━━ */

function normalizeLookupId(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const strippedNumeric = trimmed.replace(/^(?:id[:\s#-]*|#)/i, '').trim();
  if (/^\d{6,10}$/.test(strippedNumeric)) {
    return strippedNumeric;
  }
  return trimmed;
}

export async function lookupUserDocByUniqueIdOrUid(
  idOrUid: string
): Promise<{ uid: string; data: Record<string, any> } | null> {
  const clean = normalizeLookupId(idOrUid);
  if (!clean) return null;

  const usersRef = collection(db, USERS_COLLECTION);

  if (/^\d{6,10}$/.test(clean)) {
    const numericVal = Number(clean);
    const queries = [
      query(usersRef, where('uniqueId', '==', clean), limit(3)),
      query(usersRef, where('userId', '==', clean), limit(3)),
    ];
    if (Number.isSafeInteger(numericVal)) {
      queries.push(
        query(usersRef, where('uniqueId', '==', numericVal), limit(3)),
        query(usersRef, where('userId', '==', numericVal), limit(3))
      );
    }

    for (const qRef of queries) {
      try {
        const snap = await getDocs(qRef);
        if (!snap.empty) {
          const docSnap = snap.docs[0];
          return { uid: docSnap.id, data: docSnap.data() as Record<string, any> };
        }
      } catch {
        // Continue to next matching strategy
      }
    }
  }

  try {
    const directSnap = await getDoc(doc(db, USERS_COLLECTION, clean));
    if (directSnap.exists()) {
      return { uid: directSnap.id, data: directSnap.data() as Record<string, any> };
    }
  } catch {
    // Fallback below
  }

  if (!/^\d{6,10}$/.test(clean)) {
    try {
      const uidFieldSnap = await getDocs(query(usersRef, where('userId', '==', clean), limit(2)));
      if (!uidFieldSnap.empty) {
        const docSnap = uidFieldSnap.docs[0];
        return { uid: docSnap.id, data: docSnap.data() as Record<string, any> };
      }
    } catch {
      // ignore
    }
  }

  return null;
}

export interface ResolvedInviterProfile {
  uid: string;
  uniqueId: string;
  name: string;
  avatar: string;
  role: ReferralEligibleRole;
  roleLabel: string;
  rawRole: string;
}

export type InviterLookupResult =
  | {
      status: 'eligible';
      inviter: ResolvedInviterProfile;
    }
  | {
      status: 'not_eligible';
      user: {
        uid: string;
        uniqueId: string;
        name: string;
        avatar: string;
        role: string;
      };
    }
  | {
      status: 'not_found';
    };

export async function lookupInviterWithStatus(
  inviterUniqueIdOrUid: string
): Promise<InviterLookupResult> {
  const found = await lookupUserDocByUniqueIdOrUid(inviterUniqueIdOrUid);
  if (!found) {
    return { status: 'not_found' };
  }

  const resolvedUniqueId = String(found.data?.uniqueId ?? found.data?.userId ?? found.uid).trim();
  const resolvedName = String(
    found.data?.name || found.data?.displayName || 'Chatzo Partner'
  ).trim();
  const resolvedAvatar = String(found.data?.avatar || found.data?.photoURL || '');
  const rawRole = String(found.data?.role || 'user');

  const canonicalRole = resolveCanonicalReferralRole(found.data);
  const roleLabel = getReferralRoleLabel(found.data);

  if (!canonicalRole) {
    return {
      status: 'not_eligible',
      user: {
        uid: found.uid,
        uniqueId: resolvedUniqueId,
        name: resolvedName,
        avatar: resolvedAvatar,
        role: rawRole,
      },
    };
  }

  return {
    status: 'eligible',
    inviter: {
      uid: found.uid,
      uniqueId: resolvedUniqueId,
      name: resolvedName,
      avatar: resolvedAvatar,
      role: canonicalRole,
      roleLabel,
      rawRole,
    },
  };
}

export async function lookupEligibleInviter(
  inviterUniqueIdOrUid: string
): Promise<ResolvedInviterProfile | null> {
  const result = await lookupInviterWithStatus(inviterUniqueIdOrUid);
  return result.status === 'eligible' ? result.inviter : null;
}

/**
 * Permanently links a user under a Host or Official (one-time immutable lock).
 * Persists membership on users/{memberUid}, users/{inviterUid}/teamMembers/{memberUid},
 * and top-level teamMembers/{inviterUid}_{memberUid}.
 */
export async function linkUserToReferralHost(params: {
  userId: string;
  inviterUniqueIdOrUid: string;
  linkedByAdmin?: boolean;
}): Promise<{
  inviterUid: string;
  inviterUniqueId: string;
  inviterName: string;
  inviterRole: ReferralEligibleRole;
  inviterRoleLabel: string;
  referredAtMs: number;
}> {
  const cleanUserId = String(params.userId || '').trim();
  const cleanCode = normalizeLookupId(params.inviterUniqueIdOrUid);

  if (!cleanUserId) {
    throw new Error('Please sign in first before linking a referral code.');
  }
  if (!cleanCode) {
    throw new Error('Please enter a valid 8-digit Host / Official ID.');
  }

  const lookup = await lookupInviterWithStatus(cleanCode);
  if (lookup.status === 'not_found') {
    throw new Error(`No Chatzo account found with ID "${cleanCode}".`);
  }
  if (lookup.status === 'not_eligible') {
    throw new Error(
      `${lookup.user.name} (ID ${lookup.user.uniqueId}) is registered on Chatzo, but does not have Host or Official status yet. Ask Master Admin (78350001) to approve them.`
    );
  }

  const resolvedInviter = lookup.inviter;
  if (resolvedInviter.uid === cleanUserId) {
    throw new Error('Self-referral is not allowed. You cannot use your own Chatzo ID.');
  }

  const userRef = doc(db, USERS_COLLECTION, cleanUserId);
  const inviterRef = doc(db, USERS_COLLECTION, resolvedInviter.uid);
  const nowMs = Date.now();
  const membershipDocId = `${resolvedInviter.uid}_${cleanUserId}`;

  const outcome = await runTransaction(db, async (tx) => {
    const [userSnap, inviterSnap] = await Promise.all([tx.get(userRef), tx.get(inviterRef)]);

    if (!userSnap.exists()) {
      throw new Error('Your Chatzo profile could not be found. Please re-login and try again.');
    }
    if (!inviterSnap.exists()) {
      throw new Error('Inviter account no longer exists.');
    }

    const userData = userSnap.data() as Record<string, any>;
    const inviterData = inviterSnap.data() as Record<string, any>;

    if (userData.referredBy) {
      throw new Error(
        `This account is already permanently linked under ${
          userData.referredByName || userData.referredByUniqueId || 'a Host/Official'
        }.`
      );
    }

    const buyerUniqueId = String(userData.uniqueId ?? userData.userId ?? '').trim();
    const inviterUniqueId = String(
      inviterData.uniqueId ?? inviterData.userId ?? resolvedInviter.uniqueId
    ).trim();
    if (buyerUniqueId && inviterUniqueId && buyerUniqueId === inviterUniqueId) {
      throw new Error('Self-referral is not allowed.');
    }

    const liveRole = resolveCanonicalReferralRole(inviterData) || resolvedInviter.role;
    const liveRoleLabel =
      resolveCanonicalReferralRole(inviterData)
        ? getReferralRoleLabel(inviterData)
        : resolvedInviter.roleLabel;
    const inviterName = String(
      inviterData.name || inviterData.displayName || resolvedInviter.name || 'Chatzo Partner'
    ).trim();
    const buyerName = String(userData.name || userData.displayName || 'Chatzo User').trim();
    const buyerAvatar = String(userData.avatar || userData.photoURL || '');

    tx.update(userRef, {
      referredBy: inviterSnap.id,
      referredByUniqueId: inviterUniqueId || inviterSnap.id,
      referredByName: inviterName,
      referredByRole: liveRole,
      referredAt: serverTimestamp(),
      referredAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });

    const teamMemberPayload = {
      id: membershipDocId,
      hostId: inviterSnap.id,
      inviterId: inviterSnap.id,
      hostUniqueId: inviterUniqueId || inviterSnap.id,
      hostName: inviterName,
      hostRole: liveRole,
      memberId: cleanUserId,
      memberUniqueId: buyerUniqueId || cleanUserId,
      memberName: buyerName,
      memberAvatar: buyerAvatar,
      joinedAt: serverTimestamp(),
      joinedAtMs: nowMs,
      status: 'active' as const,
      totalRechargeCoins: 0,
      totalCommissionCoins: 0,
      rechargeCount: 0,
      lastRechargeAtMs: 0,
      updatedAt: serverTimestamp(),
    };

    tx.set(
      doc(db, USERS_COLLECTION, inviterSnap.id, TEAM_MEMBERS_COLLECTION, cleanUserId),
      teamMemberPayload,
      { merge: true }
    );

    const notifRef = doc(
      db,
      USERS_COLLECTION,
      inviterSnap.id,
      'notifications',
      `team_join_${cleanUserId}`
    );
    tx.set(notifRef, {
      id: `team_join_${cleanUserId}`,
      type: 'team_member_joined',
      title: `🤝 New Team Member Joined!`,
      message: `${buyerName} (${buyerUniqueId || cleanUserId}) joined your team! You will earn 10% diamonds on their future recharges.`,
      read: false,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });

    return {
      inviterUid: inviterSnap.id,
      inviterUniqueId: inviterUniqueId || inviterSnap.id,
      inviterName,
      inviterRole: liveRole,
      inviterRoleLabel: liveRoleLabel,
      referredAtMs: nowMs,
      teamMemberPayload,
    };
  });

  // Mirror membership into top-level `teamMembers` collection (non-blocking)
  setDoc(doc(db, TEAM_MEMBERS_COLLECTION, membershipDocId), outcome.teamMemberPayload, {
    merge: true,
  }).catch(() => {});

  clearPendingReferralCode();
  return {
    inviterUid: outcome.inviterUid,
    inviterUniqueId: outcome.inviterUniqueId,
    inviterName: outcome.inviterName,
    inviterRole: outcome.inviterRole,
    inviterRoleLabel: outcome.inviterRoleLabel,
    referredAtMs: outcome.referredAtMs,
  };
}

/* ━━━━━━━━━━━━━━━━━━━━ DIRECT TEAM JOIN INVITES ━━━━━━━━━━━━━━━━━━━━ */

export async function sendTeamJoinInvite(params: {
  inviterUser: User;
  targetUniqueId: string;
}): Promise<TeamJoinInvite> {
  const { inviterUser, targetUniqueId } = params;
  const canonicalRole = resolveCanonicalReferralRole(inviterUser);
  if (!canonicalRole) {
    throw new Error('Only Host or Official accounts can send Team Join Invites.');
  }

  const cleanTargetId = normalizeLookupId(targetUniqueId);
  if (!/^\d{6,10}$/.test(cleanTargetId)) {
    throw new Error('Enter a valid 8-digit Chatzo User ID (e.g. 78350012).');
  }

  const foundTarget = await lookupUserDocByUniqueIdOrUid(cleanTargetId);
  if (!foundTarget) {
    throw new Error(`No Chatzo user found with ID "${cleanTargetId}".`);
  }

  if (foundTarget.uid === inviterUser.id || cleanTargetId === String(inviterUser.uniqueId || '')) {
    throw new Error('You cannot send a Team Join Invite to yourself.');
  }

  if (foundTarget.data?.referredBy) {
    throw new Error(
      `User ${foundTarget.data?.name || cleanTargetId} has already joined a Host / Official team.`
    );
  }

  const inviteId = `invite_${inviterUser.id}_${foundTarget.uid}`;
  const inviteRef = doc(db, TEAM_INVITES_COLLECTION, inviteId);
  const existingSnap = await getDoc(inviteRef);
  if (existingSnap.exists() && existingSnap.data()?.status === 'pending') {
    throw new Error('A pending team invite has already been sent to this user.');
  }

  const nowMs = Date.now();
  const payload: Omit<TeamJoinInvite, 'id'> = {
    inviterUid: inviterUser.id,
    inviterUniqueId: String(inviterUser.uniqueId || inviterUser.id),
    inviterName: inviterUser.name || 'Chatzo Partner',
    inviterAvatar: inviterUser.avatar || '',
    inviterRole: canonicalRole,
    targetUid: foundTarget.uid,
    targetUniqueId: String(foundTarget.data?.uniqueId || cleanTargetId),
    targetName: String(foundTarget.data?.name || 'Chatzo User'),
    status: 'pending',
    createdAtMs: nowMs,
  };

  await setDoc(inviteRef, {
    ...payload,
    createdAt: serverTimestamp(),
  });

  await setDoc(
    doc(db, USERS_COLLECTION, foundTarget.uid, 'notifications', inviteId),
    {
      id: inviteId,
      type: 'team_join_invite',
      title: `👑 Team Invite from ${payload.inviterName}`,
      message: `${payload.inviterName} (${payload.inviterUniqueId}) invited you to join their ${getReferralRoleLabel(
        inviterUser
      )} team.`,
      read: false,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    },
    { merge: true }
  ).catch(() => {});

  return { id: inviteId, ...payload };
}

export function subscribeToPendingTeamInvites(
  targetUid: string,
  callback: (invites: TeamJoinInvite[]) => void
): () => void {
  if (!targetUid || targetUid.startsWith('u-')) {
    callback([]);
    return () => {};
  }

  const q = query(
    collection(db, TEAM_INVITES_COLLECTION),
    where('targetUid', '==', targetUid),
    where('status', '==', 'pending'),
    limit(15)
  );

  return onSnapshot(
    q,
    (snap) => {
      const items: TeamJoinInvite[] = snap.docs
        .map((d) => ({
          ...(d.data() as Omit<TeamJoinInvite, 'id'>),
          id: d.id,
        }))
        .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
      callback(items);
    },
    () => {
      callback([]);
    }
  );
}

export async function respondToTeamJoinInvite(params: {
  inviteId: string;
  userId: string;
  action: 'accept' | 'decline';
}): Promise<{
  accepted: boolean;
  inviterUid?: string;
  inviterName?: string;
  inviterUniqueId?: string;
  inviterRole?: ReferralEligibleRole;
  referredAtMs?: number;
}> {
  const { inviteId, userId, action } = params;
  const inviteRef = doc(db, TEAM_INVITES_COLLECTION, inviteId);
  const userRef = doc(db, USERS_COLLECTION, userId);
  const nowMs = Date.now();

  if (action === 'decline') {
    await updateDoc(inviteRef, {
      status: 'declined',
      respondedAtMs: nowMs,
    });
    return { accepted: false };
  }

  const outcome = await runTransaction(db, async (tx) => {
    const inviteSnap = await tx.get(inviteRef);
    if (!inviteSnap.exists()) {
      throw new Error('Team invite not found.');
    }
    const invite = inviteSnap.data() as TeamJoinInvite;
    if (invite.targetUid !== userId) {
      throw new Error('Unauthorized invite action.');
    }
    if (invite.status !== 'pending') {
      throw new Error(`Invite was already ${invite.status}.`);
    }

    const [userSnap, inviterSnap] = await Promise.all([
      tx.get(userRef),
      tx.get(doc(db, USERS_COLLECTION, invite.inviterUid)),
    ]);

    if (!userSnap.exists() || !inviterSnap.exists()) {
      throw new Error('Account details could not be verified.');
    }

    const userData = userSnap.data() as Record<string, any>;
    const inviterData = inviterSnap.data() as Record<string, any>;

    if (userData.referredBy) {
      throw new Error('You have already joined a Host / Official team.');
    }

    const canonicalRole =
      resolveCanonicalReferralRole(inviterData) ||
      (invite.inviterRole === 'official' ? 'official' : invite.inviterRole === 'host' ? 'host' : null);
    if (!canonicalRole) {
      throw new Error('This inviter is no longer an active Host or Official partner.');
    }

    if (invite.inviterUid === userId) {
      throw new Error('Self-referral is not allowed.');
    }

    const inviterUniqueId = String(
      inviterData.uniqueId ?? inviterData.userId ?? invite.inviterUniqueId ?? invite.inviterUid
    );
    const inviterName = String(inviterData.name || invite.inviterName || 'Chatzo Partner');
    const buyerUniqueId = String(userData.uniqueId ?? userData.userId ?? userId);
    const buyerName = String(userData.name || userData.displayName || 'Chatzo User');
    const buyerAvatar = String(userData.avatar || userData.photoURL || '');
    const membershipDocId = `${invite.inviterUid}_${userId}`;

    tx.update(userRef, {
      referredBy: invite.inviterUid,
      referredByUniqueId: inviterUniqueId,
      referredByName: inviterName,
      referredByRole: canonicalRole,
      referredAt: serverTimestamp(),
      referredAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });

    const teamMemberPayload = {
      id: membershipDocId,
      hostId: invite.inviterUid,
      inviterId: invite.inviterUid,
      hostUniqueId: inviterUniqueId,
      hostName: inviterName,
      hostRole: canonicalRole,
      memberId: userId,
      memberUniqueId: buyerUniqueId,
      memberName: buyerName,
      memberAvatar: buyerAvatar,
      joinedAt: serverTimestamp(),
      joinedAtMs: nowMs,
      status: 'active' as const,
      totalRechargeCoins: 0,
      totalCommissionCoins: 0,
      rechargeCount: 0,
      lastRechargeAtMs: 0,
      updatedAt: serverTimestamp(),
    };

    tx.set(
      doc(db, USERS_COLLECTION, invite.inviterUid, TEAM_MEMBERS_COLLECTION, userId),
      teamMemberPayload,
      { merge: true }
    );

    tx.update(inviteRef, {
      status: 'accepted',
      respondedAtMs: nowMs,
    });

    tx.set(
      doc(db, USERS_COLLECTION, invite.inviterUid, 'notifications', `team_join_${userId}`),
      {
        id: `team_join_${userId}`,
        type: 'team_member_joined',
        title: `🤝 ${buyerName} Accepted Your Invite!`,
        message: `${buyerName} (${buyerUniqueId}) joined your team. You will earn 10% diamonds on their future recharges.`,
        read: false,
        createdAtMs: nowMs,
        createdAt: serverTimestamp(),
      }
    );

    return {
      accepted: true,
      inviterUid: invite.inviterUid,
      inviterName,
      inviterUniqueId,
      inviterRole: canonicalRole,
      referredAtMs: nowMs,
      membershipDocId,
      teamMemberPayload,
    };
  });

  if (outcome.accepted && outcome.teamMemberPayload) {
    setDoc(doc(db, TEAM_MEMBERS_COLLECTION, outcome.membershipDocId), outcome.teamMemberPayload, {
      merge: true,
    }).catch(() => {});
  }

  return {
    accepted: outcome.accepted,
    inviterUid: outcome.inviterUid,
    inviterName: outcome.inviterName,
    inviterUniqueId: outcome.inviterUniqueId,
    inviterRole: outcome.inviterRole,
    referredAtMs: outcome.referredAtMs,
  };
}

/* ━━━━━━━━━━━━━━━━━━━━ AUTOMATIC 10% RECHARGE COMMISSION ━━━━━━━━━━━━━━━━━━━━ */

/**
 * Atomically awards a 10% recharge commission (`Math.floor(creditedUnits * 0.10)`)
 * to the buyer's linked Host or Official inviter ONLY for recharges occurring AFTER `referredAt`.
 * Updates Host wallet, `referralCommissions`, `users/{inviterUid}/teamRecharges`,
 * top-level `teamRecharges`, and the member's `teamMembers` stats.
 * Strictly idempotent per `orderId` (`refcomm_${orderId}`).
 */
export async function processReferralRechargeCommission(params: {
  buyerUid: string;
  orderId: string;
  creditedUnits: number;
  amountInr?: number;
  paymentMethod?: string;
  currency?: 'coins' | 'diamonds';
  rechargedAtMs?: number;
}): Promise<ReferralCommissionRecord | null> {
  const buyerUid = String(params.buyerUid || '').trim();
  const cleanOrderId = String(params.orderId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  const creditedUnits = Math.max(0, Math.round(Number(params.creditedUnits) || 0));
  const cleanAmountInr =
    params.amountInr && Number.isFinite(Number(params.amountInr))
      ? Math.max(0, Math.round(Number(params.amountInr)))
      : undefined;
  const cleanPaymentMethod = params.paymentMethod
    ? String(params.paymentMethod).trim().slice(0, 80)
    : undefined;
  const rechargedAtMs = Number(params.rechargedAtMs || Date.now());
  const currency: 'coins' | 'diamonds' = params.currency === 'coins' ? 'coins' : 'diamonds';

  if (!buyerUid || !cleanOrderId || creditedUnits <= 0) {
    return null;
  }

  const commissionDocId = `refcomm_${cleanOrderId}`;
  const commRef = doc(db, REFERRAL_COMMISSIONS_COLLECTION, commissionDocId);
  const buyerRef = doc(db, USERS_COLLECTION, buyerUid);

  const buyerPreSnap = await getDoc(buyerRef);
  if (!buyerPreSnap.exists()) return null;

  const buyerPreData = buyerPreSnap.data() as Record<string, any>;
  const preInviterId = String(buyerPreData?.referredBy || '').trim();
  if (!preInviterId || preInviterId === buyerUid) {
    return null;
  }

  const preJoinedMs =
    Number(buyerPreData?.referredAtMs || 0) || parseTimestampMs(buyerPreData?.referredAt);
  // Allow 30s clock-skew tolerance while strictly blocking pre-join recharges
  if (preJoinedMs > 0 && rechargedAtMs < preJoinedMs - 30000) {
    return null;
  }

  const inviterRef = doc(db, USERS_COLLECTION, preInviterId);
  const hostRechargeRef = doc(db, USERS_COLLECTION, preInviterId, TEAM_RECHARGES_COLLECTION, commissionDocId);
  const hostMemberRef = doc(db, USERS_COLLECTION, preInviterId, TEAM_MEMBERS_COLLECTION, buyerUid);
  const nowMs = Date.now();

  const result = await runTransaction(db, async (tx) => {
    const [existingCommSnap, existingHostRechargeSnap, buyerSnap, inviterSnap] = await Promise.all([
      tx.get(commRef),
      tx.get(hostRechargeRef),
      tx.get(buyerRef),
      tx.get(inviterRef),
    ]);

    if (existingCommSnap.exists() || existingHostRechargeSnap.exists()) {
      return null;
    }
    if (!buyerSnap.exists() || !inviterSnap.exists()) {
      return null;
    }

    const buyerData = buyerSnap.data() as Record<string, any>;
    const inviterData = inviterSnap.data() as Record<string, any>;

    const inviterUid = String(buyerData?.referredBy || '').trim();
    if (!inviterUid || inviterUid !== inviterSnap.id || inviterUid === buyerUid) {
      return null;
    }

    const canonicalRole =
      resolveCanonicalReferralRole(inviterData) ||
      (buyerData?.referredByRole === 'official'
        ? 'official'
        : buyerData?.referredByRole === 'host'
        ? 'host'
        : null);
    if (!canonicalRole) {
      return null;
    }

    const joinedAtMs =
      Number(buyerData?.referredAtMs || 0) || parseTimestampMs(buyerData?.referredAt);
    if (joinedAtMs > 0 && rechargedAtMs < joinedAtMs - 30000) {
      return null;
    }

    const commissionCoins = Math.floor(creditedUnits * 0.1);
    if (commissionCoins <= 0) {
      return null;
    }

    const inviterUniqueId = String(inviterData?.uniqueId ?? inviterData?.userId ?? inviterUid);
    const inviterName = String(inviterData?.name || inviterData?.displayName || 'Chatzo Partner');
    const inviterRoleLabel = getReferralRoleLabel(inviterData);
    const buyerUniqueId = String(buyerData?.uniqueId ?? buyerData?.userId ?? buyerUid);
    const buyerName = String(buyerData?.name || buyerData?.displayName || 'Chatzo User');
    const buyerAvatar = String(buyerData?.avatar || buyerData?.photoURL || '');

    // 1. Credit 10% diamonds directly to the linked Host / Official's wallet & totals
    tx.set(
      inviterRef,
      {
        diamonds: increment(commissionCoins),
        commissionBalance: increment(commissionCoins),
        totalReferralEarnings: increment(commissionCoins),
        totalTeamRecharge: increment(creditedUnits),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    // 2. Write immutable referral commission ledger document (top-level + host subcollection)
    const commPayload: Omit<ReferralCommissionRecord, 'id'> = {
      inviterId: inviterUid,
      inviterUniqueId,
      inviterName,
      inviterRole: canonicalRole,
      inviterRoleLabel,
      buyerId: buyerUid,
      buyerUniqueId,
      buyerName,
      buyerAvatar,
      rechargedCoins: creditedUnits,
      ...(cleanAmountInr !== undefined ? { amountInr: cleanAmountInr } : {}),
      ...(cleanPaymentMethod ? { paymentMethod: cleanPaymentMethod } : {}),
      commissionCoins,
      commissionRate: 0.1,
      currency,
      orderId: cleanOrderId,
      joinedAt: buyerData?.referredAt || null,
      joinedAtMs,
      status: 'credited',
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    };

    tx.set(commRef, commPayload);
    tx.set(hostRechargeRef, {
      id: commissionDocId,
      ...commPayload,
    });

    // 3. Update member's aggregated team recharge & benefit totals under the Host
    tx.set(
      hostMemberRef,
      {
        id: `${inviterUid}_${buyerUid}`,
        hostId: inviterUid,
        inviterId: inviterUid,
        hostUniqueId: inviterUniqueId,
        hostName: inviterName,
        hostRole: canonicalRole,
        memberId: buyerUid,
        memberUniqueId: buyerUniqueId,
        memberName: buyerName,
        memberAvatar: buyerAvatar,
        joinedAtMs: joinedAtMs || nowMs,
        status: 'active',
        totalRechargeCoins: increment(creditedUnits),
        totalCommissionCoins: increment(commissionCoins),
        rechargeCount: increment(1),
        lastRechargeAtMs: nowMs,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    // 4. Record wallet history, transaction & in-app notification for Host / Official
    const noticeMsg = `You earned +${commissionCoins.toLocaleString(
      'en-IN'
    )} diamonds (10% commission) from ${buyerName} (${buyerUniqueId})'s recharge!`;

    tx.set(doc(db, USERS_COLLECTION, inviterUid, 'notifications', commissionDocId), {
      id: commissionDocId,
      type: 'referral_commission',
      title: `💎 +${commissionCoins.toLocaleString('en-IN')} Diamonds (10% Team Commission)`,
      message: noticeMsg,
      read: false,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });

    tx.set(doc(db, USERS_COLLECTION, inviterUid, 'wallet_history', commissionDocId), {
      id: commissionDocId,
      orderId: cleanOrderId,
      paymentId: commissionDocId,
      userId: inviterUid,
      packId: 'referral_10pct',
      title: `10% Team Commission (${buyerName} • ${buyerUniqueId})`,
      amountInr: cleanAmountInr || 0,
      baseCoins: commissionCoins,
      bonusCoins: 0,
      coinsCredited: commissionCoins,
      diamondsCredited: commissionCoins,
      expCredited: 0,
      vipLevelAfter: Number(inviterData?.vipLevel ?? 0),
      unlockedStarterPack: false,
      type: 'referral_commission',
      currency: 'diamonds',
      creditTarget: 'diamonds',
      status: 'completed',
      paymentMethod: `10% of ${creditedUnits.toLocaleString('en-IN')} 💎`,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });

    tx.set(doc(db, USERS_COLLECTION, inviterUid, 'transactions', commissionDocId), {
      id: commissionDocId,
      paymentId: commissionDocId,
      amount: commissionCoins,
      currency: 'diamonds',
      type: 'referral_commission',
      date: new Date(nowMs).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      title: `10% Referral Commission (${buyerName} • ${buyerUniqueId})`,
      status: 'completed',
      paymentMethod: `Order ${cleanOrderId}`,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });

    return {
      record: {
        id: commissionDocId,
        ...commPayload,
      },
      commPayload,
      noticeMsg,
      inviterUid,
      inviterName,
      inviterAvatar: String(inviterData?.avatar || ''),
      inviterUniqueId,
      buyerUid,
      buyerUniqueId,
      buyerName,
      buyerAvatar,
      joinedAtMs: joinedAtMs || nowMs,
      canonicalRole,
      creditedUnits,
      commissionCoins,
    };
  });

  if (!result) return null;

  // 5. Mirror into top-level `teamRecharges` & `teamMembers` collections (non-blocking)
  setDoc(
    doc(db, TEAM_RECHARGES_COLLECTION, commissionDocId),
    {
      id: commissionDocId,
      ...result.commPayload,
    },
    { merge: true }
  ).catch(() => {});

  setDoc(
    doc(db, TEAM_MEMBERS_COLLECTION, `${result.inviterUid}_${result.buyerUid}`),
    {
      id: `${result.inviterUid}_${result.buyerUid}`,
      hostId: result.inviterUid,
      inviterId: result.inviterUid,
      hostUniqueId: result.inviterUniqueId,
      hostName: result.inviterName,
      hostRole: result.canonicalRole,
      memberId: result.buyerUid,
      memberUniqueId: result.buyerUniqueId,
      memberName: result.buyerName,
      memberAvatar: result.buyerAvatar,
      joinedAtMs: result.joinedAtMs,
      status: 'active',
      totalRechargeCoins: increment(result.creditedUnits),
      totalCommissionCoins: increment(result.commissionCoins),
      rechargeCount: increment(1),
      lastRechargeAtMs: nowMs,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  ).catch(() => {});

  // 6. Non-blocking Inbox DM notice from Official Chatzo Partner System
  try {
    const officialUid = 'chatzo_partner_alerts';
    const chatId = [officialUid, result.inviterUid].sort().join('_');
    const timeLabel = new Date(nowMs).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    await setDoc(
      doc(db, 'direct_chats', chatId),
      {
        participants: [officialUid, result.inviterUid],
        participantNames: {
          [officialUid]: 'Chatzo Team Rewards',
          [result.inviterUid]: result.inviterName,
        },
        participantAvatars: {
          [officialUid]: CHATZO_LOGO_URL,
          [result.inviterUid]: result.inviterAvatar || '',
        },
        participantUniqueIds: {
          [officialUid]: '78350001',
          [result.inviterUid]: result.inviterUniqueId,
        },
        lastMessage: result.noticeMsg,
        lastSenderId: officialUid,
        timestamp: timeLabel,
        isRead: false,
        readBy: { [officialUid]: nowMs },
        updatedAt: serverTimestamp(),
        updatedAtMs: nowMs,
      },
      { merge: true }
    );
    await setDoc(doc(db, 'direct_chats', chatId, 'messages', commissionDocId), {
      id: commissionDocId,
      senderId: officialUid,
      senderName: 'Chatzo Team Rewards',
      senderAvatar: CHATZO_LOGO_URL,
      text: result.noticeMsg,
      type: 'text',
      timestamp: timeLabel,
      createdAt: serverTimestamp(),
      createdAtMs: nowMs,
    });
  } catch {
    // Notification & wallet history already persisted atomically
  }

  return result.record;
}

/* ━━━━━━━━━━━━━━━━━━━━ PAYOUT DETAILS (UPI / BANK) ━━━━━━━━━━━━━━━━━━━━ */

export async function saveUserPayoutDetails(params: {
  userId: string;
  userRole?: string | null;
  userObj?: Partial<User> | null;
  payoutMethod: 'upi' | 'bank';
  upiId?: string;
  accountHolderName?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
}): Promise<Partial<User>> {
  const { userId, userRole, userObj, payoutMethod } = params;
  if (!userId) {
    throw new Error('Sign in required to save payout details.');
  }
  const eligible = userObj
    ? isReferralEligibleUser(userObj)
    : isReferralEligibleRole(userRole);
  if (!eligible) {
    throw new Error('Only users with Host or Official role can configure payout details.');
  }

  const nowMs = Date.now();
  let updates: Record<string, any>;

  if (payoutMethod === 'upi') {
    const cleanUpi = String(params.upiId || '').trim();
    if (!validateUpiId(cleanUpi)) {
      throw new Error('Please enter a valid UPI ID (e.g., name@okaxis, number@ybl).');
    }
    updates = {
      payoutMethod: 'upi',
      upiId: cleanUpi,
      payoutUpdatedAt: serverTimestamp(),
      payoutUpdatedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    };
  } else {
    const cleanHolder = String(params.accountHolderName || '').trim();
    const cleanBank = String(params.bankName || '').trim();
    const cleanAcct = String(params.accountNumber || '').replace(/\s+/g, '');
    const cleanIfsc = String(params.ifscCode || '').trim().toUpperCase();

    if (cleanHolder.length < 2) {
      throw new Error('Enter the full Account Holder Name.');
    }
    if (cleanBank.length < 2) {
      throw new Error('Enter the Bank Name.');
    }
    if (!/^\d{8,20}$/.test(cleanAcct)) {
      throw new Error('Account Number must be 8 to 20 numeric digits.');
    }
    if (!validateIfscCode(cleanIfsc)) {
      throw new Error('Enter a valid 11-character IFSC Code (e.g., HDFC0001234).');
    }

    updates = {
      payoutMethod: 'bank',
      accountHolderName: cleanHolder.slice(0, 80),
      bankName: cleanBank.slice(0, 80),
      accountNumber: cleanAcct,
      ifscCode: cleanIfsc,
      payoutUpdatedAt: serverTimestamp(),
      payoutUpdatedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    };
  }

  await setDoc(doc(db, USERS_COLLECTION, userId), updates, { merge: true });
  return {
    ...updates,
    payoutUpdatedAt: nowMs,
  };
}

/* ━━━━━━━━━━━━━━━━━━━━ REAL-TIME SUBSCRIPTIONS (HOST & ADMIN) ━━━━━━━━━━━━━━━━━━━━ */

export function subscribeToHostTeamMembers(
  hostUid: string,
  callback: (members: TeamMemberRecord[]) => void
): () => void {
  if (!hostUid) {
    callback([]);
    return () => {};
  }

  let subcolRows = new Map<string, TeamMemberRecord>();
  let topRows = new Map<string, TeamMemberRecord>();
  let userRows = new Map<string, User>();

  const emitMerged = () => {
    const merged = new Map<string, TeamMemberRecord>();

    // Seed from subcollection + top-level teamMembers
    for (const [memberId, rec] of [...topRows.entries(), ...subcolRows.entries()]) {
      const existing = merged.get(memberId);
      if (!existing) {
        merged.set(memberId, rec);
      } else {
        merged.set(memberId, {
          ...existing,
          ...rec,
          totalRechargeCoins: Math.max(
            Number(existing.totalRechargeCoins || 0),
            Number(rec.totalRechargeCoins || 0)
          ),
          totalCommissionCoins: Math.max(
            Number(existing.totalCommissionCoins || 0),
            Number(rec.totalCommissionCoins || 0)
          ),
          rechargeCount: Math.max(
            Number(existing.rechargeCount || 0),
            Number(rec.rechargeCount || 0)
          ),
          joinedAtMs: rec.joinedAtMs || existing.joinedAtMs || 0,
        });
      }
    }

    // Merge authoritative `users` docs (covers legacy linked users & fresh avatars/names)
    for (const [memberId, u] of userRows.entries()) {
      const existing = merged.get(memberId);
      const joinedMs =
        Number(u.referredAtMs || 0) ||
        parseTimestampMs(u.referredAt) ||
        existing?.joinedAtMs ||
        0;
      merged.set(memberId, {
        id: existing?.id || `${hostUid}_${memberId}`,
        hostId: hostUid,
        inviterId: hostUid,
        hostUniqueId: existing?.hostUniqueId || String(u.referredByUniqueId || ''),
        hostName: existing?.hostName || u.referredByName,
        hostRole: existing?.hostRole || u.referredByRole,
        memberId,
        memberUniqueId: String(u.uniqueId || existing?.memberUniqueId || memberId.slice(0, 8)),
        memberName: String(u.name || existing?.memberName || 'Chatzo User'),
        memberAvatar: String(u.avatar || existing?.memberAvatar || ''),
        joinedAt: u.referredAt || existing?.joinedAt,
        joinedAtMs: joinedMs,
        status: existing?.status || 'active',
        totalRechargeCoins: Number(existing?.totalRechargeCoins || 0),
        totalCommissionCoins: Number(existing?.totalCommissionCoins || 0),
        rechargeCount: Number(existing?.rechargeCount || 0),
        lastRechargeAtMs: Number(existing?.lastRechargeAtMs || 0),
        isOnline: Boolean(u.isOnline),
      });
    }

    const sorted = Array.from(merged.values()).sort(
      (a, b) => Number(b.joinedAtMs || 0) - Number(a.joinedAtMs || 0)
    );
    callback(sorted);
  };

  const unsubSubcol = onSnapshot(
    query(collection(db, USERS_COLLECTION, hostUid, TEAM_MEMBERS_COLLECTION), limit(200)),
    (snap) => {
      const next = new Map<string, TeamMemberRecord>();
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, any>;
        const memberId = String(data.memberId || d.id);
        next.set(memberId, {
          id: String(data.id || `${hostUid}_${memberId}`),
          hostId: String(data.hostId || hostUid),
          inviterId: String(data.inviterId || hostUid),
          hostUniqueId: String(data.hostUniqueId || ''),
          hostName: data.hostName,
          hostRole: data.hostRole,
          memberId,
          memberUniqueId: String(data.memberUniqueId || memberId.slice(0, 8)),
          memberName: String(data.memberName || 'Chatzo User'),
          memberAvatar: String(data.memberAvatar || ''),
          joinedAt: data.joinedAt,
          joinedAtMs: Number(data.joinedAtMs || 0) || parseTimestampMs(data.joinedAt),
          status: data.status === 'inactive' ? 'inactive' : 'active',
          totalRechargeCoins: Number(data.totalRechargeCoins || 0),
          totalCommissionCoins: Number(data.totalCommissionCoins || 0),
          rechargeCount: Number(data.rechargeCount || 0),
          lastRechargeAtMs: Number(data.lastRechargeAtMs || 0),
        });
      });
      subcolRows = next;
      emitMerged();
    },
    () => {}
  );

  const unsubTop = onSnapshot(
    query(collection(db, TEAM_MEMBERS_COLLECTION), where('hostId', '==', hostUid), limit(200)),
    (snap) => {
      const next = new Map<string, TeamMemberRecord>();
      snap.docs.forEach((d) => {
        const data = d.data() as Record<string, any>;
        const memberId = String(data.memberId || d.id);
        next.set(memberId, {
          id: d.id,
          hostId: String(data.hostId || hostUid),
          inviterId: String(data.inviterId || hostUid),
          hostUniqueId: String(data.hostUniqueId || ''),
          hostName: data.hostName,
          hostRole: data.hostRole,
          memberId,
          memberUniqueId: String(data.memberUniqueId || memberId.slice(0, 8)),
          memberName: String(data.memberName || 'Chatzo User'),
          memberAvatar: String(data.memberAvatar || ''),
          joinedAt: data.joinedAt,
          joinedAtMs: Number(data.joinedAtMs || 0) || parseTimestampMs(data.joinedAt),
          status: data.status === 'inactive' ? 'inactive' : 'active',
          totalRechargeCoins: Number(data.totalRechargeCoins || 0),
          totalCommissionCoins: Number(data.totalCommissionCoins || 0),
          rechargeCount: Number(data.rechargeCount || 0),
          lastRechargeAtMs: Number(data.lastRechargeAtMs || 0),
        });
      });
      topRows = next;
      emitMerged();
    },
    () => {}
  );

  const unsubUsers = onSnapshot(
    query(collection(db, USERS_COLLECTION), where('referredBy', '==', hostUid), limit(200)),
    (snap) => {
      const next = new Map<string, User>();
      snap.docs.forEach((d) => {
        next.set(d.id, { ...(d.data() as User), id: d.id });
      });
      userRows = next;
      emitMerged();
    },
    () => {}
  );

  return () => {
    unsubSubcol();
    unsubTop();
    unsubUsers();
  };
}

export function subscribeToHostReferralCommissions(
  hostUid: string,
  callback: (records: ReferralCommissionRecord[]) => void
): () => void {
  if (!hostUid) {
    callback([]);
    return () => {};
  }

  let ledgerRows = new Map<string, ReferralCommissionRecord>();
  let subcolRows = new Map<string, ReferralCommissionRecord>();

  const emitMerged = () => {
    const merged = new Map<string, ReferralCommissionRecord>();
    for (const [id, rec] of ledgerRows.entries()) merged.set(id, rec);
    for (const [id, rec] of subcolRows.entries()) {
      merged.set(id, { ...(merged.get(id) || {}), ...rec });
    }
    const sorted = Array.from(merged.values()).sort(
      (a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0)
    );
    callback(sorted);
  };

  const unsubLedger = onSnapshot(
    query(
      collection(db, REFERRAL_COMMISSIONS_COLLECTION),
      where('inviterId', '==', hostUid),
      limit(150)
    ),
    (snap) => {
      const next = new Map<string, ReferralCommissionRecord>();
      snap.docs.forEach((d) => {
        next.set(d.id, { ...(d.data() as Omit<ReferralCommissionRecord, 'id'>), id: d.id });
      });
      ledgerRows = next;
      emitMerged();
    },
    () => {}
  );

  const unsubSubcol = onSnapshot(
    query(collection(db, USERS_COLLECTION, hostUid, TEAM_RECHARGES_COLLECTION), limit(150)),
    (snap) => {
      const next = new Map<string, ReferralCommissionRecord>();
      snap.docs.forEach((d) => {
        next.set(d.id, { ...(d.data() as Omit<ReferralCommissionRecord, 'id'>), id: d.id });
      });
      subcolRows = next;
      emitMerged();
    },
    () => {}
  );

  return () => {
    unsubLedger();
    unsubSubcol();
  };
}

export function subscribeToAllHostsAndOfficials(
  callback: (hosts: User[]) => void
): () => void {
  const q = query(
    collection(db, USERS_COLLECTION),
    where('role', 'in', [...ALL_PARTNER_ROLES]),
    limit(200)
  );

  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({ ...(d.data() as User), id: d.id }))
        .sort(
          (a, b) =>
            Number(b.totalReferralEarnings || 0) - Number(a.totalReferralEarnings || 0)
        );
      callback(rows);
    },
    () => callback([])
  );
}

export function subscribeToAllReferralCommissions(
  callback: (records: ReferralCommissionRecord[]) => void,
  maxItems: number = 150
): () => void {
  const q = query(
    collection(db, REFERRAL_COMMISSIONS_COLLECTION),
    orderBy('createdAtMs', 'desc'),
    limit(maxItems)
  );

  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => ({
        ...(d.data() as Omit<ReferralCommissionRecord, 'id'>),
        id: d.id,
      }));
      callback(rows);
    },
    () => callback([])
  );
}

export function subscribeToPayoutHistory(
  callback: (records: PayoutHistoryRecord[]) => void,
  hostUid?: string
): () => void {
  const q = hostUid
    ? query(
        collection(db, PAYOUT_HISTORY_COLLECTION),
        where('hostId', '==', hostUid),
        limit(50)
      )
    : query(
        collection(db, PAYOUT_HISTORY_COLLECTION),
        orderBy('createdAtMs', 'desc'),
        limit(80)
      );

  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs
        .map((d) => ({ ...(d.data() as Omit<PayoutHistoryRecord, 'id'>), id: d.id }))
        .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
      callback(rows);
    },
    () => callback([])
  );
}

export async function recordPayoutSettledByAdmin(params: {
  adminUser: User;
  hostUser: User;
  amountCoins: number;
  amountInr?: number;
  referenceNote?: string;
}): Promise<PayoutHistoryRecord> {
  const { adminUser, hostUser, amountCoins, amountInr, referenceNote } = params;
  const authEmail = String(auth.currentUser?.email || adminUser.email || '').trim().toLowerCase();
  const isAuthorized =
    String(adminUser.uniqueId || '') === OFFICIAL_MASTER_ADMIN_ID ||
    authEmail === OFFICIAL_MASTER_ADMIN_EMAIL;
  if (!isAuthorized) {
    throw new Error('Only Master Admin (78350001) can record payout settlements.');
  }

  const canonicalHostRole = resolveCanonicalReferralRole(hostUser);
  if (!canonicalHostRole) {
    throw new Error('Selected partner must have Host or Official role.');
  }
  const cleanCoins = Math.max(1, Math.round(Number(amountCoins) || 0));
  const cleanInr = amountInr ? Math.max(0, Math.round(Number(amountInr) || 0)) : undefined;
  const method: 'upi' | 'bank' = hostUser.payoutMethod === 'bank' ? 'bank' : 'upi';
  const nowMs = Date.now();
  const payoutId = `payout_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;

  const payload: Omit<PayoutHistoryRecord, 'id'> = {
    hostId: hostUser.id,
    hostUniqueId: String(hostUser.uniqueId || hostUser.id),
    hostName: hostUser.name || 'Chatzo Partner',
    hostRole: canonicalHostRole,
    amountCoins: cleanCoins,
    ...(cleanInr !== undefined ? { amountInr: cleanInr } : {}),
    payoutMethod: method,
    ...(hostUser.upiId ? { upiId: hostUser.upiId } : {}),
    ...(hostUser.accountHolderName ? { accountHolderName: hostUser.accountHolderName } : {}),
    ...(hostUser.bankName ? { bankName: hostUser.bankName } : {}),
    ...(hostUser.accountNumber
      ? { accountNumberMasked: maskAccountNumber(hostUser.accountNumber) }
      : {}),
    ...(hostUser.ifscCode ? { ifscCode: hostUser.ifscCode } : {}),
    ...(referenceNote ? { referenceNote: referenceNote.trim().slice(0, 160) } : {}),
    settledByUid: auth.currentUser?.uid || adminUser.id,
    settledByUniqueId: OFFICIAL_MASTER_ADMIN_ID,
    status: 'settled',
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  };

  await setDoc(doc(db, PAYOUT_HISTORY_COLLECTION, payoutId), payload);

  await setDoc(
    doc(db, USERS_COLLECTION, hostUser.id, 'notifications', payoutId),
    {
      id: payoutId,
      type: 'payout_settled',
      title: `💸 Payout Settled (${cleanCoins.toLocaleString('en-IN')} Diamonds)`,
      message: `Master Admin settled your ${method.toUpperCase()} payout of ${cleanCoins.toLocaleString(
        'en-IN'
      )} diamonds${cleanInr ? ` (₹${cleanInr.toLocaleString('en-IN')})` : ''}${
        referenceNote ? ` • Ref: ${referenceNote}` : ''
      }.`,
      read: false,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    },
    { merge: true }
  ).catch(() => {});

  return { id: payoutId, ...payload };
}
