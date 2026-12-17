import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Store, CheckCircle2, XCircle, ShieldCheck, AlertCircle, Loader2, RefreshCw, Coins, FileText, Send, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import {
  AgencyApplication,
  subscribeToAgencyApplications,
  approveAgencyApplication,
  rejectAgencyApplication,
  sendAgencyFormInvite,
} from '../../services/rechargeAgencyService';
import { AdminAgencyQuotaSection } from './AdminAgencyQuotaSection';
import { AdminAuditLogsSection } from './AdminAuditLogsSection';

interface AdminRechargeAgencySectionProps {
  currentUser: any;
  showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

type AgencySubTab = 'requests' | 'quota' | 'audit';

export const AdminRechargeAgencySection: React.FC<AdminRechargeAgencySectionProps> = ({
  currentUser,
  showToast,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<AgencySubTab>('requests');
  const [applications, setApplications] = useState<AgencyApplication[]>([]);
  const [loadingAppId, setLoadingAppId] = useState<string | null>(null);

  // Send Agency Form Invite state
  const [targetIdInput, setTargetIdInput] = useState('');
  const [isSendingInvite, setIsSendingInvite] = useState(false);

  useEffect(() => {
    const unsub = subscribeToAgencyApplications((list) => {
      setApplications(list);
    });
    return () => unsub();
  }, []);

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetIdInput.trim()) {
      showToast('Please enter an 8-digit Chatzo User ID (e.g. 7835xxxx).', 'error');
      return;
    }
    soundEngine.playClick();
    setIsSendingInvite(true);
    try {
      await sendAgencyFormInvite({
        adminUser: currentUser,
        targetChatzoId: targetIdInput.trim(),
      });
      soundEngine.playSuccess();
      showToast(`Successfully sent Recharge Agency Form invite to user ID ${targetIdInput.trim()}! Delivered to user Inbox.`, 'success');
      setTargetIdInput('');
    } catch (err: any) {
      soundEngine.playError();
      showToast(err?.message || 'Failed to send agency form invite.', 'error');
    } finally {
      setIsSendingInvite(false);
    }
  };

