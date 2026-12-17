import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  TrendingUp,
  Sparkles,
  Gem,
  Award,
  Users,
  Flame,
  Clock,
  ArrowUpRight,
  Filter,
  Search,
  RefreshCw,
  Eye,
  Edit2,
  Download,
  Zap,
  Radio,
  BarChart3,
  Layers,
  Crown,
  Play,
  Heart,
  ChevronDown,
  Gift as GiftIcon,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { ManagedGift, GiftTransaction, GiftPopularityStat, User } from '../../types';
import {
  subscribeToGiftTransactions,
  simulateGiftTransaction,
  generateRealisticGiftTransactions,
} from '../../services/giftService';
import { soundEngine } from '../../utils/soundEffects';

interface GiftAnalyticsDashboardProps {
  gifts: ManagedGift[];
  adminUser: User;
  onPreviewGift: (gift: ManagedGift) => void;
  onEditGift: (gift: ManagedGift) => void;
}

type TimeframeType = '24h' | '7d' | '30d' | 'all';

const CATEGORY_COLORS: Record<string, string> = {
  Popular: '#ec4899',
  Luxury: '#eab308',
  Romantic: '#f43f5e',
  VIP: '#a855f7',
  SVIP: '#8b5cf6',
  Activity: '#06b6d4',
  Classic: '#3b82f6',
  Interaction: '#10b981',
  Special: '#f97316',
  Limited: '#ef4444',
  Other: '#64748b',
};

