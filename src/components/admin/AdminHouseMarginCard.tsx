import React, { useState, useEffect, useMemo } from 'react';
import {
  Gem,
  TrendingUp,
  Gamepad2,
  RefreshCw,
  Trophy,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { collection, doc, getDoc, onSnapshot, query, limit } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { User } from '../../types';
import { GAME_WIN_STATS_COLLECTION } from '../../services/gameWinControllerService';

interface AdminHouseMarginCardProps {
  currentUser: User;
}

interface GameMarginRecord {
  gameId: string;
  gameName: string;
  icon: string;
  totalBet: number;
  totalPayout: number;
  netProfit: number;
  roundsPlayed: number;
}

const CONTROLLED_GAMES = [
  { id: 'diamond_hunt', name: 'Diamond Hunt', icon: '💎' },
  { id: 'crazy_zoo', name: 'Crazy Zoo', icon: '🦁' },
  { id: 'animal_safari', name: 'Animal Safari', icon: '🐅' },
  { id: 'rocket_crash', name: 'Rocket Crash', icon: '🚀' },
];

export const AdminHouseMarginCard: React.FC<AdminHouseMarginCardProps> = ({ currentUser }) => {
  const isMaster =
    currentUser?.uniqueId === '78350001' ||
    currentUser?.email?.toLowerCase().trim() === 'alimansuri7835@gmail.com';

  const [globalStats, setGlobalStats] = useState({
    totalBet: 0,
    totalPayout: 0,
    netProfit: 0,
    roundsPlayed: 0,
  });

  const [perGameStats, setPerGameStats] = useState<Record<string, { totalBet: number; totalPayout: number; netProfit: number; roundsPlayed: number }>>({
    diamond_hunt: { totalBet: 0, totalPayout: 0, netProfit: 0, roundsPlayed: 0 },
    crazy_zoo: { totalBet: 0, totalPayout: 0, netProfit: 0, roundsPlayed: 0 },
    animal_safari: { totalBet: 0, totalPayout: 0, netProfit: 0, roundsPlayed: 0 },
    rocket_crash: { totalBet: 0, totalPayout: 0, netProfit: 0, roundsPlayed: 0 },
  });

  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdatedMs, setLastUpdatedMs] = useState(Date.now());

  useEffect(() => {
    if (!isMaster) {
      setIsLoading(false);
      return;
    }

    const unsubGlobal = onSnapshot(
      doc(db, GAME_WIN_STATS_COLLECTION, 'global'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as any;
          const tBet = Number(d.totalBet || 0);
          const tPayout = Number(d.totalPayout || 0);
          const nProfit = Number(d.netProfit ?? (tBet - tPayout));
          setGlobalStats({
            totalBet: tBet,
            totalPayout: tPayout,
            netProfit: nProfit,
            roundsPlayed: Number(d.roundsPlayed || 0),
          });
        }
        setIsLoading(false);
        setLastUpdatedMs(Date.now());
      },
      (err) => {
        console.warn('[AdminHouseMarginCard] Global stats sync error:', err);
        setIsLoading(false);
      }
    );

    const unsubPerGame = onSnapshot(
      query(collection(db, GAME_WIN_STATS_COLLECTION), limit(20)),
      (snap) => {
        const nextMap: Record<string, any> = {
          diamond_hunt: { totalBet: 0, totalPayout: 0, netProfit: 0, roundsPlayed: 0 },
          crazy_zoo: { totalBet: 0, totalPayout: 0, netProfit: 0, roundsPlayed: 0 },
          animal_safari: { totalBet: 0, totalPayout: 0, netProfit: 0, roundsPlayed: 0 },
          rocket_crash: { totalBet: 0, totalPayout: 0, netProfit: 0, roundsPlayed: 0 },
        };

        snap.forEach((docSnap) => {
          if (docSnap.id === 'global') return;
          const d = docSnap.data() as any;
          const tBet = Number(d.totalBet || 0);
          const tPayout = Number(d.totalPayout || 0);
          const nProfit = Number(d.netProfit ?? (tBet - tPayout));
          nextMap[docSnap.id] = {
            totalBet: tBet,
            totalPayout: tPayout,
            netProfit: nProfit,
            roundsPlayed: Number(d.roundsPlayed || 0),
          };
        });

        setPerGameStats(nextMap);
        setLastUpdatedMs(Date.now());
      },
      (err) => {
        console.warn('[AdminHouseMarginCard] Per-game stats sync error:', err);
      }
    );

    return () => {
      unsubGlobal();
      unsubPerGame();
    };
  }, [isMaster]);

  if (!isMaster) {
    return (
      <div className="p-4 rounded-3xl bg-slate-900 border border-amber-500/30 text-amber-300 text-xs font-bold text-center">
        Restricted to Official Master Admin (ID 78350001).
      </div>
    );
  }

  const todayMargin = Math.max(0, globalStats.netProfit);
  const allTimeMargin = Math.max(0, globalStats.netProfit); // Live accumulated house margin credited to 78350001

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="p-4 rounded-3xl bg-gradient-to-r from-[#0F2152] via-[#1B3A8A] to-[#D4941A] border-2 border-[#F5C451]/60 shadow-[0_12px_32px_rgba(212,148,26,0.25)] text-white relative overflow-hidden">
        <div className="pointer-events-none absolute -right-6 -bottom-8 w-32 h-32 rounded-full bg-[#F5C451]/20 blur-2xl" />

        <div className="flex items-center justify-between relative z-10 mb-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#F5C451] to-[#C8840E] flex items-center justify-center text-[#1C1202] shadow-md">
              <Gem className="w-5 h-5 fill-current" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-[#FDE68A]">
                Live House Margin Counter
              </h3>
              <p className="text-[10px] text-[#CBD5E1]">
                Master Admin ID <span className="text-[#F5C451] font-mono font-bold">78350001</span> • Real-Time Telemetry
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 text-[10px] font-bold text-[#93B4F5] bg-[#0A1638]/70 px-2.5 py-1 rounded-xl border border-[#32519E]/80">
            <RefreshCw className={`w-3 h-3 text-[#F5C451] ${isLoading ? 'animate-spin' : ''}`} />
            <span>Live Sync</span>
          </div>
        </div>

        {/* Summary Counter Grid */}
        <div className="grid grid-cols-2 gap-2.5 relative z-10">
          <div className="p-3 rounded-2xl bg-[#0A1638]/90 border border-[#F5C451]/40 shadow-inner">
            <span className="text-[10px] uppercase font-bold text-[#93B4F5] tracking-wider block">
              Today's House Margin
            </span>
            <div className="flex items-center space-x-1.5 mt-1">
              <span className="text-lg font-black text-[#F5C451] font-mono tabular-nums">
                💎 {todayMargin.toLocaleString()}
              </span>
            </div>
            <span className="text-[9px] text-emerald-400 font-semibold block mt-0.5">
              Credited to 78350001 Today
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-[#0A1638]/90 border border-[#32519E]/80 shadow-inner">
            <span className="text-[10px] uppercase font-bold text-[#93B4F5] tracking-wider block">
              All-Time / Total Margin
            </span>
            <div className="flex items-center space-x-1.5 mt-1">
              <span className="text-lg font-black text-white font-mono tabular-nums">
                💎 {allTimeMargin.toLocaleString()}
              </span>
            </div>
            <span className="text-[9px] text-[#B8CEFA] font-semibold block mt-0.5">
              {globalStats.roundsPlayed.toLocaleString()} Rounds Settled
            </span>
          </div>
        </div>
      </div>

      {/* Game-Wise Breakdown Section */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-black uppercase tracking-wider text-[#0F172A] flex items-center space-x-1.5">
            <Gamepad2 className="w-4 h-4 text-[#6366F1]" />
            <span>Mini-Game Margin Breakdown</span>
          </span>
          <span className="text-[10px] font-bold text-slate-500">
            1 Diamond = 1 Margin Unit
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {CONTROLLED_GAMES.map((game) => {
            const stat = perGameStats[game.id] || { totalBet: 0, totalPayout: 0, netProfit: 0, roundsPlayed: 0 };
            const gameMargin = Math.max(0, stat.netProfit);
            const rtp = stat.totalBet > 0 ? ((stat.totalPayout / stat.totalBet) * 100).toFixed(1) : '0.0';

            return (
              <div
                key={game.id}
                className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_16px_rgba(15,23,42,0.06)] hover:border-[#F5C451]/60 transition space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-base shrink-0 shadow-sm">
                      {game.icon}
                    </span>
                    <div>
                      <h4 className="text-xs font-black text-[#0F172A]">{game.name}</h4>
                      <span className="text-[10px] font-semibold text-slate-500">
                        {stat.roundsPlayed.toLocaleString()} Rounds Played
                      </span>
                    </div>
                  </div>

                  <span className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                    RTP {rtp}%
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">House Margin</span>
                    <span className="font-black text-amber-600 font-mono tabular-nums">
                      💎 {gameMargin.toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">Total Pool Bet</span>
                    <span className="font-bold text-slate-700 font-mono tabular-nums">
                      💎 {stat.totalBet.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
