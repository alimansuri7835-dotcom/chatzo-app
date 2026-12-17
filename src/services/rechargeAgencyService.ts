import {
  collection,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  runTransaction,
  getDocs,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { User } from '../types';

export interface AgencyApplication {
  id: string;
  userId: string;
  uniqueId: string;
  displayName: string;
  avatar: string;
  agencyName: string;
  mobileNumber: string;
  idProofNote: string;
  status: 'invited' | 'pending_review' | 'approved' | 'rejected';
  createdAt: number;
}

export interface AgencyTransactionRecord {
  transactionId: string;
  agencyId: string;
  agencyUserId: string;
  targetUserId: string;
  targetUserName: string;
  diamondsCredited: number;
  agencyCostInr: number;
  standardUserPriceInr: number;
  agentMarginInr: number;
  createdAt: number;
  status: 'completed' | 'failed';
}

export const OFFICIAL_AGENCY_PACKS = [
  { id: 'pack-15k', diamonds: 15000, agencyPriceInr: 79, standardPriceInr: 83.16, savingInr: 4.16 },
  { id: 'pack-30k', diamonds: 30000, agencyPriceInr: 158, standardPriceInr: 166.32, savingInr: 8.32 },
  { id: 'pack-75k', diamonds: 75000, agencyPriceInr: 394, standardPriceInr: 414.74, savingInr: 20.74 },
  { id: 'pack-150k', diamonds: 150000, agencyPriceInr: 789, standardPriceInr: 830.53, savingInr: 41.53 },
  { id: 'pack-300k', diamonds: 300000, agencyPriceInr: 1577, standardPriceInr: 1660, savingInr: 83 },
  { id: 'pack-600k', diamonds: 600000, agencyPriceInr: 3154, standardPriceInr: 3320, savingInr: 166 },
];

// Send Agency Form Invite by Master Admin (78350001)
export async function sendAgencyFormInvite(params: {
  adminUser: User;
  targetChatzoId: string;
}): Promise<{ targetUserId: string; targetUserName: string }> {
  const { adminUser, targetChatzoId } = params;

  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('uniqueId', '==', targetChatzoId));
  const querySnap = await getDocs(q);

  if (querySnap.empty) {
    throw new Error(`Target User ID "${targetChatzoId}" not found in Chatzo database.`);
  }

  const targetDocSnap = querySnap.docs[0];
  const targetUserRef = targetDocSnap.ref;
  const targetUserData = targetDocSnap.data();
  const targetUserId = targetDocSnap.id;
  const targetUserName = targetUserData.name || `User #${targetChatzoId}`;

  const appsRef = collection(db, 'agency_applications');
  const existingQ = query(appsRef, where('userId', '==', targetUserId));
  const existingSnap = await getDocs(existingQ);

  if (!existingSnap.empty) {
    const existingApp = existingSnap.docs[0].data() as AgencyApplication;
    if (existingApp.status === 'approved') {
      throw new Error('This user is already an approved Recharge Agency.');
    }
    if (existingApp.status === 'invited' || existingApp.status === 'pending_review') {
      throw new Error('An agency form invite or application is already active for this user.');
    }
  }

  const appId = `agency-app-${targetUserId}-${Date.now()}`;
  const appRef = doc(db, 'agency_applications', appId);
  const inboxRef = doc(collection(db, 'users', targetUserId, 'inbox_notifications'));
  const auditLogRef = doc(db, 'audit_logs', `audit-agency-invite-${Date.now()}`);

  const now = Date.now();

  await runTransaction(db, async (transaction) => {
    transaction.set(appRef, {
      id: appId,
      userId: targetUserId,
      uniqueId: targetChatzoId,
      displayName: targetUserName,
      avatar: targetUserData.avatar || '',
      agencyName: '',
      mobileNumber: '',
      idProofNote: '',
      status: 'invited',
      createdAt: now,
      updatedAt: serverTimestamp(),
    });

    transaction.set(inboxRef, {
      id: inboxRef.id,
      title: 'Official Recharge Agency Invitation 📨',
      message: 'Master Admin has invited you to apply for a Chatzo Recharge Agency. Click to fill your agency details and submit for approval.',
      type: 'agency_invite',
      applicationId: appId,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isRead: false,
      read: false,
      createdAtMs: now,
      createdAt: serverTimestamp(),
    });

    transaction.set(auditLogRef, {
      id: auditLogRef.id,
      adminUserId: adminUser.id,
      adminUniqueId: adminUser.uniqueId || '78350001',
      adminName: adminUser.name || 'Master Admin',
      actionType: 'agency_form_sent',
      targetId: targetChatzoId,
      targetName: targetUserName,
      details: `Master Admin sent Recharge Agency form invite to user ${targetUserName} (ID: ${targetChatzoId}).`,
      createdAt: now,
      timestamp: serverTimestamp(),
    });
  });

  return { targetUserId, targetUserName };
}

