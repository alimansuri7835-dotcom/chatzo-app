import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import {
  Copy,
  AlertTriangle,
  Gift,
  AtSign,
  LogOut,
  UserX,
  MicOff,
  Mic,
  Lock,
  Check,
  Shield,
  ArrowLeft,
  ShieldAlert,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { User, ReportReasonCategory } from '../../types';
import { REPORT_REASON_OPTIONS } from '../../data/reportReasons';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import {
  calculateVipProgress,
  getUserVipRechargeExp,
  getVipTierByLevel,
  getTodayDateKey,
  getEffectiveDailyCoinStats,
} from '../../utils/vipHelper';
import { AvatarWithFrame, isUserSuperAdmin, getUserOfficialRoleFrame } from '../common/AvatarWithFrame';
import { VipBadge } from '../common/VipBadge';
import { isMainOfficialRoomAdmin } from '../../config/officialChatroom';
import { GiftWallModal } from '../profile/GiftWallModal';
import { getUserPresence } from '../../utils/presenceHelper';
import {
  RELATIONSHIP_CARDS_BY_TYPE,
  RelationshipCardDefinition,
} from '../../config/relationshipSystemConfig';
import { SendRelationshipCardModal } from '../relationship/SendRelationshipCardModal';
import {
  TournamentTeamTagBadge,
  resolveLiveUserTournamentTeam,
} from '../tournament/TeamBadge';
import { OfficialRoleTagBadge } from '../common/RoleTagBadge';

interface UserProfileSheetProps {
  isOpen: boolean;
  onClose: () => void;
  targetUser: User;
  seatIndex?: number;
  isViewerAdminOrOwner: boolean;
  viewerRole?: 'owner' | 'admin' | 'visitor';
  targetRoomRole?: 'owner' | 'admin' | 'visitor';
  canAssignRoomAdmin?: boolean;
  isTargetRoomAdmin?: boolean;
  onToggleRoomAdmin?: (targetUser: User) => void;
  currentUserId: string;
  isSeatMuted?: boolean;
  onMention: (targetUser: User) => void;
  onSendGift: (targetUser: User) => void;
  onOpenDirectMessage?: (targetUser: User) => void;
  onLeaveSeat?: (seatIndex: number, targetUser: User) => void;
  onKickUser?: (targetUser: User, durationMinutes: number) => void;
  onToggleMute?: (seatIndex: number, targetUser: User) => void;
  onLockSeatAndRemove?: (seatIndex: number, targetUser: User) => void;
  onOpenReport?: (targetUser: User) => void;
  onOpenAvatarCustomization?: () => void;
  isSpeaking?: boolean;
  speakingVolume?: number;
  waveformBars?: [number, number, number, number, number] | number[];
  speakingColorDef?: any;
}

export const UserProfileSheet: React.FC<UserProfileSheetProps> = ({
  isOpen,
  onClose,
  targetUser,
  seatIndex,
  isViewerAdminOrOwner,
  viewerRole = 'visitor',
  targetRoomRole = 'visitor',
  canAssignRoomAdmin = false,
  isTargetRoomAdmin = false,
  onToggleRoomAdmin,
  currentUserId,
  isSeatMuted = false,
  onMention,
  onSendGift,
  onLeaveSeat,
  onKickUser,
  onToggleMute,
  onLockSeatAndRemove,
  isSpeaking = false,
  speakingVolume = 0,
}) => {
  const {
    user: currentUser,
    openUserProfile,
    reportUser,
    showToast,
    followUser,
    unfollowUser,
    followingIds,
    followersOfUserIds,
    friendIds,
    tournamentTeams,
  } = useApp();

  const [copiedId, setCopiedId] = useState(false);
  const [showGiftWallModal, setShowGiftWallModal] = useState(false);
  const [coupleBorderFailed, setCoupleBorderFailed] = useState(false);
  const [sendRelCard, setSendRelCard] = useState<RelationshipCardDefinition | null>(null);
  const [showAdminControls, setShowAdminControls] = useState<boolean>(
    Boolean((isViewerAdminOrOwner || canAssignRoomAdmin) && targetUser?.id !== currentUserId)
  );
  const [todayDateKey, setTodayDateKey] = useState<string>(() => getTodayDateKey());

  // Real-time Firestore User Profile state
  const [liveUserDoc, setLiveUserDoc] = useState<Partial<User> | null>(null);

  const isTargetCurrentUser = targetUser?.id === currentUserId;
  const isFollowing = Boolean(targetUser?.id && followingIds.includes(targetUser.id));
  const isFriend = Boolean(targetUser?.id && friendIds.includes(targetUser.id));

  // Real-time Firestore counts for targetUser
  const [liveStats, setLiveStats] = useState<{
    friends: number;
    followers: number;
    following: number;
  }>({
    friends: targetUser?.friendsCount || 0,
    followers: targetUser?.followersCount || 0,
    following: targetUser?.followingCount || 0,
  });

  // Watch 24h midnight (12:00 AM) rollover so counters automatically reset to 0 at 12:00 AM
  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => {
      const currentKey = getTodayDateKey();
      setTodayDateKey((prev) => (prev !== currentKey ? currentKey : prev));
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !targetUser?.id) {
      setLiveUserDoc(null);
      return;
    }

    // Subscribe to real-time user profile document in Firestore
    const unsubUserDoc = onSnapshot(
      doc(db, 'users', targetUser.id),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<User>;
          setLiveUserDoc(data);
          // If stored dailyCoinDate is from a previous day, reset in Firestore to 0 for the new 24h cycle
          const currentKey = getTodayDateKey();
          if (
            data.dailyCoinDate &&
            data.dailyCoinDate !== currentKey &&
            ((data.dailyCoinsReceived || 0) > 0 || (data.dailyCoinsSent || 0) > 0) &&
            !targetUser.id.startsWith('u-')
          ) {
            setDoc(
              doc(db, 'users', targetUser.id),
              {
                dailyCoinDate: currentKey,
                dailyCoinsReceived: 0,
                dailyCoinsSent: 0,
              },
              { merge: true }
            ).catch(() => {});
          }
        }
      },
      () => {}
    );

    const unsubFriends = onSnapshot(
      collection(db, 'users', targetUser.id, 'friends'),
      (snap) => setLiveStats((prev) => ({ ...prev, friends: snap.size })),
      () => {}
    );
    const unsubFollowers = onSnapshot(
      collection(db, 'users', targetUser.id, 'followers'),
      (snap) => setLiveStats((prev) => ({ ...prev, followers: snap.size })),
      () => {}
    );
    const unsubFollowing = onSnapshot(
      collection(db, 'users', targetUser.id, 'following'),
      (snap) => setLiveStats((prev) => ({ ...prev, following: snap.size })),
      () => {}
    );

    return () => {
      unsubUserDoc();
      unsubFriends();
      unsubFollowers();
      unsubFollowing();
    };
  }, [isOpen, targetUser?.id]);

  // Report Form State
  const [isReportFormOpen, setIsReportFormOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState<ReportReasonCategory>('inappropriate_language');
  const [reportDetails, setReportDetails] = useState('');
  const [alsoBlockUser, setAlsoBlockUser] = useState(true);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [reportSubmittedTicket, setReportSubmittedTicket] = useState<string | null>(null);

  if (!isOpen || !targetUser) return null;

  // Merge live Firestore user data (or currentUser if viewing self)
  const effectiveUser: User = {
    ...targetUser,
    ...(isTargetCurrentUser ? currentUser : {}),
    ...(liveUserDoc || {}),
    gender:
      (isTargetCurrentUser ? currentUser?.gender : undefined) ||
      liveUserDoc?.gender ||
      targetUser?.gender ||
      'male',
  };

  // Real-time 24h (12:00 AM to 12:00 AM) Daily Coin Receive & Daily Sending counts (resets to 0 at 12:00 AM)
  const seatDailyStats = getEffectiveDailyCoinStats(targetUser, todayDateKey);
  const liveDocDailyStats = getEffectiveDailyCoinStats(liveUserDoc, todayDateKey);
  const currentSelfDailyStats = isTargetCurrentUser
    ? getEffectiveDailyCoinStats(currentUser, todayDateKey)
    : { dailyCoinsReceived: 0, dailyCoinsSent: 0 };

  const dailyCoinReceiveCount = Math.max(
    seatDailyStats.dailyCoinsReceived,
    liveDocDailyStats.dailyCoinsReceived,
    currentSelfDailyStats.dailyCoinsReceived
  );
  const dailyCoinSendingCount = Math.max(
    seatDailyStats.dailyCoinsSent,
    liveDocDailyStats.dailyCoinsSent,
    currentSelfDailyStats.dailyCoinsSent
  );

  const liveFollowersCount = isTargetCurrentUser
    ? Math.max(followersOfUserIds.length, effectiveUser.followersCount || 0)
    : Math.max(liveStats.followers, effectiveUser.followersCount || 0);

  const isTargetSeated = seatIndex !== undefined && seatIndex >= 0;
  const targetPresence =
    isTargetCurrentUser || isTargetSeated
      ? { isOnline: true, label: 'Online', compactLabel: 'Online', relativeOfflineLabel: 'Online', lastSeenMs: Date.now() }
      : getUserPresence(effectiveUser);
  const isTargetOfficialAdmin =
    isMainOfficialRoomAdmin(effectiveUser) ||
    effectiveUser.isOfficialAdmin ||
    effectiveUser.role === 'chatzo_official_admin' ||
    effectiveUser.id.startsWith('admin-');

  const isViewerHostOrAdmin = Boolean(
    isViewerAdminOrOwner ||
    viewerRole === 'owner' ||
    viewerRole === 'admin' ||
    currentUser?.isHost ||
    currentUser?.role === 'host' ||
    currentUser?.role === 'admin' ||
    currentUser?.isAdmin ||
    currentUser?.isOfficialVerified ||
    targetRoomRole === 'owner' ||
    targetRoomRole === 'admin'
  );
  const isHostOrAdminClickingSelf = isViewerHostOrAdmin && isTargetCurrentUser;

  // Real 8-digit serial ID (e.g., 78350001)
  const displayId =
    effectiveUser.uniqueId ||
    (effectiveUser.id.startsWith('u-')
      ? effectiveUser.id.replace('u-', '783501')
      : '78350001');

  // Real-time VIP Progression (Starts at VIP 0; increases strictly from Real-Money Recharges)
  const totalUserExp = getUserVipRechargeExp(effectiveUser);
  const vipProg = calculateVipProgress(totalUserExp);
  const effectiveVipLevel = vipProg.currentLevel;
  const effectiveVipTierConfig = getVipTierByLevel(effectiveVipLevel);

  // Real Couple Check: Only show partner DP when user has actually set a real couple partner
  const hasRealCouple = Boolean(
    effectiveUser.cpPartnerId &&
      effectiveUser.cpPartnerName &&
      effectiveUser.cpPartnerAvatar
  );
  const cpLevel = hasRealCouple ? effectiveUser.cpLevel || 1 : 0;
  const cpLovePoints = hasRealCouple
    ? Number(effectiveUser.cpPoints || 0).toLocaleString()
    : '0';

  const handleCopyId = () => {
    soundEngine.playClick();
    navigator.clipboard?.writeText(displayId);
    setCopiedId(true);
    showToast(`Copied ID: ${displayId}`, 'info');
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleToggleFollow = () => {
    if (!effectiveUser?.id || isTargetCurrentUser) return;
    soundEngine.playClick();
    if (isFollowing) {
      unfollowUser(effectiveUser.id);
    } else {
      followUser(effectiveUser.id, effectiveUser);
    }
  };

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReason) return;

    const chosenOption = REPORT_REASON_OPTIONS.find((o) => o.id === selectedReason);
    const reasonTitle = chosenOption ? chosenOption.label : 'Inappropriate Behavior';

    setIsSubmittingReport(true);
    soundEngine.playClick();

    setTimeout(() => {
      reportUser(effectiveUser.id, reasonTitle, selectedReason, reportDetails, alsoBlockUser);
      const ticket = `REP-${Math.floor(100000 + Math.random() * 900000)}`;
      setReportSubmittedTicket(ticket);
      setIsSubmittingReport(false);
      soundEngine.playSuccess();
      showToast(`Report submitted for @${effectiveUser.name}! Ticket: ${ticket}`, 'success');

      setTimeout(() => {
        setIsReportFormOpen(false);
        setReportSubmittedTicket(null);
        setReportDetails('');
        onClose();
      }, 1800);
    }, 500);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[140] flex items-end justify-center select-none pointer-events-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/30 cursor-pointer z-0"
        />

        {/* Profile Bottom Sheet Dialog */}
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          className={`relative w-full max-w-md rounded-t-[24px] pt-2 pb-3.5 px-3.5 shadow-[0_-10px_40px_rgba(15,23,42,0.16)] z-10 flex flex-col overflow-visible ${
            isHostOrAdminClickingSelf
              ? 'bg-gradient-to-b from-[#2a2b30] via-[#1f2024] to-[#16171a] border-t border-zinc-600/70 text-white shadow-[0_-10px_50px_rgba(0,0,0,0.5)]'
              : 'bg-white border-t border-[#E2E8F0] text-[#0F172A]'
          }`}
        >
          {isReportFormOpen ? (
            /* ========================================================= */
            /* REPORT MISCONDUCT FORM VIEW                               */
            /* ========================================================= */
            <div className="py-2 animate-in fade-in zoom-in-95 duration-200">
              {reportSubmittedTicket ? (
                <div className="py-8 text-center space-y-3">
                  <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="text-base font-black text-[#0F172A]">Misconduct Report Submitted</h3>
                  <p className="text-xs text-[#64748B] max-w-xs mx-auto">
                    Ticket <span className="font-mono text-[#D97706] font-bold">{reportSubmittedTicket}</span> has been sent to moderation.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmitReport} className="space-y-3">
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#E2E8F0]">
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setIsReportFormOpen(false);
                        }}
                        className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#475569] hover:text-[#0F172A] transition cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div>
                        <h4 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                          <ShieldAlert className="w-4 h-4 text-rose-500" />
                          <span>Report User</span>
                        </h4>
                        <p className="text-[10px] text-[#64748B]">
                          @{effectiveUser.name} (ID:{displayId})
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsReportFormOpen(false)}
                      className="text-xs text-[#64748B] hover:text-[#0F172A] px-2 py-1 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 no-scrollbar">
                    {REPORT_REASON_OPTIONS.map((opt) => {
                      const isSelected = selectedReason === opt.id;
                      return (
                        <div
                          key={opt.id}
                          onClick={() => {
                            soundEngine.playClick();
                            setSelectedReason(opt.id);
                          }}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition flex items-start space-x-2 ${
                            isSelected
                              ? 'bg-rose-50 border-rose-400 text-[#0F172A]'
                              : 'bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0] text-[#1E293B]'
                          }`}
                        >
                          <span className="text-base shrink-0 mt-0.5">{opt.icon}</span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold truncate">{opt.label}</span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                            </div>
                            <p className="text-[10px] text-[#64748B] mt-0.5 line-clamp-1">
                              {opt.description}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <textarea
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Additional details (optional)..."
                    rows={2}
                    className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-2.5 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-rose-400 resize-none"
                  />

                  <label className="flex items-center space-x-2 text-xs text-[#475569] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={alsoBlockUser}
                      onChange={(e) => setAlsoBlockUser(e.target.checked)}
                      className="w-3.5 h-3.5 rounded accent-rose-500"
                    />
                    <span className="text-[11px] text-[#475569]">
                      Also block @{effectiveUser.name}
                    </span>
                  </label>

                  <div className="pt-1 flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => setIsReportFormOpen(false)}
                      className="flex-1 py-2.5 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#475569] cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingReport}
                      className="flex-2 py-2.5 px-5 rounded-full bg-gradient-to-r from-rose-500 to-red-600 text-white font-bold text-xs shadow-sm cursor-pointer"
                    >
                      {isSubmittingReport ? 'Submitting...' : 'Submit Report'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            /* ========================================================= */
            /* REAL USER PROFILE DIALOG                                  */
            /* ========================================================= */
            <>
              {/* Top Center Avatar: Tap to open Full Profile */}
              <div className="relative -mt-10 mb-0.5 flex items-center justify-center z-30 pointer-events-none">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onClose();
                    openUserProfile(effectiveUser);
                  }}
                  className="pointer-events-auto cursor-pointer active:scale-95 transition focus:outline-none"
                  title="Open Full Profile"
                >
                  {hasRealCouple ? (
                    <div className="relative flex items-center justify-center">
                      <div className="relative w-[62px] h-[62px] rounded-full p-[2px] bg-gradient-to-tr from-[#d4af37] via-[#fff3a1] to-[#aa7c11] shadow-[0_6px_18px_rgba(15,23,42,0.2)] z-10">
                        <div className="w-full h-full rounded-full overflow-hidden border-2 border-white bg-slate-100">
                          <img
                            src={effectiveUser.avatar}
                            alt={effectiveUser.name}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        {isSeatMuted && (
                          <div className="absolute inset-0 bg-slate-900/55 rounded-full flex items-center justify-center">
                            <MicOff className="w-4 h-4 text-rose-400" />
                          </div>
                        )}
                      </div>

                      <div className="relative z-30 -mx-3 mt-1.5 flex items-center justify-center drop-shadow-[0_2px_8px_rgba(244,114,182,0.85)]">
                        <svg viewBox="0 0 60 44" className="w-9 h-7">
                          <path
                            d="M22 24 C12 14, 4 16, 2 22 C6 24, 12 24, 18 28 C10 28, 6 31, 5 35 C11 35, 17 32, 23 29 Z"
                            fill="#fbbf24"
                            stroke="#fef08a"
                            strokeWidth="1"
                          />
                          <path
                            d="M38 24 C48 14, 56 16, 58 22 C54 24, 48 24, 42 28 C50 28, 54 31, 55 35 C49 35, 43 32, 37 29 Z"
                            fill="#fbbf24"
                            stroke="#fef08a"
                            strokeWidth="1"
                          />
                          <path
                            d="M30 37 C30 37, 16 27, 16 17.5 C16 12.5, 20 9, 24.5 9 C27.2 9, 29.2 10.5, 30 12.5 C30.8 10.5, 32.8 9, 35.5 9 C40 9, 44 12.5, 44 17.5 C44 27, 30 37, 30 37 Z"
                            fill="#ec4899"
                            stroke="#fbcfe8"
                            strokeWidth="2"
                          />
                        </svg>
                      </div>

                      <div className="relative w-[54px] h-[54px] rounded-full p-[2px] bg-gradient-to-tr from-[#f472b6] via-[#fde047] to-[#ec4899] shadow-[0_6px_16px_rgba(15,23,42,0.18)] z-10">
                        <div className="w-full h-full rounded-full overflow-hidden border-2 border-white bg-slate-100">
                          <img
                            src={effectiveUser.cpPartnerAvatar}
                            alt={effectiveUser.cpPartnerName}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <AvatarWithFrame
                      avatarUrl={effectiveUser.avatar}
                      name={effectiveUser.name}
                      frameId={effectiveUser.activeAvatarFrame || effectiveUser.avatarFrame}
                      officialRole={effectiveUser.role}
                      vipLevel={isTargetCurrentUser ? effectiveVipLevel : 0}
                      badgeId={effectiveUser.equippedBadge}
                      wornMedals={effectiveUser.wornMedals}
                      showBadge={isTargetCurrentUser}
                      size={getUserOfficialRoleFrame(effectiveUser) ? 'lg' : 'md'}
                      isSuperAdmin={isUserSuperAdmin(effectiveUser)}
                      isSpeaking={isSpeaking}
                      speakingVolume={speakingVolume}
                    >
                      {isSeatMuted && (
                        <div className="absolute inset-0 bg-slate-900/55 rounded-full flex items-center justify-center">
                          <MicOff className="w-4 h-4 text-rose-400" />
                        </div>
                      )}
                    </AvatarWithFrame>
                  )}
                </button>
              </div>

              {/* Top Action Row: Left 'Gift Wall' Ribbon Pill + Right Compact 'Leave' / Shield / Report */}
              <div className="relative flex items-center justify-between -mt-7 mb-1 z-20">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setShowGiftWallModal(true);
                  }}
                  className="-ml-3.5 pl-3 pr-2.5 py-1 rounded-r-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-bold text-[11px] flex items-center gap-1 shadow-md active:scale-95 transition cursor-pointer"
                >
                  <span>Gift Wall</span>
                  <span className="w-3.5 h-3.5 rounded-full bg-white/20 border border-white/40 flex items-center justify-center text-[8.5px] text-amber-200">
                    ★
                  </span>
                </button>

                <div className="flex items-center gap-1.5">
                  {isTargetCurrentUser && isTargetSeated && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        if (seatIndex !== undefined) {
                          onLeaveSeat?.(seatIndex, effectiveUser);
                        }
                        onClose();
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 shadow-xs active:scale-95 transition cursor-pointer border ${
                        isHostOrAdminClickingSelf
                          ? 'bg-rose-500/20 hover:bg-rose-500/30 border-rose-400/50 text-rose-200'
                          : 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-600'
                      }`}
                      title={`Leave Seat #${(seatIndex ?? 0) + 1}`}
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Leave</span>
                    </button>
                  )}

                  {(isViewerAdminOrOwner || canAssignRoomAdmin) && !isTargetCurrentUser && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setShowAdminControls((prev) => !prev);
                      }}
                      className={`w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer border ${
                        showAdminControls
                          ? 'bg-amber-50 border-amber-400 text-[#D97706]'
                          : 'bg-[#F1F5F9] hover:bg-[#E2E8F0] border-[#E2E8F0] text-[#D97706]'
                      }`}
                      title="Seat & Admin Controls"
                    >
                      <Shield className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {!isTargetCurrentUser && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setIsReportFormOpen(true);
                      }}
                      className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition active:scale-95 cursor-pointer"
                      title="Report User"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-[#64748B]" />
                    </button>
                  )}
                </div>
              </div>

              {/* User Name + Role Badge + Sky Blue Gender/Age Pill */}
              <div className="text-center mt-0.5">
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onClose();
                      openUserProfile(effectiveUser);
                    }}
                    className={`text-[16px] font-extrabold tracking-wide flex items-center gap-1 cursor-pointer hover:underline ${
                      isHostOrAdminClickingSelf
                        ? 'text-amber-200'
                        : effectiveVipLevel >= 6
                        ? 'text-[#D97706]'
                        : effectiveVipLevel >= 1
                        ? 'text-[#B45309]'
                        : 'text-[#0F172A]'
                    }`}
                    title="Open Full Profile"
                  >
                    <span>{effectiveUser.name}</span>
                  </button>
                  <VipBadge
                    vipLevel={effectiveVipLevel}
                    size="xs"
                    variant="compact"
                    interactive
                  />
                  {(() => {
                    const liveTeamInfo = resolveLiveUserTournamentTeam(tournamentTeams, effectiveUser);
                    if (!liveTeamInfo) return null;
                    return (
                      <TournamentTeamTagBadge
                        teamName={liveTeamInfo.team.name}
                        liveRank={liveTeamInfo.liveRank}
                        size="sm"
                      />
                    );
                  })()}
                  <OfficialRoleTagBadge
                    role={effectiveUser.role}
                    email={effectiveUser.email}
                    uniqueId={effectiveUser.uniqueId}
                    size="sm"
                    showRegularUser={true}
                  />
                  {targetRoomRole === 'owner' && (
                    <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[10px] font-black uppercase tracking-wider shadow-xs">
                      👑 Owner
                    </span>
                  )}
                  {(targetRoomRole === 'admin' || (isTargetRoomAdmin && targetRoomRole !== 'owner')) && (
                    <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[10px] font-black uppercase tracking-wider shadow-xs">
                      🛡️ Admin
                    </span>
                  )}
                  <span
                    className={`${
                      effectiveUser.gender === 'female'
                        ? 'bg-[#ff65b3]'
                        : effectiveUser.gender === 'other'
                        ? 'bg-purple-500'
                        : 'bg-[#38bdf8]'
                    } px-2.5 py-0.5 rounded-full text-white text-[10.5px] font-extrabold flex items-center gap-0.5 shadow-xs`}
                  >
                    <span>{effectiveUser.gender === 'female' ? '♀' : effectiveUser.gender === 'other' ? '⚧' : '♂'}</span>
                    <span>{effectiveUser.age || 21}</span>
                  </span>
                </div>

                {/* Real 8-digit Serial ID + Copy + Real Followers + Flag Row */}
                <div className={`flex items-center justify-center gap-2 text-[12px] mt-0.5 font-medium ${isHostOrAdminClickingSelf ? 'text-zinc-300' : 'text-[#64748B]'}`}>
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className={`flex items-center gap-1 transition cursor-pointer ${isHostOrAdminClickingSelf ? 'hover:text-white' : 'hover:text-[#0F172A]'}`}
                    title="Copy User ID"
                  >
                    <span className="tabular-nums">ID:{displayId}</span>
                    {copiedId ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className={`w-3 h-3 ${isHostOrAdminClickingSelf ? 'text-zinc-300' : 'text-[#64748B]'}`} />
                    )}
                  </button>
                  <span className={isHostOrAdminClickingSelf ? 'text-zinc-600' : 'text-[#CBD5E1]'}>|</span>
                  <span className="tabular-nums cursor-default">{liveFollowersCount} Followers</span>
                  <span className={isHostOrAdminClickingSelf ? 'text-zinc-600' : 'text-[#CBD5E1]'}>|</span>
                  <span className="text-sm leading-none">🇮🇳</span>
                </div>

                {/* Real-time Online (with green dot) / Offline Elapsed Time */}
                <div className="flex items-center justify-center gap-1.5 mt-0.5">
                  {targetPresence.isOnline ? (
                    <>
                      <span className="text-[10.5px] font-semibold text-emerald-500">Online</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_6px_rgba(16,185,129,0.75)]" />
                    </>
                  ) : (
                    <span className="text-[10.5px] font-semibold text-[#64748B] tabular-nums">
                      {targetPresence.relativeOfflineLabel}
                    </span>
                  )}
                </div>

                {/* ========================================================= */}
                {/* 3 COMPACT SINGLE-LINE REAL-TIME BOXES:                    */}
                {/* (Level) (Contribution) (Charisma)                         */}
                {/* Contribution & Charisma reset automatically at 12:00 AM   */}
                {/* ========================================================= */}
                <div className="mt-1.5 mx-auto max-w-[310px] grid grid-cols-3 gap-1.5">
                  {/* Box 1: Level */}
                  <div className="rounded-xl bg-[#EEF2FF] border border-indigo-200 px-1.5 py-1 flex flex-col items-center justify-center">
                    <span className="text-[9px] font-bold text-[#4F46E5] tracking-wide">
                      Level
                    </span>
                    <span className="text-[11px] font-black text-[#0F172A] tabular-nums">
                      Lv.{effectiveVipLevel}
                    </span>
                  </div>

                  {/* Box 2: Contribution (Real-Time 24h Daily Sending) */}
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-1.5 py-1 flex flex-col items-center justify-center">
                    <span className="text-[9px] font-bold text-[#D97706] tracking-wide">
                      Contribution
                    </span>
                    <span className="text-[11px] font-black text-[#0F172A] tabular-nums flex items-center gap-0.5">
                      <span className="text-[9.5px] leading-none">💎</span>
                      <span>{dailyCoinSendingCount.toLocaleString()}</span>
                    </span>
                  </div>

                  {/* Box 3: Charisma (Real-Time 24h Daily Coin Receive) */}
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-1.5 py-1 flex flex-col items-center justify-center">
                    <span className="text-[9px] font-bold text-rose-600 tracking-wide">
                      Charisma
                    </span>
                    <span className="text-[11px] font-black text-[#0F172A] tabular-nums flex items-center gap-0.5">
                      <span className="text-[9.5px] leading-none">💖</span>
                      <span>{dailyCoinReceiveCount.toLocaleString()}</span>
                    </span>
                  </div>
                </div>

                {/* ========================================================= */}
                {/* ORNATE COUPLE BORDER CARD (CP CARD)                       */}
                {/* Shows ONLY '+' on the right slot until real couple is set */}
                {/* ========================================================= */}
                <div
                  role={!hasRealCouple ? 'button' : undefined}
                  tabIndex={!hasRealCouple ? 0 : undefined}
                  onClick={() => {
                    if (!hasRealCouple) {
                      soundEngine.playClick();
                      setSendRelCard(RELATIONSHIP_CARDS_BY_TYPE.cp);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (!hasRealCouple && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      soundEngine.playClick();
                      setSendRelCard(RELATIONSHIP_CARDS_BY_TYPE.cp);
                    }
                  }}
                  className={`relative mt-0.5 -mx-2 w-[calc(100%+16px)] aspect-[2720/1450] select-none bg-transparent ${
                    !hasRealCouple ? 'cursor-pointer active:scale-[0.99] transition' : ''
                  }`}
                >
                  {/* Ornate Couple Border Artwork */}
                  {!coupleBorderFailed ? (
                    <img
                      src="/assets/relationship-cards/ornate_couple_border_clean.png"
                      alt="Couple Border"
                      referrerPolicy="no-referrer"
                      onError={() => setCoupleBorderFailed(true)}
                      className="absolute inset-0 w-full h-full object-fill pointer-events-none drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
                    />
                  ) : (
                    <div className="absolute inset-0 pointer-events-none border-4 border-amber-300/80 rounded-2xl bg-[radial-gradient(circle_at_50%_50%,rgba(244,63,94,0.22),rgba(30,11,48,0.92))]" />
                  )}

                  {/* Top Banner Ribbon Text: "Lv. X Couple" */}
                  <div
                    className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 flex items-center justify-center"
                    style={{ top: '58.5%' }}
                  >
                    <span className="text-[10.5px] sm:text-[11.5px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] tracking-wide whitespace-nowrap">
                      Lv. {cpLevel} Couple
                    </span>
                  </div>

                  {/* Left Circle -> Target User Avatar & Name */}
                  <div
                    className="absolute z-10 flex items-center justify-center aspect-square rounded-full overflow-hidden border-2 border-pink-300/60 shadow-inner bg-purple-950"
                    style={{
                      left: '26.2%',
                      top: '51.5%',
                      width: '12.5%',
                      transform: 'translate(-50%, -50%)',
                    }}
                  >
                    <img
                      src={effectiveUser.avatar}
                      alt={effectiveUser.name}
                      className="w-full h-full rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div
                    className="absolute z-20 text-center"
                    style={{
                      left: '26.2%',
                      top: '64.5%',
                      transform: 'translateX(-50%)',
                    }}
                  >
                    <span className="text-[10px] sm:text-[11px] font-extrabold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] max-w-[90px] truncate block">
                      {effectiveUser.name}
                    </span>
                  </div>

                  {/* Right Circle -> Partner Avatar / '+' / Send CP Card */}
                  <div
                    className="absolute z-10 flex items-center justify-center aspect-square rounded-full overflow-hidden border-2 border-pink-300/60 shadow-inner bg-purple-950"
                    style={{
                      left: '73.8%',
                      top: '51.5%',
                      width: '12.5%',
                      transform: 'translate(-50%, -50%)',
                    }}
                  >
                    {hasRealCouple ? (
                      <img
                        src={effectiveUser.cpPartnerAvatar}
                        alt={effectiveUser.cpPartnerName}
                        className="w-full h-full rounded-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-black/50 flex items-center justify-center text-pink-300 hover:bg-pink-500/20 transition">
                        <Plus className="w-4 h-4 stroke-[2.8]" />
                      </div>
                    )}
                  </div>
                  <div
                    className="absolute z-20 text-center"
                    style={{
                      left: '73.8%',
                      top: '64.5%',
                      transform: 'translateX(-50%)',
                    }}
                  >
                    <span className="text-[10px] sm:text-[11px] font-extrabold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] max-w-[90px] truncate block">
                      {hasRealCouple ? effectiveUser.cpPartnerName : 'Send CP Card'}
                    </span>
                  </div>

                  {/* Bottom Intimacy Score */}
                  <div
                    className="absolute z-20 flex items-center justify-center"
                    style={{
                      left: '50%',
                      top: '73.5%',
                      transform: 'translate(-50%, -50%)',
                    }}
                  >
                    <span className="text-[10px] font-black text-white tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {cpLovePoints}
                    </span>
                  </div>
                </div>
              </div>

              {/* ========================================================= */}
              {/* COLLAPSIBLE SEAT & ADMIN CONTROLS (IF SHIELD CLICKED)     */}
              {/* ========================================================= */}
              {showAdminControls && (isViewerAdminOrOwner || canAssignRoomAdmin) && !isTargetCurrentUser && (
                <div className="mt-2 pt-2 border-t border-[#E2E8F0] animate-in fade-in duration-150">
                  <div className="space-y-1.5">
                      {isTargetOfficialAdmin ||
                      (viewerRole === 'admin' &&
                        (targetRoomRole === 'owner' || targetRoomRole === 'admin' || isTargetRoomAdmin)) ? (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-center text-[11px] font-bold text-amber-800">
                          🛡️ {targetRoomRole === 'owner' ? 'Room Owner' : 'Room Admin'} Protected — Admins cannot mute, remove, or kick Owner/Admins
                        </div>
                      ) : isViewerAdminOrOwner ? (
                        <div className={`grid ${viewerRole === 'owner' ? 'grid-cols-4' : 'grid-cols-3'} gap-1.5`}>
                          <button
                            type="button"
                            disabled={!isTargetSeated}
                            onClick={() => {
                              soundEngine.playClick();
                              if (isTargetSeated && seatIndex !== undefined) {
                                onLeaveSeat?.(seatIndex, effectiveUser);
                              }
                              onClose();
                            }}
                            className={`p-2 rounded-xl border flex flex-col items-center text-center transition ${
                              isTargetSeated
                                ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700 cursor-pointer'
                                : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] opacity-60 cursor-not-allowed'
                            }`}
                          >
                            <LogOut className="w-4 h-4 mb-0.5 text-rose-500" />
                            <span className="text-[10px] font-bold">Remove</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              onKickUser?.(effectiveUser, 30);
                              onClose();
                            }}
                            className="p-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[#D97706] flex flex-col items-center text-center cursor-pointer transition"
                          >
                            <UserX className="w-4 h-4 mb-0.5 text-[#F59E0B]" />
                            <span className="text-[10px] font-bold">Kick/Ban</span>
                          </button>

                          <button
                            type="button"
                            disabled={!isTargetSeated}
                            onClick={() => {
                              soundEngine.playClick();
                              if (isTargetSeated && seatIndex !== undefined) {
                                onToggleMute?.(seatIndex, effectiveUser);
                              }
                            }}
                            className={`p-2 rounded-xl border flex flex-col items-center text-center transition ${
                              isTargetSeated
                                ? 'bg-[#EEF2FF] hover:bg-indigo-100 border-indigo-200 text-[#4F46E5] cursor-pointer'
                                : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] opacity-60 cursor-not-allowed'
                            }`}
                          >
                            {isSeatMuted ? (
                              <Mic className="w-4 h-4 mb-0.5 text-emerald-600" />
                            ) : (
                              <MicOff className="w-4 h-4 mb-0.5 text-[#4F46E5]" />
                            )}
                            <span className="text-[10px] font-bold">
                              {isSeatMuted ? 'Unmute' : 'Mute'}
                            </span>
                          </button>

                          {viewerRole === 'owner' && (
                            <button
                              type="button"
                              disabled={!isTargetSeated}
                              onClick={() => {
                                soundEngine.playClick();
                                if (isTargetSeated && seatIndex !== undefined) {
                                  onLockSeatAndRemove?.(seatIndex, effectiveUser);
                                }
                                onClose();
                              }}
                              className={`p-2 rounded-xl border flex flex-col items-center text-center transition ${
                                isTargetSeated
                                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-[#0F172A] cursor-pointer'
                                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] opacity-60 cursor-not-allowed'
                              }`}
                            >
                              <Lock className="w-4 h-4 mb-0.5 text-[#475569]" />
                              <span className="text-[10px] font-bold">Lock Seat</span>
                            </button>
                          )}
                        </div>
                      ) : null}

                      {canAssignRoomAdmin &&
                        onToggleRoomAdmin &&
                        targetRoomRole !== 'owner' &&
                        !isMainOfficialRoomAdmin(effectiveUser) && (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              onToggleRoomAdmin(effectiveUser);
                            }}
                            className={`w-full py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                              isTargetRoomAdmin || targetRoomRole === 'admin'
                                ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                                : 'bg-amber-50 border-amber-300 text-[#D97706] hover:bg-amber-100'
                            }`}
                          >
                            <Shield className="w-3.5 h-3.5" />
                            <span>
                              {isTargetRoomAdmin || targetRoomRole === 'admin'
                                ? 'Remove Admin Status'
                                : '👑 Promote to Admin'}
                            </span>
                          </button>
                        )}
                  </div>
                </div>
              )}

              {/* ========================================================= */}
              {/* BOTTOM ACTION BAR (No Edit Frames/Profile Section):       */}
              {/* Left: (@) Button + (🎁) Button | Right: Follow CTA        */}
              {/* ========================================================= */}
              <div className="mt-2.5 flex items-center gap-2.5">
                {/* @ Mention Circular Button */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onMention(effectiveUser);
                    onClose();
                  }}
                  className="w-10 h-10 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] text-[#0F172A] flex items-center justify-center transition active:scale-90 cursor-pointer shrink-0"
                  title={`Mention @${effectiveUser.name}`}
                >
                  <AtSign className="w-4 h-4 stroke-[2.2]" />
                </button>

                {/* 🎁 Send Gift Circular Button */}
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSendGift(effectiveUser);
                    onClose();
                  }}
                  className="w-10 h-10 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] text-[#0F172A] flex items-center justify-center transition active:scale-90 cursor-pointer shrink-0"
                  title={`Send Gift to ${effectiveUser.name}`}
                >
                  <Gift className="w-4 h-4 stroke-[2]" />
                </button>

                {/* Wide Follow / My Profile Pill Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (isTargetCurrentUser) {
                      soundEngine.playClick();
                      onClose();
                      openUserProfile(effectiveUser);
                    } else {
                      handleToggleFollow();
                    }
                  }}
                  className={`flex-1 h-10 rounded-full font-extrabold text-[14px] flex items-center justify-center gap-1 transition active:scale-98 cursor-pointer ${
                    isTargetCurrentUser
                      ? isHostOrAdminClickingSelf
                        ? 'bg-zinc-700/80 hover:bg-zinc-600/90 text-zinc-100 border border-zinc-500/60'
                        : 'bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] border border-[#E2E8F0]'
                      : isFollowing
                      ? 'bg-[#EEF2FF] text-[#4F46E5] border border-indigo-200'
                      : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white shadow-md'
                  }`}
                >
                  {isTargetCurrentUser ? (
                    <span>My Profile</span>
                  ) : isFollowing ? (
                    <>
                      <Check className="w-4 h-4 stroke-[2.8]" />
                      <span>{isFriend ? 'Friends' : 'Following'}</span>
                    </>
                  ) : (
                    <span>+ Follow</span>
                  )}
                </button>
              </div>
            </>
          )}
        </motion.div>

        {/* Gift Wall Modal (Shows all 18 Gift Wall gifts + received CP Exclusive gifts) */}
        <GiftWallModal
          isOpen={showGiftWallModal}
          onClose={() => setShowGiftWallModal(false)}
          userId={effectiveUser.id}
          userName={effectiveUser.name}
          userAvatar={effectiveUser.avatar}
          giftWall={effectiveUser.giftWall}
        />

        <SendRelationshipCardModal
          card={sendRelCard}
          initialRecipient={isTargetCurrentUser ? null : effectiveUser}
          onClose={() => setSendRelCard(null)}
        />
      </div>
    </AnimatePresence>
  );
};
