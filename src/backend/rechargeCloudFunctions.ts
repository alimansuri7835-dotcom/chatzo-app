/**
 * Firebase Cloud Functions (Node.js / TypeScript) for Chatzo Real Money Wallet Recharge
 *
 * Implements:
 * 1. `createRechargeOrder(packId)` - Callable Cloud Function
 * 2. `verifyAndCreditPayment(orderId, paymentId, signature)` - Callable Cloud Function
 * 3. `razorpayWebhook` - HTTP Webhook Endpoint for `payment.captured` failsafe recovery
 */

import {
  RECHARGE_PACKS_MATRIX,
  RechargePackId,
  TEN_DAYS_MS,
  getRechargePackById,
} from '../config/rechargePacks';
import { calculateVipProgress } from '../utils/vipHelper';

export interface CreateOrderRequestPayload {
  packId: RechargePackId;
}

export interface CreateOrderResponsePayload {
  orderId: string;
  razorpayOrderId: string;
  amountPaise: number;
  amountInr: number;
  currency: 'INR';
  packId: RechargePackId;
  coins: number;
  exp: number;
  keyId: string;
}

export interface VerifyPaymentRequestPayload {
  orderId: string;
  paymentId: string;
  signature: string;
}

export interface VerifyPaymentResponsePayload {
  success: boolean;
  alreadyCompleted?: boolean;
  orderId: string;
  paymentId: string;
  coinsCredited: number;
  expCredited: number;
  newVipLevel: number;
  newVipTitle: string;
  unlockedStarterPack: boolean;
  expiresAt?: number | null;
}

/**
 * Backend Razorpay Test Mode Credentials
 * Key ID: "rzp_test_YOUR_KEY_ID_HERE"
 * Key Secret: "YOUR_KEY_SECRET_HERE"
 */
export const RAZORPAY_BACKEND_CONFIG = {
  key_id:
    (typeof process !== 'undefined' && process.env?.RAZORPAY_KEY_ID) ||
    'rzp_test_YOUR_KEY_ID_HERE',
  key_secret:
    (typeof process !== 'undefined' && process.env?.RAZORPAY_KEY_SECRET) ||
    'YOUR_KEY_SECRET_HERE',
  webhook_secret:
    (typeof process !== 'undefined' && process.env?.RAZORPAY_WEBHOOK_SECRET) ||
    'YOUR_KEY_SECRET_HERE',
};

/**
 * Helper to instantiate the official Razorpay Node SDK with the configured Key ID and Secret.
 * Example usage in Firebase Cloud Functions:
 *   import Razorpay from 'razorpay';
 *   const rzp = createRazorpayServerInstance(Razorpay);
 */
export function createRazorpayServerInstance(RazorpayCtor: any) {
  return new RazorpayCtor({
    key_id: RAZORPAY_BACKEND_CONFIG.key_id,
    key_secret: RAZORPAY_BACKEND_CONFIG.key_secret,
  });
}

/**
 * Reference Node.js Firebase Cloud Functions implementation using `firebase-functions`,
 * `firebase-admin`, `razorpay`, and Node `crypto` HMAC-SHA256 verification.
 *
 * Deployable directly inside a Firebase `functions/src/index.ts` environment.
 */
