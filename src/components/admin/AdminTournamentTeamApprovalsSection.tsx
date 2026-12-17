import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { User } from '../../types';
import { TeamCircularDP } from '../tournament/TeamBadge';
import {
  Trophy,
  Check,
  X,
  Clock,
  MapPin,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

interface AdminTournamentTeamApprovalsSectionProps {
  currentUser: User;
}

function formatSubmittedTime(iso?: string, ms?: number): string {
  const ts = ms || (iso ? Date.parse(iso) : 0);
  if (!ts || Number.isNaN(ts)) return iso || 'Just now';
  return new Date(ts).toLocaleString([], {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AdminTournamentTeamApprovalsSection: React.FC<
  AdminTournamentTeamApprovalsSectionProps
> = ({ currentUser }) => {
  const {
    tournamentTeamRequests,
    approveTournamentTeamRequest,
    rejectTournamentTeamRequest,
  } = useApp();

  const [filterStatus, setFilterStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);

  const isMasterAdmin =
    currentUser?.uniqueId === '78350001' ||
    currentUser?.email?.toLowerCase().trim() === 'alimansuri7835@gmail.com';

  if (!isMasterAdmin) {
    return (
      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>Restricted to Master Admin ID 78350001 only.</span>
      </div>
    );
  }

  const pendingCount = tournamentTeamRequests.filter((r) => r.status === 'pending').length;
  const approvedCount = tournamentTeamRequests.filter((r) => r.status === 'approved').length;
  const rejectedCount = tournamentTeamRequests.filter((r) => r.status === 'rejected').length;

  const visibleRequests = tournamentTeamRequests.filter((r) => r.status === filterStatus);

  const handleApprove = async (reqId: string) => {
    soundEngine.playSuccess();
    setProcessingId(reqId);
    await approveTournamentTeamRequest(reqId);
    setProcessingId(null);
  };

  const handleReject = async (reqId: string) => {
    soundEngine.playClick();
    setProcessingId(reqId);
    await rejectTournamentTeamRequest(reqId, rejectionReasons[reqId] || '');
    setRejectionReasons((prev) => {
      const next = { ...prev };
      delete next[reqId];
      return next;
    });
    setProcessingId(null);
  };

  return (
    <div className="space-y-3.5 animate-in fade-in duration-150">
      {/* Header Banner */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-[#0B193E] via-[#132963] to-[#0D1E4C] border border-[#F5C451]/45 text-white shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#F5C451]/20 border border-[#F5C451]/50 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-[#F5C451]" />
            </div>
            <div>
              <h3 className="text-sm font-black tracking-wide text-[#FFF7DC]">
                Tournament Team Approvals
              </h3>
              <p className="text-[11px] text-[#9BB7EE]">
                Master Admin Console (ID: 78350001) • Review &amp; activate new teams
              </p>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-xl bg-[#F5C451] text-[#1C1202] text-xs font-black tabular-nums shrink-0">
            {pendingCount} Pending
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-3 gap-1.5 bg-white p-1 rounded-2xl border border-[#E2E8F0] shadow-xs">
        {(
          [
            { id: 'pending', label: `Pending (${pendingCount})` },
            { id: 'approved', label: `Approved (${approvedCount})` },
            { id: 'rejected', label: `Rejected (${rejectedCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setFilterStatus(tab.id);
            }}
            className={`py-2 px-2 rounded-xl text-[11px] font-black transition tabular-nums ${
              filterStatus === tab.id
                ? 'bg-[#0F2152] text-[#F5C451] shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Request Cards */}
      {visibleRequests.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white border border-[#E2E8F0] text-center space-y-2">
          <Clock className="w-7 h-7 text-[#94A3B8] mx-auto" />
          <p className="text-sm font-black text-[#0F172A]">
            No {filterStatus} team requests
          </p>
          <p className="text-xs text-[#64748B]">
            {filterStatus === 'pending'
              ? 'New tournament teams submitted by users will appear here in real time.'
              : `No ${filterStatus} team records yet.`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleRequests.map((req) => {
            const isBusy = processingId === req.id;
            return (
              <div
                key={req.id}
                className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_16px_rgba(15,23,42,0.05)] space-y-3"
              >
                <div className="flex items-start gap-3">
                  <TeamCircularDP
                    logo={req.teamAvatar}
                    name={req.teamName}
                    sizeClass="w-13 h-13"
                    ringClass="border-[#F5C451]"
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-black text-[#0F172A] truncate">
                        {req.teamName}
                      </h4>
                      {req.status === 'pending' ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black shrink-0">
                          Pending
                        </span>
                      ) : req.status === 'approved' ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black inline-flex items-center gap-1 shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Approved</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-black inline-flex items-center gap-1 shrink-0">
                          <XCircle className="w-3 h-3" />
                          <span>Rejected</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-1 text-xs text-[#475569] flex-wrap">
                      <span className="inline-flex items-center gap-1 font-bold text-[#1E3A8A]">
                        <MapPin className="w-3 h-3 text-[#D97706]" />
                        <span>{req.state}</span>
                      </span>
                      <span className="text-[#CBD5E1]">•</span>
                      <span className="font-semibold text-[#0F172A] truncate">
                        Owner: {req.ownerName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] font-bold text-[#334155] tabular-nums">
                        ID: {req.ownerId}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[10.5px] text-[#64748B] mt-1">
                      <Clock className="w-3 h-3" />
                      <span>Submitted {formatSubmittedTime(req.createdAt, req.createdAtMs)}</span>
                    </div>

                    {req.approvedTeamId && (
                      <div className="text-[10.5px] font-mono font-bold text-emerald-700 mt-1">
                        Team ID: {req.approvedTeamId}
                      </div>
                    )}

                    {req.rejectionReason && (
                      <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1 mt-1.5">
                        Reason: {req.rejectionReason}
                      </div>
                    )}
                  </div>
                </div>

                {req.status === 'pending' && (
                  <div className="space-y-2 pt-2.5 border-t border-[#E2E8F0]">
                    <input
                      type="text"
                      maxLength={200}
                      value={rejectionReasons[req.id] || ''}
                      onChange={(e) =>
                        setRejectionReasons((prev) => ({
                          ...prev,
                          [req.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional rejection reason (only used if rejecting)..."
                      className="w-full px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#6366F1]"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleApprove(req.id)}
                        className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.99] transition disabled:opacity-60"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        )}
                        <span>Approve</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReject(req.id)}
                        className="py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-black text-xs flex items-center justify-center gap-1.5 active:scale-[0.99] transition disabled:opacity-60"
                      >
                        <X className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
