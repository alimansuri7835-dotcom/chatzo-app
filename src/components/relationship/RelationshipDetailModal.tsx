import React, { useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  X,
  Heart,
  Sparkles,
  CheckCircle2,
  Lock,
  Gift,
  Users,
  MessageCircle,
  Trash2,
  Flame,
  Crown,
  Loader2,
  Calendar,
} from 'lucide-react';
import { RelationshipItem, User } from '../../types';
import {
  computeCpLevelProgress,
  CP_LEVEL_THRESHOLDS,
  DAILY_INTIMACY_RULES,
  getRelationshipCardByType,
  resolveBondDailyIntimacy,
} from '../../config/relationshipSystemConfig';
import { addDailyIntimacyToBond } from '../../services/relationshipGiftingService';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { soundEngine } from '../../utils/soundEffects';
import { RelationshipCardArtwork } from './RelationshipCardArtwork';

interface RelationshipDetailModalProps {
  item: RelationshipItem | null;
  profileUser: User;
  isOwnProfile: boolean;
  onClose: () => void;
  onBondUpdated: (updated: RelationshipItem) => void;
  onOpenSendCardGift: (item: RelationshipItem) => void;
  onVisitProfile: (item: RelationshipItem) => void;
  onOpenChat: (item: RelationshipItem) => void;
  onDissolve: (item: RelationshipItem) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const RelationshipDetailModal: React.FC<RelationshipDetailModalProps> = ({
  item,
  profileUser,
  isOwnProfile,
  onClose,
  onBondUpdated,
  onOpenSendCardGift,
  onVisitProfile,
  onOpenChat,
  onDissolve,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<'tasks' | 'milestones' | 'souvenirs'>('tasks');
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  if (!item) return null;

  const cardDef = getRelationshipCardByType(item.category);
  const totalCp = Math.max(0, Number(item.totalCp ?? item.intimacy ?? 0));
  const levelProg = computeCpLevelProgress(totalCp);
  const dailyState = resolveBondDailyIntimacy(item);

  const leftAvatar = profileUser?.avatar || DEFAULT_AVATAR_DATA_URI;
  const leftName = profileUser?.name || 'You';
  const rightAvatar =
    item.category === 'cp'
      ? item.partnerAvatar || item.avatar || DEFAULT_AVATAR_DATA_URI
      : item.partnerAvatar || item.avatar || DEFAULT_AVATAR_DATA_URI;
  const rightName =
    item.category === 'cp'
      ? item.partnerName || item.name || 'Partner'
      : item.partnerName || item.name || 'Partner';

  const handleCompleteTask = async (taskId: string, points: number, label: string) => {
    if (!isOwnProfile || !item.partnerId || busyTaskId) return;
    setBusyTaskId(taskId);
    soundEngine.playClick();

    const res = await addDailyIntimacyToBond({
      userId: profileUser.id,
      partnerId: item.partnerId,
      relationshipType: item.category,
      points,
      taskId,
    });

    setBusyTaskId(null);

    if (!res.success) {
      soundEngine.playError();
      showToast(res.error || 'Could not claim task.', 'info');
      return;
    }

    if (res.updatedBond) {
      onBondUpdated(res.updatedBond);
    }

    soundEngine.playSuccess();
    if (res.leveledUp) {
      confetti({ particleCount: 70, spread: 80, origin: { y: 0.55 } });
      showToast(
        `🎉 LEVEL UP! ${cardDef.shortTitle} reached CP LV.${res.cpLevel}! (+${res.pointsApplied.toLocaleString()} Intimacy)`,
        'success'
      );
    } else {
      showToast(
        `💖 ${label}: +${res.pointsApplied.toLocaleString()} Daily Intimacy (${res.dailyIntimacy.toLocaleString()}/${res.dailyCap.toLocaleString()})`,
        'success'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/55 backdrop-blur-sm animate-in fade-in"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.97 }}
        transition={{ duration: 0.24 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92vh] bg-[#F8FAFC] rounded-t-3xl sm:rounded-3xl border border-amber-300/80 shadow-2xl overflow-hidden flex flex-col text-[#0F172A]"
      >
        {/* Top Ornate Gold Floral/Wing Banner Card Header (Preserves Twin Avatar, Heartbeat Line & Heart Counter Style) */}
        <div className="relative px-4 pt-4 pb-3.5 bg-gradient-to-br from-[#23103a] via-[#34164f] to-[#1a0d2e] text-white overflow-hidden shrink-0 border-b-2 border-amber-400/70">
          {/* Ornate Gold Corner Flourishes & Glow */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_25%,rgba(251,191,36,0.22),transparent_65%)]" />
          <div className="pointer-events-none absolute top-1.5 left-2 text-amber-300/60 text-xs select-none">
            ✦ ❀ 🪽
          </div>
          <div className="pointer-events-none absolute top-1.5 right-11 text-amber-300/60 text-xs select-none">
            🪽 ❀ ✦
          </div>

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 border border-amber-300/40 flex items-center justify-center text-white transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Relationship Category & Level Badge */}
          <div className="relative z-10 flex items-center justify-center space-x-2 mb-3">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider text-white bg-gradient-to-r ${cardDef.gradient} border border-amber-200/70 shadow-sm`}
            >
              {cardDef.icon} {cardDef.label}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[10px] font-black tracking-wide">
              CP LV.{levelProg.cpLevel} • {levelProg.title}
            </span>
          </div>

          {/* Ornate Twin Avatar Banner with Heartbeat Line & Heart Counter */}
          <div className="relative z-10 rounded-2xl p-3 border-2 border-amber-300/75 bg-gradient-to-r from-amber-500/10 via-rose-500/15 to-amber-500/10 shadow-[0_0_24px_rgba(251,191,36,0.18)]">
            <div className="flex items-center justify-between gap-2">
              {/* Left Avatar */}
              <div className="flex flex-col items-center w-[76px] shrink-0">
                <div className="w-14 h-14 rounded-full p-[2.5px] bg-gradient-to-tr from-amber-300 via-yellow-200 to-rose-400 shadow-md">
                  <img
                    src={leftAvatar}
                    alt={leftName}
                    className="w-full h-full rounded-full object-cover bg-[#1e1033]"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <span className="text-[10.5px] font-black text-amber-100 truncate max-w-full mt-1">
                  {leftName}
                </span>
              </div>

              {/* Center Heartbeat ECG Line + Glowing Heart Counter */}
              <div className="flex-1 flex flex-col items-center justify-center min-w-0">
                <svg
                  viewBox="0 0 140 32"
                  className="w-full h-7 overflow-visible"
                  fill="none"
                >
                  <path
                    d="M2 16 L36 16 L46 6 L56 26 L66 10 L74 22 L84 16 L138 16"
                    stroke="url(#relHeartbeatGrad)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <defs>
                    <linearGradient id="relHeartbeatGrad" x1="0" y1="0" x2="140" y2="0">
                      <stop offset="0%" stopColor="#fde68a" stopOpacity="0.4" />
                      <stop offset="50%" stopColor="#fb7185" />
                      <stop offset="100%" stopColor="#fde68a" stopOpacity="0.4" />
                    </linearGradient>
                  </defs>
                </svg>

                <div className="-mt-1 inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 border border-amber-200/80 shadow-md">
                  <Heart className="w-3.5 h-3.5 text-white fill-white animate-pulse" />
                  <span className="text-xs font-black text-white tabular-nums tracking-tight">
                    {totalCp.toLocaleString('en-IN')} CP
                  </span>
                </div>
                <span className="text-[9.5px] text-amber-200/85 font-semibold mt-1">
                  {item.sinceDate ? `Bonded • ${item.sinceDate}` : 'Active Bond'}
                </span>
              </div>

              {/* Right Partner Avatar */}
              <div className="flex flex-col items-center w-[76px] shrink-0">
                <div className="w-14 h-14 rounded-full p-[2.5px] bg-gradient-to-tr from-rose-400 via-amber-200 to-amber-400 shadow-md">
                  <img
                    src={rightAvatar}
                    alt={rightName}
                    className="w-full h-full rounded-full object-cover bg-[#1e1033]"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <span className="text-[10.5px] font-black text-amber-100 truncate max-w-full mt-1">
                  {rightName}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-3.5">
          {/* 1. CP LEVEL PROGRESSION CARD */}
          <div className="rounded-2xl bg-white border border-amber-200/80 p-3.5 shadow-xs space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-1.5">
                <Crown className="w-4 h-4 text-amber-500" />
                <span className="text-xs font-black text-[#0F172A]">
                  CP Level {levelProg.cpLevel} Progress
                </span>
              </div>
              <span className="text-[11px] font-black text-rose-600 tabular-nums">
                {levelProg.nextLevelCp
                  ? `${totalCp.toLocaleString()} / ${levelProg.nextLevelCp.toLocaleString()} CP`
                  : `${totalCp.toLocaleString()} CP (MAX LV.6)`}
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-[#F1F5F9] overflow-hidden border border-[#E2E8F0]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${levelProg.progressPercent}%` }}
                transition={{ duration: 0.45 }}
                className={`h-full bg-gradient-to-r ${levelProg.badgeGradient} rounded-full`}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] text-[#64748B] font-semibold">
              <span>{levelProg.perk}</span>
              {levelProg.nextLevelCp && (
                <span className="text-indigo-600 font-bold tabular-nums shrink-0 ml-2">
                  {levelProg.remainingToNext.toLocaleString()} CP to LV.{levelProg.cpLevel + 1}
                </span>
              )}
            </div>
          </div>

          {/* 2. DAILY INTIMACY TRACKER CARD (Starts at 0 after card accept, resets daily on YYYY-MM-DD at 00:00 IST) */}
          <div className="rounded-2xl bg-gradient-to-r from-rose-50 via-pink-50/70 to-amber-50/70 border border-rose-200/80 p-3.5 shadow-xs space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-1.5">
                <Flame className="w-4 h-4 text-rose-500" />
                <span className="text-xs font-black text-[#0F172A]">Today's XP: {dailyState.dailyIntimacy.toLocaleString()} / 20,000</span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-white text-slate-600 border border-rose-200 inline-flex items-center gap-0.5">
                  <Calendar className="w-2.5 h-2.5" />
                  {dailyState.dayKey}
                </span>
              </div>
              <span className="text-[11px] font-black text-rose-600 tabular-nums">
                {dailyState.dailyIntimacy.toLocaleString()} / 20,000
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-white/90 overflow-hidden border border-rose-200/70">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${dailyState.dailyProgressPercent}%` }}
                transition={{ duration: 0.4 }}
                className="h-full bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 rounded-full"
              />
            </div>

            <div className="flex items-center justify-between text-[10px] text-[#64748B] font-bold">
              <span>Gifting: {(dailyState.dailyGiftingXp || 0).toLocaleString()} / 18,000</span>
              <span>Sitting: {(dailyState.dailySittingXp || 0).toLocaleString()} / 2,000</span>
            </div>

            <p className="text-[9.5px] text-[#64748B]">
              Total XP is permanent and cumulative. Today's XP counters reset at 00:00 IST (Max 20,000 XP/day: 18K Gifting + 2K Sitting).
            </p>
          </div>

          {/* 3. TABS: TASKS • MILESTONES • SOUVENIRS */}
          <div className="flex items-center space-x-1 rounded-2xl bg-[#F1F5F9] p-1 border border-[#E2E8F0]">
            {[
              { id: 'tasks', label: 'Daily Tasks' },
              { id: 'milestones', label: 'CP Levels' },
              { id: 'souvenirs', label: 'Souvenirs' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab(t.id as any);
                }}
                className={`flex-1 py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* TAB 1: DAILY INTIMACY TASKS */}
          {activeTab === 'tasks' && (
            <div className="space-y-2">
              {DAILY_INTIMACY_RULES.tasks.map((task) => {
                const isDone = dailyState.completedTaskIds.includes(task.id);
                const capReached = dailyState.remainingCap <= 0;
                const isBusy = busyTaskId === task.id;
                return (
                  <div
                    key={task.id}
                    className={`p-3 rounded-2xl border bg-white flex items-center justify-between gap-2.5 shadow-2xs ${
                      isDone ? 'border-emerald-200 bg-emerald-50/30' : 'border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-lg shrink-0">
                        {task.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#0F172A] truncate">
                          {task.title}
                        </div>
                        <div className="text-[10px] text-[#64748B] leading-tight">
                          {task.description}
                        </div>
                        <span className="inline-block mt-0.5 text-[9.5px] font-black text-rose-600 tabular-nums">
                          +{task.points.toLocaleString()} Intimacy &amp; CP
                        </span>
                      </div>
                    </div>

                    {isOwnProfile ? (
                      isDone ? (
                        <span className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black flex items-center space-x-1 shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Done</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={capReached || Boolean(busyTaskId)}
                          onClick={() => handleCompleteTask(task.id, task.points, task.title)}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white text-[10px] font-black shadow-xs active:scale-95 transition cursor-pointer disabled:opacity-45 shrink-0"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : capReached ? (
                            'Cap Max'
                          ) : (
                            task.actionLabel
                          )}
                        </button>
                      )
                    ) : (
                      <span className="text-[10px] font-bold text-[#64748B] shrink-0">
                        {isDone ? 'Completed' : 'Daily'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: CP LEVEL PROGRESSION MILESTONES (50K -> 175K -> 500K -> 1M -> 1.8M) */}
          {activeTab === 'milestones' && (
            <div className="space-y-2">
              {CP_LEVEL_THRESHOLDS.map((tier) => {
                const unlocked = levelProg.cpLevel >= tier.level;
                const isCurrent = levelProg.cpLevel === tier.level;
                return (
                  <div
                    key={tier.level}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                      isCurrent
                        ? 'bg-amber-50/80 border-amber-300 shadow-xs'
                        : unlocked
                        ? 'bg-white border-emerald-200'
                        : 'bg-white/75 border-[#E2E8F0] opacity-75'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl bg-gradient-to-br ${tier.badgeGradient} text-white font-black text-xs flex items-center justify-center shadow-xs shrink-0`}
                      >
                        LV.{tier.level}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                          <span>{tier.title}</span>
                          {isCurrent && (
                            <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-amber-950 text-[8.5px] font-black">
                              CURRENT
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#64748B] leading-tight">
                          {tier.perk}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[10.5px] font-black text-rose-600 tabular-nums">
                        {tier.minCp.toLocaleString()} CP
                      </div>
                      <div className="text-[9px] font-bold text-[#64748B] mt-0.5 flex items-center justify-end gap-0.5">
                        {unlocked ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            <span className="text-emerald-600">Unlocked</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3 text-slate-400" />
                            <span>Locked</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: SOUVENIRS */}
          {activeTab === 'souvenirs' && (
            <div className="grid grid-cols-2 gap-2.5">
              {/* Accepted Relationship Card Souvenir */}
              <div className="p-2.5 rounded-2xl border border-amber-300 bg-gradient-to-b from-amber-50/80 to-white text-center shadow-xs flex flex-col items-center">
                <div className="w-14 h-[74px] rounded-lg overflow-hidden border border-amber-300 shadow-sm mb-1.5">
                  <RelationshipCardArtwork
                    card={cardDef}
                    className="w-full h-full object-cover select-none"
                  />
                </div>
                <div className="text-xs font-black text-[#0F172A]">{cardDef.cardName}</div>
                <div className="text-[10px] font-bold text-rose-600 tabular-nums mt-0.5">
                  +{cardDef.cpPoints.toLocaleString()} Base CP
                </div>
                <div className="text-[9px] text-emerald-600 font-bold mt-1">
                  ✦ Active Keepsake
                </div>
              </div>

              {/* Milestone Souvenirs */}
              {CP_LEVEL_THRESHOLDS.map((tier) => {
                const unlocked = levelProg.cpLevel >= tier.level;
                return (
                  <div
                    key={`souv-${tier.level}`}
                    className={`p-3 rounded-2xl border text-center ${
                      unlocked
                        ? 'border-indigo-200 bg-white shadow-xs'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] opacity-65'
                    }`}
                  >
                    <div className="text-2xl mb-1">{tier.souvenirIcon}</div>
                    <div className="text-xs font-extrabold text-[#0F172A] leading-tight">
                      {tier.souvenirName}
                    </div>
                    <div className="text-[9.5px] font-bold text-[#64748B] mt-1">
                      {unlocked ? `Unlocked at LV.${tier.level}` : `Unlock at ${tier.minCp.toLocaleString()} CP`}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 4. QUICK ACTIONS */}
          <div className="pt-1 space-y-2">
            {isOwnProfile && (
              <button
                type="button"
                onClick={() => onOpenSendCardGift(item)}
                className={`w-full py-2.5 rounded-xl bg-gradient-to-r ${cardDef.gradient} text-white font-black text-xs shadow-md active:scale-95 transition flex items-center justify-center space-x-1.5 cursor-pointer`}
              >
                <Gift className="w-4 h-4" />
                <span>
                  Send {cardDef.label} Card (+{cardDef.cpPoints.toLocaleString()} CP)
                </span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              {item.partnerId && (
                <button
                  type="button"
                  onClick={() => onVisitProfile(item)}
                  className="py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#6366F1] border border-indigo-200 font-bold text-xs transition flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Visit Profile</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenChat(item)}
                className="py-2 rounded-xl bg-white hover:bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0] font-bold text-xs transition flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#6366F1]" />
                <span>Open Chat</span>
              </button>
            </div>

            {isOwnProfile && (
              <button
                type="button"
                onClick={() => onDissolve(item)}
                className="w-full py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-[#F43F5E] font-bold text-xs border border-rose-200 transition flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Dissolve Relationship (Free Slot)</span>
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