// User fills and submits the Recharge Agency Form from Inbox
export async function submitUserAgencyForm(params: {
  applicationId: string;
  agencyName: string;
  mobileNumber: string;
  idProofNote: string;
}) {
  const { applicationId, agencyName, mobileNumber, idProofNote } = params;
  const appRef = doc(db, 'agency_applications', applicationId);

  await updateDoc(appRef, {
    agencyName: agencyName.trim(),
    mobileNumber: mobileNumber.trim(),
    idProofNote: idProofNote.trim(),
    status: 'pending_review',
    updatedAt: serverTimestamp(),
  });
}

// Subscribe to Agency Applications (Master Admin)
export function subscribeToAgencyApplications(callback: (apps: AgencyApplication[]) => void) {
  const q = query(collection(db, 'agency_applications'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: AgencyApplication[] = [];
      snapshot.forEach((d) => {
        list.push(d.data() as AgencyApplication);
      });
      callback(list);
    },
    (err) => {
      console.warn('Failed to subscribe to agency applications:', err);
      callback([]);
    }
  );
}

// Subscribe to user's personal agency application status (for Inbox / Wallet prompt)
export function subscribeToUserAgencyApplication(
  userId: string,
  callback: (app: AgencyApplication | null) => void
) {
  const q = query(collection(db, 'agency_applications'), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        callback(null);
      } else {
        callback(snapshot.docs[0].data() as AgencyApplication);
      }
    },
    (err) => {
      console.warn('Failed to subscribe to user agency application:', err);
      callback(null);
    }
  );
}

// Approve Agency Application
export async function approveAgencyApplication(app: AgencyApplication) {
  const appRef = doc(db, 'agency_applications', app.id);
  const userRef = doc(db, 'users', app.userId);

  const randomCode = `#${Math.floor(1000 + Math.random() * 9000)}`;

  await runTransaction(db, async (transaction) => {
    transaction.update(appRef, { status: 'approved', updatedAt: serverTimestamp() });
    transaction.update(userRef, {
      isRechargeAgency: true,
      agencyStatus: 'active',
      agencyCode: randomCode,
      agencyName: app.agencyName,
      agencyDiamondBalance: 0,
      agencyInrBalance: 0,
      updatedAt: serverTimestamp(),
    });
  });
}

// Reject Agency Application
export async function rejectAgencyApplication(appId: string) {
  const appRef = doc(db, 'agency_applications', appId);
  await updateDoc(appRef, { status: 'rejected', updatedAt: serverTimestamp() });
}

// Suspend / Reactivate Agency Status
export async function updateAgencyStatus(userId: string, nextStatus: 'active' | 'suspended') {
  const userRef = doc(db, 'users', userId);
  await updateDoc(userRef, { agencyStatus: nextStatus, updatedAt: serverTimestamp() });
}

