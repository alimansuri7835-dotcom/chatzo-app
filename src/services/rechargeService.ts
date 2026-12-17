import QRCode from 'qrcode';
import { doc, setDoc, getDoc, updateDoc, onSnapshot, collection, query, where, limit, getDocs, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { UpiRechargeOrder } from '../types';

export const RECHARGE_ORDERS_COLLECTION = 'recharge_orders';
const RECEIVER_UPI_CONFIG_DOC_ID = 'upi_payment_config';

export interface ReceiverUpiConfig {
  upiId: string;
  name: string;
  /** Optional 4-digit NPCI Merchant Category Code (ONLY for verified Business/Merchant VPAs). Leave empty for personal UPI IDs. */
  merchantCode?: string;
  /** Optional 10-digit PhonePe / GPay / Paytm registered mobile number for manual "To Mobile Number" transfers */
  mobileNumber?: string;
  /** Optional verbatim official NPCI UPI QR string imported from Admin's real PhonePe / Paytm / GPay / BharatPe QR screenshot */
  rawQrString?: string;
  /** Direct uploaded QR image Data URL (e.g. HDFC Bank - 7629 QR) so users pay via QR-only mode without seeing plain-text UPI ID */
  qrImageDataUrl?: string;
  /** Optional safe display label for QR-only mode (e.g., "HDFC Bank - 7629") */
  qrLabel?: string;
  /** Enables Offline UPI / QR + 12-digit UTR fallback mode for users (default: true) */
  offlineUpiEnabled?: boolean;
}

// Default receiver UPI ID preset for the app
export const DEFAULT_RECEIVER_UPI_ID = 'alimansuri7835@okaxis';
export const DEFAULT_RECEIVER_NAME = 'Ali Mansuri';

// Common UPI handles presets for quick Admin switching
export const UPI_HANDLE_PRESETS = [
  { id: 'alimansuri_okaxis', label: 'Ali Mansuri (alimansuri7835@okaxis)', upiId: 'alimansuri7835@okaxis', name: 'Ali Mansuri' },
  { id: 'alimansuri_ybl', label: 'Ali Mansuri PhonePe (alimansuri7835@ybl)', upiId: 'alimansuri7835@ybl', name: 'Ali Mansuri' },
  { id: 'alimansuri_paytm', label: 'Ali Mansuri Paytm (alimansuri7835@paytm)', upiId: 'alimansuri7835@paytm', name: 'Ali Mansuri' },
];

export const COMMON_UPI_HANDLES = [
  '@ybl',
  '@ibl',
  '@axl',
  '@okaxis',
  '@okhdfcbank',
  '@okicici',
  '@oksbi',
  '@paytm',
];

export function isValidUpiIdFormat(upiId: string): boolean {
  const trimmed = (upiId || '').trim();
  return /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$/.test(trimmed);
}

export function sanitizeRawUpiQrString(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.length > 512) return '';
  if (!/^upi:\/\/pay\?/i.test(trimmed)) return '';
  if (!/[?&]pa=[a-zA-Z0-9._-]+@[a-zA-Z0-9]+/i.test(trimmed)) return '';
  return trimmed;
}

export function hasVerifiedMerchantMode(config?: Partial<ReceiverUpiConfig> | null): boolean {
  if (!config) return false;
  const cleanMc = (config.merchantCode || '').replace(/\D/g, '');
  if (cleanMc.length === 4 && cleanMc !== '0000') return true;
  if (config.rawQrString) {
    const mcMatch = config.rawQrString.match(/[?&]mc=(\d{4})/i);
    if (mcMatch && mcMatch[1] !== '0000') return true;
  }
  return false;
}

/**
 * Get active receiver UPI ID from local storage cache or default
 */
