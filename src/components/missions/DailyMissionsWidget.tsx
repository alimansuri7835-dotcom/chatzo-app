import React from 'react';
import { useApp } from '../../context/AppContext';
import { Target, Gift, Sparkles, ChevronRight, Flame } from 'lucide-react';

export const DailyMissionsWidget: React.FC = () => {
  const {
    dailyMissions,
    completedMissionsCount,
    unclaimedMissionsCount,
    setIsDailyMissionsOpen,
  } = useApp();

  const totalMissions = dailyMissions.length;
  const progressPercent = Math.round((completedMissionsCount / totalMissions) * 100);

  return (
    <div
      id="daily-missions-home-widget"
      onClick={() => setIsDailyMissionsOpen(true)}
      className="cursor-pointer mb-3 rounded-2xl p-3 bg-[#FFFFFF] border border-[#E2E8F0] hover:border-indigo-300 shadow-[0_4px_20px_rgba(15,23,42,0.06)] transition-all duration-200 active:scale-98 relative overflow-hidden group"
    >
      {/* Background ambient decorative glow */}
      <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-indigo-500/5 rounded-full blur-xl pointer-events-none group-hover:bg-indigo-500/10 transition-all"></div>

      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center space-x-2.5 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] shrink-0 shadow-md shadow-indigo-500/20 flex items-center justify-center">
            <Target className="w-5 h-5 text-white group-hover:scale-110 transition-transform" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center space-x-1.5">
              <span className="text-xs font-black text-[#0F172A] tracking-wide">
                Daily Missions
              </span>
              <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-600 font-bold border border-rose-200 flex items-center space-x-0.5">
                <Flame className="w-2.5 h-2.5 text-[#F43F5E] fill-[#F43F5E]" />
                <span>Rewards</span>
              </span>
            </div>

            <p className="text-[10px] text-[#64748B] truncate mt-0.5">
              {unclaimedMissionsCount > 0
                ? `🎁 ${unclaimedMissionsCount} rewards ready to claim!`
                : `${completedMissionsCount}/${totalMissions} engagement tasks finished today`}
            </p>
          </div>
        </div>

        {/* Right CTA Button / Badge */}
        <div className="shrink-0 flex items-center space-x-1.5">
          {unclaimedMissionsCount > 0 ? (
            <div className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-extrabold text-[10px] shadow-sm flex items-center space-x-1 animate-pulse">
              <Gift className="w-3 h-3 text-white" />
              <span>Claim</span>
            </div>
          ) : (
            <div className="flex items-center space-x-1 text-[11px] font-bold text-[#6366F1] group-hover:text-indigo-700 transition">
              <span>View</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          )}
        </div>
      </div>

      {/* Progress Line */}
      <div className="mt-2 flex items-center space-x-2">
        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden border border-[#E2E8F0]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] transition-all duration-500"
            style={{ width: `${Math.max(8, progressPercent)}%` }}
          ></div>
        </div>
        <span className="text-[9px] font-mono font-bold text-[#6366F1] shrink-0 tabular-nums">
          {completedMissionsCount}/{totalMissions}
        </span>
      </div>
    </div>
  );
};
