import { useEffect, useState, useCallback } from 'react';

const LAST_RELOAD_GUARD_KEY = 'chatzo_pwa_last_reload_ms';
const RELOADED_BUILD_KEY = 'chatzo_sw_reloaded_build';
const RELOAD_COOLDOWN_MS = 15_000;
const UPDATE_CHECK_MIN_INTERVAL_MS = 60_000;
const PERIODIC_UPDATE_INTERVAL_MS = 10 * 60_000;

interface PWAUpdateState {
  updateReady: boolean;
  isReloading: boolean;
  newVersion: string | null;
}

let state: PWAUpdateState = {
  updateReady: false,
  isReloading: false,
  newVersion: null,
};

let initialized = false;
let activeRegistration: ServiceWorkerRegistration | null = null;
let waitingWorker: ServiceWorker | null = null;
let lastUpdateCheckMs = 0;
let hasReloaded = false;

const listeners = new Set<() => void>();

function getCurrentPageBuildId(): string {
  if (typeof window === 'undefined') return '';
  const raw = (window as unknown as { __CHATZO_BUILD_ID__?: string }).__CHATZO_BUILD_ID__ || '';
  if (!raw || raw.startsWith('__')) return '';
  return raw;
}

function isDifferentLiveBuild(incomingBuildId?: string | null): boolean {
  if (!incomingBuildId || incomingBuildId.startsWith('__')) return false;
  const pageBuildId = getCurrentPageBuildId();
  if (!pageBuildId) return false;
  if (incomingBuildId === pageBuildId) return false;
  try {
    if (window.sessionStorage.getItem(RELOADED_BUILD_KEY) === incomingBuildId) {
      return false;
    }
  } catch {
    // Ignore storage unavailability
  }
  return true;
}

function queryWorkerBuildId(worker: ServiceWorker | null | undefined): Promise<{ version?: string; buildId?: string } | null> {
  return new Promise((resolve) => {
    if (!worker || typeof MessageChannel === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const channel = new MessageChannel();
      const timer = window.setTimeout(() => resolve(null), 1200);
      channel.port1.onmessage = (event) => {
        window.clearTimeout(timer);
        resolve((event.data as { version?: string; buildId?: string }) || null);
      };
      worker.postMessage({ type: 'GET_SW_VERSION' }, [channel.port2]);
    } catch {
      resolve(null);
    }
  });
}

function notifyListeners() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore subscriber errors
    }
  });
}

function markUpdateReady(version: string | null = null) {
  if (state.updateReady && (!version || state.newVersion === version)) {
    return;
  }
  state = {
    ...state,
    updateReady: true,
    isReloading: false,
    newVersion: version ?? state.newVersion,
  };
  notifyListeners();
}

function canReloadSafely(): boolean {
  if (hasReloaded || typeof window === 'undefined') return false;
  try {
    const prev = Number(window.sessionStorage.getItem(LAST_RELOAD_GUARD_KEY) || '0');
    if (prev > 0 && Date.now() - prev < RELOAD_COOLDOWN_MS) {
      return false;
    }
  } catch {
    // sessionStorage unavailable
  }
  return true;
}

export async function purgeBrowserCaches(): Promise<void> {
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // Ignore cache API errors
  }
}

function hardCacheBustNavigate(): void {
  try {
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('_cb', String(Date.now()));
    window.location.replace(nextUrl.toString());
  } catch {
    window.location.reload();
  }
}

function performSafeReload(targetBuildId: string | null = null): void {
  if (!canReloadSafely()) {
    state = { ...state, isReloading: false, updateReady: false };
    notifyListeners();
    return;
  }
  hasReloaded = true;
  state = { ...state, isReloading: true };
  notifyListeners();
  try {
    window.sessionStorage.setItem(LAST_RELOAD_GUARD_KEY, String(Date.now()));
    if (targetBuildId) {
      window.sessionStorage.setItem(RELOADED_BUILD_KEY, targetBuildId);
    }
  } catch {
    // Ignore storage errors
  }
  purgeBrowserCaches().finally(() => {
    hardCacheBustNavigate();
  });
}

export async function checkForPWAUpdate(force = false): Promise<void> {
  if (!activeRegistration) return;
  const now = Date.now();
  if (!force && now - lastUpdateCheckMs < UPDATE_CHECK_MIN_INTERVAL_MS) return;
  lastUpdateCheckMs = now;
  try {
    await activeRegistration.update();
  } catch {
    // Ignore transient offline/network update check failures
  }
}

