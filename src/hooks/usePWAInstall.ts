import { useEffect, useState, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
}

// Module-level shared store so `beforeinstallprompt` is never missed even if it fires
// before any React component mounts or across screen transitions.
let capturedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let capturedIsInstalled = false;
const promptSubscribers = new Set<() => void>();

function notifyPromptSubscribers() {
  promptSubscribers.forEach((cb) => {
    try {
      cb();
    } catch {}
  });
}

export function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (Capacitor.isNativePlatform()) return true;
  } catch {
    // ignore
  }
  const winCap = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
    }
  ).Capacitor;
  if (
    winCap?.isNativePlatform?.() ||
    winCap?.getPlatform?.() === 'android' ||
    winCap?.getPlatform?.() === 'ios'
  ) {
    return true;
  }

  const ua = window.navigator?.userAgent || '';
  const isAndroidWebView = /;\s*wv\)/i.test(ua) || /\bVersion\/[\d.]+\s+Chrome\/[\d.]+\s+Mobile\b/i.test(ua) && /Android/i.test(ua) && /\bwv\b/i.test(ua);
  const isNativeProtocol =
    window.location?.protocol === 'capacitor:' || window.location?.protocol === 'file:';
  const isAndroidAppReferrer =
    typeof document !== 'undefined' &&
    typeof document.referrer === 'string' &&
    document.referrer.startsWith('android-app://');

  const isDisplayModeStandalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
    window.matchMedia?.('(display-mode: minimal-ui)')?.matches;

  const isIosStandalone =
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  return Boolean(
    isDisplayModeStandalone ||
      isIosStandalone ||
      isAndroidAppReferrer ||
      isAndroidWebView ||
      isNativeProtocol
  );
}

if (typeof window !== 'undefined') {
  capturedIsInstalled = detectStandalone();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    capturedDeferredPrompt = e as BeforeInstallPromptEvent;
    notifyPromptSubscribers();
  });

  window.addEventListener('appinstalled', () => {
    capturedIsInstalled = true;
    capturedDeferredPrompt = null;
    notifyPromptSubscribers();
  });
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => capturedDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(
    () => capturedIsInstalled || detectStandalone()
  );
  const [isIOS, setIsIOS] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone = detectStandalone();
    if (standalone) {
      capturedIsInstalled = true;
    }
    setIsInstalled(capturedIsInstalled || standalone);
    setDeferredPrompt(capturedDeferredPrompt);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIOSDevice =
      /iphone|ipad|ipod/.test(ua) ||
      (ua.includes('macintosh') && navigator.maxTouchPoints > 1);
    setIsIOS(isIOSDevice);

    const syncFromStore = () => {
      const nowStandalone = detectStandalone();
      if (nowStandalone) capturedIsInstalled = true;
      setDeferredPrompt(capturedDeferredPrompt);
      setIsInstalled(capturedIsInstalled || nowStandalone);
    };

    const mql = window.matchMedia?.('(display-mode: standalone)');
    const handleDisplayModeChange = () => syncFromStore();
    if (mql?.addEventListener) {
      mql.addEventListener('change', handleDisplayModeChange);
    }

    promptSubscribers.add(syncFromStore);
    return () => {
      promptSubscribers.delete(syncFromStore);
      if (mql?.removeEventListener) {
        mql.removeEventListener('change', handleDisplayModeChange);
      }
    };
  }, []);

  const install = useCallback(async (): Promise<boolean> => {
    const promptEvent = capturedDeferredPrompt || deferredPrompt;
    if (!promptEvent) return false;
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        capturedIsInstalled = true;
        capturedDeferredPrompt = null;
        notifyPromptSubscribers();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [deferredPrompt]);

  return {
    deferredPrompt,
    isInstallable: Boolean(deferredPrompt) && !isInstalled,
    isInstalled,
    isIOS: isIOS && !isInstalled,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
