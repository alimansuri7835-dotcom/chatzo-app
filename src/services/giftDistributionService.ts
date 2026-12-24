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
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { BackpackInventoryItem, GiftItem, GiftWallEntry, User } from '../types';
import { CHATZO_OFFICIAL_MAIN_ADMIN_ID } from '../config/officialChatroom';
import { decrementBagInventoryItem, upsertBagInventoryItem } from '../utils/bagFlowHelper';

export const GIFT_TRANSACTIONS_COLLECTION = 'giftTransactions';
export const LEGACY_GIFT_TRANSACTIONS_COLLECTION = 'gift_transactions';

export interface GiftDiamondSplit {
  giftAmount: number;
  receiverDiamonds: number; // 20%
  hostDiamonds: number; // 10%
  platformShare: number; // 70%
}

export interface GiftTransactionLog {
  id: string;
  giftTxId: string;
  roomId: string;
  roomTitle?: string;
  roomHostId: string;
  roomHostUniqueId?: string;
  roomHostName?: string;
  senderId: string;
  senderUniqueId?: string;
  senderName: string;
  senderAvatar?: string;
  receiverId: string;
  receiverUniqueId?: string;
  receiverName: string;
  receiverAvatar?: string;
  giftId: string;
  giftName: string;
  giftIcon?: string;
  combo: number;
  giftAmount: number;
  coinSpend?: number;
  diamondSpend?: number;
  receiverDiamonds: number; // +20% Gift Diamonds
  hostDiamonds: number; // +10% Room Host Diamonds
  platformShare: number; // 70% Platform balance
  status: 'completed';
  createdAtMs: number;
  createdAt?: any;
}

export interface ExecuteGiftDistributionParams {
  giftTxId?: string;
  roomId: string;
  roomTitle?: string;
  roomHostId: string;
  roomHostUniqueId?: string;
  roomHostName?: string;
  sender: {
    id: string;
    uniqueId?: string;
    name: string;
    avatar?: string;
    coins: number;
    diamonds: number;
    dailyCoinDate?: string;
    dailyCoinsSent?: number;
    dailyCoinsReceived?: number;
    totalCoinsSpent?: number;
    totalExp?: number;
    contribution?: number;
    charisma?: number;
    cpPoints?: number;
    giftWall?: GiftWallEntry[];
  };
  receiver: {
    id: string;
    uniqueId?: string;
    name: string;
    avatar?: string;
  };
  gift: {
    id: string;
    name: string;
    icon?: string;
    category?: string;
    categories?: string[];
    isLuckyGift?: boolean;
    effectType?: string;
    coinPrice?: number;
    diamondPrice?: number;
    videoUrl?: string;
    animationUrl?: string;
    svgaUrl?: string;
    thumbnailUrl?: string;
    imageUrl?: string;
    iconUrl?: string;
    showOnGiftWall?: boolean;
    price?: number;
    cpOnly?: boolean;
  };
  combo: number;
  giftAmount: number;
  coinSpend: number;
  diamondSpend: number;
  todayKey: string;
  cpPointsAdded?: number;
  isGiftWallEligible?: boolean;
  includeVipContributionStats?: boolean;
  fromBag?: boolean;
  bagItemId?: string;
  mergeGiftWallFn?: (
    existingWall: GiftWallEntry[] | undefined,
    gift: GiftItem,
    combo: number,
    senderInfo: { id: string; name: string; avatar: string }
  ) => GiftWallEntry[];
  sanitizeObjectFn?: <T>(obj: T) => T;
}

export interface ExecuteGiftDistributionResult {
  giftTxId: string;
  roomHostId: string;
  giftAmount: number;
  receiverDiamonds: number;
  hostDiamonds: number;
  platformShare: number;
  committed: boolean;
}

/**
 * Pure split calculator:
 * - 20% in Diamonds -> Receiver
 * - 10% in Diamonds -> Room Host (unconditionally whenever roomHostId is present)
 * - 70% -> Retained by platform
 */
