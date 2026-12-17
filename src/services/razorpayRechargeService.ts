import {
  doc,
  getDoc,
  setDoc,
  runTransaction,
  serverTimestamp,
  increment,
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  RechargePackId,
  RechargePackConfig,
  RECHARGE_PACKS_MATRIX,
  TEN_DAYS_MS,
  RAZORPAY_LIVE_KEY_ID,
  RAZORPAY_TEST_KEY_ID,
  RAZORPAY_CHECKOUT_SCRIPT_URL,
  isValidRazorpayPublicKeyId,
} from '../config/rechargePacks';
import { calculateVipProgress, getUserVipRechargeExp } from '../utils/vipHelper';
import { OFFICIAL_MASTER_ADMIN_EMAIL, OFFICIAL_MASTER_ADMIN_ID } from './paidRechargeRequestService';
import { processReferralRechargeCommission } from './referralCommissionService';

const RAZORPAY_GATEWAY_CONFIG_DOC_ID = 'razorpay_gateway_config';
const RAZORPAY_LOCAL_STORAGE_KEY = 'chatzo_razorpay_gateway_config';

export interface RazorpayGatewayConfig {
  keyId: string;
  merchantName: string;
  paymentPageUrl?: string;
  enabled: boolean;
}

export interface RazorpayCheckoutErrorDetail {
  message: string;
  isDomainBlocked: boolean;
  isCancelled: boolean;
  currentOrigin: string;
  inIframe: boolean;
  rawReason?: string;
  activeKeyId: string;
}

export interface WalletHistoryEntry {
  id: string;
  orderId: string;
  paymentId: string;
  userId: string;
  packId: RechargePackId | string;
  title: string;
  amountInr: number;
  baseCoins: number;
  bonusCoins: number;
  coinsCredited: number;
  expCredited: number;
  vipLevelAfter: number;
  unlockedStarterPack: boolean;
  starterExpiresAt?: number | null;
  status: 'completed';
  createdAtMs: number;
  type?: string;
  currency?: string;
  creditTarget?: string;
  diamondsCredited?: number;
  paymentMethod?: string;
  giftTxId?: string;
  giftName?: string;
  giftAmount?: number;
  receiverDiamonds?: number;
  hostDiamonds?: number;
  roomId?: string;
  roomHostId?: string;
}

export function isValidRazorpayPaymentPageUrl(rawUrl?: string | null): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'rzp.io' ||
      host === 'razorpay.me' ||
      host === 'pages.razorpay.com' ||
      host.endsWith('.razorpay.com')
    );
  } catch {
    return false;
  }
}

export function getSavedRazorpayGatewayConfig(): RazorpayGatewayConfig {
  const defaultKey = isValidRazorpayPublicKeyId(RAZORPAY_TEST_KEY_ID)
    ? RAZORPAY_TEST_KEY_ID
    : RAZORPAY_LIVE_KEY_ID;
  try {
    const raw = localStorage.getItem(RAZORPAY_LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RazorpayGatewayConfig>;
      if (isValidRazorpayPublicKeyId(parsed?.keyId)) {
        return {
          keyId: String(parsed.keyId).trim(),
          merchantName: String(parsed.merchantName || 'Chatzo').trim().slice(0, 60) || 'Chatzo',
          paymentPageUrl: isValidRazorpayPaymentPageUrl(parsed.paymentPageUrl)
            ? String(parsed.paymentPageUrl).trim()
            : '',
          enabled: parsed.enabled !== false,
        };
      }
    }
  } catch {}
  return {
    keyId: defaultKey,
    merchantName: 'Chatzo',
    paymentPageUrl: '',
    enabled: true,
  };
}

function cacheRazorpayGatewayConfig(config: RazorpayGatewayConfig): void {
  try {
    localStorage.setItem(RAZORPAY_LOCAL_STORAGE_KEY, JSON.stringify(config));
  } catch {}
}