// Top Up Agency Quota / Balance
export async function topUpAgencyBalance(params: {
  userId: string;
  diamondsToAdd: number;
  inrPaid: number;
}) {
  const { userId, diamondsToAdd, inrPaid } = params;
  const userRef = doc(db, 'users', userId);

  await runTransaction(db, async (transaction) => {
    const userSnap = await transaction.get(userRef);
    if (!userSnap.exists()) throw new Error('Agency user record not found.');
    const userData = userSnap.data();
    const curDiamonds = Number(userData.agencyDiamondBalance || 0);
    const curInr = Number(userData.agencyInrBalance || 0);

    transaction.update(userRef, {
      agencyDiamondBalance: curDiamonds + diamondsToAdd,
      agencyInrBalance: curInr + inrPaid,
      updatedAt: serverTimestamp(),
    });
  });
}

// Instant Atomic User Recharge by Agent
export async function executeAgencyUserRecharge(params: {
  agentUser: User;
  targetChatzoId: string;
  packageId: string;
}): Promise<{ transactionId: string; creditedDiamonds: number; targetUserName: string }> {
  const { agentUser, targetChatzoId, packageId } = params;
  const pack = OFFICIAL_AGENCY_PACKS.find((p) => p.id === packageId);
  if (!pack) throw new Error('Invalid recharge package selected.');

  const agentRef = doc(db, 'users', agentUser.id);

  // Find target user by uniqueId / Chatzo ID
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('uniqueId', '==', targetChatzoId));
  const querySnap = await getDocs(q);

  if (querySnap.empty) {
    throw new Error(`Target User ID "${targetChatzoId}" not found in Chatzo database.`);
  }

  const targetDocSnap = querySnap.docs[0];
  const targetUserRef = targetDocSnap.ref;
  const targetUserData = targetDocSnap.data();
  const targetUserId = targetDocSnap.id;
  const targetUserName = targetUserData.name || `User #${targetChatzoId}`;

  const txId = `agency-tx-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
  const txRef = doc(db, 'agency_transactions', txId);

  await runTransaction(db, async (transaction) => {
    const agentSnap = await transaction.get(agentRef);
    if (!agentSnap.exists()) throw new Error('Agent account not found.');
    const agentData = agentSnap.data();

    if (!agentData.isRechargeAgency || agentData.agencyStatus !== 'active') {
      throw new Error('Your account is not an active verified Recharge Agency.');
    }

    const curAgentDiamonds = Number(agentData.agencyDiamondBalance || 0);
    if (curAgentDiamonds < pack.diamonds) {
      // If agency balance is insufficient, check if we deduct from agent's personal diamond wallet or require top-up
      const personalDiamonds = Number(agentData.diamonds || 0);
      if (personalDiamonds < pack.diamonds) {
        throw new Error(
          `Insufficient agency diamond balance (${curAgentDiamonds.toLocaleString()} 💎) and personal wallet balance for this package.`
        );
      }
      // Deduct from personal wallet
      transaction.update(agentRef, {
        diamonds: personalDiamonds - pack.diamonds,
        updatedAt: serverTimestamp(),
      });
    } else {
      // Deduct from agency diamond quota
      transaction.update(agentRef, {
        agencyDiamondBalance: curAgentDiamonds - pack.diamonds,
        updatedAt: serverTimestamp(),
      });
    }

    // Increment target user diamonds
    const targetCurDiamonds = Number(targetUserData.diamonds || 0);
    transaction.update(targetUserRef, {
      diamonds: targetCurDiamonds + pack.diamonds,
      updatedAt: serverTimestamp(),
    });

    // Write immutable audit ledger record
    const record: AgencyTransactionRecord = {
      transactionId: txId,
      agencyId: agentData.agencyCode || '#AGENCY',
      agencyUserId: agentUser.id,
      targetUserId,
      targetUserName,
      diamondsCredited: pack.diamonds,
      agencyCostInr: pack.agencyPriceInr,
      standardUserPriceInr: pack.standardPriceInr,
      agentMarginInr: pack.savingInr,
      createdAt: Date.now(),
      status: 'completed',
    };

    transaction.set(txRef, record);
  });

  return {
    transactionId: txId,
    creditedDiamonds: pack.diamonds,
    targetUserName,
  };
}

// Subscribe to Agency Transactions Ledger
export function subscribeToAgencyTransactions(
  agencyUserId: string,
  callback: (txs: AgencyTransactionRecord[]) => void
) {
  const q = query(
    collection(db, 'agency_transactions'),
    where('agencyUserId', '==', agencyUserId),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: AgencyTransactionRecord[] = [];
      snapshot.forEach((d) => {
        list.push(d.data() as AgencyTransactionRecord);
      });
      callback(list);
    },
    (err) => {
      console.warn('Failed to subscribe to agency transactions ledger:', err);
      callback([]);
    }
  );
}

export interface AuditLogItem {
  id: string;
  adminUserId: string;
  adminUniqueId: string;
  adminName: string;
  actionType: string;
  targetId?: string;
  targetName?: string;
  details: string;
  diamondsInvolved?: number;
  createdAt: number;
}

export async function systemMintAgencyQuota(params: {
  adminUser: User;
  agencyUserId: string;
  diamondsToAdd: number;
  note?: string;
}) {
  const { adminUser, agencyUserId, diamondsToAdd, note } = params;
  const userRef = doc(db, 'users', agencyUserId);
  const logId = `audit-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
  const logRef = doc(db, 'audit_logs', logId);

  await runTransaction(db, async (transaction) => {
    const userSnap = await transaction.get(userRef);
    if (!userSnap.exists()) throw new Error('Agency user record not found.');
    const userData = userSnap.data();
    const curDiamonds = Number(userData.agencyDiamondBalance || 0);

    // Credit quota via System Mint (source: "system_mint") without touching admin's personal wallet
    transaction.update(userRef, {
      agencyDiamondBalance: curDiamonds + diamondsToAdd,
      updatedAt: serverTimestamp(),
    });

    const auditItem: AuditLogItem = {
      id: logId,
      adminUserId: adminUser.id,
      adminUniqueId: adminUser.uniqueId || '78350001',
      adminName: adminUser.name || 'Master Admin',
      actionType: 'system_mint_quota',
      targetId: userData.uniqueId || agencyUserId,
      targetName: userData.name || 'Agency',
      details: `System Mint issued +${diamondsToAdd.toLocaleString()} diamonds quota to agency ${userData.name || agencyUserId}. Note: ${note || 'Master Admin Top-up'}`,
      diamondsInvolved: diamondsToAdd,
      createdAt: Date.now(),
    };

    transaction.set(logRef, {
      ...auditItem,
      timestamp: serverTimestamp(),
    });
  });
}

