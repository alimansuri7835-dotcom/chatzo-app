import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { TeamBadge, TeamCircularDP } from './TeamBadge';
import {
  X,
  Search,
  Users,
  UserPlus,
  Clock,
  Lock,
  Shield,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

const MAX_TEAM_MEMBERS = 50;

interface JoinTeamSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTeam: (teamId: string) => void;
}

export const JoinTeamSearchModal: React.FC<JoinTeamSearchModalProps> = ({
  isOpen,
  onClose,
  onSelectTeam,
}) => {
  const {
    user,
    tournamentTeams,
    tournamentJoinRequests,
    sendTournamentJoinRequest,
    cancelTournamentJoinRequest,
  } = useApp();

  const [queryText, setQueryText] = useState('');

  const rankedTeams = useMemo(() => {
    return [...tournamentTeams]
      .sort((a, b) => {
        const ptsDiff = (b.totalTournamentPoints || 0) - (a.totalTournamentPoints || 0);
        if (ptsDiff !== 0) return ptsDiff;
        return (a.teamRank || 9999) - (b.teamRank || 9999);
      })
      .map((t, idx) => ({ ...t, teamRank: idx + 1 }));
  }, [tournamentTeams]);

  const filteredTeams = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return rankedTeams;
    return rankedTeams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        (t.state || '').toLowerCase().includes(q)
    );
  }, [rankedTeams, queryText]);

  if (!isOpen) return null;

  const userActiveTeam = rankedTeams.find(
    (t) =>
      (user.teamId && t.id === user.teamId) ||
      t.ownerId === user.id ||
      t.members.some((m) => m.userId === user.id)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3.5 bg-[#020714]/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl overflow-hidden border border-[#F5C451]/45 shadow-[0_24px_60px_rgba(2,8,26,0.85)] flex flex-col max-h-[86vh] text-[#F8FAFC]"
        style={{
          background: 'linear-gradient(180deg, #102458 0%, #0A1638 45%, #060E24 100%)',
        }}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#F5C451]/25 bg-[#081330]/95 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#162D6B] border border-[#F5C451]/45 flex items-center justify-center">
              <UserPlus className="w-4 h-4 text-[#F5C451]" />
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-[0.14em] text-[#FFF7DC]">
                Join a Team
              </h3>
              <span className="text-[10px] font-semibold text-[#93B4F5] block">
                Search by Team Name or Team ID
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#152B66] hover:bg-[#1E3B8A] border border-[#3B62B8]/50 text-[#CBD5E1] hover:text-white flex items-center justify-center transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input */}
        <div className="p-3.5 border-b border-[#243E80]/70 bg-[#0A1638]/90 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[#93B4F5] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search team name or paste Team ID..."
              className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-[#060E24] border border-[#32519E] text-xs text-white placeholder-[#7A9AD6] font-semibold focus:outline-none focus:border-[#F5C451]"
            />
            {queryText && (
              <button
                type="button"
                onClick={() => setQueryText('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#93B4F5] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Team List */}
        <div className="overflow-y-auto p-3.5 space-y-2.5 flex-1">
          {filteredTeams.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[#0D1D4A] border border-[#28458E] flex items-center justify-center mx-auto">
                <Shield className="w-6 h-6 text-[#F5C451]" />
              </div>
              <p className="text-xs font-black text-white">No Matching Teams</p>
              <p className="text-[11px] text-[#93B4F5] max-w-xs mx-auto">
                {queryText
                  ? 'Check the Team Name or Team ID and try again.'
                  : 'No tournament teams exist yet.'}
              </p>
            </div>
          ) : (
            filteredTeams.map((team) => {
              const isFull = team.members.length >= MAX_TEAM_MEMBERS;
              const isInviteOnly = team.joinPermission === 'Invite Only';
              const hasPending = tournamentJoinRequests.some(
                (r) => r.teamId === team.id && r.userId === user.id && r.status === 'pending'
              );
              const isAlreadyInThisTeam = userActiveTeam?.id === team.id;

              return (
                <div
                  key={team.id}
                  className="p-3 rounded-2xl bg-[#0D1C46]/95 border border-[#243E80]/80 hover:border-[#F5C451]/45 transition space-y-2.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onClose();
                      onSelectTeam(team.id);
                    }}
                    className="w-full text-left flex items-center gap-3"
                  >
                    <div className="w-8 text-center shrink-0">
                      <span className="text-xs font-black text-[#F5C451] font-mono tabular-nums">
                        #{team.teamRank}
                      </span>
                    </div>

                    <TeamCircularDP
                      logo={team.logo}
                      name={team.name}
                      sizeClass="w-11 h-11"
                      ringClass="border-[#3B62B8]"
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-white truncate">
                          {team.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] font-bold">
                        <span className="text-[#F5C451] font-mono tabular-nums">
                          {(team.totalTournamentPoints || 0).toLocaleString()} pts
                        </span>
                        <span className="text-[#4B6CB8]">•</span>
                        <span className="text-[#B8CEFA] inline-flex items-center gap-1 tabular-nums">
                          <Users className="w-3 h-3" />
                          {team.members.length}/{MAX_TEAM_MEMBERS}
                        </span>
                      </div>
                      <span className="text-[9.5px] font-mono text-[#7A9AD6] truncate block mt-0.5">
                        ID: {team.id}
                      </span>
                    </div>

                    <TeamBadge rank={team.teamRank} compact />
                  </button>

                  {/* Action Row */}
                  <div className="flex items-center gap-2 pt-2 border-t border-[#1D3570]/80">
                    {isAlreadyInThisTeam ? (
                      <div className="flex-1 py-1.5 rounded-xl bg-[#162F70] text-[#FDE68A] text-[10.5px] font-black text-center">
                        Your Team
                      </div>
                    ) : userActiveTeam ? (
                      <div className="flex-1 py-1.5 rounded-xl bg-[#0A1638] border border-[#243E80] text-[#93B4F5] text-[10px] font-bold text-center">
                        Leave your current team first
                      </div>
                    ) : hasPending ? (
                      <>
                        <div className="flex-1 py-1.5 px-2.5 rounded-xl bg-[#241E0D] border border-[#F5C451]/50 text-[#FDE68A] text-[10.5px] font-black flex items-center justify-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#F5C451]" />
                          <span>Request Pending</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            cancelTournamentJoinRequest(team.id);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-[10.5px] font-black transition active:scale-95"
                        >
                          Cancel
                        </button>
                      </>
                    ) : isFull ? (
                      <div className="flex-1 py-1.5 rounded-xl bg-[#0A1638] border border-[#243E80] text-[#93B4F5] text-[10.5px] font-bold text-center">
                        Team Full ({MAX_TEAM_MEMBERS}/{MAX_TEAM_MEMBERS})
                      </div>
                    ) : isInviteOnly ? (
                      <div className="flex-1 py-1.5 rounded-xl bg-[#0A1638] border border-[#243E80] text-[#93B4F5] text-[10.5px] font-bold flex items-center justify-center gap-1">
                        <Lock className="w-3 h-3 text-[#F5C451]" />
                        <span>Invite Only</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          sendTournamentJoinRequest(team.id);
                        }}
                        className="flex-1 py-2 rounded-xl bg-gradient-to-r from-[#F5C451] to-[#D4941A] text-[#1C1202] text-[11px] font-black flex items-center justify-center gap-1.5 shadow hover:brightness-105 active:scale-[0.99] transition"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Request to Join</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
