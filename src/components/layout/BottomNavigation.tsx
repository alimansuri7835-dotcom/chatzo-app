import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Home, Mic2, Plus, MessageCircle, User as UserIcon, Radio, Sparkles } from 'lucide-react';
import { MainNavigationTab } from '../../types';
import { soundEngine } from '../../utils/soundEffects';

export const BottomNavigation: React.FC = () => {
  const {
    mainTab,
    setMainTab,
    isBottomNavVisible,
    totalUnreadCount,
    unseenFollowersCount,
    isCreateRoomOpen,
    setIsCreateRoomOpen,
    user,
    viewingUser,
    rooms,
    enterRoom,
    showToast,
    currentScreen,
    portalMode,
  } = useApp();

  const [isMasterAdminConsoleOpen, setIsMasterAdminConsoleOpen] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.body.dataset.masterAdminConsoleOpen === 'true'
  );

  useEffect(() => {
    const syncState = (e?: Event) => {
      const customEvt = e as CustomEvent<{ isOpen?: boolean }> | undefined;
      if (customEvt?.detail && typeof customEvt.detail.isOpen === 'boolean') {
        setIsMasterAdminConsoleOpen(customEvt.detail.isOpen);
      } else if (typeof document !== 'undefined') {
        setIsMasterAdminConsoleOpen(document.body.dataset.masterAdminConsoleOpen === 'true');
      }
    };
    syncState();
    window.addEventListener('chatzo-master-admin-console-toggle', syncState);
    return () => {
      window.removeEventListener('chatzo-master-admin-console-toggle', syncState);
    };
  }, []);

  const isViewingOtherProfile =
    currentScreen === 'profile' && Boolean(viewingUser && viewingUser.id !== user.id);

  if (
    !isBottomNavVisible ||
    isMasterAdminConsoleOpen ||
    isCreateRoomOpen ||
    portalMode === 'admin' ||
    isViewingOtherProfile ||
    currentScreen === 'room' ||
    currentScreen === 'party-room' ||
    currentScreen === 'profile-detail' ||
    currentScreen === 'relationships' ||
    currentScreen === 'settings' ||
    currentScreen === 'bag' ||
    currentScreen === 'store' ||
    currentScreen === 'referral-team' ||
    currentScreen === 'admin-gift-management'
  )
    return null;

  // Check if current user is an existing room owner
  const ownRoom = rooms.find(
    (r) => r.host.id === user.id || r.host.username === user.username
  );

  const handleCreateButtonClick = () => {
    soundEngine.playClick();
    if (ownRoom) {
      // Existing user: direct enter own chatroom
      enterRoom(ownRoom);
      showToast(`Entering your Chatroom: "${ownRoom.title}" 🎙️✨`, 'success');
    } else {
      // New user: create a chatroom
      setIsCreateRoomOpen(true);
    }
  };

  const handleTabClick = (tab: MainNavigationTab) => {
    if (tab === 'create') {
      handleCreateButtonClick();
    } else {
      setMainTab(tab);
    }
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 pointer-events-auto">
      <div className="max-w-md mx-auto px-4 pb-3 pt-1">
        <div className="relative bg-gradient-to-r from-[#F5F3FF]/92 via-white/92 to-[#EEF2FF]/92 backdrop-blur-2xl border border-indigo-200/75 border-t-indigo-200/95 rounded-3xl px-3 py-2 shadow-[0_-4px_24px_rgba(99,102,241,0.12),0_6px_20px_rgba(15,23,42,0.08)] flex items-center justify-between">
          {/* Home Tab */}
          <button
            onClick={() => handleTabClick('home')}
            className={`relative flex flex-col items-center justify-center flex-1 py-1 rounded-2xl transition-all cursor-pointer ${
              mainTab === 'home'
                ? 'text-indigo-600 font-bold scale-105'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <div className="relative">
              <Home className={`w-5 h-5 transition-transform ${mainTab === 'home' ? 'stroke-[2.5] drop-shadow-[0_0_8px_rgba(99,102,241,0.45)]' : ''}`} />
            </div>
            <span className="text-[10px] mt-1 tracking-tight">Home</span>
            {mainTab === 'home' && (
              <span className="mt-0.5 w-5 h-1 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] shadow-[0_0_10px_rgba(99,102,241,0.7)]" />
            )}
          </button>

          {/* Central Floating Create / My Room Button */}
          <div className="relative -top-5 flex-1 flex justify-center">
            <button
              onClick={() => handleTabClick('create')}
              className={`group relative w-13 h-13 rounded-full p-[2px] active:scale-95 transition-transform duration-150 cursor-pointer ${
                ownRoom
                  ? 'bg-gradient-to-tr from-[#10B981] to-[#6366F1] shadow-[0_6px_20px_rgba(16,185,129,0.35)]'
                  : 'bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] shadow-[0_6px_20px_rgba(99,102,241,0.35)]'
              }`}
              title={ownRoom ? `Directly Enter Your Chatroom: "${ownRoom.title}"` : 'Create Your Chatroom'}
            >
              <div
                className={`w-full h-full rounded-full flex items-center justify-center transition-colors ${
                  ownRoom
                    ? 'bg-white group-hover:bg-emerald-50'
                    : 'bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] group-hover:brightness-105'
                }`}
              >
                {ownRoom ? (
                  <div className="relative flex items-center justify-center">
                    <Mic2 className="w-6 h-6 text-[#10B981] group-hover:scale-110 transition-transform duration-200" />
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#10B981] animate-ping" />
                  </div>
                ) : (
                  <Plus className="w-6 h-6 text-white group-hover:rotate-90 transition-transform duration-200" />
                )}
              </div>
              <span
                className={`absolute -bottom-4 left-1/2 -translate-x-1/2 text-[9px] font-bold whitespace-nowrap flex items-center gap-1 ${
                  ownRoom ? 'text-emerald-600' : 'text-indigo-600'
                }`}
              >
                {ownRoom ? (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                    <span>My Room</span>
                  </>
                ) : (
                  <span>Create</span>
                )}
              </span>
            </button>
          </div>

          {/* Inbox Tab */}
          <button
            onClick={() => handleTabClick('inbox')}
            className={`relative flex flex-col items-center justify-center flex-1 py-1 rounded-2xl transition-all cursor-pointer ${
              mainTab === 'inbox'
                ? 'text-indigo-600 font-bold scale-105'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <div className="relative">
              <MessageCircle className={`w-5 h-5 transition-transform ${mainTab === 'inbox' ? 'stroke-[2.5] drop-shadow-[0_0_8px_rgba(99,102,241,0.45)]' : ''}`} />
              {totalUnreadCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] bg-rose-500 text-white text-[9px] font-black rounded-full flex items-center justify-center px-1 border border-white shadow-sm animate-in zoom-in-75">
                  {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
                </span>
              )}
            </div>
            <span className="text-[10px] mt-1 tracking-tight">Inbox</span>
            {mainTab === 'inbox' && (
              <span className="mt-0.5 w-5 h-1 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] shadow-[0_0_10px_rgba(99,102,241,0.7)]" />
            )}
          </button>

          {/* Me/Profile Tab */}
          <button
            onClick={() => handleTabClick('profile')}
            className={`relative flex flex-col items-center justify-center flex-1 py-1 rounded-2xl transition-all cursor-pointer ${
              mainTab === 'profile'
                ? 'text-indigo-700 font-extrabold scale-105 bg-indigo-100/55 shadow-[0_0_16px_rgba(99,102,241,0.2)]'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <div className="relative">
              <div
                className={`w-5.5 h-5.5 rounded-full p-[1.5px] transition-all ${
                  mainTab === 'profile'
                    ? 'bg-gradient-to-br from-[#6366F1] via-[#8B5CF6] to-cyan-400 ring-2 ring-indigo-400/40 shadow-[0_0_12px_rgba(99,102,241,0.55)]'
                    : 'bg-slate-200'
                }`}
              >
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-full h-full rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              {unseenFollowersCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] bg-rose-500 text-white text-[9px] font-black rounded-full flex items-center justify-center px-1 border border-white shadow-sm animate-in zoom-in-75">
                  {unseenFollowersCount > 99 ? '99+' : unseenFollowersCount}
                </span>
              )}
            </div>
            <span className="text-[10px] mt-1 tracking-tight">Me</span>
            {mainTab === 'profile' && (
              <span className="mt-0.5 w-6 h-1 rounded-full bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-cyan-400 shadow-[0_0_12px_rgba(99,102,241,0.85)]" />
            )}
          </button>
        </div>
      </div>
    </nav>
  );
};