export function applyPWAUpdateAndReload(): void {
  if (typeof window === 'undefined') return;

  if (!canReloadSafely()) {
    state = { ...state, isReloading: false, updateReady: false };
    notifyListeners();
    return;
  }

  const targetWaiting = waitingWorker || activeRegistration?.waiting || null;
  if (targetWaiting) {
    state = { ...state, isReloading: true };
    notifyListeners();

    const fallbackTimer = window.setTimeout(() => {
      performSafeReload(state.newVersion);
    }, 1200);

    const onControllerChange = () => {
      window.clearTimeout(fallbackTimer);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      performSafeReload(state.newVersion);
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    try {
      targetWaiting.postMessage({ type: 'SKIP_WAITING' });
    } catch {
      window.clearTimeout(fallbackTimer);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      performSafeReload(state.newVersion);
    }
    return;
  }

  performSafeReload(state.newVersion);
}

export function dismissPWAUpdateBanner(): void {
  if (!state.updateReady) return;
  state = { ...state, updateReady: false, isReloading: false };
  notifyListeners();
}

export function initPWAUpdater(): void {
  if (initialized || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  const isNativeCapacitor = Boolean(
    (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
  );
  if (isNativeCapacitor) {
    return;
  }

  initialized = true;
  const hadInitialController = Boolean(navigator.serviceWorker.controller);

  // Listen for SW_UPDATED broadcast emitted on activate() — only prompt if the running HTML is actually older
  navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
    const data = event.data as { type?: string; version?: string; buildId?: string } | null;
    if (data && data.type === 'SW_UPDATED' && hadInitialController) {
      const incomingId = data.buildId || data.version || null;
      if (isDifferentLiveBuild(data.buildId || null)) {
        markUpdateReady(incomingId);
      }
    }
  });

  // Only show Update Ready on controllerchange when the new controller's buildId differs from current HTML
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadInitialController) return;
    const controller = navigator.serviceWorker.controller;
    queryWorkerBuildId(controller).then((info) => {
      if (info?.buildId && isDifferentLiveBuild(info.buildId)) {
        markUpdateReady(info.buildId);
      }
    });
  });

  const registerServiceWorker = () => {
    navigator.serviceWorker
      .register('/sw.js', {
        scope: '/',
        updateViaCache: 'none',
      })
      .then((registration) => {
        activeRegistration = registration;

        // Immediately check for newer SW in background so stale SWs upgrade quickly
        registration.update().catch(() => {});

        // Case 1: A waiting worker exists — check whether it's actually newer than the running page
        if (registration.waiting && navigator.serviceWorker.controller) {
          waitingWorker = registration.waiting;
          queryWorkerBuildId(registration.waiting).then((info) => {
            if (info?.buildId && isDifferentLiveBuild(info.buildId)) {
              markUpdateReady(info.buildId);
            }
          });
        }

        // Case 2: A new worker installs while the app is open
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;

          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              const target = registration.waiting || installing;
              waitingWorker = target;
              queryWorkerBuildId(target).then((info) => {
                if (info?.buildId && isDifferentLiveBuild(info.buildId)) {
                  markUpdateReady(info.buildId);
                }
              });
            }
          });
        });

        // Re-check for updates when user brings the PWA back to foreground or reconnects
        const handleVisibilityChange = () => {
          if (document.visibilityState === 'visible') {
            checkForPWAUpdate(false);
          }
        };
        const handleFocus = () => checkForPWAUpdate(false);
        const handleOnline = () => checkForPWAUpdate(true);

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('focus', handleFocus);
        window.addEventListener('online', handleOnline);

        window.setInterval(() => {
          if (document.visibilityState === 'visible') {
            checkForPWAUpdate(false);
          }
        }, PERIODIC_UPDATE_INTERVAL_MS);
      })
      .catch((err) => {
        console.warn('[PWA] Service worker registration skipped:', err);
      });
  };

  if (document.readyState === 'complete') {
    registerServiceWorker();
  } else {
    window.addEventListener('load', registerServiceWorker, { once: true });
  }
}

export function usePWAUpdate() {
  const [snapshot, setSnapshot] = useState<PWAUpdateState>(() => state);

  useEffect(() => {
    const sync = () => setSnapshot({ ...state });
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const reloadApp = useCallback(() => {
    applyPWAUpdateAndReload();
  }, []);

  const dismiss = useCallback(() => {
    dismissPWAUpdateBanner();
  }, []);

  return {
    updateReady: snapshot.updateReady,
    isReloading: snapshot.isReloading,
    newVersion: snapshot.newVersion,
    reloadApp,
    dismiss,
  };
}
