import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { calculateVipProgress, getUserVipRechargeExp } from '../utils/vipHelper';
import { processReferralRechargeCommission } from './referralCommissionService';

export const OFFICIAL_UPI_ID = 'alimansuri7835@okaxis';
export const OFFICIAL_UPI_PAYEE_NAME = 'Ali Mansuri';
export const OFFICIAL_MASTER_ADMIN_ID = '78350001';
export const OFFICIAL_MASTER_ADMIN_EMAIL = 'alimansuri7835@gmail.com';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const FIRST_RECHARGE_FRAME_ID = 'frame-first-recharge';
const FIRST_RECHARGE_ENTRY_ID = 'cyber_car_entry';

export type PaidRechargeRequestStatus =
  | 'pending'
  | 'pending_verification'
  | 'approved'
  | 'rejected';

export function isPendingRechargeStatus(status?: string | null): boolean {
  return status === 'pending' || status === 'pending_verification';
}

export interface PaidRechargeRequest {
  id: string;
  uid: string;
  userId: string;
  uniqueId: string;
  userName: string;
  userAvatar: string;
  packId: string;
  amountInr: number;
  units: number;
  coinsOrDiamondsToCredit: number;
  creditTarget: 'diamonds' | 'coins';
  utr: string;
  utrNumber: string;
  upiId: string;
  paymentApp: string;
  status: PaidRechargeRequestStatus;
  rejectionReason?: string;
  createdAtMs: number;
  reviewedAtMs?: number;
  reviewedByUniqueId?: string;
  reviewedByUid?: string;
}

function normalizePaidRechargeDoc(
  id: string,
  raw: Record<string, any>
): PaidRechargeRequest {
  const utrVal = String(raw?.utrNumber || raw?.utr || '').trim();
  const unitsVal = Math.max(
    0,
    Math.round(Number(raw?.coinsOrDiamondsToCredit ?? raw?.units ?? 0))
  );
  const amountVal = Math.max(0, Math.round(Number(raw?.amountInr ?? 0)));
  const creditTarget: 'diamonds' | 'coins' =
    raw?.creditTarget === 'coins' ? 'coins' : 'diamonds';
  const uniqueIdVal = String(raw?.uniqueId || raw?.userId || '').trim();

  return {
    ...(raw as Omit<PaidRechargeRequest, 'id'>),
    id,
    uid: String(raw?.uid || ''),
    userId: String(raw?.userId || uniqueIdVal || raw?.uid || ''),
    uniqueId: uniqueIdVal,
    userName: String(raw?.userName || 'Chatzo User'),
    userAvatar: String(raw?.userAvatar || ''),
    packId: String(raw?.packId || `${creditTarget}_${amountVal}`),
    amountInr: amountVal,
    units: unitsVal,
    coinsOrDiamondsToCredit: unitsVal,
    creditTarget,
    utr: utrVal,
    utrNumber: utrVal,
    upiId: String(raw?.upiId || 'Official Payment QR'),
    paymentApp: String(raw?.paymentApp || 'Offline Payment QR'),
    status: (raw?.status as PaidRechargeRequestStatus) || 'pending',
    createdAtMs: Number(raw?.createdAtMs || 0),
  };
}

export function isOfficialRechargeAdmin(user: {
  uniqueId?: string;
  email?: string;
} | null | undefined): boolean {
  if (!user) return false;
  const authEmail = (auth.currentUser?.email || user.email || '').trim().toLowerCase();
  return (
    String(user.uniqueId || '').trim() === OFFICIAL_MASTER_ADMIN_ID ||
    authEmail === OFFICIAL_MASTER_ADMIN_EMAIL
  );
}

/**
 * Generates a clean P2P-compatible UPI URI for QR scanning & deep linking.
 * Omits merchant-only params (`mc`, `tr`, `am`) that trigger "Unable to scan QR" or
 * "Something went wrong" on PhonePe / GPay personal UPI IDs.
 */
