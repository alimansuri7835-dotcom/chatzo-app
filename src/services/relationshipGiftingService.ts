import {
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  GlobalRelationshipCelebrationEvent,
  RelationshipCategory,
  RelationshipItem,
  User,
} from '../types';
import {
  computeCpLevelProgress,
  DAILY_INTIMACY_RULES,
  getRelationshipCardByType,
  getRelationshipSlotKey,
  getRelationshipTitleForLevel,
  getTodayIntimacyDayKey,
  resolveBondDailyIntimacy,
} from '../config/relationshipSystemConfig';

export const GLOBAL_RELATIONSHIP_CELEBRATION_DOC_ID = 'global_relationship_celebration';

const RELATIONSHIP_MAX_LIMITS: Record<RelationshipCategory, number> = {
  cp: 1,
  bestu: 1,
  homie: 10,
  brother: 5,
  sister: 5,
};

function sanitizeDeep<T>(input: T): T {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) {
    return input.filter((v) => v !== undefined).map((v) => sanitizeDeep(v)) as unknown as T;
  }
  if (typeof input === 'object' && Object.getPrototypeOf(input) === Object.prototype) {
    const out: Record<string, any> = {};
    Object.entries(input as Record<string, any>).forEach(([k, v]) => {
      if (v !== undefined) {
        out[k] = sanitizeDeep(v);
      }
    });
    return out as T;
  }
  return input;
}

function getPrefixForCategory(category: RelationshipCategory): string {
  switch (category) {
    case 'cp':
      return 'cp';
    case 'bestu':
      return 'be';
    case 'homie':
      return 'h';
    case 'brother':
      return 'b';
    case 'sister':
      return 's';
  }
}

function findExistingBondInRelMap(
  relMap: Record<string, any> | undefined,
  category: RelationshipCategory,
  partnerId: string
): RelationshipItem | null {
  if (!relMap || typeof relMap !== 'object') return null;
  if (category === 'cp') {
    const cpObj = relMap.cp as RelationshipItem | null | undefined;
    if (cpObj && cpObj.partnerId === partnerId) return cpObj;
    return null;
  }
  const slotKey = getRelationshipSlotKey(category);
  const arr = Array.isArray(relMap[slotKey]) ? (relMap[slotKey] as RelationshipItem[]) : [];
  return arr.find((item) => item && item.partnerId === partnerId) || null;
}

function upsertBondInRelMap(
  existingRel: Record<string, any> | undefined,
  category: RelationshipCategory,
  entry: RelationshipItem
): Record<string, any> {
  const base = existingRel && typeof existingRel === 'object' ? { ...existingRel } : {};
  if (category === 'cp') {
    base.cp = entry;
    return base;
  }
  const slotKey = getRelationshipSlotKey(category);
  const prevArr = Array.isArray(base[slotKey]) ? (base[slotKey] as RelationshipItem[]) : [];
  const filtered = prevArr.filter(
    (item) => item && item.partnerId !== entry.partnerId && item.id !== entry.id
  );
  base[slotKey] = [entry, ...filtered];
  return base;
}

/**
 * 1. SEND RELATIONSHIP CARD GIFT (Creates an atomic "pending" request & deducts sender balance)
 */
