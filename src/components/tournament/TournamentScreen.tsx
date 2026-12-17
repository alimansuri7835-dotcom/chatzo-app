import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { previousTournamentWinners } from '../../data/tournamentData';
import { CreateTeamModal } from './CreateTeamModal';
import { TeamDetailModal } from './TeamDetailModal';
import { JoinTeamSearchModal } from './JoinTeamSearchModal';
import { TournamentContributeModal } from './TournamentContributeModal';
import { VipLeaderboard } from './VipLeaderboard';
import { TeamBadge, TeamCircularDP } from './TeamBadge';
import {
  ArrowLeft,
  Trophy,
  Crown,
  Flame,
  Clock,
  Sparkles,
  ChevronRight,
  Shield,
  Users,
  UserPlus,
  PlusCircle,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { TournamentTeam } from '../../types';

export const TournamentScreen: React.FC = () => {
  const {
    navigateBack,
    user,
    tournamentSeason,
    updateTournamentLiveConfig,
    tournamentTeams,
    tournamentTeamRequests,
    tournamentPlayerRankings,
    tournamentJoinRequests,
  } = useApp();

  type Tab = 'teamRankings' | 'playerRankings' | 'vipLeaderboard' | 'previousWinners' | 'rules';
  const [activeTab, setActiveTab] = useState<Tab>('teamRankings');

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isJoinSearchOpen, setIsJoinSearchOpen] = useState(false);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [isContributeModalOpen, setIsContributeModalOpen] = useState(false);
  const globalListRef = useRef<HTMLDivElement>(null);

  // Real-time countdown driven by Firestore All-India Tournament endTimeMs
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const remainingMs = Math.max(0, (tournamentSeason?.endTimeMs || nowMs) - nowMs);
  const timeLeft = {
    days: Math.floor(remainingMs / (24 * 60 * 60 * 1000)),
    hours: Math.floor((remainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000)),
    minutes: Math.floor((remainingMs % (60 * 60 * 1000)) / (60 * 1000)),
    seconds: Math.floor((remainingMs % (60 * 1000)) / 1000),
  };

  const myPlayerEntry = tournamentPlayerRankings.find((p) => p.userId === user.id) || null;
  const myLiveTournamentPoints = Math.max(
    0,
    Math.floor(Math.max(Number(user.tournamentPoints || 0), Number(myPlayerEntry?.tournamentPoints || 0)))
  );
  const isMasterAdmin =
    user?.uniqueId === '78350001' ||
    user?.role === 'superadmin' ||
    user?.email?.toLowerCase().trim() === 'alimansuri7835@gmail.com';

  // Ensure teams are ordered by rank / totalTournamentPoints descending
  const rankedTeams: TournamentTeam[] = [...tournamentTeams]
    .sort((a, b) => {
      const ptsDiff = (b.totalTournamentPoints || 0) - (a.totalTournamentPoints || 0);
      if (ptsDiff !== 0) return ptsDiff;
      return (a.teamRank || 9999) - (b.teamRank || 9999);
    })
    .map((team, idx) => ({
      ...team,
      teamRank: idx + 1,
    }));

  const firstTeam = rankedTeams[0] || null;
  const secondTeam = rankedTeams[1] || null;
  const thirdTeam = rankedTeams[2] || null;
  const remainingTeams = rankedTeams.slice(3);

  const userTeam = rankedTeams.find(
    (t) =>
      (user.teamId && t.id === user.teamId) ||
      t.ownerId === user.id ||
      t.members.some((m) => m.userId === user.id)
  );

  const myPendingTeamRequest = !userTeam
    ? tournamentTeamRequests.find((r) => r.ownerUid === user.id && r.status === 'pending') || null
    : null;

  const myLatestRejectedRequest =
    !userTeam && !myPendingTeamRequest
      ? tournamentTeamRequests.find((r) => r.ownerUid === user.id && r.status === 'rejected') || null
      : null;

  const isUserTeamManager = Boolean(
    userTeam && (userTeam.ownerId === user.id || userTeam.adminIds.includes(user.id))
  );

  const pendingRequestsCount = userTeam
    ? tournamentJoinRequests.filter(
        (r) => r.teamId === userTeam.id && r.status === 'pending'
      ).length
    : 0;

  const handleOpenTeam = (teamId: string) => {
    soundEngine.playClick();
    setSelectedTeamId(teamId);
  };

  const handleCreateTeamClick = () => {
    soundEngine.playClick();
    setIsCreateModalOpen(true);
  };

  const handleOpenJoinSearch = () => {
    soundEngine.playClick();
    setIsJoinSearchOpen(true);
  };

  return (
    <div
      className="min-h-screen text-[#F8FAFC] pb-28 max-w-md mx-auto relative select-none overflow-x-hidden"
      style={{
        background:
          'radial-gradient(circle at 50% 0%, #19357A 0%, #0C1B44 38%, #060E24 100%)',
      }}
    >
      {/* Subtle Ambient Gold Crown Glow */}
      <div className="pointer-events-none absolute top-0 inset-x-0 h-72 bg-gradient-to-b from-[#F5C451]/12 via-transparent to-transparent" />

      {/* Top Sticky Royal Header */}
      <div className="sticky top-0 z-30 bg-[#081330]/92 backdrop-blur-md px-3.5 py-2.5 flex items-center justify-between border-b border-[#F5C451]/25">
        <button
          type="button"
          onClick={navigateBack}
          className="w-9 h-9 rounded-full bg-[#132657] hover:bg-[#1B3475] border border-[#F5C451]/30 text-[#FDE68A] flex items-center justify-center transition active:scale-95"
          title="Back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="text-center">
          <div className="flex items-center justify-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-[#F5C451]" />
            <h2 className="text-xs font-black text-[#FFF7DC] uppercase tracking-[0.14em]">
              All-India Tournament
            </h2>
            {tournamentSeason?.isLive ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[8.5px] font-black text-emerald-300 uppercase">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                LIVE
              </span>
            ) : (
              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 text-[8.5px] font-black text-rose-300 uppercase">
                PAUSED
              </span>
            )}
          </div>
          <div className="flex items-center justify-center gap-1.5 text-[10px] text-[#93B4F5] font-semibold mt-0.5 tabular-nums">
            <span>Season {tournamentSeason?.seasonNumber || 4}</span>
            <span className="text-[#F5C451]">•</span>
            <Clock className="w-2.5 h-2.5 text-[#F5C451]" />
            <span>
              {timeLeft.days}d {String(timeLeft.hours).padStart(2, '0')}h{' '}
              {String(timeLeft.minutes).padStart(2, '0')}m{' '}
              {String(timeLeft.seconds).padStart(2, '0')}s
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setIsContributeModalOpen(true);
          }}
          className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-[#F5C451] to-[#D4941A] text-[#1C1202] text-[10px] font-black flex items-center gap-1 shadow-[0_0_16px_rgba(245,196,81,0.35)] hover:brightness-105 active:scale-95 transition"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Boost</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="px-3.5 pt-3 pb-2 relative z-10">
        <div className="flex bg-[#0A1638]/90 p-1 rounded-2xl border border-[#28458E]/60 shadow-inner overflow-x-auto scrollbar-none gap-1">
          {(
            [
              { id: 'teamRankings', label: 'Teams' },
              { id: 'playerRankings', label: 'Players' },
              { id: 'vipLeaderboard', label: 'VIP Elite' },
              { id: 'previousWinners', label: 'Winners' },
              { id: 'rules', label: 'Rules' },
            ] as { id: Tab; label: string }[]
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab(tab.id);
                }}
                className={`flex-1 py-2 px-2.5 text-[11px] font-black rounded-xl transition shrink-0 flex items-center justify-center gap-1 ${
                  active
                    ? 'bg-gradient-to-r from-[#F5C451] via-[#E8AF2A] to-[#C88812] text-[#1B1102] shadow-[0_4px_14px_rgba(245,196,81,0.3)]'
                    : 'text-[#A8C0F0] hover:text-white'
                }`}
              >
                {tab.id === 'vipLeaderboard' && (
                  <Crown
                    className={`w-3 h-3 ${active ? 'text-[#1B1102] fill-[#1B1102]' : 'text-[#F5C451]'}`}
                  />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* LIVE PERSONAL TOURNAMENT POINTS BANNER (Visible across Team & Player Rankings so solo gifters always see live score) */}
      {(activeTab === 'teamRankings' || activeTab === 'playerRankings') && (
        <div className="px-3.5 pb-2 relative z-10">
          <div className="rounded-2xl p-3 bg-gradient-to-r from-[#132963]/95 via-[#0F2052]/95 to-[#0B173D] border border-[#F5C451]/45 shadow-[0_6px_22px_rgba(2,8,26,0.45)]">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-10 h-10 rounded-full object-cover border-2 border-[#F5C451]/80 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black text-white truncate">
                      {user.name || 'Player'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#F5C451]/20 border border-[#F5C451]/45 text-[#FDE68A] text-[9px] font-black shrink-0 tabular-nums">
                      {myPlayerEntry ? `Rank #${myPlayerEntry.rank}` : 'Unranked'}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#9BB7EE] truncate mt-0.5">
                    {userTeam ? `Team: ${userTeam.name}` : 'Solo Contender'} •{' '}
                    {tournamentSeason?.diamondsPerPoint || 10} 💎 Gift = +1 Pt
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-[9px] font-bold uppercase tracking-wider text-[#93B4F5] block">
                  My Live Points
                </span>
                <span className="text-base font-black text-[#F5C451] font-mono tabular-nums">
                  {myLiveTournamentPoints.toLocaleString()} pts
                </span>
              </div>
            </div>

            {isMasterAdmin && (
              <div className="mt-2.5 pt-2 border-t border-[#243E80]/80 flex items-center justify-between gap-2">
                <span className="text-[9.5px] font-bold text-[#93B4F5]">
                  Master Admin Live Control:
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateTournamentLiveConfig({ isLive: !tournamentSeason?.isLive })
                    }
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition active:scale-95 ${
                      tournamentSeason?.isLive
                        ? 'bg-rose-500/20 border border-rose-400/50 text-rose-200 hover:bg-rose-500/30'
                        : 'bg-emerald-500 text-slate-950 hover:brightness-105'
                    }`}
                  >
                    {tournamentSeason?.isLive ? 'Pause Live' : 'Start Live Now'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateTournamentLiveConfig({ isLive: true, restartCountdown: true })
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#F5C451]/20 border border-[#F5C451]/50 text-[#FDE68A] text-[10px] font-black hover:bg-[#F5C451]/30 transition active:scale-95"
                  >
                    Reset 30d Timer
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: DIRECT TOURNAMENT & RANKING LAYOUT (PODIUM + MY TEAM + GLOBAL RANK 4+) */}
      {activeTab === 'teamRankings' && (
        <div className="px-3.5 pt-2 space-y-4 relative z-10">
          {/* 1. TOP PODIUM (2nd Left Silver, 1st Center Elevated Gold, 3rd Right Bronze) */}
          <div className="relative rounded-3xl border border-[#F5C451]/30 bg-gradient-to-b from-[#132963]/90 via-[#0C1C47]/95 to-[#081330] px-2.5 pt-5 pb-4 shadow-[0_14px_36px_rgba(2,8,26,0.65)] overflow-hidden">
            {/* Golden Top Beam */}
            <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-56 h-28 rounded-full bg-[#F5C451]/20 blur-2xl" />

            <div className="flex items-center justify-between px-1.5 mb-3">
              <div className="flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#F5C451] fill-[#F5C451]" />
                <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[#FDE68A]">
                  Season {tournamentSeason?.seasonNumber || 4} Top Podium
                </span>
              </div>
              <span className="text-[10px] font-bold text-[#93B4F5] tabular-nums">
                {rankedTeams.length} Teams Competing
              </span>
            </div>

            <div className="grid grid-cols-3 items-end gap-2 pt-2">
              {/* 2ND RANK — LEFT (SILVER) */}
              <div className="flex flex-col items-center">
                {secondTeam ? (
                  <button
                    type="button"
                    onClick={() => handleOpenTeam(secondTeam.id)}
                    className="w-full flex flex-col items-center group active:scale-[0.98] transition text-center"
                  >
                    <div className="relative w-[96px] h-[96px] flex items-center justify-center mb-1 shrink-0">
                      <TeamCircularDP
                        logo={secondTeam.logo}
                        name={secondTeam.name}
                        sizeClass="w-[50px] h-[50px]"
                        ringClass="border-transparent"
                      />
                      <img
                        src="/assets/tournament-frames/rank-2-frame.png"
                        alt="2nd Place Runner-Up Frame"
                        className="pointer-events-none select-none absolute inset-0 w-full h-full object-contain z-10 drop-shadow-[0_3px_10px_rgba(203,213,225,0.45)]"
                        draggable={false}
                      />
                    </div>

                    <span className="text-[11px] font-black text-white truncate max-w-full px-1">
                      {secondTeam.name}
                    </span>
                    <span className="text-[10px] font-extrabold text-[#CBD5E1] font-mono tabular-nums mt-0.5">
                      {(secondTeam.totalTournamentPoints || 0).toLocaleString()} pts
                    </span>

                    <div className="mt-1.5">
                      <TeamBadge rank={2} compact />
                    </div>

                    {/* Silver Pedestal Base */}
                    <div className="w-full h-11 mt-2 rounded-t-xl bg-gradient-to-b from-[#94A3B8]/35 via-[#475569]/25 to-[#0B1738] border-t-2 border-x border-[#CBD5E1]/60 flex items-center justify-center">
                      <span className="text-lg font-black text-[#E2E8F0]/90 tabular-nums">2</span>
                    </div>
                  </button>
                ) : (
                  <div className="w-full flex flex-col items-center opacity-50">
                    <div className="w-14 h-14 rounded-full border-2 border-dashed border-[#94A3B8]/50 bg-[#0D1E4D] flex items-center justify-center text-xs font-black text-[#94A3B8] mb-2">
                      #2
                    </div>
                    <span className="text-[10px] font-bold text-[#94A3B8]">Open Spot</span>
                    <div className="w-full h-11 mt-5 rounded-t-xl bg-[#112250]/60 border-t border-x border-[#94A3B8]/30 flex items-center justify-center">
                      <span className="text-base font-black text-[#94A3B8]">2</span>
                    </div>
                  </div>
                )}
              </div>

              {/* 1ST RANK — CENTER (LARGEST & ELEVATED, GOLD CROWN) */}
              <div className="flex flex-col items-center -mt-3">
                {firstTeam ? (
                  <button
                    type="button"
                    onClick={() => handleOpenTeam(firstTeam.id)}
                    className="w-full flex flex-col items-center group active:scale-[0.98] transition text-center"
                  >
                    <div className="relative w-[110px] h-[110px] flex items-center justify-center mb-1 shrink-0">
                      <TeamCircularDP
                        logo={firstTeam.logo}
                        name={firstTeam.name}
                        sizeClass="w-[58px] h-[58px]"
                        ringClass="border-transparent"
                      />
                      <img
                        src="/assets/tournament-frames/rank-1-frame.png"
                        alt="1st Place Champion Frame"
                        className="pointer-events-none select-none absolute inset-0 w-full h-full object-contain z-10 drop-shadow-[0_4px_14px_rgba(245,196,81,0.55)]"
                        draggable={false}
                      />
                    </div>

                    <span className="text-xs font-black text-[#FFF7DC] truncate max-w-full px-0.5 mt-1">
                      {firstTeam.name}
                    </span>
                    <span className="text-[11px] font-black text-[#F5C451] font-mono tabular-nums mt-0.5">
                      {(firstTeam.totalTournamentPoints || 0).toLocaleString()} pts
                    </span>

                    <div className="mt-1.5">
                      <TeamBadge rank={1} compact />
                    </div>

                    {/* Gold Champion Pedestal Base */}
                    <div className="w-full h-16 mt-2 rounded-t-xl bg-gradient-to-b from-[#F5C451]/40 via-[#C8840E]/25 to-[#0B1738] border-t-2 border-x border-[#F5C451]/80 flex flex-col items-center justify-center shadow-[inset_0_2px_14px_rgba(245,196,81,0.28)]">
                      <span className="text-2xl font-black text-[#FFE69A] leading-none tabular-nums">
                        1
                      </span>
                      <span className="text-[8px] font-black uppercase tracking-widest text-[#F5C451] mt-0.5">
                        Champion
                      </span>
                    </div>
                  </button>
                ) : (
                  <div className="w-full flex flex-col items-center opacity-60">
                    <Crown className="w-5 h-5 text-[#F5C451] mb-1" />
                    <div className="w-[70px] h-[70px] rounded-full border-2 border-dashed border-[#F5C451]/60 bg-[#0D1E4D] flex items-center justify-center text-xs font-black text-[#F5C451] mb-2">
                      #1
                    </div>
                    <span className="text-[10px] font-bold text-[#FDE68A]">Claim #1</span>
                    <div className="w-full h-16 mt-5 rounded-t-xl bg-[#142960]/70 border-t-2 border-x border-[#F5C451]/40 flex items-center justify-center">
                      <span className="text-xl font-black text-[#F5C451]">1</span>
                    </div>
                  </div>
                )}
              </div>

              {/* 3RD RANK — RIGHT (BRONZE) */}
              <div className="flex flex-col items-center">
                {thirdTeam ? (
                  <button
                    type="button"
                    onClick={() => handleOpenTeam(thirdTeam.id)}
                    className="w-full flex flex-col items-center group active:scale-[0.98] transition text-center"
                  >
                    <div className="relative w-[96px] h-[96px] flex items-center justify-center mb-1 shrink-0">
                      <TeamCircularDP
                        logo={thirdTeam.logo}
                        name={thirdTeam.name}
                        sizeClass="w-[50px] h-[50px]"
                        ringClass="border-transparent"
                      />
                      <img
                        src="/assets/tournament-frames/rank-3-frame.png"
                        alt="3rd Place Bronze Frame"
                        className="pointer-events-none select-none absolute inset-0 w-full h-full object-contain z-10 drop-shadow-[0_3px_10px_rgba(200,119,59,0.45)]"
                        draggable={false}
                      />
                    </div>

                    <span className="text-[11px] font-black text-white truncate max-w-full px-1">
                      {thirdTeam.name}
                    </span>
                    <span className="text-[10px] font-extrabold text-[#F7C59F] font-mono tabular-nums mt-0.5">
                      {(thirdTeam.totalTournamentPoints || 0).toLocaleString()} pts
                    </span>

                    <div className="mt-1.5">
                      <TeamBadge rank={3} compact />
                    </div>

                    {/* Bronze Pedestal Base */}
                    <div className="w-full h-9 mt-2 rounded-t-xl bg-gradient-to-b from-[#C8773B]/35 via-[#7C3A12]/25 to-[#0B1738] border-t-2 border-x border-[#E7A36C]/60 flex items-center justify-center">
                      <span className="text-lg font-black text-[#F7C59F]/90 tabular-nums">3</span>
                    </div>
                  </button>
                ) : (
                  <div className="w-full flex flex-col items-center opacity-50">
                    <div className="w-14 h-14 rounded-full border-2 border-dashed border-[#C8773B]/50 bg-[#0D1E4D] flex items-center justify-center text-xs font-black text-[#E7A36C] mb-2">
                      #3
                    </div>
                    <span className="text-[10px] font-bold text-[#E7A36C]">Open Spot</span>
                    <div className="w-full h-9 mt-5 rounded-t-xl bg-[#112250]/60 border-t border-x border-[#C8773B]/30 flex items-center justify-center">
                      <span className="text-base font-black text-[#E7A36C]">3</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 2. "MY TEAM" CARD BELOW THE PODIUM */}
          <div>
            <div className="flex items-center justify-between px-1 mb-1.5">
              <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[#F5C451]">
                My Team
              </span>
              {userTeam && (
                <span className="text-[10px] font-semibold text-[#93B4F5]">
                  Tap for My Team Details
                </span>
              )}
            </div>

            {userTeam ? (
              <button
                type="button"
                onClick={() => handleOpenTeam(userTeam.id)}
                className="w-full text-left rounded-2xl p-3.5 bg-gradient-to-r from-[#142B68] via-[#102254] to-[#0D1A42] border-2 border-[#F5C451]/70 shadow-[0_8px_24px_rgba(245,196,81,0.16)] hover:border-[#FFE082] active:scale-[0.99] transition relative overflow-hidden"
              >
                <div className="flex items-center gap-3">
                  {/* Rank Number */}
                  <div className="min-w-[38px] text-center shrink-0">
                    <span className="text-base font-black text-[#F5C451] font-mono tabular-nums">
                      #{userTeam.teamRank}
                    </span>
                  </div>

                  {/* Circular Team DP */}
                  <TeamCircularDP
                    logo={userTeam.logo}
                    name={userTeam.name}
                    sizeClass="w-12 h-12"
                    ringClass="border-[#F5C451]"
                  />

                  {/* Team Name + Points */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-black text-white truncate">
                        {userTeam.name}
                      </span>
                      {isUserTeamManager && pendingRequestsCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[9px] font-black shrink-0 tabular-nums">
                          {pendingRequestsCount} Req
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px] font-bold">
                      <span className="text-[#F5C451] font-mono tabular-nums">
                        {(userTeam.totalTournamentPoints || 0).toLocaleString()} pts
                      </span>
                      <span className="text-[#5C7CC2]">•</span>
                      <span className="text-[#B7CEFA] inline-flex items-center gap-1 tabular-nums">
                        <Users className="w-3 h-3" />
                        {userTeam.members.length}
                      </span>
                    </div>
                  </div>

                  {/* Team Badge on the far right */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <TeamBadge rank={userTeam.teamRank} compact />
                    <ChevronRight className="w-4 h-4 text-[#F5C451]" />
                  </div>
                </div>
              </button>
            ) : myPendingTeamRequest ? (
              <div className="rounded-2xl p-3.5 bg-gradient-to-r from-[#142B68] via-[#102254] to-[#0D1A42] border-2 border-[#F5C451]/65 shadow-[0_8px_24px_rgba(245,196,81,0.14)]">
                <div className="flex items-center gap-3">
                  <TeamCircularDP
                    logo={myPendingTeamRequest.teamAvatar}
                    name={myPendingTeamRequest.teamName}
                    sizeClass="w-12 h-12"
                    ringClass="border-[#F5C451]"
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-black text-white truncate">
                        {myPendingTeamRequest.teamName}
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-[#9BB7EE] mt-0.5 truncate">
                      {myPendingTeamRequest.state} • Awaiting Master Admin review
                    </div>
                  </div>

                  <span className="px-2.5 py-1 rounded-xl bg-[#241E0D] border border-[#F5C451]/60 text-[#F5C451] text-[10px] font-black inline-flex items-center gap-1 shrink-0">
                    <Clock className="w-3 h-3 animate-pulse" />
                    <span>Pending Chatzo Approval</span>
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl p-3.5 bg-gradient-to-r from-[#12255B] to-[#0B173B] border border-[#F5C451]/45 shadow-[0_8px_24px_rgba(4,10,30,0.5)]">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-[#193378] border-2 border-[#F5C451]/50 flex items-center justify-center shrink-0">
                      <Shield className="w-5 h-5 text-[#F5C451]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-white">You are not in a team yet</p>
                      <p className="text-[10.5px] text-[#9BB7EE] truncate">
                        {myLatestRejectedRequest
                          ? `Last request ("${myLatestRejectedRequest.teamName}") rejected${
                              myLatestRejectedRequest.rejectionReason
                                ? `: ${myLatestRejectedRequest.rejectionReason}`
                                : ''
                            }. You can try again.`
                          : 'Create your own team or join an active team to compete.'}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCreateTeamClick}
                    className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#F5C451] to-[#D4941A] text-[#1C1202] text-xs font-black flex items-center justify-center gap-1.5 shadow-md hover:brightness-105 active:scale-95 transition"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Create Team</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenJoinSearch}
                    className="py-2.5 px-3 rounded-xl bg-[#1A3478] hover:bg-[#234396] border border-[#4D77D8]/60 text-white text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition"
                  >
                    <UserPlus className="w-4 h-4 text-[#F5C451]" />
                    <span>Join Team</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 3. GLOBAL TEAM LIST STARTING FROM RANK 4 DOWNWARDS */}
          <div ref={globalListRef} className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[#93B4F5]">
                Global Rankings (Rank #4+)
              </span>
              <span className="text-[10px] font-semibold text-[#6F90D4] tabular-nums">
                {remainingTeams.length} Team{remainingTeams.length === 1 ? '' : 's'}
              </span>
            </div>

            {remainingTeams.length > 0 ? (
              <div className="space-y-2">
                {remainingTeams.map((team) => {
                  const isMyTeam = userTeam?.id === team.id;
                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => handleOpenTeam(team.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-2xl border transition active:scale-[0.99] flex items-center gap-3 ${
                        isMyTeam
                          ? 'bg-[#162F70]/95 border-[#F5C451]/75 shadow-[0_4px_16px_rgba(245,196,81,0.15)]'
                          : 'bg-[#0D1C46]/90 border-[#243E80]/70 hover:border-[#F5C451]/45'
                      }`}
                    >
                      {/* Strictly Left to Right: [Rank Number] -> [Circular Team DP] -> [Team Name + points] -> [Team Badge on far right] */}
                      <div className="w-9 text-center shrink-0">
                        <span className="text-sm font-black text-[#C5D8FF] font-mono tabular-nums">
                          #{team.teamRank}
                        </span>
                      </div>

                      <TeamCircularDP
                        logo={team.logo}
                        name={team.name}
                        sizeClass="w-11 h-11"
                        ringClass={isMyTeam ? 'border-[#F5C451]' : 'border-[#3B62B8]/80'}
                      />

                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-black text-white truncate">
                          {team.name}
                        </div>
                        <div className="text-[11px] font-extrabold text-[#F5C451] font-mono tabular-nums mt-0.5">
                          {(team.totalTournamentPoints || 0).toLocaleString()} pts
                        </div>
                      </div>

                      <div className="shrink-0">
                        <TeamBadge rank={team.teamRank} compact />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl p-5 bg-[#0C1B44]/75 border border-[#233B7A]/60 text-center space-y-2">
                <p className="text-xs font-bold text-[#B8CEFA]">
                  {rankedTeams.length === 0
                    ? 'No tournament teams registered yet.'
                    : 'All active teams are currently on the Top 3 Podium!'}
                </p>
                {!userTeam && (
                  <button
                    type="button"
                    onClick={handleCreateTeamClick}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#F5C451] to-[#D4941A] text-[#1C1202] text-xs font-black shadow active:scale-95 transition"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Create New Team</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PLAYER RANKINGS */}
      {activeTab === 'playerRankings' && (
        <div className="px-3.5 pt-2 space-y-2.5 relative z-10">
          <div className="flex items-center justify-between text-[11px] text-[#93B4F5] font-bold px-1">
            <span>Live Players ({tournamentPlayerRankings.length})</span>
            <span>Tournament Points</span>
          </div>

          {tournamentPlayerRankings.length === 0 ? (
            <div className="rounded-2xl p-6 bg-[#0C1B44]/80 border border-[#243E80] text-center space-y-2">
              <Trophy className="w-8 h-8 text-[#F5C451] mx-auto" />
              <p className="text-xs font-black text-white">No Live Player Points Yet</p>
              <p className="text-[11px] text-[#9BB7EE] leading-relaxed">
                Send any diamond gift inside a live voice chatroom (
                {tournamentSeason?.diamondsPerPoint || 10} 💎 = +1 pt) or tap Boost to claim #1 right
                now!
              </p>
            </div>
          ) : (
            tournamentPlayerRankings.map((player, idx) => {
              const isSelf = player.userId === user.id;
              return (
                <div
                  key={player.userId}
                  className={`p-3 rounded-2xl border transition-all ${
                    idx === 0
                      ? 'bg-[#19306E] border-[#F5C451]/75'
                      : idx === 1
                      ? 'bg-[#132559] border-[#CBD5E1]/50'
                      : idx === 2
                      ? 'bg-[#132559] border-[#E7A36C]/50'
                      : 'bg-[#0D1C46]/90 border-[#243E80]/70'
                  } ${isSelf ? 'ring-2 ring-[#F5C451]/70' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 tabular-nums ${
                          player.rank === 1
                            ? 'bg-[#F5C451] text-[#1C1202]'
                            : player.rank === 2
                            ? 'bg-[#CBD5E1] text-[#0F172A]'
                            : player.rank === 3
                            ? 'bg-[#C8773B] text-white'
                            : 'bg-[#172B60] text-[#B8CEFA] border border-[#32519E]'
                        }`}
                      >
                        #{player.rank}
                      </div>

                      <img
                        src={player.avatar}
                        alt={player.name}
                        className="w-10 h-10 rounded-full object-cover border-2 border-[#F5C451]/45 shrink-0"
                      />

                      <div className="min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <span className="text-xs font-black text-white truncate">
                            {player.name}
                          </span>
                          {isSelf && (
                            <span className="px-1.5 py-0.5 rounded bg-[#F5C451] text-[#1C1202] text-[8px] font-black shrink-0">
                              YOU
                            </span>
                          )}
                        </div>

                        <div className="flex items-center space-x-1.5 mt-0.5 text-[9.5px]">
                          <span className="px-1.5 py-0.5 rounded bg-[#183173] text-[#93C5FD] border border-[#3B62B8]/60 font-bold">
                            Lv {player.chatzoLevel}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#2A220A] text-[#FDE68A] border border-[#F5C451]/45 font-bold">
                            VIP {player.vipLevel}
                          </span>
                          <span className="text-[#9BB7EE] truncate">
                            {player.teamName || 'Solo Contender'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-black text-[#F5C451] font-mono tabular-nums block">
                        {player.tournamentPoints.toLocaleString()}
                      </span>
                      <div className="flex items-center justify-end space-x-1 text-[9px]">
                        {player.rankChange === 'up' && (
                          <span className="text-emerald-400 flex items-center font-bold">
                            <TrendingUp className="w-2.5 h-2.5 mr-0.5" /> +1
                          </span>
                        )}
                        {player.rankChange === 'down' && (
                          <span className="text-rose-400 flex items-center font-bold">
                            <TrendingDown className="w-2.5 h-2.5 mr-0.5" /> -1
                          </span>
                        )}
                        {player.rankChange === 'same' && (
                          <span className="text-[#93B4F5] flex items-center font-bold">
                            <Minus className="w-2.5 h-2.5 mr-0.5" /> 0
                          </span>
                        )}
                        {player.rankChange === 'new' && (
                          <span className="text-[#F5C451] font-bold">NEW</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: VIP HIGH-ROLLER LEADERBOARD */}
      {activeTab === 'vipLeaderboard' && (
        <div className="px-3.5 pt-2 relative z-10">
          <VipLeaderboard onOpenContributeModal={() => setIsContributeModalOpen(true)} />
        </div>
      )}

      {/* TAB 4: PREVIOUS WINNERS */}
      {activeTab === 'previousWinners' && (
        <div className="px-3.5 pt-2 space-y-3 relative z-10">
          {previousTournamentWinners.map((winner) => (
            <div
              key={winner.season}
              className="p-4 rounded-3xl bg-[#0D1C46]/95 border border-[#F5C451]/30 space-y-3 shadow-lg"
            >
              <div className="flex items-center justify-between border-b border-[#243E80] pb-2">
                <span className="text-xs font-black text-[#F5C451] uppercase tracking-wider">
                  {winner.season}
                </span>
                <span className="text-[10px] text-[#93B4F5] font-mono">{winner.date}</span>
              </div>

              <div className="flex items-center space-x-3 bg-[#152B66] p-2.5 rounded-2xl border border-[#F5C451]/45">
                <TeamCircularDP
                  logo={winner.championTeam.logo}
                  name={winner.championTeam.name}
                  sizeClass="w-11 h-11"
                  ringClass="border-[#F5C451]"
                />
                <div className="min-w-0">
                  <span className="text-[9px] text-[#F5C451] font-bold uppercase flex items-center gap-1">
                    <Crown className="w-3 h-3 text-[#F5C451] fill-[#F5C451]" />
                    <span>Champion State Team</span>
                  </span>
                  <span className="text-sm font-black text-white truncate block">
                    {winner.championTeam.name}
                  </span>
                  <span className="text-[10px] text-[#B8CEFA] block">
                    {winner.championTeam.state} • {winner.championTeam.points.toLocaleString()} pts
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-2xl bg-[#0A1536] border border-[#243E80]">
                  <span className="text-[9px] text-[#93B4F5] font-bold block">MVP Contributor</span>
                  <span className="text-xs font-black text-white block truncate">
                    {winner.mvpPlayer.name}
                  </span>
                  <span className="text-[9px] text-[#F5C451] font-bold font-mono tabular-nums">
                    {winner.mvpPlayer.points.toLocaleString()} pts
                  </span>
                </div>

                <div className="p-2.5 rounded-2xl bg-[#0A1536] border border-[#243E80]">
                  <span className="text-[9px] text-[#93B4F5] font-bold block">Runner-up</span>
                  <span className="text-xs font-bold text-white block truncate">
                    {winner.runnerUpTeam.name}
                  </span>
                  <span className="text-[9px] text-[#CBD5E1] tabular-nums">
                    {winner.runnerUpTeam.points.toLocaleString()} pts
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: RULES */}
      {activeTab === 'rules' && (
        <div className="px-3.5 pt-2 space-y-3 relative z-10">
          <div className="p-4 rounded-3xl bg-[#152B66] border border-[#F5C451]/45 space-y-2">
            <div className="flex items-center space-x-2 text-[#F5C451] font-black text-xs uppercase tracking-wider">
              <Shield className="w-4 h-4 text-[#F5C451]" />
              <span>Tournament Rules &amp; Roles</span>
            </div>
            <p className="text-[11px] text-[#DCE8FF] leading-relaxed">
              Build your team, compete for the Top 3 Podium, and earn Season 4 Champion badges.
            </p>
          </div>

          <div className="p-4 rounded-3xl bg-[#0D1C46]/95 border border-[#243E80] space-y-3 text-xs leading-relaxed text-[#DCE8FF]">
            <h4 className="font-black text-xs uppercase tracking-wider text-[#F5C451]">
              1. Progression Boundaries
            </h4>
            <div className="space-y-2 text-[11px]">
              <div className="p-2.5 rounded-2xl bg-[#13265A] border border-[#32519E]">
                <strong className="text-[#93C5FD] block mb-0.5">CHATZO LEVEL</strong>
                Account level earned through room activity, chat, and tasks.
              </div>
              <div className="p-2.5 rounded-2xl bg-[#241E0D] border border-[#F5C451]/40">
                <strong className="text-[#F5C451] block mb-0.5">VIP LEVEL</strong>
                Earned exclusively via diamond recharges. Gifting never increases VIP level.
              </div>
              <div className="p-2.5 rounded-2xl bg-[#13265A] border border-[#32519E]">
                <strong className="text-[#E0E7FF] block mb-0.5">TOURNAMENT POINTS</strong>
                Season points earned via tournament contributions. Determines team podium ranks.
              </div>
            </div>

            <h4 className="font-black text-xs uppercase tracking-wider text-[#F5C451] pt-2 border-t border-[#243E80]">
              2. Team Hierarchy
            </h4>
            <ul className="space-y-1.5 list-disc pl-4 text-[11px] text-[#DCE8FF]">
              <li>
                <strong className="text-[#F5C451]">Leader:</strong> Full team settings control, appoint/demote Co-Leaders, manage requests, and remove members.
              </li>
              <li>
                <strong className="text-[#93C5FD]">Co-Leader:</strong> Edit team settings, review join requests, and remove regular members.
              </li>
              <li>
                <strong className="text-white">Member:</strong> Contribute points and represent your team on the global leaderboard.
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* MODALS */}
      <CreateTeamModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      <JoinTeamSearchModal
        isOpen={isJoinSearchOpen}
        onClose={() => setIsJoinSearchOpen(false)}
        onSelectTeam={(teamId) => setSelectedTeamId(teamId)}
      />

      <TeamDetailModal
        isOpen={selectedTeamId !== null}
        teamId={selectedTeamId}
        onClose={() => setSelectedTeamId(null)}
        onOpenContribute={() => setIsContributeModalOpen(true)}
      />

      <TournamentContributeModal
        isOpen={isContributeModalOpen}
        onClose={() => setIsContributeModalOpen(false)}
      />
    </div>
  );
};
