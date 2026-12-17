import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Gem,
  History,
  Landmark,
  Link2,
  Loader2,
  Send,
  Share2,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  PayoutHistoryRecord,
  ReferralCommissionRecord,
  TeamMemberRecord,
} from '../../types';
import {
  buildReferralInviteLink,
  getReferralRoleLabel,
  isReferralEligibleUser,
  maskAccountNumber,
  saveUserPayoutDetails,
  sendTeamJoinInvite,
  subscribeToHostReferralCommissions,
  subscribeToHostTeamMembers,
  subscribeToPayoutHistory,
  validateIfscCode,
  validateUpiId,
} from '../../services/referralCommissionService';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { soundEngine } from '../../utils/soundEffects';
import { OfficialRoleTagBadge } from '../common/RoleTagBadge';

function formatShortDate(rawMs?: number, rawTs?: any): string {
  let ms = Number(rawMs || 0);
  if (!ms && rawTs) {
    if (typeof rawTs?.toMillis === 'function') ms = rawTs.toMillis();
    else if (typeof rawTs?.seconds === 'number') ms = rawTs.seconds * 1000;
  }
  if (!ms) return 'Recent';
  try {
    return new Date(ms).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}

function formatDateTimeShort(rawMs?: number, rawTs?: any): string {
  let ms = Number(rawMs || 0);
  if (!ms && rawTs) {
    if (typeof rawTs?.toMillis === 'function') ms = rawTs.toMillis();
    else if (typeof rawTs?.seconds === 'number') ms = rawTs.seconds * 1000;
  }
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

export const HostReferralDashboardScreen: React.FC = () => {
  const { user, updateUser, navigateBack, showToast } = useApp();

  const isEligible = isReferralEligibleUser(user);
  const myUniqueId = String(user?.uniqueId || '').trim();
  const inviteLink = useMemo(() => buildReferralInviteLink(myUniqueId), [myUniqueId]);

  const [members, setMembers] = useState<TeamMemberRecord[]>([]);
  const [commissions, setCommissions] = useState<ReferralCommissionRecord[]>([]);
  const [payoutHistory, setPayoutHistory] = useState<PayoutHistoryRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'members' | 'commissions' | 'payout'>('members');

  // Direct Team Invite state
  const [inviteTargetId, setInviteTargetId] = useState<string>('');
  const [isSendingInvite, setIsSendingInvite] = useState<boolean>(false);

  // Payout Details Form state
  const [payoutMethod, setPayoutMethod] = useState<'upi' | 'bank'>(
    user?.payoutMethod === 'bank' ? 'bank' : 'upi'
  );
  const [upiId, setUpiId] = useState<string>(user?.upiId || '');
  const [accountHolderName, setAccountHolderName] = useState<string>(
    user?.accountHolderName || ''
  );
  const [bankName, setBankName] = useState<string>(user?.bankName || '');
  const [accountNumber, setAccountNumber] = useState<string>(user?.accountNumber || '');
  const [ifscCode, setIfscCode] = useState<string>(user?.ifscCode || '');
  const [showFullAccountNo, setShowFullAccountNo] = useState<boolean>(false);
  const [isSavingPayout, setIsSavingPayout] = useState<boolean>(false);

  useEffect(() => {
    setPayoutMethod(user?.payoutMethod === 'bank' ? 'bank' : 'upi');
    if (user?.upiId) setUpiId(user.upiId);
    if (user?.accountHolderName) setAccountHolderName(user.accountHolderName);
    if (user?.bankName) setBankName(user.bankName);
    if (user?.accountNumber) setAccountNumber(user.accountNumber);
    if (user?.ifscCode) setIfscCode(user.ifscCode);
  }, [
    user?.payoutMethod,
    user?.upiId,
    user?.accountHolderName,
    user?.bankName,
    user?.accountNumber,
    user?.ifscCode,
  ]);

  useEffect(() => {
    if (!user?.id || !isEligible) return;
    const unsubMembers = subscribeToHostTeamMembers(user.id, setMembers);
    const unsubCommissions = subscribeToHostReferralCommissions(user.id, setCommissions);
    const unsubPayouts = subscribeToPayoutHistory(setPayoutHistory, user.id);
    return () => {
      unsubMembers();
      unsubCommissions();
      unsubPayouts();
    };
  }, [user?.id, isEligible]);

  const earnedByMemberMap = useMemo(() => {
    const map = new Map<string, { recharge: number; commission: number; count: number }>();
    for (const c of commissions) {
      const prev = map.get(c.buyerId) || { recharge: 0, commission: 0, count: 0 };
      prev.recharge += Number(c.rechargedCoins || 0);
      prev.commission += Number(c.commissionCoins || 0);
      prev.count += 1;
      map.set(c.buyerId, prev);
    }
    return map;
  }, [commissions]);

  const memberAvatarMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members) {
      if (m.memberAvatar) map.set(m.memberId, m.memberAvatar);
    }
    return map;
  }, [members]);

  const totalTeamRecharge = useMemo(() => {
    const ledgerSum = commissions.reduce((sum, c) => sum + Number(c.rechargedCoins || 0), 0);
    const memberSum = members.reduce((sum, m) => sum + Number(m.totalRechargeCoins || 0), 0);
    return Math.max(ledgerSum, memberSum, Number(user?.totalTeamRecharge || 0));
  }, [commissions, members, user?.totalTeamRecharge]);

  const total10PctEarned = useMemo(() => {
    const ledgerSum = commissions.reduce((sum, c) => sum + Number(c.commissionCoins || 0), 0);
    const memberSum = members.reduce((sum, m) => sum + Number(m.totalCommissionCoins || 0), 0);
    return Math.max(ledgerSum, memberSum, Number(user?.totalReferralEarnings || 0));
  }, [commissions, members, user?.totalReferralEarnings]);

  const handleCopy = async (text: string, label: string) => {
    soundEngine.playClick();
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied!`, 'success');
    } catch {
      showToast(`Copy: ${text}`, 'info');
    }
  };

  const handleShareInvite = async () => {
    soundEngine.playClick();
    const shareText = `Join my Chatzo Team with Invite ID ${myUniqueId}!\n${inviteLink}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Join my Chatzo Team',
          text: `Join my Chatzo Team using Invite ID ${myUniqueId}`,
          url: inviteLink,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await handleCopy(shareText, 'Invite details');
  };

  const handleSendDirectInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSendingInvite || !inviteTargetId.trim()) return;
    soundEngine.playClick();
    setIsSendingInvite(true);
    try {
      const invite = await sendTeamJoinInvite({
        inviterUser: user,
        targetUniqueId: inviteTargetId.trim(),
      });
      setInviteTargetId('');
      soundEngine.playSuccess();
      showToast(
        `Team Invite sent to ${invite.targetName} (${invite.targetUniqueId})!`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Could not send invite', 'error');
    } finally {
      setIsSendingInvite(false);
    }
  };

  const handleSavePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingPayout) return;
    soundEngine.playClick();

    if (payoutMethod === 'upi' && !validateUpiId(upiId)) {
      showToast('Enter a valid UPI ID (e.g., name@okaxis)', 'error');
      return;
    }
    if (payoutMethod === 'bank') {
      if (accountHolderName.trim().length < 2 || bankName.trim().length < 2) {
        showToast('Enter Account Holder Name and Bank Name', 'error');
        return;
      }
      if (!/^\d{8,20}$/.test(accountNumber.replace(/\s+/g, ''))) {
        showToast('Account Number must be 8–20 numeric digits', 'error');
        return;
      }
      if (!validateIfscCode(ifscCode)) {
        showToast('Enter a valid 11-character IFSC Code (e.g., HDFC0001234)', 'error');
        return;
      }
    }

    setIsSavingPayout(true);
    try {
      const savedFields = await saveUserPayoutDetails({
        userId: user.id,
        userRole: user.role,
        userObj: user,
        payoutMethod,
        upiId,
        accountHolderName,
        bankName,
        accountNumber,
        ifscCode,
      });
      await updateUser(savedFields);
      soundEngine.playSuccess();
      showToast('Payout details saved securely!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save payout details', 'error');
    } finally {
      setIsSavingPayout(false);
    }
  };

  if (!isEligible) {
    return (
      <div className="min-h-screen bg-[#120924] text-[#F8FAFC] p-5 flex flex-col items-center justify-center text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-amber-400/15 border border-amber-400/40 text-amber-300 flex items-center justify-center">
          <Crown className="w-7 h-7" />
        </div>
        <h2 className="text-base font-black text-white">Official Host Access Only</h2>
        <p className="text-xs text-purple-200/80 max-w-xs leading-relaxed">
          Only users assigned the Official Host, Host, or Official role by Master Admin (78350001)
          can access the My Team dashboard.
        </p>
        <button
          type="button"
          onClick={navigateBack}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-xs font-black cursor-pointer"
        >
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#120924] via-[#1A0E35] to-[#110822] text-[#F8FAFC] pb-24">
      {/* Top Header */}
      <div className="sticky top-0 z-30 bg-[#150A2B]/95 backdrop-blur-md border-b border-amber-400/20 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center space-x-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              navigateBack();
            }}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-amber-300 flex items-center justify-center transition cursor-pointer shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-black text-white truncate">
                My Team
              </h1>
              <OfficialRoleTagBadge
                role={user.role}
                email={user.email}
                uniqueId={user.uniqueId}
                size="sm"
                showRegularUser={true}
              />
            </div>
            <p className="text-[11px] text-amber-300/90 font-semibold truncate">
              {getReferralRoleLabel(user)} · ID {myUniqueId}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0 tabular-nums">
          <div className="text-[10px] text-purple-200/75 font-semibold">Wallet Diamonds</div>
          <div className="text-xs font-black text-amber-300">
            💎 {(user.diamonds || 0).toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-4">
        {/* 1. Royal Invite Code & Link Hero Card */}
        <div className="p-4 rounded-3xl bg-gradient-to-br from-[#27134E] via-[#1F0F3E] to-[#170B30] border border-amber-400/40 shadow-[0_14px_34px_rgba(8,3,22,0.55)] space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                Invite &amp; Earn 10% Diamonds
              </span>
              <h2 className="text-base font-black text-white mt-0.5">
                Your Official Invite Code
              </h2>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-950 flex items-center justify-center shadow-md shrink-0">
              <Crown className="w-5 h-5 stroke-[2.4]" />
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-[#100722] border border-amber-400/30 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] text-purple-200/75 font-semibold">
                8-Digit Referral Code
              </div>
              <div className="text-xl font-mono font-black text-amber-300 tracking-wider tabular-nums">
                {myUniqueId}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(myUniqueId, 'Invite Code')}
              className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-xs font-black flex items-center space-x-1.5 shadow-sm cursor-pointer active:scale-95 transition shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Code</span>
            </button>
          </div>

          <div className="p-2.5 rounded-xl bg-[#100722]/85 border border-purple-400/25 flex items-center justify-between gap-2">
            <div className="flex items-center space-x-2 min-w-0">
              <Link2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="text-[11px] font-mono text-purple-100 truncate">
                {inviteLink}
              </span>
            </div>
            <div className="flex items-center space-x-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(inviteLink, 'Invite Link')}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-white cursor-pointer"
              >
                Copy Link
              </button>
              <button
                type="button"
                onClick={handleShareInvite}
                className="px-2.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-[11px] font-bold text-white flex items-center space-x-1 cursor-pointer"
              >
                <Share2 className="w-3 h-3" />
                <span>Share</span>
              </button>
            </div>
          </div>

          <p className="text-[11px] text-purple-200/80 leading-relaxed">
            Earn <strong className="text-amber-300">10% automatic diamonds</strong> on every future
            recharge made by users who join with your ID or invite link.
          </p>
        </div>

        {/* 2. 3 Summary Cards */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 rounded-2xl bg-[#1E103A] border border-purple-400/30 text-center space-y-1">
            <Users className="w-4 h-4 text-purple-300 mx-auto" />
            <div className="text-base font-black text-white tabular-nums">
              {members.length.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] font-bold text-purple-200/80">Joined Users</div>
          </div>

          <div className="p-3 rounded-2xl bg-[#1E103A] border border-purple-400/30 text-center space-y-1">
            <Wallet className="w-4 h-4 text-sky-300 mx-auto" />
            <div className="text-base font-black text-sky-300 tabular-nums">
              {totalTeamRecharge.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] font-bold text-purple-200/80">Team Recharge</div>
          </div>

          <div className="p-3 rounded-2xl bg-gradient-to-b from-[#2B174D] to-[#1E103A] border border-amber-400/45 text-center space-y-1">
            <Gem className="w-4 h-4 text-amber-300 mx-auto" />
            <div className="text-base font-black text-amber-300 tabular-nums">
              +{total10PctEarned.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] font-bold text-amber-200/90">10% Earned</div>
          </div>
        </div>

        {/* 3. Direct Team Invite by 8-Digit ID */}
        <form
          onSubmit={handleSendDirectInvite}
          className="p-3.5 rounded-2xl bg-[#1C0F36] border border-purple-400/30 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-black text-white">
              Send Team Invite by User ID
            </label>
            <span className="text-[10px] text-purple-200/75 font-mono">7835xxxx</span>
          </div>
          <div className="flex items-center space-x-2">
            <input
              type="text"
              inputMode="numeric"
              value={inviteTargetId}
              onChange={(e) =>
                setInviteTargetId(e.target.value.replace(/[^\d]/g, '').slice(0, 10))
              }
              placeholder="Enter unlinked user's 8-digit ID"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-[#100722] border border-purple-400/30 focus:border-amber-400 text-xs font-mono font-bold text-white placeholder-purple-300/40 outline-none tabular-nums"
            />
            <button
              type="submit"
              disabled={isSendingInvite || !inviteTargetId.trim()}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-xs font-black flex items-center space-x-1.5 cursor-pointer disabled:opacity-50 shrink-0 whitespace-nowrap"
            >
              {isSendingInvite ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>Invite</span>
            </button>
          </div>
        </form>

        {/* 4. Section Switcher: Joined Members | 10% Commissions | Payout Setup */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#110823] border border-purple-400/25">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('members');
            }}
            className={`py-2.5 px-2 rounded-xl text-[11px] font-black transition cursor-pointer whitespace-nowrap tabular-nums ${
              activeTab === 'members'
                ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 shadow-sm'
                : 'text-purple-200 hover:text-white'
            }`}
          >
            Members ({members.length})
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('commissions');
            }}
            className={`py-2.5 px-2 rounded-xl text-[11px] font-black transition cursor-pointer whitespace-nowrap tabular-nums ${
              activeTab === 'commissions'
                ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 shadow-sm'
                : 'text-purple-200 hover:text-white'
            }`}
          >
            Recharges ({commissions.length})
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveTab('payout');
            }}
            className={`py-2.5 px-2 rounded-xl text-[11px] font-black transition cursor-pointer whitespace-nowrap ${
              activeTab === 'payout'
                ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 shadow-sm'
                : 'text-purple-200 hover:text-white'
            }`}
          >
            UPI / Bank
          </button>
        </div>

        {/* 5A. JOINED USERS / TEAM MEMBERS LIST */}
        {activeTab === 'members' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-black uppercase tracking-wider text-purple-200/90">
                Joined Users / Team Members
              </span>
              <span className="text-[10.5px] font-bold text-amber-300 tabular-nums">
                {members.length} Active
              </span>
            </div>

            {members.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#1A0E35] border border-dashed border-purple-400/30 text-center space-y-1.5">
                <Users className="w-7 h-7 text-purple-300/60 mx-auto" />
                <div className="text-xs font-black text-white">No Joined Team Members Yet</div>
                <p className="text-[11px] text-purple-200/75 max-w-xs mx-auto">
                  Share your Invite Code ({myUniqueId}) or send a direct invite above.
                </p>
              </div>
            ) : (
              members.map((member) => {
                const ledgerStats = earnedByMemberMap.get(member.memberId);
                const rechargeTotal = Math.max(
                  ledgerStats?.recharge || 0,
                  Number(member.totalRechargeCoins || 0)
                );
                const commissionTotal = Math.max(
                  ledgerStats?.commission || 0,
                  Number(member.totalCommissionCoins || 0)
                );
                const rechargeCount = Math.max(
                  ledgerStats?.count || 0,
                  Number(member.rechargeCount || 0)
                );
                return (
                  <div
                    key={member.memberId}
                    className="p-3 rounded-2xl bg-[#1D1039] border border-purple-400/25 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={member.memberAvatar || DEFAULT_AVATAR_DATA_URI}
                          alt={member.memberName}
                          className="w-10 h-10 rounded-full object-cover border border-amber-400/45"
                          referrerPolicy="no-referrer"
                        />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#1D1039] ${
                            member.status === 'active' ? 'bg-emerald-400' : 'bg-slate-400'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <span className="text-xs font-black text-white truncate">
                            {member.memberName || 'Chatzo User'}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase shrink-0 ${
                              member.status === 'active'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                                : 'bg-slate-500/20 text-slate-300 border border-slate-400/35'
                            }`}
                          >
                            {member.status === 'active' ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-purple-200/85 font-mono tabular-nums truncate mt-0.5">
                          ID: {member.memberUniqueId} · Joined{' '}
                          {formatShortDate(member.joinedAtMs, member.joinedAt)}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-xs font-black text-amber-300">
                        +{commissionTotal.toLocaleString('en-IN')} 💎
                      </div>
                      <div className="text-[10px] text-purple-200/75">
                        Rech: {rechargeTotal.toLocaleString('en-IN')}
                        {rechargeCount > 0 ? ` (${rechargeCount})` : ''}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 5B. POST-JOIN TEAM RECHARGES & 10% BENEFITS BREAKDOWN */}
        {activeTab === 'commissions' && (
          <div className="space-y-2.5">
            {/* Cumulative Team Benefits Strip */}
            <div className="p-3 rounded-2xl bg-gradient-to-r from-[#26144C] via-[#1E0F3C] to-[#190C33] border border-amber-400/35 flex items-center justify-between gap-2 tabular-nums">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-purple-200/80">
                  Total Post-Join Recharges
                </div>
                <div className="text-sm font-black text-sky-300">
                  {totalTeamRecharge.toLocaleString('en-IN')} 💎
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200/90">
                  Cumulative Benefits (10%)
                </div>
                <div className="text-sm font-black text-amber-300">
                  +{total10PctEarned.toLocaleString('en-IN')} 💎
                </div>
              </div>
            </div>

            {commissions.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#1A0E35] border border-dashed border-purple-400/30 text-center space-y-1.5">
                <Gem className="w-7 h-7 text-amber-300/60 mx-auto" />
                <div className="text-xs font-black text-white">No Team Recharges Yet</div>
                <p className="text-[11px] text-purple-200/75 max-w-xs mx-auto">
                  Whenever a joined team member completes a recharge, their recharge amount and your
                  10% team benefit will appear here automatically.
                </p>
              </div>
            ) : (
              commissions.map((item) => {
                const avatar =
                  item.buyerAvatar || memberAvatarMap.get(item.buyerId) || DEFAULT_AVATAR_DATA_URI;
                return (
                  <div
                    key={item.id}
                    className="p-3 rounded-2xl bg-[#1D1039] border border-amber-400/25 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <img
                          src={avatar}
                          alt={item.buyerName}
                          className="w-9 h-9 rounded-full object-cover border border-amber-400/45 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white truncate">
                            {item.buyerName}
                          </div>
                          <div className="text-[10.5px] text-purple-200/80 font-mono truncate tabular-nums">
                            ID: {item.buyerUniqueId} · {formatDateTimeShort(item.createdAtMs, item.createdAt)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <div className="text-xs font-black text-amber-300">
                          +{item.commissionCoins.toLocaleString('en-IN')} 💎
                        </div>
                        <div className="text-[10px] text-emerald-300 font-semibold">
                          10% Benefit
                        </div>
                      </div>
                    </div>

                    <div className="px-2.5 py-1.5 rounded-xl bg-[#120826] border border-purple-400/20 flex items-center justify-between gap-2 text-[10.5px] tabular-nums">
                      <span className="text-purple-200/85 truncate">
                        Recharged:{' '}
                        <strong className="text-sky-300">
                          {item.rechargedCoins.toLocaleString('en-IN')}{' '}
                          {item.currency === 'coins' ? 'Coins' : '💎'}
                        </strong>
                        {item.amountInr ? ` (₹${item.amountInr.toLocaleString('en-IN')})` : ''}
                      </span>
                      <span className="text-[9.5px] font-mono text-purple-300/75 truncate shrink-0">
                        #{item.orderId.slice(-10)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 5C. UPI / BANK PAYOUT DETAILS FORM + SETTLEMENT HISTORY */}
        {activeTab === 'payout' && (
          <div className="space-y-4">
            <form
              onSubmit={handleSavePayout}
              className="p-4 rounded-2xl bg-[#1D1039] border border-amber-400/35 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <Landmark className="w-4 h-4 text-amber-300" />
                  <h3 className="text-xs font-black text-white">
                    UPI / Bank Payout Details
                  </h3>
                </div>
                {user.payoutUpdatedAtMs && (
                  <span className="text-[10px] text-emerald-300 font-semibold flex items-center space-x-1">
                    <ShieldCheck className="w-3 h-3" />
                    <span>Saved {formatShortDate(user.payoutUpdatedAtMs)}</span>
                  </span>
                )}
              </div>

              {/* Method Toggle */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayoutMethod('upi')}
                  className={`py-2.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                    payoutMethod === 'upi'
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-[#120826] text-purple-200 border-purple-400/25'
                  }`}
                >
                  UPI ID (VPA)
                </button>
                <button
                  type="button"
                  onClick={() => setPayoutMethod('bank')}
                  className={`py-2.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                    payoutMethod === 'bank'
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-[#120826] text-purple-200 border-purple-400/25'
                  }`}
                >
                  Bank Account
                </button>
              </div>

              {payoutMethod === 'upi' ? (
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-purple-100">
                    UPI ID
                  </label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g. yourname@okaxis or 98xxxxxx@ybl"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#100722] border border-purple-400/35 focus:border-amber-400 text-xs font-mono text-white placeholder-purple-300/40 outline-none"
                  />
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-purple-100 mb-1">
                      Account Holder Name
                    </label>
                    <input
                      type="text"
                      value={accountHolderName}
                      onChange={(e) => setAccountHolderName(e.target.value)}
                      placeholder="Full name as per bank passbook"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#100722] border border-purple-400/35 focus:border-amber-400 text-xs text-white placeholder-purple-300/40 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-purple-100 mb-1">
                      Bank Name
                    </label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="e.g. State Bank of India, HDFC Bank"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#100722] border border-purple-400/35 focus:border-amber-400 text-xs text-white placeholder-purple-300/40 outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold text-purple-100">
                        Account Number
                      </label>
                      {user.accountNumber && (
                        <button
                          type="button"
                          onClick={() => setShowFullAccountNo((v) => !v)}
                          className="text-[10px] text-amber-300 font-semibold flex items-center space-x-1 cursor-pointer"
                        >
                          {showFullAccountNo ? (
                            <>
                              <EyeOff className="w-3 h-3" />
                              <span>Hide</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3 h-3" />
                              <span>Reveal ({maskAccountNumber(user.accountNumber)})</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    <input
                      type={showFullAccountNo || !user.accountNumber ? 'text' : 'password'}
                      inputMode="numeric"
                      value={accountNumber}
                      onChange={(e) =>
                        setAccountNumber(e.target.value.replace(/[^\d]/g, '').slice(0, 20))
                      }
                      placeholder="8 to 20 digit bank account number"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#100722] border border-purple-400/35 focus:border-amber-400 text-xs font-mono text-white placeholder-purple-300/40 outline-none tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-purple-100 mb-1">
                      IFSC Code
                    </label>
                    <input
                      type="text"
                      maxLength={11}
                      value={ifscCode}
                      onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                      placeholder="e.g. HDFC0001234"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#100722] border border-purple-400/35 focus:border-amber-400 text-xs font-mono uppercase text-white placeholder-purple-300/40 outline-none"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isSavingPayout}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-xs font-black flex items-center justify-center space-x-2 shadow-md cursor-pointer disabled:opacity-50"
              >
                {isSavingPayout ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4 stroke-[2.5]" />
                )}
                <span>Save Payout Details</span>
              </button>
            </form>

            {/* Saved Details Summary & Admin Settlements */}
            {(user.upiId || user.accountNumber) && (
              <div className="p-3.5 rounded-2xl bg-[#1A0E35] border border-purple-400/25 space-y-1.5 text-xs">
                <div className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center space-x-1">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Active Payout Account on File</span>
                </div>
                {user.payoutMethod === 'bank' && user.accountNumber ? (
                  <div className="text-purple-100 space-y-0.5 text-[11px]">
                    <div className="font-bold text-white">
                      {user.accountHolderName} · {user.bankName}
                    </div>
                    <div className="font-mono text-purple-200 tabular-nums">
                      A/C:{' '}
                      {showFullAccountNo
                        ? user.accountNumber
                        : maskAccountNumber(user.accountNumber)}{' '}
                      · IFSC: {user.ifscCode}
                    </div>
                  </div>
                ) : (
                  <div className="font-mono text-white text-xs">{user.upiId}</div>
                )}
              </div>
            )}

            {payoutHistory.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-black uppercase tracking-wider text-purple-200 flex items-center space-x-1.5">
                  <History className="w-3.5 h-3.5 text-amber-300" />
                  <span>Settled Payouts</span>
                </div>
                {payoutHistory.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-2xl bg-[#1D1039] border border-emerald-400/30 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-black text-white">
                        {p.payoutMethod.toUpperCase()} Settlement
                      </div>
                      <div className="text-[10px] text-purple-200/75 truncate">
                        {p.upiId || `${p.bankName} (${p.accountNumberMasked || ''})`} ·{' '}
                        {formatShortDate(p.createdAtMs)}
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="font-black text-emerald-300">
                        {p.amountCoins.toLocaleString('en-IN')} 💎
                      </div>
                      {p.amountInr ? (
                        <div className="text-[10px] text-amber-300 font-bold">
                          ₹{p.amountInr.toLocaleString('en-IN')}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