export function calculateGiftDiamondSplit(
  giftAmount: number,
  roomHostId?: string | null
): GiftDiamondSplit {
  const safeAmount = Math.max(0, Math.floor(Number(giftAmount) || 0));
  const cleanHostId = String(roomHostId || '').trim();
  const receiverDiamonds = Math.floor(safeAmount * 0.2);
  const hostDiamonds = cleanHostId ? Math.floor(safeAmount * 0.1) : 0;
  const platformShare = Math.max(0, safeAmount - receiverDiamonds - hostDiamonds);
  return {
    giftAmount: safeAmount,
    receiverDiamonds,
    hostDiamonds,
    platformShare,
  };
}

export function generateGiftTransactionId(): string {
  const rand = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  return `gtx_${Date.now()}_${rand}`;
}

function compactGiftAvatar(avatar?: string): string {
  if (!avatar || typeof avatar !== 'string') return '';
  if (avatar.startsWith('data:image/') && avatar.length > 16000) return '';
  return avatar;
}

function safeNonNegInt(value: unknown, fallback: number = 0): number {
  const n = Number(value);
  if (Number.isFinite(n) && n >= 0) return Math.floor(n);
  const fb = Number(fallback);
  return Number.isFinite(fb) && fb >= 0 ? Math.floor(fb) : 0;
}

function isRealFirestoreUid(uid?: string | null): boolean {
  const val = String(uid || '').trim();
  if (!val) return false;
  if (val.startsWith('u-') || val.startsWith('master-') || val === 'host-id') {
    return false;
  }
  return true;
}

function formatReadableGiftDate(tsMs: number): string {
  try {
    return new Date(tsMs).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return new Date().toLocaleDateString();
  }
}

/**
 * Unconditionally resolve the authoritative Firestore UID of the chatroom's host
 * (whether the host is currently online, in the room, or offline).
 */
export async function resolveAuthoritativeRoomHost(params: {
  roomId?: string | null;
  candidateHostId?: string | null;
  candidateHostUniqueId?: string | null;
  candidateHostName?: string | null;
}): Promise<{
  roomHostId: string;
  roomHostUniqueId: string;
  roomHostName: string;
}> {
  let hostId = String(params.candidateHostId || '').trim();
  let hostUniqueId = String(params.candidateHostUniqueId || '').trim();
  let hostName = String(params.candidateHostName || '').trim() || 'Room Host';
  const cleanRoomId = String(params.roomId || '').trim();

  if (isRealFirestoreUid(hostId)) {
    return { roomHostId: hostId, roomHostUniqueId: hostUniqueId, roomHostName: hostName };
  }

  // 1. Check authoritative room doc in Firestore if candidate host ID was synthetic/missing
  if (cleanRoomId) {
    try {
      const roomSnap = await getDoc(doc(db, 'rooms', cleanRoomId));
      if (roomSnap.exists()) {
        const rData = roomSnap.data() as Record<string, any>;
        const docHostUid = String(rData?.hostUid || rData?.host?.id || '').trim();
        const docHostCustomId = String(
          rData?.hostCustomId || rData?.host?.uniqueId || hostUniqueId || ''
        ).trim();
        const docHostName = String(
          rData?.hostName || rData?.host?.name || hostName || 'Room Host'
        ).trim();
        if (docHostCustomId) hostUniqueId = docHostCustomId;
        if (docHostName) hostName = docHostName;
        if (isRealFirestoreUid(docHostUid)) {
          return {
            roomHostId: docHostUid,
            roomHostUniqueId: hostUniqueId,
            roomHostName: hostName,
          };
        }
      }
    } catch {
      // Fall through to uniqueId resolution
    }
  }

  // 2. Fallback: look up user doc by uniqueId (e.g. Official Chatroom 78350001)
  const lookupUniqueId =
    hostUniqueId || (cleanRoomId === 'chatzo_official_room' ? CHATZO_OFFICIAL_MAIN_ADMIN_ID : '');
  if (lookupUniqueId) {
    try {
      const q = query(
        collection(db, 'users'),
        where('uniqueId', '==', lookupUniqueId),
        limit(1)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const docSnap = snap.docs[0];
        const uData = docSnap.data() as Partial<User>;
        return {
          roomHostId: docSnap.id,
          roomHostUniqueId: String(uData.uniqueId || lookupUniqueId),
          roomHostName: String(uData.name || hostName || 'Room Host'),
        };
      }
    } catch {
      // Ignore lookup failures
    }
  }

  return {
    roomHostId: isRealFirestoreUid(hostId) ? hostId : '',
    roomHostUniqueId: hostUniqueId,
    roomHostName: hostName,
  };
}