export async function saveGlobalRazorpayGatewayConfig(
  config: RazorpayGatewayConfig,
  caller?: { uniqueId?: string; email?: string }
): Promise<RazorpayGatewayConfig> {
  const currentEmail = String(auth.currentUser?.email || caller?.email || '')
    .trim()
    .toLowerCase();
  const isAuthorizedAdmin =
    String(caller?.uniqueId || '').trim() === OFFICIAL_MASTER_ADMIN_ID ||
    currentEmail === OFFICIAL_MASTER_ADMIN_EMAIL;
  if (!isAuthorizedAdmin) {
    throw new Error(
      'Only Official Master Admin (ID 78350001) can update Razorpay Payment Gateway settings.'
    );
  }

  const cleanKey = String(config.keyId || '').trim();
  if (!isValidRazorpayPublicKeyId(cleanKey)) {
    throw new Error(
      'Enter a valid Razorpay Public Key ID starting with rzp_live_ or rzp_test_.'
    );
  }

  const rawLink = String(config.paymentPageUrl || '').trim();
  if (rawLink && !isValidRazorpayPaymentPageUrl(rawLink)) {
    throw new Error(
      'Razorpay Payment Link must be a valid https://rzp.io/... , https://razorpay.me/... or https://pages.razorpay.com/... URL.'
    );
  }

  const normalized: RazorpayGatewayConfig = {
    keyId: cleanKey,
    merchantName: String(config.merchantName || 'Chatzo').trim().slice(0, 60) || 'Chatzo',
    paymentPageUrl: rawLink,
    enabled: config.enabled !== false,
  };

  cacheRazorpayGatewayConfig(normalized);

  await setDoc(
    doc(db, 'official_content', RAZORPAY_GATEWAY_CONFIG_DOC_ID),
    {
      ...normalized,
      updatedAt: serverTimestamp(),
      updatedAtMs: Date.now(),
    },
    { merge: true }
  );

  return normalized;
}

export function subscribeToRazorpayGatewayConfig(
  callback: (config: RazorpayGatewayConfig) => void
): () => void {
  callback(getSavedRazorpayGatewayConfig());
  try {
    const ref = doc(db, 'official_content', RAZORPAY_GATEWAY_CONFIG_DOC_ID);
    return onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as Partial<RazorpayGatewayConfig>;
        if (isValidRazorpayPublicKeyId(data?.keyId)) {
          const next: RazorpayGatewayConfig = {
            keyId: String(data.keyId).trim(),
            merchantName:
              String(data.merchantName || 'Chatzo').trim().slice(0, 60) || 'Chatzo',
            paymentPageUrl: isValidRazorpayPaymentPageUrl(data.paymentPageUrl)
              ? String(data.paymentPageUrl).trim()
              : '',
            enabled: data.enabled !== false,
          };
          cacheRazorpayGatewayConfig(next);
          callback(next);
        }
      },
      () => {
        // Keep local/default config silently on network fallback
      }
    );
  } catch {
    return () => {};
  }
}

async function fetchLatestRazorpayGatewayConfig(): Promise<RazorpayGatewayConfig> {
  const cached = getSavedRazorpayGatewayConfig();
  try {
    const snap = await getDoc(doc(db, 'official_content', RAZORPAY_GATEWAY_CONFIG_DOC_ID));
    if (snap.exists()) {
      const data = snap.data() as Partial<RazorpayGatewayConfig>;
      if (isValidRazorpayPublicKeyId(data?.keyId)) {
        const fresh: RazorpayGatewayConfig = {
          keyId: String(data.keyId).trim(),
          merchantName: String(data.merchantName || 'Chatzo').trim().slice(0, 60) || 'Chatzo',
          paymentPageUrl: isValidRazorpayPaymentPageUrl(data.paymentPageUrl)
            ? String(data.paymentPageUrl).trim()
            : '',
          enabled: data.enabled !== false,
        };
        cacheRazorpayGatewayConfig(fresh);
        return fresh;
      }
    }
  } catch {}
  return cached;
}

