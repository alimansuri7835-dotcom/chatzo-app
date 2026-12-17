/**
 * Chatzo Atomic Diamond & Wallet Synchronization Guards
 *
 * Prevents rapid double-tap double-deductions, blocks negative diamond balances,
 * and rolls back optimistic local updates cleanly if a remote Firestore sync fails.
 */

const activeWalletLocks = new Set<string>();
const lastActionTimestamp = new Map<string, number>();

export interface ExclusiveWalletActionOptions {
  /** Minimum ms between rapid consecutive taps on the same action key (default: 180ms) */
  cooldownMs?: number;
  /** Optional callback invoked if the action is ignored due to an active lock/cooldown */
  onLocked?: () => void;
}

export interface ExclusiveWalletActionResult<T> {
  executed: boolean;
  locked?: boolean;
  result?: T;
  error?: unknown;
}

/**
 * Synchronously checks and acquires a short-lived lock for an action key.
 * Useful in synchronous event handlers that return a boolean immediately.
 */
export function tryAcquireWalletTapLock(actionKey: string, cooldownMs: number = 140): boolean {
  const key = String(actionKey || 'wallet:default');
  if (activeWalletLocks.has(key)) {
    return false;
  }
  const now = Date.now();
  const prevTs = lastActionTimestamp.get(key) || 0;
  if (cooldownMs > 0 && now - prevTs < cooldownMs) {
    return false;
  }
  activeWalletLocks.add(key);
  lastActionTimestamp.set(key, now);
  return true;
}

export function releaseWalletTapLock(actionKey: string): void {
  const key = String(actionKey || 'wallet:default');
  activeWalletLocks.delete(key);
}

/**
 * Executes an exclusive wallet/game action (bet, spin, gift, reward) under a per-key mutex
 * so rapid multi-taps never double-deduct diamonds or spawn overlapping transactions.
 */
export async function runExclusiveWalletAction<T>(
  actionKey: string,
  action: () => Promise<T> | T,
  options?: ExclusiveWalletActionOptions
): Promise<ExclusiveWalletActionResult<T>> {
  const cooldownMs = options?.cooldownMs ?? 180;
  if (!tryAcquireWalletTapLock(actionKey, cooldownMs)) {
    options?.onLocked?.();
    return { executed: false, locked: true };
  }

  try {
    const result = await action();
    return { executed: true, result };
  } catch (error) {
    return { executed: true, error };
  } finally {
    releaseWalletTapLock(actionKey);
  }
}

export interface AtomicDiamondActionParams {
  /** Unique lock key, e.g. "spend:crazy_zoo" or "win:animal_safari" */
  actionKey: string;
  /** Signed diamond delta (negative = deduct, positive = credit) */
  delta: number;
  /** Audit/log reason */
  reason: string;
  /** Reads the latest authoritative in-memory diamond balance */
  getCurrentBalance: () => number;
  /** Optimistically applies the new non-negative balance locally */
  applyLocalBalance: (nextBalance: number, appliedDelta: number) => void;
  /** Rolls back the local balance cleanly if remote Firestore persistence rejects */
  rollbackLocalBalance?: (previousBalance: number, appliedDelta: number, error: unknown) => void;
  /** Optional remote Firestore write; rejecting triggers automatic rollback */
  persistRemote?: (nextBalance: number, appliedDelta: number) => Promise<void>;
  /** Cooldown between identical rapid taps (ms). Default 0 for atomic core, callers can pass 120-250ms */
  cooldownMs?: number;
  /** Called when a deduction would drop balance below 0 */
  onInsufficientBalance?: (needed: number, currentBalance: number) => void;
  /** Called if remote persistence fails and triggers rollback */
  onRemoteFailure?: (error: unknown) => void;
}

export interface AtomicDiamondActionResult {
  ok: boolean;
  locked?: boolean;
  insufficientBalance?: boolean;
  previousBalance: number;
  nextBalance: number;
  appliedDelta: number;
  remotePromise?: Promise<boolean>;
}

/**
 * Performs an optimistic, non-negative diamond mutation with mutex protection
 * and automatic rollback if the remote Firestore write fails.
 */
export function applyAtomicDiamondAction(
  params: AtomicDiamondActionParams
): AtomicDiamondActionResult {
  const {
    actionKey,
    delta,
    getCurrentBalance,
    applyLocalBalance,
    rollbackLocalBalance,
    persistRemote,
    cooldownMs = 0,
    onInsufficientBalance,
    onRemoteFailure,
  } = params;

  const cleanDelta = Math.trunc(Number(delta) || 0);
  const previousBalance = Math.max(0, Math.floor(Number(getCurrentBalance()) || 0));

  if (cleanDelta === 0) {
    return {
      ok: true,
      previousBalance,
      nextBalance: previousBalance,
      appliedDelta: 0,
    };
  }

  if (!tryAcquireWalletTapLock(actionKey, cooldownMs)) {
    return {
      ok: false,
      locked: true,
      previousBalance,
      nextBalance: previousBalance,
      appliedDelta: 0,
    };
  }

  // Never allow negative diamond balances
  if (cleanDelta < 0 && previousBalance < Math.abs(cleanDelta)) {
    releaseWalletTapLock(actionKey);
    onInsufficientBalance?.(Math.abs(cleanDelta), previousBalance);
    return {
      ok: false,
      insufficientBalance: true,
      previousBalance,
      nextBalance: previousBalance,
      appliedDelta: 0,
    };
  }

  const nextBalance = Math.max(0, previousBalance + cleanDelta);

  try {
    applyLocalBalance(nextBalance, cleanDelta);
  } catch (localErr) {
    releaseWalletTapLock(actionKey);
    throw localErr;
  }

  if (!persistRemote) {
    releaseWalletTapLock(actionKey);
    return {
      ok: true,
      previousBalance,
      nextBalance,
      appliedDelta: cleanDelta,
    };
  }

  const remotePromise = Promise.resolve()
    .then(() => persistRemote(nextBalance, cleanDelta))
    .then(() => true)
    .catch((err) => {
      console.warn(`[chatzoWalletSync:${actionKey}] Remote sync failed, rolling back:`, err);
      if (rollbackLocalBalance) {
        try {
          rollbackLocalBalance(previousBalance, cleanDelta, err);
        } catch (rbErr) {
          console.warn(`[chatzoWalletSync:${actionKey}] Rollback handler error:`, rbErr);
        }
      }
      onRemoteFailure?.(err);
      return false;
    })
    .finally(() => {
      releaseWalletTapLock(actionKey);
    });

  return {
    ok: true,
    previousBalance,
    nextBalance,
    appliedDelta: cleanDelta,
    remotePromise,
  };
}