export function buildSafeOfficialUpiQrUri(
  upiId: string = OFFICIAL_UPI_ID,
  payeeName: string = OFFICIAL_UPI_PAYEE_NAME,
  rawQrString?: string,
  merchantCode?: string,
  amountInr?: number
): string {
  const cleanRaw = (rawQrString || '').trim();
  if (
    cleanRaw &&
    cleanRaw.length <= 512 &&
    /^upi:\/\/pay\?/i.test(cleanRaw) &&
    /[?&]pa=[a-zA-Z0-9._-]+@[a-zA-Z0-9]+/i.test(cleanRaw)
  ) {
    return cleanRaw;
  }

  // Keep literal '@' in VPA — PhonePe & QR scanners reject '%40'
  const cleanVpa = (upiId || OFFICIAL_UPI_ID).trim().replace(/[^a-zA-Z0-9._@-]/g, '');
  const cleanName = encodeURIComponent(
    (payeeName || OFFICIAL_UPI_PAYEE_NAME)
      .replace(/[^a-zA-Z0-9 ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || OFFICIAL_UPI_PAYEE_NAME
  );
  const cleanMc = (merchantCode || '').replace(/\D/g, '');
  if (
    cleanMc.length === 4 &&
    cleanMc !== '0000' &&
    typeof amountInr === 'number' &&
    Number.isFinite(amountInr) &&
    amountInr > 0
  ) {
    return `upi://pay?pa=${cleanVpa}&pn=${cleanName}&mc=${cleanMc}&am=${Number(amountInr).toFixed(
      2
    )}&cu=INR&tn=Chatzo%20Recharge`;
  }

  return `upi://pay?pa=${cleanVpa}&pn=${cleanName}&cu=INR`;
}

export function buildSafeOfficialUpiAppUrl(
  app: 'phonepe' | 'gpay' | 'paytm' | 'upi',
  upiId: string = OFFICIAL_UPI_ID,
  payeeName: string = OFFICIAL_UPI_PAYEE_NAME,
  rawQrString?: string,
  merchantCode?: string,
  amountInr?: number
): string {
  const genericUri = buildSafeOfficialUpiQrUri(
    upiId,
    payeeName,
    rawQrString,
    merchantCode,
    amountInr
  );
  const queryStr = genericUri.includes('?') ? genericUri.slice(genericUri.indexOf('?') + 1) : '';
  const isMerchant = /[?&]mc=(?!0000)\d{4}/i.test(`?${queryStr}`);

  // Personal P2P deep-links with custom app schemes (`phonepe://`, `tez://`) are blocked by NPCI
  // with "Something went wrong". Use verified merchant intents only when `mc` is valid.
  if (!isMerchant) {
    return genericUri;
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isAndroid = /Android/i.test(ua);
  const isWebView =
    /; wv\)/i.test(ua) ||
    Boolean(typeof window !== 'undefined' && (window as any).Capacitor);

  if (isAndroid && !isWebView) {
    if (app === 'phonepe') {
      return `intent://pay?${queryStr}#Intent;scheme=upi;package=com.phonepe.app;end`;
    }
    if (app === 'gpay') {
      return `intent://pay?${queryStr}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`;
    }
    if (app === 'paytm') {
      return `intent://pay?${queryStr}#Intent;scheme=upi;package=net.one97.paytm;end`;
    }
  }

  if (app === 'phonepe') return `phonepe://pay?${queryStr}`;
  if (app === 'gpay') return `tez://upi/pay?${queryStr}`;
  if (app === 'paytm') return `paytmmp://pay?${queryStr}`;
  return genericUri;
}

export function normalizeAndValidateUtr(rawUtr: string): string | null {
  const cleaned = String(rawUtr || '').replace(/\D/g, '').trim();
  if (!/^\d{12}$/.test(cleaned)) return null;
  return cleaned;
}

/**
 * Submits a Paid-Only UPI Recharge Request with mandatory 12-digit UTR.
 * CRITICAL SECURITY INVARIANT:
 * - Credits ZERO diamonds/coins on submission!
 * - Atomically reserves `recharge_utrs/{utr}` so duplicate UTRs are strictly blocked.
 * - Balance is ONLY credited when Official Admin 78350001 verifies payment & clicks Approve.
 */
export async function submitPaidUpiRechargeRequest(params: {
  uid: string;
  uniqueId: string;
  userName: string;
  userAvatar?: string;
  packId?: string;
  amountInr: number;
  units: number;
  creditTarget: 'diamonds' | 'coins';
  rawUtr: string;
  paymentApp?: string;
  upiId?: string;
}): Promise<PaidRechargeRequest> {
  const resolvedUid = auth.currentUser?.uid || params.uid;
  if (!resolvedUid) {
    throw new Error('Please sign in to submit a paid recharge request.');
  }

  const utr = normalizeAndValidateUtr(params.rawUtr);
  if (!utr) {
    throw new Error('Please enter a valid 12-digit numeric UTR / UPI Reference Number.');
  }

  const amountInr = Math.round(Number(params.amountInr) || 0);
  const units = Math.round(Number(params.units) || 0);
  if (amountInr < 10 || units <= 0) {
    throw new Error('Invalid recharge pack selected.');
  }

  const nowMs = Date.now();
  const requestId = `UPI_${utr}`;
  const utrRef = doc(db, 'recharge_utrs', utr);
  const reqRef = doc(db, 'recharge_requests', requestId);
  const cleanUniqueId = String(params.uniqueId || '').trim();
  const resolvedUserId = cleanUniqueId || resolvedUid;
  const cleanPackId =
    String(params.packId || `${params.creditTarget}_${amountInr}`)
      .trim()
      .slice(0, 64) || `${params.creditTarget}_${amountInr}`;

  const payload: Omit<PaidRechargeRequest, 'id'> = {
    uid: resolvedUid,
    userId: resolvedUserId,
    uniqueId: cleanUniqueId,
    userName: (params.userName || 'Chatzo User').trim().slice(0, 80),
    userAvatar: (params.userAvatar || '').slice(0, 500),
    packId: cleanPackId,
    amountInr,
    units,
    coinsOrDiamondsToCredit: units,
    creditTarget: params.creditTarget,
    utr,
    utrNumber: utr,
    upiId: (params.upiId || 'Official Payment QR').trim().slice(0, 120),
    paymentApp: (params.paymentApp || 'Offline Payment QR').trim().slice(0, 40),
    status: 'pending',
    createdAtMs: nowMs,
  };

  await runTransaction(db, async (tx) => {
    const [existingUtrSnap, existingReqSnap] = await Promise.all([
      tx.get(utrRef),
      tx.get(reqRef),
    ]);

    if (existingUtrSnap.exists() || existingReqSnap.exists()) {
      const existingData = (existingUtrSnap.data() || existingReqSnap.data()) as {
        status?: string;
      };
      if (existingData?.status === 'approved') {
        throw new Error('This 12-digit UTR has already been verified and credited.');
      }
      if (isPendingRechargeStatus(existingData?.status)) {
        throw new Error('This 12-digit UTR is already submitted and pending Admin verification.');
      }
      if (existingData?.status === 'rejected') {
        throw new Error(
          'This 12-digit UTR was already recorded as rejected. Please enter a new payment UTR.'
        );
      }
      throw new Error('This 12-digit UTR has already been recorded in Firestore.');
    }

    tx.set(utrRef, {
      utr,
      utrNumber: utr,
      requestId,
      uid: resolvedUid,
      userId: resolvedUserId,
      amountInr,
      status: 'pending',
      createdAt: serverTimestamp(),
      createdAtMs: nowMs,
    });

    tx.set(reqRef, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  return {
    id: requestId,
    ...payload,
  };
}

/**
 * Real-time subscription to a user's own paid recharge requests (shows live pending/approved/rejected status).
 */
export function subscribeToUserRechargeRequests(
  uid: string,
  onUpdate: (items: PaidRechargeRequest[]) => void
): () => void {
  if (!uid) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'recharge_requests'),
    where('uid', '==', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: PaidRechargeRequest[] = snap.docs
        .map((d) => normalizePaidRechargeDoc(d.id, d.data() as Record<string, any>))
        .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
      onUpdate(rows);
    },
    () => {
      onUpdate([]);
    }
  );
}

/**
 * Real-time subscription to ALL paid recharge requests for Official Master Admin 78350001.
 */
export function subscribeToAllRechargeRequestsForAdmin(
  onUpdate: (items: PaidRechargeRequest[]) => void
): () => void {
  const q = query(
    collection(db, 'recharge_requests'),
    orderBy('createdAtMs', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: PaidRechargeRequest[] = snap.docs.map((d) =>
        normalizePaidRechargeDoc(d.id, d.data() as Record<string, any>)
      );
      onUpdate(rows);
    },
    (err) => {
      console.warn('[PaidRecharge] Admin subscription warning:', err);
      onUpdate([]);
    }
  );
}

/**
 * Official Admin (78350001 ONLY) approves a verified UPI payment and atomically credits the user's wallet.
 */
export async function approvePaidRechargeRequestByAdmin(params: {
  requestId: string;
  adminUid: string;
  adminUniqueId: string;
  adminEmail?: string;
}): Promise<{ newBalance: number; creditTarget: 'diamonds' | 'coins'; units: number }> {
  if (
    !isOfficialRechargeAdmin({
      uniqueId: params.adminUniqueId,
      email: params.adminEmail,
    })
  ) {
    throw new Error('Unauthorized: Only Official Master Admin (ID 78350001) can approve paid recharges.');
  }

  const nowMs = Date.now();
  const reqRef = doc(db, 'recharge_requests', params.requestId);

  const outcome = await runTransaction(db, async (tx) => {
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists()) {
      throw new Error('Recharge request not found.');
    }
    const req = normalizePaidRechargeDoc(reqSnap.id, reqSnap.data() as Record<string, any>);
    if (!isPendingRechargeStatus(req.status)) {
      throw new Error(`This request was already ${req.status}.`);
    }

    const recipientRef = doc(db, 'users', req.uid);
    const recipientSnap = await tx.get(recipientRef);
    const userData = recipientSnap.exists() ? recipientSnap.data() : {};

    const prevDiamonds = Math.max(0, Number(userData?.diamonds || 0));
    const prevCoins = Math.max(0, Number(userData?.coins || 0));
    const prevTotalRechargeDiamonds = getUserVipRechargeExp(userData as any);
    const prevRechargeInr =
      userData?.economyResetV1 === true
        ? Math.max(0, Number(userData?.totalRechargeInr || 0))
        : 0;
    const units = Math.max(1, Math.round(Number(req.coinsOrDiamondsToCredit || req.units) || 0));
    const amountInr = Math.max(1, Math.round(Number(req.amountInr) || 0));
    const creditTarget: 'diamonds' | 'coins' = 'diamonds';
    const utrVal = req.utrNumber || req.utr;

    const nextDiamonds = prevDiamonds + units;
    const nextCoins = prevCoins;
    const nextRechargeInr = prevRechargeInr + amountInr;
    const nextTotalRechargeDiamonds = prevTotalRechargeDiamonds + units;
    const vipProg = calculateVipProgress(nextTotalRechargeDiamonds);
    const nextVipTier =
      vipProg.currentLevel >= 10
        ? 'SVIP'
        : vipProg.currentLevel >= 1
        ? 'VIP'
        : 'none';

    const alreadyClaimedFirst = Boolean(userData?.hasClaimedFirstRecharge);
    const existingBp: any[] = Array.isArray(userData?.backpackItems)
      ? [...userData.backpackItems]
      : [];
    const sevenDayExpMs = nowMs + SEVEN_DAYS_MS;

    const firstBonusFields: Record<string, any> = !alreadyClaimedFirst
      ? {
          hasClaimedFirstRecharge: true,
          activeAvatarFrame: FIRST_RECHARGE_FRAME_ID,
          avatarFrame: FIRST_RECHARGE_FRAME_ID,
          activeEntryEffect: FIRST_RECHARGE_ENTRY_ID,
          entranceEffect: FIRST_RECHARGE_ENTRY_ID,
          backpackItems: [
            ...existingBp.filter(
              (b: any) =>
                b?.itemId !== FIRST_RECHARGE_FRAME_ID && b?.itemId !== FIRST_RECHARGE_ENTRY_ID
            ),
            {
              id: `bp_first_recharge_frame_${nowMs}`,
              itemId: FIRST_RECHARGE_FRAME_ID,
              name: 'First Recharge Royal Frame (7 Days)',
              category: 'avatar-frame',
              icon: '👑',
              obtainedAt: nowMs,
              expiresAt: sevenDayExpMs,
              status: 'active',
              source: 'first_recharge_79',
            },
            {
              id: `bp_cyber_car_${nowMs}`,
              itemId: FIRST_RECHARGE_ENTRY_ID,
              name: 'Royal Throne King Entry (7 Days)',
              category: 'entrance-effect',
              icon: '🦁',
              obtainedAt: nowMs,
              expiresAt: sevenDayExpMs,
              status: 'active',
              source: 'first_recharge_79',
            },
          ],
        }
      : {};

    tx.set(
      recipientRef,
      {
        ...(creditTarget === 'diamonds' ? { diamonds: nextDiamonds } : { coins: nextCoins }),
        totalRechargeDiamonds: nextTotalRechargeDiamonds,
        vipRechargeExp: nextTotalRechargeDiamonds,
        totalExp: nextTotalRechargeDiamonds,
        exp: nextTotalRechargeDiamonds,
        vipLevel: vipProg.currentLevel,
        level: vipProg.currentLevel,
        chatzoLevel: vipProg.currentLevel,
        vipTitle: vipProg.currentTitle,
        vipTier: nextVipTier,
        vipBadgeUrl: vipProg.currentLevel > 0 ? `vip-badge-${vipProg.currentLevel}` : '',
        totalRechargeInr: nextRechargeInr,
        totalVipSpendInr: nextRechargeInr,
        economyResetV1: true,
        ...firstBonusFields,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    tx.update(reqRef, {
      status: 'approved',
      reviewedByUid: auth.currentUser?.uid || params.adminUid,
      reviewedByUniqueId: OFFICIAL_MASTER_ADMIN_ID,
      reviewedAt: serverTimestamp(),
      reviewedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });

    if (utrVal) {
      tx.set(
        doc(db, 'recharge_utrs', utrVal),
        {
          status: 'approved',
          reviewedAt: serverTimestamp(),
          reviewedAtMs: nowMs,
        },
        { merge: true }
      );
    }

    const unitLabel = 'Diamonds';
    const txDocPayload = {
      transactionId: params.requestId,
      paymentId: `UTR_${utrVal}`,
      utr: utrVal,
      utrNumber: utrVal,
      uid: req.uid,
      userId: req.userId || req.uniqueId || req.uid,
      packId: req.packId || `upi_${amountInr}`,
      creditTarget,
      currency: creditTarget,
      type: 'recharge',
      amountInr,
      coinsAdded: 0,
      diamondsAdded: units,
      status: 'completed',
      gateway: 'offline_upi_admin_verified',
      paymentMethod: `${req.paymentApp || 'Offline UPI'} (UTR ${utrVal})`,
      title: `${units.toLocaleString('en-IN')} ${unitLabel} Paid Recharge`,
      amount: units,
      date: new Date(nowMs).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      createdAt: serverTimestamp(),
      createdAtMs: nowMs,
    };

    tx.set(doc(db, 'transactions', params.requestId), txDocPayload);
    tx.set(doc(db, 'users', req.uid, 'transactions', params.requestId), txDocPayload);
    tx.set(doc(db, 'users', req.uid, 'wallet_history', params.requestId), {
      id: params.requestId,
      orderId: `UTR_${utrVal}`,
      paymentId: `UTR_${utrVal}`,
      userId: req.userId || req.uniqueId || req.uid,
      packId: req.packId || `upi_${amountInr}`,
      packName: `${units.toLocaleString('en-IN')} ${unitLabel}`,
      title: `${units.toLocaleString('en-IN')} ${unitLabel} (Offline UPI Verified)`,
      amountInr,
      baseCoins: units,
      bonusCoins: 0,
      coinsCredited: units,
      expCredited: units,
      vipLevelAfter: vipProg.currentLevel,
      paymentMethod: `Verified Offline UPI • UTR ${utrVal}`,
      status: 'completed',
      unlockedStarterPack: !alreadyClaimedFirst,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });

    const notifRef = doc(db, 'users', req.uid, 'notifications', `recharge_ok_${params.requestId}`);
    tx.set(notifRef, {
      id: `recharge_ok_${params.requestId}`,
      type: 'recharge_approved',
      title: `✅ Recharge Approved (+${units.toLocaleString('en-IN')} ${unitLabel})`,
      message: `Your ₹${amountInr} Offline UPI payment (UTR ${utrVal}) has been verified and ${units.toLocaleString('en-IN')} ${unitLabel} were credited to your wallet!`,
      read: false,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });

    return {
      newBalance: creditTarget === 'diamonds' ? nextDiamonds : nextCoins,
      creditTarget,
      units,
      amountInr,
      paymentMethod: `${req.paymentApp || 'Offline UPI'} (UTR ${utrVal})`,
      buyerUid: req.uid,
      rechargedAtMs: Number(req.createdAtMs || nowMs),
    };
  });

  await processReferralRechargeCommission({
    buyerUid: outcome.buyerUid,
    orderId: params.requestId,
    creditedUnits: outcome.units,
    amountInr: outcome.amountInr,
    paymentMethod: outcome.paymentMethod,
    currency: outcome.creditTarget,
    rechargedAtMs: outcome.rechargedAtMs,
  }).catch((err) => {
    console.warn('Referral recharge commission sync notice (paid UPI):', err);
  });

  return {
    newBalance: outcome.newBalance,
    creditTarget: outcome.creditTarget,
    units: outcome.units,
  };
}

/**
 * Official Admin (78350001 ONLY) rejects an unverified/invalid UPI request (credits 0 balance).
 */
export async function rejectPaidRechargeRequestByAdmin(params: {
  requestId: string;
  reason: string;
  adminUid: string;
  adminUniqueId: string;
  adminEmail?: string;
}): Promise<void> {
  if (
    !isOfficialRechargeAdmin({
      uniqueId: params.adminUniqueId,
      email: params.adminEmail,
    })
  ) {
    throw new Error('Unauthorized: Only Official Master Admin (ID 78350001) can reject requests.');
  }

  const nowMs = Date.now();
  const cleanReason =
    (params.reason || 'Payment not received in official UPI account.').trim().slice(0, 200);
  const reqRef = doc(db, 'recharge_requests', params.requestId);

  await runTransaction(db, async (tx) => {
    const reqSnap = await tx.get(reqRef);
    if (!reqSnap.exists()) {
      throw new Error('Recharge request not found.');
    }
    const req = normalizePaidRechargeDoc(reqSnap.id, reqSnap.data() as Record<string, any>);
    if (!isPendingRechargeStatus(req.status)) {
      throw new Error(`This request was already ${req.status}.`);
    }
    const utrVal = req.utrNumber || req.utr;

    tx.update(reqRef, {
      status: 'rejected',
      rejectionReason: cleanReason,
      reviewedByUid: auth.currentUser?.uid || params.adminUid,
      reviewedByUniqueId: OFFICIAL_MASTER_ADMIN_ID,
      reviewedAt: serverTimestamp(),
      reviewedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });

    if (utrVal) {
      tx.set(
        doc(db, 'recharge_utrs', utrVal),
        {
          status: 'rejected',
          reviewedAt: serverTimestamp(),
          reviewedAtMs: nowMs,
        },
        { merge: true }
      );
    }

    const notifRef = doc(db, 'users', req.uid, 'notifications', `recharge_rej_${params.requestId}`);
    tx.set(notifRef, {
      id: `recharge_rej_${params.requestId}`,
      type: 'recharge_rejected',
      title: `❌ Recharge Request Rejected (UTR ${utrVal})`,
      message: `Your ₹${req.amountInr} recharge request was not approved: ${cleanReason}`,
      read: false,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });
  });
}
