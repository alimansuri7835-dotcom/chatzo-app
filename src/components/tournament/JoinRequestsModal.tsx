import React from 'react';
import { useApp } from '../../context/AppContext';
import { TournamentTeam, TournamentJoinRequest } from '../../types';
import { X, Check, Trash2, UserCheck, ShieldAlert, Clock, AlertCircle } from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

interface JoinRequestsModalProps {
  isOpen: boolean;
  onClose: () => void;
  team: TournamentTeam;
}

export const JoinRequestsModal: React.FC<JoinRequestsModalProps> = ({
  isOpen,
  onClose,
  team,
}) => {
  const { user, tournamentJoinRequests, acceptJoinRequest, rejectJoinRequest } = useApp();

  if (!isOpen) return null;

  const isOwner = team.ownerId === user.id;
  const isAdmin = team.adminIds.includes(user.id);
  const canManageRequests = isOwner || isAdmin;

  // Filter requests for this specific team with 'pending' status
  const pendingRequests = tournamentJoinRequests.filter(
    (req) => req.teamId === team.id && req.status === 'pending'
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white border border-[#E2E8F0] rounded-3xl w-full max-w-md overflow-hidden shadow-[0_20px_50px_rgba(15,23,42,0.14)] relative">
        {/* Modal Header */}
        <div
          className="p-4.5 border-b border-[#E2E8F0] flex items-center justify-between relative z-10"
          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)' }}
        >
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
              <UserCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-black text-[#0F172A]">Join Requests</h3>
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-bold">
                  {pendingRequests.length} Pending
                </span>
              </div>
              <p className="text-[11px] text-[#64748B] font-medium">
                {team.name} • {isOwner ? 'Owner' : isAdmin ? 'Admin' : 'Member'} View
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white hover:bg-[#F1F5F9] text-[#64748B] hover:text-[#0F172A] border border-[#E2E8F0] transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-5 max-h-[70vh] overflow-y-auto space-y-3 relative z-10 bg-[#F8FAFC]">
          {!canManageRequests && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center space-x-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Only Team Owner and Admins have permission to accept or reject join requests.</span>
            </div>
          )}

          {pendingRequests.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-white border border-[#E2E8F0] flex items-center justify-center mx-auto text-[#6366F1] shadow-sm">
                <Clock className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-[#0F172A]">No Pending Requests</h4>
              <p className="text-xs text-[#64748B] max-w-xs mx-auto">
                All join requests have been processed. New requests from aspiring teammates will appear here in real-time.
              </p>
            </div>
          ) : (
            pendingRequests.map((req) => (
              <div
                key={req.id}
                className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.04)] flex items-center justify-between space-x-3 transition hover:border-indigo-300"
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <img
                    src={req.userAvatar}
                    alt={req.userName}
                    className="w-11 h-11 rounded-2xl object-cover border border-[#E2E8F0] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center space-x-1.5">
                      <span className="text-sm font-bold text-[#0F172A] truncate">{req.userName}</span>
                      <span className="text-[10px] text-[#64748B] font-mono">
                        ID: {req.userUniqueId || req.userId.slice(0, 8)}
                      </span>
                    </div>

                    {/* Stats badges strictly separated */}
                    <div className="flex items-center space-x-2 mt-1">
                      <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[9px] font-bold">
                        Chatzo Lv {req.chatzoLevel}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[9px] font-bold">
                        VIP Lv {req.vipLevel}
                      </span>
                      <span className="text-[10px] text-indigo-600 font-bold tabular-nums">
                        {(req.tournamentPoints || 0).toLocaleString()} pts
                      </span>
                    </div>

                    <span className="text-[9px] text-[#64748B] block mt-0.5">
                      Requested {req.createdAt}
                    </span>
                  </div>
                </div>

                {/* Approve / Reject Buttons */}
                {canManageRequests && (
                  <div className="flex items-center space-x-1.5 shrink-0">
                    <button
                      onClick={() => {
                        soundEngine.playSuccess();
                        acceptJoinRequest(req.id);
                      }}
                      className="p-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center space-x-1 shadow-sm transition active:scale-95"
                      title="Approve Member"
                    >
                      <Check className="w-4 h-4" />
                      <span className="text-[11px] hidden sm:inline">Approve</span>
                    </button>
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        rejectJoinRequest(req.id);
                      }}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs transition active:scale-95"
                      title="Reject"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-[#E2E8F0] bg-white text-center">
          <p className="text-[10px] text-[#64748B]">
            Accepted members will immediately contribute their tournament points to {team.name}.
          </p>
        </div>
      </div>
    </div>
  );
};
