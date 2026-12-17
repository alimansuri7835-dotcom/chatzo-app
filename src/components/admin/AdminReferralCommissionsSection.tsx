import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Crown,
  Gem,
  History,
  Landmark,
  Loader2,
  Search,
  Send,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import {
  OfficialUserRole,
  PayoutHistoryRecord,
  ReferralCommissionRecord,
  User,
} from '../../types';
import { isOfficialDiamondAdmin } from '../../services/adminDiamondGrantService';
import {
  getReferralRoleLabel,
  linkUserToReferralHost,
  lookupUserDocByUniqueIdOrUid,
  recordPayoutSettledByAdmin,
  subscribeToAllHostsAndOfficials,
  subscribeToAllReferralCommissions,
  subscribeToPayoutHistory,
} from '../../services/referralCommissionService';
import {
  assignUserRoleAndPermissions,
  ROLE_PERMISSION_PRESETS,
} from '../../services/userService';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { soundEngine } from '../../utils/soundEffects';

interface AdminReferralCommissionsSectionProps {
  currentUser: User;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

function formatDateTime(ms?: number): string {
  if (!ms) return 'Recent';
  try {
    return new Date(ms).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Recent';
  }
}

export const AdminReferralCommissionsSection: React.FC<AdminReferralCommissionsSectionProps> = ({
  currentUser,
  showToast,
}) => {
  const isAuthorizedAdmin = isOfficialDiamondAdmin(currentUser);

  const [hosts, setHosts] = useState<User[]>([]);
  const [linkedUsers, setLinkedUsers] = useState<User[]>([]);
  const [commissions, setCommissions] = useState<ReferralCommissionRecord[]>([]);
  const [payouts, setPayouts] = useState<PayoutHistoryRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [subView, setSubView] = useState<'hosts' | 'ledger' | 'payouts'>('hosts');

  // Quick Approve Host / Official Partner Tool (Master Admin 78350001)
  const [approvePartnerId, setApprovePartnerId] = useState<string>('');
  const [approvePartnerRole, setApprovePartnerRole] = useState<
    'official_host' | 'host' | 'official'
  >('official_host');
  const [isApprovingPartner, setIsApprovingPartner] = useState<boolean>(false);

  // Manual Admin Link Tool
  const [linkMemberId, setLinkMemberId] = useState<string>('');
  const [linkHostId, setLinkHostId] = useState<string>('');
  const [isLinkingUser, setIsLinkingUser] = useState<boolean>(false);

  // Inline Settle Payout Modal / Form
  const [settlingHost, setSettlingHost] = useState<User | null>(null);
  const [settleCoins, setSettleCoins] = useState<string>('');
  const [settleInr, setSettleInr] = useState<string>('');
  const [settleNote, setSettleNote] = useState<string>('');
  const [isRecordingPayout, setIsRecordingPayout] = useState<boolean>(false);

  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    setIsLoading(true);
    const unsubHosts = subscribeToAllHostsAndOfficials((list) => {
      setHosts(list);
      setIsLoading(false);
    });
    const unsubComms = subscribeToAllReferralCommissions(setCommissions, 150);
    const unsubPayouts = subscribeToPayoutHistory(setPayouts);
    const unsubLinked = onSnapshot(
      query(collection(db, 'users'), where('referredBy', '!=', ''), limit(300)),
      (snap) => {
        setLinkedUsers(snap.docs.map((d) => ({ ...(d.data() as User), id: d.id })));
      },
      () => {}
    );

    return () => {
      unsubHosts();
      unsubComms();
      unsubPayouts();
      unsubLinked();
    };
  }, [isAuthorizedAdmin]);

  const memberCountByHost = useMemo(() => {
    const map = new Map<string, number>();
    for (const u of linkedUsers) {
      if (!u.referredBy) continue;
      map.set(u.referredBy, (map.get(u.referredBy) || 0) + 1);
    }
    return map;
  }, [linkedUsers]);

  const statsByHost = useMemo(() => {
    const map = new Map<string, { recharge: number; commission: number; buyers: Set<string> }>();
    for (const c of commissions) {
      const prev = map.get(c.inviterId) || {
        recharge: 0,
        commission: 0,
        buyers: new Set<string>(),
      };
      prev.recharge += Number(c.rechargedCoins || 0);
      prev.commission += Number(c.commissionCoins || 0);
      prev.buyers.add(c.buyerId);
      map.set(c.inviterId, prev);
    }
    return map;
  }, [commissions]);

  const totals = useMemo(() => {
    const totalTeamRecharge = commissions.reduce(
      (sum, c) => sum + Number(c.rechargedCoins || 0),
      0
    );
    const totalCommission = commissions.reduce(
      (sum, c) => sum + Number(c.commissionCoins || 0),
      0
    );
    const totalSettledCoins = payouts.reduce((sum, p) => sum + Number(p.amountCoins || 0), 0);
    return {
      hostCount: hosts.length,
      linkedUsersCount: linkedUsers.length,
      totalTeamRecharge,
      totalCommission,
      totalSettledCoins,
    };
  }, [hosts.length, linkedUsers.length, commissions, payouts]);

  const q = searchQuery.trim().toLowerCase();

  const filteredHosts = useMemo(() => {
    if (!q) return hosts;
    return hosts.filter(
      (h) =>
        (h.name || '').toLowerCase().includes(q) ||
        (h.uniqueId || '').toLowerCase().includes(q) ||
        (h.role || '').toLowerCase().includes(q) ||
        (h.upiId || '').toLowerCase().includes(q) ||
        (h.bankName || '').toLowerCase().includes(q)
    );
  }, [hosts, q]);

  const filteredCommissions = useMemo(() => {
    if (!q) return commissions;
    return commissions.filter(
      (c) =>
        (c.inviterName || '').toLowerCase().includes(q) ||
        (c.inviterUniqueId || '').toLowerCase().includes(q) ||
        (c.buyerName || '').toLowerCase().includes(q) ||
        (c.buyerUniqueId || '').toLowerCase().includes(q) ||
        (c.orderId || '').toLowerCase().includes(q)
    );
  }, [commissions, q]);

  const filteredPayouts = useMemo(() => {
    if (!q) return payouts;
    return payouts.filter(
      (p) =>
        (p.hostName || '').toLowerCase().includes(q) ||
        (p.hostUniqueId || '').toLowerCase().includes(q) ||
        (p.upiId || '').toLowerCase().includes(q) ||
        (p.bankName || '').toLowerCase().includes(q) ||
        (p.referenceNote || '').toLowerCase().includes(q)
    );
  }, [payouts, q]);

  if (!isAuthorizedAdmin) return null;

  const handleCopyText = async (text: string, label: string) => {
    soundEngine.playClick();
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied!`, 'success');
    } catch {
      showToast(`${label}: ${text}`, 'info');
    }
  };

  const handleApprovePartnerStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isApprovingPartner) return;
    const cleanId = approvePartnerId.trim();
    if (!/^\d{6,10}$/.test(cleanId)) {
      showToast('Enter a valid 8-digit Chatzo User ID (e.g., 78350022)', 'error');
      return;
    }

    soundEngine.playClick();
    setIsApprovingPartner(true);
    try {
      const targetDoc = await lookupUserDocByUniqueIdOrUid(cleanId);
      if (!targetDoc) {
        throw new Error(`No Chatzo user found for ID "${cleanId}".`);
      }

      const roleToAssign: OfficialUserRole = approvePartnerRole;
      const preset = ROLE_PERMISSION_PRESETS[roleToAssign];
      const targetUserObj: User = {
        ...(targetDoc.data as User),
        id: targetDoc.uid,
        uniqueId: String(targetDoc.data?.uniqueId ?? targetDoc.data?.userId ?? cleanId),
        name: String(targetDoc.data?.name || targetDoc.data?.displayName || 'Chatzo User'),
      };

      const updated = await assignUserRoleAndPermissions({
        targetUser: targetUserObj,
        role: roleToAssign,
        isOfficialVerified: preset.isOfficialVerified,
        permissions: preset.permissions,
        assignedByAdminId: String(currentUser.uniqueId || '78350001'),
      });

      setApprovePartnerId('');
      soundEngine.playSuccess();
      showToast(
        `Approved ${updated.name} (ID ${updated.uniqueId}) as ${preset.label}! Users can now join their team.`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Could not approve Host / Official status', 'error');
    } finally {
      setIsApprovingPartner(false);
    }
  };

  const handleManualLinkUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLinkingUser) return;
    const memberCode = linkMemberId.trim();
    const hostCode = linkHostId.trim();
    if (!memberCode || !hostCode) {
      showToast('Enter both User ID and Host/Official ID', 'error');
      return;
    }

    soundEngine.playClick();
    setIsLinkingUser(true);
    try {
      const targetUser = await lookupUserDocByUniqueIdOrUid(memberCode);
      if (!targetUser) {
        throw new Error(`No user found for ID "${memberCode}".`);
      }
      const res = await linkUserToReferralHost({
        userId: targetUser.uid,
        inviterUniqueIdOrUid: hostCode,
        linkedByAdmin: true,
      });
      setLinkMemberId('');
      setLinkHostId('');
      soundEngine.playSuccess();
      showToast(
        `Linked ${targetUser.data?.name || memberCode} permanently under ${res.inviterName} (${res.inviterUniqueId})!`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Could not link user to host', 'error');
    } finally {
      setIsLinkingUser(false);
    }
  };

  const handleRecordPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingHost || isRecordingPayout) return;
    const coins = Math.round(Number(settleCoins) || 0);
    if (coins <= 0) {
      showToast('Enter a valid diamond amount to record payout', 'error');
      return;
    }

    soundEngine.playClick();
    setIsRecordingPayout(true);
    try {
      await recordPayoutSettledByAdmin({
        adminUser: currentUser,
        hostUser: settlingHost,
        amountCoins: coins,
        amountInr: settleInr ? Math.round(Number(settleInr) || 0) : undefined,
        referenceNote: settleNote,
      });
      soundEngine.playSuccess();
      showToast(`Payout settled for ${settlingHost.name} (${settlingHost.uniqueId})!`, 'success');
      setSettlingHost(null);
      setSettleCoins('');
      setSettleInr('');
      setSettleNote('');
    } catch (err: any) {
      showToast(err?.message || 'Failed to record payout', 'error');
    } finally {
      setIsRecordingPayout(false);
    }
  };

  return (
    <div className="space-y-3.5 animate-in fade-in duration-150">
      {/* Header Banner */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#1F103F] via-[#2A1554] to-[#150A2B] border border-amber-400/35 text-white shadow-sm space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-950 flex items-center justify-center shrink-0">
              <Crown className="w-4 h-4 stroke-[2.4]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-black text-amber-300 truncate">
                Host &amp; Official Referrals · 10% Commission
              </h3>
              <p className="text-[10px] text-purple-200/80 truncate">
                Team linking, 10% diamond commission ledger &amp; full UPI / Bank payout records
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
          <div className="p-2.5 rounded-xl bg-white/10 border border-white/15">
            <div className="text-[10px] text-purple-200 font-semibold">Hosts &amp; Officials</div>
            <div className="text-sm font-black text-white mt-0.5">{totals.hostCount}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/10 border border-white/15">
            <div className="text-[10px] text-purple-200 font-semibold">Linked Users</div>
            <div className="text-sm font-black text-sky-300 mt-0.5">
              {totals.linkedUsersCount}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/10 border border-amber-400/30">
            <div className="text-[10px] text-amber-200 font-semibold">10% Diamonds Credited</div>
            <div className="text-sm font-black text-amber-300 mt-0.5">
              +{totals.totalCommission.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/10 border border-emerald-400/30">
            <div className="text-[10px] text-emerald-200 font-semibold">Settled Payouts</div>
            <div className="text-sm font-black text-emerald-300 mt-0.5">
              {totals.totalSettledCoins.toLocaleString('en-IN')}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Approve Host / Official Status Tool (Master Admin 78350001) */}
      <form
        onSubmit={handleApprovePartnerStatus}
        className="p-3.5 rounded-2xl bg-amber-50/75 border border-amber-300/80 shadow-xs space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-1.5 text-xs font-black text-amber-950">
            <Crown className="w-3.5 h-3.5 text-amber-600" />
            <span>Approve Host / Official Team Leader (Master Admin 78350001)</span>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            inputMode="numeric"
            value={approvePartnerId}
            onChange={(e) => setApprovePartnerId(e.target.value.replace(/[^\d]/g, '').slice(0, 10))}
            placeholder="User ID (e.g. 78350022)"
            className="px-3 py-2 rounded-xl bg-white border border-amber-300 focus:border-amber-500 text-xs font-mono font-bold text-[#0F172A] outline-none tabular-nums"
          />
          <select
            value={approvePartnerRole}
            onChange={(e) =>
              setApprovePartnerRole(e.target.value as 'official_host' | 'host' | 'official')
            }
            className="px-3 py-2 rounded-xl bg-white border border-amber-300 focus:border-amber-500 text-xs font-bold text-[#0F172A] outline-none"
          >
            <option value="official_host">Official Host</option>
            <option value="host">Host</option>
            <option value="official">Official</option>
          </select>
          <button
            type="submit"
            disabled={isApprovingPartner || !approvePartnerId.trim()}
            className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 text-xs font-black flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-xs"
          >
            {isApprovingPartner ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5 stroke-[2.6]" />
            )}
            <span>Approve Partner</span>
          </button>
        </div>
      </form>

      {/* Manual Admin Link User to Host / Official Tool */}
      <form
        onSubmit={handleManualLinkUser}
        className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-1.5 text-xs font-black text-[#0F172A]">
            <UserPlus className="w-3.5 h-3.5 text-[#6366F1]" />
            <span>Link Unlinked User to Host / Official (One-Time Lock)</span>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            inputMode="numeric"
            value={linkMemberId}
            onChange={(e) => setLinkMemberId(e.target.value.replace(/[^\d]/g, '').slice(0, 10))}
            placeholder="User ID (7835xxxx)"
            className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#6366F1] text-xs font-mono font-bold text-[#0F172A] outline-none tabular-nums"
          />
          <input
            type="text"
            inputMode="numeric"
            value={linkHostId}
            onChange={(e) => setLinkHostId(e.target.value.replace(/[^\d]/g, '').slice(0, 10))}
            placeholder="Host / Official ID"
            className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#6366F1] text-xs font-mono font-bold text-[#0F172A] outline-none tabular-nums"
          />
          <button
            type="submit"
            disabled={isLinkingUser || !linkMemberId.trim() || !linkHostId.trim()}
            className="px-3 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-black flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {isLinkingUser ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5" />
            )}
            <span>Assign Team Lock</span>
          </button>
        </div>
      </form>

      {/* Search + Sub-tabs */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search host ID, buyer ID, order ID, UPI or bank..."
            className="w-full pl-8 pr-8 py-2.5 rounded-xl bg-white border border-[#E2E8F0] focus:border-[#6366F1] text-xs text-[#0F172A] placeholder-[#94A3B8] outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white border border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => setSubView('hosts')}
            className={`py-2 px-2 rounded-lg text-[11px] font-black transition cursor-pointer whitespace-nowrap tabular-nums ${
              subView === 'hosts'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Partners ({filteredHosts.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('ledger')}
            className={`py-2 px-2 rounded-lg text-[11px] font-black transition cursor-pointer whitespace-nowrap tabular-nums ${
              subView === 'ledger'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            10% Ledger ({filteredCommissions.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('payouts')}
            className={`py-2 px-2 rounded-lg text-[11px] font-black transition cursor-pointer whitespace-nowrap tabular-nums ${
              subView === 'payouts'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Payouts ({filteredPayouts.length})
          </button>
        </div>
      </div>

      {/* Inline Record Payout Form */}
      {settlingHost && (
        <form
          onSubmit={handleRecordPayout}
          className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 space-y-2.5 animate-in fade-in"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-black text-amber-950">
              Record Payout Settlement: {settlingHost.name} (ID {settlingHost.uniqueId})
            </div>
            <button
              type="button"
              onClick={() => setSettlingHost(null)}
              className="p-1 text-amber-800 hover:text-amber-950 cursor-pointer"
              aria-label="Cancel settlement"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="number"
              min={1}
              value={settleCoins}
              onChange={(e) => setSettleCoins(e.target.value)}
              placeholder="Diamonds settled"
              className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs font-bold text-[#0F172A] outline-none tabular-nums"
            />
            <input
              type="number"
              min={0}
              value={settleInr}
              onChange={(e) => setSettleInr(e.target.value)}
              placeholder="INR paid (optional)"
              className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs font-bold text-[#0F172A] outline-none tabular-nums"
            />
            <input
              type="text"
              value={settleNote}
              onChange={(e) => setSettleNote(e.target.value)}
              placeholder="UTR / Txn note (optional)"
              className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs text-[#0F172A] outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isRecordingPayout}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-black flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50"
          >
            {isRecordingPayout ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4 stroke-[2.5]" />
            )}
            <span>Mark Payout Settled</span>
          </button>
        </form>
      )}

      {/* Sub-view 1: Host & Official Breakdown */}
      {subView === 'hosts' && (
        isLoading ? (
          <div className="py-10 flex flex-col items-center justify-center space-y-2 bg-white rounded-2xl border border-[#E2E8F0]">
            <Loader2 className="w-5 h-5 animate-spin text-[#6366F1]" />
            <span className="text-xs font-bold text-[#64748B]">Loading Host &amp; Official partners...</span>
          </div>
        ) : filteredHosts.length === 0 ? (
          <div className="py-10 px-4 text-center bg-white rounded-2xl border border-dashed border-[#CBD5E1] space-y-1">
            <Crown className="w-6 h-6 text-[#94A3B8] mx-auto" />
            <p className="text-xs font-bold text-[#0F172A]">No Host or Official Partners Assigned</p>
            <p className="text-[10.5px] text-[#64748B]">
              Assign role &apos;host&apos; or &apos;official&apos; in the Roles tab to unlock their 10% invite tools.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredHosts.map((host) => {
              const hostLedger = statsByHost.get(host.id);
              const membersCount = Math.max(
                memberCountByHost.get(host.id) || 0,
                hostLedger ? hostLedger.buyers.size : 0
              );
              const teamRecharge = Math.max(
                hostLedger?.recharge || 0,
                Number(host.totalTeamRecharge || 0)
              );
              const totalEarned = Math.max(
                hostLedger?.commission || 0,
                Number(host.totalReferralEarnings || 0)
              );
              const hasUpi = Boolean(host.upiId);
              const hasBank = Boolean(host.accountNumber);

              return (
                <div
                  key={host.id}
                  className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <img
                        src={host.avatar || DEFAULT_AVATAR_DATA_URI}
                        alt={host.name}
                        className="w-10 h-10 rounded-full object-cover border border-amber-300 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-black text-[#0F172A] truncate">
                          {host.name}
                        </div>
                        <div className="text-[10.5px] font-mono text-[#64748B] truncate tabular-nums">
                          {getReferralRoleLabel(host)} · ID {host.uniqueId || host.id.slice(0, 8)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSettlingHost(host);
                        setSettleCoins(String(totalEarned > 0 ? totalEarned : ''));
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[10.5px] font-black cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      Mark Settled
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 tabular-nums text-[10.5px]">
                    <div className="px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-[9.5px] text-[#64748B] font-semibold">Joined Users</div>
                      <div className="font-black text-[#0F172A]">{membersCount}</div>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-xl bg-sky-50 border border-sky-200">
                      <div className="text-[9.5px] text-sky-700 font-semibold">Team Recharge</div>
                      <div className="font-black text-sky-800">
                        {teamRecharge.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200">
                      <div className="text-[9.5px] text-amber-800 font-semibold">10% Earned</div>
                      <div className="font-black text-amber-900">
                        +{totalEarned.toLocaleString('en-IN')} 💎
                      </div>
                    </div>
                  </div>

                  {/* Full Unmasked UPI / Bank Details for Master Admin 78350001 */}
                  <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1 text-[10.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0F172A] flex items-center space-x-1">
                        <Landmark className="w-3 h-3 text-[#6366F1]" />
                        <span>
                          Payout Info ({(host.payoutMethod || (hasBank ? 'bank' : 'upi')).toUpperCase()})
                        </span>
                      </span>
                      {(hasUpi || hasBank) && (
                        <button
                          type="button"
                          onClick={() => {
                            const copyVal =
                              host.payoutMethod === 'bank' && host.accountNumber
                                ? `${host.accountHolderName} | ${host.bankName} | A/C: ${host.accountNumber} | IFSC: ${host.ifscCode}`
                                : host.upiId || host.accountNumber || '';
                            handleCopyText(copyVal, 'Payout details');
                          }}
                          className="text-[10px] font-bold text-[#6366F1] flex items-center space-x-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </button>
                      )}
                    </div>

                    {!hasUpi && !hasBank ? (
                      <div className="text-[#64748B]">No UPI or Bank details added yet.</div>
                    ) : (
                      <div className="space-y-0.5 font-mono text-[#0F172A]">
                        {hasUpi && <div>UPI: {host.upiId}</div>}
                        {hasBank && (
                          <div>
                            Bank: {host.accountHolderName} · {host.bankName} · A/C:{' '}
                            {host.accountNumber} · IFSC: {host.ifscCode}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* Sub-view 2: 10% Commission Ledger */}
      {subView === 'ledger' && (
        filteredCommissions.length === 0 ? (
          <div className="py-10 px-4 text-center bg-white rounded-2xl border border-dashed border-[#CBD5E1] space-y-1">
            <Gem className="w-6 h-6 text-[#94A3B8] mx-auto" />
            <p className="text-xs font-bold text-[#0F172A]">No Referral Commissions Yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredCommissions.map((c) => (
              <div
                key={c.id}
                className="p-3 rounded-2xl bg-white border border-[#E2E8F0] space-y-1.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-black text-[#0F172A] truncate">
                      {c.inviterName} ({c.inviterUniqueId}) · {getReferralRoleLabel(c.inviterRole)}
                    </div>
                    <div className="text-[10.5px] text-[#475569] truncate">
                      From {c.buyerName} (<span className="font-mono">{c.buyerUniqueId}</span>)
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="font-black text-emerald-700">
                      +{c.commissionCoins.toLocaleString('en-IN')} 💎
                    </div>
                    <div className="text-[10px] text-[#64748B]">
                      10% of {c.rechargedCoins.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-[#64748B]">
                  <span className="truncate">Order: {c.orderId}</span>
                  <span className="shrink-0">{formatDateTime(c.createdAtMs)}</span>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Sub-view 3: Payout History */}
      {subView === 'payouts' && (
        filteredPayouts.length === 0 ? (
          <div className="py-10 px-4 text-center bg-white rounded-2xl border border-dashed border-[#CBD5E1] space-y-1">
            <History className="w-6 h-6 text-[#94A3B8] mx-auto" />
            <p className="text-xs font-bold text-[#0F172A]">No Settled Payouts Logged Yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredPayouts.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-2xl bg-white border border-emerald-200 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-black text-[#0F172A] truncate">
                    {p.hostName} ({p.hostUniqueId})
                  </div>
                  <div className="text-[10px] text-[#64748B] font-mono truncate">
                    {p.payoutMethod.toUpperCase()} · {p.upiId || `${p.bankName} ${p.accountNumberMasked || ''}`}
                  </div>
                  {p.referenceNote && (
                    <div className="text-[10px] text-emerald-700 truncate">Ref: {p.referenceNote}</div>
                  )}
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="font-black text-emerald-700">
                    {p.amountCoins.toLocaleString('en-IN')} 💎
                  </div>
                  {p.amountInr ? (
                    <div className="text-[10px] text-[#0F172A] font-bold">
                      ₹{p.amountInr.toLocaleString('en-IN')}
                    </div>
                  ) : null}
                  <div className="text-[9.5px] text-[#64748B]">
                    {formatDateTime(p.createdAtMs)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
};