export const createCloudFunctionsHandlers = (deps: {
  adminDb: any;
  FieldValue: any;
  razorpayInstance: {
    orders: {
      create: (opts: {
        amount: number;
        currency: string;
        receipt: string;
        notes?: Record<string, string>;
      }) => Promise<{ id: string; amount: number; currency: string }>;
    };
  };
  createHmacSha256: (secret: string, payload: string) => string;
  razorpayKeyId?: string;
  razorpayKeySecret?: string;
  razorpayWebhookSecret?: string;
}) => {
  const {
    adminDb,
    FieldValue,
    razorpayInstance,
    createHmacSha256,
    razorpayKeyId = RAZORPAY_BACKEND_CONFIG.key_id,
    razorpayKeySecret = RAZORPAY_BACKEND_CONFIG.key_secret,
    razorpayWebhookSecret = RAZORPAY_BACKEND_CONFIG.webhook_secret,
  } = deps;

  /**
   * Shared Atomic Firestore Transaction that credits the user's wallet, VIP EXP,
   * and 10-day First Recharge starter rewards idempotently.
   */
  async function executeAtomicRechargeCredit(
    orderId: string,
    paymentId: string,
    signature: string,
    source: 'client_verify' | 'webhook'
  ): Promise<VerifyPaymentResponsePayload> {
    const orderRef = adminDb.collection('recharge_orders').doc(orderId);

    return await adminDb.runTransaction(async (transaction: any) => {
      // 1. Read recharge_orders/{orderId}. Abort / return early if already 'completed'
      const orderSnap = await transaction.get(orderRef);
      if (!orderSnap.exists) {
        throw new Error(`Order ${orderId} not found in recharge_orders.`);
      }

      const orderData = orderSnap.data();
      const pack = getRechargePackById(orderData.packId);
      if (!pack) {
        throw new Error(`Invalid packId (${orderData.packId}) on order ${orderId}.`);
      }

      if (orderData.status === 'completed') {
        return {
          success: true,
          alreadyCompleted: true,
          orderId,
          paymentId: orderData.paymentId || paymentId,
          coinsCredited: pack.totalCoins,
          expCredited: pack.exp,
          newVipLevel: orderData.creditedVipLevel ?? 1,
          newVipTitle: orderData.creditedVipTitle ?? 'Bronze Explorer',
          unlockedStarterPack: pack.id === 'pack_79',
          expiresAt: orderData.starterExpiresAt ?? null,
        };
      }

      const userId: string = orderData.userId;
      const userRef = adminDb.collection('users').doc(userId);

      // 2. Read users/{userId}
      const userSnap = await transaction.get(userRef);
      const userData = userSnap.exists ? userSnap.data() : {};

      if (pack.id === 'pack_79' && userData?.hasClaimedFirstRecharge === true) {
        throw new Error('First Recharge Special (pack_79) has already been claimed by this user.');
      }

      const prevDiamondsRecharged = Number(
        userData?.totalRechargeDiamonds ?? userData?.vipRechargeExp ?? 0
      );
      const nextTotalRechargeDiamonds = prevDiamondsRecharged + pack.totalCoins;
      const vipProg = calculateVipProgress(nextTotalRechargeDiamonds);
      const nextVipTier =
        vipProg.currentLevel >= 10
          ? 'SVIP'
          : vipProg.currentLevel >= 1
          ? 'VIP'
          : userData?.vipTier || 'none';

      const nowMs = Date.now();
      const tenDayExpiresAt = nowMs + TEN_DAYS_MS;

      const existingBackpack = Array.isArray(userData?.backpackItems)
        ? [...userData.backpackItems]
        : [];
      const existingUnlockedFrames = Array.isArray(userData?.unlockedFrames)
        ? [...userData.unlockedFrames]
        : [];
      const existingUnlockedItems = Array.isArray(userData?.unlockedItems)
        ? [...userData.unlockedItems]
        : [];

      const userUpdatePayload: Record<string, any> = {
        diamonds: FieldValue.increment(pack.totalCoins),
        totalRechargeDiamonds: nextTotalRechargeDiamonds,
        vipRechargeExp: nextTotalRechargeDiamonds,
        totalExp: nextTotalRechargeDiamonds,
        exp: nextTotalRechargeDiamonds,
        totalRechargeInr: FieldValue.increment(pack.priceInr),
        vipLevel: vipProg.currentLevel,
        level: vipProg.currentLevel,
        chatzoLevel: vipProg.currentLevel,
        vipTitle: vipProg.currentTitle,
        vipTier: nextVipTier,
        vipBadgeUrl: vipProg.currentLevel > 0 ? `vip-badge-${vipProg.currentLevel}` : '',
        economyResetV1: true,
        updatedAt: FieldValue.serverTimestamp(),
      };

      // 3. On user's 1st recharge (or pack_79), unlock First Recharge Bonus Frame + Entry for 1 Week (7 Days)
      const isUserFirstRecharge = !Boolean(userData?.hasClaimedFirstRecharge);
      if (isUserFirstRecharge || pack.id === 'pack_79') {
        userUpdatePayload.hasClaimedFirstRecharge = true;
        userUpdatePayload.activeAvatarFrame = 'frame-first-recharge';
        userUpdatePayload.avatarFrame = 'frame-first-recharge';
        userUpdatePayload.activeEntryEffect = 'cyber_car_entry';
        userUpdatePayload.entranceEffect = 'cyber_car_entry';
        userUpdatePayload.customArrivalAnimation = 'aurora-supercar';

        const starterItems = [
          {
            id: `bp_first_recharge_frame_${nowMs}`,
            itemId: 'frame-first-recharge',
            name: 'First Recharge Royal Frame (7 Days)',
            category: 'avatar-frame',
            icon: '👑',
            obtainedAt: nowMs,
            expiresAt: tenDayExpiresAt,
            status: 'active',
            source: 'pack_79_first_recharge',
          },
          {
            id: `bp_cyber_car_${nowMs}`,
            itemId: 'cyber_car_entry',
            name: 'Royal Throne King Entry (7 Days)',
            category: 'entrance-effect',
            icon: '🦁',
            obtainedAt: nowMs,
            expiresAt: tenDayExpiresAt,
            status: 'active',
            source: 'pack_79_first_recharge',
          },
        ];

        const filteredBackpack = existingBackpack.filter(
          (i: any) =>
            i.itemId !== 'frame-first-recharge' &&
            i.itemId !== 'neon_wings_starter' &&
            i.itemId !== 'cyber_car_entry'
        );
        userUpdatePayload.backpackItems = [...filteredBackpack, ...starterItems];

        if (!existingUnlockedFrames.includes('frame-first-recharge')) {
          existingUnlockedFrames.push('frame-first-recharge');
        }
        if (!existingUnlockedItems.includes('cyber_car_entry')) {
          existingUnlockedItems.push('cyber_car_entry');
        }
        userUpdatePayload.unlockedFrames = existingUnlockedFrames;
        userUpdatePayload.unlockedItems = existingUnlockedItems;

        // Also write individual documents to users/{userId}/backpack/{itemId}
        for (const item of starterItems) {
          const bpRef = userRef.collection('backpack').doc(item.itemId);
          transaction.set(bpRef, item, { merge: true });
        }
      }

      transaction.set(userRef, userUpdatePayload, { merge: true });

      // 4. Mark order status as 'completed'
      transaction.update(orderRef, {
        status: 'completed',
        paymentId,
        signature,
        verificationSource: source,
        creditedVipLevel: vipProg.currentLevel,
        creditedVipTitle: vipProg.currentTitle,
        starterExpiresAt: pack.id === 'pack_79' ? tenDayExpiresAt : null,
        completedAt: FieldValue.serverTimestamp(),
        completedAtMs: nowMs,
      });

      // 5. Append record to users/{userId}/wallet_history
      const historyRef = userRef.collection('wallet_history').doc(orderId);
      transaction.set(historyRef, {
        id: orderId,
        orderId,
        paymentId,
        userId,
        packId: pack.id,
        title: `${pack.title} (${pack.totalCoins.toLocaleString('en-IN')} Coins)`,
        amountInr: pack.priceInr,
        baseCoins: pack.baseCoins,
        bonusCoins: pack.bonusCoins,
        coinsCredited: pack.totalCoins,
        expCredited: pack.exp,
        vipLevelAfter: vipProg.currentLevel,
        unlockedStarterPack: pack.id === 'pack_79',
        starterExpiresAt: pack.id === 'pack_79' ? tenDayExpiresAt : null,
        status: 'completed',
        source,
        createdAt: FieldValue.serverTimestamp(),
        createdAtMs: nowMs,
      });

      return {
        success: true,
        alreadyCompleted: false,
        orderId,
        paymentId,
        coinsCredited: pack.totalCoins,
        expCredited: pack.exp,
        newVipLevel: vipProg.currentLevel,
        newVipTitle: vipProg.currentTitle,
        unlockedStarterPack: pack.id === 'pack_79',
        expiresAt: pack.id === 'pack_79' ? tenDayExpiresAt : null,
      };
    });
  }

  /**
   * 1. Callable Function: createRechargeOrder(packId)
   */
  const createRechargeOrder = async (
    data: CreateOrderRequestPayload,
    context: { auth?: { uid: string } }
  ): Promise<CreateOrderResponsePayload> => {
    if (!context.auth?.uid) {
      throw new Error('UNAUTHENTICATED: User must be signed in to create a recharge order.');
    }

    const userId = context.auth.uid;
    const pack = RECHARGE_PACKS_MATRIX[data.packId];
    if (!pack) {
      throw new Error(`INVALID_ARGUMENT: Unknown recharge pack "${data.packId}".`);
    }

    // If packId === 'pack_79', check users/{userId}.hasClaimedFirstRecharge
    if (pack.id === 'pack_79') {
      const userSnap = await adminDb.collection('users').doc(userId).get();
      if (userSnap.exists && userSnap.data()?.hasClaimedFirstRecharge === true) {
        throw new Error(
          'ALREADY_EXISTS: You have already claimed the ₹79 First Recharge Special Offer.'
        );
      }
    }

    // Create order using official Razorpay SDK (amount in paise, currency INR)
    const receiptId = `rcpt_${userId.slice(0, 8)}_${Date.now()}`;
    const rzpOrder = await razorpayInstance.orders.create({
      amount: pack.amountPaise,
      currency: 'INR',
      receipt: receiptId,
      notes: {
        userId,
        packId: pack.id,
        coins: String(pack.totalCoins),
        exp: String(pack.exp),
      },
    });

    const orderId = rzpOrder.id;

    // Save document in recharge_orders/{orderId} with status 'created'
    await adminDb
      .collection('recharge_orders')
      .doc(orderId)
      .set({
        orderId,
        razorpayOrderId: orderId,
        userId,
        packId: pack.id,
        title: pack.title,
        amount: pack.priceInr,
        amountPaise: pack.amountPaise,
        currency: 'INR',
        baseCoins: pack.baseCoins,
        bonusCoins: pack.bonusCoins,
        coins: pack.totalCoins,
        exp: pack.exp,
        status: 'created',
        createdAt: FieldValue.serverTimestamp(),
        createdAtMs: Date.now(),
      });

    return {
      orderId,
      razorpayOrderId: orderId,
      amountPaise: pack.amountPaise,
      amountInr: pack.priceInr,
      currency: 'INR',
      packId: pack.id,
      coins: pack.totalCoins,
      exp: pack.exp,
      keyId: razorpayKeyId,
    };
  };

  /**
   * 2. Callable Function: verifyAndCreditPayment(orderId, paymentId, signature)
   */
  const verifyAndCreditPayment = async (
    data: VerifyPaymentRequestPayload,
    context: { auth?: { uid: string } }
  ): Promise<VerifyPaymentResponsePayload> => {
    if (!context.auth?.uid) {
      throw new Error('UNAUTHENTICATED: User must be signed in to verify payment.');
    }

    const { orderId, paymentId, signature } = data;
    if (!orderId || !paymentId || !signature) {
      throw new Error('INVALID_ARGUMENT: Missing orderId, paymentId, or signature.');
    }

    // Verify Razorpay HMAC-SHA256 signature using RAZORPAY_KEY_SECRET
    const expectedSignature = createHmacSha256(
      razorpayKeySecret,
      `${orderId}|${paymentId}`
    );

    if (expectedSignature !== signature) {
      throw new Error('PERMISSION_DENIED: Invalid Razorpay payment signature.');
    }

    return await executeAtomicRechargeCredit(
      orderId,
      paymentId,
      signature,
      'client_verify'
    );
  };

  /**
   * 3. Webhook Handler: razorpayWebhook (Failsafe listener for `payment.captured`)
   */
  const razorpayWebhook = async (req: {
    headers: Record<string, string | undefined>;
    rawBody: string;
    body: any;
  }): Promise<{ statusCode: number; body: Record<string, any> }> => {
    const webhookSignature = req.headers['x-razorpay-signature'];
    if (!webhookSignature || !req.rawBody) {
      return { statusCode: 400, body: { error: 'Missing webhook signature or rawBody' } };
    }

    const expectedWebhookSig = createHmacSha256(razorpayWebhookSecret, req.rawBody);
    if (expectedWebhookSig !== webhookSignature) {
      return { statusCode: 401, body: { error: 'Invalid webhook signature' } };
    }

    const event = req.body?.event;
    if (event === 'payment.captured' || event === 'order.paid') {
      const paymentEntity = req.body?.payload?.payment?.entity;
      const orderId: string | undefined = paymentEntity?.order_id;
      const paymentId: string | undefined = paymentEntity?.id;

      if (orderId && paymentId) {
        const result = await executeAtomicRechargeCredit(
          orderId,
          paymentId,
          webhookSignature,
          'webhook'
        );
        return { statusCode: 200, body: { status: 'ok', result } };
      }
    }

    return { statusCode: 200, body: { status: 'ignored_event', event } };
  };

  return {
    createRechargeOrder,
    verifyAndCreditPayment,
    razorpayWebhook,
  };
};