export async function sendRelationshipCardRequest(params: {
  sender: User;
  receiver: {
    id: string;
    uniqueId?: string;
    name: string;
    avatar: string;
  };
  relationshipType: RelationshipCategory;
}): Promise<{
  success: boolean;
  requestId?: string;
  newSenderDiamonds?: number;
  error?: string;
}> {
  const { sender, receiver, relationshipType } = params;
  if (!sender?.id || sender.id.startsWith('u-')) {
    return { success: false, error: 'Please sign in first to send a Relationship Card.' };
  }
  if (!receiver?.id || receiver.id.startsWith('u-')) {
    return { success: false, error: 'Please select a valid Chatzo recipient.' };
  }
  if (sender.id === receiver.id) {
    return { success: false, error: 'You cannot send a Relationship Card to yourself.' };
  }

  const cardDef = getRelationshipCardByType(relationshipType);
  const nowMs = Date.now();
  const requestId = `relcard_${relationshipType}_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;

  const senderRef = doc(db, 'users', sender.id);
  const receiverRef = doc(db, 'users', receiver.id);
  const requestRef = doc(db, 'users', receiver.id, 'relationship_requests', requestId);
  const sentLogRef = doc(db, 'users', sender.id, 'sent_relationship_requests', requestId);
  const notifRef = doc(db, 'users', receiver.id, 'notifications', `notif_${requestId}`);

  try {
    const result = await runTransaction(db, async (tx) => {
      const [senderSnap, receiverSnap] = await Promise.all([
        tx.get(senderRef),
        tx.get(receiverRef),
      ]);

      const senderData = senderSnap.exists() ? (senderSnap.data() as Record<string, any>) : {};
      const receiverData = receiverSnap.exists() ? (receiverSnap.data() as Record<string, any>) : {};

      // Validate sender balance (uses Diamonds as primary in-app store currency, falling back to local state if doc missing)
      const currentDiamonds = Number(
        senderSnap.exists() ? senderData.diamonds ?? sender.diamonds ?? 0 : sender.diamonds ?? 0
      );
      if (currentDiamonds < cardDef.coinCost) {
        throw new Error(
          `INSUFFICIENT_BALANCE:Need ${cardDef.coinCost.toLocaleString()} Diamonds to send ${cardDef.cardName}.`
        );
      }

      // Check slot capacity (allow gifting if they already share this bond to boost CP!)
      const senderRel = senderData.relationships || {};
      const receiverRel = receiverData.relationships || {};
      const alreadyBondedSender = Boolean(
        findExistingBondInRelMap(senderRel, relationshipType, receiver.id)
      );
      const alreadyBondedReceiver = Boolean(
        findExistingBondInRelMap(receiverRel, relationshipType, sender.id)
      );

      if (!alreadyBondedSender) {
        if (relationshipType === 'cp' && senderRel.cp && senderRel.cp.partnerId !== receiver.id) {
          throw new Error('SLOT_FULL:You already have an active Couple (CP). Dissolve it first or gift your current CP.');
        }
        if (relationshipType !== 'cp') {
          const slotKey = getRelationshipSlotKey(relationshipType);
          const list = Array.isArray(senderRel[slotKey]) ? senderRel[slotKey] : [];
          if (list.length >= RELATIONSHIP_MAX_LIMITS[relationshipType]) {
            throw new Error(
              `SLOT_FULL:Your ${cardDef.shortTitle} slots are full (${RELATIONSHIP_MAX_LIMITS[relationshipType]}/${RELATIONSHIP_MAX_LIMITS[relationshipType]}).`
            );
          }
        }
      }

      if (!alreadyBondedReceiver) {
        if (relationshipType === 'cp' && receiverRel.cp && receiverRel.cp.partnerId !== sender.id) {
          throw new Error(`SLOT_FULL:${receiver.name} already has an active Couple (CP).`);
        }
        if (relationshipType !== 'cp') {
          const slotKey = getRelationshipSlotKey(relationshipType);
          const list = Array.isArray(receiverRel[slotKey]) ? receiverRel[slotKey] : [];
          if (list.length >= RELATIONSHIP_MAX_LIMITS[relationshipType]) {
            throw new Error(`SLOT_FULL:${receiver.name}'s ${cardDef.shortTitle} slots are full.`);
          }
        }
      }

      const nextSenderDiamonds = Math.max(0, currentDiamonds - cardDef.coinCost);

      // Deduct cost atomically from sender
      tx.set(
        senderRef,
        sanitizeDeep({
          diamonds: nextSenderDiamonds,
          totalCoinsSpent: Number(senderData.totalCoinsSpent || 0) + cardDef.coinCost,
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      );

      const requestPayload = sanitizeDeep({
        id: requestId,
        senderId: sender.id,
        senderUniqueId: sender.uniqueId || senderData.uniqueId || sender.id.slice(0, 8),
        senderName: sender.name || senderData.name || 'Chatzo User',
        senderAvatar: sender.avatar || senderData.avatar || '',
        receiverId: receiver.id,
        receiverUniqueId: receiver.uniqueId || receiverData.uniqueId || receiver.id.slice(0, 8),
        receiverName: receiver.name || receiverData.name || 'Chatzo User',
        receiverAvatar: receiver.avatar || receiverData.avatar || '',
        relationshipType,
        category: relationshipType,
        cardId: cardDef.id,
        cardName: cardDef.cardName,
        cpPoints: cardDef.cpPoints,
        coinCost: cardDef.coinCost,
        status: 'pending',
        requestedAt: 'Just now',
        createdAtMs: nowMs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Create pending request on receiver + sent record on sender + notification
      tx.set(requestRef, requestPayload);
      tx.set(sentLogRef, requestPayload);
      tx.set(
        notifRef,
        sanitizeDeep({
          id: `notif_${requestId}`,
          type: 'relationship_card',
          title: `${cardDef.icon} ${cardDef.label} Card Received!`,
          message: `${sender.name} sent you a ${cardDef.cardName} (+${cardDef.cpPoints.toLocaleString()} CP). Open Relationship to Accept!`,
          senderId: sender.id,
          senderName: sender.name,
          senderAvatar: sender.avatar || '',
          requestId,
          relationshipType,
          cpPoints: cardDef.cpPoints,
          read: false,
          createdAtMs: nowMs,
          createdAt: serverTimestamp(),
        })
      );

      return { nextSenderDiamonds };
    });

    return {
      success: true,
      requestId,
      newSenderDiamonds: result.nextSenderDiamonds,
    };
  } catch (err: any) {
    const rawMsg = String(err?.message || '');
    if (rawMsg.startsWith('INSUFFICIENT_BALANCE:') || rawMsg.startsWith('SLOT_FULL:')) {
      return { success: false, error: rawMsg.split(':').slice(1).join(':') };
    }
    handleFirestoreError(err, OperationType.WRITE, `users/${receiver.id}/relationship_requests/${requestId}`);
    return { success: false, error: 'Could not send Relationship Card. Please try again.' };
  }
}