export function sanitizeQrImageDataUrl(raw?: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed || trimmed.length > 350000) return '';
  if (!/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

/**
 * Get active receiver UPI / QR config from local storage cache or default
 */
export function getSavedReceiverUpiId(): ReceiverUpiConfig {
  try {
    const saved = localStorage.getItem('chatzo_custom_receiver_upi');
    if (saved) {
      const parsed = JSON.parse(saved);
      const cleanQrImg = sanitizeQrImageDataUrl(parsed?.qrImageDataUrl);
      if (cleanQrImg || (parsed?.upiId && isValidUpiIdFormat(parsed.upiId))) {
        return {
          upiId: isValidUpiIdFormat(parsed?.upiId)
            ? String(parsed.upiId).trim()
            : DEFAULT_RECEIVER_UPI_ID,
          name: String(parsed?.name || DEFAULT_RECEIVER_NAME).trim() || DEFAULT_RECEIVER_NAME,
          merchantCode: parsed?.merchantCode
            ? String(parsed.merchantCode).replace(/\D/g, '').slice(0, 4)
            : '',
          mobileNumber: parsed?.mobileNumber
            ? String(parsed.mobileNumber).replace(/\D/g, '').slice(0, 10)
            : '',
          rawQrString: sanitizeRawUpiQrString(parsed?.rawQrString),
          qrImageDataUrl: cleanQrImg,
          qrLabel: String(parsed?.qrLabel || '').trim().slice(0, 80),
          offlineUpiEnabled: parsed?.offlineUpiEnabled !== false,
        };
      }
    }
  } catch {}
  return {
    upiId: DEFAULT_RECEIVER_UPI_ID,
    name: DEFAULT_RECEIVER_NAME,
    merchantCode: '',
    mobileNumber: '',
    rawQrString: '',
    qrImageDataUrl: '',
    qrLabel: '',
    offlineUpiEnabled: true,
  };
}

/**
 * Save custom receiver UPI / QR config locally
 */
export function saveReceiverUpiId(
  upiId: string,
  name: string,
  merchantCode: string = '',
  mobileNumber: string = '',
  rawQrString: string = '',
  offlineUpiEnabled: boolean = true,
  qrImageDataUrl: string = '',
  qrLabel: string = ''
): void {
  const cleanUpi = upiId.trim();
  const cleanName = name.trim() || DEFAULT_RECEIVER_NAME;
  const cleanMc = merchantCode.replace(/\D/g, '').slice(0, 4);
  const cleanMobile = mobileNumber.replace(/\D/g, '').slice(0, 10);
  const cleanRawQr = sanitizeRawUpiQrString(rawQrString);
  const cleanQrImg = sanitizeQrImageDataUrl(qrImageDataUrl);
  const cleanQrLabel = String(qrLabel || '').trim().slice(0, 80);
  try {
    localStorage.setItem(
      'chatzo_custom_receiver_upi',
      JSON.stringify({
        upiId: cleanUpi,
        name: cleanName,
        merchantCode: cleanMc,
        mobileNumber: cleanMobile,
        rawQrString: cleanRawQr,
        qrImageDataUrl: cleanQrImg,
        qrLabel: cleanQrLabel,
        offlineUpiEnabled: offlineUpiEnabled !== false,
      })
    );
  } catch {}
}

/**
 * Persist receiver QR / UPI config to Firestore (`official_content/upi_payment_config`) so all users receive updates live.
 * Restricted to Official Master Admin (78350001 / alimansuri7835@gmail.com).
 */
export async function saveGlobalReceiverUpiConfig(
  config: ReceiverUpiConfig,
  caller?: { uniqueId?: string; email?: string }
): Promise<ReceiverUpiConfig> {
  const currentEmail = String(auth.currentUser?.email || caller?.email || '').toLowerCase();
  const isAuthorizedAdmin =
    caller?.uniqueId === '78350001' || currentEmail === 'alimansuri7835@gmail.com';
  if (!isAuthorizedAdmin) {
    throw new Error('Only Official Admin (78350001) can update the active payment QR configuration.');
  }

  const cleanQrImg = sanitizeQrImageDataUrl(config.qrImageDataUrl);
  const rawUpi = (config.upiId || '').trim();
  const cleanUpi = isValidUpiIdFormat(rawUpi)
    ? rawUpi
    : cleanQrImg
    ? DEFAULT_RECEIVER_UPI_ID
    : '';
  if (!cleanQrImg && !isValidUpiIdFormat(cleanUpi)) {
    throw new Error('Please upload a Payment QR image before saving.');
  }
  const cleanName = (config.name || DEFAULT_RECEIVER_NAME).trim().slice(0, 60) || DEFAULT_RECEIVER_NAME;
  const cleanMc = (config.merchantCode || '').replace(/\D/g, '').slice(0, 4);
  const cleanMobile = (config.mobileNumber || '').replace(/\D/g, '').slice(0, 10);
  const cleanRawQr = sanitizeRawUpiQrString(config.rawQrString);
  const cleanQrLabel = String(config.qrLabel || '').trim().slice(0, 80);
  const cleanOfflineEnabled = config.offlineUpiEnabled !== false;

  saveReceiverUpiId(
    cleanUpi,
    cleanName,
    cleanMc,
    cleanMobile,
    cleanRawQr,
    cleanOfflineEnabled,
    cleanQrImg,
    cleanQrLabel
  );

  const normalized: ReceiverUpiConfig = {
    upiId: cleanUpi,
    name: cleanName,
    merchantCode: cleanMc,
    mobileNumber: cleanMobile,
    rawQrString: cleanRawQr,
    qrImageDataUrl: cleanQrImg,
    qrLabel: cleanQrLabel,
    offlineUpiEnabled: cleanOfflineEnabled,
  };

  await setDoc(
    doc(db, 'official_content', RECEIVER_UPI_CONFIG_DOC_ID),
    {
      ...normalized,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  return normalized;
}

/**
 * Subscribe to the live global receiver QR / UPI config in Firestore
 */
export function subscribeToReceiverUpiConfig(
  callback: (config: ReceiverUpiConfig) => void
): () => void {
  callback(getSavedReceiverUpiId());
  try {
    const ref = doc(db, 'official_content', RECEIVER_UPI_CONFIG_DOC_ID);
    return onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<ReceiverUpiConfig>;
          const cleanQrImg = sanitizeQrImageDataUrl(data?.qrImageDataUrl);
          if (cleanQrImg || (data?.upiId && isValidUpiIdFormat(data.upiId))) {
            const next: ReceiverUpiConfig = {
              upiId: isValidUpiIdFormat(String(data?.upiId || ''))
                ? String(data.upiId).trim()
                : DEFAULT_RECEIVER_UPI_ID,
              name: String(data?.name || DEFAULT_RECEIVER_NAME).trim() || DEFAULT_RECEIVER_NAME,
              merchantCode: data?.merchantCode
                ? String(data.merchantCode).replace(/\D/g, '').slice(0, 4)
                : '',
              mobileNumber: data?.mobileNumber
                ? String(data.mobileNumber).replace(/\D/g, '').slice(0, 10)
                : '',
              rawQrString: sanitizeRawUpiQrString(data?.rawQrString),
              qrImageDataUrl: cleanQrImg,
              qrLabel: String(data?.qrLabel || '').trim().slice(0, 80),
              offlineUpiEnabled: data?.offlineUpiEnabled !== false,
            };
            saveReceiverUpiId(
              next.upiId,
              next.name,
              next.merchantCode,
              next.mobileNumber,
              next.rawQrString,
              next.offlineUpiEnabled,
              next.qrImageDataUrl,
              next.qrLabel
            );
            callback(next);
          }
        }
      },
      () => {
        // Keep local/default config silently on read fallback
      }
    );
  } catch {
    return () => {};
  }
}

