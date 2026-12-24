import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { CHATZO_LOGO_URL } from './utils/freshPlaceholders';
import { TopHeader } from './components/layout/TopHeader';
import { BottomNavigation } from './components/layout/BottomNavigation';
import { HomeScreen } from './components/home/HomeScreen';
import { PartyRoom } from './components/room/PartyRoom';
import { ProfileScreen } from './components/profile/ProfileScreen';
import { ProfileDetailScreen } from './components/profile/ProfileDetailScreen';
import { WalletScreen } from './components/wallet/WalletScreen';
import { InboxScreen } from './components/inbox/InboxScreen';
import { TournamentScreen } from './components/tournament/TournamentScreen';
import { RelationshipsScreen } from './components/social/RelationshipsScreen';
import { SettingsScreen } from './components/settings/SettingsScreen';
import { GiftGalleryScreen } from './components/profile/GiftGalleryScreen';
import { FloBagScreen } from './components/profile/FloBagScreen';
import { StoreScreen } from './components/store/StoreScreen';
import { LoginScreen } from './components/auth/LoginScreen';
import { AuthModal } from './components/auth/AuthModal';
import { Toast } from './components/common/Toast';
import { LevelUpCelebration } from './components/common/LevelUpCelebration';
import { DailyMissionsModal } from './components/missions/DailyMissionsModal';
import { GiftAnimationOverlay } from './components/room/GiftAnimationOverlay';
import { CinematicGiftOverlay } from './components/room/cinematic/CinematicGiftOverlay';
import { RocketLaunchOverlay } from './components/room/RocketLaunchOverlay';
import { RocketGlobalBroadcast } from './components/room/RocketGlobalBroadcast';
import { RocketLauncherModal } from './components/room/RocketLauncherModal';
import { RocketStoryboardModal } from './components/rocket/RocketStoryboardModal';
import { LuckyBagGlobalBroadcast } from './components/room/LuckyBagGlobalBroadcast';
import { LuckyBagModal } from './components/room/LuckyBagModal';
import { CreateRoomModal } from './components/room/CreateRoomModal';
import { RoomPasswordUnlockModal } from './components/room/RoomPasswordUnlockModal';
import { ActiveRoomMiniBar } from './components/layout/ActiveRoomMiniBar';
import { AdminGiftManagementScreen } from './components/admin/AdminGiftManagementScreen';
import { GlobalGiftBroadcast } from './components/room/GlobalGiftBroadcast';
import { GlobalGiftTicker } from './components/room/GlobalGiftTicker';
import { GlobalChestBroadcastBanner } from './components/room/GlobalChestBroadcastBanner';
import { GlobalRelationshipCelebrationOverlay } from './components/room/GlobalRelationshipCelebrationOverlay';
import { VipGlobalBroadcast } from './components/room/VipGlobalBroadcast';
import { AppPortalHeader } from './components/layout/AppPortalHeader';
import { UserVsAdminGuideModal } from './components/admin/UserVsAdminGuideModal';
import { VipLevelUpCelebrationModal } from './components/common/VipLevelUpCelebrationModal';
import { VipPrivilegeCenterModal } from './components/wallet/VipPrivilegeCenterModal';
import { getUserTotalRechargeDiamonds } from './utils/vipHelper';
import { InstallApkModal } from './components/common/InstallApkModal';
import { ProfileOnboardingModal } from './components/profile/ProfileOnboardingModal';
import { VoiceTestModal } from './components/room/VoiceTestModal';
import { PWAInstallButton, OfflineIndicator, PWAUpdateBanner } from './components/common/PWAInstallButton';
import { usePWAInstall } from './hooks/usePWAInstall';
import { purgeBrowserCaches } from './utils/pwaUpdater';
import { BROADCAST_CATEGORY_META } from './services/officialBroadcastService';
import { HostReferralDashboardScreen } from './components/referral/HostReferralDashboardScreen';
import { JoinHostTeamModal } from './components/referral/JoinHostTeamModal';
import { isFirestoreFatalAssertionError } from './lib/firebase';
import {
  preloadChatzoAssets,
  CRAZY_ZOO_SYMBOL_ASSETS,
  CHATZO_ROOM_BANNER_ASSETS,
} from './utils/chatzoStabilityGuard';
import { Radio, Music, Play, Pause, X, ChevronUp, Megaphone, Crown } from 'lucide-react';