/**
 * Atomically deducts sender coins/diamonds, credits +20% Diamonds to Receiver,
 * unconditionally credits +10% Diamonds to Room Host (online or offline),
 * keeps 70% in platform balance, records `giftTransactions/{giftTxId}`,
 * and writes wallet history entries for Receiver (`+20% Gift Diamonds`) &
 * Room Host (`+10% Room Host Diamonds`).
 */
export async function executeAtomicGiftDistribution(
  params: ExecuteGiftDistributionParams
): Promise<ExecuteGiftDistributionResult> {
  const nowMs = Date.now();
  const giftTxId = params.giftTxId || generateGiftTransactionId();
  const formattedDate = formatReadableGiftDate(nowMs);
  const sanitize = params.sanitizeObjectFn || ((v: any) => v);

  const resolvedHost = params.roomId
    ? await resolveAuthoritativeRoomHost({
        roomId: params.roomId,
        candidateHostId: params.roomHostId,
        candidateHostUniqueId: params.roomHostUniqueId,
        candidateHostName: params.roomHostName,
      })
    : {
        roomHostId: String(params.roomHostId || '').trim(),
        roomHostUniqueId: String(params.roomHostUniqueId || '').trim(),
        roomHostName: String(params.roomHostName || '').trim(),
      };

  const finalRoomHostId = isRealFirestoreUid(resolvedHost.roomHostId)
    ? resolvedHost.roomHostId
    : '';

  const split = params.fromBag
    ? { giftAmount: params.giftAmount, receiverDiamonds: 0, hostDiamonds: 0, platformShare: 0 }
    : calculateGiftDiamondSplit(params.giftAmount, finalRoomHostId);
  const { giftAmount, receiverDiamonds, hostDiamonds, platformShare } = split;

  const senderId = String(params.sender.id || '').trim();
  const receiverId = String(params.receiver.id || '').trim();
  const canPersistSender = isRealFirestoreUid(senderId);
  const canPersistReceiver = isRealFirestoreUid(receiverId);
  const canPersistHost = isRealFirestoreUid(finalRoomHostId);

  if (!canPersistSender && !canPersistReceiver && !canPersistHost) {
    return {
      giftTxId,
      roomHostId: finalRoomHostId,
      giftAmount,
      receiverDiamonds,
      hostDiamonds,
      platformShare,
      committed: false,
    };
  }

  const distinctUserIds = Array.from(
    new Set(
      [
        canPersistSender ? senderId : '',
        canPersistReceiver ? receiverId : '',
        canPersistHost ? finalRoomHostId : '',
      ].filter(Boolean)
    )
  );

  await runTransaction(db, async (tx) => {
    // 1. ALL READS FIRST (Firestore transaction invariant)
    const userSnapshots = new Map<string, Record<string, any> | null>();
    for (const uid of distinctUserIds) {
      const snap = await tx.get(doc(db, 'users', uid));
      userSnapshots.set(uid, snap.exists() ? (snap.data() as Record<string, any>) : null);
    }

    // 2. Accumulate per-user wallet deltas cleanly so self-gifts or gifting the host
    // never produce conflicting writes to the same user document.
    interface PendingUserDelta {
      coinDelta: number;
      diamondDelta: number;
      dailyCoinsSentDelta: number;
      dailyCoinsReceivedDelta: number;
      charismaDelta: number;
      contributionDelta: number;
      totalCoinsSpentDelta: number;
      cpPointsDelta: number;
      isSender: boolean;
      isReceiver: boolean;
    }

    const deltasByUid = new Map<string, PendingUserDelta>();
    const ensureEntry = (uid: string): PendingUserDelta => {
      let existing = deltasByUid.get(uid);
      if (!existing) {
        existing = {
          coinDelta: 0,
          diamondDelta: 0,
          dailyCoinsSentDelta: 0,
          dailyCoinsReceivedDelta: 0,
          charismaDelta: 0,
          contributionDelta: 0,
          totalCoinsSpentDelta: 0,
          cpPointsDelta: 0,
          isSender: false,
          isReceiver: false,
        };
        deltasByUid.set(uid, existing);
      }
      return existing;
    };

    if (canPersistSender) {
      const sEntry = ensureEntry(senderId);
      sEntry.isSender = true;
      sEntry.coinDelta -= Math.max(0, Math.floor(params.coinSpend || 0));
      sEntry.diamondDelta -= Math.max(0, Math.floor(params.diamondSpend || 0));
      sEntry.dailyCoinsSentDelta += giftAmount;
      sEntry.contributionDelta += giftAmount;
      sEntry.totalCoinsSpentDelta += giftAmount;
      if (params.cpPointsAdded) {
        sEntry.cpPointsDelta += params.cpPointsAdded;
      }
    }

    if (canPersistReceiver) {
      const rEntry = ensureEntry(receiverId);
      rEntry.isReceiver = true;
      rEntry.diamondDelta += receiverDiamonds;
      rEntry.dailyCoinsReceivedDelta += giftAmount;
      rEntry.charismaDelta += giftAmount;
      if (params.cpPointsAdded && receiverId !== senderId) {
        rEntry.cpPointsDelta += params.cpPointsAdded;
      }
    }

    if (canPersistHost && hostDiamonds > 0) {
      const hEntry = ensureEntry(finalRoomHostId);
      // Unconditional 10% diamond credit to Room Host wallet — no online/seat check
      hEntry.diamondDelta += hostDiamonds;
    }

    // 3. ALL WRITES: Update involved user wallets atomically
    for (const [uid, acc] of deltasByUid.entries()) {
      const userRef = doc(db, 'users', uid);
      const existingData = userSnapshots.get(uid);
      const fallbackCoins = uid === senderId ? Math.max(0, Number(params.sender.coins) || 0) : 0;
      const fallbackDiamonds =
        uid === senderId ? Math.max(0, Number(params.sender.diamonds) || 0) : 0;

      const prevCoins = safeNonNegInt(existingData?.coins, fallbackCoins);
      const prevDiamonds = safeNonNegInt(existingData?.diamonds, fallbackDiamonds);

      const nextCoins = Math.max(0, prevCoins + Math.trunc(acc.coinDelta));
      const nextDiamonds = Math.max(0, prevDiamonds + Math.trunc(acc.diamondDelta));

      const userPatch: Record<string, any> = {
        coins: nextCoins,
        diamonds: nextDiamonds,
        updatedAt: serverTimestamp(),
      };

      if (acc.isSender || acc.isReceiver) {
        const isSameDay = existingData?.dailyCoinDate === params.todayKey;
        const baseSent = isSameDay ? safeNonNegInt(existingData?.dailyCoinsSent, 0) : 0;
        const baseReceived = isSameDay
          ? safeNonNegInt(existingData?.dailyCoinsReceived, 0)
          : 0;
        userPatch.dailyCoinDate = params.todayKey;
        userPatch.dailyCoinsSent = baseSent + safeNonNegInt(acc.dailyCoinsSentDelta, 0);
        userPatch.dailyCoinsReceived = baseReceived + safeNonNegInt(acc.dailyCoinsReceivedDelta, 0);
      }

      if (acc.charismaDelta > 0) {
        userPatch.charisma = safeNonNegInt(existingData?.charisma, 0) + safeNonNegInt(acc.charismaDelta, 0);
      }
      if (params.includeVipContributionStats && acc.contributionDelta > 0) {
        userPatch.contribution =
          safeNonNegInt(existingData?.contribution, 0) + safeNonNegInt(acc.contributionDelta, 0);
      }
      if (params.includeVipContributionStats && acc.totalCoinsSpentDelta > 0) {
        const prevSpent = safeNonNegInt(existingData?.totalCoinsSpent, 0);
        userPatch.totalCoinsSpent = prevSpent + safeNonNegInt(acc.totalCoinsSpentDelta, 0);
      }
      if (acc.cpPointsDelta > 0) {
        userPatch.cpPoints = safeNonNegInt(existingData?.cpPoints, 0) + safeNonNegInt(acc.cpPointsDelta, 0);
      }

      if (acc.isReceiver && params.isGiftWallEligible && params.mergeGiftWallFn) {
        const updatedGiftWall = params.mergeGiftWallFn(
          existingData?.giftWall as GiftWallEntry[] | undefined,
          params.gift as GiftItem,
          params.combo,
          {
            id: senderId,
            name: params.sender.name || 'Chatzo User',
            avatar: compactGiftAvatar(params.sender.avatar),
          }
        );
        userPatch.giftWall = sanitize(updatedGiftWall);
      }

      // Sync Bag inventory atomically:
      // 1) Sender sending from Bag -> decrement bag item quantity
      // 2) Receiver receiving a Lucky Gift or regular gift (non-bag send) -> show in receiver's Bag
      let workingBackpack: BackpackInventoryItem[] | null = null;
      if (acc.isSender && params.fromBag && params.bagItemId) {
        workingBackpack = decrementBagInventoryItem(
          existingData?.backpackItems as BackpackInventoryItem[] | undefined,
          params.bagItemId,
          params.combo
        );
      }

      if (acc.isReceiver && !params.fromBag) {
        const isLucky =
          Boolean(params.gift.isLuckyGift) ||
          String(params.gift.category || '').toLowerCase() === 'lucky' ||
          (Array.isArray(params.gift.categories) &&
            params.gift.categories.some((c) => String(c).toLowerCase() === 'lucky'));

        const receivedBagEntry: BackpackInventoryItem = {
          id: isLucky ? `lucky-gift-${params.gift.id}` : `received-gift-${params.gift.id}`,
          itemId: params.gift.id,
          giftId: params.gift.id,
          name: params.gift.name || 'Gift',
          category: isLucky ? 'lucky-gift' : 'received-gift',
          bagType: isLucky ? 'lucky-gift' : 'received-gift',
          icon: params.gift.icon || '🎁',
          ...(params.gift.thumbnailUrl ? { thumbnailUrl: params.gift.thumbnailUrl } : {}),
          ...(params.gift.imageUrl ? { imageUrl: params.gift.imageUrl } : {}),
          ...(params.gift.videoUrl ? { videoUrl: params.gift.videoUrl } : {}),
          ...(params.gift.animationUrl ? { animationUrl: params.gift.animationUrl } : {}),
          ...(params.gift.svgaUrl ? { svgaUrl: params.gift.svgaUrl } : {}),
          coinPrice: Number(params.gift.coinPrice || params.gift.diamondPrice || 100),
          quantity: Math.max(1, Math.floor(params.combo || 1)),
          isSendable: isLucky,
          obtainedAt: nowMs,
          expiresAt: null,
          status: 'active',
          source: isLucky
            ? `Lucky Gift • ${params.sender.name || 'Chatzo User'}`
            : `Received • ${params.sender.name || 'Chatzo User'}`,
          senderName: params.sender.name || 'Chatzo User',
        };

        const baseBag =
          workingBackpack ??
          (Array.isArray(existingData?.backpackItems)
            ? (existingData!.backpackItems as BackpackInventoryItem[])
            : []);
        workingBackpack = upsertBagInventoryItem(baseBag, receivedBagEntry, {
          stackQuantity: true,
        });
      }

      if (workingBackpack !== null) {
        userPatch.backpackItems = sanitize(workingBackpack);
      }

      tx.set(userRef, userPatch, { merge: true });
    }

    // 4. Write immutable transaction record to `giftTransactions/{giftTxId}`
    const giftTxPayload: Record<string, any> = {
      giftTxId,
      roomId: String(params.roomId || '').slice(0, 128),
      roomTitle: String(params.roomTitle || '').slice(0, 120),
      roomHostId: finalRoomHostId.slice(0, 128),
      roomHostUniqueId: String(resolvedHost.roomHostUniqueId || '').slice(0, 64),
      roomHostName: String(resolvedHost.roomHostName || '').slice(0, 100),
      senderId,
      senderUniqueId: String(params.sender.uniqueId || '').slice(0, 64),
      senderName: String(params.sender.name || 'Chatzo User').slice(0, 100),
      senderAvatar: compactGiftAvatar(params.sender.avatar),
      receiverId: receiverId.slice(0, 128),
      receiverUniqueId: String(params.receiver.uniqueId || '').slice(0, 64),
      receiverName: String(params.receiver.name || 'Room Member').slice(0, 100),
      receiverAvatar: compactGiftAvatar(params.receiver.avatar),
      giftId: String(params.gift.id || 'gift').slice(0, 128),
      giftName: String(params.gift.name || 'Gift').slice(0, 120),
      giftIcon: String(params.gift.icon || '🎁').slice(0, 32),
      combo: Math.max(1, Math.floor(params.combo || 1)),
      giftAmount: safeNonNegInt(giftAmount, 0),
      coinSpend: safeNonNegInt(params.coinSpend, 0),
      diamondSpend: safeNonNegInt(params.diamondSpend, 0),
      receiverDiamonds: safeNonNegInt(receiverDiamonds, 0),
      hostDiamonds: safeNonNegInt(hostDiamonds, 0),
      platformShare: safeNonNegInt(platformShare, 0),
      status: 'completed',
      createdAtMs: Math.max(1, Math.floor(nowMs)),
      createdAt: serverTimestamp(),
    };

    tx.set(doc(db, GIFT_TRANSACTIONS_COLLECTION, giftTxId), sanitize(giftTxPayload));

    // Sync to legacy `gift_transactions` analytics stream as well
    tx.set(
      doc(db, LEGACY_GIFT_TRANSACTIONS_COLLECTION, giftTxId),
      sanitize({
        id: giftTxId,
        giftTxId,
        giftId: giftTxPayload.giftId,
        giftName: giftTxPayload.giftName,
        giftIcon: giftTxPayload.giftIcon,
        category: params.gift.category || 'Popular',
        senderId,
        senderName: giftTxPayload.senderName,
        senderAvatar: giftTxPayload.senderAvatar,
        receiverId,
        receiverName: giftTxPayload.receiverName,
        receiverAvatar: giftTxPayload.receiverAvatar,
        roomId: giftTxPayload.roomId,
        roomTitle: giftTxPayload.roomTitle,
        roomHostId: finalRoomHostId,
        coins: giftAmount,
        diamonds: receiverDiamonds,
        receiverDiamonds,
        hostDiamonds,
        platformShare,
        combo: giftTxPayload.combo,
        effectType: params.gift.effectType || 'NORMAL',
        timestamp: new Date(nowMs).toISOString(),
        createdAtMs: nowMs,
      })
    );

    // 5. Record Wallet History for Receiver (+20% Gift Diamonds)
    if (canPersistReceiver && receiverDiamonds > 0) {
      const recvHistoryId = `${giftTxId}_recv`;
      const recvMethodDetail = `${giftTxPayload.giftName} x${giftTxPayload.combo} from ${giftTxPayload.senderName}`;
      const recvTxDoc = {
        id: recvHistoryId,
        giftTxId,
        type: 'gift_received',
        amount: receiverDiamonds,
        coinsCredited: receiverDiamonds,
        diamondsCredited: receiverDiamonds,
        currency: 'diamonds',
        creditTarget: 'diamonds',
        title: '+20% Gift Diamonds',
        paymentMethod: recvMethodDetail,
        status: 'completed',
        date: formattedDate,
        roomId: giftTxPayload.roomId,
        roomHostId: finalRoomHostId,
        senderId,
        receiverId,
        giftId: giftTxPayload.giftId,
        giftName: giftTxPayload.giftName,
        giftAmount,
        receiverDiamonds,
        hostDiamonds,
        orderId: giftTxId,
        paymentId: giftTxId,
        userId: receiverId,
        packId: 'gift_reward_20',
        amountInr: 0,
        baseCoins: receiverDiamonds,
        bonusCoins: 0,
        expCredited: 0,
        vipLevelAfter: 0,
        unlockedStarterPack: false,
        createdAtMs: nowMs,
        createdAt: serverTimestamp(),
      };
      tx.set(doc(db, 'users', receiverId, 'transactions', recvHistoryId), recvTxDoc);
      tx.set(doc(db, 'users', receiverId, 'wallet_history', recvHistoryId), recvTxDoc);
    }

    // 6. Record Wallet History for Room Host (+10% Room Host Diamonds) unconditionally
    if (canPersistHost && hostDiamonds > 0) {
      const hostHistoryId = `${giftTxId}_host`;
      const hostRoomLabel = giftTxPayload.roomTitle || giftTxPayload.roomId || 'Chatroom';
      const hostMethodDetail = `${giftTxPayload.giftName} x${giftTxPayload.combo} in ${hostRoomLabel}`;
      const hostTxDoc = {
        id: hostHistoryId,
        giftTxId,
        type: 'host_commission',
        amount: hostDiamonds,
        coinsCredited: hostDiamonds,
        diamondsCredited: hostDiamonds,
        currency: 'diamonds',
        creditTarget: 'diamonds',
        title: '+10% Room Host Diamonds',
        paymentMethod: hostMethodDetail,
        status: 'completed',
        date: formattedDate,
        roomId: giftTxPayload.roomId,
        roomHostId: finalRoomHostId,
        senderId,
        receiverId,
        giftId: giftTxPayload.giftId,
        giftName: giftTxPayload.giftName,
        giftAmount,
        receiverDiamonds,
        hostDiamonds,
        orderId: giftTxId,
        paymentId: giftTxId,
        userId: finalRoomHostId,
        packId: 'room_host_10',
        amountInr: 0,
        baseCoins: hostDiamonds,
        bonusCoins: 0,
        expCredited: 0,
        vipLevelAfter: 0,
        unlockedStarterPack: false,
        createdAtMs: nowMs,
        createdAt: serverTimestamp(),
      };
      tx.set(doc(db, 'users', finalRoomHostId, 'transactions', hostHistoryId), hostTxDoc);
      tx.set(doc(db, 'users', finalRoomHostId, 'wallet_history', hostHistoryId), hostTxDoc);
    }

    // 7. Record Sender's gift spend entry
    if (canPersistSender) {
      const sentHistoryId = `${giftTxId}_sent`;
      const spentCurrency = params.coinSpend > 0 ? 'coins' : 'diamonds';
      const spentUnits = params.coinSpend > 0 ? params.coinSpend : params.diamondSpend;
      const sentTxDoc = {
        id: sentHistoryId,
        giftTxId,
        type: 'gift_sent',
        amount: -Math.max(0, spentUnits),
        coinsCredited: -Math.max(0, spentUnits),
        currency: spentCurrency,
        creditTarget: spentCurrency,
        title: `Sent ${giftTxPayload.giftName} x${giftTxPayload.combo}`,
        paymentMethod: `To ${giftTxPayload.receiverName}`,
        status: 'completed',
        date: formattedDate,
        roomId: giftTxPayload.roomId,
        roomHostId: finalRoomHostId,
        senderId,
        receiverId,
        giftId: giftTxPayload.giftId,
        giftName: giftTxPayload.giftName,
        giftAmount,
        receiverDiamonds,
        hostDiamonds,
        orderId: giftTxId,
        paymentId: giftTxId,
        userId: senderId,
        packId: 'gift_sent',
        amountInr: 0,
        baseCoins: 0,
        bonusCoins: 0,
        expCredited: giftAmount,
        vipLevelAfter: 0,
        unlockedStarterPack: false,
        createdAtMs: nowMs,
        createdAt: serverTimestamp(),
      };
      tx.set(doc(db, 'users', senderId, 'transactions', sentHistoryId), sentTxDoc);
      tx.set(doc(db, 'users', senderId, 'wallet_history', sentHistoryId), sentTxDoc);
    }

    // 8. Transactional Gift Wall subcollections (rooms/{roomId}/giftWall/{giftId} & users/{receiverId}/giftWall/{giftId})
    const shouldWriteGiftWall = params.gift.showOnGiftWall !== false;
    const rawGiftWallIcon = String(
      params.gift.iconUrl || params.gift.thumbnailUrl || params.gift.imageUrl || ''
    ).trim();
    const safeGiftWallIconUrl = rawGiftWallIcon.startsWith('https://') ? rawGiftWallIcon : '';
    const wallGiftId = String(params.gift.id || '').trim().slice(0, 128);
    const wallQty = Math.max(1, Math.floor(Number(params.combo || 1)));
    const wallUnitPrice = safeNonNegInt(
      params.gift.price ?? params.gift.diamondPrice ?? params.gift.coinPrice ?? 0,
      0
    );
    const wallDiamondsDelta = Math.max(0, safeNonNegInt(giftAmount, wallUnitPrice * wallQty));

    if (shouldWriteGiftWall && wallGiftId) {
      const wallPayload = {
        giftId: wallGiftId,
        name: String(params.gift.name || 'Gift').slice(0, 120),
        iconUrl: safeGiftWallIconUrl,
        count: increment(wallQty),
        totalDiamonds: increment(wallDiamondsDelta),
        lastSentAt: serverTimestamp(),
      };

      const cleanRoomIdForWall = String(params.roomId || '').trim();
      if (cleanRoomIdForWall) {
        tx.set(
          doc(db, 'rooms', cleanRoomIdForWall, 'giftWall', wallGiftId),
          wallPayload,
          { merge: true }
        );
      }
      if (canPersistReceiver) {
        tx.set(
          doc(db, 'users', receiverId, 'giftWall', wallGiftId),
          wallPayload,
          { merge: true }
        );
      }
    }
  });

  return {
    giftTxId,
    roomHostId: finalRoomHostId,
    giftAmount,
    receiverDiamonds,
    hostDiamonds,
    platformShare,
    committed: true,
  };
}