export function subscribeToAuditLogs(callback: (logs: AuditLogItem[]) => void) {
  const q = query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: AuditLogItem[] = [];
      snapshot.forEach((d) => {
        const data = d.data();
        list.push({
          id: d.id,
          adminUserId: data.adminUserId || data.adminUid || '',
          adminUniqueId: data.adminUniqueId || '78350001',
          adminName: data.adminName || 'Admin',
          actionType: data.actionType || 'general',
          targetId: data.targetId || data.recipientUniqueId || '',
          targetName: data.targetName || data.recipientName || '',
          details: data.details || data.note || 'Admin action executed',
          diamondsInvolved: Number(data.diamondsInvolved || data.amount || 0),
          createdAt: Number(data.createdAt || data.createdAtMs || Date.now()),
        });
      });
      callback(list);
    },
    (err) => {
      console.warn('Failed to subscribe to audit logs:', err);
      callback([]);
    }
  );
}

export function subscribeToVerifiedAgencies(callback: (agencies: User[]) => void) {
  const q = query(collection(db, 'users'), where('isRechargeAgency', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: User[] = [];
      snapshot.forEach((d) => {
        list.push({ id: d.id, ...d.data() } as User);
      });
      callback(list);
    },
    (err) => {
      console.warn('Failed to subscribe to verified agencies:', err);
      callback([]);
    }
  );
}