  const handleApprove = async (app: AgencyApplication) => {
    soundEngine.playSuccess();
    setLoadingAppId(app.id);
    try {
      await approveAgencyApplication(app);
      showToast(`Successfully approved Recharge Agency for ${app.displayName}!`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to approve agency.', 'error');
    } finally {
      setLoadingAppId(null);
    }
  };

  const handleReject = async (appId: string) => {
    soundEngine.playClick();
    setLoadingAppId(appId);
    try {
      await rejectAgencyApplication(appId);
      showToast('Agency application rejected.', 'info');
    } catch (err: any) {
      showToast('Failed to reject application.', 'error');
    } finally {
      setLoadingAppId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white shadow-md flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black tracking-wide">Agency Management &amp; Reseller Portal</h3>
            <p className="text-[11px] text-amber-100">
              Send invite forms, review submitted applications, assign wholesale quota, and audit logs (Master ID: {currentUser.uniqueId})
            </p>
          </div>
        </div>
      </div>

      {/* Send Agency Form Invite Card (Master Admin 78350001 only) */}
      <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-black text-[#0F172A] flex items-center space-x-1.5 uppercase tracking-wider">
            <Send className="w-3.5 h-3.5 text-[#6366F1]" />
            <span>Send Recharge Agency Form Invite by User ID</span>
          </div>
          <span className="text-[10px] text-[#64748B] font-mono">e.g. 7835XXXX</span>
        </div>

        <form onSubmit={handleSendInvite} className="flex items-center space-x-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
            <input
              type="text"
              required
              value={targetIdInput}
              onChange={(e) => setTargetIdInput(e.target.value)}
              placeholder="Enter user's 8-digit Chatzo ID (e.g. 78351234)..."
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#6366F1] text-xs font-mono font-bold text-[#0F172A] placeholder-[#94A3B8] outline-none transition"
            />
          </div>

          <button
            type="submit"
            disabled={isSendingInvite || !targetIdInput.trim()}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white text-xs font-black shadow-md shadow-indigo-500/25 transition cursor-pointer disabled:opacity-50 flex items-center space-x-1.5 whitespace-nowrap active:scale-95"
          >
            {isSendingInvite ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span>Send Agency Form</span>
          </button>
        </form>
      </div>

      {/* Sub-tab Navigation inside Agency Mgmt */}
      <div className="flex items-center space-x-2 border-b border-[#E2E8F0] pb-2">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setActiveSubTab('requests');
          }}
          className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center space-x-1.5 ${
            activeSubTab === 'requests'
              ? 'bg-[#0F2152] text-white shadow-sm'
              : 'bg-white hover:bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          <span>Agency Applications ({applications.filter(a => a.status === 'pending_review').length} Pending)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setActiveSubTab('quota');
          }}
          className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center space-x-1.5 ${
            activeSubTab === 'quota'
              ? 'bg-[#0F2152] text-white shadow-sm'
              : 'bg-white hover:bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]'
          }`}
        >
          <Coins className="w-3.5 h-3.5 text-amber-500" />
          <span>Agency Quota (Mint)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setActiveSubTab('audit');
          }}
          className={`px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center space-x-1.5 ${
            activeSubTab === 'audit'
              ? 'bg-[#0F2152] text-white shadow-sm'
              : 'bg-white hover:bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]'
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-indigo-500" />
          <span>Audit Logs</span>
        </button>
      </div>

      {/* Sub-tab Content */}
      {activeSubTab === 'quota' && (
        <AdminAgencyQuotaSection currentUser={currentUser} showToast={showToast} />
      )}

      {activeSubTab === 'audit' && (
        <AdminAuditLogsSection currentUser={currentUser} showToast={showToast} />
      )}

      {activeSubTab === 'requests' && (
        <div className="space-y-3">
          <h4 className="text-xs font-black text-[#0F172A] uppercase tracking-wider">
            Invited &amp; Submitted Applications ({applications.length})
          </h4>

          {applications.length === 0 ? (
            <div className="py-12 text-center bg-white rounded-2xl border border-[#E2E8F0] space-y-2">
              <Store className="w-10 h-10 text-[#94A3B8] mx-auto" />
              <p className="text-xs font-bold text-[#64748B]">No agency applications or invites found.</p>
              <p className="text-[11px] text-[#94A3B8]">Use the search bar above to send an agency form invite to any user ID.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {applications.map((app) => {
                const isInvited = app.status === 'invited';
                const isPendingReview = app.status === 'pending_review';
                const isApproved = app.status === 'approved';

                return (
                  <div
                    key={app.id}
                    className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center space-x-3">
                      <img
                        src={app.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'}
                        alt={app.displayName}
                        className="w-11 h-11 rounded-full object-cover border border-[#E2E8F0]"
                      />
                      <div>
                        <div className="text-xs font-black text-[#0F172A] flex items-center space-x-1.5">
                          <span>{app.agencyName || app.displayName}</span>
                          <span
                            className={`px-2 py-0.2 rounded-full text-[9px] font-black uppercase ${
                              isApproved
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : isPendingReview
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            }`}
                          >
                            {isInvited ? 'Invite Sent (Waiting for Form)' : app.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-0.5">
                          User: <b>{app.displayName}</b> • ID: <span className="font-mono">{app.uniqueId}</span> {app.mobileNumber ? `• Phone: ${app.mobileNumber}` : ''}
                        </div>
                        {app.idProofNote && (
                          <div className="text-[10px] text-[#94A3B8] mt-0.5 italic">
                            Note: "{app.idProofNote}"
                          </div>
                        )}
                      </div>
                    </div>

                    {isPendingReview && (
                      <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
                        <button
                          type="button"
                          disabled={loadingAppId === app.id}
                          onClick={() => handleReject(app.id)}
                          className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition cursor-pointer active:scale-95 disabled:opacity-50"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          disabled={loadingAppId === app.id}
                          onClick={() => handleApprove(app)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-sm transition cursor-pointer active:scale-95 disabled:opacity-50 flex items-center space-x-1"
                        >
                          {loadingAppId === app.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                          <span>Approve Agency</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
