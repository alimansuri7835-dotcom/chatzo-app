import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { User } from '../../types';
import { collection, doc, getDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { soundEngine } from '../../utils/soundEffects';
import { VipAvatarBadge, getVipAvatarRing } from '../common/VipAvatarBadge';
import { VipBadge } from '../common/VipBadge';
import { VipTierEmblem } from '../common/VipTierEmblem';
import { AvatarWithFrame, isUserSuperAdmin, getUserOfficialRoleFrame } from '../common/AvatarWithFrame';
import { resolveMonthlyTopFrame } from '../../config/monthlyTopFrames';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { useUserPresence } from '../../hooks/useUserPresence';
import { isSeatMatchingUser } from '../../utils/seatSyncHelper';
import {
  calculateVipProgress,
  getUserVipRechargeExp,
  getVipTierByLevel,
  getTodayDateKey,
  getEffectiveDailyCoinStats,
} from '../../utils/vipHelper';
import {
  Users,
  UserCheck,
  Heart,
  ChevronRight,
  MessageCircle,
  X,
  Shield,
  ArrowLeft,
  Loader2,
  Wallet,
  Crown,
  ShoppingBag,
  Sparkles,
  Settings,
  Trophy,
  LogOut,
  HelpCircle,
  Copy,
  Pencil,
  Gift,
  UserPlus,
  ShieldCheck,
} from 'lucide-react';
import { EditProfileModal } from './EditProfileModal';
import { MasterAdminConsoleModal } from '../admin/MasterAdminConsoleModal';
import { GiftWallModal } from './GiftWallModal';
import { ProfileDetailScreen } from './ProfileDetailScreen';
import {
  getReferralRoleLabel,
  isReferralEligibleUser,
} from '../../services/referralCommissionService';
import {
  TournamentTeamTagBadge,
  resolveLiveUserTournamentTeam,
} from '../tournament/TeamBadge';
import { OfficialRoleTagBadge } from '../common/RoleTagBadge';
import {
  buildLiveGiftWallCatalog,
  resolveGiftWallCanonicalId,
} from '../../utils/giftWallConfig';

export const ProfileScreen: React.FC = () => {
  const {
    user: currentUser,
    viewingUser,
    rooms,
    activeRoom,
    enterRoom,
    openUserProfile,
    startDirectChatWithUser,
    enterUserChatroom,
    followUser,
    unfollowUser,
    followingIds,
    followersOfUserIds,
    unseenFollowerIds,
    unseenFollowersCount,
    markFollowersAsSeen,
    friendIds,
    navigateBack,
    setCurrentScreen,
    logout,
    showToast,
    openJoinTeamModal,
    pendingTeamInvites,
    openVipPrivilegeCenter,
    tournamentTeams,
    liveGifts,
  } = useApp();

  const isOwnProfile = !viewingUser || viewingUser.id === currentUser.id;
  const [liveViewedUserDoc, setLiveViewedUserDoc] = useState<Partial<User> | null>(null);
  const [todayDateKey, setTodayDateKey] = useState<string>(() => getTodayDateKey());
  const [isGiftWallOpen, setIsGiftWallOpen] = useState<boolean>(false);
  const [isSvipComingSoonOpen, setIsSvipComingSoonOpen] = useState<boolean>(false);

  const activeProfile: User = {
    ...(isOwnProfile ? currentUser : viewingUser),
    ...(liveViewedUserDoc || {}),
  };
  const isFollowing = followingIds.includes(activeProfile.id);
  const activeTournamentTeamInfo = resolveLiveUserTournamentTeam(tournamentTeams, activeProfile);
  const profilePresence = useUserPresence(activeProfile.id, activeProfile, isOwnProfile);

  // Detect whether this user is currently inside a live chatroom (exact room ID, only when online)
  const liveSeatedRoom =
    !isOwnProfile && profilePresence.isOnline
      ? rooms.find((r) =>
          r.seats?.some((s) => isSeatMatchingUser(s, activeProfile.id, activeProfile.uniqueId))
        )
      : undefined;
  const targetActiveRoomId = isOwnProfile
    ? activeRoom?.id || null
    : profilePresence.isOnline
    ? profilePresence.activeRoomId || liveSeatedRoom?.id || null
    : null;
  const targetActiveRoomTitle = isOwnProfile
    ? activeRoom?.title || null
    : profilePresence.isOnline
    ? profilePresence.activeRoomTitle || liveSeatedRoom?.title || null
    : null;
  const isTargetInChatroom = Boolean(profilePresence.isOnline && targetActiveRoomId);

  // Real-time 24h (12:00 AM - 12:00 AM) Daily Coin Receive & Daily Sending counts
  const profileDailyStats = getEffectiveDailyCoinStats(activeProfile, todayDateKey);
  const dailyCoinReceiveCount = profileDailyStats.dailyCoinsReceived;
  const dailyCoinSendingCount = profileDailyStats.dailyCoinsSent;

  // Real-time VIP Level & XP calculation starting from 0 (Real-Money Recharge Only: ₹1 = 100 VIP EXP)
  const profileTotalExp = getUserVipRechargeExp(activeProfile);
  const profileVipProg = calculateVipProgress(profileTotalExp);
  const profileVipTierCfg = getVipTierByLevel(profileVipProg.currentLevel);

  // Social Modal States (Friends, Following, Followers)
  const [isSocialModalOpen, setIsSocialModalOpen] = useState(false);
  const [socialModalTab, setSocialModalTab] = useState<'friends' | 'following' | 'followers'>('friends');
  const [socialUsersList, setSocialUsersList] = useState<User[]>([]);
  const [sessionNewFollowerIds, setSessionNewFollowerIds] = useState<string[]>([]);
  const [isLoadingSocial, setIsLoadingSocial] = useState(false);

  useEffect(() => {
    if (!isSocialModalOpen) {
      setSessionNewFollowerIds([]);
    }
  }, [isSocialModalOpen]);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isMasterAdminConsoleOpen, setIsMasterAdminConsoleOpen] = useState(false);

  // Real-time counts for viewed profile (synced via onSnapshot from Firestore subcollections)
  const [liveViewedCounts, setLiveViewedCounts] = useState<{
    friends: number;
    followers: number;
    following: number;
  }>({
    friends: activeProfile.friendsCount || 0,
    followers: activeProfile.followersCount || 0,
    following: activeProfile.followingCount || 0,
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const currentKey = getTodayDateKey();
      setTodayDateKey((prev) => (prev !== currentKey ? currentKey : prev));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleCloseModalEvent = (e: Event) => {
      if (isEditModalOpen) {
        setIsEditModalOpen(false);
        e.preventDefault();
      } else if (isSocialModalOpen) {
        setIsSocialModalOpen(false);
        e.preventDefault();
      } else if (isMasterAdminConsoleOpen) {
        setIsMasterAdminConsoleOpen(false);
        e.preventDefault();
      }
    };
    window.addEventListener('chatzo-close-top-modal', handleCloseModalEvent);
    return () => window.removeEventListener('chatzo-close-top-modal', handleCloseModalEvent);
  }, [isEditModalOpen, isSocialModalOpen, isMasterAdminConsoleOpen]);

  useEffect(() => {
    if (!activeProfile?.id || isOwnProfile) {
      setLiveViewedUserDoc(null);
      return;
    }

    setLiveViewedCounts({
      friends: activeProfile.friendsCount || 0,
      followers: activeProfile.followersCount || 0,
      following: activeProfile.followingCount || 0,
    });

    const unsubUserDoc = onSnapshot(
      doc(db, 'users', activeProfile.id),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<User>;
          setLiveViewedUserDoc(data);
        }
      },
      () => {}
    );

    const unsubFriends = onSnapshot(
      collection(db, 'users', activeProfile.id, 'friends'),
      (snap) => {
        setLiveViewedCounts((prev) => ({ ...prev, friends: snap.size }));
      },
      () => {}
    );
    const unsubFollowers = onSnapshot(
      collection(db, 'users', activeProfile.id, 'followers'),
      (snap) => {
        setLiveViewedCounts((prev) => ({ ...prev, followers: snap.size }));
      },
      () => {}
    );
    const unsubFollowing = onSnapshot(
      collection(db, 'users', activeProfile.id, 'following'),
      (snap) => {
        setLiveViewedCounts((prev) => ({ ...prev, following: snap.size }));
      },
      () => {}
    );

    return () => {
      unsubUserDoc();
      unsubFriends();
      unsubFollowers();
      unsubFollowing();
    };
  }, [activeProfile?.id, isOwnProfile]);

  // Real-time Firestore onSnapshot Listener when Social Modal is Open (Owner Only)
  useEffect(() => {
    if (!isOwnProfile || !isSocialModalOpen || !activeProfile.id) return;

    let isMounted = true;
    setIsLoadingSocial(true);

    let subCollectionName = 'friends';
    if (socialModalTab === 'following') subCollectionName = 'following';
    if (socialModalTab === 'followers') subCollectionName = 'followers';

    const subRef = collection(db, 'users', activeProfile.id, subCollectionName);
    const unsubscribe = onSnapshot(
      subRef,
      async (snap) => {
        const loadedEntries: Array<{ user: User; followedAtMs: number; isUnseenDoc: boolean }> = [];

        for (const docSnap of snap.docs) {
          const targetUid = docSnap.id;
          const subData = docSnap.data();
          const followedAtMs =
            typeof subData?.followedAtMs === 'number'
              ? subData.followedAtMs
              : typeof subData?.followedAt?.toMillis === 'function'
              ? subData.followedAt.toMillis()
              : typeof subData?.addedAt?.toMillis === 'function'
              ? subData.addedAt.toMillis()
              : 0;
          const isUnseenDoc = subData?.isSeen === false;
          try {
            const userDoc = await getDoc(doc(db, 'users', targetUid));
            if (userDoc.exists()) {
              const d = userDoc.data() as User;
              loadedEntries.push({
                followedAtMs,
                isUnseenDoc,
                user: {
                  ...d,
                  id: userDoc.id,
                  name: d.name || subData.name || 'Chatzo User',
                  username: d.username || subData.username || `user_${targetUid.slice(0, 5)}`,
                  avatar:
                    d.avatar ||
                    subData.avatar ||
                    DEFAULT_AVATAR_DATA_URI,
                  uniqueId: d.uniqueId || subData.uniqueId || '100000',
                },
              });
            } else {
              loadedEntries.push({
                followedAtMs,
                isUnseenDoc,
                user: {
                  id: targetUid,
                  name: subData.name || 'Chatzo User',
                  username: subData.username || `user_${targetUid.slice(0, 5)}`,
                  avatar:
                    subData.avatar ||
                    DEFAULT_AVATAR_DATA_URI,
                  uniqueId: subData.uniqueId || '100000',
                  level: subData.level || 1,
                  vipTier: subData.vipTier || 'none',
                } as User,
              });
            }
          } catch {
            loadedEntries.push({
              followedAtMs,
              isUnseenDoc,
              user: {
                id: targetUid,
                name: subData.name || 'Chatzo User',
                username: subData.username || `user_${targetUid.slice(0, 5)}`,
                avatar:
                  subData.avatar ||
                  DEFAULT_AVATAR_DATA_URI,
                uniqueId: subData.uniqueId || '100000',
                level: subData.level || 1,
                vipTier: subData.vipTier || 'none',
              } as User,
            });
          }
        }

        if (socialModalTab === 'followers') {
          loadedEntries.sort((a, b) => {
            const aNew = a.isUnseenDoc || sessionNewFollowerIds.includes(a.user.id) ? 1 : 0;
            const bNew = b.isUnseenDoc || sessionNewFollowerIds.includes(b.user.id) ? 1 : 0;
            if (bNew !== aNew) return bNew - aNew;
            return b.followedAtMs - a.followedAtMs;
          });
        }

        if (isMounted) {
          setSocialUsersList(loadedEntries.map((entry) => entry.user));
          setIsLoadingSocial(false);
        }
      },
      (err) => {
        console.error(err);
        if (isMounted) setIsLoadingSocial(false);
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [isOwnProfile, isSocialModalOpen, socialModalTab, activeProfile.id]);

  const handleOpenSocialModal = (tab: 'friends' | 'following' | 'followers') => {
    if (!isOwnProfile) return;
    soundEngine.playClick();
    if (tab === 'followers') {
      if (unseenFollowerIds.length > 0) {
        setSessionNewFollowerIds((prev) => Array.from(new Set([...prev, ...unseenFollowerIds])));
      }
      void markFollowersAsSeen();
    }
    setSocialModalTab(tab);
    setIsSocialModalOpen(true);
  };

  const friendsTotal = isOwnProfile
    ? friendIds.length
    : Math.max(liveViewedCounts.friends, activeProfile.friendsCount || 0);
  const followingTotal = isOwnProfile
    ? followingIds.length
    : Math.max(liveViewedCounts.following, activeProfile.followingCount || 0);
  const followersTotal = isOwnProfile
    ? followersOfUserIds.length
    : Math.max(liveViewedCounts.followers, activeProfile.followersCount || 0);

  if (!isOwnProfile) {
    return <ProfileDetailScreen />;
  }

  return (
    <div className="min-h-screen pb-28 max-w-md mx-auto px-4 pt-3 relative overflow-x-hidden bg-gradient-to-br from-[#EEF2FF] via-[#F4F1FF] to-[#E0F2FE]">
      {/* Subtle Ambient Pastel Glow Orbs */}
      <div className="pointer-events-none absolute -top-12 -left-16 w-64 h-64 rounded-full bg-violet-300/30 blur-3xl z-0" />
      <div className="pointer-events-none absolute top-28 -right-14 w-60 h-60 rounded-full bg-sky-300/30 blur-3xl z-0" />
      <div className="pointer-events-none absolute bottom-32 left-1/4 w-56 h-56 rounded-full bg-amber-200/25 blur-3xl z-0" />

      {/* Header */}
      <div className="flex items-center justify-between mb-3 relative z-10">
        <button
          type="button"
          onClick={navigateBack}
          className="p-2.5 rounded-full bg-white/85 backdrop-blur-md border border-indigo-200/80 text-[#0F172A] shadow-[0_4px_14px_rgba(99,102,241,0.1)] hover:bg-white cursor-pointer active:scale-95 transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="text-lg font-black text-[#0F172A] tracking-wide">
          {viewingUser ? `${activeProfile.name}'s Profile` : 'My Profile'}
        </div>

        <OfficialRoleTagBadge
          role={activeProfile.role}
          email={activeProfile.email}
          uniqueId={activeProfile.uniqueId}
          size="sm"
          showRegularUser={true}
        />
      </div>

      {/* Main Profile Info Card */}
      <div className="p-4 rounded-3xl bg-gradient-to-br from-[#F5F3FF]/95 via-[#FAF5FF]/90 to-[#FEF9C3]/45 backdrop-blur-xl border border-violet-300/80 ring-1 ring-amber-300/40 shadow-[0_12px_32px_rgba(124,58,237,0.13),0_4px_14px_rgba(245,158,11,0.1)] relative mb-3.5 z-10 overflow-hidden">
        <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-amber-200/35 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-10 -left-10 w-36 h-36 rounded-full bg-violet-300/25 blur-2xl" />

        <div className="flex items-center space-x-3.5 relative z-10">
          <div
            onClick={() => {
              soundEngine.playClick();
              setCurrentScreen('profile-detail');
            }}
            title="View full profile card"
            className="relative shrink-0 cursor-pointer active:scale-95 transition"
          >
            {getUserOfficialRoleFrame(activeProfile) ||
            resolveMonthlyTopFrame(activeProfile.activeAvatarFrame || activeProfile.avatarFrame) ? (
              <AvatarWithFrame
                avatarUrl={activeProfile.avatar}
                name={activeProfile.name}
                officialRole={activeProfile.role}
                frameId={activeProfile.activeAvatarFrame || activeProfile.avatarFrame}
                isSuperAdmin={isUserSuperAdmin(activeProfile)}
                size="lg"
                showBadge={false}
              />
            ) : (
              <div className={`w-18 h-18 rounded-full overflow-hidden border-2 border-amber-200/90 shadow-sm bg-transparent ${getVipAvatarRing(activeProfile.vipTier)}`}>
                <img
                  src={activeProfile.avatar}
                  alt={activeProfile.name}
                  className="w-full h-full object-cover rounded-full"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}
            {activeProfile.vipTier && activeProfile.vipTier !== 'none' && (
              <VipAvatarBadge
                vipTier={activeProfile.vipTier}
                vipLevel={activeProfile.vipLevel}
                size="sm"
                position="bottom-left"
                showText={false}
              />
            )}
          </div>

          <div className="flex-1 min-w-0">
            {/* User Name + Top-Right Status / Chatroom Music Indicator + Edit Option */}
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="text-base sm:text-lg font-black text-[#0F172A] truncate leading-tight">
                  {activeProfile.name}
                </h2>
                <VipBadge
                  vipLevel={profileVipProg.currentLevel}
                  size="xs"
                  variant="compact"
                  interactive
                />
              </div>

              <div className="flex items-center space-x-1.5 shrink-0">
                {/* Top-right Indicator Position:
                    - If user is in a live Chatroom: show clickable music indicator (enters same chatroom)
                    - If user is Online: show "Online" with a green dot next to it
                    - If user is Offline (outside app): show "Offline 1m ago" / "Offline 1h ago" */}
                {isTargetInChatroom ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      if (isOwnProfile && activeRoom) {
                        enterRoom(activeRoom);
                      } else if (targetActiveRoomId) {
                        enterUserChatroom(activeProfile, targetActiveRoomId);
                      }
                    }}
                    title={
                      targetActiveRoomTitle
                        ? `Join ${activeProfile.name} in ${targetActiveRoomTitle}`
                        : `Join ${activeProfile.name}'s current Chatroom`
                    }
                    className="px-2.5 py-1 rounded-full bg-gradient-to-r from-[#6366F1] via-[#7C3AED] to-[#8B5CF6] text-white text-[10px] font-black flex items-center space-x-1 shadow-[0_4px_12px_rgba(99,102,241,0.32)] active:scale-95 hover:brightness-110 transition cursor-pointer"
                  >
                    <span>🎙️</span>
                    <span className="flex items-end space-x-[1.5px] h-2.5 mx-0.5">
                      <span className="w-[2px] h-1.5 bg-white rounded-full animate-bounce" />
                      <span className="w-[2px] h-2.5 bg-emerald-200 rounded-full animate-pulse" />
                      <span className="w-[2px] h-2 bg-white rounded-full animate-bounce" />
                    </span>
                    <span>Chatroom ➔</span>
                  </button>
                ) : profilePresence.isOnline ? (
                  <span
                    title="Online"
                    className="px-2.5 py-1 rounded-full bg-emerald-50/95 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold flex items-center space-x-1.5 shadow-2xs whitespace-nowrap"
                  >
                    <span>Online</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_6px_rgba(16,185,129,0.8)]" />
                  </span>
                ) : (
                  <span
                    title={profilePresence.label}
                    className="px-2.5 py-1 rounded-full bg-slate-100/95 border border-slate-300/90 text-[#475569] text-[10px] font-extrabold flex items-center space-x-1 shadow-2xs tabular-nums whitespace-nowrap"
                  >
                    <span>{profilePresence.relativeOfflineLabel}</span>
                  </span>
                )}

                {(!viewingUser || viewingUser.id === currentUser.id) && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setCurrentScreen('profile-detail');
                    }}
                    className="shrink-0 w-7 h-7 rounded-full bg-white/90 hover:bg-white border border-indigo-200/80 text-[#0F172A] hover:text-[#6366F1] flex items-center justify-center active:scale-95 transition cursor-pointer shadow-xs"
                    title="Open Full Profile"
                    aria-label="Open Full Profile"
                  >
                    <ChevronRight className="w-4 h-4 stroke-[2.5] text-[#6366F1]" />
                  </button>
                )}
              </div>
            </div>

            {/* Just below name: Numeric ID with copy icon + Online status when in Chatroom */}
            <div className="mt-1 flex items-center space-x-1.5 flex-wrap gap-y-1">
              <button
                type="button"
                onClick={() => {
                  const idToCopy = activeProfile.uniqueId || '78350001';
                  navigator.clipboard?.writeText(idToCopy);
                  showToast(`ID: ${idToCopy} copied!`, 'success');
                }}
                className="text-[11px] font-mono font-bold text-amber-800 bg-amber-50/90 border border-amber-300/80 px-2.5 py-0.5 rounded-full flex items-center space-x-1.5 active:scale-95 transition cursor-pointer hover:border-amber-400 shadow-2xs"
                title="Copy ID"
              >
                <span className="tabular-nums">ID: {activeProfile.uniqueId || '78350001'}</span>
                <Copy className="w-3 h-3 text-amber-600" />
              </button>

              {isTargetInChatroom && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50/95 border border-emerald-200 text-emerald-700 text-[9.5px] font-extrabold flex items-center space-x-1 shadow-2xs">
                  <span>Online</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                </span>
              )}

              {activeTournamentTeamInfo && (
                <TournamentTeamTagBadge
                  teamName={activeTournamentTeamInfo.team.name}
                  liveRank={activeTournamentTeamInfo.liveRank}
                  size="sm"
                  onClick={() => {
                    soundEngine.playClick();
                    setCurrentScreen('tournament');
                  }}
                />
              )}
            </div>

            {/* Just below ID: ( Friends, Followers, Following ) — Visible to all users, clickable ONLY by account owner */}
            <div className="mt-2.5 flex items-center space-x-3 text-xs">
              <button
                type="button"
                disabled={!isOwnProfile}
                onClick={() => isOwnProfile && handleOpenSocialModal('friends')}
                className={`flex items-center space-x-1 text-[#1E293B] ${
                  isOwnProfile
                    ? 'hover:text-rose-600 active:scale-95 transition cursor-pointer'
                    : 'cursor-default'
                }`}
              >
                <span className="font-extrabold text-[#0F172A] text-sm leading-none tabular-nums">
                  {friendsTotal}
                </span>
                <span className="text-[11px] text-rose-600 font-semibold">Friends</span>
              </button>
              <span className="text-[#CBD5E1] text-xs">•</span>
              <button
                type="button"
                disabled={!isOwnProfile}
                onClick={() => isOwnProfile && handleOpenSocialModal('followers')}
                className={`relative flex items-center space-x-1 text-[#1E293B] ${
                  isOwnProfile
                    ? 'hover:text-[#6366F1] active:scale-95 transition cursor-pointer'
                    : 'cursor-default'
                }`}
              >
                <span className="font-extrabold text-[#0F172A] text-sm leading-none tabular-nums">
                  {followersTotal}
                </span>
                <span className="text-[11px] text-[#6366F1] font-semibold">Followers</span>
                {isOwnProfile && unseenFollowersCount > 0 && (
                  <span
                    title={`${unseenFollowersCount} new follower${unseenFollowersCount > 1 ? 's' : ''}`}
                    className="ml-0.5 inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-black leading-none shadow-[0_2px_8px_rgba(244,63,94,0.55)] animate-pulse tabular-nums"
                  >
                    +{unseenFollowersCount > 99 ? '99' : unseenFollowersCount}
                  </span>
                )}
              </button>
              <span className="text-[#CBD5E1] text-xs">•</span>
              <button
                type="button"
                disabled={!isOwnProfile}
                onClick={() => isOwnProfile && handleOpenSocialModal('following')}
                className={`flex items-center space-x-1 text-[#1E293B] ${
                  isOwnProfile
                    ? 'hover:text-[#8B5CF6] active:scale-95 transition cursor-pointer'
                    : 'cursor-default'
                }`}
              >
                <span className="font-extrabold text-[#0F172A] text-sm leading-none tabular-nums">
                  {followingTotal}
                </span>
                <span className="text-[11px] text-[#8B5CF6] font-semibold">Following</span>
              </button>
            </div>
          </div>
        </div>

        {/* 3 COMPACT SINGLE-LINE REAL-TIME BOXES: (Level with Left Full-Height VIP Badge) (Contribution) (Charisma) */}
        <div className="mt-3.5 grid grid-cols-3 gap-2 relative z-10">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              openVipPrivilegeCenter();
            }}
            className="rounded-xl bg-gradient-to-b from-indigo-100/90 to-indigo-50/95 border border-indigo-200/90 px-2 py-1.5 flex items-center gap-1.5 text-left shadow-[0_3px_10px_rgba(99,102,241,0.1)] hover:border-indigo-300 active:scale-95 transition cursor-pointer min-h-[52px]"
            title={`VIP Lv.${profileVipProg.currentLevel} • ${profileVipProg.currentTierName}`}
          >
            <div className="h-full flex items-center justify-center shrink-0">
              <VipTierEmblem level={profileVipProg.currentLevel} size={34} />
            </div>
            <div className="min-w-0 flex-1 flex flex-col justify-center">
              <span className="text-[9.5px] font-bold text-indigo-700 tracking-wide leading-tight">
                Level
              </span>
              <span className="mt-0.5 text-xs font-black text-[#0F172A] tabular-nums leading-tight">
                Lv.{profileVipProg.currentLevel}
              </span>
            </div>
          </button>

          <div className="rounded-xl bg-gradient-to-b from-amber-100/85 to-amber-50/90 border border-amber-300/80 px-2 py-1.5 flex flex-col items-center justify-center text-center shadow-[0_3px_10px_rgba(245,158,11,0.1)] min-h-[52px]">
            <span className="text-[9.5px] font-bold text-amber-700 tracking-wide">
              Contribution
            </span>
            <span className="mt-0.5 text-xs font-black text-[#0F172A] tabular-nums flex items-center gap-0.5">
              <span className="text-[10px] leading-none">💎</span>
              <span>{dailyCoinSendingCount.toLocaleString()}</span>
            </span>
          </div>

          <div className="rounded-xl bg-gradient-to-b from-rose-100/85 to-pink-50/90 border border-rose-200/90 px-2 py-1.5 flex flex-col items-center justify-center text-center shadow-[0_3px_10px_rgba(244,63,94,0.09)] min-h-[52px]">
            <span className="text-[9.5px] font-bold text-rose-700 tracking-wide">
              Charisma
            </span>
            <span className="mt-0.5 text-xs font-black text-[#0F172A] tabular-nums flex items-center gap-0.5">
              <span className="text-[10px] leading-none">💖</span>
              <span>{dailyCoinReceiveCount.toLocaleString()}</span>
            </span>
          </div>
        </div>

        {viewingUser && viewingUser.id !== currentUser.id && (
          <div className="mt-3.5 flex items-center space-x-2">
            <button
              type="button"
              onClick={() => {
                if (isFollowing) unfollowUser(activeProfile.id);
                else followUser(activeProfile.id, activeProfile);
              }}
              className={`flex-1 py-2.5 rounded-2xl text-xs font-black transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1.5 shadow-sm ${
                isFollowing
                  ? 'bg-[#F1F5F9] border border-[#E2E8F0] text-[#1E293B]'
                  : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-indigo-500/20'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>{isFollowing ? (friendIds.includes(activeProfile.id) ? 'Friends 🤝' : 'Following') : '+ Follow'}</span>
            </button>

            <button
              type="button"
              onClick={() => startDirectChatWithUser(activeProfile)}
              className="flex-1 py-2.5 rounded-2xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 text-xs font-black shadow-2xs active:scale-95 transition cursor-pointer flex items-center justify-center space-x-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Message</span>
            </button>
          </div>
        )}
      </div>

      {/* PROFILE MENUS */}
      <div className="space-y-3.5 relative z-10">
        <div className="grid grid-cols-2 gap-3">
          <div
            onClick={() => {
              soundEngine.playClick();
              setCurrentScreen('wallet');
            }}
            className="p-3.5 rounded-2xl bg-gradient-to-br from-[#FEF3C7] via-[#FDE68A]/50 to-[#FFFBEB] border border-amber-300/90 shadow-[0_8px_22px_rgba(245,158,11,0.16)] hover:shadow-[0_10px_26px_rgba(245,158,11,0.22)] cursor-pointer active:scale-95 transition"
          >
            <div className="flex items-center space-x-2 text-amber-800 text-xs font-extrabold mb-1">
              <Wallet className="w-4 h-4 text-amber-600" />
              <span>Diamond &amp; Wallet</span>
            </div>
            <div className="text-lg font-black text-[#0F172A] truncate tabular-nums">
              💎 {(currentUser.diamonds ?? 0).toLocaleString()}
            </div>
            <div className="text-[10.5px] text-amber-900/80 font-bold mt-0.5">
              Diamonds
            </div>
          </div>

          <div
            onClick={() => {
              soundEngine.playClick();
              showToast('👑 SVIP — COMING SOON!', 'info');
              setIsSvipComingSoonOpen(true);
            }}
            className="p-3 rounded-2xl bg-gradient-to-br from-[#EDE9FE] via-[#E0E7FF] to-[#EEF2FF] border border-violet-300/85 shadow-[0_8px_22px_rgba(99,102,241,0.16)] hover:shadow-[0_10px_26px_rgba(99,102,241,0.22)] cursor-pointer active:scale-95 transition flex items-stretch gap-2.5"
          >
            {/* Left-Aligned SVIP Crown Badge */}
            <div className="w-12 rounded-xl bg-gradient-to-b from-amber-100 via-violet-100 to-indigo-100 border border-indigo-200/80 flex items-center justify-center shrink-0 shadow-2xs">
              <Crown className="w-6 h-6 text-amber-500 drop-shadow-xs" />
            </div>

            <div className="min-w-0 flex-1 flex flex-col justify-center">
              <div className="flex items-center space-x-1 text-indigo-700 text-[11px] font-extrabold mb-0.5">
                <span className="truncate">SVIP</span>
              </div>
              <div className="text-base font-black text-[#0F172A] truncate leading-tight">
                SVIP Club
              </div>
              <div className="text-[10px] text-indigo-800/85 font-bold mt-0.5 truncate uppercase tracking-wider">
                Coming Soon
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-[#F8FAFC]/90 backdrop-blur-xl border border-indigo-200/75 overflow-hidden divide-y divide-indigo-100/90 shadow-[0_10px_28px_rgba(79,70,229,0.09)]">
          <div
            onClick={() => {
              soundEngine.playClick();
              setCurrentScreen('bag');
            }}
            className="flex items-center justify-between p-3.5 hover:bg-indigo-50/55 transition cursor-pointer active:scale-98"
          >
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-100 to-violet-100 border border-indigo-200/90 flex items-center justify-center text-indigo-600 shadow-2xs">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-[#0F172A]">Flo Bag & Items</span>
            </div>
            <ChevronRight className="w-4 h-4 text-indigo-400" />
          </div>

          <div
            onClick={() => {
              soundEngine.playClick();
              setCurrentScreen('relationships');
            }}
            className="flex items-center justify-between p-3.5 hover:bg-rose-50/45 transition cursor-pointer active:scale-98"
          >
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-100 to-pink-100 border border-rose-200/90 flex items-center justify-center text-rose-500 shadow-2xs">
                <Heart className="w-4 h-4 fill-rose-500/20" />
              </div>
              <div>
                <span className="text-xs font-bold text-[#0F172A] block">Relationship</span>
                <span className="text-[10px] text-[#64748B] font-medium">
                  CP • Homie(10) • Brother(5) • Sister(5) • Bestu(1)
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-indigo-400" />
          </div>

          <div
            onClick={() => {
              soundEngine.playClick();
              setIsGiftWallOpen(true);
            }}
            className="flex items-center justify-between p-3.5 hover:bg-pink-50/45 transition cursor-pointer active:scale-98"
          >
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-fuchsia-100 to-pink-100 border border-pink-200/90 flex items-center justify-center text-pink-600 shadow-2xs">
                <Gift className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-[#0F172A] block">Gift Wall</span>
                <span className="text-[10px] text-[#64748B] font-medium">
                  {(() => {
                    const liveIds = new Set(buildLiveGiftWallCatalog(liveGifts).map((s) => s.id));
                    const liveReceivedCount = (activeProfile.giftWall || []).filter((entry) => {
                      if (!entry || Number(entry.count || 0) <= 0) return false;
                      const cid = resolveGiftWallCanonicalId({
                        id: entry.giftId || entry.id,
                        name: entry.name,
                        cpOnly: entry.isCpOnly,
                      });
                      return Boolean(cid && liveIds.has(cid));
                    }).length;
                    return liveReceivedCount > 0
                      ? `${liveReceivedCount} Gift${liveReceivedCount > 1 ? 's' : ''} Received`
                      : 'View received CP & room gifts';
                  })()}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-indigo-400" />
          </div>

          <div
            onClick={() => {
              soundEngine.playClick();
              setCurrentScreen('store');
            }}
            className="flex items-center justify-between p-3.5 hover:bg-violet-50/55 transition cursor-pointer active:scale-98"
          >
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-100 to-purple-100 border border-violet-200/90 flex items-center justify-center text-violet-600 shadow-2xs">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-[#0F172A]">Prop Store & Frames</span>
            </div>
            <ChevronRight className="w-4 h-4 text-indigo-400" />
          </div>

          <div
            onClick={() => {
              soundEngine.playClick();
              setCurrentScreen('tournament');
            }}
            className="flex items-center justify-between p-3.5 hover:bg-amber-50/50 transition cursor-pointer active:scale-98"
          >
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-100 to-yellow-100 border border-amber-200/90 flex items-center justify-center text-amber-600 shadow-2xs">
                <Trophy className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-[#0F172A]">Tournament & Rankings</span>
            </div>
            <ChevronRight className="w-4 h-4 text-indigo-400" />
          </div>

          {/* Super Admin Gated: Master Admin Console Button */}
          {(currentUser.role === 'superadmin' || currentUser.email?.toLowerCase() === 'alimansuri7835@gmail.com') && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setIsMasterAdminConsoleOpen(true);
              }}
              className="w-full flex items-center justify-between p-3.5 bg-gradient-to-r from-amber-50/95 via-indigo-50/55 to-amber-50/80 hover:from-amber-100/80 hover:to-indigo-50/80 transition cursor-pointer active:scale-98 text-left"
            >
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-white flex items-center justify-center shadow-sm">
                  <Shield className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div>
                  <span className="text-xs font-black text-amber-900 block">
                    Master Admin Console
                  </span>
                  <span className="text-[10px] text-amber-800/80 font-medium">
                    Official Role &amp; Granular Permissions Management
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-amber-600" />
            </button>
          )}

          {/* Host & Official 10% Commission Dashboard OR Join Team Menu (Own Profile) */}
          {isOwnProfile && isReferralEligibleUser(currentUser) && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setCurrentScreen('referral-team');
              }}
              className="w-full flex items-center justify-between p-3.5 bg-gradient-to-r from-[#1E0F3B] via-[#2A1551] to-[#1A0D35] hover:brightness-110 transition cursor-pointer active:scale-98 text-left"
            >
              <div className="flex items-center space-x-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-950 flex items-center justify-center shadow-sm shrink-0">
                  <Crown className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-black text-amber-300 block truncate">
                    My Team
                  </span>
                  <span className="text-[10px] text-purple-200/85 font-medium block truncate">
                    {getReferralRoleLabel(currentUser)} · ID {currentUser.uniqueId}
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-amber-300 shrink-0" />
            </button>
          )}

          {isOwnProfile && !isReferralEligibleUser(currentUser) && currentUser.role !== 'superadmin' && (
            currentUser.referredBy ? (
              <div className="w-full flex items-center justify-between p-3.5 bg-emerald-50/50 text-left">
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-black text-[#0F172A] block truncate">
                      Team Linked
                    </span>
                    <span className="text-[10px] text-emerald-800 font-semibold block truncate font-mono">
                      Under {currentUser.referredByName || 'Host'} · ID {currentUser.referredByUniqueId}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  openJoinTeamModal({ isFirstLoginPrompt: false });
                }}
                className="w-full flex items-center justify-between p-3.5 hover:bg-purple-50/60 transition cursor-pointer active:scale-98 text-left"
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-100 to-amber-100 border border-purple-200 text-purple-700 flex items-center justify-center shadow-2xs shrink-0">
                    <UserPlus className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-[#0F172A] block truncate">
                      Join Host / Official Team
                    </span>
                    <span className="text-[10px] text-[#64748B] font-medium block truncate">
                      {pendingTeamInvites.length > 0
                        ? `${pendingTeamInvites.length} pending team invite awaiting response`
                        : 'Enter an 8-digit Host or Official Invite ID'}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-indigo-400 shrink-0" />
              </button>
            )
          )}

          <div
            onClick={() => {
              soundEngine.playClick();
              setCurrentScreen('settings');
            }}
            className="flex items-center justify-between p-3.5 hover:bg-sky-50/55 transition cursor-pointer active:scale-98"
          >
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-100 to-cyan-100 border border-sky-200/90 flex items-center justify-center text-sky-600 shadow-2xs">
                <Settings className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold text-[#0F172A]">Account Settings</span>
            </div>
            <ChevronRight className="w-4 h-4 text-indigo-400" />
          </div>

          <div
            onClick={() => {
              soundEngine.playClick();
              logout();
            }}
            className="flex items-center justify-between p-3.5 hover:bg-rose-50/65 transition cursor-pointer active:scale-98"
          >
            <div className="flex items-center space-x-3 text-rose-600">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-100 to-red-50 border border-rose-200/90 flex items-center justify-center text-rose-600 shadow-2xs">
                <LogOut className="w-4 h-4" />
              </div>
              <span className="text-xs font-bold">Logout</span>
            </div>
            <ChevronRight className="w-4 h-4 text-rose-400" />
          </div>
        </div>
      </div>

      {/* Social Popup Modal (Owner Only) */}
      {isOwnProfile && isSocialModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in"
          onClick={() => setIsSocialModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white border border-[#E2E8F0] p-4 shadow-[0_20px_50px_rgba(15,23,42,0.16)] flex flex-col max-h-[82vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                <Users className="w-4 h-4 text-[#6366F1]" />
                <span>{activeProfile.name}'s Social Hub</span>
              </div>
              <button
                type="button"
                onClick={() => setIsSocialModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5 my-3 p-1 rounded-2xl bg-[#F1F5F9] border border-[#E2E8F0]">
              {(
                [
                  { id: 'friends', label: `Friends (${friendsTotal})` },
                  { id: 'following', label: `Following (${followingTotal})` },
                  { id: 'followers', label: `Followers (${followersTotal})` },
                ] as const
              ).map((tab) => {
                const isActive = socialModalTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      if (tab.id === 'followers') {
                        if (unseenFollowerIds.length > 0) {
                          setSessionNewFollowerIds((prev) =>
                            Array.from(new Set([...prev, ...unseenFollowerIds]))
                          );
                        }
                        void markFollowersAsSeen();
                      }
                      setSocialModalTab(tab.id);
                    }}
                    className={`relative py-1.5 rounded-xl text-[11px] font-black transition-all cursor-pointer tabular-nums flex items-center justify-center gap-1 ${
                      isActive
                        ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.id === 'followers' && unseenFollowersCount > 0 && !isActive && (
                      <span className="inline-flex items-center justify-center min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[8.5px] font-black leading-none">
                        {unseenFollowersCount > 99 ? '99+' : unseenFollowersCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 py-1">
              {isLoadingSocial ? (
                <div className="py-14 text-center space-y-2">
                  <Loader2 className="w-6 h-6 text-[#6366F1] animate-spin mx-auto" />
                  <p className="text-xs font-bold text-[#64748B]">Syncing live with cloud...</p>
                </div>
              ) : socialUsersList.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Users className="w-8 h-8 text-[#CBD5E1] mx-auto" />
                  <p className="text-xs font-bold text-[#0F172A]">No {socialModalTab} yet</p>
                  <p className="text-[10px] text-[#64748B] max-w-xs mx-auto">
                    Users appear here in real time as soon as someone follows!
                  </p>
                </div>
              ) : (
                socialUsersList.map((targetUser) => {
                  const targetIsSelf = targetUser.id === currentUser.id;
                  const isTargetFollowed = followingIds.includes(targetUser.id);
                  const isTargetFriend = friendIds.includes(targetUser.id);
                  const isNewFollower =
                    socialModalTab === 'followers' &&
                    (sessionNewFollowerIds.includes(targetUser.id) ||
                      unseenFollowerIds.includes(targetUser.id));
                  return (
                    <div
                      key={targetUser.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setIsSocialModalOpen(false);
                        openUserProfile(targetUser);
                      }}
                      className={`flex items-center justify-between p-2.5 rounded-2xl border transition cursor-pointer active:scale-98 ${
                        isNewFollower
                          ? 'bg-indigo-50/75 hover:bg-indigo-50 border-indigo-300/90 shadow-[0_2px_10px_rgba(99,102,241,0.12)]'
                          : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0]'
                      }`}
                    >
                      <div className="flex items-center space-x-3 min-w-0 pr-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            soundEngine.playClick();
                            setIsSocialModalOpen(false);
                            openUserProfile(targetUser);
                          }}
                          title={`Open ${targetUser.name}'s profile`}
                          className="relative shrink-0 rounded-full cursor-pointer active:scale-95 transition"
                        >
                          <img
                            src={targetUser.avatar}
                            alt={targetUser.name}
                            className={`w-10 h-10 rounded-full object-cover border-2 ${
                              isNewFollower ? 'border-rose-400' : 'border-[#E2E8F0]'
                            }`}
                            referrerPolicy="no-referrer"
                          />
                          {isNewFollower && (
                            <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-rose-500 border-2 border-white" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <h4 className="text-xs font-bold text-[#0F172A] truncate">
                              {targetUser.name}
                            </h4>
                            {isNewFollower && (
                              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[8px] font-black uppercase tracking-wide shrink-0">
                                NEW
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-[#6366F1] font-semibold truncate block">
                            {isNewFollower ? 'Followed you • Tap DP to view' : `@${targetUser.username}`}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        {!targetIsSelf && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                if (isTargetFollowed) unfollowUser(targetUser.id);
                                else followUser(targetUser.id, targetUser);
                              }}
                              className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black cursor-pointer transition active:scale-90 ${
                                isTargetFollowed
                                  ? 'bg-[#F1F5F9] border border-[#E2E8F0] text-[#1E293B]'
                                  : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                              }`}
                            >
                              {isTargetFollowed
                                ? isTargetFriend
                                  ? 'Friends'
                                  : 'Following'
                                : socialModalTab === 'followers'
                                ? 'Follow Back'
                                : '+ Follow'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsSocialModalOpen(false);
                                startDirectChatWithUser(targetUser);
                              }}
                              className="p-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-600 cursor-pointer transition active:scale-90"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setIsSocialModalOpen(false);
                            openUserProfile(targetUser);
                          }}
                          className="px-2 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[10px] font-bold text-[#6366F1] cursor-pointer transition active:scale-90 flex items-center space-x-0.5"
                        >
                          <span>Visit</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Gift Wall Modal (Shows all 18 Gift Wall gifts + received CP Exclusive gifts) */}
      <GiftWallModal
        isOpen={isGiftWallOpen}
        onClose={() => setIsGiftWallOpen(false)}
        userId={activeProfile.id}
        userName={activeProfile.name}
        userAvatar={activeProfile.avatar}
        giftWall={activeProfile.giftWall}
      />

      {/* Edit Profile Modal */}
      <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
      />

      {/* Super Admin Gated: Master Admin Console Modal */}
      {currentUser.role === 'superadmin' && (
        <MasterAdminConsoleModal
          isOpen={isMasterAdminConsoleOpen}
          onClose={() => setIsMasterAdminConsoleOpen(false)}
        />
      )}

      {/* SVIP Coming Soon Modal */}
      {isSvipComingSoonOpen && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm select-none"
          onClick={() => setIsSvipComingSoonOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-3xl bg-white border border-indigo-200 p-6 text-center shadow-[0_20px_50px_rgba(79,70,229,0.25)] animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-100 via-violet-100 to-indigo-100 border border-amber-300/80 flex items-center justify-center shadow-inner mb-3">
              <Crown className="w-9 h-9 text-amber-500" />
            </div>
            <div className="inline-block px-3 py-1 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[10px] font-black tracking-widest uppercase mb-2">
              SVIP
            </div>
            <h3 className="text-xl font-black text-[#0F172A] tracking-wide">
              COMING SOON
            </h3>
            <p className="mt-1.5 text-xs text-[#64748B] font-medium">
              Exclusive SVIP privileges &amp; royal perks are launching soon!
            </p>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setIsSvipComingSoonOpen(false);
              }}
              className="mt-5 w-full py-2.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black shadow-md active:scale-95 transition cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
};