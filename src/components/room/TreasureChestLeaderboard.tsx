import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Crown,
  Trophy,
  Clock,
  ExternalLink,
  Flame,
  Sparkles,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gem,
  Users,
  Radio,
  Globe,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ChestOpenHistoryEntry, Room } from '../../types';
import { handleImageError } from '../../utils/freshPlaceholders';
import {
  CHEST_BOX_TIERS,
  CHEST_CYCLE_DURATION_MS,
  ChestBoxTierNumber,
  formatChestCountdownHMS,
  formatChestTimestampInLocalTimeZone,
  getChestCycleRemainingMs,
  getChestTierConfig,
  getClaimableChestTiersForUser,
  getDetectedUserTimeZone,
  getBoxProgress,
  getNextChestTier,
  normalizeChestState,
} from '../../utils/chestBoxConfig';
import { soundEngine } from '../../utils/soundEffects';
import { isFakeUserId } from '../../services/userService';
import { makePosterSvgDataUri } from '../../utils/freshPlaceholders';

interface TreasureChestLeaderboardProps {
  onClose?: () => void;
}

interface TreasureChestRoomRank {
  rank: number;
  roomId: string;
  roomTitle: string;
  roomAvatar: string;
  hostName: string;
  onlineCount: number;
  roomObj: Room | null;
  openedEvents24h: ChestOpenHistoryEntry[];
  openedCountByTier: Record<ChestBoxTierNumber, number>;
  totalOpened24h: number;
  totalOpenedValue24h: number;
  runningTier: ChestBoxTierNumber;
  runningTierName: string;
  runningTierShort: string;
  runningTierImage: string;
  runningProgressCoins: number;
  runningTargetCoins: number;
  runningPercent: number;
  remainingCoins: number;
  allThreeOpened: boolean;
  claimableTiers: ChestBoxTierNumber[];
  topCurrentSender?: {
    name: string;
    avatar: string;
    totalCoins: number;
  };
  cycleRemainingMs?: number;
  latestOpenedAt: number;
  rankScore: number;
}

const TWENTY_FOUR_HOURS_MS = CHEST_CYCLE_DURATION_MS;

const formatCompact = (val: number) => {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  return val.toLocaleString();
};

