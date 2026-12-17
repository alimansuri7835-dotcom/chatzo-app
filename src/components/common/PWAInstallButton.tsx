import React, { useState } from 'react';
import { Download, Share, PlusSquare, X, WifiOff, RefreshCw } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../../hooks/usePWAInstall';
import { usePWAUpdate } from '../../utils/pwaUpdater';

interface PWAInstallButtonProps {
  /** Compact inline pill variant (default) or floating bar */
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ className = '' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [isInstalling, setIsInstalling] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || isDismissed) {
    return null;
  }

  // Chromium / Android Chrome / Samsung Internet / Edge / Desktop native beforeinstallprompt
  if (isInstallable) {
    return (
      <div className={`flex items-center justify-center ${className}`}>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur-md border border-indigo-200/90 pl-2.5 pr-1.5 py-1 shadow-[0_4px_16px_rgba(99,102,241,0.14)]">
          <button
            type="button"
            disabled={isInstalling}
            onClick={async () => {
              setIsInstalling(true);
              try {
                await install();
              } finally {
                setIsInstalling(false);
              }
            }}
            className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-indigo-700 hover:text-indigo-900 active:scale-95 transition cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>{isInstalling ? 'Installing...' : 'Install Chatzo App'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsDismissed(true)}
            aria-label="Dismiss install prompt"
            className="p-0.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  }

  // iOS Safari guided installation (WebKit does not fire beforeinstallprompt)
  if (isIOS) {
    return (
      <>
        <div className={`flex items-center justify-center ${className}`}>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur-md border border-indigo-200/90 pl-2.5 pr-1.5 py-1 shadow-[0_4px_16px_rgba(99,102,241,0.14)]">
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-indigo-700 hover:text-indigo-900 active:scale-95 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>Install Chatzo App</span>
            </button>
            <button
              type="button"
              onClick={() => setIsDismissed(true)}
              aria-label="Dismiss install prompt"
              className="p-0.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
            <div className="w-full max-w-xs rounded-3xl bg-white border border-slate-200 p-5 shadow-2xl text-slate-900 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/icons/icon-192x192.png"
                    alt="Chatzo"
                    className="w-9 h-9 rounded-xl border border-indigo-200 shadow-xs"
                  />
                  <div>
                    <h3 className="text-sm font-black text-slate-900">Install Chatzo App</h3>
                    <p className="text-[10px] font-medium text-slate-500">iPhone &amp; iPad Safari</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <span className="flex items-center gap-1 flex-wrap">
                    Tap the <Share className="w-3.5 h-3.5 text-indigo-600 inline" />{' '}
                    <strong>Share</strong> icon in Safari.
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <span className="flex items-center gap-1 flex-wrap">
                    Tap <PlusSquare className="w-3.5 h-3.5 text-indigo-600 inline" />{' '}
                    <strong>Add to Home Screen</strong>.
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-extrabold shadow-sm active:scale-95 transition cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[110] flex items-center gap-2 rounded-full bg-amber-500 px-3.5 py-1.5 text-[11px] font-bold text-white shadow-lg border border-amber-300/60">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline — Waiting for connection</span>
    </div>
  );
};

export const PWAUpdateBanner: React.FC = () => {
  const { updateReady, isReloading, reloadApp, dismiss } = usePWAUpdate();

  if (!updateReady) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[125] w-[calc(100%-24px)] max-w-sm pointer-events-auto"
    >
      <div className="flex items-center justify-between gap-2 rounded-2xl bg-white/95 backdrop-blur-md border border-indigo-200/90 px-3 py-2 shadow-[0_10px_28px_rgba(99,102,241,0.18)]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shrink-0">
            <RefreshCw className={`w-3.5 h-3.5 ${isReloading ? 'animate-spin' : ''}`} />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold text-slate-900 leading-tight truncate">
              Update Ready
            </p>
            <p className="text-[10px] font-medium text-slate-500 leading-tight truncate">
              New Chatzo version available
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={isReloading}
            onClick={reloadApp}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[11px] font-extrabold shadow-xs hover:opacity-95 active:scale-95 transition cursor-pointer disabled:opacity-60"
          >
            {isReloading ? 'Reloading...' : 'Reload'}
          </button>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss update notice"
            className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

