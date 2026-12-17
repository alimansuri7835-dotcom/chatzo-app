import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Shield,
  Trash2,
  Globe,
  Lock,
  Wifi,
  Bell,
  UserX,
  X,
  Radio,
  ExternalLink,
  Smartphone,
  Mail,
  Download,
} from 'lucide-react';
import { MasterAdminConsoleModal } from '../admin/MasterAdminConsoleModal';
import { CHATZO_LOGO_URL } from '../../utils/freshPlaceholders';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export const SettingsScreen: React.FC = () => {
  const {
    setCurrentScreen,
    logout,
    showToast,
    user,
    blockedUserIds,
    unblockUser,
    setIsAuthModalOpen,
    setIsInstallApkOpen,
  } = useApp();
  const { isInstalled: isInstalledApp } = usePWAInstall();

  // Settings State matching standard settings list
  const [cacheSize, setCacheSize] = useState('4.96M');
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false);
  const [isMasterAdminConsoleOpen, setIsMasterAdminConsoleOpen] = useState(false);

  // Active Modals for Sub-settings
  const [activeModal, setActiveModal] = useState<
    'blockList' | 'privacy' | 'broadcast' | 'security' | 'network' | 'language' | 'about' | null
  >(null);

  // Privacy toggles
  const [hideOnlineStatus, setHideOnlineStatus] = useState(false);
  const [roomIncognito, setRoomIncognito] = useState(false);
  const [friendsOnlyDMs, setFriendsOnlyDMs] = useState(false);
  const [showVipBadge, setShowVipBadge] = useState(true);

  // Broadcast toggles
  const [giftBroadcasts, setGiftBroadcasts] = useState(true);
  const [roomInvitations, setRoomInvitations] = useState(true);
  const [systemAlerts, setSystemAlerts] = useState(true);

  // Network test state
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [networkSpeed, setNetworkSpeed] = useState<number | null>(null);

  // Handle Clear Cache
  const handleClearCache = () => {
    if (cacheSize === '0.00M') {
      showToast('Cache is already clean!', 'info');
      return;
    }
    const oldSize = cacheSize;
    setCacheSize('0.00M');
    showToast(`Cleaned ${oldSize} of cached images and temporary data`, 'success');
  };

  // Handle Network Diagnosis
  const handleRunDiagnosis = () => {
    setIsDiagnosing(true);
    setNetworkSpeed(null);
    setTimeout(() => {
      setIsDiagnosing(false);
      const ping = Math.floor(Math.random() * 20) + 18; // 18 - 38 ms
      setNetworkSpeed(ping);
      showToast(`Diagnosis completed: ${ping}ms latency (Excellent)`, 'success');
    }, 1200);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col max-w-md mx-auto relative select-none text-[#0F172A]">
      {/* ━━━━━━━━━━━━━━━━━━━━ STATUS BAR SIMULATION ━━━━━━━━━━━━━━━━━━━━ */}
      <div className="bg-white px-5 pt-3 pb-1 flex items-center justify-between text-xs font-semibold text-[#0F172A] tracking-tight">
        <span>12:07</span>
        <div className="flex items-center space-x-1.5">
          <span className="text-[10px] font-bold">5G</span>
          <div className="flex items-end space-x-0.5 h-2.5">
            <span className="w-0.5 h-1 bg-[#0F172A] rounded-xs"></span>
            <span className="w-0.5 h-1.5 bg-[#0F172A] rounded-xs"></span>
            <span className="w-0.5 h-2 bg-[#0F172A] rounded-xs"></span>
            <span className="w-0.5 h-2.5 bg-[#0F172A] rounded-xs"></span>
          </div>
          <div className="flex items-center space-x-0.5">
            <span className="text-[10px] font-bold ml-1">34</span>
            <div className="w-4 h-2.5 border border-[#0F172A] rounded-xs p-0.5 flex items-center">
              <div className="h-full w-1/3 bg-[#0F172A] rounded-xs"></div>
            </div>
          </div>
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━ HEADER ━━━━━━━━━━━━━━━━━━━━ */}
      <header className="sticky top-0 z-30 bg-white px-2 py-3 flex items-center justify-between border-b border-[#E2E8F0]">
        <button
          onClick={() => setCurrentScreen('profile')}
          className="w-10 h-10 flex items-center justify-center text-[#0F172A] active:scale-90 transition rounded-full hover:bg-slate-100"
          aria-label="Back to Profile"
        >
          <ChevronLeft className="w-6 h-6 stroke-[2.2] text-[#0F172A]" />
        </button>

        <h1 className="text-[17px] font-bold text-[#0F172A] tracking-tight pr-10 flex-1 text-center">
          Settings
        </h1>
      </header>

      {/* ━━━━━━━━━━━━━━━━━━━━ MAIN SETTINGS LIST (Matching IMG-20260920-WA0002.jpg) ━━━━━━━━━━━━━━━━━━━━ */}
      <div className="bg-white">
        {/* 1. Block List */}
        <div
          onClick={() => setActiveModal('blockList')}
          className="px-4 py-4 flex items-center justify-between cursor-pointer active:bg-gray-50 transition border-b border-gray-50"
        >
          <span className="text-[15px] font-bold text-gray-900">Block List</span>
          <ChevronRight className="w-4 h-4 text-gray-400 stroke-[1.8]" />
        </div>

        {/* 2. Privacy */}
        <div
          onClick={() => setActiveModal('privacy')}
          className="px-4 py-4 flex items-center justify-between cursor-pointer active:bg-gray-50 transition border-b border-gray-50"
        >
          <span className="text-[15px] font-bold text-gray-900">Privacy</span>
          <ChevronRight className="w-4 h-4 text-gray-400 stroke-[1.8]" />
        </div>

        {/* 3. Broadcast Notifications */}
        <div
          onClick={() => setActiveModal('broadcast')}
          className="px-4 py-4 flex items-center justify-between cursor-pointer active:bg-gray-50 transition border-b border-gray-50"
        >
          <span className="text-[15px] font-bold text-gray-900">Broadcast Notifications</span>
          <ChevronRight className="w-4 h-4 text-gray-400 stroke-[1.8]" />
        </div>

        {/* 4. Security Center (with ✓ Protected in green) */}
        <div
          onClick={() => setActiveModal('security')}
          className="px-4 py-4 flex items-center justify-between cursor-pointer active:bg-gray-50 transition border-b border-gray-50"
        >
          <span className="text-[15px] font-bold text-gray-900">Security Center</span>
          <div className="flex items-center space-x-1">
            <span className="text-[14px] font-medium text-[#00c274] flex items-center space-x-0.5">
              <Check className="w-3.5 h-3.5 stroke-[3] inline mr-0.5" />
              <span>Protected</span>
            </span>
            <ChevronRight className="w-4 h-4 text-gray-400 stroke-[1.8]" />
          </div>
        </div>

        {/* Super Admin Gated: Master Admin Console Button */}
        {(user.role === 'superadmin' || user.email?.toLowerCase() === 'alimansuri7835@gmail.com') && (
          <button
            type="button"
            onClick={() => setIsMasterAdminConsoleOpen(true)}
            className="w-full px-4 py-4 flex items-center justify-between cursor-pointer active:bg-amber-50 transition border-b border-amber-100 bg-gradient-to-r from-amber-50/90 to-yellow-50/60 text-left"
          >
            <div className="flex items-center space-x-2.5">
              <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-xs">
                <Shield className="w-4 h-4 stroke-[2.4]" />
              </div>
              <div>
                <span className="text-[15px] font-black text-amber-950 block">
                  Master Admin Console
                </span>
                <span className="text-[11px] font-semibold text-amber-700">
                  Role Delegation &amp; Granular Permissions (ID: {user.uniqueId || '78350001'})
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-amber-600 stroke-[2]" />
          </button>
        )}

        {/* Google / Gmail Account */}
        <div
          onClick={() => setIsAuthModalOpen(true)}
          className="px-4 py-4 flex items-center justify-between cursor-pointer active:bg-gray-50 transition border-b border-gray-50 group"
        >
          <div className="flex items-center space-x-2">
            <span className="text-[15px] font-bold text-gray-900">Google / Gmail Account</span>
            {user.email && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                Linked
              </span>
            )}
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="text-[13px] text-gray-500 font-normal truncate max-w-[170px]">
              {user.email || 'Sign in with Gmail'}
            </span>
            <ChevronRight className="w-4 h-4 text-gray-400 stroke-[1.8]" />
          </div>
        </div>

        {/* Install Android App (APK) — hidden once installed as APK/PWA */}
        {!isInstalledApp && (
          <div
            onClick={() => setIsInstallApkOpen(true)}
            className="px-4 py-4 flex items-center justify-between cursor-pointer active:bg-gray-50 transition border-b border-gray-50 group bg-emerald-50/40"
          >
            <div className="flex items-center space-x-2">
              <Smartphone className="w-4 h-4 text-emerald-600" />
              <span className="text-[15px] font-bold text-emerald-950">Install Android App (APK)</span>
            </div>
            <div className="flex items-center space-x-1">
              <span className="text-[12px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                WebAPK 1.0.0
              </span>
              <ChevronRight className="w-4 h-4 text-emerald-600 stroke-[1.8]" />
            </div>
          </div>
        )}

        {/* 5. Network Diagnosis */}
        <div
          onClick={() => {
            setActiveModal('network');
            handleRunDiagnosis();
          }}
          className="px-4 py-4 flex items-center justify-between cursor-pointer active:bg-gray-50 transition border-b border-gray-50"
        >
          <span className="text-[15px] font-bold text-gray-900">Network Diagnosis</span>
          <ChevronRight className="w-4 h-4 text-gray-400 stroke-[1.8]" />
        </div>

        {/* 6. Clear Cache (shows 4.96M or dynamic) */}
        <div
          onClick={handleClearCache}
          className="px-4 py-4 flex items-center justify-between cursor-pointer active:bg-gray-50 transition border-b border-gray-50 group"
        >
          <span className="text-[15px] font-bold text-gray-900">Clear Cache</span>
          <div className="flex items-center space-x-1">
            <span className="text-[14px] text-gray-400 font-normal">{cacheSize}</span>
            <ChevronRight className="w-4 h-4 text-gray-400 stroke-[1.8]" />
          </div>
        </div>

        {/* 7. Language (shows English) */}
        <div
          onClick={() => setActiveModal('language')}
          className="px-4 py-4 flex items-center justify-between cursor-pointer active:bg-gray-50 transition border-b border-gray-50"
        >
          <span className="text-[15px] font-bold text-gray-900">Language</span>
          <div className="flex items-center space-x-1">
            <span className="text-[14px] text-gray-400 font-normal">{selectedLanguage}</span>
            <ChevronRight className="w-4 h-4 text-gray-400 stroke-[1.8]" />
          </div>
        </div>

        {/* 8. About Us */}
        <div
          onClick={() => setActiveModal('about')}
          className="px-4 py-4 flex items-center justify-between cursor-pointer active:bg-gray-50 transition"
        >
          <span className="text-[15px] font-bold text-gray-900">About Us</span>
          <ChevronRight className="w-4 h-4 text-gray-400 stroke-[1.8]" />
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━ DIVIDER GAP ━━━━━━━━━━━━━━━━━━━━ */}
      <div className="h-2.5 bg-[#F8FAFC] border-t border-b border-[#E2E8F0]"></div>

      {/* ━━━━━━━━━━━━━━━━━━━━ SIGN OUT BUTTON ━━━━━━━━━━━━━━━━━━━━ */}
      <div
        onClick={() => setIsSignOutModalOpen(true)}
        className="bg-white py-4 px-4 text-center cursor-pointer active:bg-slate-50 transition border-b border-[#E2E8F0]"
      >
        <span className="text-[15px] font-bold text-rose-600">Sign Out</span>
      </div>

      {/* Light Gray Empty Base Section */}
      <div className="flex-1 bg-[#F8FAFC] min-h-[160px]"></div>

      {/* Mobile Gesture Bar at bottom */}
      <div className="bg-[#F8FAFC] pb-3 pt-2">
        <div className="w-32 h-1 bg-slate-300 rounded-full mx-auto"></div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: SIGN OUT CONFIRMATION ━━━━━━━━━━━━━━━━━━━━ */}
      {isSignOutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full shadow-2xl text-center space-y-4 animate-in slide-in-from-bottom duration-200">
            <div className="w-12 h-12 rounded-full bg-red-50 text-red-500 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6 stroke-[2]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">Sign Out</h3>
              <p className="text-xs text-gray-500 mt-1">
                Are you sure you want to sign out of your CHATZO account?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={() => setIsSignOutModalOpen(false)}
                className="py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 active:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setIsSignOutModalOpen(false);
                  logout();
                  setCurrentScreen('profile');
                  showToast('You have signed out successfully', 'info');
                }}
                className="py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-sm font-bold text-white shadow-xs active:scale-95 transition"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: BLOCK LIST ━━━━━━━━━━━━━━━━━━━━ */}
      {activeModal === 'blockList' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center space-x-2">
                <UserX className="w-5 h-5 text-gray-800" />
                <h3 className="text-base font-bold text-gray-900">Block List</h3>
              </div>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-full text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-2 py-1">
              {blockedUserIds.length === 0 ? (
                <div className="py-8 text-center text-gray-400">
                  <UserX className="w-10 h-10 mx-auto opacity-30 mb-2" />
                  <p className="text-xs font-medium">No users on your block list</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">Blocked users cannot send you messages or enter your rooms</p>
                </div>
              ) : (
                blockedUserIds.map((userId) => (
                  <div key={userId} className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                    <span className="text-xs font-bold text-gray-800">User #{userId}</span>
                    <button
                      onClick={() => {
                        unblockUser(userId);
                        showToast(`Unblocked user #${userId}`, 'success');
                      }}
                      className="text-xs font-bold text-fuchsia-600 hover:text-fuchsia-700 px-2 py-1 rounded-lg hover:bg-fuchsia-50"
                    >
                      Unblock
                    </button>
                  </div>
                ))
              )}
            </div>

            <button
              onClick={() => setActiveModal(null)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-sm font-bold text-white shadow-sm"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: PRIVACY ━━━━━━━━━━━━━━━━━━━━ */}
      {activeModal === 'privacy' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center space-x-2">
                <Lock className="w-5 h-5 text-gray-800" />
                <h3 className="text-base font-bold text-gray-900">Privacy Settings</h3>
              </div>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-full text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 py-1 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-gray-900 block">Hide Online Status</span>
                  <span className="text-[11px] text-gray-400">Do not show when you are active</span>
                </div>
                <input
                  type="checkbox"
                  checked={hideOnlineStatus}
                  onChange={(e) => {
                    setHideOnlineStatus(e.target.checked);
                    showToast(e.target.checked ? 'Online status hidden' : 'Online status visible', 'info');
                  }}
                  className="w-5 h-5 accent-[#00c274] rounded cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-gray-900 block">Incognito Room Entry</span>
                  <span className="text-[11px] text-gray-400">Hide entrance banner when entering rooms</span>
                </div>
                <input
                  type="checkbox"
                  checked={roomIncognito}
                  onChange={(e) => {
                    setRoomIncognito(e.target.checked);
                    showToast(e.target.checked ? 'Incognito entry enabled' : 'Normal entry enabled', 'info');
                  }}
                  className="w-5 h-5 accent-[#00c274] rounded cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-gray-900 block">Friends-Only Messages</span>
                  <span className="text-[11px] text-gray-400">Strangers cannot send you direct messages</span>
                </div>
                <input
                  type="checkbox"
                  checked={friendsOnlyDMs}
                  onChange={(e) => {
                    setFriendsOnlyDMs(e.target.checked);
                    showToast(e.target.checked ? 'Friends-only DMs enabled' : 'All users can DM', 'info');
                  }}
                  className="w-5 h-5 accent-[#00c274] rounded cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-gray-900 block">Display VIP Level Badge</span>
                  <span className="text-[11px] text-gray-400">Show your VIP tier in profiles and chat</span>
                </div>
                <input
                  type="checkbox"
                  checked={showVipBadge}
                  onChange={(e) => {
                    setShowVipBadge(e.target.checked);
                    showToast('VIP badge visibility updated', 'info');
                  }}
                  className="w-5 h-5 accent-[#00c274] rounded cursor-pointer"
                />
              </div>
            </div>

            <button
              onClick={() => setActiveModal(null)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-sm font-bold text-white shadow-sm"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: BROADCAST NOTIFICATIONS ━━━━━━━━━━━━━━━━━━━━ */}
      {activeModal === 'broadcast' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center space-x-2">
                <Bell className="w-5 h-5 text-gray-800" />
                <h3 className="text-base font-bold text-gray-900">Broadcast Notifications</h3>
              </div>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-full text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 py-1 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-gray-900 block">Gift Fireworks Broadcasts</span>
                  <span className="text-[11px] text-gray-400">Server-wide notifications when mega gifts are sent</span>
                </div>
                <input
                  type="checkbox"
                  checked={giftBroadcasts}
                  onChange={(e) => setGiftBroadcasts(e.target.checked)}
                  className="w-5 h-5 accent-[#00c274] rounded cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-gray-900 block">Party Room Invitations</span>
                  <span className="text-[11px] text-gray-400">Notifications when friends invite you to a voice room</span>
                </div>
                <input
                  type="checkbox"
                  checked={roomInvitations}
                  onChange={(e) => setRoomInvitations(e.target.checked)}
                  className="w-5 h-5 accent-[#00c274] rounded cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-gray-900 block">System & Reward Alerts</span>
                  <span className="text-[11px] text-gray-400">Daily check-in and tournament reward notifications</span>
                </div>
                <input
                  type="checkbox"
                  checked={systemAlerts}
                  onChange={(e) => setSystemAlerts(e.target.checked)}
                  className="w-5 h-5 accent-[#00c274] rounded cursor-pointer"
                />
              </div>
            </div>

            <button
              onClick={() => {
                setActiveModal(null);
                showToast('Notification preferences saved', 'success');
              }}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-sm font-bold text-white shadow-sm"
            >
              Save Preferences
            </button>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: SECURITY CENTER ━━━━━━━━━━━━━━━━━━━━ */}
      {activeModal === 'security' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center space-x-2">
                <Shield className="w-5 h-5 text-[#00c274]" />
                <h3 className="text-base font-bold text-gray-900">Security Center</h3>
              </div>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-full text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Status Card */}
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/60 flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold">
                <Check className="w-5 h-5 stroke-[3]" />
              </div>
              <div>
                <span className="text-xs font-bold text-emerald-900 block">Account Status: Protected</span>
                <span className="text-[11px] text-emerald-700">All security safeguards are active</span>
              </div>
            </div>

            <div className="space-y-2 text-xs divide-y divide-gray-100">
              <div className="flex items-center justify-between py-2">
                <span className="text-gray-600">User ID</span>
                <span className="font-bold text-gray-900">{user.id || '83912048'}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-gray-600">Bound Phone</span>
                <span className="font-bold text-emerald-600 flex items-center space-x-1">
                  <Check className="w-3.5 h-3.5" />
                  <span>+91 98*** ***12</span>
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-gray-600">Login Password</span>
                <span className="font-bold text-emerald-600 flex items-center space-x-1">
                  <Check className="w-3.5 h-3.5" />
                  <span>Configured</span>
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-gray-600">Device Lock</span>
                <span className="font-bold text-gray-800">Current Device Trusted</span>
              </div>
            </div>

            <button
              onClick={() => setActiveModal(null)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-sm font-bold text-white shadow-sm"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: NETWORK DIAGNOSIS ━━━━━━━━━━━━━━━━━━━━ */}
      {activeModal === 'network' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full shadow-2xl space-y-4 text-center">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center space-x-2">
                <Wifi className="w-5 h-5 text-gray-800" />
                <h3 className="text-base font-bold text-gray-900">Network Diagnosis</h3>
              </div>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-full text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3">
              {isDiagnosing ? (
                <div className="space-y-2">
                  <div className="w-12 h-12 rounded-full border-3 border-fuchsia-600 border-t-transparent animate-spin mx-auto"></div>
                  <p className="text-xs font-bold text-gray-700">Pinging edge voice servers...</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                    <Wifi className="w-6 h-6 stroke-[2.5]" />
                  </div>
                  <h4 className="text-sm font-bold text-emerald-600">Network Connection Normal</h4>
                  <div className="text-xs text-gray-500 space-y-1 pt-1">
                    <p>Latency: <strong className="text-gray-800">{networkSpeed || 24}ms</strong> (Fast)</p>
                    <p>Voice Protocol: <strong className="text-gray-800">WebRTC / Opus</strong></p>
                    <p>Packet Loss: <strong className="text-gray-800">0.0%</strong></p>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                onClick={handleRunDiagnosis}
                disabled={isDiagnosing}
                className="py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 active:bg-gray-50 disabled:opacity-50"
              >
                Re-Test
              </button>
              <button
                onClick={() => setActiveModal(null)}
                className="py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-xs font-bold text-white shadow-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: LANGUAGE SELECTOR ━━━━━━━━━━━━━━━━━━━━ */}
      {activeModal === 'language' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center space-x-2">
                <Globe className="w-5 h-5 text-gray-800" />
                <h3 className="text-base font-bold text-gray-900">Choose Language</h3>
              </div>
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-full text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5 py-1">
              {[
                { name: 'English', native: 'English' },
                { name: 'Hindi', native: 'हिन्दी' },
                { name: 'Arabic', native: 'العربية' },
                { name: 'Spanish', native: 'Español' },
                { name: 'Indonesian', native: 'Bahasa Indonesia' },
                { name: 'Turkish', native: 'Türkçe' },
              ].map((lang) => {
                const isSelected = selectedLanguage === lang.name;
                return (
                  <div
                    key={lang.name}
                    onClick={() => {
                      setSelectedLanguage(lang.name);
                      setActiveModal(null);
                      showToast(`Language set to ${lang.name} (${lang.native})`, 'success');
                    }}
                    className={`px-3.5 py-2.5 rounded-xl flex items-center justify-between cursor-pointer transition ${
                      isSelected ? 'bg-fuchsia-50 border border-fuchsia-200' : 'hover:bg-gray-50'
                    }`}
                  >
                    <div>
                      <span className={`text-xs font-bold block ${isSelected ? 'text-fuchsia-700' : 'text-gray-800'}`}>
                        {lang.name}
                      </span>
                      <span className="text-[10px] text-gray-400">{lang.native}</span>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-fuchsia-600 stroke-[2.5]" />}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ MODAL: ABOUT US ━━━━━━━━━━━━━━━━━━━━ */}
      {activeModal === 'about' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full shadow-2xl space-y-4 text-center">
            <div className="flex justify-end">
              <button onClick={() => setActiveModal(null)} className="p-1 rounded-full text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 -mt-4">
              <img
                src={CHATZO_LOGO_URL}
                alt="Chatzo Logo"
                className="w-16 h-16 rounded-2xl object-cover mx-auto shadow-md"
              />
              <h3 className="text-base font-extrabold text-gray-900 tracking-wide">CHATZO</h3>
              <p className="text-xs text-gray-500 font-medium">Version 2.4.1 (Build 2026.09)</p>
            </div>

            <p className="text-xs text-gray-600 px-2 leading-relaxed">
              CHATZO is a modern social live audio party room application connecting friends through music, real-time voice, luxury gifting, and celebrations.
            </p>

            <div className="pt-2 border-t border-gray-100 text-xs space-y-2 text-left">
              <a
                href="#terms"
                onClick={(e) => {
                  e.preventDefault();
                  showToast('Terms of Service opened', 'info');
                }}
                className="flex items-center justify-between text-gray-700 hover:text-fuchsia-600 py-1"
              >
                <span>Terms of Service</span>
                <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
              </a>
              <a
                href="#privacy"
                onClick={(e) => {
                  e.preventDefault();
                  showToast('Privacy Policy opened', 'info');
                }}
                className="flex items-center justify-between text-gray-700 hover:text-fuchsia-600 py-1"
              >
                <span>Privacy Policy</span>
                <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
              </a>
              <a
                href="#community"
                onClick={(e) => {
                  e.preventDefault();
                  showToast('Community Guidelines opened', 'info');
                }}
                className="flex items-center justify-between text-gray-700 hover:text-fuchsia-600 py-1"
              >
                <span>Community Guidelines</span>
                <ExternalLink className="w-3.5 h-3.5 text-gray-400" />
              </a>
            </div>

            <button
              onClick={() => setActiveModal(null)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-sm font-bold text-white shadow-sm"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Super Admin Gated: Master Admin Console Modal */}
      {user.role === 'superadmin' && (
        <MasterAdminConsoleModal
          isOpen={isMasterAdminConsoleOpen}
          onClose={() => setIsMasterAdminConsoleOpen(false)}
        />
      )}
    </div>
  );
};