function normalizeGiftTxDoc(id: string, raw: Record<string, any>): GiftTransactionLog {
  const giftAmount = Math.max(0, Math.floor(Number(raw?.giftAmount || 0)));
  const receiverDiamonds = Math.max(0, Math.floor(Number(raw?.receiverDiamonds || 0)));
  const hostDiamonds = Math.max(0, Math.floor(Number(raw?.hostDiamonds || 0)));
  const platformShare =
    raw?.platformShare !== undefined
      ? Math.max(0, Math.floor(Number(raw.platformShare || 0)))
      : Math.max(0, giftAmount - receiverDiamonds - hostDiamonds);
  const createdAtMs =
    Number(raw?.createdAtMs) ||
    (typeof raw?.createdAt?.toMillis === 'function' ? raw.createdAt.toMillis() : Date.now());

  return {
    id,
    giftTxId: String(raw?.giftTxId || id),
    roomId: String(raw?.roomId || ''),
    roomTitle: String(raw?.roomTitle || ''),
    roomHostId: String(raw?.roomHostId || ''),
    roomHostUniqueId: String(raw?.roomHostUniqueId || ''),
    roomHostName: String(raw?.roomHostName || ''),
    senderId: String(raw?.senderId || ''),
    senderUniqueId: String(raw?.senderUniqueId || ''),
    senderName: String(raw?.senderName || 'Sender'),
    senderAvatar: String(raw?.senderAvatar || ''),
    receiverId: String(raw?.receiverId || ''),
    receiverUniqueId: String(raw?.receiverUniqueId || ''),
    receiverName: String(raw?.receiverName || 'Receiver'),
    receiverAvatar: String(raw?.receiverAvatar || ''),
    giftId: String(raw?.giftId || ''),
    giftName: String(raw?.giftName || 'Gift'),
    giftIcon: String(raw?.giftIcon || '🎁'),
    combo: Math.max(1, Math.floor(Number(raw?.combo || 1))),
    giftAmount,
    coinSpend: Number(raw?.coinSpend || 0),
    diamondSpend: Number(raw?.diamondSpend || 0),
    receiverDiamonds,
    hostDiamonds,
    platformShare,
    status: 'completed',
    createdAtMs,
    createdAt: raw?.createdAt,
  };
}

export function subscribeToRecentGiftTransactions(
  onUpdate: (logs: GiftTransactionLog[]) => void,
  onError?: (err: Error) => void,
  maxLimit: number = 60
): () => void {
  const q = query(
    collection(db, GIFT_TRANSACTIONS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(maxLimit)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: GiftTransactionLog[] = [];
      snapshot.forEach((docSnap) => {
        items.push(normalizeGiftTxDoc(docSnap.id, docSnap.data() as Record<string, any>));
      });
      items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      onUpdate(items);
    },
    (err) => {
      console.warn('[giftDistributionService] subscribeToRecentGiftTransactions error:', err);
      if (onError) onError(err);
    }
  );
}

export async function fetchRecentGiftTransactions(
  maxLimit: number = 60
): Promise<GiftTransactionLog[]> {
  const q = query(
    collection(db, GIFT_TRANSACTIONS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(maxLimit)
  );
  const snap = await getDocs(q);
  const items: GiftTransactionLog[] = [];
  snap.forEach((docSnap) => {
    items.push(normalizeGiftTxDoc(docSnap.id, docSnap.data() as Record<string, any>));
  });
  items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  return items;
}
