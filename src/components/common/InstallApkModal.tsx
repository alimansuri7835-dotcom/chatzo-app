import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  Smartphone,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  QrCode,
  Share2,
  ExternalLink,
  Zap,
  Info,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { useApp } from '../../context/AppContext';
import { CHATZO_LOGO_URL } from '../../utils/freshPlaceholders';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface InstallApkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstallApkModal: React.FC<InstallApkModalProps> = ({ isOpen, onClose }) => {
  const { showToast } = useApp();
  const { deferredPrompt, isInstalled, install } = usePWAInstall();
  const [isInstalling, setIsInstalling] = useState(false);
  const [activeTab, setActiveTab] = useState<'install' | 'guide' | 'qr'>('install');

  useEffect(() => {
    const handleAppInstalled = () => {
      showToast('🎉 Chatzo App installed successfully!', 'success');
    };
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [showToast]);

  if (!isOpen) return null;

  const handleInstallClick = async () => {
    soundEngine.playClick();
    if (deferredPrompt) {
      setIsInstalling(true);
      try {
        const accepted = await install();
        if (accepted) {
          showToast('Installing Chatzo App...', 'success');
          onClose();
        } else {
          showToast('Installation dismissed', 'info');
        }
      } catch (err) {
        console.error('Install error:', err);
      } finally {
        setIsInstalling(false);
      }
    } else {
      // If beforeinstallprompt is not available (e.g. iOS Safari or iframe)
      setActiveTab('guide');
    }
  };

  const handleCopyLink = () => {
    soundEngine.playClick();
    const currentUrl = window.location.href;
    navigator.clipboard?.writeText(currentUrl);
    showToast('Copied App link to clipboard! Open in Chrome on Android.', 'success');
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
      <div className="relative w-full max-w-sm rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-[#0F172A] space-y-4 overflow-hidden">
        {/* Pastel Header Wash */}
        <div
          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
          className="absolute top-0 inset-x-0 h-24 pointer-events-none"
        />

        {/* Header */}
        <div className="relative z-10 flex items-center justify-between pb-2.5 border-b border-[#E2E8F0]">
          <div className="flex items-center space-x-2.5">
            <img
              src={CHATZO_LOGO_URL}
              alt="Chatzo"
              className="w-9 h-9 rounded-2xl object-cover shadow-sm border border-indigo-200 shrink-0"
            />
            <div>
              <h3 className="text-sm font-black text-[#0F172A]">Chatzo Android App (APK)</h3>
              <span className="text-[10px] text-[#64748B] font-medium">Android WebAPK • Version 1.0.0</span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub Tabs */}
        <div className="relative z-10 flex bg-[#F8FAFC] p-1 rounded-xl border border-[#E2E8F0] text-xs">
          <button
            onClick={() => setActiveTab('install')}
            className={`flex-1 py-1.5 rounded-lg font-bold transition cursor-pointer ${
              activeTab === 'install'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Install APK
          </button>
          <button
            onClick={() => setActiveTab('guide')}
            className={`flex-1 py-1.5 rounded-lg font-bold transition cursor-pointer ${
              activeTab === 'guide'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            How To Install
          </button>
          <button
            onClick={() => setActiveTab('qr')}
            className={`flex-1 py-1.5 rounded-lg font-bold transition cursor-pointer ${
              activeTab === 'qr'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Phone QR
          </button>
        </div>

        {/* TAB 1: DIRECT INSTALL BUTTON */}
        {activeTab === 'install' && (
          <div className="relative z-10 space-y-3.5">
            <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-center">
              <div className="w-16 h-16 mx-auto rounded-2xl overflow-hidden border border-indigo-200 shadow-sm">
                <img src={CHATZO_LOGO_URL} alt="Chatzo" className="w-full h-full object-cover" />
              </div>
              <div>
                <h4 className="text-sm font-black text-[#0F172A]">Chatzo - Live Voice &amp; Party Rooms</h4>
                <p className="text-[11px] text-[#64748B] mt-0.5 leading-relaxed">
                  Native Android APK (WebAPK) standalone app with 60 FPS gifting animations &amp; low latency audio.
                </p>
              </div>

              {/* Badges */}
              <div className="flex items-center justify-center space-x-2 pt-1 text-[10px]">
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold flex items-center space-x-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-500" />
                  <span>Verified Safe</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[#6366F1] font-bold">
                  No Play Store Required
                </span>
              </div>
            </div>

            {/* Direct Action */}
            {isInstalled ? (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-1">
                <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto" />
                <span className="text-xs font-black text-emerald-700 block">App is already installed!</span>
                <p className="text-[10px] text-emerald-700/80">
                  You can launch Chatzo directly from your Android phone home screen or app drawer.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  onClick={handleInstallClick}
                  disabled={isInstalling}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white font-black text-xs tracking-wider shadow-lg shadow-indigo-500/25 flex items-center justify-center space-x-2 active:scale-95 transition cursor-pointer"
                >
                  <Download className="w-4 h-4 text-white" />
                  <span>{deferredPrompt ? 'Install Android App (APK)' : 'Download / Install on Android'}</span>
                </button>

                <p className="text-[10px] text-center text-[#64748B]">
                  Installs native WebAPK with full screen &amp; fast launch icon.
                </p>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: STEP BY STEP GUIDE */}
        {activeTab === 'guide' && (
          <div className="relative z-10 space-y-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
              <h4 className="font-black text-[#6366F1] flex items-center space-x-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-500" />
                <span>Android Chrome Me APK Kaise Install Karein:</span>
              </h4>

              <div className="space-y-2 text-[11px] text-[#1E293B] leading-relaxed">
                <div className="flex items-start space-x-2">
                  <span className="w-5 h-5 rounded-full bg-indigo-50 border border-indigo-200 text-[#6366F1] font-bold flex items-center justify-center shrink-0 text-[10px]">
                    1
                  </span>
                  <span>Apne phone ke <strong>Google Chrome</strong> browser me is link ko kholein.</span>
                </div>
                <div className="flex items-start space-x-2">
                  <span className="w-5 h-5 rounded-full bg-indigo-50 border border-indigo-200 text-[#6366F1] font-bold flex items-center justify-center shrink-0 text-[10px]">
                    2
                  </span>
                  <span>Chrome ke upar right side me <strong>3 Dots (⋮)</strong> menu par tap karein.</span>
                </div>
                <div className="flex items-start space-x-2">
                  <span className="w-5 h-5 rounded-full bg-indigo-50 border border-indigo-200 text-[#6366F1] font-bold flex items-center justify-center shrink-0 text-[10px]">
                    3
                  </span>
                  <span>
                    <strong>&quot;Install app&quot;</strong> ya <strong>&quot;Add to Home screen&quot;</strong> par click karein.
                  </span>
                </div>
                <div className="flex items-start space-x-2">
                  <span className="w-5 h-5 rounded-full bg-indigo-50 border border-indigo-200 text-[#6366F1] font-bold flex items-center justify-center shrink-0 text-[10px]">
                    4
                  </span>
                  <span>
                    Android system background me <strong>Chatzo WebAPK</strong> package build karke aapke phone ke App Drawer me Chatzo icon add kar dega.
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={handleCopyLink}
              className="w-full py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[#6366F1] text-xs font-bold flex items-center justify-center space-x-1.5 transition active:scale-95 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Copy Link To Open on Phone</span>
            </button>
          </div>
        )}

        {/* TAB 3: PHONE QR CODE */}
        {activeTab === 'qr' && (
          <div className="relative z-10 space-y-3 text-center">
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] inline-block mx-auto shadow-sm">
              <QrCode className="w-36 h-36 mx-auto text-[#0F172A]" />
            </div>
            <p className="text-[11px] text-[#64748B]">
              Apne Android phone ke camera ya scanner se scan karein aur Chrome me khol kar direct install karein.
            </p>
            <button
              onClick={handleCopyLink}
              className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#6366F1] text-xs font-bold border border-indigo-200 transition cursor-pointer"
            >
              Copy Mobile Link
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
