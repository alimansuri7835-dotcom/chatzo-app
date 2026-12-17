import React, { useEffect, useState } from 'react';
import {
  X,
  Gift,
  Clock,
  Users,
  Crown,
  Sparkles,
  CheckCircle2,
  Armchair,
  Trophy,
  Lock,
  Flame,
  Box,
  Heart,
  Check,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import {
  ROOM_LEVELS,
  calculateRoomLevelProgress,
  RoomDailyTaskId,
} from '../../config/roomLevels';
import { evaluateRoomDailyTasks } from '../../services/roomLevelService';
import { RoomLevelBadge, RoomLevelEmblem } from '../common/RoomLevelBadge';
import { VipBadge } from '../common/VipBadge';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { User } from '../../types';

interface RoomTasksModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'tasks' | 'members';
  liveRoomMembers?: User[];
  onSelectMember?: (member: User) => void;
  onOpenGiftModal?: () => void;
  onOpenChestModal?: () => void;
  onOpenInviteModal?: () => void;
}

export const RoomTasksModal: React.FC<RoomTasksModalProps> = ({
  isOpen,
  onClose,
  mode = 'tasks',
  liveRoomMembers = [],
  onSelectMember,
  onOpenGiftModal,
  onOpenChestModal,
  onOpenInviteModal,
}) => {
  const {
    user,
    activeRoom,
    roomFollowers,
    roomAdmins,
    followRoom,
    unfollowRoom,
    isRoomFollowed,
    openUserProfile,
    showToast,
  } = useApp();
  const [activeTab, setActiveTab] = useState<'primary' | 'roadmap'>('primary');

  useEffect(() => {
    if (isOpen) {
      setActiveTab('primary');
    }
  }, [isOpen, mode]);

  if (!isOpen || !activeRoom) return null;

  const roomPoints = Math.max(
    0,
    Math.floor(Number(activeRoom.roomPoints ?? activeRoom.exp ?? 0) || 0)
  );
  const levelProgress = calculateRoomLevelProgress(roomPoints);
  const currentLevel = levelProgress.currentLevel;
  const effectiveSeatCap = activeRoom.isOfficialChatroom
    ? 20
    : activeRoom.isOfficialOffice
    ? 10
    : levelProgress.seatCapacity;

  const dailySummary = evaluateRoomDailyTasks(currentLevel, activeRoom.dailyRoomStats);
  const { difficultyTier, tasks, completedCount, totalCount } = dailySummary;

  const isJoinedRoom = isRoomFollowed(activeRoom.id);
  const adminIds = roomAdmins?.[activeRoom.id] || [];

  // Deduplicated real-time list of members who joined this chatroom (persisted room joinedMembers + live room members + seated members + followers)
  const joinedMembers: User[] = (() => {
    const map = new Map<string, User>();
    const pushMember = (m?: User | null) => {
      if (!m || !m.id || String(m.id).startsWith('u-')) return;
      const existing = map.get(m.id);
      map.set(m.id, existing ? { ...existing, ...m } : m);
    };

    if (user?.id) {
      pushMember(user);
    }
    for (const member of liveRoomMembers || []) {
      pushMember(member);
    }
    for (const s of activeRoom.seats || []) {
      if (s?.user?.id) pushMember(s.user);
    }
    for (const member of activeRoom.joinedMembers || []) {
      pushMember(member);
    }
    for (const member of roomFollowers?.[activeRoom.id] || []) {
      pushMember(member);
    }
    if (activeRoom.host?.id && activeRoom.host.id !== 'host-id') {
      pushMember(activeRoom.host);
    }
    return Array.from(map.values());
  })();

  const handleToggleJoin = () => {
    if (isJoinedRoom) {
      soundEngine.playClick();
      unfollowRoom(activeRoom.id);
      showToast(`Removed from ${activeRoom.title || 'Chatroom'} members`, 'info');
    } else {
      soundEngine.playSuccess();
      followRoom(activeRoom.id);
      showToast(`❤️ Joined ${activeRoom.title || 'Chatroom'}!`, 'success');
    }
  };

  const handleTaskAction = (taskId: RoomDailyTaskId) => {
    soundEngine.playClick();
    if (taskId === 'daily_room_gifts' || taskId === 'host_daily_gift') {
      onClose();
      onOpenGiftModal?.();
      return;
    }
    if (taskId === 'chest_box_open') {
      onClose();
      onOpenChestModal?.();
      return;
    }
    if (taskId === 'unique_room_joins') {
      onClose();
      onOpenInviteModal?.();
      return;
    }
    showToast(
      '⏱️ Stay active in this room with friends! Every minute per active user adds +1 combined minute automatically.',
      'info'
    );
  };

  const renderTaskIcon = (icon: string, isCompleted: boolean) => {
    const baseCls = isCompleted ? 'w-3.5 h-3.5 text-emerald-600' : 'w-3.5 h-3.5 text-indigo-600';
    switch (icon) {
      case 'gift':
        return <Gift className={baseCls} />;
      case 'clock':
        return <Clock className={baseCls} />;
      case 'users':
        return <Users className={baseCls} />;
      case 'crown':
        return <Crown className={baseCls} />;
      case 'chest':
      default:
        return <Box className={baseCls} />;
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/25 animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[86%] max-w-[308px] max-h-[64vh] bg-white/98 border border-[#E2E8F0] rounded-2xl shadow-[0_14px_38px_rgba(15,23,42,0.28)] flex flex-col overflow-hidden text-[#0F172A] select-none animate-slide-up"
      >
        {/* Top Accent */}
        <div className="h-1 w-full bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-[#F59E0B]" />

        {/* Compact Header + Tabs */}
        <div className="px-3 pt-2.5 pb-2 border-b border-[#E2E8F0] bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#FFFBEB] flex items-center justify-between gap-2">
          <div className="flex items-center space-x-3.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('primary');
              }}
              className="relative pb-1 flex flex-col items-center cursor-pointer active:scale-95 transition-transform shrink-0"
            >
              <span
                className={`text-[11.5px] font-black transition-colors whitespace-nowrap ${
                  activeTab === 'primary'
                    ? 'text-[#0F172A]'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {mode === 'members'
                  ? `Joined (${joinedMembers.length})`
                  : `Tasks (${completedCount}/${totalCount})`}
              </span>
              {activeTab === 'primary' && (
                <span className="w-10 h-0.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] absolute bottom-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('roadmap');
              }}
              className="relative pb-1 flex flex-col items-center cursor-pointer active:scale-95 transition-transform shrink-0"
            >
              <span
                className={`text-[11.5px] font-black transition-colors whitespace-nowrap ${
                  activeTab === 'roadmap'
                    ? 'text-[#0F172A]'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Badges &amp; Seats
              </span>
              {activeTab === 'roadmap' && (
                <span className="w-10 h-0.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] absolute bottom-0" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="w-6 h-6 rounded-full bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] flex items-center justify-center transition active:scale-90 cursor-pointer shrink-0"
            aria-label="Close Room modal"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2.5 no-scrollbar bg-white">
          {/* Compact Room Level Hero Progress Card */}
          <div
            className="rounded-xl p-2.5 border shadow-xs relative overflow-hidden"
            style={{
              background: levelProgress.config.cardGradient,
              borderColor: levelProgress.config.borderColor,
            }}
          >
            <div className="flex items-center justify-between gap-2 relative z-10">
              <div className="flex items-center space-x-2 min-w-0">
                <RoomLevelEmblem level={currentLevel} size={38} showLabel />
                <div className="min-w-0">
                  <div className="flex items-center space-x-1 flex-wrap gap-y-0.5">
                    <RoomLevelBadge level={currentLevel} size="xs" />
                    <span
                      className={`text-[11px] font-black truncate ${
                        levelProgress.config.isDarkSurface ? 'text-white' : 'text-[#0F172A]'
                      }`}
                    >
                      {levelProgress.config.name}
                    </span>
                  </div>
                  <div
                    className={`text-[9.5px] font-bold truncate ${
                      levelProgress.config.isDarkSurface ? 'text-white/80' : 'text-[#475569]'
                    }`}
                  >
                    {levelProgress.config.tierLabel}
                  </div>
                </div>
              </div>

              <div className="shrink-0">
                <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-white/95 border border-slate-200 text-[10px] font-black text-[#0F172A] shadow-xs">
                  <Armchair className="w-3 h-3 text-indigo-600" />
                  <span>{effectiveSeatCap}</span>
                </div>
              </div>
            </div>

            {/* Cumulative Points Bar */}
            <div className="mt-2 space-y-1 relative z-10">
              <div className="flex items-center justify-between text-[9.5px] font-extrabold tabular-nums">
                <span
                  className={
                    levelProgress.config.isDarkSurface ? 'text-white/90' : 'text-[#334155]'
                  }
                >
                  {levelProgress.isMaxLevel
                    ? 'MAX LEVEL'
                    : `Next: LV.${levelProgress.nextLevel} (${levelProgress.nextConfig.seatCapacity} Seats)`}
                </span>
                <span
                  className={
                    levelProgress.config.isDarkSurface ? 'text-amber-200' : 'text-[#4F46E5]'
                  }
                >
                  {levelProgress.currentPoints.toLocaleString('en-IN')}/
                  {levelProgress.nextLevelPoints.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-black/15 overflow-hidden p-[1px]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-amber-400 transition-all duration-500"
                  style={{ width: `${levelProgress.progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* PRIMARY TAB A: JOINED ROOM MEMBERS (when opened via Points Bar) */}
          {activeTab === 'primary' && mode === 'members' && (
            <div className="space-y-2">
              <div className="rounded-xl px-2.5 py-2 bg-slate-50 border border-[#E2E8F0] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center space-x-1.5">
                    <Users className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    <span className="text-[11px] font-black text-[#0F172A] truncate">
                      Joined Members ({joinedMembers.length})
                    </span>
                  </div>
                  <p className="text-[9.5px] text-[#64748B] font-medium">
                    Users who joined this chatroom
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleToggleJoin}
                  className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[10px] font-black transition active:scale-95 cursor-pointer shrink-0 ${
                    isJoinedRoom
                      ? 'bg-rose-50 border border-rose-200 text-rose-600'
                      : 'bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-500 text-white shadow-xs'
                  }`}
                >
                  <Heart
                    className={`w-3 h-3 ${isJoinedRoom ? 'fill-rose-500 text-rose-500' : 'fill-white text-white'}`}
                  />
                  {isJoinedRoom ? (
                    <>
                      <span>Joined</span>
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </>
                  ) : (
                    <span>+ Join</span>
                  )}
                </button>
              </div>

              {joinedMembers.length === 0 ? (
                <div className="py-6 px-3 rounded-xl bg-slate-50/70 border border-dashed border-[#CBD5E1] text-center space-y-1.5">
                  <div className="w-9 h-9 mx-auto rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center">
                    <Heart className="w-4 h-4 text-rose-500" />
                  </div>
                  <div className="text-[11.5px] font-black text-[#0F172A]">
                    No joined members yet
                  </div>
                  <p className="text-[10px] text-[#64748B] leading-snug">
                    Tap the <strong>❤️+</strong> button to become the first member of this room.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {joinedMembers.map((member, idx) => {
                    const isHost =
                      activeRoom.host?.id === member.id ||
                      (Boolean(activeRoom.host?.uniqueId) &&
                        activeRoom.host?.uniqueId === member.uniqueId);
                    const isRoomAdmin = adminIds.includes(member.id);
                    const memberVip = Math.max(0, Math.floor(Number(member.vipLevel) || 0));

                    return (
                      <div
                        key={member.id}
                        onClick={() => {
                          soundEngine.playClick();
                          onClose();
                          if (onSelectMember) {
                            onSelectMember(member);
                          } else {
                            openUserProfile(member);
                          }
                        }}
                        className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white hover:bg-indigo-50/50 border border-[#E2E8F0] shadow-2xs cursor-pointer active:scale-[0.99] transition"
                        title={`View ${member.name || 'Member'}'s Profile`}
                      >
                        <div className="flex items-center space-x-2 min-w-0 flex-1">
                          <span className="w-4 text-center text-[10px] font-black text-[#64748B] tabular-nums shrink-0">
                            {idx + 1}
                          </span>
                          <img
                            src={member.avatar || DEFAULT_AVATAR_DATA_URI}
                            alt={member.name}
                            className="w-8 h-8 rounded-full object-cover border border-[#E2E8F0] shrink-0 bg-slate-100"
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center space-x-1">
                              <span className="text-[11px] font-black text-[#0F172A] truncate">
                                {member.name || 'Chatzo User'}
                              </span>
                              {memberVip > 0 && <VipBadge level={memberVip} size="xs" />}
                            </div>
                            <div className="text-[9.5px] font-semibold text-[#64748B] tabular-nums truncate">
                              ID: {member.uniqueId || member.id.slice(0, 8)}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isHost ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-[9px] font-black">
                              HOST
                            </span>
                          ) : isRoomAdmin ? (
                            <span className="px-2 py-0.5 rounded-full bg-indigo-100 border border-indigo-200 text-indigo-700 text-[9px] font-black">
                              ADMIN
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-0.5 px-1.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-600 text-[9px] font-black">
                              <Heart className="w-2.5 h-2.5 fill-rose-500" />
                              <span>Member</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* PRIMARY TAB B: UNIFIED 0/5 DAILY ROOM TASKS + EVERY 2H = X200 XP REWARD LINE */}
          {activeTab === 'primary' && mode === 'tasks' && (
            <div className="space-y-1.5">
              <div className="rounded-lg px-2 py-1 bg-slate-50 border border-[#E2E8F0] flex items-center justify-between gap-2">
                <div className="min-w-0 flex items-center space-x-1.5">
                  <Flame className="w-3 h-3 text-amber-500 shrink-0" />
                  <span className="text-[10px] font-black text-[#0F172A] truncate">
                    {difficultyTier.label} ({difficultyTier.levelRangeLabel})
                  </span>
                </div>
                <div className="shrink-0 px-2 py-0.2 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] font-black text-indigo-700 tabular-nums">
                  {completedCount}/{totalCount} Tasks
                </div>
              </div>

              <div className="space-y-1">
                {tasks.map((task) => {
                  const formattedCurrent = task.currentValue.toLocaleString('en-IN');
                  const formattedTarget = task.target.toLocaleString('en-IN');
                  const rewardLabel = task.isPerActionBonus
                    ? `+${task.rewardPoints.toLocaleString('en-IN')}`
                    : `+${task.rewardPoints.toLocaleString('en-IN')}pts`;

                  return (
                    <div
                      key={task.id}
                      className={`rounded-lg px-2 py-1.5 border transition flex items-center justify-between gap-2 ${
                        task.isCompleted
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : 'bg-white border-[#E2E8F0]'
                      }`}
                    >
                      <div className="flex items-center space-x-2 min-w-0 flex-1">
                        <div
                          className={`w-5 h-5 rounded flex items-center justify-center shrink-0 border ${
                            task.isCompleted
                              ? 'bg-emerald-100 border-emerald-200'
                              : 'bg-indigo-50 border-indigo-100'
                          }`}
                        >
                          {renderTaskIcon(task.icon, task.isCompleted)}
                        </div>
                        <div className="min-w-0 flex-1 flex items-center justify-between gap-1">
                          <span className="text-[10px] font-black text-[#0F172A] truncate">
                            {task.title}
                          </span>
                          <span
                            className={`text-[9.5px] font-black shrink-0 tabular-nums ${
                              task.isCompleted ? 'text-emerald-700' : 'text-indigo-700'
                            }`}
                          >
                            {formattedCurrent}/{formattedTarget} ({rewardLabel})
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {task.isCompleted ? (
                          <span className="inline-flex items-center space-x-0.5 px-1.5 py-0.2 rounded-full bg-emerald-500 text-white text-[9px] font-black">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            <span>Done</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleTaskAction(task.id)}
                            className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white text-[9.5px] font-black shadow-xs active:scale-95 transition cursor-pointer"
                          >
                            Go
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Task-Only Room XP Rule Notice */}
              <div className="rounded-lg px-2 py-1.5 bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-50 border border-amber-300/80 flex items-center justify-between gap-1 text-[10px]">
                <div className="flex items-center space-x-1.5 min-w-0">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="font-extrabold text-amber-950 truncate">
                    Task-Only Room XP
                  </span>
                </div>
                <span className="font-black text-amber-800 shrink-0">
                  XP &amp; Level grow on Daily Tasks
                </span>
              </div>
            </div>
          )}

          {/* TAB 2: LV.1 – LV.20 BADGES & DYNAMIC MIC SEAT UNLOCK ROADMAP */}
          {activeTab === 'roadmap' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-4 gap-1">
                {[
                  { range: 'Lv.0–5', seats: '8 Seats', active: currentLevel <= 5, unlocked: true },
                  {
                    range: 'Lv.6–8',
                    seats: '10 Seats',
                    active: currentLevel >= 6 && currentLevel <= 8,
                    unlocked: currentLevel >= 6,
                  },
                  {
                    range: 'Lv.9–12',
                    seats: '16 Seats',
                    active: currentLevel >= 9 && currentLevel <= 12,
                    unlocked: currentLevel >= 9,
                  },
                  {
                    range: 'Lv.13–20',
                    seats: '20 Seats',
                    active: currentLevel >= 13,
                    unlocked: currentLevel >= 13,
                  },
                ].map((ms) => (
                  <div
                    key={ms.range}
                    className={`rounded-lg p-1.5 text-center border transition ${
                      ms.active
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                        : ms.unlocked
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-slate-50 text-[#64748B] border-[#E2E8F0]'
                    }`}
                  >
                    <div className="text-[9px] font-black">{ms.range}</div>
                    <div className="text-[9.5px] font-black mt-0.5">{ms.seats}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                {ROOM_LEVELS.map((tier) => {
                  const isCurrent = currentLevel === tier.level;
                  const isUnlocked = currentLevel >= tier.level;
                  const isSeatUnlockLevel =
                    tier.level === 6 || tier.level === 9 || tier.level === 13;

                  return (
                    <div
                      key={tier.level}
                      className={`flex items-center justify-between p-2 rounded-xl border transition ${
                        isCurrent
                          ? 'bg-indigo-50/90 border-indigo-400 ring-1 ring-indigo-300 shadow-xs'
                          : isUnlocked
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : 'bg-white border-[#E2E8F0]'
                      }`}
                    >
                      <div className="flex items-center space-x-2 min-w-0 flex-1 pr-1.5">
                        <div className="relative shrink-0">
                          <RoomLevelEmblem level={tier.level} size={36} showLabel />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center space-x-1 flex-wrap">
                            <span className="text-[11px] font-black text-[#0F172A] truncate">
                              LV.{tier.level} · {tier.name}
                            </span>
                            {isCurrent && (
                              <span className="px-1.5 py-0.2 rounded-full bg-indigo-600 text-white text-[8px] font-black">
                                NOW
                              </span>
                            )}
                            {isSeatUnlockLevel && (
                              <span className="px-1.5 py-0.2 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-[8px] font-black">
                                {tier.seatCapacity}S
                              </span>
                            )}
                          </div>
                          <div className="text-[9.5px] font-semibold text-[#64748B] truncate">
                            {tier.seatCapacity} Mic Seats
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <div className="text-[10px] font-black text-[#0F172A] tabular-nums">
                          {tier.requiredPoints.toLocaleString('en-IN')}
                        </div>
                        <div className="mt-0.5 flex items-center justify-end space-x-0.5 text-[9px] font-bold">
                          {isUnlocked ? (
                            <span className="text-emerald-600 inline-flex items-center space-x-0.5">
                              <Trophy className="w-2.5 h-2.5" />
                              <span>Unlocked</span>
                            </span>
                          ) : (
                            <span className="text-[#94A3B8] inline-flex items-center space-x-0.5">
                              <Lock className="w-2.5 h-2.5" />
                              <span>Locked</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
