import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Crown,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { TeamJoinInvite, User } from '../../types';
import {
  clearPendingReferralCode,
  getReferralRoleLabel,
  linkUserToReferralHost,
  lookupInviterWithStatus,
  markDismissedFirstLoginRefPrompt,
  ResolvedInviterProfile,
  respondToTeamJoinInvite,
} from '../../services/referralCommissionService';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { soundEngine } from '../../utils/soundEffects';

interface JoinHostTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User;
  initialReferralCode?: string | null;
  isFirstLoginPrompt?: boolean;
  pendingInvites?: TeamJoinInvite[];
  onLinkedSuccess?: (result: {
    inviterUid: string;
    inviterUniqueId: string;
    inviterName: string;
    inviterRole: 'host' | 'official';
    referredAtMs: number;
  }) => void;
  showToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const JoinHostTeamModal: React.FC<JoinHostTeamModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  initialReferralCode,
  isFirstLoginPrompt = false,
  pendingInvites = [],
  onLinkedSuccess,
  showToast,
}) => {
  const [codeInput, setCodeInput] = useState<string>(initialReferralCode || '');
  const [isLookingUp, setIsLookingUp] = useState<boolean>(false);
  const [isLinking, setIsLinking] = useState<boolean>(false);
  const [respondingInviteId, setRespondingInviteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resolvedInviter, setResolvedInviter] = useState<ResolvedInviterProfile | null>(null);
  const [ineligibleUser, setIneligibleUser] = useState<{
    uid: string;
    uniqueId: string;
    name: string;
    avatar: string;
    role: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    const seed = (initialReferralCode || '').trim();
    setCodeInput(seed);
    setResolvedInviter(null);
    setIneligibleUser(null);

    if (/^\d{6,10}$/.test(seed)) {
      setIsLookingUp(true);
      lookupInviterWithStatus(seed)
        .then((res) => {
          if (res.status === 'eligible') {
            if (res.inviter.uid === currentUser.id) {
              setErrorMsg('You cannot join under your own Chatzo ID.');
            } else {
              setResolvedInviter(res.inviter);
            }
          } else if (res.status === 'not_eligible') {
            setIneligibleUser(res.user);
            setErrorMsg(
              `${res.user.name} (ID ${res.user.uniqueId}) does not have Host or Official status yet. Ask Master Admin (78350001) to approve them.`
            );
          } else {
            setErrorMsg(`No Chatzo account found for ID "${seed}".`);
          }
        })
        .catch(() => {})
        .finally(() => setIsLookingUp(false));
    }
  }, [isOpen, initialReferralCode, currentUser.id]);

  if (!isOpen) return null;

  const isAlreadyLinked = Boolean(currentUser.referredBy);

  const handleDismiss = () => {
    if (isFirstLoginPrompt && currentUser?.id) {
      markDismissedFirstLoginRefPrompt(currentUser.id);
    }
    if (initialReferralCode) {
      clearPendingReferralCode();
    }
    onClose();
  };

  const handleVerifyCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = codeInput.trim();
    if (!/^\d{6,10}$/.test(clean)) {
      setErrorMsg('Enter a valid 8-digit Host or Official ID (e.g., 78350012).');
      return;
    }
    if (clean === String(currentUser.uniqueId || '').trim()) {
      setErrorMsg('Self-referral is blocked. Enter your Host or Official inviter ID.');
      return;
    }

    soundEngine.playClick();
    setIsLookingUp(true);
    setErrorMsg(null);
    setResolvedInviter(null);
    setIneligibleUser(null);
    try {
      const lookup = await lookupInviterWithStatus(clean);
      if (lookup.status === 'not_found') {
        setErrorMsg(`No Chatzo account found for ID "${clean}". Double-check the 8-digit ID and try again.`);
        return;
      }
      if (lookup.status === 'not_eligible') {
        if (lookup.user.uid === currentUser.id) {
          setErrorMsg('Self-referral is not allowed.');
          return;
        }
        setIneligibleUser(lookup.user);
        setErrorMsg(
          `Found ${lookup.user.name} (ID ${lookup.user.uniqueId}), but this account is a Regular User and not yet approved as Host or Official. Master Admin (78350001) can approve them in the Referrals tab.`
        );
        return;
      }
      if (lookup.inviter.uid === currentUser.id) {
        setErrorMsg('Self-referral is not allowed.');
        return;
      }
      setResolvedInviter(lookup.inviter);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to verify invite ID right now.');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleConfirmJoin = async () => {
    if (!resolvedInviter || isLinking) return;
    soundEngine.playClick();
    setIsLinking(true);
    setErrorMsg(null);
    try {
      const outcome = await linkUserToReferralHost({
        userId: currentUser.id,
        inviterUniqueIdOrUid: resolvedInviter.uniqueId,
      });
      soundEngine.playSuccess();
      showToast(
        `Joined under ${outcome.inviterName} (${outcome.inviterUniqueId}) permanently!`,
        'success'
      );
      if (isFirstLoginPrompt) {
        markDismissedFirstLoginRefPrompt(currentUser.id);
      }
      onLinkedSuccess?.(outcome);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to link referral code.');
      showToast(err?.message || 'Failed to join team', 'error');
    } finally {
      setIsLinking(false);
    }
  };

  const handleInviteAction = async (invite: TeamJoinInvite, action: 'accept' | 'decline') => {
    if (respondingInviteId) return;
    soundEngine.playClick();
    setRespondingInviteId(invite.id);
    setErrorMsg(null);
    try {
      const res = await respondToTeamJoinInvite({
        inviteId: invite.id,
        userId: currentUser.id,
        action,
      });
      if (action === 'accept' && res.accepted) {
        soundEngine.playSuccess();
        showToast(
          `Joined ${invite.inviterName}'s team (${invite.inviterUniqueId})!`,
          'success'
        );
        if (res.inviterUid && res.inviterRole && res.referredAtMs) {
          onLinkedSuccess?.({
            inviterUid: res.inviterUid,
            inviterUniqueId: res.inviterUniqueId || invite.inviterUniqueId,
            inviterName: res.inviterName || invite.inviterName,
            inviterRole: res.inviterRole,
            referredAtMs: res.referredAtMs,
          });
        }
        onClose();
      } else {
        showToast('Team invite declined.', 'info');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not process team invite.');
      showToast(err?.message || 'Action failed', 'error');
    } finally {
      setRespondingInviteId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md animate-in fade-in"
      onClick={handleDismiss}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-[#160B2E] border border-amber-400/35 text-[#F8FAFC] shadow-[0_24px_60px_rgba(10,4,28,0.65)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#24114A] via-[#2F165D] to-[#1D0E3D] border-b border-amber-400/20 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 text-slate-950 flex items-center justify-center shadow-md shrink-0">
              <Crown className="w-5 h-5 stroke-[2.4]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-amber-300 truncate">
                {isFirstLoginPrompt
                  ? 'Have a Host / Official Invite ID?'
                  : 'Join Host / Official Team'}
              </h3>
              <p className="text-[11px] text-purple-200/80 truncate">
                Permanent one-time team link · Post-join recharges earn 10% for your Host
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-purple-100 flex items-center justify-center transition cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto no-scrollbar">
          {/* Pending Direct Invites from Hosts / Officials */}
          {!isAlreadyLinked && pendingInvites.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-300 flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Direct Team Invites ({pendingInvites.length})</span>
              </div>
              {pendingInvites.map((inv) => {
                const isBusy = respondingInviteId === inv.id;
                return (
                  <div
                    key={inv.id}
                    className="p-3.5 rounded-2xl bg-[#221144] border border-amber-400/35 space-y-3"
                  >
                    <div className="flex items-center space-x-3">
                      <img
                        src={inv.inviterAvatar || DEFAULT_AVATAR_DATA_URI}
                        alt={inv.inviterName}
                        className="w-11 h-11 rounded-full object-cover border border-amber-400/60 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black text-white truncate">
                          {inv.inviterName}
                        </div>
                        <div className="text-[11px] text-purple-200/85 font-mono tabular-nums">
                          {getReferralRoleLabel(inv.inviterRole)} · ID {inv.inviterUniqueId}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={Boolean(respondingInviteId)}
                        onClick={() => handleInviteAction(inv, 'decline')}
                        className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-purple-100 transition cursor-pointer disabled:opacity-50"
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(respondingInviteId)}
                        onClick={() => handleInviteAction(inv, 'accept')}
                        className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-xs font-black shadow-md transition cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-1.5"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                        )}
                        <span>Accept &amp; Join</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {isAlreadyLinked ? (
            <div className="p-4 rounded-2xl bg-[#221144] border border-emerald-400/35 space-y-2 text-center">
              <ShieldCheck className="w-8 h-8 text-emerald-400 mx-auto" />
              <h4 className="text-sm font-black text-white">Team Permanently Linked</h4>
              <p className="text-xs text-purple-200/85">
                Your account is permanently linked under{' '}
                <strong className="text-amber-300">
                  {currentUser.referredByName || 'Host / Official'}
                </strong>{' '}
                (ID <span className="font-mono">{currentUser.referredByUniqueId}</span>).
              </p>
            </div>
          ) : (
            <>
              {/* Enter Host / Official 8-Digit ID */}
              <form onSubmit={handleVerifyCode} className="space-y-2.5">
                <label className="block text-xs font-bold text-purple-100">
                  Enter Host / Official 8-Digit Invite ID
                </label>
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={codeInput}
                    onChange={(e) => {
                      setCodeInput(e.target.value.replace(/[^\d]/g, '').slice(0, 10));
                      setResolvedInviter(null);
                      setIneligibleUser(null);
                      setErrorMsg(null);
                    }}
                    placeholder="e.g. 78350012"
                    className="flex-1 min-w-0 px-3.5 py-3 rounded-xl bg-[#100723] border border-purple-400/35 focus:border-amber-400 text-sm font-mono font-bold text-white placeholder-purple-300/40 outline-none tabular-nums"
                  />
                  <button
                    type="submit"
                    disabled={isLookingUp || !codeInput.trim()}
                    className="px-4 py-3 rounded-xl bg-purple-700 hover:bg-purple-600 border border-purple-400/40 text-xs font-black text-white transition cursor-pointer disabled:opacity-50 flex items-center space-x-1.5 shrink-0"
                  >
                    {isLookingUp ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                    <span>Verify</span>
                  </button>
                </div>
              </form>

              {ineligibleUser && (
                <div className="p-3.5 rounded-2xl bg-amber-500/12 border border-amber-400/40 space-y-2 animate-in fade-in">
                  <div className="flex items-center space-x-3">
                    <img
                      src={ineligibleUser.avatar || DEFAULT_AVATAR_DATA_URI}
                      alt={ineligibleUser.name}
                      className="w-10 h-10 rounded-full object-cover border border-amber-400/50 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center space-x-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span className="text-[10.5px] font-black uppercase tracking-wider text-amber-300">
                          Not Approved as Host / Official Yet
                        </span>
                      </div>
                      <div className="text-xs font-black text-white truncate">
                        {ineligibleUser.name} ·{' '}
                        <span className="font-mono text-purple-200">ID {ineligibleUser.uniqueId}</span>
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-amber-100/90 leading-relaxed">
                    This user exists on Chatzo as a Regular User. Ask Master Admin (78350001) to
                    approve Host or Official status for ID{' '}
                    <span className="font-mono font-bold">{ineligibleUser.uniqueId}</span> first.
                  </p>
                </div>
              )}

              {errorMsg && !ineligibleUser && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs font-semibold text-rose-200">
                  {errorMsg}
                </div>
              )}

              {/* Confirmation Card: Join under [Host/Official Name] */}
              {resolvedInviter && (
                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#27134F] to-[#1A0B36] border border-emerald-400/55 space-y-3 animate-in fade-in">
                  <div className="flex items-center space-x-3">
                    <img
                      src={resolvedInviter.avatar || DEFAULT_AVATAR_DATA_URI}
                      alt={resolvedInviter.name}
                      className="w-12 h-12 rounded-full object-cover border-2 border-amber-400 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center space-x-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                          Verified {resolvedInviter.roleLabel || getReferralRoleLabel(resolvedInviter.role)}
                        </span>
                      </div>
                      <div className="text-sm font-black text-white truncate">
                        {resolvedInviter.name}
                      </div>
                      <div className="text-[11px] font-mono text-purple-200 tabular-nums">
                        ID: {resolvedInviter.uniqueId} · Role: {resolvedInviter.roleLabel}
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-purple-200/85 leading-relaxed">
                    Once confirmed, this permanent one-time team link is locked to your account and
                    all future recharges will automatically credit 10% team benefits to{' '}
                    <strong className="text-amber-300">{resolvedInviter.name}</strong>.
                  </p>

                  <button
                    type="button"
                    disabled={isLinking}
                    onClick={handleConfirmJoin}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:brightness-105 text-slate-950 text-xs font-black shadow-lg shadow-amber-500/20 transition cursor-pointer disabled:opacity-50 flex items-center justify-center space-x-2"
                  >
                    {isLinking ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserPlus className="w-4 h-4 stroke-[2.5]" />
                    )}
                    <span>Confirm &amp; Join {resolvedInviter.name}&apos;s Team</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleDismiss}
                className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-purple-200 transition cursor-pointer"
              >
                {isFirstLoginPrompt ? 'Skip for Now' : 'Cancel'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
