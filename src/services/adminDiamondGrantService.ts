import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { BackpackInventoryItem, User } from '../types';
import { CHATZO_LOGO_URL, DEFAULT_AVATAR_DATA_URI } from '../utils/freshPlaceholders';
import { upsertBagInventoryItem } from '../utils/bagFlowHelper';

export const OFFICIAL_DIAMOND_ADMIN_ID = '78350001';
export const OFFICIAL_DIAMOND_ADMIN_EMAIL = 'alimansuri7835@gmail.com';
export const ADMIN_DIAMOND_GRANTS_COLLECTION = 'admin_diamond_grants';
export const RECIPIENT_ID_REGEX = /^7835\d{4}$/;

export interface DiamondGrantRecipient {
  uid: string;
  uniqueId: string;
  name: string;
  username: string;
  avatar: string;
  diamonds: number;
  coins: number;
  vipLevel: number;
}

export interface AdminDiamondGrantRecord {
  id: string;
  adminUid: string;
  adminUniqueId: string;
  adminName: string;
  recipientUid: string;
  recipientUniqueId: string;
  recipientName: string;
  recipientAvatar: string;
  amount: number;
  previousBalance: number;
  newBalance: number;
  note: string;
  createdAtMs: number;
}

export interface GrantFreeDiamondsResult {
  grant: AdminDiamondGrantRecord;
  previousBalance: number;
  newBalance: number;
}

/**
 * Strictly verifies whether the logged-in user is Official Master Admin ID 78350001.
 */
export function isOfficialDiamondAdmin(user: Pick<User, 'uniqueId'> | null | undefined): boolean {
  return String(user?.uniqueId || '').trim() === OFFICIAL_DIAMOND_ADMIN_ID;
}

/**
 * Validates that a recipient ID is an 8-digit Chatzo ID starting with 7835 (e.g., 7835xxxx).
 */
export function isValidRecipientChatzoId(rawId: string): boolean {
  return RECIPIENT_ID_REGEX.test(rawId.trim());
}

