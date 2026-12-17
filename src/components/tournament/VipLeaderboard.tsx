import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Crown,
  Trophy,
  Sparkles,
  Flame,
  Shield,
  TrendingUp,
  TrendingDown,
  Minus,
  Gift,
  Zap,
  Award,
  Star,
  Info,
  X,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Gem,
  Medal,
  SlidersHorizontal,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { VipLeaderboardEntry } from '../../types';
import { VipBadge, getVipTierFromLevel } from '../common/VipBadge';
import { VIP_SEASON_REWARDS, VipSeasonReward } from '../../data/tournamentData';
import { soundEngine } from '../../utils/soundEffects';
import confetti from 'canvas-confetti';

interface VipLeaderboardProps {
  onOpenContributeModal?: () => void;
}

type TimeframeOption = 'season' | 'alltime' | 'weekly' | 'daily';
type MetricFilter = 'prestige' | 'gifting' | 'spend';

export const VipLeaderboard: React.FC<VipLeaderboardProps> = ({ onOpenContributeModal }) => {
  const {
    user,
    vipLeaderboard,
    saluteVipUser,
    boostUserVipStats,
    setCurrentScreen,
    showToast,
  } = useApp();

  const [timeframe, setTimeframe] = useState<TimeframeOption>('season');
  const [metricFilter, setMetricFilter] = useState<MetricFilter>('prestige');
  const [selectedVipUser, setSelectedVipUser] = useState<VipLeaderboardEntry | null>(null);
  const [isRewardsModalOpen, setIsRewardsModalOpen] = useState<boolean>(false);
  const [isFormulaExplainerOpen, setIsFormulaExplainerOpen] = useState<boolean>(false);

  // Compute filtered & dynamically sorted leaderboard entries
  const sortedEntries = useMemo(() => {
    const list = [...vipLeaderboard];

    // Multipliers based on timeframe for dynamic feel
    const factor =
      timeframe === 'alltime' ? 2.4 : timeframe === 'weekly' ? 0.35 : timeframe === 'daily' ? 0.08 : 1.0;

    return list
      .map((item) => {
        let score = item.prestigeScore;
        let spend = item.totalVipSpendInr;
        let gifted = item.diamondsGifted;

        if (timeframe !== 'season') {
          score = Math.floor(score * factor);
          spend = Math.floor(spend * factor);
          gifted = Math.floor(gifted * factor);
        }

        if (metricFilter === 'gifting') {
          score = gifted;
        } else if (metricFilter === 'spend') {
          score = spend;
        }

        return {
          ...item,
          totalVipSpendInr: spend,
          diamondsGifted: gifted,
          prestigeScore: score,
        };
      })
      .sort((a, b) => b.prestigeScore - a.prestigeScore)
      .map((entry, idx) => ({
        ...entry,
        rank: idx + 1,
      }));
  }, [vipLeaderboard, timeframe, metricFilter]);

  // Top 3 Podium contenders
  const top1 = sortedEntries[0];
  const top2 = sortedEntries[1];
  const top3 = sortedEntries[2];
  const restEntries = sortedEntries.slice(3);

  // Current logged in user's position
  const myEntry = sortedEntries.find((e) => e.userId === user.id) || {
    id: 'my-entry',
    userId: user.id,
    name: user.name,
    username: user.username,
    avatar: user.avatar,
    state: user.state || 'Gujarat',
    vipLevel: user.vipLevel || 8,
    vipTier: (user.vipTier === 'SVIP' ? 'crown' : getVipTierFromLevel(user.vipLevel || 8)) as any,
    chatzoLevel: user.chatzoLevel || user.level || 18,
    totalVipSpendInr: user.totalVipSpendInr || 650000,
    diamondsGifted: user.contribution || 5120000,
    totalGiftsCount: 12800,
    prestigeScore: 1162000,
    rank: 2,
    previousRank: 3,
    rankChange: 'up' as const,
    topGiftSent: { name: 'Cyber Rocket', icon: '🚀', count: 98 },
    eliteTitle: '💎 Diamond High-Roller',
    streakDays: 28,
    recentActivity: 'Active in Grand Finals',
  };

  const myRank = myEntry.rank;
  const userAhead = myRank > 1 ? sortedEntries[myRank - 2] : null;
  const pointsToOvertake = userAhead ? Math.max(100, userAhead.prestigeScore - myEntry.prestigeScore + 500) : 0;

  const handleSalute = (entry: VipLeaderboardEntry, e: React.MouseEvent) => {
    e.stopPropagation();
    saluteVipUser(entry.userId);
    try {
      confetti({
        particleCount: 25,
        spread: 45,
        origin: { y: 0.7 },
        colors: ['#f59e0b', '#ec4899', '#8b5cf6', '#eab308'],
      });
    } catch {}
  };

  const handleInspectUser = (entry: VipLeaderboardEntry) => {
    soundEngine.playClick();
    setSelectedVipUser(entry);
  };

  return (
    <div className="space-y-4 pb-20 relative">
      {/* 1. LUXURY HERO BANNER */}
      <div
        className="relative rounded-3xl overflow-hidden p-4 border border-amber-200 shadow-[0_4px_20px_rgba(15,23,42,0.06)]"
        style={{ background: 'linear-gradient(135deg, #FEF3C7 0%, #FFFFFF 55%, #EEF2FF 100%)' }}
      >
        <div className="relative z-10 flex items-start justify-between">
          <div>
            <div className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-[10px] font-black text-amber-800 uppercase tracking-wider mb-1.5 shadow-sm">
              <Crown className="w-3 h-3 text-[#F59E0B] fill-[#F59E0B] animate-pulse" />
              <span>Imperial VIP Pantheon</span>
            </div>
            <h3 className="text-base font-black text-[#0F172A] tracking-wide">
              VIP HIGH-ROLLER LEADERBOARD
            </h3>
            <p className="text-[10px] text-[#64748B] mt-0.5 max-w-xs font-medium">
              Honoring elite contributors ranked by cumulative spend &amp; virtual gifting activity.
            </p>
          </div>

          <button
            onClick={() => setIsRewardsModalOpen(true)}
            className="p-2 px-3 rounded-xl bg-gradient-to-r from-[#F59E0B] to-amber-500 text-white text-[10px] font-black flex items-center space-x-1.5 shadow-sm hover:brightness-105 active:scale-95 transition shrink-0"
          >
            <Trophy className="w-3.5 h-3.5 text-white" />
            <span>Prizes</span>
          </button>
        </div>

        {/* Gamified Formula Banner */}
        <div className="mt-3 p-2.5 rounded-2xl bg-white border border-[#E2E8F0] flex items-center justify-between text-[10px] shadow-sm">
          <div className="flex items-center space-x-2 text-[#1E293B]">
            <Sparkles className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
            <span>
              <strong>Prestige Score:</strong> (₹ Recharge Spend × 1.2) + (💎 Gifted × 0.1)
            </span>
          </div>
          <button
            onClick={() => setIsFormulaExplainerOpen(!isFormulaExplainerOpen)}
            className="text-[#6366F1] hover:text-indigo-800 font-bold underline text-[9px] shrink-0 ml-1"
          >
            {isFormulaExplainerOpen ? 'Hide' : 'Rules'}
          </button>
        </div>

        {/* Collapsible Formula Explainer */}
        <AnimatePresence>
          {isFormulaExplainerOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="mt-2 p-3 rounded-2xl bg-white border border-amber-200 text-[10px] text-[#1E293B] space-y-1.5 overflow-hidden shadow-sm"
            >
              <div className="font-bold text-amber-800 flex items-center space-x-1">
                <Shield className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>Fair Play &amp; Prestige Calculation</span>
              </div>
              <p className="text-[#64748B] leading-relaxed text-[9px]">
                1. <strong className="text-[#0F172A]">Spend Score:</strong> Earned whenever real INR diamond packs are recharged into your account.
              </p>
              <p className="text-[#64748B] leading-relaxed text-[9px]">
                2. <strong className="text-[#0F172A]">Gifting Generosity:</strong> Total value of diamonds bestowed upon room hosts, creators, and tournament matches.
              </p>
              <p className="text-[#64748B] leading-relaxed text-[9px]">
                3. <strong className="text-[#0F172A]">Anti-Collusion:</strong> Self-gifting does not contribute to Prestige. Final snapshot locks at Season 4 finale!
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 2. TIMEFRAME & METRIC SELECTORS */}
      <div className="space-y-2">
        {/* Timeframe selector */}
        <div className="flex bg-white p-1 rounded-2xl border border-[#E2E8F0] shadow-sm text-[10px] font-bold">
          {(
            [
              { id: 'season', label: '🏆 Season 4', desc: 'Active Clash' },
              { id: 'alltime', label: '👑 All-Time', desc: 'Legends' },
              { id: 'weekly', label: '⚡ Weekly Rush', desc: '7 Days' },
              { id: 'daily', label: '🎯 24h Top', desc: 'Today' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => {
                soundEngine.playClick();
                setTimeframe(t.id);
              }}
              className={`flex-1 py-2 rounded-xl transition ${
                timeframe === t.id
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Metric Filter Tabs */}
        <div className="flex items-center justify-between px-1 text-[10px]">
          <span className="text-[#64748B] font-bold uppercase tracking-wider flex items-center space-x-1">
            <SlidersHorizontal className="w-3 h-3 text-[#64748B]" />
            <span>Rank By:</span>
          </span>
          <div className="flex items-center space-x-1.5">
            {(
              [
                { id: 'prestige', label: '🌟 Prestige' },
                { id: 'gifting', label: '🎁 Gifted 💎' },
                { id: 'spend', label: '💳 Recharge ₹' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  soundEngine.playClick();
                  setMetricFilter(m.id);
                }}
                className={`px-2.5 py-1 rounded-lg font-bold transition text-[9px] ${
                  metricFilter === m.id
                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-sm'
                    : 'bg-white text-[#64748B] border border-[#E2E8F0] hover:text-[#0F172A]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. IMPERIAL OLYMPIC PODIUM (Top 1, 2, 3) */}
      {top1 && top2 && top3 && (
        <div className="pt-2">
          <div className="grid grid-cols-3 gap-2 items-end">
            {/* Rank 2 (Left - Silver) */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              onClick={() => handleInspectUser(top2)}
              className="flex flex-col items-center cursor-pointer group"
            >
              {/* Silver Crown Icon */}
              <div className="w-6 h-6 rounded-full bg-slate-400 text-white font-black text-[10px] flex items-center justify-center shadow-sm mb-1 border border-white tabular-nums">
                #2
              </div>

              {/* Silver Avatar */}
              <div className="relative mb-2">
                <img
                  src={top2.avatar}
                  alt={top2.name}
                  className="w-14 h-14 rounded-full object-cover border-2 border-slate-400 shadow-md group-hover:scale-105 transition"
                />
                <div className="absolute -bottom-1 -right-1 z-30">
                  <VipBadge level={top2.vipLevel} size="xs" variant="compact" />
                </div>
              </div>

              <span className="text-[11px] font-black text-[#0F172A] text-center truncate w-full px-1">
                {top2.name}
              </span>
              <span className="text-[9px] text-[#64748B] truncate">{top2.state}</span>

              {/* Score Pedestal */}
              <div className="w-full mt-2 pt-2.5 pb-3 px-1 rounded-t-2xl bg-gradient-to-b from-slate-100 to-white border-t-2 border-x border-slate-300 text-center shadow-[0_4px_20px_rgba(15,23,42,0.06)] h-32 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-black text-[#0F172A] font-mono tabular-nums block">
                    {top2.prestigeScore.toLocaleString()}
                  </span>
                  <span className="text-[8px] text-[#64748B] uppercase font-bold">Prestige</span>
                </div>

                <div className="space-y-1">
                  <div className="text-[8px] text-[#1E293B] bg-[#F1F5F9] py-0.5 rounded px-1 truncate tabular-nums">
                    ₹{(top2.totalVipSpendInr / 100000).toFixed(1)}L Spend
                  </div>
                  <div className="text-[8px] text-amber-700 bg-amber-50 border border-amber-200 py-0.5 rounded px-1 truncate font-mono tabular-nums">
                    💎 {(top2.diamondsGifted / 1000000).toFixed(1)}M
                  </div>
                </div>

                <button
                  onClick={(e) => handleSalute(top2, e)}
                  className="w-full py-1 rounded-lg bg-[#F1F5F9] hover:bg-slate-200 text-[#0F172A] text-[8px] font-bold flex items-center justify-center space-x-0.5 active:scale-95 transition"
                >
                  <span>Salute</span>
                  <Crown className="w-2.5 h-2.5 text-slate-500" />
                </button>
              </div>
            </motion.div>

            {/* Rank 1 (Center - Gold Imperial Crown) */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => handleInspectUser(top1)}
              className="flex flex-col items-center cursor-pointer group z-10 -mt-3"
            >
              {/* Golden Emperor Crown Icon */}
              <div className="relative mb-1">
                <Crown className="w-6 h-6 text-[#F59E0B] fill-[#F59E0B] animate-bounce" />
                <div className="w-6 h-6 rounded-full bg-gradient-to-r from-[#F59E0B] to-amber-400 text-white font-black text-[10px] flex items-center justify-center shadow-md border border-white mx-auto -mt-1 tabular-nums">
                  #1
                </div>
              </div>

              {/* Gold Avatar */}
              <div className="relative mb-2">
                <img
                  src={top1.avatar}
                  alt={top1.name}
                  className="w-16 h-16 rounded-full object-cover border-2 border-[#F59E0B] shadow-lg group-hover:scale-105 transition"
                />
                <div className="absolute -bottom-1 -right-1 z-30">
                  <VipBadge level={top1.vipLevel} size="xs" variant="compact" />
                </div>
              </div>

              <span className="text-xs font-black text-[#0F172A] text-center truncate w-full px-1">
                {top1.name}
              </span>
              <span className="text-[9px] text-amber-700 font-bold truncate">
                {top1.eliteTitle.split(' ')[1] || 'Sovereign'}
              </span>

              {/* Grand Pedestal */}
              <div className="w-full mt-2 pt-3 pb-3.5 px-1.5 rounded-t-2xl bg-gradient-to-b from-amber-100 via-amber-50 to-white border-t-2 border-x border-[#F59E0B] text-center shadow-[0_8px_24px_rgba(245,158,11,0.16)] h-40 flex flex-col justify-between relative overflow-hidden">
                <div>
                  <span className="text-sm font-black text-amber-800 font-mono tabular-nums block">
                    {top1.prestigeScore.toLocaleString()}
                  </span>
                  <span className="text-[8px] text-amber-700 uppercase font-black tracking-wider">
                    Imperial Prestige
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-[9px] font-bold text-amber-800 bg-white py-0.5 rounded px-1 truncate border border-amber-200 tabular-nums">
                    💳 ₹{(top1.totalVipSpendInr / 100000).toFixed(2)}L
                  </div>
                  <div className="text-[9px] font-bold text-sky-700 bg-sky-50 border border-sky-200 py-0.5 rounded px-1 truncate font-mono tabular-nums">
                    💎 {(top1.diamondsGifted / 1000000).toFixed(2)}M
                  </div>
                </div>

                <button
                  onClick={(e) => handleSalute(top1, e)}
                  className="w-full py-1.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-amber-500 hover:brightness-105 text-white text-[9px] font-black flex items-center justify-center space-x-1 shadow-sm active:scale-95 transition cursor-pointer"
                >
                  <Crown className="w-3 h-3 text-white" />
                  <span>Imperial Salute</span>
                </button>
              </div>
            </motion.div>

            {/* Rank 3 (Right - Bronze) */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              onClick={() => handleInspectUser(top3)}
              className="flex flex-col items-center cursor-pointer group"
            >
              {/* Bronze Crown Icon */}
              <div className="w-6 h-6 rounded-full bg-amber-700 text-white font-black text-[10px] flex items-center justify-center shadow-sm mb-1 border border-white tabular-nums">
                #3
              </div>

              {/* Bronze Avatar */}
              <div className="relative mb-2">
                <img
                  src={top3.avatar}
                  alt={top3.name}
                  className="w-14 h-14 rounded-full object-cover border-2 border-amber-600 shadow-md group-hover:scale-105 transition"
                />
                <div className="absolute -bottom-1 -right-1 z-30">
                  <VipBadge level={top3.vipLevel} size="xs" variant="compact" />
                </div>
              </div>

              <span className="text-[11px] font-black text-[#0F172A] text-center truncate w-full px-1">
                {top3.name}
              </span>
              <span className="text-[9px] text-[#64748B] truncate">{top3.state}</span>

              {/* Score Pedestal */}
              <div className="w-full mt-2 pt-2.5 pb-3 px-1 rounded-t-2xl bg-gradient-to-b from-orange-100/80 to-white border-t-2 border-x border-orange-300 text-center shadow-[0_4px_20px_rgba(15,23,42,0.06)] h-28 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-black text-amber-800 font-mono tabular-nums block">
                    {top3.prestigeScore.toLocaleString()}
                  </span>
                  <span className="text-[8px] text-[#64748B] uppercase font-bold">Prestige</span>
                </div>

                <div className="space-y-1">
                  <div className="text-[8px] text-[#1E293B] bg-[#F1F5F9] py-0.5 rounded px-1 truncate tabular-nums">
                    ₹{(top3.totalVipSpendInr / 100000).toFixed(1)}L Spend
                  </div>
                  <div className="text-[8px] text-amber-700 bg-amber-50 border border-amber-200 py-0.5 rounded px-1 truncate font-mono tabular-nums">
                    💎 {(top3.diamondsGifted / 1000000).toFixed(1)}M
                  </div>
                </div>

                <button
                  onClick={(e) => handleSalute(top3, e)}
                  className="w-full py-1 rounded-lg bg-orange-100 hover:bg-orange-200 text-amber-800 text-[8px] font-bold flex items-center justify-center space-x-0.5 active:scale-95 transition"
                >
                  <span>Salute</span>
                  <Crown className="w-2.5 h-2.5 text-amber-700" />
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      )}

      {/* 4. DETAILED LEADERBOARD LIST (Ranks 4+) */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-[11px] text-[#64748B] font-bold px-1.5">
          <span>Rank &amp; High-Roller</span>
          <span>Prestige &amp; Spend</span>
        </div>

        {restEntries.map((player) => {
          const isSelf = player.userId === user.id;

          return (
            <motion.div
              key={player.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => handleInspectUser(player)}
              className={`p-3 rounded-2xl border transition-all cursor-pointer relative overflow-hidden shadow-[0_4px_20px_rgba(15,23,42,0.05)] ${
                isSelf
                  ? 'bg-amber-50/70 border-amber-300 ring-1 ring-amber-400/40'
                  : 'bg-white border-[#E2E8F0] hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5 min-w-0">
                  {/* Rank Badge & Trend */}
                  <div className="flex flex-col items-center justify-center w-7 shrink-0">
                    <span className="font-black text-xs text-[#0F172A] font-mono tabular-nums">
                      #{player.rank}
                    </span>
                    <div className="flex items-center text-[8px] mt-0.5">
                      {player.rankChange === 'up' && (
                        <span className="text-emerald-600 flex items-center font-bold">
                          <TrendingUp className="w-2.5 h-2.5" />
                        </span>
                      )}
                      {player.rankChange === 'down' && (
                        <span className="text-rose-600 flex items-center font-bold">
                          <TrendingDown className="w-2.5 h-2.5" />
                        </span>
                      )}
                      {player.rankChange === 'same' && (
                        <span className="text-[#64748B] flex items-center font-bold">
                          <Minus className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Avatar */}
                  <div className="relative shrink-0">
                    <img
                      src={player.avatar}
                      alt={player.name}
                      className="w-10 h-10 rounded-2xl object-cover border border-[#E2E8F0]"
                    />
                    <div className="absolute -bottom-1 -right-1 scale-90">
                      <VipBadge level={player.vipLevel} size="xs" variant="compact" />
                    </div>
                  </div>

                  {/* Details */}
                  <div className="min-w-0">
                    <div className="flex items-center space-x-1.5">
                      <span className="text-xs font-black text-[#0F172A] truncate">{player.name}</span>
                      {isSelf && (
                        <span className="px-1.5 py-0.2 rounded bg-[#F59E0B] text-white text-[8px] font-black shrink-0">
                          YOU
                        </span>
                      )}
                    </div>

                    <div className="flex items-center space-x-1.5 mt-0.5 text-[9px] text-[#64748B] truncate">
                      <span className="text-amber-700 font-medium truncate">
                        {player.eliteTitle.split(' ')[1] || 'Benefactor'}
                      </span>
                      <span>•</span>
                      <span>{player.state}</span>
                      <span>•</span>
                      <span className="text-amber-700 font-mono tabular-nums">🔥 {player.streakDays}d</span>
                    </div>

                    {/* Spend stats tags */}
                    <div className="flex items-center space-x-1.5 mt-1 text-[8px] tabular-nums">
                      <span className="px-1.5 py-0.2 rounded bg-[#F1F5F9] text-[#1E293B] border border-[#E2E8F0]">
                        💳 ₹{(player.totalVipSpendInr / 100000).toFixed(1)}L
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-sky-50 text-sky-700 border border-sky-200 font-mono">
                        💎 {(player.diamondsGifted / 1000000).toFixed(1)}M
                      </span>
                      <span className="px-1 py-0.2 rounded bg-amber-50 border border-amber-200 text-amber-800" title={`Top Gift: ${player.topGiftSent.name}`}>
                        {player.topGiftSent.icon} x{player.topGiftSent.count}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Score & Salute */}
                <div className="text-right shrink-0 flex flex-col items-end space-y-1.5 ml-2">
                  <span className="text-xs font-black text-amber-700 font-mono tabular-nums block">
                    {player.prestigeScore.toLocaleString()}
                  </span>

                  <button
                    onClick={(e) => handleSalute(player, e)}
                    className="p-1 px-2 rounded-lg bg-[#F1F5F9] hover:bg-amber-500 hover:text-white text-[#0F172A] text-[9px] font-bold flex items-center space-x-1 transition active:scale-95 border border-[#E2E8F0]"
                    title="Send Salute to this VIP"
                  >
                    <span>Salute</span>
                    <Crown className="w-2.5 h-2.5 text-[#F59E0B]" />
                  </button>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* 5. STICKY DOCKED BOTTOM: "MY VIP STANDING" */}
      <div className="sticky bottom-2 z-20 mt-4">
        <div className="p-3 rounded-2xl bg-white border-2 border-[#F59E0B] shadow-[0_8px_30px_rgba(15,23,42,0.12)] space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="relative">
                <img
                  src={myEntry.avatar}
                  alt={myEntry.name}
                  className="w-10 h-10 rounded-2xl object-cover border-2 border-[#F59E0B] shadow-sm"
                />
                <div className="absolute -bottom-1 -right-1">
                  <VipBadge level={myEntry.vipLevel} size="xs" variant="compact" />
                </div>
              </div>

              <div className="min-w-0">
                <div className="flex items-center space-x-1.5">
                  <span className="text-xs font-black text-[#0F172A] truncate">{myEntry.name}</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-[#F59E0B] text-white text-[9px] font-black tabular-nums">
                    Rank #{myRank}
                  </span>
                </div>
                <div className="text-[10px] text-amber-700 font-mono mt-0.5 tabular-nums">
                  Prestige: <strong>{myEntry.prestigeScore.toLocaleString()}</strong> pts
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center space-x-1.5 shrink-0">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setCurrentScreen('wallet');
                }}
                className="py-1.5 px-2.5 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-[#0F172A] text-[10px] font-bold flex items-center space-x-1 border border-[#E2E8F0] active:scale-95 transition"
              >
                <Gem className="w-3 h-3 text-sky-500" />
                <span>Recharge</span>
              </button>

              <button
                onClick={() => {
                  soundEngine.playClick();
                  if (onOpenContributeModal) {
                    onOpenContributeModal();
                  } else {
                    showToast('Sending gifts boosts your VIP gifting rank!', 'info');
                  }
                }}
                className="py-1.5 px-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[10px] font-black flex items-center space-x-1 shadow-sm hover:brightness-105 active:scale-95 transition"
              >
                <Gift className="w-3 h-3 text-white" />
                <span>Gift</span>
              </button>
            </div>
          </div>

          {/* Gamified Gap Tracker & Demo Boost Button */}
          <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[9px]">
            <div className="text-[#64748B] flex items-center space-x-1 truncate max-w-[210px]">
              {userAhead ? (
                <>
                  <Zap className="w-3 h-3 text-[#F59E0B] shrink-0" />
                  <span className="truncate">
                    Need <strong className="text-[#0F172A]">+{pointsToOvertake.toLocaleString()}</strong> pts to overtake #{userAhead.rank} {userAhead.name}!
                  </span>
                </>
              ) : (
                <>
                  <Crown className="w-3 h-3 text-[#F59E0B] shrink-0" />
                  <span className="text-amber-700 font-bold">You are #1 Sovereign of Season 4! Defend your throne!</span>
                </>
              )}
            </div>

            {/* Interactive Demo Boost Simulator */}
            <button
              onClick={() => {
                boostUserVipStats(25000, 150000);
              }}
              className="px-2 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[8px] flex items-center space-x-1 transition active:scale-95 shrink-0"
              title="Test climbing the VIP Leaderboard in real-time"
            >
              <Sparkles className="w-2.5 h-2.5 text-[#F59E0B]" />
              <span>Simulate Spend + Gift</span>
            </button>
          </div>
        </div>
      </div>

      {/* 6. VIP USER INSPECTION DOSSIER MODAL */}
      <AnimatePresence>
        {selectedVipUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm rounded-3xl bg-white border-2 border-amber-300 shadow-[0_20px_50px_rgba(15,23,42,0.14)] p-5 relative overflow-hidden"
            >
              {/* Close Button */}
              <button
                onClick={() => setSelectedVipUser(null)}
                className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A] transition"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center space-x-3 mb-4">
                <div className="relative">
                  <img
                    src={selectedVipUser.avatar}
                    alt={selectedVipUser.name}
                    className="w-14 h-14 rounded-2xl object-cover border-2 border-[#F59E0B] shadow-sm"
                  />
                  <div className="absolute -bottom-2 -right-1">
                    <VipBadge level={selectedVipUser.vipLevel} size="xs" variant="compact" />
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                    <span>{selectedVipUser.name}</span>
                    <span className="px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 text-[9px] font-black border border-amber-200 tabular-nums">
                      Rank #{selectedVipUser.rank}
                    </span>
                  </h4>
                  <p className="text-[10px] text-[#64748B] mt-0.5">
                    @{selectedVipUser.username} • {selectedVipUser.state}
                  </p>
                  <p className="text-[10px] text-amber-700 font-bold mt-0.5">
                    {selectedVipUser.eliteTitle}
                  </p>
                </div>
              </div>

              {/* Stats Breakdown Grid */}
              <div className="grid grid-cols-2 gap-2 mb-3 text-center">
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                  <span className="text-[9px] text-amber-800 block uppercase font-bold">Total Recharges</span>
                  <span className="text-xs font-black text-amber-800 font-mono tabular-nums">
                    ₹{selectedVipUser.totalVipSpendInr.toLocaleString()}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200">
                  <span className="text-[9px] text-sky-700 block uppercase font-bold">Diamonds Gifted</span>
                  <span className="text-xs font-black text-sky-700 font-mono tabular-nums">
                    💎 {selectedVipUser.diamondsGifted.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Signature Gifting & Recent Activity */}
              <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 mb-4 text-[10px]">
                <div className="flex items-center justify-between text-[#64748B]">
                  <span>Favorite Gift:</span>
                  <span className="text-[#0F172A] font-bold flex items-center space-x-1">
                    <span>{selectedVipUser.topGiftSent.icon}</span>
                    <span>{selectedVipUser.topGiftSent.name} (x{selectedVipUser.topGiftSent.count})</span>
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#64748B]">
                  <span>Gifting Streak:</span>
                  <span className="text-amber-700 font-mono font-bold tabular-nums">🔥 {selectedVipUser.streakDays} Consecutive Days</span>
                </div>
                <div className="flex items-center justify-between text-[#64748B]">
                  <span>Recent Activity:</span>
                  <span className="text-[#0F172A] font-medium truncate max-w-[170px]">{selectedVipUser.recentActivity}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center space-x-2">
                <button
                  onClick={(e) => {
                    handleSalute(selectedVipUser, e);
                    showToast(`👑 Imperial Salute sent to ${selectedVipUser.name}!`, 'success');
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#F59E0B] to-amber-500 text-white font-black text-xs flex items-center justify-center space-x-1.5 shadow-md active:scale-95 transition"
                >
                  <Crown className="w-4 h-4 text-white" />
                  <span>Send Royal Salute</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 7. SEASON 4 END-OF-SEASON REWARDS MODAL */}
      <AnimatePresence>
        {isRewardsModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.14)] p-4 relative max-h-[85vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center border border-amber-200">
                    <Trophy className="w-4 h-4 text-[#F59E0B]" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-[#0F172A]">Season 4 VIP Grand Climax Rewards</h3>
                    <span className="text-[9px] text-[#64748B]">Awarded to top ranking VIP benefactors at season close</span>
                  </div>
                </div>
                <button
                  onClick={() => setIsRewardsModalOpen(false)}
                  className="p-1.5 rounded-full bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Rewards List */}
              <div className="overflow-y-auto space-y-3 py-3 pr-1">
                {VIP_SEASON_REWARDS.map((reward, i) => (
                  <div
                    key={reward.rankRange}
                    className={`p-3 rounded-2xl border ${
                      i === 0
                        ? 'bg-amber-50 border-amber-300 shadow-sm'
                        : i === 1
                        ? 'bg-slate-50 border-slate-300'
                        : i === 2
                        ? 'bg-orange-50/70 border-orange-200'
                        : 'bg-[#F8FAFC] border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-black text-amber-800">{reward.rankRange}</span>
                      <span className="text-[10px] font-black text-emerald-700">{reward.cashPrize}</span>
                    </div>

                    <div className="space-y-1 text-[10px] text-[#1E293B]">
                      <div className="flex items-start space-x-1.5">
                        <Award className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                        <span><strong>Mount:</strong> {reward.mountReward}</span>
                      </div>
                      <div className="flex items-start space-x-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#6366F1] shrink-0 mt-0.5" />
                        <span><strong>Frame:</strong> {reward.frameReward}</span>
                      </div>
                      <div className="flex items-start space-x-1.5">
                        <Gem className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                        <span><strong>Currency:</strong> {reward.coinBonus}</span>
                      </div>
                    </div>

                    {reward.privileges.length > 0 && (
                      <div className="mt-2 pt-1.5 border-t border-[#E2E8F0]">
                        <span className="text-[8px] uppercase tracking-wider text-[#64748B] font-bold block mb-1">
                          Exclusive Privileges:
                        </span>
                        <div className="grid grid-cols-1 gap-0.5 text-[9px] text-[#1E293B]">
                          {reward.privileges.map((p, idx) => (
                            <div key={idx} className="flex items-center space-x-1">
                              <CheckCircle2 className="w-2.5 h-2.5 text-[#F59E0B] shrink-0" />
                              <span>{p}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[#E2E8F0] text-center">
                <button
                  onClick={() => setIsRewardsModalOpen(false)}
                  className="w-full py-2 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-[#0F172A] text-xs font-bold transition"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