const AppContent: React.FC = () => {
  const {
    isAuthenticated,
    isAuthLoading,
    portalMode,
    setPortalMode,
    isModeGuideOpen,
    setIsModeGuideOpen,
    vipLevelUpData,
    dismissVipLevelUp,
    isVipPrivilegeCenterOpen,
    setIsVipPrivilegeCenterOpen,
    user,
    currentScreen,
    setCurrentScreen,
    isBottomNavVisible,
    activeRoom,
    isRoomMinimized,
    rooms,
    enterRoom,
    leaveRoom,
    isMusicPlaying,
    currentTrack,
    toggleMusic,
    isDailyMissionsOpen,
    setIsDailyMissionsOpen,
    isRocketModalOpen,
    setIsRocketModalOpen,
    isLuckyBagModalOpen,
    setIsLuckyBagModalOpen,
    isCreateRoomOpen,
    setIsCreateRoomOpen,
    activeGlobalGiftBroadcast,
    dismissGlobalGiftBroadcast,
    activeGlobalChestBroadcast,
    dismissGlobalChestBroadcast,
    activeGlobalRelationshipCelebration,
    dismissGlobalRelationshipCelebration,
    enterRoomFromChestBroadcast,
    activeVipAnnouncement,
    dismissVipAnnouncement,
    isInstallApkOpen,
    setIsInstallApkOpen,
    isProfileOnboardingOpen,
    setIsProfileOnboardingOpen,
    isVoiceTestOpen,
    setIsVoiceTestOpen,
    activeOfficialBanner,
    dismissOfficialBanner,
    markOfficialBroadcastsAsRead,
    pendingTeamInvites,
    isJoinTeamModalOpen,
    joinTeamModalInitialRef,
    isFirstLoginRefPrompt,
    openJoinTeamModal,
    closeJoinTeamModal,
    updateUser,
    pendingLockedRoom,
    setPendingLockedRoom,
    showToast,
  } = useApp();
  const { isInstalled: isInstalledApp } = usePWAInstall();

  // Gating: Wait for initial Firebase Google session check, otherwise show LoginScreen
  if (!isAuthenticated) {
    if (isAuthLoading) {
      return (
        <div className="min-h-[100dvh] bg-[#F8FAFC] text-[#0F172A] flex flex-col items-center justify-center font-sans antialiased gap-3">
          <Toast />
          <img
            src={CHATZO_LOGO_URL}
            alt="Chatzo"
            className="w-16 h-16 rounded-2xl object-cover shadow-[0_6px_20px_rgba(99,102,241,0.28)]"
          />
          <div className="w-8 h-8 rounded-full border-3 border-indigo-200 border-t-indigo-600 animate-spin" />
          <span className="text-xs font-semibold text-[#64748B]">Checking Google session...</span>
        </div>
      );
    }
    return (
      <div className="min-h-[100dvh] bg-[#F8FAFC] text-[#0F172A] flex flex-col font-sans antialiased">
        <Toast />
        <PWAUpdateBanner />
        <OfflineIndicator />
        {!isInstalledApp && <PWAInstallButton className="pt-3 px-4" />}
        <LoginScreen />
      </div>
    );
  }

  const isUserInActiveChatroom = Boolean(
    activeRoom &&
      !isRoomMinimized &&
      portalMode === 'user' &&
      (currentScreen === 'room' || currentScreen === 'party-room')
  );

  return (
    <div
      className={`min-h-[100dvh] ${
        currentScreen === 'profile'
          ? 'bg-gradient-to-br from-[#EEF2FF] via-[#F4F1FF] to-[#E0F2FE] text-[#0F172A]'
          : currentScreen === 'relationships'
          ? 'bg-gradient-to-b from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] text-[#0F172A]'
          : 'bg-[#F8FAFC] text-[#0F172A]'
      } flex flex-col font-sans selection:bg-indigo-600 selection:text-white antialiased`}
    >
      {/* Persistent Global Toast, PWA Update Banner & Offline Connectivity Banner */}
      <Toast />
      <PWAUpdateBanner />
      <OfflineIndicator />

      {/* Live Official Chatzo Global Broadcast Banner (from Official Admin ID 78350001) */}
      {activeOfficialBanner && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[160] w-[calc(100%-24px)] max-w-md animate-in slide-in-from-top-3 duration-200">
          <div
            onClick={() => {
              markOfficialBroadcastsAsRead();
              dismissOfficialBanner();
              setCurrentScreen('inbox');
            }}
            className="p-3 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-2xl border border-white/25 flex items-start space-x-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 mt-0.5">
              <Megaphone className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="px-1.5 py-0.2 rounded bg-white/20 text-[8.5px] font-black uppercase tracking-wider">
                  Chatzo Official
                </span>
                <span className="text-[11px] font-black truncate">
                  {BROADCAST_CATEGORY_META[activeOfficialBanner.category]?.emoji || '📢'}{' '}
                  {activeOfficialBanner.title}
                </span>
              </div>
              <p className="text-[10.5px] text-white/95 mt-0.5 line-clamp-2 leading-snug">
                {activeOfficialBanner.message}
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                dismissOfficialBanner();
              }}
              aria-label="Dismiss announcement"
              className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/15 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Global Chatroom Flying Gift Ticker (URL-only Gift Studio global_and_room feed) */}
      <GlobalGiftTicker
        currentRoomId={activeRoom?.id || null}
        onOpenRoom={(roomId, roomName, record) => {
          if (!roomId) return;
          if (activeRoom && activeRoom.id !== roomId) {
            leaveRoom();
          }
          const target =
            rooms.find((r) => r.id === roomId) ||
            ({
              id: roomId,
              title: roomName || 'Chatzo Live',
              category: 'Party',
              host: {
                id: record.senderId || 'host',
                name: record.senderName || 'Host',
                username: 'host',
                avatar: record.senderAvatar || '',
                coins: 0,
                diamonds: 0,
                level: 1,
                badges: [],
              },
              onlineCount: 1,
              seatCapacity: 10,
              seats: [],
            } as any);
          if (target) {
            enterRoom(target);
          }
        }}
      />

      {/* Global Real-Time Gift, Chest & VIP Broadcast Announcement Banners (Strictly ONLY visible inside an active Chatroom) */}
      {isUserInActiveChatroom && (
        <>
          <GlobalGiftBroadcast
            announcement={activeGlobalGiftBroadcast}
            currentRoomId={activeRoom?.id || null}
            onDismiss={dismissGlobalGiftBroadcast}
            onJoinRoom={(roomId) => {
              if (!roomId) return;
              if (activeRoom && activeRoom.id !== roomId) {
                leaveRoom();
              }
              const target =
                rooms.find((r) => r.id === roomId) ||
                ({
                  id: roomId,
                  title: activeGlobalGiftBroadcast?.roomTitle || 'Chatzo Live',
                  category: 'Party',
                  host: {
                    id: activeGlobalGiftBroadcast?.senderId || 'host',
                    name: activeGlobalGiftBroadcast?.senderName || 'Host',
                    username: 'host',
                    avatar: activeGlobalGiftBroadcast?.senderAvatar || '',
                    coins: 0,
                    diamonds: 0,
                    level: 1,
                    badges: [],
                  },
                  onlineCount: 1,
                  seatCapacity: 10,
                  seats: [],
                } as any);
              if (target) {
                enterRoom(target);
              }
            }}
          />

          <GlobalChestBroadcastBanner
            broadcast={activeGlobalChestBroadcast}
            currentRoomId={activeRoom?.id || null}
            onEnterAndClaim={enterRoomFromChestBroadcast}
            onDismiss={dismissGlobalChestBroadcast}
            hasGiftBannerAbove={Boolean(
              activeGlobalGiftBroadcast &&
                (!activeRoom?.id ||
                  !activeGlobalGiftBroadcast.roomId ||
                  activeGlobalGiftBroadcast.roomId !== activeRoom.id)
            )}
          />

          <GlobalRelationshipCelebrationOverlay
            event={activeGlobalRelationshipCelebration}
            onDismiss={dismissGlobalRelationshipCelebration}
          />

          <VipGlobalBroadcast
            announcement={activeVipAnnouncement}
            onDismiss={dismissVipAnnouncement}
            onJoinRoom={(roomId) => {
              const target = rooms.find((r) => r.id === roomId);
              if (target) enterRoom(target);
            }}
          />
        </>
      )}

      {/* Celebratory Level-Up Animation, Progress Bar & Toast */}
      <LevelUpCelebration />

      {/* VIP Level-Up Celebration Modal (VIP 1 to 40) */}
      <VipLevelUpCelebrationModal
        data={vipLevelUpData}
        onClose={dismissVipLevelUp}
      />

      {/* Full 50-Level VIP Privilege Center Modal */}
      <VipPrivilegeCenterModal
        isOpen={isVipPrivilegeCenterOpen}
        onClose={() => setIsVipPrivilegeCenterOpen(false)}
        totalRechargeDiamonds={getUserTotalRechargeDiamonds(user)}
        userSpendInr={user.totalRechargeInr || user.totalVipSpendInr || 0}
        onRechargeClick={() => {
          setIsVipPrivilegeCenterOpen(false);
          setCurrentScreen('wallet');
        }}
      />

      {/* Daily Engagement Missions & Retention Modal */}
      <DailyMissionsModal
        isOpen={isDailyMissionsOpen}
        onClose={() => setIsDailyMissionsOpen(false)}
      />

      {/* Android APK Installation Modal (hidden when already installed as APK/PWA) */}
      {!isInstalledApp && (
        <InstallApkModal
          isOpen={isInstallApkOpen}
          onClose={() => setIsInstallApkOpen(false)}
        />
      )}

      {/* Post-Signup Profile Setup Modal (Profile Name, DOB & Gender) */}
      <ProfileOnboardingModal
        isOpen={isProfileOnboardingOpen}
        onClose={() => setIsProfileOnboardingOpen(false)}
      />

      {/* Live Broad Voice & Microphone Test Modal */}
      <VoiceTestModal
        isOpen={isVoiceTestOpen}
        onClose={() => setIsVoiceTestOpen(false)}
      />

      {/* Host & Official Team Join / Referral Invite Modal */}
      <JoinHostTeamModal
        isOpen={isJoinTeamModalOpen}
        onClose={closeJoinTeamModal}
        currentUser={user}
        initialReferralCode={joinTeamModalInitialRef}
        isFirstLoginPrompt={isFirstLoginRefPrompt}
        pendingInvites={pendingTeamInvites}
        onLinkedSuccess={(outcome) => {
          updateUser({
            referredBy: outcome.inviterUid,
            referredByUniqueId: outcome.inviterUniqueId,
            referredByName: outcome.inviterName,
            referredByRole: outcome.inviterRole,
            referredAtMs: outcome.referredAtMs,
          }).catch(() => {});
        }}
        showToast={showToast}
      />

      {/* Pending Direct Team Invite Top Prompt for Unlinked Users */}
      {portalMode === 'user' &&
        !user.referredBy &&
        pendingTeamInvites.length > 0 &&
        !isJoinTeamModalOpen &&
        !isProfileOnboardingOpen && (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[115] w-[calc(100%-24px)] max-w-md animate-in slide-in-from-bottom-3">
            <button
              type="button"
              onClick={() => openJoinTeamModal({ isFirstLoginPrompt: false })}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-[#24114A] via-[#2E165C] to-[#1D0E3D] border border-amber-400/55 text-white shadow-[0_12px_28px_rgba(12,5,32,0.45)] flex items-center justify-between gap-2.5 cursor-pointer text-left"
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                  <Crown className="w-4 h-4 stroke-[2.4]" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black text-amber-300 truncate">
                    Team Join Invite from {pendingTeamInvites[0].inviterName}
                  </div>
                  <div className="text-[10.5px] text-purple-100 truncate">
                    Tap to Accept or Decline ({pendingTeamInvites.length} pending)
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[10.5px] font-black shrink-0">
                Review
              </span>
            </button>
          </div>
        )}

      {/* Global Gifting, Rocket & Lucky Bag Overlays (Strictly ONLY visible inside an active Chatroom) */}
      {isUserInActiveChatroom && (
        <>
          <GiftAnimationOverlay />
          <CinematicGiftOverlay />
          <RocketLaunchOverlay />
          <RocketGlobalBroadcast />
          <LuckyBagGlobalBroadcast />
        </>
      )}

      {/* Rocket Launcher Control Center Modal */}
      <RocketLauncherModal
        isOpen={isRocketModalOpen}
        onClose={() => setIsRocketModalOpen(false)}
      />

      {/* Rocket Storyboard & 5 Tiers UI/UX Reference Modal */}
      <RocketStoryboardModal />

      {/* Lucky Bag Modal (Send & Claim Red Packet Coins) */}
      <LuckyBagModal
        isOpen={isLuckyBagModalOpen}
        onClose={() => setIsLuckyBagModalOpen(false)}
      />

      {/* Create Party Chatroom Modal */}
      <CreateRoomModal
        isOpen={isCreateRoomOpen}
        onClose={() => setIsCreateRoomOpen(false)}
      />

      {/* Locked Chatroom Password Unlock Modal */}
      {pendingLockedRoom && (
        <RoomPasswordUnlockModal
          isOpen={Boolean(pendingLockedRoom)}
          room={pendingLockedRoom}
          onSuccess={() => {
            const roomToEnter = pendingLockedRoom;
            setPendingLockedRoom(null);
            if (roomToEnter) {
              enterRoom(roomToEnter, true);
            }
          }}
          onCancel={() => setPendingLockedRoom(null)}
        />
      )}

      {/* Persistent Top Header: hidden once installed as Android APK / standalone PWA */}
      {!isInstalledApp && portalMode === 'user' && currentScreen === 'home' && (
        <>
          <TopHeader />
          <PWAInstallButton className="pt-2 px-3.5" />
        </>
      )}

      {/* Active Minimized Room Bar with Ambient Particles & Light Pulses */}
      <ActiveRoomMiniBar />

      {/* Background Floating Music Bar (Plays continuously while navigating) */}
      {isMusicPlaying && currentScreen !== 'room' && currentScreen !== 'party-room' && currentScreen !== 'profile' && currentScreen !== 'profile-detail' && currentScreen !== 'relationships' && (
        <div className={`fixed bottom-24 ${activeRoom ? 'left-3.5' : 'right-3.5'} z-40 animate-in fade-in`}>
          <div className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.12)]">
            <div className="w-6 h-6 rounded-full overflow-hidden animate-spin shrink-0 ring-1 ring-indigo-200" style={{ animationDuration: '6s' }}>
              <img
                src={currentTrack.cover}
                alt={currentTrack.title}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <span className="text-[10px] font-bold text-[#0F172A] max-w-[90px] truncate">
              {currentTrack.title}
            </span>
            <button
              onClick={toggleMusic}
              className="p-1 text-indigo-600 hover:text-indigo-800 cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Viewport Container */}
      <main
        className={`flex-1 w-full ${
          portalMode === 'admin' || currentScreen === 'admin-gift-management'
            ? 'max-w-6xl'
            : currentScreen === 'gift-gallery'
            ? 'max-w-4xl'
            : 'max-w-md'
        } mx-auto relative`}
      >
        {portalMode === 'admin' || currentScreen === 'admin-gift-management' ? (
          <AdminGiftManagementScreen />
        ) : (
          <>
            {activeRoom && (
              <div
                className={
                  !isRoomMinimized && (currentScreen === 'room' || currentScreen === 'party-room')
                    ? 'block w-full h-[100dvh] overflow-hidden'
                    : 'hidden'
                }
                aria-hidden={
                  isRoomMinimized || (currentScreen !== 'room' && currentScreen !== 'party-room')
                }
              >
                <PartyRoom />
              </div>
            )}
            {(isRoomMinimized || (currentScreen !== 'room' && currentScreen !== 'party-room')) && (
              <>
                {(currentScreen === 'home' || currentScreen === 'party') && <HomeScreen />}
                {(currentScreen === 'profile' || currentScreen === 'vip') && <ProfileScreen />}
                {currentScreen === 'profile-detail' && <ProfileDetailScreen />}
                {currentScreen === 'wallet' && <WalletScreen />}
                {currentScreen === 'relationships' && <RelationshipsScreen />}
                {currentScreen === 'inbox' && <InboxScreen />}
                {currentScreen === 'tournament' && <TournamentScreen />}
                {currentScreen === 'gift-gallery' && <GiftGalleryScreen />}
                {currentScreen === 'settings' && <SettingsScreen />}
                {currentScreen === 'bag' && <FloBagScreen />}
                {currentScreen === 'store' && <StoreScreen />}
                {currentScreen === 'referral-team' && <HostReferralDashboardScreen />}
              </>
            )}
          </>
        )}
      </main>

      {/* Persistent Bottom Navigation (Auto hides on Chatroom and Full-screen pages per prompt requirement) */}
      <BottomNavigation />
    </div>
  );
};

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: any) {
    const isFirestoreReset = isFirestoreFatalAssertionError(error);
    return {
      hasError: true,
      errorMessage: isFirestoreReset
        ? 'Your live connection was interrupted. Tap below to reconnect cleanly.'
        : error?.message || 'Unexpected application error',
    };
  }

  componentDidCatch(error: any, info: any) {
    console.error('[AppErrorBoundary] Caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center bg-[#F8FAFC] text-[#0F172A] p-6 text-center space-y-4">
          <img
            src={CHATZO_LOGO_URL}
            alt="Chatzo"
            className="w-16 h-16 rounded-2xl object-cover shadow-[0_6px_20px_rgba(99,102,241,0.28)]"
          />
          <h2 className="text-lg font-black text-[#0F172A]">Chatzo Recovered From an Error</h2>
          <p className="text-xs text-[#64748B] max-w-xs">{this.state.errorMessage}</p>
          <button
            type="button"
            onClick={() => {
              purgeBrowserCaches()
                .catch(() => {})
                .finally(() => {
                  try {
                    const nextUrl = new URL(window.location.href);
                    nextUrl.searchParams.set('_cb', String(Date.now()));
                    window.location.replace(nextUrl.toString());
                  } catch {
                    this.setState({ hasError: false, errorMessage: '' });
                  }
                });
            }}
            className="px-5 py-2.5 rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-xs font-black text-white shadow-[0_4px_20px_rgba(99,102,241,0.3)] cursor-pointer"
          >
            Reload Chatzo
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  React.useEffect(() => {
    void preloadChatzoAssets([
      ...CRAZY_ZOO_SYMBOL_ASSETS,
      ...CHATZO_ROOM_BANNER_ASSETS,
    ]);
  }, []);

  return (
    <AppErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </AppErrorBoundary>
  );
}
