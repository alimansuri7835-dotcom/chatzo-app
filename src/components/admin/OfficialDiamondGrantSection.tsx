import React, { useState, useEffect, useMemo } from 'react';
import {
  Gem,
  Search,
  Send,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  History,
  X,
  Sparkles,
  FileText,
} from 'lucide-react';
import { User } from '../../types';
import {
  AdminDiamondGrantRecord,
  DiamondGrantRecipient,
  OFFICIAL_DIAMOND_ADMIN_ID,
  fetchRecentAdminDiamondGrants,
  grantOfficialFreeDiamonds,
  isOfficialDiamondAdmin,
  isValidRecipientChatzoId,
  lookupDiamondGrantRecipient,
  subscribeToRecentAdminDiamondGrants,
} from '../../services/adminDiamondGrantService';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import { soundEngine } from '../../utils/soundEffects';

interface OfficialDiamondGrantSectionProps {
  currentUser: User;
  onSyncSelfDiamonds?: (nextDiamonds: number) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const DIAMOND_QUICK_PRESETS = [1000, 5000, 10000, 50000, 100000] as const;
const QUICK_NOTE_PRESETS = ['Official Bonus', 'Event Reward', 'Testing'] as const;

function formatGrantTimestamp(tsMs: number): string {
  try {
    return new Date(tsMs).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}

export const OfficialDiamondGrantSection: React.FC<OfficialDiamondGrantSectionProps> = ({
  currentUser,
  onSyncSelfDiamonds,
  showToast,
}) => {
  // Strict UI gate: ONLY Official Admin ID 78350001
  const isAuthorizedAdmin = isOfficialDiamondAdmin(currentUser);

  const [recipientIdInput, setRecipientIdInput] = useState<string>('');
  const [isCheckingUser, setIsCheckingUser] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [recipient, setRecipient] = useState<DiamondGrantRecipient | null>(null);

  const [amountInput, setAmountInput] = useState<string>('');
  const [noteInput, setNoteInput] = useState<string>('');

  const [isConfirmOpen, setIsConfirmOpen] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [lastGrantSuccess, setLastGrantSuccess] = useState<{
    recipientName: string;
    recipientUniqueId: string;
    amount: number;
    newBalance: number;
  } | null>(null);

  const [recentGrants, setRecentGrants] = useState<AdminDiamondGrantRecord[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(true);
  const [isRefreshingLogs, setIsRefreshingLogs] = useState<boolean>(false);

  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    setIsLoadingLogs(true);
    const unsub = subscribeToRecentAdminDiamondGrants(
      (items) => {
        setRecentGrants(items);
        setIsLoadingLogs(false);
      },
      () => {
        setIsLoadingLogs(false);
      },
      50
    );
    return () => unsub();
  }, [isAuthorizedAdmin]);

  const parsedAmount = useMemo(() => {
    const cleaned = amountInput.replace(/[^\d]/g, '');
    if (!cleaned) return 0;
    const n = Number(cleaned);
    if (!Number.isSafeInteger(n) || n <= 0) return 0;
    return n;
  }, [amountInput]);

  const totalDiamondsGrantedInLog = useMemo(
    () => recentGrants.reduce((sum, g) => sum + (Number(g.amount) || 0), 0),
    [recentGrants]
  );

  // Strict UI guard
  if (!isAuthorizedAdmin) {
    return null;
  }

  const handleCheckUser = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanId = recipientIdInput.replace(/\D/g, '').trim();
    setRecipientIdInput(cleanId);
    setLookupError(null);
    setLastGrantSuccess(null);

    if (!isValidRecipientChatzoId(cleanId)) {
      setRecipient(null);
      setLookupError('Enter a valid 8-digit User ID starting with 7835 (e.g., 78350002).');
      return;
    }

    soundEngine.playClick();
    setIsCheckingUser(true);
    try {
      const found = await lookupDiamondGrantRecipient(cleanId);
      if (!found) {
        setRecipient(null);
        setLookupError(`No Chatzo user found with ID "${cleanId}". Please double-check the ID.`);
        showToast(`User ID ${cleanId} not found`, 'error');
        return;
      }
      setRecipient(found);
      showToast(`Verified ${found.name} (ID: ${found.uniqueId})`, 'info');
    } catch (err: any) {
      setRecipient(null);
      setLookupError(err?.message || 'Failed to look up user in Firestore.');
      showToast('Failed to check user in Firestore', 'error');
    } finally {
      setIsCheckingUser(false);
    }
  };