/**
 * 2. ACCEPT RELATIONSHIP CARD REQUEST (Strict Atomic Transaction)
 * - Guarantees a request CANNOT be accepted or credited twice.
 * - Links both users under `relationshipType`.
 * - Adds exact card `cpPoints` (45000 / 25000 / 15000) to shared `totalCp`.
 * - Initializes `dailyIntimacy` to 0 so the card's own CP does NOT count toward daily intimacy.
 * - Broadcasts a full-screen celebration across ALL active global chatrooms.
 */
export async function acceptRelationshipCardRequest(params: {
  receiverUser: User;
  requestId: string;
}): Promise<{
  success: boolean;
  celebration?: GlobalRelationshipCelebrationEvent;
  updatedBond?: RelationshipItem;
  error?: string;
}> {
  const { receiverUser, requestId } = params;
  if (!receiverUser?.id || receiverUser.id.startsWith('u-')) {
    return { success: false, error: 'Sign in required.' };
  }

  const requestRef = doc(db, 'users', receiverUser.id, 'relationship_requests', requestId);
  const receiverRef = doc(db, 'users', receiverUser.id);
  const nowMs = Date.now();
  const todayKey = getTodayIntimacyDayKey(nowMs);

  try {
    const txResult = await runTransaction(db, async (tx) => {
      const reqSnap = await tx.get(requestRef);
      if (!reqSnap.exists()) {
        throw new Error('ALREADY_HANDLED:This relationship request no longer exists.');
      }

      const reqData = reqSnap.data() as Record<string, any>;
      if (reqData.status !== 'pending') {
        throw new Error('ALREADY_HANDLED:This relationship request was already processed.');
      }

      const senderId = String(reqData.senderId || '').trim();
      if (!senderId || senderId === receiverUser.id) {
        throw new Error('INVALID_REQUEST:Invalid sender.');
      }

      const relationshipType = (reqData.relationshipType || reqData.category || 'homie') as RelationshipCategory;
      const cardDef = getRelationshipCardByType(relationshipType);
      const cpPointsToAdd = Math.max(0, Number(reqData.cpPoints || cardDef.cpPoints));

      const senderRef = doc(db, 'users', senderId);
      const sentLogRef = doc(db, 'users', senderId, 'sent_relationship_requests', requestId);

      const [receiverSnap, senderSnap] = await Promise.all([
        tx.get(receiverRef),
        tx.get(senderRef),
      ]);

      const receiverData = receiverSnap.exists() ? (receiverSnap.data() as Record<string, any>) : {};
      const senderData = senderSnap.exists() ? (senderSnap.data() as Record<string, any>) : {};

      const receiverRel = receiverData.relationships || {};
      const senderRel = senderData.relationships || {};

      // Verify slot limits unless pair already exists under this relationshipType
      const existingOnReceiver = findExistingBondInRelMap(receiverRel, relationshipType, senderId);
      const existingOnSender = findExistingBondInRelMap(senderRel, relationshipType, receiverUser.id);

      if (!existingOnReceiver) {
        if (relationshipType === 'cp' && receiverRel.cp && receiverRel.cp.partnerId !== senderId) {
          throw new Error('SLOT_FULL:You already have an active Couple (CP). Dissolve your current CP first.');
        }
        if (relationshipType !== 'cp') {
          const slotKey = getRelationshipSlotKey(relationshipType);
          const arr = Array.isArray(receiverRel[slotKey]) ? receiverRel[slotKey] : [];
          if (arr.length >= RELATIONSHIP_MAX_LIMITS[relationshipType]) {
            throw new Error(`SLOT_FULL:Your ${cardDef.shortTitle} slots are full.`);
          }
        }
      }

      if (!existingOnSender) {
        if (relationshipType === 'cp' && senderRel.cp && senderRel.cp.partnerId !== receiverUser.id) {
          throw new Error(`SLOT_FULL:${reqData.senderName || 'Sender'} already has an active Couple (CP).`);
        }
        if (relationshipType !== 'cp') {
          const slotKey = getRelationshipSlotKey(relationshipType);
          const arr = Array.isArray(senderRel[slotKey]) ? senderRel[slotKey] : [];
          if (arr.length >= RELATIONSHIP_MAX_LIMITS[relationshipType]) {
            throw new Error(`SLOT_FULL:${reqData.senderName || 'Sender'}'s ${cardDef.shortTitle} slots are full.`);
          }
        }
      }

      // Compute shared totalCp (carry over highest existing totalCp if upgrading same pair)
      const prevTotalCp = Math.max(
        Number(existingOnReceiver?.totalCp ?? existingOnReceiver?.intimacy ?? 0),
        Number(existingOnSender?.totalCp ?? existingOnSender?.intimacy ?? 0)
      );
      const newTotalCp = prevTotalCp + cpPointsToAdd;
      const levelProg = computeCpLevelProgress(newTotalCp);
      const bondTitle = getRelationshipTitleForLevel(relationshipType, levelProg.cpLevel);
      const prefix = getPrefixForCategory(relationshipType);
      const sinceDate = existingOnReceiver?.sinceDate || todayKey;

      const senderName = String(senderData.name || reqData.senderName || 'Chatzo User');
      const senderAvatar = String(senderData.avatar || reqData.senderAvatar || '');
      const senderUniqueId = String(senderData.uniqueId || reqData.senderUniqueId || senderId.slice(0, 8));

      const receiverName = String(receiverData.name || receiverUser.name || 'Chatzo User');
      const receiverAvatar = String(receiverData.avatar || receiverUser.avatar || '');
      const receiverUniqueId = String(receiverData.uniqueId || receiverUser.uniqueId || receiverUser.id.slice(0, 8));

      // CRITICAL: dailyIntimacy starts fresh at 0 upon acceptance so card CP is NOT counted toward daily intimacy!
      const receiverBondEntry: RelationshipItem = sanitizeDeep({
        id: `${prefix}-${senderId}`,
        partnerId: senderId,
        uniqueId: senderUniqueId,
        name: relationshipType === 'cp' ? receiverName : senderName,
        avatar: relationshipType === 'cp' ? receiverAvatar : senderAvatar,
        partnerName: senderName,
        partnerAvatar: senderAvatar,
        category: relationshipType,
        level: levelProg.cpLevel,
        cpLevel: levelProg.cpLevel,
        intimacy: newTotalCp,
        totalCp: newTotalCp,
        nextLevelCp: levelProg.nextLevelCp,
        dailyIntimacy: 0,
        intimacyDayKey: todayKey,
        completedTaskIds: [],
        cardId: String(reqData.cardId || cardDef.id),
        acceptedAtMs: existingOnReceiver?.acceptedAtMs || nowMs,
        title: bondTitle,
        sinceDate,
      });

      const senderBondEntry: RelationshipItem = sanitizeDeep({
        id: `${prefix}-${receiverUser.id}`,
        partnerId: receiverUser.id,
        uniqueId: receiverUniqueId,
        name: relationshipType === 'cp' ? senderName : receiverName,
        avatar: relationshipType === 'cp' ? senderAvatar : receiverAvatar,
        partnerName: receiverName,
        partnerAvatar: receiverAvatar,
        category: relationshipType,
        level: levelProg.cpLevel,
        cpLevel: levelProg.cpLevel,
        intimacy: newTotalCp,
        totalCp: newTotalCp,
        nextLevelCp: levelProg.nextLevelCp,
        dailyIntimacy: 0,
        intimacyDayKey: todayKey,
        completedTaskIds: [],
        cardId: String(reqData.cardId || cardDef.id),
        acceptedAtMs: existingOnSender?.acceptedAtMs || nowMs,
        title: bondTitle,
        sinceDate,
      });

      const nextReceiverRel = upsertBondInRelMap(receiverRel, relationshipType, receiverBondEntry);
      const nextSenderRel = upsertBondInRelMap(senderRel, relationshipType, senderBondEntry);

      // 1. Mark request as accepted atomically
      tx.update(requestRef, {
        status: 'accepted',
        acceptedAtMs: nowMs,
        acceptedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (sentLogRef) {
        tx.set(
          sentLogRef,
          {
            status: 'accepted',
            acceptedAtMs: nowMs,
            resultingTotalCp: newTotalCp,
            resultingCpLevel: levelProg.cpLevel,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      // 2. Link & credit receiver doc
      tx.set(
        receiverRef,
        sanitizeDeep({
          relationships: nextReceiverRel,
          ...(relationshipType === 'cp'
            ? {
                cpPartnerId: senderId,
                cpPartnerName: senderName,
                cpPartnerAvatar: senderAvatar,
                cpLevel: levelProg.cpLevel,
                cpPoints: newTotalCp,
              }
            : {}),
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      );

      // 3. Link & credit sender doc identically
      tx.set(
        senderRef,
        sanitizeDeep({
          relationships: nextSenderRel,
          ...(relationshipType === 'cp'
            ? {
                cpPartnerId: receiverUser.id,
                cpPartnerName: receiverName,
                cpPartnerAvatar: receiverAvatar,
                cpLevel: levelProg.cpLevel,
                cpPoints: newTotalCp,
              }
            : {}),
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      );

      const celebration: GlobalRelationshipCelebrationEvent = {
        id: `rel_celeb_${requestId}_${nowMs}`,
        relationshipType,
        cardId: String(reqData.cardId || cardDef.id),
        cardName: String(reqData.cardName || cardDef.cardName),
        senderId,
        senderName,
        senderAvatar,
        receiverId: receiverUser.id,
        receiverName,
        receiverAvatar,
        cpPointsAdded: cpPointsToAdd,
        totalCp: newTotalCp,
        cpLevel: levelProg.cpLevel,
        nextLevelCp: levelProg.nextLevelCp,
        timestamp: nowMs,
      };

      return { celebration, updatedBond: receiverBondEntry };
    });

    // 3. Broadcast full-screen celebration across ALL active global chatrooms
    broadcastGlobalRelationshipCelebration(txResult.celebration).catch((err) => {
      console.warn('Global relationship celebration broadcast note:', err);
    });

    return {
      success: true,
      celebration: txResult.celebration,
      updatedBond: txResult.updatedBond,
    };
  } catch (err: any) {
    const rawMsg = String(err?.message || '');
    if (
      rawMsg.startsWith('ALREADY_HANDLED:') ||
      rawMsg.startsWith('SLOT_FULL:') ||
      rawMsg.startsWith('INVALID_REQUEST:')
    ) {
      return { success: false, error: rawMsg.split(':').slice(1).join(':') };
    }
    handleFirestoreError(err, OperationType.WRITE, `users/${receiverUser.id}/relationship_requests/${requestId}`);
    return { success: false, error: 'Failed to accept relationship card. Please try again.' };
  }
}

/**
 * 3. DECLINE RELATIONSHIP CARD REQUEST (Atomic status update + refund coinCost to sender)
 */
export async function declineRelationshipCardRequest(params: {
  receiverUserId: string;
  requestId: string;
}): Promise<{ success: boolean; refundedAmount?: number; error?: string }> {
  const { receiverUserId, requestId } = params;
  if (!receiverUserId || receiverUserId.startsWith('u-')) {
    return { success: false, error: 'Sign in required.' };
  }

  const requestRef = doc(db, 'users', receiverUserId, 'relationship_requests', requestId);

  try {
    const refundedAmount = await runTransaction(db, async (tx) => {
      const reqSnap = await tx.get(requestRef);
      if (!reqSnap.exists()) {
        throw new Error('ALREADY_HANDLED:Request not found.');
      }
      const reqData = reqSnap.data() as Record<string, any>;
      if (reqData.status && reqData.status !== 'pending') {
        throw new Error('ALREADY_HANDLED:Request already processed.');
      }

      const senderId = String(reqData.senderId || '').trim();
      const coinCost = Math.max(0, Number(reqData.coinCost || 0));

      let senderSnap: any = null;
      let senderRef: any = null;
      let sentLogRef: any = null;
      if (senderId && !senderId.startsWith('u-')) {
        senderRef = doc(db, 'users', senderId);
        sentLogRef = doc(db, 'users', senderId, 'sent_relationship_requests', requestId);
        senderSnap = await tx.get(senderRef);
      }

      tx.delete(requestRef);

      if (senderId && !senderId.startsWith('u-') && senderRef && sentLogRef) {
        const senderData = senderSnap && senderSnap.exists() ? (senderSnap.data() as Record<string, any>) : {};

        if (coinCost > 0) {
          tx.set(
            senderRef,
            {
              diamonds: Number(senderData.diamonds || 0) + coinCost,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }

        tx.set(
          sentLogRef,
          {
            status: 'declined',
            declinedAtMs: Date.now(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      return coinCost;
    });

    return { success: true, refundedAmount };
  } catch (err: any) {
    const rawMsg = String(err?.message || '');
    if (rawMsg.startsWith('ALREADY_HANDLED:')) {
      return { success: false, error: rawMsg.split(':').slice(1).join(':') };
    }
    const code = String(err?.code || '').toLowerCase();
    if (code.includes('permission-denied')) {
      try {
        await deleteDoc(requestRef);
        return { success: true, refundedAmount: 0 };
      } catch (delErr: any) {
        handleFirestoreError(delErr, OperationType.DELETE, `users/${receiverUserId}/relationship_requests/${requestId}`);
      }
    }
    handleFirestoreError(err, OperationType.WRITE, `users/${receiverUserId}/relationship_requests/${requestId}`);
    return { success: false, error: 'Could not decline request.' };
  }
}

/**
 * 4. BROADCAST GLOBAL RELATIONSHIP CELEBRATION TO ALL ACTIVE GLOBAL CHATROOMS
 */
export async function broadcastGlobalRelationshipCelebration(
  event: GlobalRelationshipCelebrationEvent
): Promise<void> {
  await setDoc(
    doc(db, 'system_counters', GLOBAL_RELATIONSHIP_CELEBRATION_DOC_ID),
    sanitizeDeep({
      ...event,
      updatedAt: serverTimestamp(),
    }),
    { merge: true }
  );
}

/**
 * 5. DAILY INTIMACY TRACKING & AUTOMATIC NEW-DAY RESET (Atomic across both partners)
 * - Resets dailyIntimacy to 0 on a new YYYY-MM-DD while keeping totalCp & cpLevel persistent.
 * - Caps daily gains at DAILY_INTIMACY_RULES.dailyCap.
 * - Prevents duplicate completion of the same daily task on the same day.
 */
export async function addDailyIntimacyToBond(params: {
  userId: string;
  partnerId: string;
  relationshipType: RelationshipCategory;
  points: number;
  taskId?: string;
  isGifting?: boolean;
  isSitting?: boolean;
}): Promise<{
  success: boolean;
  pointsApplied: number;
  dailyIntimacy: number;
  dailyCap: number;
  totalCp: number;
  cpLevel: number;
  leveledUp: boolean;
  updatedBond?: RelationshipItem;
  error?: string;
}> {
  const { userId, partnerId, relationshipType, points, taskId, isGifting, isSitting } = params;
  const dailyCap = DAILY_INTIMACY_RULES.dailyCap;
  const giftingCap = DAILY_INTIMACY_RULES.giftingCap;
  const sittingCap = DAILY_INTIMACY_RULES.sittingCap;

  if (!userId || userId.startsWith('u-') || !partnerId || partnerId.startsWith('u-')) {
    return {
      success: false,
      pointsApplied: 0,
      dailyIntimacy: 0,
      dailyCap,
      totalCp: 0,
      cpLevel: 1,
      leveledUp: false,
      error: 'Valid partner bond required.',
    };
  }

  const userRef = doc(db, 'users', userId);
  const partnerRef = doc(db, 'users', partnerId);
  const nowMs = Date.now();
  const todayKey = getTodayIntimacyDayKey(nowMs);

  try {
    const res = await runTransaction(db, async (tx) => {
      const [userSnap, partnerSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(partnerRef),
      ]);

      const userData = userSnap.exists() ? (userSnap.data() as Record<string, any>) : {};
      const partnerData = partnerSnap.exists() ? (partnerSnap.data() as Record<string, any>) : {};

      const userRel = userData.relationships || {};
      const partnerRel = partnerData.relationships || {};

      const userBond = findExistingBondInRelMap(userRel, relationshipType, partnerId);
      const partnerBond = findExistingBondInRelMap(partnerRel, relationshipType, userId);

      if (!userBond) {
        throw new Error('BOND_NOT_FOUND:Relationship bond not found.');
      }

      // Resolve daily XP for today (auto-resets daily counters if intimacyDayKey !== todayKey, while totalCp is permanent)
      const resolved = resolveBondDailyIntimacy(userBond, nowMs);
      if (taskId && resolved.completedTaskIds.includes(taskId)) {
        throw new Error('TASK_DONE:You already completed this daily task today!');
      }

      let applied = 0;
      let nextGiftingXp = resolved.dailyGiftingXp;
      let nextSittingXp = resolved.dailySittingXp;

      if (isGifting) {
        const remainingGifting = Math.max(0, giftingCap - resolved.dailyGiftingXp);
        applied = Math.min(Math.max(0, Math.floor(points)), remainingGifting, resolved.remainingCap);
        nextGiftingXp += applied;
      } else if (isSitting) {
        const remainingSitting = Math.max(0, sittingCap - resolved.dailySittingXp);
        applied = Math.min(Math.max(0, Math.floor(points)), remainingSitting, resolved.remainingCap);
        nextSittingXp += applied;
      } else {
        applied = Math.min(Math.max(0, Math.floor(points)), resolved.remainingCap);
      }

      if (applied <= 0 && resolved.remainingCap <= 0) {
        throw new Error(`DAILY_CAP:Daily XP cap reached (${dailyCap.toLocaleString()}/20,000). Resets tomorrow at 00:00 IST!`);
      }

      const prevTotalCp = Math.max(
        Number(userBond.totalCp ?? userBond.intimacy ?? 0),
        Number(partnerBond?.totalCp ?? partnerBond?.intimacy ?? 0)
      );
      const prevLevel = computeCpLevelProgress(prevTotalCp).cpLevel;
      const newTotalCp = prevTotalCp + applied; // Permanent cumulative total XP
      const nextProg = computeCpLevelProgress(newTotalCp);
      const nextDaily = Math.min(dailyCap, nextGiftingXp + nextSittingXp);
      const nextCompletedTasks = taskId
        ? Array.from(new Set([...resolved.completedTaskIds, taskId]))
        : resolved.completedTaskIds;
      const nextTitle = getRelationshipTitleForLevel(relationshipType, nextProg.cpLevel);

      const updatedUserBond: RelationshipItem = sanitizeDeep({
        ...userBond,
        level: nextProg.cpLevel,
        cpLevel: nextProg.cpLevel,
        intimacy: newTotalCp,
        totalCp: newTotalCp,
        nextLevelCp: nextProg.nextLevelCp,
        dailyIntimacy: nextDaily,
        dailyGiftingXp: nextGiftingXp,
        dailySittingXp: nextSittingXp,
        intimacyDayKey: todayKey,
        completedTaskIds: nextCompletedTasks,
        title: nextTitle,
      });

      const nextUserRel = upsertBondInRelMap(userRel, relationshipType, updatedUserBond);
      tx.set(
        userRef,
        sanitizeDeep({
          relationships: nextUserRel,
          ...(relationshipType === 'cp'
            ? {
                cpLevel: nextProg.cpLevel,
                cpPoints: newTotalCp,
              }
            : {}),
          updatedAt: serverTimestamp(),
        }),
        { merge: true }
      );

      if (partnerSnap.exists() && partnerBond) {
        const updatedPartnerBond: RelationshipItem = sanitizeDeep({
          ...partnerBond,
          level: nextProg.cpLevel,
          cpLevel: nextProg.cpLevel,
          intimacy: newTotalCp,
          totalCp: newTotalCp,
          nextLevelCp: nextProg.nextLevelCp,
          dailyIntimacy: nextDaily,
          dailyGiftingXp: nextGiftingXp,
          dailySittingXp: nextSittingXp,
          intimacyDayKey: todayKey,
          completedTaskIds: nextCompletedTasks,
          title: nextTitle,
        });
        const nextPartnerRel = upsertBondInRelMap(partnerRel, relationshipType, updatedPartnerBond);
        tx.set(
          partnerRef,
          sanitizeDeep({
            relationships: nextPartnerRel,
            ...(relationshipType === 'cp'
              ? {
                  cpLevel: nextProg.cpLevel,
                  cpPoints: newTotalCp,
                }
              : {}),
            updatedAt: serverTimestamp(),
          }),
          { merge: true }
        );
      }

      return {
        pointsApplied: applied,
        dailyIntimacy: nextDaily,
        dailyCap,
        totalCp: newTotalCp,
        cpLevel: nextProg.cpLevel,
        leveledUp: nextProg.cpLevel > prevLevel,
        updatedBond: updatedUserBond,
      };
    });

    return { success: true, ...res };
  } catch (err: any) {
    const rawMsg = String(err?.message || '');
    if (
      rawMsg.startsWith('TASK_DONE:') ||
      rawMsg.startsWith('DAILY_CAP:') ||
      rawMsg.startsWith('BOND_NOT_FOUND:')
    ) {
      return {
        success: false,
        pointsApplied: 0,
        dailyIntimacy: 0,
        dailyCap,
        totalCp: 0,
        cpLevel: 1,
        leveledUp: false,
        error: rawMsg.split(':').slice(1).join(':'),
      };
    }
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    return {
      success: false,
      pointsApplied: 0,
      dailyIntimacy: 0,
      dailyCap,
      totalCp: 0,
      cpLevel: 1,
      leveledUp: false,
      error: 'Could not update daily XP.',
    };
  }
}

/**
 * Helper called when a user sends a chatroom diamond gift to a partner:
 * adds Relationship XP at rate of 10 Diamonds = 1 XP (capped at 18,000 gifting XP/day)
 * while keeping cumulative total XP permanent.
 */
export async function creditPartnerGiftDailyIntimacy(params: {
  sender: User;
  receiverId: string;
  giftCoinValue: number;
}): Promise<void> {
  const { sender, receiverId, giftCoinValue } = params;
  if (!sender?.id || sender.id.startsWith('u-') || !receiverId || receiverId.startsWith('u-')) return;
  if (sender.id === receiverId || giftCoinValue <= 0) return;

  const rel = (sender as any).relationships;
  if (!rel || typeof rel !== 'object') return;

  const categories: RelationshipCategory[] = ['cp', 'bestu', 'homie', 'brother', 'sister'];
  const matchedCategory = categories.find((cat) =>
    Boolean(findExistingBondInRelMap(rel, cat, receiverId))
  );
  if (!matchedCategory) return;

  // 10 Diamonds = 1 Relationship XP
  const points = Math.floor(giftCoinValue * DAILY_INTIMACY_RULES.giftCoinToIntimacyRate);
  if (points <= 0) return;

  await addDailyIntimacyToBond({
    userId: sender.id,
    partnerId: receiverId,
    relationshipType: matchedCategory,
    points,
    isGifting: true,
  }).catch(() => {});
}
