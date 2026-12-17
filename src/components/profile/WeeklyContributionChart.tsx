import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Bar,
  ComposedChart,
} from 'recharts';
import { TrendingUp, Sparkles, Gift, Flame, Calendar } from 'lucide-react';
import { User } from '../../types';

interface WeeklyContributionChartProps {
  user: User;
}

interface DayData {
  day: string;
  date: string;
  gifting: number;
  activity: number;
  total: number;
}

export const WeeklyContributionChart: React.FC<WeeklyContributionChartProps> = ({ user }) => {
  const [metricMode, setMetricMode] = useState<'all' | 'gifting' | 'activity'>('all');

  // Generate realistic 7-day trend tailored to the user's total contribution
  const chartData: DayData[] = useMemo(() => {
    const baseVal = Math.max(1000, Math.round(user.contribution / 14));
    const days = [
      { day: 'Sun', date: '13 Sep', factorG: 0.85, factorA: 0.7 },
      { day: 'Mon', date: '14 Sep', factorG: 1.1, factorA: 1.2 },
      { day: 'Tue', date: '15 Sep', factorG: 0.95, factorA: 0.9 },
      { day: 'Wed', date: '16 Sep', factorG: 1.4, factorA: 1.35 },
      { day: 'Thu', date: '17 Sep', factorG: 1.05, factorA: 1.15 },
      { day: 'Fri', date: '18 Sep', factorG: 1.8, factorA: 1.6 },
      { day: 'Sat', date: '19 Sep', factorG: 2.1, factorA: 1.9 },
    ];

    return days.map((d) => {
      const gifting = Math.round(baseVal * d.factorG);
      const activity = Math.round((baseVal * 0.6) * d.factorA);
      return {
        day: d.day,
        date: d.date,
        gifting,
        activity,
        total: gifting + activity,
      };
    });
  }, [user.contribution]);

  const total7Day = useMemo(() => {
    return chartData.reduce((sum, d) => sum + d.total, 0);
  }, [chartData]);

  const peakDay = useMemo(() => {
    return chartData.reduce((prev, curr) => (curr.total > prev.total ? curr : prev), chartData[0]);
  }, [chartData]);

  const formatNumber = (val: number) => {
    if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `${(val / 1000).toFixed(1)}k`;
    return val.toString();
  };

  return (
    <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3">
      {/* Header & Stats */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center space-x-1.5">
            <div className="p-1 rounded-lg bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] text-white shadow-xs">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
            <h4 className="text-xs font-bold text-[#0F172A] tracking-wide">Weekly Contribution</h4>
          </div>
          <p className="text-[10px] text-[#64748B] mt-0.5">
            Activity &amp; Gifting Trends (Last 7 Days)
          </p>
        </div>

        <div className="text-right">
          <div className="flex items-center justify-end space-x-1">
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span className="text-xs font-black text-amber-700 tabular-nums">
              {total7Day.toLocaleString()}
            </span>
          </div>
          <span className="text-[9px] text-emerald-600 font-bold flex items-center justify-end tabular-nums">
            +18.4% this week
          </span>
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex items-center justify-between gap-1 pt-1 border-t border-[#E2E8F0]">
        <div className="flex items-center space-x-1 bg-[#F1F5F9] p-0.5 rounded-xl border border-[#E2E8F0] text-[10px]">
          <button
            onClick={() => setMetricMode('all')}
            className={`px-2 py-0.5 rounded-lg font-bold transition cursor-pointer ${
              metricMode === 'all'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            All Trends
          </button>
          <button
            onClick={() => setMetricMode('gifting')}
            className={`px-2 py-0.5 rounded-lg font-bold transition flex items-center space-x-1 cursor-pointer ${
              metricMode === 'gifting'
                ? 'bg-rose-500 text-white shadow-xs'
                : 'text-rose-600 hover:bg-rose-50'
            }`}
          >
            <Gift className="w-2.5 h-2.5" />
            <span>Gifts</span>
          </button>
          <button
            onClick={() => setMetricMode('activity')}
            className={`px-2 py-0.5 rounded-lg font-bold transition flex items-center space-x-1 cursor-pointer ${
              metricMode === 'activity'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'text-amber-700 hover:bg-amber-50'
            }`}
          >
            <Flame className="w-2.5 h-2.5" />
            <span>Activity</span>
          </button>
        </div>

        <div className="text-[9px] text-[#64748B] font-medium tabular-nums">
          Peak: <span className="text-[#0F172A] font-bold">{peakDay.day} ({formatNumber(peakDay.total)})</span>
        </div>
      </div>

      {/* Recharts Area / Composed Chart */}
      <div className="w-full h-44 pt-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 10, right: 8, left: -22, bottom: 0 }}
          >
            <defs>
              <linearGradient id="totalGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366F1" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="giftGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#F43F5E" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="activityGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />

            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={{ stroke: '#CBD5E1' }}
              tick={{ fill: '#64748B', fontSize: 10 }}
            />

            <YAxis
              tickLine={false}
              axisLine={false}
              tickFormatter={formatNumber}
              tick={{ fill: '#64748B', fontSize: 9 }}
              domain={['dataMin - 500', 'dataMax + 1000']}
            />

            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const d = payload[0].payload as DayData;
                return (
                  <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] text-xs shadow-lg min-w-[120px]">
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-1 mb-1.5">
                      <span className="font-bold text-[#0F172A] flex items-center space-x-1">
                        <Calendar className="w-3 h-3 text-[#6366F1]" />
                        <span>{d.day} ({d.date})</span>
                      </span>
                    </div>
                    <div className="space-y-1 text-[10px]">
                      <div className="flex items-center justify-between text-rose-600">
                        <span className="flex items-center space-x-1">
                          <Gift className="w-2.5 h-2.5" />
                          <span>Gifts Sent</span>
                        </span>
                        <span className="font-bold text-[#0F172A] tabular-nums">{d.gifting.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center justify-between text-amber-600">
                        <span className="flex items-center space-x-1">
                          <Flame className="w-2.5 h-2.5" />
                          <span>Room Activity</span>
                        </span>
                        <span className="font-bold text-[#0F172A] tabular-nums">{d.activity.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center justify-between text-[#6366F1] pt-1 border-t border-[#E2E8F0] font-bold">
                        <span>Total Points</span>
                        <span className="text-[#0F172A] font-extrabold tabular-nums">{d.total.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                );
              }}
            />

            {/* Render conditional Series depending on selected metric */}
            {(metricMode === 'all' || metricMode === 'gifting') && (
              <Area
                type="monotone"
                dataKey="gifting"
                name="Gifts"
                stroke="#F43F5E"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#giftGradient)"
                dot={{ stroke: '#F43F5E', strokeWidth: 1.5, r: 2.5, fill: '#FFFFFF' }}
                activeDot={{ r: 5, stroke: '#FFFFFF', strokeWidth: 2, fill: '#F43F5E' }}
              />
            )}

            {(metricMode === 'all' || metricMode === 'activity') && (
              <Area
                type="monotone"
                dataKey="activity"
                name="Activity"
                stroke="#F59E0B"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#activityGradient)"
                dot={{ stroke: '#F59E0B', strokeWidth: 1.5, r: 2.5, fill: '#FFFFFF' }}
                activeDot={{ r: 5, stroke: '#FFFFFF', strokeWidth: 2, fill: '#F59E0B' }}
              />
            )}

            {metricMode === 'all' && (
              <Bar
                dataKey="total"
                fill="#6366F1"
                opacity={0.14}
                radius={[4, 4, 0, 0]}
                barSize={12}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Mini Legend Footer */}
      <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#E2E8F0] text-center text-[9px]">
        <div className="p-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <span className="text-[#64748B] block">Daily Average</span>
          <span className="font-bold text-[#0F172A] mt-0.5 block tabular-nums">
            {formatNumber(Math.round(total7Day / 7))} / day
          </span>
        </div>
        <div className="p-1.5 rounded-xl bg-rose-50/70 border border-rose-200">
          <span className="text-rose-600 block">Gift Contribution</span>
          <span className="font-bold text-rose-700 mt-0.5 block tabular-nums">
            {Math.round((chartData.reduce((acc, c) => acc + c.gifting, 0) / total7Day) * 100)}%
          </span>
        </div>
        <div className="p-1.5 rounded-xl bg-amber-50/70 border border-amber-200">
          <span className="text-amber-700 block">Active Status</span>
          <span className="font-bold text-amber-800 mt-0.5 block">
            🔥 Highly Active
          </span>
        </div>
      </div>
    </div>
  );
};