/**
 * Compresses & normalizes an Admin-uploaded QR photo/screenshot into a crisp, Firestore-safe Data URL
 * (works across ALL desktop & mobile browsers regardless of BarcodeDetector availability).
 */
export async function compressQrImageFileToDataUrl(file: File): Promise<string> {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid PNG, JPG, or WebP QR image.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode the selected QR image.'));
    el.src = dataUrl;
  });

  const maxDim = 720;
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const targetW = Math.max(120, Math.round((img.width || 512) * scale));
  const targetH = Math.max(120, Math.round((img.height || 512) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas image processing is unavailable in this browser.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Prefer crisp lossless PNG if it fits comfortably under 220 KB, otherwise high-quality JPEG
  let result = canvas.toDataURL('image/png');
  if (result.length > 220000) {
    result = canvas.toDataURL('image/jpeg', 0.9);
  }
  if (result.length > 320000) {
    result = canvas.toDataURL('image/jpeg', 0.78);
  }
  if (result.length > 340000) {
    throw new Error('QR image is too large even after compression. Please crop tighter to the QR code.');
  }
  return result;
}

/**
 * Decode an official PhonePe / Google Pay / Paytm / BharatPe QR code image selected by Master Admin
 * directly in the browser using native BarcodeDetector (no external upload, zero base64 blobs stored).
 */
export async function decodeUpiQrFromImageFile(file: File): Promise<{
  rawQrString: string;
  upiId: string;
  name: string;
  merchantCode: string;
}> {
  const DetectorCtor = typeof window !== 'undefined' ? (window as any).BarcodeDetector : undefined;
  if (typeof DetectorCtor !== 'function') {
    throw new Error(
      'Is browser me auto QR photo read available nahi hai. Apna active UPI ID niche directly type karein (jaise number@ybl ya name@okaxis).'
    );
  }

  const bitmap = await createImageBitmap(file);
  try {
    const detector = new DetectorCtor({ formats: ['qr_code'] });
    const barcodes = await detector.detect(bitmap);
    const upiMatch = (barcodes || []).find(
      (b: any) => typeof b?.rawValue === 'string' && /^upi:\/\/pay\?/i.test(b.rawValue.trim())
    );
    if (!upiMatch?.rawValue) {
      throw new Error(
        'Image me valid UPI QR nahi mila. PhonePe / GPay / Paytm ka clear official QR screenshot select karein.'
      );
    }

    const rawQrString = sanitizeRawUpiQrString(upiMatch.rawValue);
    if (!rawQrString) {
      throw new Error('Detected QR valid NPCI UPI format me nahi hai.');
    }

    const queryPart = rawQrString.split('?')[1] || '';
    const params = new URLSearchParams(queryPart);
    const upiId = (params.get('pa') || '').trim();
    if (!isValidUpiIdFormat(upiId)) {
      throw new Error('QR code me valid UPI ID (pa) nahi mila.');
    }
    const name = (params.get('pn') || DEFAULT_RECEIVER_NAME).trim().slice(0, 60) || DEFAULT_RECEIVER_NAME;
    const rawMc = (params.get('mc') || '').replace(/\D/g, '').slice(0, 4);
    const merchantCode = rawMc.length === 4 && rawMc !== '0000' ? rawMc : '';

    return { rawQrString, upiId, name, merchantCode };
  } finally {
    try {
      bitmap.close();
    } catch {}
  }
}

/**
 * Construct NPCI-compliant UPI payment URI compatible with ALL Indian UPI apps (PhonePe, GPay, Paytm, BHIM).
 *
 * IMPORTANT NPCI RULE:
 * - For personal (P2P) VPAs without a verified 4-digit Merchant Category Code (`mc`), pre-filling `am=` or `tn=`
 *   causes PhonePe & Google Pay to reject the payment with "Something went wrong".
 * - Therefore, personal VPAs strictly use clean static P2P format: `upi://pay?pa=<vpa>&pn=<name>&cu=INR`.
 * - Verified Merchant VPAs with a 4-digit `merchantCode` (`mc`) include `mc`, `am`, and `tn`.
 */
export function buildUpiUri(params: {
  receiverUpiId: string;
  receiverName: string;
  amount: number;
  orderId: string;
  note?: string;
  merchantCode?: string;
  rawQrString?: string;
}): string {
  const cleanRaw = sanitizeRawUpiQrString(params.rawQrString);
  if (cleanRaw) {
    return cleanRaw;
  }

  const cleanUpi = (params.receiverUpiId || DEFAULT_RECEIVER_UPI_ID).trim().replace(/[^a-zA-Z0-9._@-]/g, '');
  const cleanName = encodeURIComponent(
    (params.receiverName || DEFAULT_RECEIVER_NAME).replace(/[^a-zA-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim() ||
      'Ali Mansuri'
  );
  const cleanMc = (params.merchantCode || '').replace(/\D/g, '');
  if (cleanMc.length === 4 && cleanMc !== '0000' && Number.isFinite(params.amount) && params.amount > 0) {
    const formattedAmount = Number(params.amount).toFixed(2);
    const note = encodeURIComponent(
      (params.note || 'Chatzo Recharge').replace(/[^a-zA-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) ||
        'Chatzo Recharge'
    );
    return `upi://pay?pa=${cleanUpi}&pn=${cleanName}&mc=${cleanMc}&am=${formattedAmount}&cu=INR&tn=${note}`;
  }

  return `upi://pay?pa=${cleanUpi}&pn=${cleanName}&cu=INR`;
}

/**
 * Convenience helper to produce the exact scannable NPCI QR payload for the active receiver config.
 */
export function buildQrPayload(
  config: ReceiverUpiConfig,
  amount: number,
  orderId: string,
  note?: string
): string {
  return buildUpiUri({
    receiverUpiId: config.upiId,
    receiverName: config.name,
    amount,
    orderId,
    note,
    merchantCode: config.merchantCode,
    rawQrString: config.rawQrString,
  });
}

/**
 * Generate razor-sharp NPCI-standard scannable QR Code Data URL.
 * Uses Level M error correction (official UPI QR spec — far less dense & much faster to scan on mobile cameras
 * than Level H), 512px HD resolution, and a 4-module pure white quiet zone.
 */
export async function generateUpiQrCodeDataUrl(upiUri: string): Promise<string> {
  try {
    return await QRCode.toDataURL(upiUri, {
      width: 512,
      margin: 4,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    });
  } catch (err) {
    console.error('Failed to generate UPI QR code:', err);
    throw err;
  }
}

/**
 * App-specific deep links for direct launch on mobile (NPCI P2P-safe)
 */
export function getAppSpecificUpiLinks(
  _upiUri: string,
  params: {
    receiverUpiId: string;
    receiverName: string;
    amount: number;
    orderId: string;
    merchantCode?: string;
    rawQrString?: string;
  }
): {
  gpay: string;
  phonepe: string;
  paytm: string;
  bhim: string;
  generic: string;
} {
  const genericUri = buildUpiUri(params);
  const queryString = genericUri.split('?')[1] || '';

  return {
    generic: genericUri,
    phonepe: `phonepe://pay?${queryString}`,
    gpay: `tez://upi/pay?${queryString}`,
    paytm: `paytmmp://pay?${queryString}`,
    bhim: `bhim://pay?${queryString}`,
  };
}

/**
 * Save new recharge order in Firestore & LocalStorage
 */
export async function saveRechargeOrder(order: UpiRechargeOrder): Promise<void> {
  // 1. Save to LocalStorage immediately
  try {
    const existingRaw = localStorage.getItem('chatzo_upi_recharge_orders');
    const existing: UpiRechargeOrder[] = existingRaw ? JSON.parse(existingRaw) : [];
    const updated = [order, ...existing.filter((o) => o.id !== order.id)].slice(0, 50);
    localStorage.setItem('chatzo_upi_recharge_orders', JSON.stringify(updated));
  } catch (e) {
    console.warn('LocalStorage save failed for recharge order:', e);
  }

  // 2. Persist to Firestore
  try {
    const orderDocRef = doc(db, RECHARGE_ORDERS_COLLECTION, order.id);
    await setDoc(orderDocRef, {
      ...order,
      updatedAt: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.warn('Firestore recharge order save notice:', err);
  }
}

/**
 * Update existing order status in Firestore & LocalStorage
 */
export async function updateRechargeOrderStatus(
  orderId: string,
  updates: Partial<UpiRechargeOrder>
): Promise<void> {
  // 1. Update LocalStorage
  try {
    const existingRaw = localStorage.getItem('chatzo_upi_recharge_orders');
    if (existingRaw) {
      const list: UpiRechargeOrder[] = JSON.parse(existingRaw);
      const updated = list.map((item) => (item.id === orderId ? { ...item, ...updates } : item));
      localStorage.setItem('chatzo_upi_recharge_orders', JSON.stringify(updated));
    }
  } catch {}

  // 2. Update Firestore
  try {
    const orderDocRef = doc(db, RECHARGE_ORDERS_COLLECTION, orderId);
    await updateDoc(orderDocRef, {
      ...updates,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Firestore update order notice:', err);
  }
}

/**
 * Retrieve user's recharge order history from LocalStorage with Firestore fallback
 */
export async function getUserRechargeOrders(userId: string): Promise<UpiRechargeOrder[]> {
  let localOrders: UpiRechargeOrder[] = [];
  try {
    const raw = localStorage.getItem('chatzo_upi_recharge_orders');
    if (raw) {
      localOrders = JSON.parse(raw);
    }
  } catch {}

  try {
    const ordersCol = collection(db, RECHARGE_ORDERS_COLLECTION);
    const q = query(
      ordersCol,
      where('userId', '==', userId),
      limit(25)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const firestoreOrders: UpiRechargeOrder[] = [];
      snap.forEach((d) => firestoreOrders.push(d.data() as UpiRechargeOrder));
      
      // Merge unique orders, prefer newest
      const mergedMap = new Map<string, UpiRechargeOrder>();
      localOrders.forEach((o) => mergedMap.set(o.id, o));
      firestoreOrders.forEach((o) => mergedMap.set(o.id, o));

      return Array.from(mergedMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
  } catch {
    // return local orders fallback
  }

  return localOrders;
}

/**
 * Generate a realistic random 12-digit UTR for quick testing
 */
export function generateTestUtr(): string {
  const yearDigit = '4'; // 2024/2026 current year code in Indian banking UTRs
  const dayOfYear = String(Math.floor(100 + Math.random() * 260));
  const randomSuffix = String(Math.floor(10000000 + Math.random() * 90000000));
  return `${yearDigit}${dayOfYear}${randomSuffix}`.slice(0, 12);
}
