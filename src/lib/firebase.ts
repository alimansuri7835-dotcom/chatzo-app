import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase, Database } from 'firebase/database';
import {
  initializeFirestore,
  getFirestore,
  memoryLocalCache,
  setLogLevel,
  doc,
  getDoc,
  getDocFromServer,
  Firestore,
} from 'firebase/firestore';
const firebaseConfig = {
  apiKey: 'AIzaSyBJLNoPtb9uW7CfphdO1lNJM2nGuQ8ohUw',
  authDomain: 'chatzo-app-c7e59.firebaseapp.com',
  projectId: 'chatzo-app-c7e59',
  storageBucket: 'chatzo-app-c7e59.firebasestorage.app',
  messagingSenderId: '453646418450',
  appId: '1:453646418450:web:b1720c98bad6fa112a4ecb',
  measurementId: 'G-RB7XX2HLY4',
};

const ACTIVE_FIREBASE_PROJECT_STORAGE_KEY = 'chatzo_active_firebase_project_id';
const FIRESTORE_FATAL_RECOVERY_KEY = 'chatzo_firestore_fatal_recovery_ts';

// Ensure stale localStorage user/UID caches from a previous Firebase project do not collide with chatzo-app-c7e59
if (typeof window !== 'undefined') {
  try {
    const prevProjectId = window.localStorage.getItem(ACTIVE_FIREBASE_PROJECT_STORAGE_KEY);
    if (prevProjectId !== firebaseConfig.projectId) {
      window.localStorage.removeItem('chatzo_profile_cache');
      window.localStorage.removeItem('chatzo_profiles_by_email_v2');
      window.localStorage.removeItem('chatzo_current_user');
      window.localStorage.removeItem('chatzo_last_login_user');
      window.localStorage.removeItem('chatzo_recent_accounts');
      window.localStorage.removeItem('chatzo_recent_accounts_v1');
      window.localStorage.setItem(ACTIVE_FIREBASE_PROJECT_STORAGE_KEY, firebaseConfig.projectId);
    }
  } catch {}
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

try {
  setLogLevel('silent');
} catch {}

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

const CUSTOM_DATABASE_ID = '';

// Use memoryLocalCache + deterministic experimentalForceLongPolling + ignoreUndefinedProperties:
// - Prevents Android Chrome multi-tab IndexedDB lease deadlocks.
// - Avoids experimentalAutoDetectLongPolling mid-stream buffering-proxy switches that can
//   desynchronize PersistentWriteStream / writePipeline (b815 / MutationBatchResult.from).
// - Safely ignores accidental undefined nested fields during write serialization.
function createFirestoreInstance(): Firestore {
  const settings = {
    localCache: memoryLocalCache(),
    experimentalForceLongPolling: true,
    ignoreUndefinedProperties: true,
  };
  try {
    return CUSTOM_DATABASE_ID
      ? initializeFirestore(app, settings, CUSTOM_DATABASE_ID)
      : initializeFirestore(app, settings);
  } catch {
    return CUSTOM_DATABASE_ID ? getFirestore(app, CUSTOM_DATABASE_ID) : getFirestore(app);
  }
}

function resolveRealtimeDatabaseUrl(): string {
  const cfg = firebaseConfig as Record<string, any>;
  const envDbUrl =
    typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_FIREBASE_DATABASE_URL
      ? String((import.meta as any).env.VITE_FIREBASE_DATABASE_URL).trim()
      : '';
  const explicit = String(cfg.databaseURL || envDbUrl || '').trim();
  if (explicit) return explicit;
  return firebaseConfig.projectId
    ? `https://${firebaseConfig.projectId}-default-rtdb.firebaseio.com`
    : '';
}

function createRealtimeDatabaseInstance(): Database | null {
  try {
    const targetUrl = resolveRealtimeDatabaseUrl();
    if (!targetUrl) {
      return null;
    }
    return getDatabase(app, targetUrl);
  } catch {
    return null;
  }
}

export const db = createFirestoreInstance();
try {
  setLogLevel('silent');
} catch {}
export const auth = getAuth(app);
export const rtdb = createRealtimeDatabaseInstance();
export const FIREBASE_API_KEY = firebaseConfig.apiKey;
export const FIREBASE_RTDB_URL = resolveRealtimeDatabaseUrl();

export function isFirestoreFatalAssertionError(err: unknown): boolean {
  if (!err) return false;
  const msg = String((err as any)?.message || err || '');
  const stack = String((err as any)?.stack || '');
  const combined = `${msg}\n${stack}`;
  return (
    combined.includes('INTERNAL ASSERTION FAILED') ||
    combined.includes('(ID: b815)') ||
    combined.includes('(ID: ca9)') ||
    (combined.includes('MutationBatchResult.from') && combined.includes("reading 'mutations'")) ||
    combined.includes('__PRIVATE_onMutationResult')
  );
}

// Guard against upstream Firestore AsyncQueue poisoning (e.g., SDK b815 after a stray write-stream close):
// performs at most one clean reload per 20 seconds so the Firestore client never stays permanently wedged.
let fatalRecoveryScheduled = false;
function scheduleFirestoreFatalRecovery(): void {
  if (typeof window === 'undefined' || fatalRecoveryScheduled) return;
  try {
    const now = Date.now();
    const lastTs = Number(window.sessionStorage.getItem(FIRESTORE_FATAL_RECOVERY_KEY) || '0');
    if (lastTs > 0 && now - lastTs < 20000) {
      return;
    }
    fatalRecoveryScheduled = true;
    window.sessionStorage.setItem(FIRESTORE_FATAL_RECOVERY_KEY, String(now));
    window.setTimeout(() => {
      try {
        window.location.reload();
      } catch {}
    }, 150);
  } catch {}
}

if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    const candidate = event.error || event.message;
    if (isFirestoreFatalAssertionError(candidate)) {
      event.preventDefault();
      scheduleFirestoreFatalRecovery();
    }
  });
  window.addEventListener('unhandledrejection', (event) => {
    if (isFirestoreFatalAssertionError(event.reason)) {
      event.preventDefault();
      scheduleFirestoreFatalRecovery();
    }
  });
}

export const FIRESTORE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = CUSTOM_DATABASE_ID || '(default)';

export function isFirestoreQuotaError(err: unknown): boolean {
  const code = String((err as any)?.code || '').toLowerCase();
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    code.includes('resource-exhausted') ||
    msg.includes('quota') ||
    msg.includes('resource_exhausted') ||
    msg.includes('429')
  );
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errStr = error instanceof Error ? error.message : String(error);
  if (isFirestoreQuotaError(error) || errStr.toLowerCase().includes('quota')) {
    throw new Error('Database write limit reached (Quota exceeded). Please wait a moment and try again.');
  }
  const errInfo: FirestoreErrorInfo = {
    error: errStr,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.warn('Firestore Notice: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connection check without calling enableNetwork() mid-handshake
export async function testFirestoreConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  try {
    const snap = await getDoc(doc(db, 'test', 'connection'));
    return snap.exists();
  } catch {
    try {
      const serverSnap = await getDocFromServer(doc(db, 'test', 'connection'));
      return serverSnap.exists();
    } catch {
      return false;
    }
  }
}