function formatReadableTimestamp(tsMs: number): string {
  try {
    return new Date(tsMs).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}

/**
 * Fetches a recipient's live Firestore profile by their 8-digit Chatzo ID (7835xxxx).
 * Always reads fresh data from Firestore so current diamond balance is authoritative.
 */
export async function lookupDiamondGrantRecipient(
  rawUniqueId: string
): Promise<DiamondGrantRecipient | null> {
  const cleanId = rawUniqueId.trim();
  if (!isValidRecipientChatzoId(cleanId)) {
    throw new Error('Please enter a valid 8-digit User ID starting with 7835 (e.g., 78350002).');
  }

  try {
    const usersRef = collection(db, 'users');
    const q = query(usersRef, where('uniqueId', '==', cleanId), limit(1));
    const snap = await getDocs(q);

    if (snap.empty) {
      return null;
    }

    const docSnap = snap.docs[0];
    const data = docSnap.data() as Record<string, any>;

    return {
      uid: docSnap.id,
      uniqueId: String(data.uniqueId || cleanId),
      name: String(data.name || data.displayName || 'Chatzo User'),
      username: String(data.username || `user_${cleanId}`),
      avatar: String(data.avatar || data.photoURL || DEFAULT_AVATAR_DATA_URI),
      diamonds: Number.isFinite(Number(data.diamonds)) ? Number(data.diamonds) : 0,
      coins: Number.isFinite(Number(data.coins)) ? Number(data.coins) : 0,
      vipLevel: Number.isFinite(Number(data.vipLevel)) ? Number(data.vipLevel) : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

/**
 * Official Master Admin (ID 78350001 ONLY):
 * Atomically credits free Diamonds directly to the recipient's wallet in Firestore
 * WITHOUT deducting from the admin's personal wallet, and records:
 * 1. Recipient wallet transaction ("Official Diamond Gift")
 * 2. Recipient in-app notification
 * 3. Audit log entry in `admin_diamond_grants`
 */
export async function grantOfficialFreeDiamonds(params: {
  adminUser: User;
  recipient: DiamondGrantRecipient;
  amount: number;
  note?: string;
}): Promise<GrantFreeDiamondsResult> {
  const { adminUser, recipient } = params;

  // 1. Strict client + Firebase Auth verification
  if (!isOfficialDiamondAdmin(adminUser)) {
    throw new Error('Access denied: Only Official Admin ID 78350001 can grant free diamonds.');
  }

  const firebaseUser = auth.currentUser;
  if (!firebaseUser) {
    throw new Error('Authentication required: Please sign in as Official Admin ID 78350001.');
  }

  const cleanRecipientId = String(recipient.uniqueId || '').trim();
  if (!isValidRecipientChatzoId(cleanRecipientId) || !recipient.uid) {
    throw new Error('Invalid recipient User ID. Must be an 8-digit ID starting with 7835.');
  }

  const sanitizedAmount = Math.floor(Number(params.amount));
  if (!Number.isFinite(sanitizedAmount) || sanitizedAmount <= 0) {
    throw new Error('Please enter a valid diamond amount greater than 0.');
  }

  const cleanNote = String(params.note || '')
    .trim()
    .slice(0, 200);

  const nowMs = Date.now();
  const formattedDate = formatReadableTimestamp(nowMs);

  const adminRef = doc(db, 'users', firebaseUser.uid);
  const recipientRef = doc(db, 'users', recipient.uid);
  const recipientTxRef = doc(collection(db, 'users', recipient.uid, 'transactions'));
  const recipientNotifRef = doc(collection(db, 'users', recipient.uid, 'notifications'));
  const grantLogRef = doc(collection(db, ADMIN_DIAMOND_GRANTS_COLLECTION));

  try {
    const result = await runTransaction(db, async (tx) => {
      // Server-authoritative verification of the caller's Firestore profile inside the transaction
      const adminSnap = await tx.get(adminRef);
      const adminData = adminSnap.exists() ? (adminSnap.data() as Record<string, any>) : null;
      const callerUniqueId = String(adminData?.uniqueId || '').trim();
      const callerEmail = String(firebaseUser.email || '').toLowerCase().trim();
      const isVerifiedMasterAdmin =
        callerUniqueId === OFFICIAL_DIAMOND_ADMIN_ID ||
        (callerEmail === OFFICIAL_DIAMOND_ADMIN_EMAIL &&
          Boolean(firebaseUser.emailVerified) &&
          String(adminUser.uniqueId || '').trim() === OFFICIAL_DIAMOND_ADMIN_ID);

      if (!isVerifiedMasterAdmin) {
        throw new Error(
          'Access denied: Firestore profile verification failed for Official Admin ID 78350001.'
        );
      }

      const recipientSnap = await tx.get(recipientRef);
      if (!recipientSnap.exists()) {
        throw new Error(`Recipient user (ID: ${cleanRecipientId}) no longer exists in Firestore.`);
      }

      const recipientData = recipientSnap.data() as Record<string, any>;
      const liveUniqueId = String(recipientData.uniqueId || '').trim();
      if (liveUniqueId && liveUniqueId !== cleanRecipientId) {
        throw new Error('Recipient ID mismatch detected. Please re-check the user and try again.');
      }

      const previousBalance = Number.isFinite(Number(recipientData.diamonds))
        ? Number(recipientData.diamonds)
        : 0;
      const newBalance = previousBalance + sanitizedAmount;
      const liveRecipientName = String(
        recipientData.name || recipientData.displayName || recipient.name || 'Chatzo User'
      );
      const liveRecipientAvatar = String(
        recipientData.avatar || recipientData.photoURL || recipient.avatar || DEFAULT_AVATAR_DATA_URI
      );

      // Record Official Diamond Grant as a Bonus item inside the recipient's Bag
      const existingBackpack = Array.isArray(recipientData.backpackItems)
        ? (recipientData.backpackItems as BackpackInventoryItem[])
        : [];
      const adminBonusBagItem: BackpackInventoryItem = {
        id: `admin-bonus-${grantLogRef.id}`,
        itemId: `admin-bonus-${grantLogRef.id}`,
        name: cleanNote ? `Bonus: ${cleanNote}` : 'Official Diamond Bonus',
        category: 'bonus',
        bagType: 'bonus',
        icon: '💎',
        diamondAmount: sanitizedAmount,
        coinPrice: sanitizedAmount,
        quantity: 1,
        isSendable: false,
        obtainedAt: nowMs,
        expiresAt: null,
        status: 'active',
        source: `Master Admin (${OFFICIAL_DIAMOND_ADMIN_ID})`,
        senderName: 'Chatzo Official Admin',
        ...(cleanNote ? { note: cleanNote } : {}),
      };
      const nextBackpackItems = upsertBagInventoryItem(existingBackpack, adminBonusBagItem, {
        stackQuantity: false,
      });

      // Credit ONLY the recipient's diamonds balance & record bonus in Bag; NEVER deduct from admin's personal wallet
      tx.update(recipientRef, {
        diamonds: newBalance,
        backpackItems: nextBackpackItems,
        coinsResetV3: true,
        updatedAt: serverTimestamp(),
      });

      // Record wallet transaction in recipient's history labeled "Official Diamond Gift"
      tx.set(recipientTxRef, {
        id: recipientTxRef.id,
        type: 'gift_received',
        amount: sanitizedAmount,
        currency: 'diamonds',
        title: 'Official Diamond Gift',
        status: 'completed',
        date: formattedDate,
        paymentMethod: cleanNote
          ? `Official Admin (${OFFICIAL_DIAMOND_ADMIN_ID}) • ${cleanNote}`
          : `Official Admin (${OFFICIAL_DIAMOND_ADMIN_ID})`,
        note: cleanNote,
        grantedByAdminId: OFFICIAL_DIAMOND_ADMIN_ID,
        createdAtMs: nowMs,
        createdAt: serverTimestamp(),
      });

      // Send in-app notification to the recipient
      const notifMessage = cleanNote
        ? `You received +${sanitizedAmount.toLocaleString()} free Diamonds from Chatzo Official Admin (${cleanNote}).`
        : `You received +${sanitizedAmount.toLocaleString()} free Diamonds from Chatzo Official Admin.`;

      tx.set(recipientNotifRef, {
        title: 'Official Diamond Gift 💎',
        message: notifMessage,
        type: 'gift',
        timestamp: formattedDate,
        isRead: false,
        read: false,
        senderId: firebaseUser.uid,
        senderName: 'Chatzo Official Admin',
        senderAvatar: CHATZO_LOGO_URL,
        amount: sanitizedAmount,
        note: cleanNote,
        createdAtMs: nowMs,
        createdAt: serverTimestamp(),
      });

      // Append immutable audit log entry for Master Admin Console
      const grantRecord: AdminDiamondGrantRecord = {
        id: grantLogRef.id,
        adminUid: firebaseUser.uid,
        adminUniqueId: OFFICIAL_DIAMOND_ADMIN_ID,
        adminName: String(adminData?.name || adminUser.name || 'Official Admin'),
        recipientUid: recipient.uid,
        recipientUniqueId: cleanRecipientId,
        recipientName: liveRecipientName,
        recipientAvatar: liveRecipientAvatar,
        amount: sanitizedAmount,
        previousBalance,
        newBalance,
        note: cleanNote,
        createdAtMs: nowMs,
      };

      tx.set(grantLogRef, {
        ...grantRecord,
        createdAt: serverTimestamp(),
      });

      return {
        grant: grantRecord,
        previousBalance,
        newBalance,
      };
    });

    return result;
  } catch (error: any) {
    // Re-throw business/validation errors cleanly for user-facing toast without masking them
    const msg = String(error?.message || '');
    if (
      msg.startsWith('Access denied:') ||
      msg.startsWith('Recipient ') ||
      msg.startsWith('Authentication required:') ||
      msg.startsWith('Invalid recipient') ||
      msg.startsWith('Please enter')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, ADMIN_DIAMOND_GRANTS_COLLECTION);
  }
}

/**
 * Live real-time subscription to Recent Admin Diamond Grants (bounded to latest 50 records).
 */
export function subscribeToRecentAdminDiamondGrants(
  onUpdate: (grants: AdminDiamondGrantRecord[]) => void,
  onError?: (err: Error) => void,
  maxItems: number = 50
): () => void {
  const grantsRef = collection(db, ADMIN_DIAMOND_GRANTS_COLLECTION);
  const q = query(grantsRef, orderBy('createdAtMs', 'desc'), limit(maxItems));

  return onSnapshot(
    q,
    (snap) => {
      const items: AdminDiamondGrantRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, any>;
        return {
          id: d.id,
          adminUid: String(data.adminUid || ''),
          adminUniqueId: String(data.adminUniqueId || OFFICIAL_DIAMOND_ADMIN_ID),
          adminName: String(data.adminName || 'Official Admin'),
          recipientUid: String(data.recipientUid || ''),
          recipientUniqueId: String(data.recipientUniqueId || ''),
          recipientName: String(data.recipientName || 'Chatzo User'),
          recipientAvatar: String(data.recipientAvatar || DEFAULT_AVATAR_DATA_URI),
          amount: Number(data.amount || 0),
          previousBalance: Number(data.previousBalance || 0),
          newBalance: Number(data.newBalance || 0),
          note: String(data.note || ''),
          createdAtMs:
            Number(data.createdAtMs) ||
            (typeof data.createdAt?.toMillis === 'function' ? data.createdAt.toMillis() : Date.now()),
        };
      });
      onUpdate(items);
    },
    (error) => {
      console.warn('[AdminDiamondGrant] Failed to stream recent grants:', error);
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  );
}

/**
 * One-time refresh helper for Recent Admin Diamond Grants.
 */
export async function fetchRecentAdminDiamondGrants(
  maxItems: number = 50
): Promise<AdminDiamondGrantRecord[]> {
  try {
    const grantsRef = collection(db, ADMIN_DIAMOND_GRANTS_COLLECTION);
    const q = query(grantsRef, orderBy('createdAtMs', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, any>;
      return {
        id: d.id,
        adminUid: String(data.adminUid || ''),
        adminUniqueId: String(data.adminUniqueId || OFFICIAL_DIAMOND_ADMIN_ID),
        adminName: String(data.adminName || 'Official Admin'),
        recipientUid: String(data.recipientUid || ''),
        recipientUniqueId: String(data.recipientUniqueId || ''),
        recipientName: String(data.recipientName || 'Chatzo User'),
        recipientAvatar: String(data.recipientAvatar || DEFAULT_AVATAR_DATA_URI),
        amount: Number(data.amount || 0),
        previousBalance: Number(data.previousBalance || 0),
        newBalance: Number(data.newBalance || 0),
        note: String(data.note || ''),
        createdAtMs:
          Number(data.createdAtMs) ||
          (typeof data.createdAt?.toMillis === 'function' ? data.createdAt.toMillis() : Date.now()),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ADMIN_DIAMOND_GRANTS_COLLECTION);
  }
}