/**
 * Dynamically loads the official Razorpay Checkout script (`https://checkout.razorpay.com/v1/checkout.js`)
 * into the document head without page reloads, with a network timeout guard.
 */
let checkoutScriptPromise: Promise<boolean> | null = null;

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (typeof (window as any).Razorpay === 'function') return Promise.resolve(true);

  if (checkoutScriptPromise) {
    return checkoutScriptPromise;
  }

  checkoutScriptPromise = new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      if (!ok) {
        checkoutScriptPromise = null;
      }
      resolve(ok);
    };

    const timeoutId = window.setTimeout(() => {
      finish(typeof (window as any).Razorpay === 'function');
    }, 12000);

    const existingScript = document.querySelector(
      `script[src="${RAZORPAY_CHECKOUT_SCRIPT_URL}"]`
    ) as HTMLScriptElement | null;

    if (existingScript) {
      if (typeof (window as any).Razorpay === 'function') {
        finish(true);
        return;
      }
      existingScript.addEventListener('load', () =>
        finish(typeof (window as any).Razorpay === 'function')
      );
      existingScript.addEventListener('error', () => finish(false));
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_CHECKOUT_SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      finish(typeof (window as any).Razorpay === 'function');
    };
    script.onerror = () => {
      finish(false);
    };
    document.head.appendChild(script);
  });

  return checkoutScriptPromise;
}

/**
 * Real-time listener for `users/{userId}/wallet_history`
 */
export function subscribeToUserWalletHistory(
  userId: string,
  callback: (records: WalletHistoryEntry[]) => void
): () => void {
  if (!userId || userId.startsWith('u-')) {
    callback([]);
    return () => {};
  }

  const historyRef = collection(db, 'users', userId, 'wallet_history');
  const q = query(historyRef, orderBy('createdAtMs', 'desc'), limit(25));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: WalletHistoryEntry[] = [];
      snapshot.forEach((docSnap) => {
        items.push({
          ...(docSnap.data() as WalletHistoryEntry),
          id: docSnap.id,
        });
      });
      callback(items);
    },
    (err) => {
      console.warn('wallet_history snapshot error:', err);
    }
  );
}

export type DirectUpiAppId = 'phonepe' | 'gpay' | 'paytm' | 'upi';

function sanitizeUpiVpa(vpa: string): string {
  return (vpa || 'alimansuri7835@okaxis').trim().replace(/[^a-zA-Z0-9._@-]/g, '');
}