const formatTimeAgo = (timestamp: number, nowMs: number = Date.now()) => {
  if (!timestamp) return 'Live';
  const diffSec = Math.max(0, Math.floor((nowMs - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) {
    const hrs = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    return mins > 0 ? `${hrs}h ${mins}m ago` : `${hrs}h ago`;
  }
  return '24h ago';
};

export const TreasureChestLeaderboard: React.FC<TreasureChestLeaderboardProps> = ({ onClose }) => {
  const {
    rooms,
    activeRoom,
    chestOpenHistory24h,
    activeGlobalChestBroadcast,
    enterRoom,
    enterRoomFromChestBroadcast,
    user,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'leaderboard' | 'history24h'>('leaderboard');
  const [expandedRoomId, setExpandedRoomId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const userTimeZone = useMemo(() => getDetectedUserTimeZone(), []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const { rankedRooms, allOpened24h, tierTotals } = useMemo(() => {
    const now = nowMs;
    const cutoff = now - TWENTY_FOUR_HOURS_MS;

    // Combine global rooms with activeRoom so live changes in the current room always reflect
    const roomMap = new Map<string, Room>();
    for (const r of rooms) {
      if (r && r.id && !isFakeUserId(r.host?.id || '')) roomMap.set(r.id, r);
    }
    if (activeRoom && activeRoom.id && !isFakeUserId(activeRoom.host?.id || '')) {
      roomMap.set(activeRoom.id, activeRoom);
    }

    // Merge 24h open history from Firestore log + any room.chestState.openedAtByTier within last 24h
    const eventMap = new Map<string, ChestOpenHistoryEntry>();

    for (const entry of chestOpenHistory24h || []) {
      if (!entry || !entry.roomId) continue;
      if (Number(entry.openedAt || 0) < cutoff) continue;
      const tier = Number(entry.tier) as ChestBoxTierNumber;
      if (tier !== 1 && tier !== 2 && tier !== 3) continue;
      const dedupeKey = `${entry.roomId}::${entry.cycleId || 'c'}::${tier}`;
      if (!eventMap.has(dedupeKey)) {
        eventMap.set(dedupeKey, { ...entry, tier });
      }
    }

    for (const room of roomMap.values()) {
      if (!room.chestState) continue;
      const state = normalizeChestState(room.chestState, now);
      for (const tierNum of state.openedTiers) {
        const tier = Number(tierNum) as ChestBoxTierNumber;
        if (tier !== 1 && tier !== 2 && tier !== 3) continue;
        const openedAt = Number(state.openedAtByTier?.[String(tier)] || state.updatedAt || 0);
        if (openedAt < cutoff) continue;
        const dedupeKey = `${room.id}::${state.cycleId}::${tier}`;
        if (!eventMap.has(dedupeKey)) {
          const tierCfg = getChestTierConfig(tier);
          const topWinner = state.winnersByTier?.[String(tier)]?.[0];
          const topContrib = state.contributors?.[0];
          eventMap.set(dedupeKey, {
            id: `room-state-${room.id}-${state.cycleId}-t${tier}`,
            roomId: room.id,
            roomTitle: room.title || 'Chatzo Live',
            roomAvatar: room.avatar || room.coverImage || room.host?.avatar || '',
            hostName: room.host?.name || 'Host',
            tier,
            tierName: tierCfg.name,
            targetCoins: tierCfg.targetCoins,
            openedAt,
            cycleId: state.cycleId,
            topSenderName: topWinner?.name || topContrib?.name || '',
            topSenderAvatar: topWinner?.avatar || topContrib?.avatar || '',
          });
        }
      }
    }

    const sortedEvents = Array.from(eventMap.values()).sort(
      (a, b) => Number(b.openedAt || 0) - Number(a.openedAt || 0)
    );

    const totals: Record<ChestBoxTierNumber, number> = { 1: 0, 2: 0, 3: 0 };
    const eventsByRoom = new Map<string, ChestOpenHistoryEntry[]>();
    for (const ev of sortedEvents) {
      totals[ev.tier] = (totals[ev.tier] || 0) + 1;
      const list = eventsByRoom.get(ev.roomId) || [];
      list.push(ev);
      eventsByRoom.set(ev.roomId, list);
    }

    const allRoomIds = new Set<string>([...roomMap.keys(), ...eventsByRoom.keys()]);
    const built: TreasureChestRoomRank[] = [];

    for (const rid of allRoomIds) {
      const r = roomMap.get(rid) || null;
      const roomEvents = eventsByRoom.get(rid) || [];
      const firstEv = roomEvents[0];
      const chestState = normalizeChestState(r?.chestState, now);
      const cycleRemainingMs = getChestCycleRemainingMs(chestState, now);
      const nextTierCfg = getNextChestTier(chestState);
      const allThreeOpened =
        chestState.openedTiers.includes(1) &&
        chestState.openedTiers.includes(2) &&
        chestState.openedTiers.includes(3);
      const nextBoxProg = getBoxProgress(nextTierCfg.tier, chestState.progressCoins);
      const runningProgressCoins = allThreeOpened ? nextTierCfg.targetCoins : nextBoxProg.current;
      const runningTargetCoins = nextTierCfg.targetCoins;
      const runningPercent = allThreeOpened ? 100 : nextBoxProg.percent;
      const remainingCoins = allThreeOpened ? 0 : nextBoxProg.remaining;

      const openedCountByTier: Record<ChestBoxTierNumber, number> = { 1: 0, 2: 0, 3: 0 };
      let totalOpenedValue24h = 0;
      for (const ev of roomEvents) {
        openedCountByTier[ev.tier] += 1;
        totalOpenedValue24h += Number(ev.targetCoins || getChestTierConfig(ev.tier).targetCoins);
      }

      const sortedContribs = [...chestState.contributors].sort(
        (a, b) => Number(b.totalCoins || 0) - Number(a.totalCoins || 0)
      );
      const topContrib = sortedContribs[0];

      const claimableTiers = r ? getClaimableChestTiersForUser(chestState, user?.id, now) : [];

      const rankScore =
        totalOpenedValue24h * 2 +
        roomEvents.length * 10_000 +
        runningProgressCoins +
        (r ? Number(r.onlineCount || 0) * 10 : 0);

      built.push({
        rank: 0,
        roomId: rid,
        roomTitle: r?.title || firstEv?.roomTitle || 'Chatzo Live',
        roomAvatar:
          r?.avatar ||
          r?.coverImage ||
          r?.host?.avatar ||
          firstEv?.roomAvatar ||
          makePosterSvgDataUri('Chatzo Live', '#6366F1', '#8B5CF6', '#EC4899'),
        hostName: r?.host?.name || firstEv?.hostName || 'Host',
        onlineCount: Number(r?.onlineCount || 0),
        roomObj: r,
        openedEvents24h: roomEvents,
        openedCountByTier,
        totalOpened24h: roomEvents.length,
        totalOpenedValue24h,
        runningTier: nextTierCfg.tier,
        runningTierName: nextTierCfg.name,
        runningTierShort: nextTierCfg.shortLabel,
        runningTierImage: nextTierCfg.imageUrl,
        runningProgressCoins,
        runningTargetCoins,
        runningPercent,
        remainingCoins,
        allThreeOpened,
        claimableTiers,
        topCurrentSender: topContrib
          ? {
              name: topContrib.name,
              avatar: topContrib.avatar,
              totalCoins: Number(topContrib.totalCoins || 0),
            }
          : undefined,
        cycleRemainingMs,
        latestOpenedAt: firstEv ? Number(firstEv.openedAt || 0) : 0,
        rankScore,
      });
    }

    built.sort((a, b) => {
      if (b.rankScore !== a.rankScore) return b.rankScore - a.rankScore;
      return b.latestOpenedAt - a.latestOpenedAt;
    });

    built.forEach((item, idx) => {
      item.rank = idx + 1;
    });

    return {
      rankedRooms: built,
      allOpened24h: sortedEvents,
      tierTotals: totals,
    };
  }, [rooms, activeRoom, chestOpenHistory24h, user?.id, nowMs]);

  const handleJoinRoom = (roomId: string) => {
    soundEngine.playClick();
    const targetRoom =
      rooms.find((r) => r.id === roomId) ||
      (activeRoom?.id === roomId ? activeRoom : null);
    if (targetRoom) {
      if (onClose) onClose();
      enterRoom(targetRoom);
    }
  };

  const getRankBadgeStyle = (rank: number) => {
    if (rank === 1) {
      return {
        bg: 'from-amber-300 via-yellow-400 to-amber-500',
        border: 'border-amber-400',
        text: 'text-amber-950',
        label: '👑',
      };
    }
    if (rank === 2) {
      return {
        bg: 'from-slate-200 via-gray-200 to-slate-300',
        border: 'border-slate-300',
        text: 'text-slate-900',
        label: '🥈',
      };
    }
    if (rank === 3) {
      return {
        bg: 'from-amber-500 via-orange-500 to-amber-600',
        border: 'border-amber-400',
        text: 'text-white',
        label: '🥉',
      };
    }
    return {
      bg: 'from-[#EEF2FF] to-[#E0E7FF]',
      border: 'border-indigo-200',
      text: 'text-[#4F46E5]',
      label: `#${rank}`,
    };
  };

  const getTierPillStyle = (tier: ChestBoxTierNumber) => {
    if (tier === 1) return 'bg-sky-50 border-sky-200 text-sky-700';
    if (tier === 2) return 'bg-indigo-50 border-indigo-200 text-[#4F46E5]';
    return 'bg-amber-50 border-amber-200 text-[#D97706]';
  };

  const latestOpened = allOpened24h[0] || null;
  const top3 = rankedRooms.slice(0, 3);
  const podiumOrder =
    top3.length >= 3
      ? [top3[1], top3[0], top3[2]]
      : top3.length === 2
      ? [top3[1], top3[0]]
      : top3;

  return (
    <div className="w-full rounded-3xl bg-white border border-[#E2E8F0] p-3.5 shadow-[0_4px_20px_rgba(15,23,42,0.06)] relative overflow-hidden text-[#0F172A]">
      {/* Subtle Pastel Header Ambient */}
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] opacity-80 pointer-events-none" />

      {/* 1. HEADER */}
      <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] relative z-10">
        <div className="flex items-center space-x-2.5 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-400 via-yellow-400 to-indigo-500 p-0.5 shadow-sm shrink-0">
            <div className="w-full h-full rounded-[14px] bg-white flex items-center justify-center overflow-hidden">
              <img
                src="/assets/aistudio/3RD_BOX_7273a540.png"
                alt="Treasure Chest"
                className="w-full h-full object-cover scale-125"
                onError={(e) => handleImageError(e, 'chest')}
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5">
              <h3 className="text-xs sm:text-sm font-black tracking-wide text-[#0F172A] truncate">
                TREASURE CHEST LEADERBOARD
              </h3>
              <span className="flex items-center space-x-1 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[8.5px] font-black text-emerald-700 uppercase tracking-wider shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                <span>24H</span>
              </span>
            </div>
            <p className="text-[10px] text-[#64748B] font-medium truncate flex items-center gap-1">
              <Globe className="w-2.5 h-2.5 text-[#6366F1] shrink-0" />
              <span className="truncate">
                24h Opened Chests &amp; Live Cycle ({userTimeZone})
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* 2. 24H SUMMARY KPI STRIP */}
      <div className="grid grid-cols-3 gap-2 my-3 relative z-10">
        <div className="p-2 rounded-2xl bg-amber-50 border border-amber-200 text-center">
          <div className="text-[9px] font-bold uppercase tracking-wider text-[#D97706]">
            24h Open
          </div>
          <div className="text-base font-black text-[#0F172A] leading-tight mt-0.5 tabular-nums">
            {allOpened24h.length}
          </div>
          <div className="text-[8.5px] text-[#64748B] font-semibold">Chests Opened</div>
        </div>

        <div className="p-2 rounded-2xl bg-[#EEF2FF] border border-indigo-200 text-center">
          <div className="text-[9px] font-bold uppercase tracking-wider text-[#4F46E5]">
            Live Rooms
          </div>
          <div className="text-base font-black text-[#0F172A] leading-tight mt-0.5 tabular-nums">
            {rankedRooms.length}
          </div>
          <div className="text-[8.5px] text-[#64748B] font-semibold">Chest Active</div>
        </div>

        <div className="p-2 rounded-2xl bg-cyan-50 border border-cyan-200 text-center">
          <div className="text-[9px] font-bold uppercase tracking-wider text-cyan-700">
            Box Split (24h)
          </div>
          <div className="flex items-center justify-center gap-1 mt-1 text-[9.5px] font-black tabular-nums">
            <span className="text-sky-700">B1:{tierTotals[1]}</span>
            <span className="text-[#CBD5E1]">•</span>
            <span className="text-[#4F46E5]">B2:{tierTotals[2]}</span>
            <span className="text-[#CBD5E1]">•</span>
            <span className="text-[#D97706]">B3:{tierTotals[3]}</span>
          </div>
          <div className="text-[8px] text-[#64748B] font-semibold mt-0.5">35K • 300K • 500K</div>
        </div>
      </div>

      {/* 3. LATEST 24H CHEST OPENED TICKER */}
      {(activeGlobalChestBroadcast || latestOpened) && (
        <motion.div
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={() => {
            if (activeGlobalChestBroadcast) {
              if (onClose) onClose();
              enterRoomFromChestBroadcast(activeGlobalChestBroadcast);
            } else if (latestOpened) {
              handleJoinRoom(latestOpened.roomId);
            }
          }}
          className="mb-3 p-2.5 rounded-2xl bg-gradient-to-r from-[#FFFBEB] via-[#EEF2FF] to-[#ECFEFF] border border-amber-200 shadow-xs flex items-center justify-between cursor-pointer group hover:border-amber-400 transition relative z-10"
        >
          {(() => {
            const tier = (activeGlobalChestBroadcast?.tier || latestOpened?.tier || 1) as ChestBoxTierNumber;
            const cfg = getChestTierConfig(tier);
            const title = activeGlobalChestBroadcast?.roomTitle || latestOpened?.roomTitle || 'Chatzo Room';
            const openedAt = activeGlobalChestBroadcast?.openedAt || latestOpened?.openedAt || Date.now();
            return (
              <>
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white border border-amber-300 overflow-hidden shrink-0 shadow-xs">
                    <img
                      src={cfg.imageUrl}
                      alt={cfg.name}
                      className="w-full h-full object-cover scale-125"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center space-x-1.5">
                      <span className="text-[9.5px] font-black uppercase tracking-wider text-[#D97706] flex items-center space-x-1">
                        <Sparkles className="w-3 h-3 text-[#F59E0B]" />
                        <span>LATEST OPENED</span>
                      </span>
                      <span className={`text-[8.5px] px-1.5 py-0.2 rounded border font-black ${getTierPillStyle(tier)}`}>
                        Box #{tier} • {cfg.shortLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#0F172A] font-bold truncate mt-0.5">
                      <span className="text-[#0F172A]">{title}</span>{' '}
                      <span className="text-[#64748B] font-medium">• {formatTimeAgo(openedAt)}</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-1 px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[10px] font-black shrink-0 ml-2 shadow-xs">
                  <span>{activeGlobalChestBroadcast ? 'Claim' : 'Join'}</span>
                  <ExternalLink className="w-3 h-3" />
                </div>
              </>
            );
          })()}
        </motion.div>
      )}

      {/* 4. LEADERBOARD / 24H HISTORY TABS */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F1F5F9] border border-[#E2E8F0] mb-3 relative z-10">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setActiveTab('leaderboard');
          }}
          className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1.5 transition cursor-pointer ${
            activeTab === 'leaderboard'
              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>Chest Leaderboard</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setActiveTab('history24h');
          }}
          className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1.5 transition cursor-pointer ${
            activeTab === 'history24h'
              ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>24h Open Log ({allOpened24h.length})</span>
        </button>
      </div>

      {/* 5. TAB CONTENT */}
      {activeTab === 'leaderboard' ? (
        <div className="space-y-3 relative z-10">
          {/* TOP 3 PODIUM (When >= 2 rooms) */}
          {podiumOrder.length >= 2 && (
            <div className="grid grid-cols-3 gap-2 items-end pt-2 pb-1 px-1">
              {podiumOrder.map((entry) => {
                const isFirst = entry.rank === 1;
                const isSecond = entry.rank === 2;
                return (
                  <div
                    key={`podium-${entry.roomId}`}
                    onClick={() =>
                      setExpandedRoomId((prev) => (prev === entry.roomId ? null : entry.roomId))
                    }
                    className={`rounded-2xl border p-2 text-center cursor-pointer transition relative ${
                      isFirst
                        ? 'bg-gradient-to-b from-amber-50 via-white to-amber-50/40 border-amber-300 shadow-[0_6px_18px_rgba(245,158,11,0.16)] -mt-2 pb-3'
                        : isSecond
                        ? 'bg-gradient-to-b from-[#F8FAFC] to-white border-[#CBD5E1] shadow-xs'
                        : 'bg-gradient-to-b from-orange-50/60 to-white border-amber-200 shadow-xs'
                    }`}
                  >
                    <div className="flex justify-center mb-1">
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          isFirst
                            ? 'bg-amber-400 text-amber-950'
                            : isSecond
                            ? 'bg-slate-200 text-slate-800'
                            : 'bg-amber-600 text-white'
                        }`}
                      >
                        {isFirst ? '👑 #1' : isSecond ? '🥈 #2' : '🥉 #3'}
                      </span>
                    </div>

                    <div className="relative mx-auto w-11 h-11 rounded-full p-0.5 bg-gradient-to-tr from-amber-400 via-[#6366F1] to-cyan-400 shadow-sm">
                      <img
                        src={entry.roomAvatar}
                        alt={entry.roomTitle}
                        className="w-full h-full rounded-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <img
                        src={entry.runningTierImage}
                        alt={entry.runningTierName}
                        className="w-5 h-5 rounded-md border border-amber-300 bg-white object-cover absolute -bottom-1 -right-1 shadow-xs"
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    <p className="text-[10.5px] font-black text-[#0F172A] truncate mt-1.5">
                      {entry.roomTitle}
                    </p>

                    <div className="mt-1 flex items-center justify-center gap-1 text-[9px] font-black tabular-nums">
                      <span className="text-emerald-700">{entry.totalOpened24h} Open</span>
                      <span className="text-[#CBD5E1]">•</span>
                      <span className="text-[#D97706]">
                        {entry.allThreeOpened ? 'All 3' : `B#${entry.runningTier}`}
                      </span>
                    </div>

                    {/* Mini progress bar */}
                    <div className="mt-1.5 w-full h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500"
                        style={{ width: `${Math.max(4, entry.runningPercent)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* RANKED ROOMS LIST */}
          {rankedRooms.length === 0 ? (
            <div className="py-8 text-center rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <img
                src="/assets/aistudio/1ST_BOX_95c00722.png"
                alt="Treasure Chest"
                className="w-12 h-12 mx-auto object-contain opacity-90 mb-2"
                onError={(e) => handleImageError(e, 'chest')}
                referrerPolicy="no-referrer"
              />
              <p className="text-xs font-bold text-[#0F172A]">
                Abhi koi live chatroom chest active nahi hai.
              </p>
              <p className="text-[10px] text-[#64748B] mt-0.5">
                Chatroom me gift send karein — Box #1 (35K), Box #2 (300K), Box #3 (500K) yahan live dikhega!
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {rankedRooms.map((entry) => {
                const badge = getRankBadgeStyle(entry.rank);
                const isExpanded = expandedRoomId === entry.roomId;

                return (
                  <motion.div
                    key={entry.roomId}
                    layout
                    onClick={() => setExpandedRoomId(isExpanded ? null : entry.roomId)}
                    className={`p-2.5 rounded-2xl border transition cursor-pointer ${
                      isExpanded
                        ? 'bg-gradient-to-r from-[#FFFBEB] via-white to-[#EEF2FF] border-amber-300 shadow-md'
                        : 'bg-[#F8FAFC] hover:bg-white border-[#E2E8F0] hover:border-indigo-300 shadow-xs'
                    }`}
                  >
                    {/* Top Row: Rank + Room Info + 24h Opened Badges */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-xl bg-gradient-to-br ${badge.bg} ${badge.border} border flex items-center justify-center font-black text-xs ${badge.text} shrink-0 shadow-xs`}
                        >
                          {badge.label}
                        </div>

                        <div className="w-9 h-9 rounded-xl p-0.5 bg-gradient-to-tr from-amber-400 via-[#6366F1] to-purple-500 shrink-0">
                          <img
                            src={entry.roomAvatar}
                            alt={entry.roomTitle}
                            className="w-full h-full rounded-[10px] object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center space-x-1.5">
                            <h4 className="text-xs font-black text-[#0F172A] truncate">
                              {entry.roomTitle}
                            </h4>
                            {entry.claimableTiers.length > 0 && (
                              <span className="px-1.5 py-0.2 rounded-md bg-emerald-100 border border-emerald-300 text-emerald-700 text-[8px] font-black shrink-0 animate-pulse">
                                💎 CLAIM
                              </span>
                            )}
                          </div>
                          <div className="flex items-center space-x-2 text-[9.5px] text-[#64748B] mt-0.5">
                            <span className="truncate">Host: {entry.hostName}</span>
                            {entry.onlineCount > 0 && (
                              <span className="flex items-center space-x-0.5 text-emerald-600 font-semibold shrink-0 tabular-nums">
                                <Users className="w-2.5 h-2.5" />
                                <span>{entry.onlineCount}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1.5 shrink-0">
                        <div className="text-right">
                          <div className="text-[10.5px] font-black text-[#D97706] tabular-nums">
                            {entry.totalOpened24h} Open
                          </div>
                          <div className="text-[8.5px] text-[#64748B] font-semibold">
                            Last 24h
                          </div>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-[#D97706]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#64748B]" />
                        )}
                      </div>
                    </div>

                    {/* Middle Strip: 24h Opened Boxes + Konsa Chest Chal Rha Hai */}
                    <div className="mt-2 pt-2 border-t border-[#E2E8F0] space-y-2">
                      {/* 24h Opened Chests Badges */}
                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#64748B]">
                          24h Open Hua:
                        </span>
                        <div className="flex items-center gap-1 flex-wrap">
                          {entry.totalOpened24h === 0 ? (
                            <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] font-semibold">
                              Abhi 0 Open
                            </span>
                          ) : (
                            CHEST_BOX_TIERS.map((cfg) => {
                              const count = entry.openedCountByTier[cfg.tier];
                              if (count <= 0) return null;
                              return (
                                <span
                                  key={`opened-${entry.roomId}-${cfg.tier}`}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[9px] font-black ${getTierPillStyle(
                                    cfg.tier
                                  )}`}
                                >
                                  <CheckCircle2 className="w-2.5 h-2.5" />
                                  <span>
                                    Box #{cfg.tier} ({cfg.shortLabel})
                                    {count > 1 ? ` ×${count}` : ''}
                                  </span>
                                </span>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* Konsa Chest Chal Rha Hai (Live Running Box Progress) */}
                      <div className="p-2 rounded-xl bg-white border border-[#E2E8F0] flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 overflow-hidden shrink-0">
                          <img
                            src={entry.runningTierImage}
                            alt={entry.runningTierName}
                            className="w-full h-full object-cover scale-125"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-black text-[#0F172A] truncate flex items-center gap-1">
                              <Radio className="w-3 h-3 text-emerald-500 shrink-0" />
                              <span>
                                {entry.allThreeOpened
                                  ? 'All 3 Boxes Open 🎉'
                                  : `Box #${entry.runningTier} (${entry.runningTierShort}) Chal Rha Hai`}
                              </span>
                            </span>
                            <span className="text-[9.5px] font-black text-[#4F46E5] shrink-0 tabular-nums">
                              {entry.runningPercent}%
                            </span>
                          </div>
                          <div className="mt-1 w-full h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                entry.runningTier === 1
                                  ? 'bg-gradient-to-r from-sky-400 to-cyan-500'
                                  : entry.runningTier === 2
                                  ? 'bg-gradient-to-r from-[#6366F1] to-amber-400'
                                  : 'bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500'
                              }`}
                              style={{ width: `${Math.max(3, entry.runningPercent)}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[8.5px] text-[#64748B] font-semibold mt-0.5 tabular-nums">
                            <span>
                              💎 {formatCompact(entry.runningProgressCoins)} /{' '}
                              {formatCompact(entry.runningTargetCoins)}
                            </span>
                            <span>
                              {entry.allThreeOpened
                                ? 'Cycle Complete'
                                : `Baki: ${formatCompact(entry.remainingCoins)}`}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Expandable Room Details */}
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-2.5 pt-2.5 border-t border-[#E2E8F0] space-y-2">
                            {/* Exact 24h Chest Open List for this Room */}
                            <div className="p-2 rounded-xl bg-white border border-[#E2E8F0]">
                              <div className="text-[9px] font-black uppercase tracking-wider text-[#D97706] mb-1.5 flex items-center gap-1">
                                <Flame className="w-3 h-3 text-orange-500" />
                                <span>Last 24h Chest Opens ({entry.openedEvents24h.length})</span>
                              </div>
                              {entry.openedEvents24h.length === 0 ? (
                                <p className="text-[10px] text-[#64748B]">
                                  Is chatroom me last 24h me abhi koi box open nahi hua — Box #{entry.runningTier} chal rha hai.
                                </p>
                              ) : (
                                <div className="space-y-1.5 max-h-36 overflow-y-auto no-scrollbar">
                                  {entry.openedEvents24h.map((ev) => {
                                    const cfg = getChestTierConfig(ev.tier);
                                    return (
                                      <div
                                        key={ev.id}
                                        className="flex items-center justify-between text-[10px] bg-[#F8FAFC] rounded-lg px-2 py-1 border border-[#E2E8F0]"
                                      >
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <img
                                            src={cfg.imageUrl}
                                            alt={cfg.name}
                                            className="w-4 h-4 rounded object-cover shrink-0"
                                            referrerPolicy="no-referrer"
                                          />
                                          <span className="font-bold text-[#0F172A] truncate">
                                            Box #{ev.tier} ({cfg.shortLabel})
                                          </span>
                                          {ev.topSenderName && (
                                            <span className="text-[9px] text-[#D97706] truncate">
                                              • Top: {ev.topSenderName}
                                            </span>
                                          )}
                                        </div>
                                        <span className="text-[9px] text-[#4F46E5] font-semibold shrink-0 ml-2">
                                          {formatTimeAgo(ev.openedAt)}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Top Current Sender + Join Room CTA */}
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-[9.5px] text-[#64748B] truncate">
                                {entry.topCurrentSender ? (
                                  <span>
                                    Top Gifter:{' '}
                                    <b className="text-[#D97706]">{entry.topCurrentSender.name}</b> (
                                    {formatCompact(entry.topCurrentSender.totalCoins)})
                                  </span>
                                ) : (
                                  <span>Room ID: {entry.roomId.slice(0, 10)}</span>
                                )}
                              </div>

                              {entry.roomObj && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleJoinRoom(entry.roomId);
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-[10.5px] font-black flex items-center space-x-1 cursor-pointer transition active:scale-95 shrink-0 shadow-xs"
                                >
                                  <span>
                                    {entry.claimableTiers.length > 0
                                      ? 'Join & Claim 💎'
                                      : 'Join Room'}
                                  </span>
                                  <ExternalLink className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* TAB 2: 24H CHRONOLOGICAL OPEN HISTORY */
        <div className="space-y-2 relative z-10">
          {allOpened24h.length === 0 ? (
            <div className="py-8 text-center rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <Gem className="w-8 h-8 text-[#F59E0B] mx-auto mb-2 opacity-90" />
              <p className="text-xs font-bold text-[#0F172A]">
                Last 24h me abhi koi Treasure Chest open nahi hua
              </p>
              <p className="text-[10px] text-[#64748B] mt-1 px-4">
                Jaise hi kisi bhi chatroom me Box #1 (35K), Box #2 (300K) ya Box #3 (500K) open hoga, uska room name aur time yahan live show hoga.
              </p>
            </div>
          ) : (
            allOpened24h.map((ev) => {
              const cfg = getChestTierConfig(ev.tier);
              const liveRoom = rooms.find((r) => r.id === ev.roomId) || (activeRoom?.id === ev.roomId ? activeRoom : null);
              const liveChestState = liveRoom ? normalizeChestState(liveRoom.chestState, nowMs) : null;
              const liveNext = liveChestState ? getNextChestTier(liveChestState) : null;
              const liveRemainingStr = liveChestState
                ? formatChestCountdownHMS(getChestCycleRemainingMs(liveChestState, nowMs))
                : null;

              return (
                <div
                  key={ev.id}
                  onClick={() => liveRoom && handleJoinRoom(ev.roomId)}
                  className="p-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] hover:border-amber-300 flex items-center justify-between gap-2.5 cursor-pointer transition shadow-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white border border-amber-300 overflow-hidden shrink-0 shadow-xs">
                      <img
                        src={cfg.imageUrl}
                        alt={cfg.name}
                        className="w-full h-full object-cover scale-125"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-[9px] font-black px-1.5 py-0.5 rounded border ${getTierPillStyle(
                            ev.tier
                          )}`}
                        >
                          Box #{ev.tier} • {cfg.shortLabel}
                        </span>
                        <span className="text-[9px] text-[#4F46E5] font-bold">
                          {formatTimeAgo(ev.openedAt, nowMs)} ({formatChestTimestampInLocalTimeZone(ev.openedAt)})
                        </span>
                      </div>
                      <p className="text-xs font-black text-[#0F172A] truncate mt-0.5">
                        {ev.roomTitle}
                      </p>
                      <div className="flex items-center gap-2 text-[9px] text-[#64748B] mt-0.5 truncate">
                        {ev.topSenderName && <span>👑 Top: {ev.topSenderName}</span>}
                        {liveNext && (
                          <span className="text-[#D97706] font-bold">
                            • Now: Box #{liveNext.tier} ({liveNext.shortLabel}){liveRemainingStr ? ` • ⏳ ${liveRemainingStr}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {liveRoom && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleJoinRoom(ev.roomId);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-[10px] font-black shrink-0 cursor-pointer active:scale-95 transition shadow-xs"
                    >
                      Join
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
