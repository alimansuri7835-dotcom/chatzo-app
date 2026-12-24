import React, { useState } from 'react';
import {
  X,
  Crown,
  Sparkles,
  Heart,
  Check,
  Mic,
  Share2,
  Copy,
  Users,
  Award,
  Radio,
  Clock,
  ShieldCheck,
  Gift,
  MessageSquare,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { getRoomDp } from '../../data/mockData';
import { RoomLevelBadge, RoomLevelEmblem } from '../common/RoomLevelBadge';
import { GiftWallGrid } from '../common/GiftWallGrid';
import {
  ROOM_LEVELS,
  calculateRoomLevelProgress,
  clampRoomLevel,
  getRoomLevelConfig,
  getSafeRoomPoints,
} from '../../config/roomLevels';

interface RoomDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenGiftModal?: () => void;
}

export const RoomDetailModal: React.FC<RoomDetailModalProps> = ({
  isOpen,
  onClose,
  onOpenGiftModal,
}) => {
  const {
    activeRoom,
    mySeatIndex,
    takeSeat,
    leaveSeat,
    isMicOn,
    toggleMic,
    followRoom,
    unfollowRoom,
    isRoomFollowed,
    claimRoomTask,
    updateRoomTaskProgress,
    sendRoomMessage,
    showToast,
  } = useApp();

  const [copiedId, setCopiedId] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'tasks' | 'perks' | 'gift_wall'>('tasks');

  if (!isOpen || !activeRoom) return null;

  const isFollowed = isRoomFollowed(activeRoom.id);

  // Find first available seat
  const availableSeatIndex = activeRoom.seats.findIndex((s) => !s.user && !s.isLocked);
  const isSeated = mySeatIndex !== null;

  // Level & Points stats (Lv.0 starter -> Lv.20 cumulative progression)
  const roomPoints = getSafeRoomPoints(activeRoom);
  const levelProgress = calculateRoomLevelProgress(roomPoints);
  const storedLevel = clampRoomLevel(Number(activeRoom.level ?? activeRoom.roomLevel ?? 0) || 0);
  const level = Math.max(storedLevel, levelProgress.currentLevel);
  const levelConfig = getRoomLevelConfig(level);
  const isMaxLevel = levelProgress.isMaxLevel;
  const exp = levelProgress.currentPoints;
  const nextExp = levelProgress.nextLevelPoints;
  const expProgress = levelProgress.progressPercent;
  const expRemaining = levelProgress.pointsRemaining;
  const followersCount = activeRoom.followersCount ?? 1420;

  const handleCopyId = () => {
    soundEngine.playClick();
    const formattedId = activeRoom.id.replace('room-', '88');
    navigator.clipboard?.writeText(formattedId);
    setCopiedId(true);
    showToast(`Room ID #${formattedId} copied!`, 'info');
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleShareRoom = () => {
    soundEngine.playClick();
    const shareUrl = `${window.location.origin}?room=${activeRoom.id}`;
    navigator.clipboard?.writeText(shareUrl);
    setCopiedLink(true);
    updateRoomTaskProgress('share', 1);
    showToast('Room invite link copied to clipboard! 📋', 'success');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleTakeSeat = () => {
    if (availableSeatIndex === -1) {
      showToast('All mic seats are currently occupied or locked!', 'info');
      return;
    }
    takeSeat(availableSeatIndex);
    updateRoomTaskProgress('seat', 1);
    soundEngine.playSuccess();
  };

  const handleToggleRoomFollow = () => {
    if (isFollowed) {
      unfollowRoom(activeRoom.id);
    } else {
      followRoom(activeRoom.id);
    }
  };

  const handleQuickGreeting = () => {
    sendRoomMessage('Hello everyone in the party! 🎉✨ Glad to be here!');
    showToast('Sent greeting in party room chat! 💬', 'success');
  };

  const tasks = activeRoom.tasks || [];
  const completedUnclaimedCount = tasks.filter((t) => t.completed && !t.claimed).length;

  // Complete 15-Level Tier Directory
  const roomPerks = ROOM_LEVELS.map((tier) => ({
    ...tier,
    unlocked: level >= tier.level,
    isCurrent: level === tier.level,
  }));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-md animate-fade-in">
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg max-h-[92vh] flex flex-col bg-white border-t sm:border border-[#E2E8F0] rounded-t-3xl sm:rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] overflow-hidden text-[#0F172A]"
      >
        {/* TOP ACCENT BAR */}
        <div className="h-1 w-full bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-cyan-400" />

        {/* MODAL HEADER */}
        <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between border-b border-[#E2E8F0] bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF]">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
              <Radio className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-black text-[#0F172A] leading-tight">Chatroom Details</h2>
              <p className="text-[10px] text-[#64748B]">Room profile, level & live stage stats</p>
            </div>
          </div>

          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="p-1.5 rounded-full bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition active:scale-95 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* MODAL BODY (SCROLLABLE) */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar bg-[#F8FAFC]">
          {/* ROOM PROFILE HERO CARD */}
          <div className="relative rounded-2xl p-4 bg-gradient-to-br from-[#EEF2FF] via-white to-[#ECFEFF] border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] overflow-hidden">
            <div className="flex items-start space-x-3.5">
              {/* Dynamic Room Level Badge (Replaces custom Room DP) */}
              <div className="relative shrink-0">
                <div className="w-18 h-18 rounded-2xl bg-white border-2 border-indigo-200/90 shadow-md flex items-center justify-center">
                  <RoomLevelEmblem level={level} size={62} showLabel={true} />
                </div>
                {/* Chatroom Level Badge attached below the Emblem */}
                <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 z-10">
                  <RoomLevelBadge level={level} size="xs" />
                </div>
              </div>

              {/* Room Identity Info */}
              <div className="flex-1 min-w-0 space-y-1.5 pl-1">
                <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                  <span className="px-1.5 py-0.5 rounded-md bg-[#EEF2FF] border border-indigo-200 text-[#6366F1] text-[9px] font-black uppercase tracking-wider">
                    {activeRoom.tag}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-white border border-[#E2E8F0] text-[#64748B] text-[9px] font-bold">
                    {activeRoom.category}
                  </span>
                  {activeRoom.isVipOnly && (
                    <span className="px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[#D97706] text-[9px] font-black">
                      VIP ONLY
                    </span>
                  )}
                </div>

                <h3 className="text-base font-black text-[#0F172A] leading-tight break-words">
                  {activeRoom.title}
                </h3>

                <div className="flex items-center space-x-2 text-[10.5px] text-[#64748B] pt-0.5 flex-wrap gap-y-1 tabular-nums">
                  <button
                    onClick={handleCopyId}
                    className="inline-flex items-center space-x-1 bg-white hover:bg-[#EEF2FF] px-2 py-0.5 rounded-md border border-[#E2E8F0] text-[#6366F1] font-bold transition active:scale-95 cursor-pointer"
                    title="Copy Chatroom ID"
                  >
                    <span>ID: {activeRoom.id.replace('room-', '88')}</span>
                    {copiedId ? <Check className="w-2.5 h-2.5 text-[#10B981]" /> : <Copy className="w-2.5 h-2.5" />}
                  </button>
                  <span>•</span>
                  <span className="flex items-center space-x-1 text-[#6366F1] font-semibold">
                    <Users className="w-3 h-3" />
                    <span>{activeRoom.onlineCount} Online</span>
                  </span>
                  <span>•</span>
                  <span className="flex items-center space-x-1 text-[#D97706] font-semibold">
                    <Heart className="w-3 h-3 fill-rose-400 text-rose-500" />
                    <span>{followersCount.toLocaleString()} Followers</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Room Notice Banner */}
            <div className="mt-3.5 p-2.5 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#1E293B] leading-relaxed flex items-start space-x-2">
              <Sparkles className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
              <p className="line-clamp-2 italic">{activeRoom.notice}</p>
            </div>
          </div>

          {/* PRIMARY INTERACTIVE CONTROLS: FOLLOW ROOM & TAKE SEAT */}
          <div className="grid grid-cols-2 gap-2.5">
            {/* Room Follow / Unfollow Button */}
            <button
              onClick={handleToggleRoomFollow}
              className={`p-3 rounded-2xl border flex flex-col items-center justify-center space-y-1 transition active:scale-95 cursor-pointer shadow-sm ${
                isFollowed
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                  : 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] border-transparent text-white shadow-indigo-500/20'
              }`}
            >
              <div className="flex items-center space-x-1.5">
                <Heart
                  className={`w-4 h-4 ${isFollowed ? 'fill-emerald-500 text-emerald-600' : 'fill-white/80 text-white'}`}
                />
                <span className="text-xs font-black">
                  {isFollowed ? 'Following Room' : 'Follow Room'}
                </span>
              </div>
              <span className="text-[9px] opacity-85">
                {isFollowed ? 'Tap to unfollow room' : '+200 Room EXP reward'}
              </span>
            </button>

            {/* Take Seat / Mic Control */}
            {isSeated ? (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col items-center justify-center space-y-1">
                <div className="flex items-center space-x-1.5 text-[#D97706]">
                  <Mic className="w-4 h-4" />
                  <span className="text-xs font-black">Seat #{mySeatIndex + 1} Occupied</span>
                </div>
                <div className="flex items-center space-x-2 pt-0.5">
                  <button
                    onClick={toggleMic}
                    className={`text-[9px] font-bold px-2 py-0.5 rounded-full border cursor-pointer ${
                      isMicOn
                        ? 'bg-[#10B981] text-white border-emerald-500'
                        : 'bg-rose-50 text-rose-600 border-rose-200'
                    }`}
                  >
                    {isMicOn ? 'Mute Mic' : 'Unmute Mic'}
                  </button>
                  <button
                    onClick={leaveSeat}
                    className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-white text-[#64748B] border border-[#E2E8F0] hover:text-[#0F172A] cursor-pointer"
                  >
                    Leave Seat
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={handleTakeSeat}
                disabled={availableSeatIndex === -1}
                className={`p-3 rounded-2xl border flex flex-col items-center justify-center space-y-1 transition active:scale-95 cursor-pointer shadow-sm ${
                  availableSeatIndex !== -1
                    ? 'bg-gradient-to-r from-[#F59E0B] to-amber-500 border-transparent text-white font-black shadow-amber-500/20'
                    : 'bg-[#F1F5F9] border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
                }`}
              >
                <div className="flex items-center space-x-1.5">
                  <Mic className="w-4 h-4" />
                  <span className="text-xs font-black">
                    {availableSeatIndex !== -1 ? `Take Seat #${availableSeatIndex + 1}` : 'Seats Full'}
                  </span>
                </div>
                <span className="text-[9px] opacity-90 font-bold">
                  {availableSeatIndex !== -1 ? '+250 Room EXP reward' : 'Wait for empty mic'}
                </span>
              </button>
            )}
          </div>

          {/* QUICK JOIN & SHARE STRIP */}
          <div className="p-3 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10B981] animate-ping"></span>
              <div>
                <p className="text-xs font-bold text-[#0F172A]">Party Audio Stream Active</p>
                <p className="text-[10px] text-[#64748B]">
                  {activeRoom.seatCapacity} seats • Crystal low-latency voice
                </p>
              </div>
            </div>

            <button
              onClick={handleShareRoom}
              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-[#EEF2FF] hover:bg-indigo-100 border border-indigo-200 text-[#6366F1] text-xs font-bold transition active:scale-95 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Share2 className="w-3.5 h-3.5 text-[#6366F1]" />}
              <span>{copiedLink ? 'Copied Link' : 'Invite Friends'}</span>
            </button>
          </div>

          {/* TAB SELECTOR: TASKS FOR ROOM LVL vs PERKS */}
          <div className="flex rounded-xl bg-white p-1 border border-[#E2E8F0]">
            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('tasks');
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1.5 cursor-pointer ${
                activeTab === 'tasks'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Award className={`w-3.5 h-3.5 ${activeTab === 'tasks' ? 'text-amber-300' : 'text-[#F59E0B]'}`} />
              <span>Room Level Tasks</span>
              {completedUnclaimedCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#F59E0B] text-white text-[9px] font-black animate-bounce tabular-nums">
                  {completedUnclaimedCount}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('perks');
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1.5 cursor-pointer ${
                activeTab === 'perks'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Crown className={`w-3.5 h-3.5 ${activeTab === 'perks' ? 'text-amber-300' : 'text-[#F59E0B]'}`} />
              <span>Lv.{level} Perks</span>
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('gift_wall');
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center space-x-1.5 cursor-pointer ${
                activeTab === 'gift_wall'
                  ? 'bg-gradient-to-r from-[#4C1D95] to-[#D97706] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Gift className={`w-3.5 h-3.5 ${activeTab === 'gift_wall' ? 'text-amber-200' : 'text-purple-600'}`} />
              <span>Gift Wall</span>
            </button>
          </div>

          {/* ROOM LEVEL EXP BAR CARD */}
          <div
            className="p-3.5 rounded-2xl border shadow-sm space-y-2"
            style={{
              background: levelConfig.cardBackground,
              borderColor: levelConfig.borderColor,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2 min-w-0">
                <RoomLevelBadge level={level} size="sm" />
                <div className="min-w-0">
                  <span className={`text-xs font-black block truncate ${levelConfig.titleClass}`}>
                    {levelConfig.name}
                  </span>
                  <span className={`text-[10px] font-bold block ${levelConfig.subtitleClass}`}>
                    {levelConfig.seatCapacity} Seats · {levelConfig.tierLabel}
                  </span>
                </div>
              </div>
              <span className={`text-[10.5px] font-extrabold shrink-0 tabular-nums ${levelConfig.seatTextClass}`}>
                {isMaxLevel
                  ? 'MAX LVL 15'
                  : `${exp.toLocaleString()} / ${nextExp.toLocaleString()} (${expProgress}%)`}
              </span>
            </div>

            {/* Progress Track */}
            <div className="w-full h-2.5 rounded-full bg-white/80 border border-white/60 overflow-hidden relative shadow-inner">
              <div
                className="h-full bg-gradient-to-r from-[#6366F1] via-[#8B5CF6] to-[#F59E0B] rounded-full transition-all duration-500 shadow-sm"
                style={{ width: `${expProgress}%` }}
              />
            </div>

            <p className={`text-[10px] text-right font-semibold tabular-nums ${levelConfig.subtitleClass}`}>
              {isMaxLevel ? (
                <span>👑 Apex Tier Reached — Celestial Phoenix (20 Mic Seats)</span>
              ) : expRemaining > 0 ? (
                <>
                  Earn <span className="font-black">+{expRemaining.toLocaleString()} Room EXP</span> to reach{' '}
                  <span className="font-black">Lvl {level + 1} ({getRoomLevelConfig(level + 1).name})</span>!
                </>
              ) : (
                <span className="font-bold">Ready to level up!</span>
              )}
            </p>
          </div>

          {/* TAB 1: ROOM LEVEL TASKS */}
          {activeTab === 'tasks' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h4 className="text-xs font-black text-[#0F172A]">
                  Complete Tasks to Level Up Room
                </h4>
                <span className="text-[10px] text-[#0284C7] font-bold">
                  Bonus +50 💎 Diamonds on Claim
                </span>
              </div>

              {tasks.length === 0 ? (
                <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] text-center text-xs text-[#64748B]">
                  All room tasks active! Keep interacting to gain EXP.
                </div>
              ) : (
                tasks.map((task) => {
                  const isTaskDone = task.completed;
                  const isClaimed = task.claimed;

                  return (
                    <div
                      key={task.id}
                      className={`p-3 rounded-2xl border transition-all ${
                        isClaimed
                          ? 'bg-[#F8FAFC] border-[#E2E8F0] opacity-70'
                          : isTaskDone
                          ? 'bg-amber-50 border-amber-200 shadow-xs'
                          : 'bg-white border-[#E2E8F0]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-start space-x-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                              isClaimed
                                ? 'bg-[#F1F5F9] text-[#94A3B8]'
                                : isTaskDone
                                ? 'bg-[#F59E0B] text-white shadow-sm'
                                : 'bg-[#EEF2FF] text-[#6366F1]'
                            }`}
                          >
                            {task.category === 'seat' ? (
                              <Mic className="w-4 h-4" />
                            ) : task.category === 'chat' ? (
                              <MessageSquare className="w-4 h-4" />
                            ) : task.category === 'follow' ? (
                              <Heart className="w-4 h-4" />
                            ) : task.category === 'gift' ? (
                              <Gift className="w-4 h-4" />
                            ) : task.category === 'share' ? (
                              <Share2 className="w-4 h-4" />
                            ) : (
                              <Clock className="w-4 h-4" />
                            )}
                          </div>

                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center space-x-1.5">
                              <h5 className="text-xs font-bold text-[#0F172A] truncate">
                                {task.title}
                              </h5>
                              <span className="px-1.5 py-0.2 rounded bg-amber-50 border border-amber-200 text-[#D97706] text-[9px] font-black shrink-0 tabular-nums">
                                +{task.expReward} EXP
                              </span>
                            </div>
                            <p className="text-[10px] text-[#64748B] line-clamp-1">
                              {task.description}
                            </p>
                          </div>
                        </div>

                        {/* Action / Claim Button */}
                        <div className="shrink-0">
                          {isClaimed ? (
                            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-[#F1F5F9] text-[#64748B] text-[10px] font-bold border border-[#E2E8F0]">
                              <Check className="w-3 h-3 text-[#10B981]" />
                              <span>Claimed</span>
                            </span>
                          ) : isTaskDone ? (
                            <button
                              onClick={() => claimRoomTask(activeRoom.id, task.id)}
                              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-amber-500 hover:brightness-105 text-white text-xs font-black shadow-sm transition active:scale-95 cursor-pointer animate-pulse"
                            >
                              Claim EXP
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                soundEngine.playClick();
                                if (task.category === 'seat') {
                                  handleTakeSeat();
                                } else if (task.category === 'follow') {
                                  handleToggleRoomFollow();
                                } else if (task.category === 'chat') {
                                  handleQuickGreeting();
                                  updateRoomTaskProgress('chat', 1);
                                } else if (task.category === 'gift') {
                                  onClose();
                                  onOpenGiftModal?.();
                                } else if (task.category === 'share') {
                                  handleShareRoom();
                                } else {
                                  updateRoomTaskProgress('time', 1);
                                }
                              }}
                              className="px-2.5 py-1 rounded-xl bg-[#EEF2FF] hover:bg-indigo-100 border border-indigo-200 text-[#6366F1] text-[11px] font-bold transition active:scale-95 cursor-pointer"
                            >
                              {task.actionLabel}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Progress bar inside task */}
                      <div className="mt-2 flex items-center space-x-2">
                        <div className="flex-1 h-1.5 rounded-full bg-[#F1F5F9] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isTaskDone ? 'bg-[#F59E0B]' : 'bg-[#6366F1]'
                            }`}
                            style={{
                              width: `${Math.min(100, Math.round((task.current / task.target) * 100))}%`,
                            }}
                          ></div>
                        </div>
                        <span className="text-[9px] font-bold text-[#64748B] tabular-nums">
                          {task.current}/{task.target}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: ALL 20 ROOM LEVELS & PERKS */}
          {activeTab === 'perks' && (
            <div className="space-y-2.5">
              <p className="text-[11px] text-[#64748B] px-0.5">
                Progress from <strong className="text-[#0F172A]">LV.1 Bronze Spark</strong> to{' '}
                <strong className="text-[#0F172A]">LV.20 Ultimate Sovereign</strong> to unlock 10, 16, and 20 mic seats plus exclusive metallic crests &amp; room cards!
              </p>

              {roomPerks.map((perk) => (
                <div
                  key={perk.level}
                  className={`p-3 rounded-2xl border flex items-center space-x-3 transition ${
                    perk.isCurrent
                      ? 'ring-2 ring-indigo-500 shadow-sm'
                      : perk.unlocked
                      ? 'bg-white border-emerald-200 shadow-xs'
                      : 'bg-white border-[#E2E8F0] opacity-75'
                  }`}
                  style={
                    perk.isCurrent
                      ? { background: perk.cardGradient, borderColor: perk.borderColor }
                      : undefined
                  }
                >
                  <div className="shrink-0 flex flex-col items-center">
                    <RoomLevelEmblem level={perk.level} size={34} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <h5
                        className={`text-xs font-black truncate ${
                          perk.isCurrent ? perk.titleClass : 'text-[#0F172A]'
                        }`}
                      >
                        Lvl {perk.level} · {perk.name}
                      </h5>
                      <span
                        className={`shrink-0 text-[9px] font-black px-2 py-0.5 rounded-full whitespace-nowrap ${
                          perk.isCurrent
                            ? 'bg-indigo-600 text-white'
                            : perk.unlocked
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]'
                        }`}
                      >
                        {perk.isCurrent ? 'Current' : perk.unlocked ? 'Unlocked' : `${perk.seatCapacity} Seats`}
                      </span>
                    </div>
                    <p
                      className={`text-[10px] mt-0.5 ${
                        perk.isCurrent ? perk.subtitleClass : 'text-[#64748B]'
                      }`}
                    >
                      {perk.perkSummary}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: TRANSACTIONAL ROOM GIFT WALL */}
          {activeTab === 'gift_wall' && (
            <GiftWallGrid
              scope="room"
              targetId={activeRoom.id}
              emptyText="No gifts received in this room yet"
            />
          )}
        </div>

        {/* BOTTOM ACTION BAR */}
        <div className="p-3 border-t border-[#E2E8F0] bg-white flex items-center justify-between">
          <div className="flex items-center space-x-1.5 text-[11px] text-[#64748B]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
            <span>Official Chatzo Audio Stage</span>
          </div>

          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="px-4 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-xs font-bold transition active:scale-95 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