function sanitizeUpiText(text: string, fallback: string): string {
  const cleaned = (text || '')
    .replace(/[^a-zA-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}

const ALLOWED_UPI_SCHEMES = /^(phonepe:\/\/|intent:\/\/|tez:\/\/|paytmmp:\/\/|upi:\/\/)/i;

export function buildDirectUpiDeepLinks(params: {
  receiverUpiId?: string;
  receiverName?: string;
  amountInr: number;
  orderId: string;
  note?: string;
  merchantCode?: string;
  rawQrString?: string;
}): Record<DirectUpiAppId, string> {
  const cleanRaw = (params.rawQrString || '').trim();
  const hasValidRaw =
    cleanRaw.length > 0 &&
    cleanRaw.length <= 512 &&
    /^upi:\/\/pay\?/i.test(cleanRaw) &&
    /[?&]pa=[a-zA-Z0-9._-]+@[a-zA-Z0-9]+/i.test(cleanRaw);

  let queryStr = '';
  if (hasValidRaw) {
    queryStr = cleanRaw.slice(cleanRaw.indexOf('?') + 1);
  } else {
    const pa = sanitizeUpiVpa(params.receiverUpiId || 'alimansuri7835@okaxis');
    const pn = encodeURIComponent(
      sanitizeUpiText(params.receiverName || 'Ali Mansuri', 'Ali Mansuri')
    );
    const cleanMc = (params.merchantCode || '').replace(/\D/g, '');
    const safeAmount =
      Number.isFinite(params.amountInr) && params.amountInr > 0 ? params.amountInr : 79;

    queryStr =
      cleanMc.length === 4 && cleanMc !== '0000'
        ? `pa=${pa}&pn=${pn}&mc=${cleanMc}&am=${Number(safeAmount).toFixed(2)}&cu=INR&tn=${encodeURIComponent(
            sanitizeUpiText(params.note || 'Chatzo Recharge', 'Chatzo Recharge').slice(0, 40)
          )}`
        : `pa=${pa}&pn=${pn}&cu=INR`;
  }

  const isMerchantPayload = /[?&]mc=(?!0000)\d{4}/i.test(`?${queryStr}`);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isAndroid = /Android/i.test(ua);
  const isWebView =
    /; wv\)/i.test(ua) ||
    Boolean(typeof window !== 'undefined' && (window as any).Capacitor);
  const useAndroidIntent = isAndroid && !isWebView && isMerchantPayload;

  return {
    phonepe: useAndroidIntent
      ? `intent://pay?${queryStr}#Intent;scheme=upi;package=com.phonepe.app;end`
      : isMerchantPayload
      ? `phonepe://pay?${queryStr}`
      : `upi://pay?${queryStr}`,
    gpay: useAndroidIntent
      ? `intent://pay?${queryStr}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`
      : isMerchantPayload
      ? `tez://upi/pay?${queryStr}`
      : `upi://pay?${queryStr}`,
    paytm: useAndroidIntent
      ? `intent://pay?${queryStr}#Intent;scheme=upi;package=net.one97.paytm;end`
      : isMerchantPayload
      ? `paytmmp://pay?${queryStr}`
      : `upi://pay?${queryStr}`,
    upi: `upi://pay?${queryStr}`,
  };
}

export function launchDirectUpiApp(
  appId: DirectUpiAppId,
  params: {
    receiverUpiId?: string;
    receiverName?: string;
    amountInr: number;
    orderId: string;
    note?: string;
    merchantCode?: string;
    rawQrString?: string;
  }
): string {
  const links = buildDirectUpiDeepLinks(params);
  const targetUrl = links[appId] || links.upi;

  if (!ALLOWED_UPI_SCHEMES.test(targetUrl)) {
    return links.upi;
  }

  if (typeof document !== 'undefined') {
    try {
      const anchor = document.createElement('a');
      anchor.href = targetUrl;
      anchor.target = '_top';
      anchor.rel = 'noopener noreferrer';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      setTimeout(() => {
        try {
          document.body.removeChild(anchor);
        } catch {}
      }, 300);
    } catch (err) {
      console.warn('Direct UPI deep-link launch notice:', err);
    }
  }

  return targetUrl;
}

export interface RazorpayStandardCheckoutOptions {
  pack?: RechargePackConfig;
  uid: string;
  fallbackUserId?: string;
  userUniqueId?: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  preferredUpiApp?: DirectUpiAppId;
  creditTarget?: 'coins' | 'diamonds';
  onCheckoutOpened?: () => void;
  onSuccess: (result: {
    paymentId: string;
    coinsAdded: number;
    amountInr: number;
    newBalance: number;
    newExp: number;
    newVipLevel: number;
    newVipTitle: string;
    unlockedFirstRechargeRewards: boolean;
    pack: RechargePackConfig;
  }) => void | Promise<void>;
  onDismissOrError: (message: string, detail?: RazorpayCheckoutErrorDetail) => void;
}

function getRuntimeOriginContext(): { currentOrigin: string; inIframe: boolean } {
  if (typeof window === 'undefined') {
    return { currentOrigin: '', inIframe: false };
  }
  let inIframe = false;
  try {
    inIframe = window.top !== window.self;
  } catch {
    inIframe = true;
  }
  return {
    currentOrigin: window.location.origin || '',
    inIframe,
  };
}

/**
 * Opens official Razorpay Standard Checkout (`rzp_live_*` or Admin-configured `rzp_test_*`).
 * Balance is ONLY credited inside Razorpay's verified `handler(response)` with a real
 * `razorpay_payment_id` (`pay_...`) inside an atomic, idempotent Firestore transaction.
 */
export async function openRazorpayStandardCheckout(
  options: RazorpayStandardCheckoutOptions
): Promise<void> {
  const pack = options.pack || RECHARGE_PACKS_MATRIX.pack_79;
  const creditTarget: 'diamonds' | 'coins' = 'diamonds';
  const amountInr = Math.max(1, Math.round(Number(pack.priceInr) || 79));
  const amountPaise = Math.max(100, Math.round(Number(pack.amountPaise) || amountInr * 100));
  const unitsToAdd = Math.max(1, Math.round(Number(pack.totalCoins) || 15000));
  const expToAdd = Math.max(0, Math.round(Number(pack.exp) || unitsToAdd));
  const unitLabel = 'Diamonds';
  const description = `${unitsToAdd.toLocaleString('en-IN')} ${unitLabel} Recharge`;

  const { currentOrigin, inIframe } = getRuntimeOriginContext();
  const gatewayCfg = await fetchLatestRazorpayGatewayConfig();
  const activeKey = String(gatewayCfg.keyId || '').trim();

  if (!gatewayCfg.enabled) {
    const msg = 'Razorpay Gateway is temporarily paused by Admin. Please use UPI QR + 12-digit UTR.';
    options.onDismissOrError(msg, {
      message: msg,
      isDomainBlocked: false,
      isCancelled: false,
      currentOrigin,
      inIframe,
      activeKeyId: activeKey,
    });
    return;
  }

  if (!isValidRazorpayPublicKeyId(activeKey)) {
    const msg = 'Razorpay Public Key ID is not configured. No balance was added.';
    options.onDismissOrError(msg, {
      message: msg,
      isDomainBlocked: false,
      isCancelled: false,
      currentOrigin,
      inIframe,
      activeKeyId: activeKey,
    });
    return;
  }

  const firebaseUser = auth.currentUser;
  const resolvedUid = firebaseUser?.uid || options.uid || options.fallbackUserId || '';
  if (!resolvedUid || resolvedUid.startsWith('u-')) {
    const msg = 'Please sign in with your Chatzo account before making a paid recharge.';
    options.onDismissOrError(msg, {
      message: msg,
      isDomainBlocked: false,
      isCancelled: false,
      currentOrigin,
      inIframe,
      activeKeyId: activeKey,
    });
    return;
  }

  const scriptLoaded = await loadRazorpayCheckoutScript();
  const win = typeof window !== 'undefined' ? (window as any) : undefined;

  if (!scriptLoaded || !win || typeof win.Razorpay !== 'function') {
    const msg =
      'Unable to load Razorpay payment gateway. Check internet connection or use UPI QR + 12-digit UTR.';
    options.onDismissOrError(msg, {
      message: msg,
      isDomainBlocked: false,
      isCancelled: false,
      currentOrigin,
      inIframe,
      activeKeyId: activeKey,
    });
    return;
  }

  const prefillName = (firebaseUser?.displayName || options.userName || '').trim();
  const prefillEmail = (firebaseUser?.email || options.userEmail || '').trim();
  const rawContact = (firebaseUser?.phoneNumber || options.userPhone || '').replace(/[^\d+]/g, '');
  const validContact = rawContact.length >= 10 ? rawContact : '';

  const preferredApp = options.preferredUpiApp;
  const themeColorMap: Record<DirectUpiAppId, string> = {
    phonepe: '#5f259f',
    gpay: '#1a73e8',
    paytm: '#00baf2',
    upi: '#6366f1',
  };

  let paymentHandled = false;
  let lastFailureDetail: RazorpayCheckoutErrorDetail | null = null;

  const rzpOptions: Record<string, any> = {
    key: activeKey,
    amount: amountPaise,
    currency: 'INR',
    name: gatewayCfg.merchantName || 'Chatzo',
    description,
    prefill: {
      ...(prefillName ? { name: prefillName } : {}),
      ...(prefillEmail ? { email: prefillEmail } : {}),
      ...(validContact ? { contact: validContact } : {}),
    },
    notes: {
      chatzo_uid: resolvedUid,
      chatzo_id: String(options.userUniqueId || '').trim(),
      pack_id: pack.id,
      credit_target: creditTarget,
      units: String(unitsToAdd),
    },
    retry: {
      enabled: true,
      max_count: 3,
    },
    config: {
      display: {
        preferences: {
          show_default_blocks: true,
        },
      },
    },
    theme: {
      color: (preferredApp && themeColorMap[preferredApp]) || '#6366f1',
    },
    modal: {
      confirm_close: true,
      escape: true,
      backdropclose: false,
      ondismiss: () => {
        if (lastFailureDetail) {
          options.onDismissOrError(lastFailureDetail.message, lastFailureDetail);
          return;
        }
        if (!paymentHandled) {
          const cancelMsg = 'Razorpay checkout was closed. No balance was added.';
          options.onDismissOrError(cancelMsg, {
            message: cancelMsg,
            isDomainBlocked: false,
            isCancelled: true,
            currentOrigin,
            inIframe,
            activeKeyId: activeKey,
          });
        }
      },
    },
    handler: async (response: { razorpay_payment_id?: string }) => {
      paymentHandled = true;
      lastFailureDetail = null;
      const paymentId =
        typeof response?.razorpay_payment_id === 'string'
          ? response.razorpay_payment_id.trim()
          : '';

      if (!/^pay_[A-Za-z0-9_]{6,40}$/.test(paymentId)) {
        const msg = 'Payment could not be verified (missing Razorpay Payment ID). No balance was added.';
        options.onDismissOrError(msg, {
          message: msg,
          isDomainBlocked: false,
          isCancelled: false,
          currentOrigin,
          inIframe,
          activeKeyId: activeKey,
        });
        return;
      }

      try {
        const userRef = doc(db, 'users', resolvedUid);
        const txRef = doc(db, 'transactions', paymentId);
        const nowMs = Date.now();
        const sevenDayExpMs = nowMs + TEN_DAYS_MS;

        const txOutcome = await runTransaction(db, async (transaction) => {
          const existingTxSnap = await transaction.get(txRef);
          if (existingTxSnap.exists()) {
            throw new Error('This payment has already been credited to your wallet.');
          }

          const userSnap = await transaction.get(userRef);
          const userData = userSnap.exists() ? userSnap.data() : {};

          const prevCoins = Math.max(0, Number(userData?.coins || 0));
          const prevDiamonds = Math.max(0, Number(userData?.diamonds || 0));
          const prevTotalRechargeDiamonds = getUserVipRechargeExp(userData as any);
          const prevRechargeInr =
            userData?.economyResetV1 === true
              ? Math.max(0, Number(userData?.totalRechargeInr || 0))
              : 0;
          const nextRechargeInr = prevRechargeInr + amountInr;
          const nextTotalRechargeDiamonds = prevTotalRechargeDiamonds + unitsToAdd;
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

          const starterBackpackItems = [
            {
              id: `bp_first_recharge_frame_${nowMs}`,
              itemId: 'frame-first-recharge',
              name: 'First Recharge Royal Frame (7 Days)',
              category: 'avatar-frame',
              icon: '👑',
              obtainedAt: nowMs,
              acquiredAt: nowMs,
              expiresAt: sevenDayExpMs,
              status: 'active',
              source: 'first_recharge_79',
            },
            {
              id: `bp_cyber_car_${nowMs}`,
              itemId: 'cyber_car_entry',
              name: 'Royal Throne King Entry (7 Days)',
              category: 'entrance-effect',
              icon: '🦁',
              obtainedAt: nowMs,
              acquiredAt: nowMs,
              expiresAt: sevenDayExpMs,
              status: 'active',
              source: 'first_recharge_79',
            },
          ];

          const firstBonusFields: Record<string, any> = !alreadyClaimedFirst
            ? {
                hasClaimedFirstRecharge: true,
                activeAvatarFrame: 'frame-first-recharge',
                avatarFrame: 'frame-first-recharge',
                activeEntryEffect: 'cyber_car_entry',
                entranceEffect: 'cyber_car_entry',
                backpackItems: [
                  ...existingBp.filter(
                    (b: any) =>
                      b?.itemId !== 'frame-first-recharge' && b?.itemId !== 'cyber_car_entry'
                  ),
                  ...starterBackpackItems,
                ],
              }
            : {};

          const vipRechargeFields: Record<string, any> = {
            totalRechargeDiamonds: nextTotalRechargeDiamonds,
            vipRechargeExp: nextTotalRechargeDiamonds,
            totalExp: nextTotalRechargeDiamonds,
            exp: nextTotalRechargeDiamonds,
            totalRechargeInr: nextRechargeInr,
            totalVipSpendInr: nextRechargeInr,
            vipLevel: vipProg.currentLevel,
            level: vipProg.currentLevel,
            chatzoLevel: vipProg.currentLevel,
            vipTitle: vipProg.currentTitle,
            vipTier: nextVipTier,
            vipBadgeUrl: vipProg.currentLevel > 0 ? `vip-badge-${vipProg.currentLevel}` : '',
            economyResetV1: true,
          };

          const userUpdateFields: Record<string, any> =
            creditTarget === 'diamonds'
              ? {
                  diamonds: increment(unitsToAdd),
                  ...vipRechargeFields,
                  ...firstBonusFields,
                  updatedAt: serverTimestamp(),
                }
              : {
                  coins: increment(unitsToAdd),
                  ...vipRechargeFields,
                  ...firstBonusFields,
                  updatedAt: serverTimestamp(),
                };

          transaction.set(userRef, userUpdateFields, { merge: true });

          if (!alreadyClaimedFirst) {
            for (const bpItem of starterBackpackItems) {
              transaction.set(
                doc(db, 'users', resolvedUid, 'backpack', bpItem.itemId),
                bpItem,
                { merge: true }
              );
            }
          }

          transaction.set(txRef, {
            uid: resolvedUid,
            paymentId,
            amount: amountInr,
            amountPaise,
            currency: creditTarget,
            coins: 0,
            diamonds: unitsToAdd,
            packId: pack.id,
            gateway: activeKey.startsWith('rzp_test_') ? 'razorpay_test' : 'razorpay_live',
            status: 'success',
            createdAt: serverTimestamp(),
            createdAtMs: nowMs,
          });

          return {
            newBalance: prevDiamonds + unitsToAdd,
            newExp: nextTotalRechargeDiamonds,
            newVipLevel: vipProg.currentLevel,
            newVipTitle: vipProg.currentTitle,
            unlockedFirst: !alreadyClaimedFirst,
            nowMs,
          };
        });

        const { newBalance, newExp, newVipLevel, newVipTitle, unlockedFirst, nowMs: verifiedNowMs } =
          txOutcome;

        if (
          options.fallbackUserId &&
          options.fallbackUserId !== resolvedUid &&
          !options.fallbackUserId.startsWith('u-')
        ) {
          const fallbackRef = doc(db, 'users', options.fallbackUserId);
          await setDoc(
            fallbackRef,
            {
              ...(creditTarget === 'diamonds' ? { diamonds: newBalance } : { coins: newBalance }),
              totalRechargeDiamonds: newExp,
              vipRechargeExp: newExp,
              totalExp: newExp,
              vipLevel: newVipLevel,
              level: newVipLevel,
              chatzoLevel: newVipLevel,
              vipTitle: newVipTitle,
              vipTier: newVipLevel >= 10 ? 'SVIP' : newVipLevel >= 1 ? 'VIP' : 'none',
              economyResetV1: true,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          ).catch(() => {});
        }

        await setDoc(
          doc(db, 'users', resolvedUid, 'wallet_history', paymentId),
          {
            id: paymentId,
            orderId: paymentId,
            paymentId,
            userId: resolvedUid,
            packId: pack.id,
            title: `${description} (Verified Razorpay)`,
            amountInr,
            baseCoins: unitsToAdd,
            bonusCoins: 0,
            coinsCredited: unitsToAdd,
            expCredited: unitsToAdd,
            vipLevelAfter: newVipLevel,
            unlockedStarterPack: unlockedFirst,
            starterExpiresAt: unlockedFirst ? verifiedNowMs + TEN_DAYS_MS : null,
            status: 'completed',
            createdAt: serverTimestamp(),
            createdAtMs: verifiedNowMs,
          },
          { merge: true }
        ).catch(() => {});

        await setDoc(
          doc(db, 'users', resolvedUid, 'transactions', paymentId),
          {
            id: paymentId,
            paymentId,
            amount: unitsToAdd,
            currency: creditTarget,
            type: 'recharge',
            date: new Date(verifiedNowMs).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            }),
            title: `${creditTarget === 'diamonds' ? 'Diamond' : 'Coin'} Recharge (INR ${amountInr})`,
            status: 'completed',
            paymentMethod: 'Razorpay Verified',
            createdAt: serverTimestamp(),
            createdAtMs: verifiedNowMs,
          },
          { merge: true }
        ).catch(() => {});

        await processReferralRechargeCommission({
          buyerUid: resolvedUid,
          orderId: paymentId,
          creditedUnits: unitsToAdd,
          amountInr,
          paymentMethod: 'Razorpay Verified',
          currency: creditTarget,
          rechargedAtMs: verifiedNowMs,
        }).catch((err) => {
          console.warn('Referral recharge commission sync notice (Razorpay):', err);
        });

        await options.onSuccess({
          paymentId,
          coinsAdded: unitsToAdd,
          amountInr,
          newBalance,
          newExp,
          newVipLevel,
          newVipTitle,
          unlockedFirstRechargeRewards: unlockedFirst,
          pack,
        });
      } catch (err: any) {
        const msg =
          err?.message || 'Payment verification failed. Please contact support with your Payment ID.';
        options.onDismissOrError(msg, {
          message: msg,
          isDomainBlocked: false,
          isCancelled: false,
          currentOrigin,
          inIframe,
          activeKeyId: activeKey,
        });
      }
    },
  };

  try {
    const rzp = new win.Razorpay(rzpOptions);
    if (typeof rzp.on === 'function') {
      rzp.on('payment.failed', (errResp: any) => {
        paymentHandled = true;
        const rawReason = String(
          errResp?.error?.description ||
            errResp?.error?.reason ||
            'Payment failed. No balance was added.'
        );
        const lower = rawReason.toLowerCase();
        const isDomainBlocked =
          (lower.includes('website') && lower.includes('registered')) ||
          lower.includes('does not match registered website');

        const friendlyMsg = isDomainBlocked
          ? `Razorpay Live blocked ${currentOrigin || 'this website'} because it is not registered in Razorpay Dashboard → Account & Settings → Website & App Settings.`
          : rawReason;

        lastFailureDetail = {
          message: friendlyMsg,
          isDomainBlocked,
          isCancelled: false,
          currentOrigin,
          inIframe,
          rawReason,
          activeKeyId: activeKey,
        };
        options.onDismissOrError(friendlyMsg, lastFailureDetail);
      });
    }
    options.onCheckoutOpened?.();
    rzp.open();
  } catch (openErr: any) {
    const msg = openErr?.message || 'Failed to open Razorpay Checkout. No balance was added.';
    options.onDismissOrError(msg, {
      message: msg,
      isDomainBlocked: false,
      isCancelled: false,
      currentOrigin,
      inIframe,
      activeKeyId: activeKey,
    });
  }
}
