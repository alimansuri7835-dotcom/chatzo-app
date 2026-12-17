import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Copy,
  Check,
  Loader2,
  ShieldCheck,
  IndianRupee,
  RefreshCw,
  QrCode,
  Upload,
  CreditCard,
  Trash2,
} from 'lucide-react';
import { User } from '../../types';
import {
  PaidRechargeRequest,
  subscribeToAllRechargeRequestsForAdmin,
  approvePaidRechargeRequestByAdmin,
  rejectPaidRechargeRequestByAdmin,
  isOfficialRechargeAdmin,
  isPendingRechargeStatus,
} from '../../services/paidRechargeRequestService';
import {
  compressQrImageFileToDataUrl,
  decodeUpiQrFromImageFile,
  getSavedReceiverUpiId,
  saveGlobalReceiverUpiConfig,
  subscribeToReceiverUpiConfig,
} from '../../services/rechargeService';
import {
  getSavedRazorpayGatewayConfig,
  saveGlobalRazorpayGatewayConfig,
  subscribeToRazorpayGatewayConfig,
} from '../../services/razorpayRechargeService';
import { soundEngine } from '../../utils/soundEffects';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

interface AdminPaidRechargeRequestsSectionProps {
  currentUser: User;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  onPendingCountChange?: (count: number) => void;
}

export const AdminPaidRechargeRequestsSection: React.FC<
  AdminPaidRechargeRequestsSectionProps