  const handleOpenConfirm = () => {
    if (!recipient) {
      showToast('Please check and verify a recipient User ID first.', 'error');
      return;
    }
    if (parsedAmount <= 0) {
      showToast('Enter a diamond amount greater than 0.', 'error');
      return;
    }
    soundEngine.playClick();
    setIsConfirmOpen(true);
  };

  const handleConfirmSendDiamonds = async () => {
    if (!recipient || parsedAmount <= 0 || isSending) return;
    soundEngine.playClick();
    setIsSending(true);

    try {
      const res = await grantOfficialFreeDiamonds({
        adminUser: currentUser,
        recipient,
        amount: parsedAmount,
        note: noteInput,
      });

      setRecipient((prev) =>
        prev && prev.uid === recipient.uid
          ? { ...prev, diamonds: res.newBalance }
          : prev
      );

      if (
        (recipient.uid === currentUser.id || recipient.uniqueId === currentUser.uniqueId) &&
        onSyncSelfDiamonds
      ) {
        onSyncSelfDiamonds(res.newBalance);
      }

      setLastGrantSuccess({
        recipientName: res.grant.recipientName,
        recipientUniqueId: res.grant.recipientUniqueId,
        amount: parsedAmount,
        newBalance: res.newBalance,
      });

      setAmountInput('');
      setNoteInput('');
      setIsConfirmOpen(false);
      soundEngine.playSuccess();
      showToast(
        `Credited +${parsedAmount.toLocaleString()} free Diamonds to ${res.grant.recipientName} (ID: ${res.grant.recipientUniqueId})`,
        'success'
      );
    } catch (err: any) {
      console.error('[OfficialDiamondGrant] Failed:', err);
      const errMsg = String(err?.message || 'Failed to grant diamonds.');
      showToast(
        errMsg.includes('permission')
          ? 'Permission denied by Firestore rules (Official Admin ID 78350001 required).'
          : errMsg,
        'error'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleManualRefreshLogs = async () => {
    if (isRefreshingLogs) return;
    soundEngine.playClick();
    setIsRefreshingLogs(true);
    try {
      const items = await fetchRecentAdminDiamondGrants(50);
      setRecentGrants(items);
    } catch {
      showToast('Could not refresh grant history', 'error');
    } finally {
      setIsRefreshingLogs(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* OFFICIAL ADMIN SECURITY BANNER */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-sky-50 via-indigo-50 to-violet-50 border border-indigo-200 shadow-xs space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Gem className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-black text-[#0F172A] truncate">
                Official Diamond Grant / Free Share
              </h3>
              <p className="text-[10px] text-[#475569] font-medium truncate">
                Direct official credit • Zero deduction from Admin wallet
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9.5px] font-black flex items-center space-x-1 shrink-0">
            <ShieldCheck className="w-3 h-3" />
            <span>ID {OFFICIAL_DIAMOND_ADMIN_ID}</span>
          </span>
        </div>
      </div>

      {/* STEP 1: RECIPIENT 8-DIGIT ID LOOKUP */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="official-diamond-recipient-id"
            className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider flex items-center space-x-1.5"
          >
            <Search className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>1. Recipient User ID (8 Digits)</span>
          </label>
          <span className="text-[10px] font-mono text-[#64748B] tabular-nums">7835xxxx</span>
        </div>

        <form onSubmit={handleCheckUser} className="flex items-center space-x-2">
          <div className="relative flex-1 min-w-0">
            <input
              id="official-diamond-recipient-id"
              type="text"
              inputMode="numeric"
              maxLength={8}
              value={recipientIdInput}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 8);
                setRecipientIdInput(digitsOnly);
                setLookupError(null);
                if (recipient && recipient.uniqueId !== digitsOnly) {
                  setRecipient(null);
                }
              }}
              placeholder="Enter 8-digit ID (e.g. 78350002)"
              className="w-full pl-3 pr-8 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-indigo-500 text-xs font-mono font-bold text-[#0F172A] placeholder-[#94A3B8] outline-none transition tabular-nums"
            />
            {recipientIdInput && (
              <button
                type="button"
                onClick={() => {
                  setRecipientIdInput('');
                  setRecipient(null);
                  setLookupError(null);
                }}
                aria-label="Clear recipient ID"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={isCheckingUser || recipientIdInput.length < 8}
            className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 disabled:opacity-50 text-white text-xs font-black flex items-center space-x-1.5 shadow-sm transition active:scale-95 cursor-pointer shrink-0"
          >
            {isCheckingUser ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>Check User</span>
          </button>
        </form>

        {lookupError && (
          <div className="flex items-start space-x-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-700 font-semibold">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <span>{lookupError}</span>
          </div>
        )}

        {/* RECIPIENT VERIFIED PREVIEW CARD */}
        {recipient && (
          <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-50/70 via-sky-50/70 to-indigo-50/70 border border-emerald-200/90 flex items-center justify-between gap-3">
            <div className="flex items-center space-x-2.5 min-w-0">
              <img
                src={recipient.avatar || DEFAULT_AVATAR_DATA_URI}
                alt={recipient.name}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = DEFAULT_AVATAR_DATA_URI;
                }}
                className="w-11 h-11 rounded-full object-cover border-2 border-white shadow-sm shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center space-x-1.5">
                  <span className="text-xs font-black text-[#0F172A] truncate">
                    {recipient.name}
                  </span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                </div>
                <div className="text-[10px] font-mono font-bold text-indigo-700 tabular-nums">
                  ID: {recipient.uniqueId}
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-[9.5px] font-bold text-[#64748B] uppercase tracking-wide">
                Current Balance
              </div>
              <div className="text-sm font-black text-sky-700 tabular-nums flex items-center justify-end space-x-1">
                <span>{recipient.diamonds.toLocaleString()}</span>
                <span>💎</span>
              </div>
            </div>
          </div>
        )}

        {lastGrantSuccess && (
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-[11px] text-emerald-800">
            <div className="flex items-center space-x-1.5 min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="font-bold truncate">
                Sent +{lastGrantSuccess.amount.toLocaleString()} 💎 to{' '}
                {lastGrantSuccess.recipientName} ({lastGrantSuccess.recipientUniqueId})
              </span>
            </div>
            <span className="text-[10px] font-mono font-black text-emerald-700 shrink-0 tabular-nums">
              New: {lastGrantSuccess.newBalance.toLocaleString()} 💎
            </span>
          </div>
        )}
      </div>

      {/* STEP 2: DIAMOND AMOUNT, QUICK PRESETS & NOTE */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="official-diamond-amount"
            className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider flex items-center space-x-1.5"
          >
            <Gem className="w-3.5 h-3.5 text-sky-500 shrink-0" />
            <span>2. Diamond Amount (No Upper Limit)</span>
          </label>
          {parsedAmount > 0 && (
            <span className="text-[10px] font-black text-emerald-700 tabular-nums">
              +{parsedAmount.toLocaleString()} 💎
            </span>
          )}
        </div>

        <input
          id="official-diamond-amount"
          type="text"
          inputMode="numeric"
          value={amountInput}
          onChange={(e) => {
            const cleaned = e.target.value.replace(/[^\d]/g, '').slice(0, 12);
            setAmountInput(cleaned);
          }}
          placeholder="Type any custom diamond amount (e.g. 250000)"
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-sky-500 text-sm font-black font-mono text-[#0F172A] placeholder-[#94A3B8] outline-none transition tabular-nums"
        />

        {/* QUICK PRESET BUTTONS */}
        <div className="grid grid-cols-5 gap-1.5">
          {DIAMOND_QUICK_PRESETS.map((preset) => {
            const isSelected = parsedAmount === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setAmountInput(String(preset));
                }}
                className={`py-2 px-1 rounded-xl text-[10.5px] font-black tabular-nums transition active:scale-95 cursor-pointer border ${
                  isSelected
                    ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white border-transparent shadow-sm'
                    : 'bg-[#F8FAFC] hover:bg-sky-50 text-[#0F172A] border-[#E2E8F0] hover:border-sky-300'
                }`}
              >
                {preset.toLocaleString()}
              </button>
            );
          })}
        </div>

        {/* OPTIONAL REASON / NOTE */}
        <div className="space-y-1.5 pt-1">
          <label
            htmlFor="official-diamond-note"
            className="text-[10.5px] font-bold text-[#475569] flex items-center space-x-1"
          >
            <FileText className="w-3 h-3 text-indigo-500" />
            <span>Reason / Note (Optional)</span>
          </label>
          <input
            id="official-diamond-note"
            type="text"
            maxLength={200}
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder='e.g. "Official Bonus", "Event Reward", "Testing"'
            className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-indigo-500 text-xs font-medium text-[#0F172A] placeholder-[#94A3B8] outline-none transition"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_NOTE_PRESETS.map((presetNote) => (
              <button
                key={presetNote}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setNoteInput(presetNote);
                }}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 text-[10px] font-bold text-indigo-700 transition cursor-pointer"
              >
                {presetNote}
              </button>
            ))}
          </div>
        </div>

        {/* BALANCE PROJECTION + SEND CTA */}
        {recipient && parsedAmount > 0 && (
          <div className="px-3 py-2 rounded-xl bg-sky-50/80 border border-sky-200 flex items-center justify-between text-[11px]">
            <span className="font-semibold text-sky-900">After Official Credit:</span>
            <span className="font-black font-mono text-sky-700 tabular-nums">
              {recipient.diamonds.toLocaleString()} →{' '}
              {(recipient.diamonds + parsedAmount).toLocaleString()} 💎
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={handleOpenConfirm}
          disabled={!recipient || parsedAmount <= 0 || isSending}
          className="w-full py-3 rounded-2xl bg-gradient-to-r from-sky-500 via-indigo-600 to-violet-600 hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-black tracking-wide shadow-md shadow-indigo-500/25 flex items-center justify-center space-x-2 active:scale-[0.98] transition cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>
            {parsedAmount > 0 && recipient
              ? `Send ${parsedAmount.toLocaleString()} Free Diamonds`
              : 'Send Free Diamonds'}
          </span>
        </button>
      </div>

      {/* STEP 3: RECENT ADMIN DIAMOND GRANTS LOG TABLE */}
      <div className="p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_4px_20px_rgba(15,23,42,0.06)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-1.5 min-w-0">
            <History className="w-4 h-4 text-indigo-600 shrink-0" />
            <h4 className="text-xs font-black text-[#0F172A] truncate">
              Recent Admin Diamond Grants
            </h4>
          </div>
          <div className="flex items-center space-x-2 shrink-0">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 tabular-nums">
              {totalDiamondsGrantedInLog.toLocaleString()} 💎
            </span>
            <button
              type="button"
              onClick={handleManualRefreshLogs}
              disabled={isRefreshingLogs}
              className="p-1.5 rounded-lg bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] transition cursor-pointer"
              aria-label="Refresh grant logs"
              title="Refresh logs"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshingLogs ? 'animate-spin text-indigo-600' : ''}`}
              />
            </button>
          </div>
        </div>

        {isLoadingLogs ? (
          <div className="py-6 flex items-center justify-center space-x-2 text-xs text-[#64748B]">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
            <span>Loading recent grants...</span>
          </div>
        ) : recentGrants.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#94A3B8] bg-[#F8FAFC] rounded-xl border border-dashed border-[#E2E8F0]">
            No official diamond grants recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[10px] font-black text-[#475569] uppercase tracking-wider">
                  <th className="py-2 px-2.5 whitespace-nowrap">Time</th>
                  <th className="py-2 px-2.5 whitespace-nowrap">Recipient ID</th>
                  <th className="py-2 px-2.5 whitespace-nowrap">Name</th>
                  <th className="py-2 px-2.5 whitespace-nowrap text-right">Amount</th>
                  <th className="py-2 px-2.5 whitespace-nowrap">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white">
                {recentGrants.map((grant) => (
                  <tr key={grant.id} className="hover:bg-[#F8FAFC] transition">
                    <td className="py-2 px-2.5 whitespace-nowrap text-[10px] text-[#64748B] tabular-nums">
                      {formatGrantTimestamp(grant.createdAtMs)}
                    </td>
                    <td className="py-2 px-2.5 whitespace-nowrap font-mono font-bold text-indigo-700 tabular-nums">
                      {grant.recipientUniqueId}
                    </td>
                    <td className="py-2 px-2.5 whitespace-nowrap">
                      <div className="flex items-center space-x-1.5 max-w-[120px]">
                        <img
                          src={grant.recipientAvatar || DEFAULT_AVATAR_DATA_URI}
                          alt={grant.recipientName}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = DEFAULT_AVATAR_DATA_URI;
                          }}
                          className="w-4 h-4 rounded-full object-cover shrink-0 border border-slate-200"
                        />
                        <span className="font-bold text-[#0F172A] truncate">
                          {grant.recipientName}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 px-2.5 whitespace-nowrap text-right font-black font-mono text-emerald-600 tabular-nums">
                      +{grant.amount.toLocaleString()} 💎
                    </td>
                    <td className="py-2 px-2.5 text-[#475569] max-w-[140px] truncate">
                      {grant.note || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CONFIRMATION DIALOG */}
      {isConfirmOpen && recipient && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm animate-in fade-in"
          onClick={() => !isSending && setIsConfirmOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white border border-[#E2E8F0] p-5 shadow-2xl space-y-4 text-[#0F172A]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center">
                  <Gem className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#0F172A]">
                    Confirm Free Diamond Grant
                  </h3>
                  <p className="text-[10px] font-semibold text-[#64748B]">
                    Official Admin ID: {OFFICIAL_DIAMOND_ADMIN_ID}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSending}
                onClick={() => setIsConfirmOpen(false)}
                className="w-7 h-7 rounded-full bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#64748B] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5 text-xs">
              <div className="flex items-center space-x-2.5">
                <img
                  src={recipient.avatar || DEFAULT_AVATAR_DATA_URI}
                  alt={recipient.name}
                  className="w-10 h-10 rounded-full object-cover border border-white shadow-xs shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-black text-[#0F172A] truncate">{recipient.name}</div>
                  <div className="text-[10.5px] font-mono font-bold text-indigo-700">
                    ID: {recipient.uniqueId}
                  </div>
                </div>
              </div>

              <div className="border-t border-[#E2E8F0] pt-2 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#64748B] font-semibold">Free Diamonds to Credit:</span>
                  <span className="font-black font-mono text-emerald-600 text-sm tabular-nums">
                    +{parsedAmount.toLocaleString()} 💎
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64748B] font-semibold">Recipient Balance:</span>
                  <span className="font-bold font-mono text-[#0F172A] tabular-nums">
                    {recipient.diamonds.toLocaleString()} →{' '}
                    {(recipient.diamonds + parsedAmount).toLocaleString()} 💎
                  </span>
                </div>
                {noteInput.trim() && (
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[#64748B] font-semibold shrink-0">Note:</span>
                    <span className="font-semibold text-[#0F172A] text-right break-words">
                      {noteInput.trim()}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[10.5px] font-bold text-emerald-800 flex items-center space-x-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Free official credit — 0 Diamonds will be deducted from your personal wallet.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isSending}
                onClick={() => setIsConfirmOpen(false)}
                className="py-2.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-xs font-bold text-[#475569] transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSending}
                onClick={handleConfirmSendDiamonds}
                className="py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:brightness-105 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center space-x-1.5 shadow-md transition cursor-pointer"
              >
                {isSending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Confirm &amp; Send</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