export const GiftAnalyticsDashboard: React.FC<GiftAnalyticsDashboardProps> = ({
  gifts,
  adminUser,
  onPreviewGift,
  onEditGift,
}) => {
  const [timeframe, setTimeframe] = useState<TimeframeType>('7d');
  const [transactions, setTransactions] = useState<GiftTransaction[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [rankMetric, setRankMetric] = useState<'volume' | 'diamonds'>('volume');
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [activeTab, setActiveTab] = useState<'overview' | 'leaderboard' | 'stream'>('overview');

  // Real-time Firestore sync
  useEffect(() => {
    const unsubscribe = subscribeToGiftTransactions(gifts, (newTxs) => {
      setTransactions(newTxs);
      setLastUpdated(new Date());
    });

    return () => unsubscribe();
  }, [gifts]);

  // Filter transactions based on selected timeframe
  const filteredTransactions = useMemo(() => {
    const now = Date.now();
    let cutoff = 0;

    if (timeframe === '24h') {
      cutoff = now - 24 * 3600 * 1000;
    } else if (timeframe === '7d') {
      cutoff = now - 7 * 86400 * 1000;
    } else if (timeframe === '30d') {
      cutoff = now - 30 * 86400 * 1000;
    }

    return transactions.filter((tx) => {
      if (cutoff === 0) return true;
      const txTime = new Date(tx.timestamp).getTime();
      return txTime >= cutoff;
    });
  }, [transactions, timeframe]);

  // Executive KPI summary calculations
  const kpis = useMemo(() => {
    const totalDiamonds = filteredTransactions.reduce((sum, tx) => sum + (tx.diamonds || 0), 0);
    const totalSends = filteredTransactions.reduce((sum, tx) => sum + (tx.combo || 1), 0);
    const avgDiamondValue = totalSends > 0 ? Math.round(totalDiamonds / totalSends) : 0;

    const sendersSet = new Set<string>();
    const receiversSet = new Set<string>();
    const roomsSet = new Set<string>();

    filteredTransactions.forEach((tx) => {
      if (tx.senderId) sendersSet.add(tx.senderId);
      if (tx.receiverId) receiversSet.add(tx.receiverId);
      if (tx.roomId) roomsSet.add(tx.roomId);
    });

    // Gift count aggregation
    const giftCountMap = new Map<string, { count: number; diamonds: number; name: string; icon: string }>();
    filteredTransactions.forEach((tx) => {
      const existing = giftCountMap.get(tx.giftId) || {
        count: 0,
        diamonds: 0,
        name: tx.giftName,
        icon: tx.giftIcon || '🎁',
      };
      existing.count += tx.combo || 1;
      existing.diamonds += tx.diamonds || 0;
      giftCountMap.set(tx.giftId, existing);
    });

    let topPopular = { name: 'None', icon: '🎁', count: 0, diamonds: 0 };
    let topRevenue = { name: 'None', icon: '💎', count: 0, diamonds: 0 };

    giftCountMap.forEach((val) => {
      if (val.count > topPopular.count) {
        topPopular = val;
      }
      if (val.diamonds > topRevenue.diamonds) {
        topRevenue = val;
      }
    });

    return {
      totalDiamonds,
      totalSends,
      avgDiamondValue,
      uniqueSenders: sendersSet.size,
      uniqueReceivers: receiversSet.size,
      activeRooms: roomsSet.size,
      topPopular,
      topRevenue,
    };
  }, [filteredTransactions]);

  // Aggregated popularity stats per gift
  const giftPopularityStats: GiftPopularityStat[] = useMemo(() => {
    const statMap = new Map<string, GiftPopularityStat>();

    // Seed all active gifts
    gifts.forEach((g) => {
      statMap.set(g.id, {
        giftId: g.id,
        giftName: g.name,
        icon: g.icon,
        thumbnailUrl: g.thumbnailUrl,
        category: g.category || 'Popular',
        price: g.price || 100,
        sendCount: 0,
        totalDiamonds: 0,
        uniqueSenders: 0,
        uniqueReceivers: 0,
        effectType: g.effectType || 'NORMAL',
        active: g.active,
      });
    });

    const sendersPerGift = new Map<string, Set<string>>();
    const receiversPerGift = new Map<string, Set<string>>();

    filteredTransactions.forEach((tx) => {
      let stat = statMap.get(tx.giftId);
      if (!stat) {
        stat = {
          giftId: tx.giftId,
          giftName: tx.giftName,
          icon: tx.giftIcon || '🎁',
          category: tx.category || 'Popular',
          price: tx.diamonds ? Math.round(tx.diamonds / (tx.combo || 1)) : 100,
          sendCount: 0,
          totalDiamonds: 0,
          uniqueSenders: 0,
          uniqueReceivers: 0,
          effectType: tx.effectType || 'NORMAL',
          active: true,
        };
        statMap.set(tx.giftId, stat);
      }

      stat.sendCount += tx.combo || 1;
      stat.totalDiamonds += tx.diamonds || 0;
      if (!stat.lastSentAt || new Date(tx.timestamp) > new Date(stat.lastSentAt)) {
        stat.lastSentAt = tx.timestamp;
      }

      // Track unique senders / receivers
      if (!sendersPerGift.has(tx.giftId)) sendersPerGift.set(tx.giftId, new Set());
      sendersPerGift.get(tx.giftId)!.add(tx.senderId);

      if (!receiversPerGift.has(tx.giftId)) receiversPerGift.set(tx.giftId, new Set());
      receiversPerGift.get(tx.giftId)!.add(tx.receiverId);
    });

    sendersPerGift.forEach((set, giftId) => {
      const stat = statMap.get(giftId);
      if (stat) stat.uniqueSenders = set.size;
    });

    receiversPerGift.forEach((set, giftId) => {
      const stat = statMap.get(giftId);
      if (stat) stat.uniqueReceivers = set.size;
    });

    let list = Array.from(statMap.values());

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (s) =>
          s.giftName.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.giftId.toLowerCase().includes(q)
      );
    }

    // Category filter
    if (selectedCategory !== 'ALL') {
      list = list.filter((s) => s.category === selectedCategory);
    }

    // Sort by metric
    list.sort((a, b) => {
      if (rankMetric === 'volume') {
        return b.sendCount - a.sendCount || b.totalDiamonds - a.totalDiamonds;
      }
      return b.totalDiamonds - a.totalDiamonds || b.sendCount - a.sendCount;
    });

    return list;
  }, [gifts, filteredTransactions, searchQuery, selectedCategory, rankMetric]);

  // Chart Time Series Data
  const timeSeriesData = useMemo(() => {
    if (timeframe === '24h') {
      // 8 intervals of 3 hours
      const intervals: { time: string; diamonds: number; count: number }[] = [];
      const now = Date.now();
      for (let i = 7; i >= 0; i--) {
        const start = now - (i + 1) * 3 * 3600 * 1000;
        const end = now - i * 3 * 3600 * 1000;
        const label = new Date(end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        const bucketTxs = filteredTransactions.filter((tx) => {
          const t = new Date(tx.timestamp).getTime();
          return t >= start && t < end;
        });

        const diamonds = bucketTxs.reduce((sum, tx) => sum + (tx.diamonds || 0), 0);
        const count = bucketTxs.reduce((sum, tx) => sum + (tx.combo || 1), 0);
        intervals.push({ time: label, diamonds, count });
      }
      return intervals;
    }

    // 7 days or 30 days daily intervals
    const dayCount = timeframe === '30d' ? 14 : 7;
    const intervals: { time: string; diamonds: number; count: number }[] = [];
    const now = Date.now();

    for (let i = dayCount - 1; i >= 0; i--) {
      const d = new Date(now - i * 86400 * 1000);
      const label = d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
      const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const dayEnd = dayStart + 86400 * 1000;

      const bucketTxs = filteredTransactions.filter((tx) => {
        const t = new Date(tx.timestamp).getTime();
        return t >= dayStart && t < dayEnd;
      });

      const diamonds = bucketTxs.reduce((sum, tx) => sum + (tx.diamonds || 0), 0);
      const count = bucketTxs.reduce((sum, tx) => sum + (tx.combo || 1), 0);
      intervals.push({ time: label, diamonds, count });
    }

    return intervals;
  }, [filteredTransactions, timeframe]);

  // Category Distribution Data for Donut Chart
  const categoryData = useMemo(() => {
    const map = new Map<string, { name: string; value: number; count: number }>();

    filteredTransactions.forEach((tx) => {
      const cat = tx.category || 'Popular';
      const existing = map.get(cat) || { name: cat, value: 0, count: 0 };
      existing.value += tx.diamonds || 0;
      existing.count += tx.combo || 1;
      map.set(cat, existing);
    });

    const arr = Array.from(map.values()).sort((a, b) => b.value - a.value);
    return arr.length > 0 ? arr : [{ name: 'Popular', value: 100, count: 1 }];
  }, [filteredTransactions]);

  // Effect Tier Distribution
  const effectData = useMemo(() => {
    const map: Record<string, number> = {
      'NORMAL': 0,
      'LARGE': 0,
      'FULL SCREEN': 0,
      'ROOM BROADCAST': 0,
      'GLOBAL/BROAD EFFECT': 0,
    };

    filteredTransactions.forEach((tx) => {
      const eff = tx.effectType || 'NORMAL';
      if (map[eff] !== undefined) {
        map[eff] += tx.combo || 1;
      } else {
        map['NORMAL'] += tx.combo || 1;
      }
    });

    const total = Math.max(1, Object.values(map).reduce((a, b) => a + b, 0));
    return Object.entries(map).map(([tier, count]) => ({
      tier,
      count,
      percent: Math.round((count / total) * 100),
    }));
  }, [filteredTransactions]);

  // Top Senders & Top Receivers
  const topSenders = useMemo(() => {
    const map = new Map<string, { id: string; name: string; avatar?: string; diamonds: number; gifts: number }>();
    filteredTransactions.forEach((tx) => {
      const s = map.get(tx.senderId) || {
        id: tx.senderId,
        name: tx.senderName,
        avatar: tx.senderAvatar,
        diamonds: 0,
        gifts: 0,
      };
      s.diamonds += tx.diamonds || 0;
      s.gifts += tx.combo || 1;
      map.set(tx.senderId, s);
    });
    return Array.from(map.values())
      .sort((a, b) => b.diamonds - a.diamonds)
      .slice(0, 5);
  }, [filteredTransactions]);

  const topReceivers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; avatar?: string; diamonds: number; gifts: number }>();
    filteredTransactions.forEach((tx) => {
      const r = map.get(tx.receiverId) || {
        id: tx.receiverId,
        name: tx.receiverName,
        avatar: tx.receiverAvatar,
        diamonds: 0,
        gifts: 0,
      };
      r.diamonds += tx.diamonds || 0;
      r.gifts += tx.combo || 1;
      map.set(tx.receiverId, r);
    });
    return Array.from(map.values())
      .sort((a, b) => b.diamonds - a.diamonds)
      .slice(0, 5);
  }, [filteredTransactions]);

  // Handlers
  const handleSimulate = async () => {
    if (gifts.length === 0) return;
    setIsSimulating(true);
    soundEngine.playCoinReward();

    const randomGift = gifts[Math.floor(Math.random() * gifts.length)];
    try {
      const newTx = await simulateGiftTransaction(randomGift, adminUser);
      setTransactions((prev) => [newTx, ...prev]);
    } catch (err) {
      console.error('Simulation error:', err);
    } finally {
      setIsSimulating(false);
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    soundEngine.playClick();
    setTimeout(() => {
      setLastUpdated(new Date());
      setIsRefreshing(false);
    }, 600);
  };

  const handleExportCSV = () => {
    soundEngine.playClick();
    const rows = [
      ['Rank', 'Gift Name', 'Category', 'Price (Diamonds)', 'Sends Count', 'Total Diamonds Revenue', 'Unique Senders', 'Unique Receivers', 'Last Sent'],
      ...giftPopularityStats.map((s, idx) => [
        idx + 1,
        `"${s.giftName}"`,
        `"${s.category}"`,
        s.price,
        s.sendCount,
        s.totalDiamonds,
        s.uniqueSenders,
        s.uniqueReceivers,
        s.lastSentAt || 'N/A',
      ]),
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((e) => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `chatzo-gift-analytics-${timeframe}-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const categories = useMemo(() => {
    const set = new Set<string>();
    gifts.forEach((g) => {
      if (g.category) set.add(g.category);
    });
    return Array.from(set);
  }, [gifts]);

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Analytics Dashboard Header Bar */}
      <div className="p-4 rounded-2xl bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow-md shadow-indigo-500/20 shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-sm font-black text-[#0F172A] tracking-wide">
                Gift Popularity & Usage Analytics
              </h2>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[9px] font-black text-emerald-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                REAL-TIME LIVE
              </span>
            </div>
            <p className="text-[11px] text-[#64748B]">
              Track virtual gifting volume, revenue velocity, top supporter activity &amp; stage popularity
            </p>
          </div>
        </div>

        {/* Action Controls & Timeframe Selector */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Timeframe Selector */}
          <div className="flex rounded-xl bg-white p-0.5 border border-[#E2E8F0] shadow-xs">
            {(
              [
                { id: '24h', label: '24H' },
                { id: '7d', label: '7 Days' },
                { id: '30d', label: '30 Days' },
                { id: 'all', label: 'All Time' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  soundEngine.playClick();
                  setTimeframe(t.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                  timeframe === t.id
                    ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Test Simulate Live Gift Send */}
          <button
            type="button"
            disabled={isSimulating}
            onClick={handleSimulate}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition active:scale-95 disabled:opacity-60 cursor-pointer"
            title="Simulate a real-time gift send to verify dynamic dashboard updates"
          >
            <Zap className={`w-3.5 h-3.5 ${isSimulating ? 'animate-spin' : ''}`} />
            <span>Simulate Gift</span>
          </button>

          {/* Export Report */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-xs font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs"
            title="Download CSV performance report"
          >
            <Download className="w-3.5 h-3.5 text-[#6366F1]" />
            <span>Export CSV</span>
          </button>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={handleRefresh}
            className="p-1.5 rounded-xl bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition cursor-pointer shadow-xs"
            title={`Last updated: ${lastUpdated.toLocaleTimeString()}`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#6366F1]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Primary KPI Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {/* Total Diamond Volume */}
        <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex flex-col justify-between">
          <div className="flex items-center justify-between text-cyan-700">
            <span className="text-[10px] font-black uppercase tracking-wider">Diamond Revenue</span>
            <Gem className="w-4 h-4 text-cyan-600" />
          </div>
          <div className="mt-2">
            <span className="text-xl font-black text-[#0F172A] tabular-nums">
              {kpis.totalDiamonds.toLocaleString()}
            </span>
            <span className="text-[10px] text-[#64748B] block mt-0.5">💎 Diamonds</span>
          </div>
        </div>

        {/* Total Gifts Sent Volume */}
        <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex flex-col justify-between">
          <div className="flex items-center justify-between text-indigo-700">
            <span className="text-[10px] font-black uppercase tracking-wider">Gifts Dispatched</span>
            <GiftIcon className="w-4 h-4 text-[#6366F1]" />
          </div>
          <div className="mt-2">
            <span className="text-xl font-black text-[#0F172A] tabular-nums">
              {kpis.totalSends.toLocaleString()}
            </span>
            <span className="text-[10px] text-[#64748B] block mt-0.5">🎁 Total Combos</span>
          </div>
        </div>

        {/* Average Value */}
        <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex flex-col justify-between">
          <div className="flex items-center justify-between text-amber-700">
            <span className="text-[10px] font-black uppercase tracking-wider">Avg Gift Value</span>
            <TrendingUp className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2">
            <span className="text-xl font-black text-[#0F172A] tabular-nums">
              {kpis.avgDiamondValue.toLocaleString()} 💎
            </span>
            <span className="text-[10px] text-[#64748B] block mt-0.5">Per Gift Send</span>
          </div>
        </div>

        {/* Top Popular Gift */}
        <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex flex-col justify-between">
          <div className="flex items-center justify-between text-pink-700">
            <span className="text-[10px] font-black uppercase tracking-wider">#1 Popular Gift</span>
            <Crown className="w-4 h-4 text-pink-600" />
          </div>
          <div className="mt-2 flex items-center space-x-2">
            <span className="text-2xl">{kpis.topPopular.icon}</span>
            <div className="min-w-0">
              <span className="text-xs font-black text-[#0F172A] block truncate">
                {kpis.topPopular.name}
              </span>
              <span className="text-[10px] text-pink-600 font-bold block tabular-nums">
                {kpis.topPopular.count.toLocaleString()} sent
              </span>
            </div>
          </div>
        </div>

        {/* Top Revenue Gift */}
        <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex flex-col justify-between">
          <div className="flex items-center justify-between text-emerald-700">
            <span className="text-[10px] font-black uppercase tracking-wider">#1 Top Earner</span>
            <Award className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-center space-x-2">
            <span className="text-2xl">{kpis.topRevenue.icon}</span>
            <div className="min-w-0">
              <span className="text-xs font-black text-[#0F172A] block truncate">
                {kpis.topRevenue.name}
              </span>
              <span className="text-[10px] text-emerald-700 font-bold block tabular-nums">
                {kpis.topRevenue.diamonds.toLocaleString()} 💎
              </span>
            </div>
          </div>
        </div>

        {/* Unique Supporters & Rooms */}
        <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex flex-col justify-between">
          <div className="flex items-center justify-between text-violet-700">
            <span className="text-[10px] font-black uppercase tracking-wider">Gifting Network</span>
            <Users className="w-4 h-4 text-violet-600" />
          </div>
          <div className="mt-2">
            <span className="text-xl font-black text-[#0F172A] tabular-nums">
              {kpis.uniqueSenders}
            </span>
            <span className="text-[10px] text-[#64748B] block mt-0.5 tabular-nums">
              Whales in {kpis.activeRooms} Rooms
            </span>
          </div>
        </div>
      </div>

      {/* Sub-view Navigation Pills */}
      <div className="flex items-center space-x-2 border-b border-[#E2E8F0] pb-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center space-x-1.5 shrink-0 ${
            activeTab === 'overview'
              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
              : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Velocity &amp; Distribution Charts</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('leaderboard')}
          className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center space-x-1.5 shrink-0 ${
            activeTab === 'leaderboard'
              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
              : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          <span>Gift Popularity Leaderboard ({giftPopularityStats.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('stream')}
          className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center space-x-1.5 shrink-0 ${
            activeTab === 'stream'
              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
              : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <Radio className={`w-3.5 h-3.5 ${activeTab === 'stream' ? 'text-emerald-200' : 'text-emerald-600'}`} />
          <span>Live Gift Activity Feed ({filteredTransactions.length})</span>
        </button>
      </div>

      {/* VIEW 1: OVERVIEW & CHARTS */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Primary Time Series Chart (Volume & Diamonds) */}
            <div className="lg:col-span-2 p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-[#6366F1]" />
                    <span>Gifting Velocity Trend ({timeframe.toUpperCase()})</span>
                  </h3>
                  <p className="text-[10px] text-[#64748B]">
                    Diamond consumption and gifts sent frequency across chatrooms
                  </p>
                </div>

                <div className="flex items-center space-x-3 text-[10px]">
                  <span className="flex items-center gap-1 text-cyan-700 font-bold">
                    <span className="w-2.5 h-2.5 rounded-sm bg-cyan-500" /> Diamonds
                  </span>
                  <span className="flex items-center gap-1 text-pink-700 font-bold">
                    <span className="w-2.5 h-2.5 rounded-sm bg-pink-500" /> Sends
                  </span>
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timeSeriesData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="diamondGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="countGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ec4899" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#ec4899" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="time"
                      stroke="#64748B"
                      fontSize={10}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#64748B"
                      fontSize={10}
                      tickLine={false}
                      tickFormatter={(val) => (val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val)}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '12px',
                        fontSize: '11px',
                        color: '#0F172A',
                        boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.12)',
                      }}
                      formatter={(val: any, name: any) => [
                        Number(val).toLocaleString(),
                        name === 'diamonds' ? '💎 Diamonds' : '🎁 Gifts Sent',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="diamonds"
                      stroke="#06b6d4"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#diamondGrad)"
                      name="diamonds"
                    />
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke="#ec4899"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#countGrad)"
                      name="count"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Category Market Share Breakdown */}
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-amber-500" />
                  <span>Category Revenue Share</span>
                </h3>
                <p className="text-[10px] text-[#64748B]">
                  Diamond volume distribution by gift theme
                </p>
              </div>

              {/* Progress Bar Distribution */}
              <div className="space-y-2.5 my-auto py-2">
                {categoryData.slice(0, 5).map((cat) => {
                  const total = kpis.totalDiamonds || 1;
                  const pct = Math.min(100, Math.round((cat.value / total) * 100));
                  const color = CATEGORY_COLORS[cat.name] || '#6366F1';

                  return (
                    <div key={cat.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#1E293B] flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          {cat.name}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-cyan-700 tabular-nums">
                          {cat.value.toLocaleString()} 💎 ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#F1F5F9] overflow-hidden border border-[#E2E8F0]">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-2.5 rounded-xl bg-[#EEF2FF] border border-indigo-200 text-[10px] text-[#475569] flex items-center justify-between">
                <span>Top Category:</span>
                <span className="font-bold text-indigo-700 tabular-nums">
                  {categoryData[0]?.name || 'Popular'} ({categoryData[0]?.value.toLocaleString()} 💎)
                </span>
              </div>
            </div>
          </div>

          {/* Effect Scale & Whale Leaderboard Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Visual Effect Scale Usage */}
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3">
              <h3 className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#6366F1]" />
                <span>Effect Tier Distribution</span>
              </h3>
              <p className="text-[10px] text-[#64748B]">
                Frequency of screen-takeover and audio stage effects
              </p>

              <div className="space-y-2 pt-1">
                {effectData.map((eff) => (
                  <div key={eff.tier} className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
                    <span className="font-bold text-[#1E293B] text-[11px] flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#6366F1]" />
                      {eff.tier}
                    </span>
                    <div className="text-right tabular-nums">
                      <span className="font-mono font-bold text-indigo-700 text-[11px]">
                        {eff.count.toLocaleString()} sent
                      </span>
                      <span className="text-[10px] text-[#64748B] ml-1">({eff.percent}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Top Gifting Whales (Senders) */}
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-amber-500" />
                  <span>Top Supporters (Whales)</span>
                </h3>
                <span className="text-[10px] text-[#64748B]">By Diamond Spend</span>
              </div>

              <div className="space-y-2">
                {topSenders.map((s, idx) => (
                  <div
                    key={s.id}
                    className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between"
                  >
                    <div className="flex items-center space-x-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                          idx === 0
                            ? 'bg-amber-400 text-slate-950'
                            : idx === 1
                            ? 'bg-slate-300 text-slate-900'
                            : idx === 2
                            ? 'bg-amber-600 text-white'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      {s.avatar ? (
                        <img
                          src={s.avatar}
                          alt={s.name}
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-xs shrink-0">
                          👤
                        </div>
                      )}
                      <span className="text-xs font-bold text-[#0F172A] truncate max-w-[110px]">
                        {s.name}
                      </span>
                    </div>

                    <div className="text-right tabular-nums">
                      <span className="text-xs font-black text-cyan-700 block">
                        {s.diamonds.toLocaleString()} 💎
                      </span>
                      <span className="text-[10px] text-[#64748B]">
                        {s.gifts.toLocaleString()} gifts
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Top Star Hosts (Receivers) */}
            <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-pink-600" />
                  <span>Top Star Hosts</span>
                </h3>
                <span className="text-[10px] text-[#64748B]">By Earnings</span>
              </div>

              <div className="space-y-2">
                {topReceivers.map((r, idx) => (
                  <div
                    key={r.id}
                    className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between"
                  >
                    <div className="flex items-center space-x-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                          idx === 0
                            ? 'bg-amber-400 text-slate-950'
                            : idx === 1
                            ? 'bg-slate-300 text-slate-900'
                            : idx === 2
                            ? 'bg-amber-600 text-white'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      {r.avatar ? (
                        <img
                          src={r.avatar}
                          alt={r.name}
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-xs shrink-0">
                          🎙️
                        </div>
                      )}
                      <span className="text-xs font-bold text-[#0F172A] truncate max-w-[110px]">
                        {r.name}
                      </span>
                    </div>

                    <div className="text-right tabular-nums">
                      <span className="text-xs font-black text-emerald-700 block">
                        {r.diamonds.toLocaleString()} 💎
                      </span>
                      <span className="text-[10px] text-[#64748B]">
                        {r.gifts.toLocaleString()} received
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: FULL GIFT POPULARITY LEADERBOARD */}
      {activeTab === 'leaderboard' && (
        <div className="space-y-3">
          {/* Filter & Sort Bar */}
          <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex flex-col sm:flex-row gap-2 justify-between items-center">
            {/* Search Input */}
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search leaderboard by gift name or ID..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] text-xs focus:outline-none focus:border-[#6366F1]"
              />
            </div>

            <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
              {/* Category Filter */}
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#6366F1] cursor-pointer"
              >
                <option value="ALL">All Categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              {/* Metric Toggle: Volume vs Revenue */}
              <div className="flex rounded-xl bg-[#F1F5F9] p-0.5 border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setRankMetric('volume')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    rankMetric === 'volume'
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Most Sent 🎁
                </button>
                <button
                  type="button"
                  onClick={() => setRankMetric('diamonds')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    rankMetric === 'diamonds'
                      ? 'bg-cyan-600 text-white'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Top Diamonds 💎
                </button>
              </div>
            </div>
          </div>

          {/* Leaderboard Table */}
          <div className="rounded-2xl bg-white border border-[#E2E8F0] overflow-hidden shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] text-[10px] font-black uppercase tracking-wider">
                    <th className="py-3 px-3">Rank</th>
                    <th className="py-3 px-3">Gift Item</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Unit Price</th>
                    <th className="py-3 px-3">Times Sent</th>
                    <th className="py-3 px-3">Total Diamonds</th>
                    <th className="py-3 px-3">Unique Patrons</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-[#1E293B]">
                  {giftPopularityStats.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-[#64748B]">
                        No gifts found matching your criteria
                      </td>
                    </tr>
                  ) : (
                    giftPopularityStats.map((stat, idx) => {
                      const maxDiamonds = giftPopularityStats[0]?.totalDiamonds || 1;
                      const diamondBarPct = Math.min(
                        100,
                        Math.round((stat.totalDiamonds / maxDiamonds) * 100)
                      );
                      const matchingGift = gifts.find((g) => g.id === stat.giftId);

                      return (
                        <tr
                          key={stat.giftId}
                          className="hover:bg-[#F8FAFC] transition-colors group"
                        >
                          {/* Rank Badge */}
                          <td className="py-3 px-3 font-mono font-bold tabular-nums">
                            {idx === 0 ? (
                              <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center font-black text-xs shadow-sm">
                                👑1
                              </span>
                            ) : idx === 1 ? (
                              <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-900 flex items-center justify-center font-black text-xs shadow-sm">
                                🥈2
                              </span>
                            ) : idx === 2 ? (
                              <span className="w-6 h-6 rounded-full bg-amber-600 text-white flex items-center justify-center font-black text-xs shadow-sm">
                                🥉3
                              </span>
                            ) : (
                              <span className="text-[#64748B] pl-1.5 font-bold">#{idx + 1}</span>
                            )}
                          </td>

                          {/* Gift Name & Thumbnail */}
                          <td className="py-3 px-3">
                            <div className="flex items-center space-x-2.5">
                              <div className="w-9 h-9 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center shrink-0 overflow-hidden">
                                {stat.thumbnailUrl &&
                                (stat.thumbnailUrl.startsWith('http') ||
                                  stat.thumbnailUrl.startsWith('data:') ||
                                  stat.thumbnailUrl.startsWith('blob:') ||
                                  stat.thumbnailUrl.startsWith('/')) ? (
                                  <img
                                    src={stat.thumbnailUrl}
                                    alt={stat.giftName}
                                    referrerPolicy="no-referrer"
                                    className="w-8 h-8 object-contain"
                                  />
                                ) : (
                                  <span className="text-xl select-none">{stat.icon}</span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <span className="font-bold text-[#0F172A] block truncate max-w-[130px]">
                                  {stat.giftName}
                                </span>
                                <span className="text-[10px] text-[#64748B] font-mono block">
                                  {stat.giftId}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Category */}
                          <td className="py-3 px-3">
                            <span className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-[10px] font-bold text-indigo-700">
                              {stat.category}
                            </span>
                          </td>

                          {/* Unit Price */}
                          <td className="py-3 px-3 font-mono font-bold text-cyan-700 tabular-nums">
                            {stat.price.toLocaleString()} 💎
                          </td>

                          {/* Times Sent */}
                          <td className="py-3 px-3 tabular-nums">
                            <span className="font-black text-[#0F172A] text-sm">
                              {stat.sendCount.toLocaleString()}
                            </span>
                            <span className="text-[10px] text-[#64748B] block">times</span>
                          </td>

                          {/* Total Diamonds Revenue + Mini Progress Bar */}
                          <td className="py-3 px-3 min-w-[130px] tabular-nums">
                            <span className="font-black text-cyan-700 block text-xs">
                              {stat.totalDiamonds.toLocaleString()} 💎
                            </span>
                            <div className="w-24 h-1.5 rounded-full bg-[#F1F5F9] overflow-hidden border border-[#E2E8F0] mt-1">
                              <div
                                className="h-full bg-gradient-to-r from-cyan-500 to-[#6366F1]"
                                style={{ width: `${diamondBarPct}%` }}
                              />
                            </div>
                          </td>

                          {/* Unique Senders */}
                          <td className="py-3 px-3 tabular-nums">
                            <div className="text-xs">
                              <span className="font-bold text-[#0F172A]">{stat.uniqueSenders}</span>
                              <span className="text-[10px] text-[#64748B] ml-1">patrons</span>
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-3 px-3">
                            {stat.active ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#64748B]">
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                Disabled
                              </span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end space-x-1.5">
                              {matchingGift && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onPreviewGift(matchingGift)}
                                    className="p-1.5 rounded-lg bg-[#F1F5F9] hover:bg-indigo-50 text-[#475569] hover:text-indigo-600 transition active:scale-95 border border-[#E2E8F0]"
                                    title="Preview Animation"
                                  >
                                    <Play className="w-3.5 h-3.5 fill-current" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onEditGift(matchingGift)}
                                    className="p-1.5 rounded-lg bg-[#F1F5F9] hover:bg-indigo-50 text-[#475569] hover:text-indigo-600 transition active:scale-95 border border-[#E2E8F0]"
                                    title="Edit Gift in Editor"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: REAL-TIME GIFT ACTIVITY AUDIT FEED */}
      {activeTab === 'stream' && (
        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] flex items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h3 className="text-xs font-black text-[#0F172A]">
                Live Gift Dispatch Audit Stream
              </h3>
              <span className="text-[10px] text-[#64748B]">
                (Showing latest {filteredTransactions.length} events)
              </span>
            </div>

            <button
              type="button"
              disabled={isSimulating}
              onClick={handleSimulate}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white text-xs font-black flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-sm"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Simulate Real-time Drop</span>
            </button>
          </div>

          <div className="space-y-2">
            {filteredTransactions.slice(0, 30).map((tx) => (
              <div
                key={tx.id}
                className="p-3 rounded-2xl bg-white border border-[#E2E8F0] hover:border-indigo-300 transition flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
              >
                {/* Sender -> Receiver */}
                <div className="flex items-center space-x-3">
                  <div className="text-2xl shrink-0 p-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    {tx.giftIcon || '🎁'}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center space-x-1.5 text-xs">
                      <span className="font-bold text-[#0F172A]">{tx.senderName}</span>
                      <span className="text-[10px] text-[#64748B]">sent to</span>
                      <span className="font-bold text-indigo-600">{tx.receiverName}</span>
                    </div>

                    <div className="flex items-center space-x-2 text-[10px] text-[#64748B] mt-0.5">
                      <span>Room: <strong className="text-[#1E293B]">{tx.roomTitle || 'Party Room'}</strong></span>
                      <span>•</span>
                      <span className="tabular-nums">{new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                    </div>
                  </div>
                </div>

                {/* Gift Details & Revenue */}
                <div className="flex items-center space-x-3 self-end sm:self-center">
                  <div className="text-right">
                    <span className="text-xs font-black text-[#0F172A] block">
                      {tx.giftName}
                    </span>
                    <span className="text-[10px] font-bold text-indigo-600 tabular-nums">
                      Combo {tx.combo}x
                    </span>
                  </div>

                  <div className="px-3 py-1.5 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-700 font-mono font-black text-xs shrink-0 tabular-nums">
                    +{tx.diamonds.toLocaleString()} 💎
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
