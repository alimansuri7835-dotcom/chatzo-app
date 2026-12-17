import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  X,
  Target,
  Sparkles,
  Gem,
  Gift,
  Check,
  ChevronRight,
  Clock,
  Flame,
  Radio,
  MessageCircle,
  UserPlus,
  Share2,
  Headphones,
  Award,
  Zap,
  CheckCircle2,
  Lock,
  ArrowUpRight,
} from 'lucide-react';
import { MissionType, DailyMission } from '../../types';

interface DailyMissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DailyMissionsModal: React.FC<DailyMissionsModalProps> = ({ isOpen, onClose }) => {
  const {
    dailyMissions,
    dailyStreak,
    claimMissionReward,
    claimDailyStreakReward,
    claimRetentionChest,
    isRetentionChestClaimed,
    completedMissionsCount,
    unclaimedMissionsCount,
    updateMissionProgress,
    setCurrentScreen,
    enterRoom,
    rooms,
  } = useApp();

  const [activeFilter, setActiveFilter] = useState<'all' | 'claimable' | 'party' | 'gifting'>('all');
  const [timeLeft, setTimeLeft] = useState({ hours: 7, minutes: 24, seconds: 35 });

  // Countdown timer for daily reset
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) {
          return { ...prev, seconds: prev.seconds - 1 };
        } else if (prev.minutes > 0) {
          return { ...prev, minutes: 59, seconds: 59 };
        } else if (prev.hours > 0) {
          return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        }
        return { hours: 23, minutes: 59, seconds: 59 };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  if (!isOpen) return null;

  const filteredMissions = dailyMissions.filter((m) => {
    if (activeFilter === 'claimable') return m.completed && !m.claimed;
    if (activeFilter === 'party') return m.category === 'party';
    if (activeFilter === 'gifting') return m.category === 'gifting';
    return true;
  });

  const getMissionIcon = (id: MissionType) => {
    switch (id) {
      case 'attend_room':
        return <Radio className="w-4 h-4 text-purple-400" />;
      case 'chat_messages':
        return <MessageCircle className="w-4 h-4 text-pink-400" />;
      case 'send_gift':
        return <Gift className="w-4 h-4 text-amber-400" />;
      case 'follow_creator':
        return <UserPlus className="w-4 h-4 text-emerald-400" />;
      case 'share_room':
        return <Share2 className="w-4 h-4 text-sky-400" />;
      case 'stay_active':
        return <Headphones className="w-4 h-4 text-indigo-400" />;
      default:
        return <Target className="w-4 h-4 text-fuchsia-400" />;
    }
  };

  const handleAction = (mission: DailyMission) => {
    onClose();
    if (mission.id === 'attend_room' || mission.id === 'chat_messages' || mission.id === 'send_gift') {
      const roomToJoin = rooms[0];
      if (roomToJoin) {
        enterRoom(roomToJoin);
      }
    } else if (mission.id === 'follow_creator') {
      setCurrentScreen('home');
    } else if (mission.id === 'share_room') {
      const roomToJoin = rooms[0];
      if (roomToJoin) {
        enterRoom(roomToJoin);
      }
    }
  };

  const requiredForChest = 4;
  const isChestReady = completedMissionsCount >= requiredForChest && !isRetentionChestClaimed;

  return (
    <div
      id="daily-missions-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        id="daily-missions-container"
        className="relative w-full max-w-md max-h-[92vh] bg-[#FFFFFF] border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] flex flex-col overflow-hidden text-[#0F172A] animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          className="p-4 pb-3 border-b border-[#E2E8F0] relative z-10 flex items-center justify-between"
          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
        >
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] shadow-md shadow-indigo-500/20 flex items-center justify-center">
              <Target className="w-5 h-5 text-white animate-pulse" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <h3 className="text-base font-extrabold text-[#0F172A] tracking-wide">
                  Daily Missions
                </h3>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-600 font-bold border border-rose-200 flex items-center space-x-1">
                  <Flame className="w-2.5 h-2.5 text-[#F43F5E] fill-[#F43F5E]" />
                  <span>Retention Boost</span>
                </span>
              </div>
              <p className="text-[11px] text-[#64748B] flex items-center space-x-1.5 mt-0.5">
                <Clock className="w-3 h-3 text-[#6366F1]" />
                <span>
                  Resets in{' '}
                  <span className="font-mono text-amber-700 font-bold tabular-nums">
                    {String(timeLeft.hours).padStart(2, '0')}:{String(timeLeft.minutes).padStart(2, '0')}:
                    {String(timeLeft.seconds).padStart(2, '0')}
                  </span>
                </span>
              </p>
            </div>
          </div>

          <button
            id="btn-close-missions"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white hover:bg-slate-100 text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-4 bg-[#F8FAFC]">
          {/* RETENTION GRAND CHEST CARD */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 via-yellow-50 to-orange-50 border border-amber-200 shadow-xs relative overflow-hidden">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center space-x-2">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#F59E0B] to-orange-500 shadow-sm flex items-center justify-center">
                  <Gift className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#0F172A] flex items-center space-x-1">
                    <span>Daily Master Chest</span>
                    <Sparkles className="w-3 h-3 text-[#F59E0B]" />
                  </h4>
                  <p className="text-[10px] text-[#64748B]">
                    Complete 4 daily tasks to unlock bonus rewards
                  </p>
                </div>
              </div>

              {/* Chest Claim Button */}
              {isRetentionChestClaimed ? (
                <span className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold flex items-center space-x-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Claimed</span>
                </span>
              ) : isChestReady ? (
                <button
                  id="btn-claim-retention-chest"
                  onClick={claimRetentionChest}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-extrabold shadow-md shadow-indigo-500/20 animate-bounce active:scale-95 transition cursor-pointer flex items-center space-x-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Claim 600</span>
                </button>
              ) : (
                <div className="flex items-center space-x-1 text-[10px] text-[#64748B] bg-white px-2 py-1 rounded-lg border border-[#E2E8F0] tabular-nums">
                  <Lock className="w-3 h-3 text-[#F59E0B]" />
                  <span>{completedMissionsCount} / {requiredForChest} Done</span>
                </div>
              )}
            </div>

            {/* Chest Progress Bar */}
            <div className="space-y-1">
              <div className="relative w-full h-2 bg-amber-100 rounded-full overflow-hidden p-0.5 border border-amber-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] via-[#6366F1] to-[#8B5CF6] transition-all duration-500 ease-out"
                  style={{
                    width: `${Math.min(100, (completedMissionsCount / requiredForChest) * 100)}%`,
                  }}
                ></div>
              </div>
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-amber-700 font-bold">
                  Rewards: +635 💎 Diamonds • +250 EXP
                </span>
                <span className="text-[#64748B] font-semibold tabular-nums">
                  {Math.round((completedMissionsCount / requiredForChest) * 100)}%
                </span>
              </div>
            </div>
          </div>

          {/* 7-DAY RETENTION STREAK CALENDAR */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <h4 className="text-xs font-bold text-[#0F172A] flex items-center space-x-1.5">
                <Flame className="w-3.5 h-3.5 text-[#F43F5E] fill-[#F43F5E]" />
                <span>7-Day Retention Streak</span>
              </h4>
              <span className="text-[10px] text-[#64748B]">
                Check in daily for multipliers
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {dailyStreak.map((day) => {
                const isClaimableToday = day.isToday && !day.claimed;

                return (
                  <div
                    key={day.day}
                    onClick={() => {
                      if (isClaimableToday) claimDailyStreakReward(day.day);
                    }}
                    className={`p-1.5 rounded-xl border flex flex-col items-center justify-between text-center transition-all ${
                      day.claimed
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-700'
                        : isClaimableToday
                        ? 'bg-amber-50 border-[#F59E0B] shadow-md shadow-amber-500/15 cursor-pointer animate-pulse hover:scale-105 active:scale-95'
                        : 'bg-white border-[#E2E8F0] text-[#64748B]'
                    }`}
                  >
                    <span className="text-[9px] font-bold">Day {day.day}</span>

                    <div className="my-1 flex items-center justify-center">
                      {day.claimed ? (
                        <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center border border-emerald-200">
                          <Check className="w-3 h-3" />
                        </div>
                      ) : (
                        <div className="w-5 h-5 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center border border-sky-200">
                          <Gem className="w-3 h-3" />
                        </div>
                      )}
                    </div>

                    <span className="text-[8px] font-bold text-amber-700 truncate tabular-nums">
                      +{day.coins}
                    </span>

                    {isClaimableToday && (
                      <span className="mt-0.5 text-[7px] font-black uppercase bg-[#6366F1] text-white px-1 rounded-sm">
                        Tap
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* FILTER TABS */}
          <div className="flex items-center space-x-1.5 bg-white p-1 rounded-xl border border-[#E2E8F0]">
            <button
              onClick={() => setActiveFilter('all')}
              className={`flex-1 py-1 text-[11px] font-bold rounded-lg transition ${
                activeFilter === 'all'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              All ({dailyMissions.length})
            </button>
            <button
              onClick={() => setActiveFilter('claimable')}
              className={`flex-1 py-1 text-[11px] font-bold rounded-lg transition relative ${
                activeFilter === 'claimable'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Claimable ({unclaimedMissionsCount})
              {unclaimedMissionsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#F59E0B] animate-ping"></span>
              )}
            </button>
            <button
              onClick={() => setActiveFilter('party')}
              className={`flex-1 py-1 text-[11px] font-bold rounded-lg transition ${
                activeFilter === 'party'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Party
            </button>
            <button
              onClick={() => setActiveFilter('gifting')}
              className={`flex-1 py-1 text-[11px] font-bold rounded-lg transition ${
                activeFilter === 'gifting'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Gifting
            </button>
          </div>

          {/* MISSION CARDS LIST */}
          <div className="space-y-2.5">
            {filteredMissions.map((mission) => {
              const isClaimable = mission.completed && !mission.claimed;
              const isDone = mission.completed && mission.claimed;

              return (
                <div
                  key={mission.id}
                  className={`p-3 rounded-2xl border transition-all ${
                    isClaimable
                      ? 'bg-indigo-50/60 border-[#6366F1]/50 shadow-sm'
                      : isDone
                      ? 'bg-slate-50 border-[#E2E8F0] opacity-75'
                      : 'bg-white border-[#E2E8F0] hover:border-indigo-300 shadow-[0_2px_10px_rgba(15,23,42,0.03)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    {/* Icon & Details */}
                    <div className="flex items-start space-x-2.5 flex-1 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0 mt-0.5">
                        {getMissionIcon(mission.id)}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <h5 className="text-xs font-extrabold text-[#0F172A] truncate">
                            {mission.title}
                          </h5>
                          <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-slate-100 text-[#64748B] font-semibold uppercase border border-[#E2E8F0]">
                            {mission.category}
                          </span>
                        </div>

                        <p className="text-[10px] text-[#64748B] mt-0.5 line-clamp-1">
                          {mission.description}
                        </p>

                        {/* Rewards badges */}
                        <div className="flex items-center space-x-2 mt-1.5">
                          <span className="text-[10px] font-bold text-sky-600 flex items-center space-x-1 tabular-nums">
                            <Gem className="w-3 h-3 text-[#0EA5E9]" />
                            <span>+{(mission.rewardCoins || 0) + (mission.rewardDiamonds || 0)} 💎</span>
                          </span>

                          <span className="text-[10px] font-bold text-[#6366F1] flex items-center space-x-1 tabular-nums">
                            <Zap className="w-2.5 h-2.5 text-[#6366F1]" />
                            <span>+{mission.rewardExp} EXP</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action / Claim Button */}
                    <div className="shrink-0 flex flex-col items-end justify-center pt-0.5">
                      {isDone ? (
                        <div className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-[10px] font-bold flex items-center space-x-1 border border-emerald-200">
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span>Claimed</span>
                        </div>
                      ) : isClaimable ? (
                        <button
                          id={`btn-claim-mission-${mission.id}`}
                          onClick={() => claimMissionReward(mission.id)}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-black shadow-md shadow-indigo-500/20 active:scale-95 transition cursor-pointer flex items-center space-x-1 hover:brightness-105"
                        >
                          <Gift className="w-3.5 h-3.5" />
                          <span>Claim</span>
                        </button>
                      ) : (
                        <button
                          id={`btn-go-mission-${mission.id}`}
                          onClick={() => handleAction(mission)}
                          className="px-2.5 py-1 rounded-xl bg-[#F8FAFC] hover:bg-indigo-50 text-[#0F172A] text-[10px] font-bold flex items-center space-x-1 border border-[#E2E8F0] active:scale-95 transition cursor-pointer"
                        >
                          <span>{mission.actionText || 'Go'}</span>
                          <ArrowUpRight className="w-3 h-3 text-[#6366F1]" />
                        </button>
                      )}

                      <span className="text-[9px] text-[#64748B] font-mono mt-1 tabular-nums">
                        {mission.current} / {mission.target}
                      </span>
                    </div>
                  </div>

                  {/* Individual Task Progress Bar */}
                  <div className="mt-2 relative w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        mission.completed
                          ? 'bg-[#10B981]'
                          : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6]'
                      }`}
                      style={{
                        width: `${Math.min(100, (mission.current / mission.target) * 100)}%`,
                      }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* QUICK SIMULATOR / TEST CONTROLS */}
          <div className="p-3 rounded-2xl bg-white border border-[#E2E8F0] space-y-1.5">
            <div className="flex items-center justify-between text-[10px] text-[#64748B]">
              <span className="font-bold flex items-center space-x-1 text-[#0F172A]">
                <Sparkles className="w-3 h-3 text-[#F59E0B]" />
                <span>Simulate Tasks (Testing Controls)</span>
              </span>
              <span>Instant Progression</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[9px] font-bold">
              <button
                id="btn-sim-attend"
                onClick={() => updateMissionProgress('attend_room', 1)}
                className="py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition active:scale-95 cursor-pointer"
              >
                +1 Room Attend
              </button>
              <button
                id="btn-sim-chat"
                onClick={() => updateMissionProgress('chat_messages', 1)}
                className="py-1 rounded-lg bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-200 transition active:scale-95 cursor-pointer"
              >
                +1 Chat Msg
              </button>
              <button
                id="btn-sim-gift"
                onClick={() => updateMissionProgress('send_gift', 1)}
                className="py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 transition active:scale-95 cursor-pointer"
              >
                +1 Send Gift
              </button>
            </div>
          </div>
        </div>

        {/* Modal Footer Summary */}
        <div className="p-3 bg-white border-t border-[#E2E8F0] flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2">
            <Award className="w-4 h-4 text-[#F59E0B]" />
            <span className="text-[#64748B] text-[11px] tabular-nums">
              <strong className="text-[#0F172A]">{completedMissionsCount}</strong> of {dailyMissions.length} Tasks Completed
            </span>
          </div>

          {unclaimedMissionsCount > 0 ? (
            <span className="text-[10px] font-extrabold text-[#6366F1] animate-pulse">
              {unclaimedMissionsCount} Ready to Claim!
            </span>
          ) : (
            <span className="text-[10px] text-[#94A3B8] font-semibold">
              Check back daily for new missions
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
