import React from 'react';
import {
  TrendingUp,
  Gift,
  Gem,
  Users,
  Activity,
  Flame,
  ShieldCheck,
  Zap,
  ArrowUpRight,
} from 'lucide-react';

export const AdminAnalyticsSection: React.FC = () => {
  const topGifts = [
    { rank: 1, name: 'Racing Car', icon: '🏎️', sentToday: 1842, diamondValue: 110520000, trend: '+34%' },
    { rank: 2, name: 'Helicopter', icon: '🚁', sentToday: 1290, diamondValue: 64500000, trend: '+22%' },
    { rank: 3, name: 'Sovereign Crown', icon: '👑', sentToday: 980, diamondValue: 49000000, trend: '+15%' },
    { rank: 4, name: 'Diamond Ring', icon: '💎', sentToday: 840, diamondValue: 21000000, trend: '+11%' },
    { rank: 5, name: 'Fire Dragon', icon: '🐉', sentToday: 620, diamondValue: 49600000, trend: '+45%' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* 1. Header Banner */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-sky-100 border border-sky-200 flex items-center justify-center text-sky-600 shrink-0 shadow-xs">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-base sm:text-lg font-black text-[#0F172A]">
                Platform Analytics &amp; Economy Metrics
              </h3>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">
                Live Data Feeds
              </span>
            </div>
            <p className="text-xs text-[#475569] mt-0.5">
              Real-time transaction volume, top gift popularity rankings, and server health
            </p>
          </div>
        </div>
      </div>

      {/* 2. Top Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-1">
          <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider">24h Diamond Volume</span>
          <div className="text-lg sm:text-xl font-black text-sky-600 flex items-center gap-1 tabular-nums">
            <Gem className="w-5 h-5 text-sky-500" />
            <span>14,840,000 💎</span>
          </div>
          <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-0.5">
            <ArrowUpRight className="w-3 h-3" /> +28.4% vs yesterday
          </span>
        </div>

        <div className="p-4 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-1">
          <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider">Total Gifts Sent Today</span>
          <div className="text-lg sm:text-xl font-black text-amber-600 flex items-center gap-1 tabular-nums">
            <Gift className="w-5 h-5 text-amber-500" />
            <span>8,420 Gifts</span>
          </div>
          <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-0.5">
            <ArrowUpRight className="w-3 h-3" /> +19.2% velocity
          </span>
        </div>

        <div className="p-4 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-1">
          <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider">Active Room Hosts</span>
          <div className="text-lg sm:text-xl font-black text-indigo-600 flex items-center gap-1 tabular-nums">
            <Users className="w-5 h-5 text-indigo-500" />
            <span>24 Live Hosts</span>
          </div>
          <span className="text-[10px] text-indigo-600 font-medium">92% mic occupancy</span>
        </div>

        <div className="p-4 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-1">
          <span className="text-[10px] text-[#64748B] font-bold uppercase tracking-wider">System Health &amp; Ping</span>
          <div className="text-lg sm:text-xl font-black text-emerald-600 flex items-center gap-1 tabular-nums">
            <Zap className="w-5 h-5 text-emerald-500" />
            <span>99.98% • 14ms</span>
          </div>
          <span className="text-[10px] text-emerald-600 font-medium">Zero dropped frames</span>
        </div>
      </div>

      {/* 3. Top Most Popular Gifts Table */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.05)] space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wider flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-500" /> Top Most Sent Gifts Today (Revenue Leaders)
          </h4>
          <span className="text-[10px] text-[#64748B] font-mono">Real-time room logs</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[#64748B] text-[10px] uppercase font-bold bg-[#F8FAFC]">
                <th className="py-2.5 px-3">Rank</th>
                <th className="py-2.5 px-3">Gift</th>
                <th className="py-2.5 px-3">Times Sent</th>
                <th className="py-2.5 px-3">Diamond Circulation</th>
                <th className="py-2.5 px-3">Trend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {topGifts.map((g) => (
                <tr key={g.rank} className="hover:bg-[#F8FAFC] transition">
                  <td className="py-3 px-3 font-black text-amber-600 tabular-nums">#{g.rank}</td>
                  <td className="py-3 px-3 font-bold text-[#0F172A] flex items-center gap-2">
                    <span className="text-xl">{g.icon}</span>
                    <span>{g.name}</span>
                  </td>
                  <td className="py-3 px-3 font-mono text-[#475569] tabular-nums">{g.sentToday.toLocaleString()}</td>
                  <td className="py-3 px-3 font-mono font-bold text-sky-600 tabular-nums">
                    {g.diamondValue.toLocaleString()} 💎
                  </td>
                  <td className="py-3 px-3 font-black text-emerald-600 tabular-nums">{g.trend}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
