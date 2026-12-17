import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Crown,
  Trophy,
  Gem,
  Radio,
  Sparkles,
  Check,
  Zap,
  Users,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { Room, User } from '../../types';
import { isFakeUserId, isFakeUserRecord } from '../../services/userService';
import { AvatarWithFrame } from '../common/AvatarWithFrame';
import {
  MONTHLY_TOP_CATEGORIES,
  MonthlyTopCategory,
  MonthlyTopFrameConfig,
  getMonthlyTopFrame,
} from '../../config/monthlyTopFrames';
import { soundEngine } from '../../utils/soundEffects';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

interface MonthlyCategoryLeaderboardModalProps {
  category: MonthlyTopCategory | null;
  liveRooms?: Room[];
  onClose: () => void;
}

interface LeaderboardEntry {
  id: string;
  name: string;
  avatar: string;
  subtitle: string;
  score: number;
  metricValue: string;
  vipLevel?: number;
  username?: string;
  room?: Room;
  userObj?: User;
}

const DEFAULT_AVATAR = DEFAULT_AVATAR_DATA_URI;

function formatInr(amount: number): string {
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)}L`;
  return `₹${Math.round(amount).toLocaleString()}`;
}

export const MonthlyCategoryLeaderboardModal: React.FC<MonthlyCategoryLeaderboardModalProps> = ({
  category,
  liveRooms,
  onClose,
}) => {
  const {
    user,
    rooms: contextRooms,
    vipLeaderboard,
    tournamentPlayerRankings,
    updateUser,
    enterRoom,
    openUserProfile,
    setCurrentScreen,
    showToast,
  } = useApp();

  const [firestoreUsers, setFirestoreUsers] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Live real-time Firestore subscription when a user-based leaderboard modal is open
  useEffect(() => {
    if (!category || category === 'monthly_broad_owner') return;
    setLoadingUsers(true);

    const sortField =
      category === 'monthly_tournament' ? 'tournamentPoints' : 'totalVipSpendInr';
    const q = query(collection(db, 'users'), orderBy(sortField, 'desc'), limit(80));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const realList: User[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as Record<string, unknown>;
          const uid = String(data.id || docSnap.id || '').trim();
          if (!uid || isFakeUserId(uid) || isFakeUserRecord(uid, data)) return;
          realList.push({
            ...(data as unknown as User),
            id: uid,
            name: String(data.name || 'Chatzo User'),
            avatar: String(data.avatar || DEFAULT_AVATAR),
          });
        });
        setFirestoreUsers(realList);
        setLoadingUsers(false);
      },
      () => {
        setLoadingUsers(false);
      }
    );

    return () => {
      unsub();
    };
  }, [category]);

  const activeCategoryMeta = useMemo(() => {
    if (!category) return MONTHLY_TOP_CATEGORIES[0];
    return MONTHLY_TOP_CATEGORIES.find((c) => c.id === category) || MONTHLY_TOP_CATEGORIES[0];
  }, [category]);

  // Combined real rooms list (prefers liveRooms from HomeScreen + contextRooms)
  const mergedRooms = useMemo(() => {
    const map = new Map<string, Room>();
    const addRoom = (r: Room) => {
      if (!r?.id || !r.host?.id) return;
      if (isFakeUserId(r.host.id)) return;
      map.set(r.id, r);
    };
    contextRooms.forEach(addRoom);
    (liveRooms || []).forEach(addRoom);
    return Array.from(map.values());
  }, [contextRooms, liveRooms]);

  // Build ranked real leaderboard entries per category (Zero fake IDs)
  const entries = useMemo<LeaderboardEntry[]>(() => {
    if (!category) return [];

    if (category === 'monthly_recharge') {
      const byId = new Map<string, LeaderboardEntry>();

      const upsert = (
        id: string,
        name: string,
        avatar: string,
        spendInr: number,
        coinsSpent: number,
        subtitle: string,
        vipLevel?: number,
        username?: string,
        userObj?: User
      ) => {
        if (!id || isFakeUserId(id)) return;
        const score = spendInr > 0 ? spendInr : Math.floor(coinsSpent / 100);
        const existing = byId.get(id);
        if (!existing || score > existing.score) {
          byId.set(id, {
            id,
            name: name || 'Chatzo User',
            avatar: avatar || DEFAULT_AVATAR,
            subtitle: subtitle || 'India',
            score,
            metricValue: spendInr > 0 ? formatInr(spendInr) : `💎 ${coinsSpent.toLocaleString()}`,
            vipLevel,
            username,
            userObj,
          });
        }
      };

      firestoreUsers.forEach((u) => {
        upsert(
          u.id,
          u.name,
          u.avatar,
          Number(u.totalVipSpendInr || 0),
          Number(u.totalCoinsSpent || 0),
          u.state || (u.username ? `@${u.username}` : 'India'),
          u.vipLevel,
          u.username,
          u
        );
      });

      vipLeaderboard.forEach((v) => {
        if (!v.userId || isFakeUserId(v.userId)) return;
        upsert(
          v.userId,
          v.name,
          v.avatar,
          Number(v.totalVipSpendInr || 0),
          0,
          v.state || 'India',
          v.vipLevel
        );
      });

      if (user?.id && !isFakeUserId(user.id)) {
        upsert(
          user.id,
          user.name,
          user.avatar,
          Number(user.totalVipSpendInr || 0),
          Number(user.totalCoinsSpent || 0),
          user.state || (user.username ? `@${user.username}` : 'India'),
          user.vipLevel,
          user.username,
          user
        );
      }

      return Array.from(byId.values())
        .sort((a, b) => b.score - a.score || (b.vipLevel || 0) - (a.vipLevel || 0))
        .slice(0, 20);
    }

    if (category === 'monthly_tournament') {
      const byId = new Map<string, LeaderboardEntry>();

      const upsert = (
        id: string,
        name: string,
        avatar: string,
        points: number,
        subtitle: string,
        vipLevel?: number,
        username?: string,
        userObj?: User
      ) => {
        if (!id || isFakeUserId(id)) return;
        const existing = byId.get(id);
        if (!existing || points > existing.score) {
          byId.set(id, {
            id,
            name: name || 'Tournament Player',
            avatar: avatar || DEFAULT_AVATAR,
            subtitle: subtitle || 'All-India Contender',
            score: points,
            metricValue: `${Math.round(points).toLocaleString()} pts`,
            vipLevel,
            username,
            userObj,
          });
        }
      };

      firestoreUsers.forEach((u) => {
        const pts = Math.max(0, Math.floor(Number(u.tournamentPoints || 0)));
        if (pts <= 0) return;
        upsert(
          u.id,
          u.name,
          u.avatar,
          pts,
          u.state || (u.username ? `@${u.username}` : 'All-India Contender'),
          u.vipLevel,
          u.username,
          u
        );
      });

      tournamentPlayerRankings.forEach((p) => {
        if (!p.userId || isFakeUserId(p.userId)) return;
        const pts = Math.max(0, Math.floor(Number(p.tournamentPoints || 0)));
        if (pts <= 0) return;
        upsert(
          p.userId,
          p.name,
          p.avatar,
          pts,
          p.teamName || 'Tournament Squad',
          p.vipLevel
        );
      });

      if (user?.id && !isFakeUserId(user.id)) {
        const pts = Math.max(0, Math.floor(Number(user.tournamentPoints || 0)));
        if (pts > 0) {
          upsert(
            user.id,
            user.name,
            user.avatar,
            pts,
            user.state || 'All-India Contender',
            user.vipLevel,
            user.username,
            user
          );
        }
      }

      return Array.from(byId.values())
        .sort((a, b) => b.score - a.score)
        .slice(0, 20);
    }

    // monthly_broad_owner: Rank real chatrooms deduplicated by host.id
    const byHost = new Map<string, LeaderboardEntry>();
    mergedRooms.forEach((r) => {
      const host = r.host;
      if (!host?.id || isFakeUserId(host.id)) return;
      const score =
        Number(r.exp || 0) +
        Number(host.charisma || 0) +
        Number(r.level || 1) * 5000 +
        Number(r.onlineCount || 0) * 150 +
        Number(r.followersCount || 0) * 20;

      const existing = byHost.get(host.id);
      if (!existing || score > existing.score) {
        byHost.set(host.id, {
          id: host.id,
          name: host.name || r.title || 'Room Host',
          avatar: host.avatar || r.coverImage || DEFAULT_AVATAR,
          subtitle: `${r.title} • Lv.${r.level || 1}`,
          score,
          metricValue: `${Math.round(score).toLocaleString()} XP`,
          vipLevel: host.vipLevel,
          username: host.username,
          room: r,
          userObj: host,
        });
      }
    });

    return Array.from(byHost.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
  }, [category, firestoreUsers, vipLeaderboard, tournamentPlayerRankings, mergedRooms, user]);

  if (!category) return null;

  const currentEquippedFrame = user.activeAvatarFrame || user.avatarFrame;

  const handleEquipFrame = (frame: MonthlyTopFrameConfig) => {
    soundEngine.playSuccess();
    updateUser({
      avatarFrame: frame.frameId,
      activeAvatarFrame: frame.frameId,
    });
    showToast(`✨ ${frame.title} frame equipped on your DP!`, 'success');
  };

  // Visual theme per leaderboard
  const theme =
    category === 'monthly_recharge'
      ? {
          title: 'Recharge Carnival & Leaderboard',
          badge: '100% EXTRA RECHARGE',
          subtitle: 'Live Monthly Top Recharge Ranking + Top 3 Recharge Frames',
          border: 'border-[#E2E8F0]',
          headerBg: 'from-[#FFF1F2] via-[#F5F3FF] to-[#EEF2FF]',
          accentText: 'text-rose-600',
          icon: <Gem className="w-4 h-4 text-[#F59E0B]" />,
        }
      : category === 'monthly_tournament'
      ? {
          title: 'Tournament Ranking Leaderboard',
          badge: 'TOURNAMENT RANKING',
          subtitle: 'Live Monthly Top Tournament Users + Top 3 Tournament Frames',
          border: 'border-[#E2E8F0]',
          headerBg: 'from-[#F5F3FF] via-[#EEF2FF] to-[#ECFEFF]',
          accentText: 'text-indigo-600',
          icon: <Trophy className="w-4 h-4 text-[#F59E0B]" />,
        }
      : {
          title: 'Monthly Top Ranking Leaderboard',
          badge: 'TOP BROAD OWNERS',
          subtitle: 'Live Monthly Top Broad Owners + Top 3 Broad Owner Frames',
          border: 'border-[#E2E8F0]',
          headerBg: 'from-[#ECFDF5] via-[#EEF2FF] to-[#ECFEFF]',
          accentText: 'text-emerald-600',
          icon: <Radio className="w-4 h-4 text-[#10B981]" />,
        };

  // Olympic Podium slots: Left = 2nd, Center = 1st, Right = 3rd
  const podiumSlots: Array<{ rank: 1 | 2 | 3; entry?: LeaderboardEntry; posLabel: string }> = [
    { rank: 2, entry: entries[1], posLabel: '2ND (Left)' },
    { rank: 1, entry: entries[0], posLabel: '1ST (Center)' },
    { rank: 3, entry: entries[2], posLabel: '3RD (Right)' },
  ];

  const handleOpenProfile = (entry?: LeaderboardEntry) => {
    if (!entry) return;
    soundEngine.playClick();
    if (entry.userObj) {
      openUserProfile(entry.userObj);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/40 backdrop-blur-sm select-none animate-in fade-in"
      onClick={onClose}
    >
      <div
        className={`relative w-full max-w-md max-h-[90vh] overflow-y-auto no-scrollbar [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] rounded-3xl bg-[#F8FAFC] border ${theme.border} shadow-[0_16px_48px_rgba(15,23,42,0.16)]`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Modal Header */}
        <div
          className={`sticky top-0 z-20 bg-gradient-to-r ${theme.headerBg} px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between backdrop-blur-md`}
        >
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0 shadow-2xs">
              {theme.icon}
            </div>
            <div className="min-w-0">
              <span className="inline-block text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                {theme.badge}
              </span>
              <h3 className="text-xs font-black text-[#0F172A] truncate mt-0.5">{theme.title}</h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 space-y-4">
          {/* Recharge Carnival Bonus Banner (ONLY inside Recharge Carnival Leaderboard) */}
          {category === 'monthly_recharge' && (
            <div className="rounded-2xl p-3 bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center space-x-1.5">
                    <Zap className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                    <span className="text-[11px] font-black text-[#0F172A]">
                      Recharge Carnival • 100% Extra Bonus
                    </span>
                  </div>
                  <p className="text-[10px] text-[#64748B] mt-0.5">
                    Top 3 Monthly Rechargers unlock exclusive animated TOP1 / TOP2 / TOP3 Recharge Frames!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onClose();
                    setCurrentScreen('wallet');
                  }}
                  className="shrink-0 px-3 py-2 rounded-xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white font-black text-[10px] shadow-sm hover:brightness-105 active:scale-95 transition cursor-pointer flex items-center space-x-1"
                >
                  <span>Recharge</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center text-[9px]">
                <div className="rounded-xl bg-amber-50 border border-amber-200 py-1.5 px-1">
                  <span className="text-amber-800 font-black block">₹100+</span>
                  <span className="text-[#64748B]">+50K Bonus</span>
                </div>
                <div className="rounded-xl bg-indigo-50 border border-indigo-200 py-1.5 px-1">
                  <span className="text-indigo-700 font-black block">₹500+</span>
                  <span className="text-[#64748B]">Supercar Gift</span>
                </div>
                <div className="rounded-xl bg-violet-50 border border-violet-200 py-1.5 px-1">
                  <span className="text-violet-700 font-black block">₹1,000+</span>
                  <span className="text-[#64748B]">Royal Crown</span>
                </div>
              </div>
            </div>
          )}

          {/* Tournament Quick Arena CTA (ONLY inside Tournament Ranking Leaderboard) */}
          {category === 'monthly_tournament' && (
            <div className="rounded-2xl p-3 bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-black text-[#0F172A] block">
                  🏆 All-India Tournament Rankings
                </span>
                <p className="text-[10px] text-[#64748B] mt-0.5">
                  Top 3 Tournament Users win animated TOP1 / TOP2 / TOP3 Tournament Frames!
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onClose();
                  setCurrentScreen('tournament');
                }}
                className="shrink-0 px-3 py-2 rounded-xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white font-black text-[10px] shadow-sm hover:brightness-105 active:scale-95 transition cursor-pointer flex items-center space-x-1"
              >
                <span>Arena</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* CATEGORY'S 3 ANIMATED REWARD FRAMES (2ND Left • 1ST Center • 3RD Right) */}
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-3 space-y-2.5 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span className="text-[11px] font-black text-[#0F172A]">
                  {activeCategoryMeta.icon} {activeCategoryMeta.title} Frames
                </span>
              </div>
              <span className="text-[9px] text-indigo-600 font-bold">Tap to equip</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {activeCategoryMeta.podiumFrames.map((frame, idx) => {
                const isEquipped = currentEquippedFrame === frame.frameId;
                const posLabel =
                  idx === 1 ? '1ST (Center)' : idx === 0 ? '2ND (Left)' : '3RD (Right)';
                return (
                  <button
                    key={frame.frameId}
                    type="button"
                    onClick={() => handleEquipFrame(frame)}
                    className={`rounded-2xl p-2 flex flex-col items-center justify-between transition active:scale-95 cursor-pointer border relative ${
                      isEquipped
                        ? 'bg-amber-50 border-amber-400 shadow-sm'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-indigo-300'
                    }`}
                  >
                    {idx === 1 && (
                      <Crown className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B] mb-0.5" />
                    )}
                    <AvatarWithFrame
                      avatarUrl={user.avatar || DEFAULT_AVATAR}
                      name={user.name}
                      frameId={frame.frameId}
                      size="md"
                      showBadge={false}
                    />
                    <span
                      className={`mt-1.5 text-[9px] font-black ${
                        idx === 1 ? 'text-amber-700' : 'text-[#0F172A]'
                      }`}
                    >
                      {posLabel}
                    </span>
                    {isEquipped && (
                      <span className="mt-0.5 inline-flex items-center space-x-0.5 text-[8px] font-black text-[#10B981]">
                        <Check className="w-2.5 h-2.5" />
                        <span>Equipped</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* LIVE TOP 3 OLYMPIC PODIUM (Left: 2nd | Center: 1st | Right: 3rd) */}
          <div className="rounded-2xl bg-gradient-to-b from-[#EEF2FF] via-white to-white border border-[#E2E8F0] p-3 space-y-2.5 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black text-[#0F172A] flex items-center space-x-1.5">
                <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>Live Top 3 Podium</span>
              </span>
              <span className="text-[9px] text-[#64748B] font-semibold">
                Left: 2nd • Center: 1st • Right: 3rd
              </span>
            </div>

            {loadingUsers && entries.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center text-[#64748B] space-y-2">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                <span className="text-[10px] font-bold">Loading live rankings...</span>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 items-end pt-2">
                {podiumSlots.map(({ rank, entry, posLabel }) => {
                  const frame = getMonthlyTopFrame(category, rank);
                  const isCenter = rank === 1;
                  return (
                    <div
                      key={rank}
                      onClick={() => {
                        if (entry?.room) {
                          soundEngine.playClick();
                          onClose();
                          enterRoom(entry.room);
                        } else if (entry?.userObj) {
                          handleOpenProfile(entry);
                        }
                      }}
                      className={`rounded-2xl p-2 flex flex-col items-center text-center border transition ${
                        entry ? 'cursor-pointer hover:border-indigo-300' : 'opacity-70'
                      } ${
                        isCenter
                          ? 'bg-gradient-to-b from-amber-50 to-white border-amber-300 pb-3 -mt-2 shadow-sm'
                          : 'bg-[#F8FAFC] border-[#E2E8F0]'
                      }`}
                    >
                      {isCenter && (
                        <Crown className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B] mb-1 animate-bounce" />
                      )}
                      {entry ? (
                        <>
                          <AvatarWithFrame
                            avatarUrl={entry.avatar}
                            name={entry.name}
                            frameId={frame.frameId}
                            size={isCenter ? 'lg' : 'md'}
                            showBadge={false}
                          />
                          <p className="text-[10px] font-black text-[#0F172A] truncate w-full mt-1.5">
                            {entry.name}
                          </p>
                          <p className="text-[9px] font-mono font-black text-amber-700 truncate w-full tabular-nums">
                            {entry.metricValue}
                          </p>
                          <p className="text-[8px] text-[#64748B] truncate w-full">
                            {entry.subtitle}
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="w-12 h-12 rounded-full bg-white border border-dashed border-slate-300 flex items-center justify-center text-[#64748B] text-xs font-black">
                            #{rank}
                          </div>
                          <p className="text-[9px] font-bold text-[#0F172A] mt-2">Open Slot</p>
                          <p className="text-[8px] text-[#64748B]">{posLabel}</p>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* FULL REAL RANKING LIST */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-black text-[#0F172A] flex items-center space-x-1.5">
                <Users className="w-3.5 h-3.5 text-indigo-600" />
                <span>Full Monthly Leaderboard ({entries.length})</span>
              </span>
              <span className={`text-[9px] font-bold ${theme.accentText}`}>Live Rankings</span>
            </div>

            {entries.length === 0 && !loadingUsers ? (
              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-6 text-center space-y-1.5">
                <p className="text-xs font-black text-[#0F172A]">No active rankings yet</p>
                <p className="text-[10px] text-[#64748B]">
                  {category === 'monthly_broad_owner'
                    ? 'Start a live voice chatroom to claim #1 Broad Owner!'
                    : 'Participate now to take the #1 spot on the leaderboard!'}
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {entries.map((item, idx) => {
                  const rank = idx + 1;
                  const isSelf = item.id === user.id;
                  const topFrameId =
                    rank <= 3
                      ? getMonthlyTopFrame(category, rank as 1 | 2 | 3).frameId
                      : undefined;

                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (item.room) {
                          soundEngine.playClick();
                          onClose();
                          enterRoom(item.room);
                        } else if (item.userObj) {
                          handleOpenProfile(item);
                        }
                      }}
                      className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 transition cursor-pointer shadow-2xs ${
                        rank === 1
                          ? 'bg-amber-50/60 border-amber-300'
                          : rank === 2
                          ? 'bg-white border-slate-300'
                          : rank === 3
                          ? 'bg-white border-amber-200'
                          : 'bg-white border-[#E2E8F0] hover:border-indigo-300'
                      } ${isSelf ? 'ring-1 ring-indigo-500' : ''}`}
                    >
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <div
                          className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0 ${
                            rank === 1
                              ? 'bg-[#F59E0B] text-white'
                              : rank === 2
                              ? 'bg-slate-300 text-slate-900'
                              : rank === 3
                              ? 'bg-amber-700 text-white'
                              : 'bg-slate-100 text-[#64748B] border border-[#E2E8F0]'
                          }`}
                        >
                          #{rank}
                        </div>

                        {topFrameId ? (
                          <AvatarWithFrame
                            avatarUrl={item.avatar}
                            name={item.name}
                            frameId={topFrameId}
                            size="sm"
                            showBadge={false}
                            className="shrink-0"
                          />
                        ) : (
                          <img
                            src={item.avatar}
                            alt={item.name}
                            className="w-9 h-9 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                          />
                        )}

                        <div className="min-w-0">
                          <div className="flex items-center space-x-1">
                            <span className="text-[11px] font-black text-[#0F172A] truncate">
                              {item.name}
                            </span>
                            {isSelf && (
                              <span className="px-1 py-0.2 rounded bg-indigo-600 text-white text-[8px] font-black shrink-0">
                                YOU
                              </span>
                            )}
                          </div>
                          <p className="text-[9.5px] text-[#64748B] truncate">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        <div className="text-right">
                          <span className="text-[11px] font-black font-mono text-amber-700 block tabular-nums">
                            {item.metricValue}
                          </span>
                          {item.vipLevel ? (
                            <span className="text-[8.5px] text-[#64748B] font-bold">
                              VIP {item.vipLevel}
                            </span>
                          ) : null}
                        </div>

                        {item.room && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              soundEngine.playClick();
                              onClose();
                              enterRoom(item.room!);
                            }}
                            className="px-2.5 py-1 rounded-xl bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white text-[9.5px] font-black shadow-xs hover:brightness-105 active:scale-95 transition cursor-pointer"
                          >
                            Join
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