> = ({ currentUser, showToast, onPendingCountChange }) => {
  const [requests, setRequests] = useState<PaidRechargeRequest[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectReasonMap, setRejectReasonMap] = useState<Record<string, string>>({});
  const [copiedUtr, setCopiedUtr] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'pending' | 'processed' | 'all'>(
    'pending'
  );
  const [showQrConfig, setShowQrConfig] = useState<boolean>(false);
  const [upiIdInput, setUpiIdInput] = useState<string>(() => getSavedReceiverUpiId().upiId);
  const [upiNameInput, setUpiNameInput] = useState<string>(() => getSavedReceiverUpiId().name);
  const [merchantCodeInput, setMerchantCodeInput] = useState<string>(
    () => getSavedReceiverUpiId().merchantCode || ''
  );
  const [rawQrInput, setRawQrInput] = useState<string>(
    () => getSavedReceiverUpiId().rawQrString || ''
  );
  const [qrImageInput, setQrImageInput] = useState<string>(
    () => getSavedReceiverUpiId().qrImageDataUrl || ''
  );
  const [qrLabelInput, setQrLabelInput] = useState<string>(
    () => getSavedReceiverUpiId().qrLabel || ''
  );
  const [offlineUpiEnabled, setOfflineUpiEnabled] = useState<boolean>(
    () => getSavedReceiverUpiId().offlineUpiEnabled !== false
  );
  const [isUploadingQr, setIsUploadingQr] = useState<boolean>(false);
  const [isSavingQr, setIsSavingQr] = useState<boolean>(false);
  const [showRzpConfig, setShowRzpConfig] = useState<boolean>(false);
  const [rzpKeyInput, setRzpKeyInput] = useState<string>(
    () => getSavedRazorpayGatewayConfig().keyId
  );
  const [rzpLinkInput, setRzpLinkInput] = useState<string>(
    () => getSavedRazorpayGatewayConfig().paymentPageUrl || ''
  );
  const [rzpEnabled, setRzpEnabled] = useState<boolean>(
    () => getSavedRazorpayGatewayConfig().enabled
  );
  const [isSavingRzp, setIsSavingRzp] = useState<boolean>(false);

  const isAuthorized = isOfficialRechargeAdmin(currentUser);

  useEffect(() => {
    if (!isAuthorized) return;
    const unsubCfg = subscribeToReceiverUpiConfig((cfg) => {
      setUpiIdInput(cfg.upiId);
      setUpiNameInput(cfg.name);
      setMerchantCodeInput(cfg.merchantCode || '');
      setRawQrInput(cfg.rawQrString || '');
      setQrImageInput(cfg.qrImageDataUrl || '');
      setQrLabelInput(cfg.qrLabel || '');
      setOfflineUpiEnabled(cfg.offlineUpiEnabled !== false);
    });
    const unsubRzp = subscribeToRazorpayGatewayConfig((cfg) => {
      setRzpKeyInput(cfg.keyId);
      setRzpLinkInput(cfg.paymentPageUrl || '');
      setRzpEnabled(cfg.enabled);
    });
    return () => {
      unsubCfg();
      unsubRzp();
    };
  }, [isAuthorized]);

  useEffect(() => {
    if (!isAuthorized) {
      setRequests([]);
      setIsLoading(false);
      onPendingCountChange?.(0);
      return;
    }

    const unsub = subscribeToAllRechargeRequestsForAdmin((items) => {
      setRequests(items);
      setIsLoading(false);
      const pendingCount = items.filter((r) => isPendingRechargeStatus(r.status)).length;
      onPendingCountChange?.(pendingCount);
    });
    return () => unsub();
  }, [isAuthorized, onPendingCountChange]);

  if (!isAuthorized) {
    return (
      <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-2">
        <p className="text-xs font-black text-rose-700">
          Restricted to Official Master Admin (ID 78350001)
        </p>
      </div>
    );
  }

  const pendingList = requests.filter((r) => isPendingRechargeStatus(r.status));
  const processedList = requests.filter((r) => !isPendingRechargeStatus(r.status));
  const visibleList =
    filterStatus === 'pending'
      ? pendingList
      : filterStatus === 'processed'
      ? processedList
      : requests;

  const handleCopyUtr = (utr: string) => {
    soundEngine.playClick();
    navigator.clipboard?.writeText(utr).catch(() => {});
    setCopiedUtr(utr);
    showToast(`Copied UTR ${utr}`, 'info');
    window.setTimeout(() => {
      setCopiedUtr((prev) => (prev === utr ? null : prev));
    }, 1500);
  };

  const handleApprove = async (req: PaidRechargeRequest) => {
    if (processingId) return;
    soundEngine.playClick();
    setProcessingId(req.id);
    try {
      const result = await approvePaidRechargeRequestByAdmin({
        requestId: req.id,
        adminUid: currentUser.id,
        adminUniqueId: currentUser.uniqueId || '78350001',
        adminEmail: currentUser.email,
      });
      soundEngine.playSuccess();
      const unitLabel = 'Diamonds';
      showToast(
        `✅ Approved ₹${req.amountInr} (UTR ${req.utr}) & credited +${result.units.toLocaleString('en-IN')} ${unitLabel} to ${req.userName}!`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Could not approve recharge request.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (req: PaidRechargeRequest) => {
    if (processingId) return;
    soundEngine.playClick();
    setProcessingId(req.id);
    try {
      const reason =
        rejectReasonMap[req.id]?.trim() ||
        'UTR payment not found in official UPI account.';
      await rejectPaidRechargeRequestByAdmin({
        requestId: req.id,
        reason,
        adminUid: currentUser.id,
        adminUniqueId: currentUser.uniqueId || '78350001',
        adminEmail: currentUser.email,
      });
      showToast(`❌ Rejected UTR ${req.utr} (0 balance added).`, 'info');
    } catch (err: any) {
      showToast(err?.message || 'Could not reject recharge request.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Header Card */}
      <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-indigo-50 border border-emerald-200 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <IndianRupee className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-black text-[#0F172A] uppercase tracking-wide">
                Paid UPI Recharge Verification
              </h3>
              <p className="text-[10px] text-[#64748B]">
                Verify 12-digit UTR in PhonePe/Bank before approving • Zero free credits
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-[10px] font-black tabular-nums">
            {pendingList.length} Pending
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => setFilterStatus('pending')}
            className={`py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer ${
              filterStatus === 'pending'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white text-[#64748B] border border-[#E2E8F0]'
            }`}
          >
            Pending ({pendingList.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('processed')}
            className={`py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer ${
              filterStatus === 'processed'
                ? 'bg-slate-800 text-white shadow-xs'
                : 'bg-white text-[#64748B] border border-[#E2E8F0]'
            }`}
          >
            Processed ({processedList.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('all')}
            className={`py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer ${
              filterStatus === 'all'
                ? 'bg-[#6366F1] text-white shadow-xs'
                : 'bg-white text-[#64748B] border border-[#E2E8F0]'
            }`}
          >
            All ({requests.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowQrConfig((v) => !v)}
          className="w-full mt-1 py-1.5 px-3 rounded-xl bg-white hover:bg-slate-50 border border-[#E2E8F0] text-[10.5px] font-bold text-[#334155] flex items-center justify-between cursor-pointer"
        >
          <span className="flex items-center space-x-1.5 truncate">
            <QrCode className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="truncate">
              Official Payment QR Setup (
              {qrLabelInput
                ? qrLabelInput
                : qrImageInput
                ? 'Custom QR Active'
                : 'QR-Only Mode'}
              )
            </span>
          </span>
          <span className="text-indigo-600 font-black shrink-0 ml-2">
            {showQrConfig ? 'Hide' : 'Upload / Edit QR'}
          </span>
        </button>

        {showQrConfig && (
          <div className="p-3 rounded-xl bg-white border border-indigo-200 space-y-2.5 text-left">
            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-900 leading-snug">
              <strong>QR-Only Mode Active:</strong> Users only see your uploaded Payment QR image
              and a <strong>Save QR</strong> button — plain-text UPI IDs are completely hidden.
            </div>

            {qrImageInput && (
              <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3">
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="w-16 h-16 rounded-xl bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0 overflow-hidden">
                    <img
                      src={qrImageInput}
                      alt="Uploaded Official Payment QR"
                      className="w-full h-full object-contain rounded-lg"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-[#0F172A] truncate">
                      {qrLabelInput || 'Uploaded Payment QR'}
                    </div>
                    <div className="text-[10px] text-emerald-700 font-semibold">
                      Live QR image ready for users
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setQrImageInput('');
                  }}
                  className="px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[10px] font-black flex items-center space-x-1 shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Remove</span>
                </button>
              </div>
            )}

            <label className="w-full py-2.5 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-dashed border-indigo-300 text-indigo-800 text-[11px] font-black flex items-center justify-center space-x-1.5 cursor-pointer">
              {isUploadingQr ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>
                {isUploadingQr
                  ? 'Uploading QR Image...'
                  : qrImageInput
                  ? 'Replace Payment QR Image (HDFC / Bank / UPI QR)'
                  : 'Upload Payment QR Image (HDFC / Bank / UPI QR)'}
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={isUploadingQr}
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setIsUploadingQr(true);
                  try {
                    const compressedQrDataUrl = await compressQrImageFileToDataUrl(file);
                    const decoded = await decodeUpiQrFromImageFile(file).catch(() => null);
                    const nextUpi = decoded?.upiId || upiIdInput;
                    const nextName = decoded?.name || upiNameInput;
                    const nextMc = decoded?.merchantCode || merchantCodeInput;
                    const nextRawQr = decoded?.rawQrString || rawQrInput;

                    setQrImageInput(compressedQrDataUrl);
                    if (decoded) {
                      setUpiIdInput(nextUpi);
                      setUpiNameInput(nextName);
                      setMerchantCodeInput(nextMc);
                      setRawQrInput(nextRawQr);
                    }

                    await saveGlobalReceiverUpiConfig(
                      {
                        upiId: nextUpi,
                        name: nextName,
                        merchantCode: nextMc,
                        rawQrString: nextRawQr,
                        qrImageDataUrl: compressedQrDataUrl,
                        qrLabel: qrLabelInput.trim(),
                        offlineUpiEnabled,
                      },
                      currentUser
                    );
                    soundEngine.playSuccess();
                    showToast('Payment QR image uploaded & live for all users!', 'success');
                  } catch (err: any) {
                    showToast(err?.message || 'Could not upload QR image.', 'error');
                  } finally {
                    setIsUploadingQr(false);
                  }
                }}
              />
            </label>

            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-700 uppercase">
                Safe QR Display Label (Shown Above QR — Never Put UPI ID Here)
              </label>
              <input
                type="text"
                value={qrLabelInput}
                onChange={(e) => setQrLabelInput(e.target.value.slice(0, 80))}
                maxLength={80}
                placeholder="e.g. HDFC Bank - 7629"
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-bold text-[#0F172A] outline-none"
              />
            </div>

            <label className="flex items-center justify-between text-[11px] font-bold text-slate-700 bg-[#F8FAFC] px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] cursor-pointer">
              <span>Enable Offline Payment QR Fallback for Users</span>
              <input
                type="checkbox"
                checked={offlineUpiEnabled}
                onChange={(e) => setOfflineUpiEnabled(e.target.checked)}
                className="accent-emerald-600 w-4 h-4 cursor-pointer"
              />
            </label>

            <button
              type="button"
              disabled={isSavingQr || isUploadingQr}
              onClick={async () => {
                setIsSavingQr(true);
                try {
                  await saveGlobalReceiverUpiConfig(
                    {
                      upiId: upiIdInput,
                      name: upiNameInput,
                      merchantCode: merchantCodeInput,
                      rawQrString: rawQrInput,
                      qrImageDataUrl: qrImageInput,
                      qrLabel: qrLabelInput.trim(),
                      offlineUpiEnabled,
                    },
                    currentUser
                  );
                  soundEngine.playSuccess();
                  showToast('Live Payment QR settings saved for all users!', 'success');
                  setShowQrConfig(false);
                } catch (err: any) {
                  showToast(err?.message || 'Failed to save Payment QR settings.', 'error');
                } finally {
                  setIsSavingQr(false);
                }
              }}
              className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-50"
            >
              {isSavingQr ? 'Saving...' : 'Save Live Payment QR Settings'}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowRzpConfig((v) => !v)}
          className="w-full mt-1 py-1.5 px-3 rounded-xl bg-white hover:bg-slate-50 border border-[#E2E8F0] text-[10.5px] font-bold text-[#334155] flex items-center justify-between cursor-pointer"
        >
          <span className="flex items-center space-x-1.5 truncate">
            <CreditCard className="w-3.5 h-3.5 text-purple-600 shrink-0" />
            <span className="truncate">
              Razorpay Gateway ({rzpKeyInput.startsWith('rzp_test_') ? 'TEST' : 'LIVE'} •{' '}
              {rzpKeyInput})
            </span>
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-black shrink-0">
              ON HOLD
            </span>
          </span>
          <span className="text-purple-600 font-black shrink-0 ml-2">
            {showRzpConfig ? 'Hide' : 'Configure'}
          </span>
        </button>

        {showRzpConfig && (
          <div className="p-3 rounded-xl bg-white border border-purple-200 space-y-2.5 text-left">
            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-900 leading-snug">
              <strong>Currently On Hold (Hidden from Users):</strong> Users see only Offline Payment
              QR + 12-Digit UTR verification until Razorpay is ready to enable.
            </div>
            <div className="text-[10.5px] text-slate-600 leading-snug">
              Live Key (<code>rzp_live_...</code>) works once this app URL is added in{' '}
              <strong>Razorpay Dashboard → Account &amp; Settings → Website &amp; App Settings</strong>.
              For instant testing on any preview domain, enter a Razorpay Test Key (
              <code>rzp_test_...</code>).
            </div>

            {typeof window !== 'undefined' && window.location.origin && (
              <div className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                <span className="text-[10px] font-mono text-amber-950 truncate">
                  {window.location.origin}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const origin = window.location.origin;
                    navigator.clipboard?.writeText(origin).catch(() => {});
                    soundEngine.playClick();
                    showToast('App website URL copied for Razorpay Dashboard!', 'info');
                  }}
                  className="ml-2 text-[10px] font-black text-indigo-700 shrink-0 cursor-pointer flex items-center space-x-1"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy URL</span>
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-700 uppercase">
                Razorpay Public Key ID (rzp_live_... or rzp_test_...)
              </label>
              <input
                type="text"
                value={rzpKeyInput}
                onChange={(e) => setRzpKeyInput(e.target.value.trim())}
                placeholder="rzp_live_... or rzp_test_..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-mono font-bold text-[#0F172A] outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-700 uppercase">
                Optional Official Razorpay Payment Link (https://rzp.io/...)
              </label>
              <input
                type="url"
                value={rzpLinkInput}
                onChange={(e) => setRzpLinkInput(e.target.value)}
                placeholder="https://pages.razorpay.com/... or https://rzp.io/..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-mono text-[#0F172A] outline-none"
              />
            </div>

            <label className="flex items-center justify-between text-[11px] font-bold text-slate-700 bg-[#F8FAFC] px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] cursor-pointer">
              <span>Enable Razorpay Checkout for All Users</span>
              <input
                type="checkbox"
                checked={rzpEnabled}
                onChange={(e) => setRzpEnabled(e.target.checked)}
                className="accent-purple-600 w-4 h-4 cursor-pointer"
              />
            </label>

            <button
              type="button"
              disabled={isSavingRzp}
              onClick={async () => {
                setIsSavingRzp(true);
                try {
                  await saveGlobalRazorpayGatewayConfig(
                    {
                      keyId: rzpKeyInput,
                      merchantName: 'Chatzo',
                      paymentPageUrl: rzpLinkInput.trim(),
                      enabled: rzpEnabled,
                    },
                    currentUser
                  );
                  soundEngine.playSuccess();
                  showToast('Live Razorpay Gateway settings saved for all users!', 'success');
                  setShowRzpConfig(false);
                } catch (err: any) {
                  showToast(err?.message || 'Could not save Razorpay settings.', 'error');
                } finally {
                  setIsSavingRzp(false);
                }
              }}
              className="w-full py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-50"
            >
              {isSavingRzp ? 'Saving...' : 'Save Live Razorpay Settings'}
            </button>
          </div>
        )}
      </div>

      {/* Request List */}
      {isLoading ? (
        <div className="py-10 flex items-center justify-center text-[#64748B] text-xs space-x-2">
          <RefreshCw className="w-4 h-4 animate-spin text-[#6366F1]" />
          <span>Loading live UPI requests...</span>
        </div>
      ) : visibleList.length === 0 ? (
        <div className="py-10 text-center rounded-2xl bg-white border border-[#E2E8F0] space-y-1.5">
          <ShieldCheck className="w-8 h-8 text-emerald-500 mx-auto" />
          <div className="text-xs font-black text-[#0F172A]">
            {filterStatus === 'pending'
              ? 'No Pending Paid Recharges'
              : filterStatus === 'processed'
              ? 'No Processed Recharges Yet'
              : 'No Paid Recharge Requests Yet'}
          </div>
          <p className="text-[10.5px] text-[#64748B]">
            New Offline UPI UTR submissions will appear here instantly in real time.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleList.map((req) => {
            const isPending = isPendingRechargeStatus(req.status);
            const isBusy = processingId === req.id;
            const utrVal = req.utrNumber || req.utr;
            const unitsVal = req.coinsOrDiamondsToCredit || req.units;
            const displayUserId = req.userId || req.uniqueId || req.uid.slice(0, 8);
            const unitLabel = '💎 Diamonds';
            const timeLabel = req.createdAtMs
              ? new Date(req.createdAtMs).toLocaleString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '';

            return (
              <div
                key={req.id}
                className={`p-3.5 rounded-2xl border bg-white space-y-2.5 shadow-xs ${
                  isPending
                    ? 'border-amber-300'
                    : req.status === 'approved'
                    ? 'border-emerald-200'
                    : 'border-rose-200'
                }`}
              >
                {/* User + Amount Row */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <img
                      src={req.userAvatar || DEFAULT_AVATAR_DATA_URI}
                      alt={req.userName}
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_AVATAR_DATA_URI;
                      }}
                      className="w-9 h-9 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#0F172A] truncate">
                        {req.userName}
                      </div>
                      <div className="text-[10px] font-mono text-[#64748B] truncate">
                        ID: {displayUserId} • {req.packId} • {timeLabel}
                      </div>
                    </div>
                  </div>

                  <div className="text-right tabular-nums shrink-0">
                    <div className="text-sm font-black text-emerald-700">
                      ₹{Number(req.amountInr || 0).toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] font-bold text-indigo-700">
                      +{Number(unitsVal || 0).toLocaleString('en-IN')} {unitLabel}
                    </div>
                  </div>
                </div>

                {/* 12-Digit UTR Row */}
                <div className="flex items-center justify-between bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5">
                  <div className="text-[11px] font-mono font-bold text-[#0F172A] truncate">
                    UTR: <span className="text-indigo-700">{utrVal}</span>
                    <span className="ml-2 text-[9.5px] font-sans text-[#64748B]">
                      ({req.paymentApp || 'Offline UPI'})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyUtr(utrVal)}
                    className="ml-2 text-[10px] font-black text-indigo-600 hover:text-indigo-800 flex items-center space-x-0.5 shrink-0 cursor-pointer"
                  >
                    {copiedUtr === utrVal ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedUtr === utrVal ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                {isPending ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={rejectReasonMap[req.id] || ''}
                      onChange={(e) =>
                        setRejectReasonMap((prev) => ({
                          ...prev,
                          [req.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional rejection reason if payment not received..."
                      className="w-full px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#0F172A] placeholder-[#94A3B8] outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={Boolean(processingId)}
                        onClick={() => handleApprove(req)}
                        className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-black flex items-center justify-center space-x-1 cursor-pointer active:scale-95 transition"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(processingId)}
                        onClick={() => handleReject(req)}
                        className="py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-50 text-rose-700 text-[11px] font-black flex items-center justify-center space-x-1 cursor-pointer active:scale-95 transition"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-[10.5px] font-bold pt-0.5">
                    <span
                      className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-lg ${
                        req.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {req.status === 'approved' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      <span>
                        {req.status === 'approved' ? 'Approved & Credited' : 'Rejected'}
                      </span>
                    </span>
                    {req.rejectionReason && (
                      <span className="text-rose-600 truncate max-w-[180px]">
                        {req.rejectionReason}
                      </span>
                    )}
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
