import React from 'react';
import { useApp } from '../../context/AppContext';
import { Trophy, Search, Gem, Target, ShoppingBag, Smartphone } from 'lucide-react';
import { VipAvatarBadge, getVipAvatarRing } from '../common/VipAvatarBadge';
import { soundEngine } from '../../utils/soundEffects';
import { CHATZO_LOGO_URL } from '../../utils/freshPlaceholders';

interface TopHeaderProps {
  onSearchClick?: () => void;
  showSearchInput?: boolean;
  searchQuery?: string;
  setSearchQuery?: (q: string) => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  onSearchClick,
  showSearchInput,
  searchQuery,
  setSearchQuery,
}) => {
  const {
    user,
    setCurrentScreen,
    openUserProfile,
    totalUnreadCount,
    setIsDailyMissionsOpen,
    unclaimedMissionsCount,
    setIsInstallApkOpen,
    setIsAuthModalOpen,
  } = useApp();

  return (
    <header className="sticky top-0 z-40 bg-gradient-to-r from-[#EEF2FF]/95 via-[#F5F3FF]/95 to-[#ECFEFF]/95 backdrop-blur-xl border-b border-[#E2E8F0] px-3.5 py-2.5 shadow-[0_4px_20px_rgba(15,23,42,0.04)] transition-all">
      <div className="max-w-md mx-auto flex items-center justify-between gap-2">
        {/* Brand & Logo */}
        <div className="flex items-center space-x-2">
          <div className="relative">
            <img
              src={CHATZO_LOGO_URL}
              alt="Chatzo"
              className="w-8 h-8 rounded-xl object-cover shadow-[0_4px_12px_rgba(99,102,241,0.28)] border border-indigo-200"
            />
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 border border-white"></span>
            </span>
          </div>
          <div>
            <div className="flex items-center space-x-1">
              <span className="font-extrabold text-base tracking-wider bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] bg-clip-text text-transparent font-['Space_Grotesk']">
                CHATZO
              </span>
              <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">
                LIVE
              </span>
            </div>
          </div>
        </div>

        {/* Currency & Tournament & Profile Quick Access */}
        <div className="flex items-center space-x-1.5">
          {/* Diamonds Pill */}
          <button
            onClick={() => setCurrentScreen('wallet')}
            className="flex items-center space-x-1 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-2.5 py-1 rounded-full transition active:scale-95 shadow-2xs cursor-pointer"
            title="Diamond Wallet"
          >
            <Gem className="w-3.5 h-3.5 text-sky-500" />
            <span className="text-[11px] font-bold text-sky-800 tabular-nums">
              {(user.diamonds || 0) >= 1000
                ? `${((user.diamonds || 0) / 1000).toFixed(1)}k`
                : user.diamonds || 0}
            </span>
          </button>

          {/* Daily Missions Trigger */}
          <button
            id="btn-header-daily-missions"
            onClick={() => setIsDailyMissionsOpen(true)}
            className="relative p-1.5 rounded-full bg-white hover:bg-indigo-50 border border-[#E2E8F0] text-indigo-600 transition active:scale-95 cursor-pointer shadow-2xs"
            title="Daily Missions & Retention Tasks"
          >
            <Target className="w-4 h-4 text-indigo-600" />
            {unclaimedMissionsCount > 0 ? (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#F59E0B] text-white text-[9px] font-black flex items-center justify-center shadow-sm animate-bounce">
                {unclaimedMissionsCount}
              </span>
            ) : (
              <span className="absolute top-0 right-0 w-2 h-2 rounded-full bg-indigo-500 border border-white"></span>
            )}
          </button>

          {/* Monthly Tournament Trophy Shortcut */}
          <button
            onClick={() => setCurrentScreen('tournament')}
            className="relative p-1.5 rounded-full bg-white hover:bg-amber-50 border border-[#E2E8F0] text-[#F59E0B] transition active:scale-95 shadow-2xs cursor-pointer"
            title="Monthly State Tournament (₹60,000 Prize Pool)"
          >
            <Trophy className="w-4 h-4 text-[#F59E0B]" />
            <span className="absolute -top-1 -right-1 text-[8px] bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-bold px-1 rounded-full shadow-xs">
              ₹60K
            </span>
          </button>

          {/* Store / Luxury Mall Shortcut */}
          <button
            id="btn-header-store"
            onClick={() => {
              soundEngine.playClick();
              setCurrentScreen('store');
            }}
            className="relative p-1.5 rounded-full bg-white hover:bg-violet-50 border border-[#E2E8F0] text-violet-600 transition active:scale-95 cursor-pointer shadow-2xs"
            title="Chatzo Store (Frames, Rides, Effects)"
          >
            <ShoppingBag className="w-4 h-4 text-violet-600" />
            <span className="absolute -top-1 -right-1 text-[7px] bg-[#F59E0B] text-white font-black px-1 rounded-full shadow-xs">
              HOT
            </span>
          </button>

          {/* Search trigger to find friends by username */}
          <button
            onClick={() => {
              if (onSearchClick) {
                onSearchClick();
              } else {
                const el = document.querySelector('input[placeholder*="username"]') as HTMLInputElement;
                if (el) {
                  el.focus();
                  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }
            }}
            className="p-1.5 rounded-full bg-white hover:bg-slate-100 border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition active:scale-95 cursor-pointer shadow-2xs"
            title="Search friends by username"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Install Android APK Button */}
          <button
            onClick={() => {
              soundEngine.playClick();
              setIsInstallApkOpen(true);
            }}
            className="flex items-center space-x-1 px-2 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[10px] font-black transition active:scale-95 shadow-2xs cursor-pointer"
            title="Install Chatzo Android App (APK)"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#10B981]" />
            <span className="hidden sm:inline">APK</span>
          </button>

          {/* User Profile Avatar with VIP badge */}
          <button
            onClick={() => openUserProfile(user)}
            className="relative transition active:scale-95 pl-0.5 cursor-pointer"
            title="My Profile"
          >
            <div className={`w-7 h-7 rounded-full ring-2 ring-white shadow-sm ${getVipAvatarRing(user.vipTier)}`}>
              <img
                src={user.avatar}
                alt={user.name}
                className="w-full h-full object-cover rounded-full"
                referrerPolicy="no-referrer"
              />
            </div>
            {user.vipTier && user.vipTier !== 'none' && (
              <VipAvatarBadge
                vipTier={user.vipTier}
                vipLevel={user.vipLevel}
                size="xs"
                position="bottom-right"
                showText={false}
              />
            )}
          </button>
        </div>
      </div>

      {/* Expanded Search Bar */}
      {showSearchInput && setSearchQuery && (
        <div className="max-w-md mx-auto mt-2 pt-1">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 absolute left-3 text-[#64748B]" />
            <input
              type="text"
              value={searchQuery || ''}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search party rooms, IDs, or creators..."
              className="w-full pl-9 pr-8 py-1.5 bg-white text-xs text-[#0F172A] placeholder-[#64748B] rounded-xl border border-[#E2E8F0] focus:outline-none focus:border-indigo-500 shadow-2xs transition"
              autoFocus
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 text-xs text-[#64748B] hover:text-[#0F172A]"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
