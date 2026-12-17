import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  X,
  ShieldCheck,
  RefreshCw,
  Lock,
  CreditCard,
  QrCode,
  ExternalLink,
  Copy,
  Check,
  Clock,
  CheckCircle2,
  AlertCircle,
  Download,
} from 'lucide-react';
import {
  DirectUpiAppId,
  RazorpayCheckoutErrorDetail,
  RazorpayGatewayConfig,
  getSavedRazorpayGatewayConfig,
  isValidRazorpayPaymentPageUrl,
  subscribeToRazorpayGatewayConfig,
} from '../../services/razorpayRechargeService';
import {
  buildSafeOfficialUpiQrUri,
  normalizeAndValidateUtr,
  submitPaidUpiRechargeRequest,
} from '../../services/paidRechargeRequestService';
import {
  ReceiverUpiConfig,
  getSavedReceiverUpiId,
  subscribeToReceiverUpiConfig,
} from '../../services/rechargeService';
import { RAZORPAY_USER_CHECKOUT_ON_HOLD } from '../../config/rechargePacks';
import { soundEngine } from '../../utils/soundEffects';

export type UpiOptionsInitialView = 'options' | 'scanner' | 'phonepe';

interface UpiPaymentOptionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  packId?: string;
  amountInr: number;
  units: number;
  creditTarget: 'diamonds' | 'coins';
  itemLabel: string;
  orderId: string;
  userUid: string;
  userUniqueId: string;
  userName: string;
  userAvatar?: string;
  initialView?: UpiOptionsInitialView;
  initialMode?: 'razorpay' | 'upi_utr';
  initialPreferredApp?: DirectUpiAppId;
  isProcessing?: boolean;
  razorpayErrorDetail?: RazorpayCheckoutErrorDetail | null;
  onClearRazorpayError?: () => void;
  onOpenRazorpayCheckout?: (preferredApp?: DirectUpiAppId) => void | Promise<void>;
  onUtrSubmitted?: (utr: string) => void;
  onNotify?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

/**
 * Paid-Only Payment Modal (Zero Free-Credit Bypasses).
 * 1. Live Razorpay Gateway -> auto-credits ONLY on verified `pay_...` callback.
 * 2. Verified UPI QR / PhonePe + Mandatory 12-Digit UTR -> submits as `pending_verification`
 *    (0 balance added until Official Master Admin 78350001 confirms payment in bank/PhonePe).
 */
export const UpiPaymentOptionsModal: React.FC<UpiPaymentOptionsModalProps> = ({
  isOpen,
  onClose,
  packId,
  amountInr,
  units,
  creditTarget,
  itemLabel,
  userUid,
  userUniqueId,
  userName,
  userAvatar,
  initialMode = RAZORPAY_USER_CHECKOUT_ON_HOLD ? 'upi_utr' : 'razorpay',
  initialPreferredApp = 'phonepe',
  isProcessing = false,
  razorpayErrorDetail = null,
  onClearRazorpayError,
  onOpenRazorpayCheckout,
  onUtrSubmitted,
  onNotify,
}) => {
  const [activeMode, setActiveMode] = useState<'upi_utr' | 'razorpay'>(
    RAZORPAY_USER_CHECKOUT_ON_HOLD ? 'upi_utr' : initialMode
  );
  const [selectedRzpMethod, setSelectedRzpMethod] = useState<DirectUpiAppId>(initialPreferredApp);
  const [razorpayConfig, setRazorpayConfig] = useState<RazorpayGatewayConfig>(() =>
    getSavedRazorpayGatewayConfig()
  );
  const [receiverConfig, setReceiverConfig] = useState<ReceiverUpiConfig>(() =>
    getSavedReceiverUpiId()
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [utrInput, setUtrInput] = useState<string>('');
  const [isSubmittingUtr, setIsSubmittingUtr] = useState<boolean>(false);
  const [utrError, setUtrError] = useState<string | null>(null);
  const [submittedUtr, setSubmittedUtr] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveMode(RAZORPAY_USER_CHECKOUT_ON_HOLD ? 'upi_utr' : initialMode);
    setSelectedRzpMethod(initialPreferredApp);
  }, [isOpen, initialMode, initialPreferredApp]);

  useEffect(() => {
    if (!isOpen) return;
    const unsubUpi = subscribeToReceiverUpiConfig((cfg) => {
      setReceiverConfig(cfg);
    });
    const unsubRzp = subscribeToRazorpayGatewayConfig((cfg) => {
      setRazorpayConfig(cfg);
    });
    return () => {
      unsubUpi();
      unsubRzp();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setUtrInput('');
      setUtrError(null);
      setSubmittedUtr(null);
      setIsSubmittingUtr(false);
      return;
    }

    if (receiverConfig.qrImageDataUrl) {
      setQrDataUrl('');
      return;
    }

    let cancelled = false;
    const upiUri = buildSafeOfficialUpiQrUri(
      receiverConfig.upiId,
      receiverConfig.name,
      receiverConfig.rawQrString,
      receiverConfig.merchantCode,
      amountInr
    );
    QRCode.toDataURL(upiUri, {
      width: 512,
      margin: 4,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    receiverConfig.qrImageDataUrl,
    receiverConfig.upiId,
    receiverConfig.name,
    receiverConfig.rawQrString,
    receiverConfig.merchantCode,
    amountInr,
  ]);

  if (!isOpen) return null;

  const activeQrImageSrc = receiverConfig.qrImageDataUrl || qrDataUrl;
  const activeQrLabel = (receiverConfig.qrLabel || '').trim() || 'Official Payment QR';

  const currentOrigin =
    razorpayErrorDetail?.currentOrigin ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const resolvedCreditTarget: 'diamonds' | 'coins' = 'diamonds';
  const unitLabel = 'Diamonds';
  const isTestModeKey = razorpayConfig.keyId.startsWith('rzp_test_');
  const hasValidHostedLink = isValidRazorpayPaymentPageUrl(razorpayConfig.paymentPageUrl);

  const copyText = (text: string, key: string, toastMsg: string) => {
    soundEngine.playClick();
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    onNotify?.(toastMsg, 'info');
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleDownloadQr = () => {
    if (!activeQrImageSrc) return;
    soundEngine.playClick();
    const ext = /^data:image\/jpe?g/i.test(activeQrImageSrc)
      ? 'jpg'
      : /^data:image\/webp/i.test(activeQrImageSrc)
      ? 'webp'
      : 'png';
    try {
      const a = document.createElement('a');
      a.href = activeQrImageSrc;
      a.download = `chatzo-payment-qr-${amountInr}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onNotify?.(
        `QR saved! Open PhonePe, GPay, or Paytm → Scan QR → Select from Gallery & pay ₹${amountInr}.`,
        'success'
      );
    } catch {
      onNotify?.(
        `Take a screenshot of the QR code to scan from Gallery & pay ₹${amountInr}.`,
        'info'
      );
    }
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingUtr) return;
    setUtrError(null);

    const validUtr = normalizeAndValidateUtr(utrInput);
    if (!validUtr) {
      setUtrError('Enter the exact 12-digit numeric UTR / UPI Ref No. from your payment receipt.');
      return;
    }

    setIsSubmittingUtr(true);
    soundEngine.playClick();
    try {
      await submitPaidUpiRechargeRequest({
        uid: userUid,
        uniqueId: userUniqueId,
        userName,
        userAvatar,
        packId: packId || `${resolvedCreditTarget}_${amountInr}`,
        amountInr,
        units,
        creditTarget: resolvedCreditTarget,
        rawUtr: validUtr,
        paymentApp: 'Offline Payment QR',
        upiId: activeQrLabel,
      });
      setSubmittedUtr(validUtr);
      soundEngine.playSuccess();
      onUtrSubmitted?.(validUtr);
      onNotify?.(
        `Paid UTR ${validUtr} submitted! Admin will verify payment & credit ${units.toLocaleString('en-IN')} ${unitLabel}.`,
        'success'
      );
    } catch (err: any) {
      const msg = err?.message || 'Could not submit UTR. Please check and try again.';
      setUtrError(msg);
      onNotify?.(msg, 'error');
    } finally {
      setIsSubmittingUtr(false);
    }
  };

  const triggerRazorpayGateway = (preferredApp: DirectUpiAppId) => {
    if (isProcessing) return;
    soundEngine.playClick();
    setSelectedRzpMethod(preferredApp);
    onClearRazorpayError?.();
    onOpenRazorpayCheckout?.(preferredApp);
  };

  return (
    <div
      className="fixed inset-0 z-[140] bg-slate-900/50 backdrop-blur-md flex items-end sm:items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150 select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.22)] overflow-hidden border border-[#E2E8F0] max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP BRANDED HEADER */}
        <div className="bg-gradient-to-r from-[#6366F1] via-[#7C3AED] to-[#8B5CF6] px-4 py-3.5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center font-black text-base shrink-0">
              C
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <h3 className="text-sm font-black tracking-wide truncate">Chatzo Paid Recharge</h3>
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 uppercase">
                  PAID ONLY
                </span>
              </div>
              <p className="text-[11px] text-indigo-100 truncate">{itemLabel}</p>
            </div>
          </div>

          <div className="flex items-center space-x-2.5 shrink-0">
            <div className="text-right tabular-nums">
              <div className="text-[10px] text-indigo-100 font-semibold leading-tight">
                Exact Amount
              </div>
              <div className="text-base font-black text-white leading-tight">
                ₹{amountInr.toLocaleString('en-IN')}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close payment options"
              className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* METHOD SWITCHER TABS (ONLY SHOWN WHEN RAZORPAY IS ACTIVE) */}
        {!RAZORPAY_USER_CHECKOUT_ON_HOLD && (
          <div className="px-4 pt-3 pb-2 bg-[#F8FAFC] border-b border-[#E2E8F0] grid grid-cols-2 gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveMode('razorpay');
              }}
              className={`py-2 px-2.5 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1.5 transition cursor-pointer ${
                activeMode === 'razorpay'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'bg-white text-[#64748B] border border-[#E2E8F0]'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5 shrink-0" />
              <span>Razorpay Gateway</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveMode('upi_utr');
              }}
              className={`py-2 px-2.5 rounded-xl text-[11px] font-black flex items-center justify-center space-x-1.5 transition cursor-pointer ${
                activeMode === 'upi_utr'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm'
                  : 'bg-white text-[#64748B] border border-[#E2E8F0]'
              }`}
            >
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              <span>Offline Payment QR</span>
            </button>
          </div>
        )}

        {/* BODY */}
        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          {submittedUtr ? (
            <div className="py-4 text-center space-y-3.5">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                <Clock className="w-7 h-7" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg inline-block">
                  Pending Admin Verification
                </span>
                <h4 className="text-base font-black text-[#0F172A] mt-2">
                  Pending Admin Verification
                </h4>
                <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                  Your ₹{amountInr.toLocaleString('en-IN')} Offline Payment QR request for{' '}
                  <strong className="text-[#0F172A]">
                    {units.toLocaleString('en-IN')} {unitLabel}
                  </strong>{' '}
                  has been saved. Admin (ID 78350001) will verify your UTR and credit your wallet.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1.5 text-left tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">12-Digit UTR:</span>
                  <strong className="font-mono text-[#0F172A]">{submittedUtr}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Pack &amp; Amount:</span>
                  <strong className="text-[#0F172A]">
                    ₹{amountInr.toLocaleString('en-IN')} • +{units.toLocaleString('en-IN')} {unitLabel}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Status:</span>
                  <strong className="text-amber-600">Pending Admin Verification</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs uppercase tracking-wider cursor-pointer active:scale-98 transition"
              >
                Done • Track Status in Wallet
              </button>
            </div>
          ) : RAZORPAY_USER_CHECKOUT_ON_HOLD || activeMode === 'upi_utr' ? (
            receiverConfig.offlineUpiEnabled === false ? (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-2.5">
                <AlertCircle className="w-7 h-7 text-amber-600 mx-auto" />
                <div className="text-xs font-black text-amber-950">
                  Offline Payment QR Temporarily Paused
                </div>
                <p className="text-[11px] text-amber-800 leading-snug">
                  {RAZORPAY_USER_CHECKOUT_ON_HOLD
                    ? 'Admin has temporarily paused manual QR verification. Please check back shortly.'
                    : 'Admin has paused manual UPI verification. Please complete your recharge via Razorpay Gateway.'}
                </p>
                {!RAZORPAY_USER_CHECKOUT_ON_HOLD && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveMode('razorpay');
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-black cursor-pointer"
                  >
                    Switch to Razorpay Gateway
                  </button>
                )}
              </div>
            ) : (
            <>
              {!RAZORPAY_USER_CHECKOUT_ON_HOLD && razorpayErrorDetail && (
                <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start justify-between gap-2 animate-in fade-in duration-150">
                  <div className="flex items-start space-x-2 min-w-0">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-[10.5px] text-amber-950 leading-snug">
                      <strong>Offline Payment QR (Manual Verify):</strong>{' '}
                      {razorpayErrorDetail.isDomainBlocked
                        ? 'Razorpay live checkout is waiting for website approval. Scan or Save the Official Payment QR below to pay and submit your 12-digit UTR.'
                        : razorpayErrorDetail.message}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveMode('razorpay')}
                    className="text-[10px] font-black text-indigo-700 hover:underline shrink-0 cursor-pointer"
                  >
                    Razorpay
                  </button>
                </div>
              )}

              {/* SELECTED PACK & REWARD SUMMARY */}
              <div className="p-3 rounded-2xl bg-gradient-to-r from-indigo-50 via-violet-50 to-sky-50 border border-indigo-200 flex items-center justify-between gap-2 tabular-nums">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wide text-indigo-700">
                    Offline Payment QR (Manual Verify)
                  </div>
                  <div className="text-sm font-black text-[#0F172A]">
                    ₹{amountInr.toLocaleString('en-IN')} Pack
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-semibold text-[#64748B]">Wallet Credit</div>
                  <div className="text-sm font-black text-emerald-700">
                    +{units.toLocaleString('en-IN')} {unitLabel}
                  </div>
                </div>
              </div>

              {/* STEP 1: QR-ONLY PAYMENT CARD (NO PLAIN-TEXT UPI ID) */}
              <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-[#0F172A] uppercase tracking-wide">
                    Step 1: Scan or Save QR • ₹{amountInr.toLocaleString('en-IN')}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(String(amountInr), 'amt', `Amount ₹${amountInr} copied!`)
                    }
                    className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-black text-[10px] flex items-center space-x-1 cursor-pointer"
                  >
                    {copiedKey === 'amt' ? (
                      <Check className="w-3 h-3 text-emerald-700" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>Copy ₹{amountInr}</span>
                  </button>
                </div>

                {/* Centered High-Contrast QR Image Card */}
                <div className="bg-white p-3.5 rounded-2xl border border-[#E2E8F0] flex flex-col items-center text-center space-y-2.5">
                  <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[10.5px] font-black text-emerald-800">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{activeQrLabel}</span>
                  </div>

                  <div className="w-44 h-44 sm:w-48 sm:h-48 rounded-2xl bg-white border border-slate-200 flex items-center justify-center p-2 shadow-xs overflow-hidden">
                    {activeQrImageSrc ? (
                      <img
                        src={activeQrImageSrc}
                        alt="Chatzo Official Payment QR"
                        className="w-full h-full object-contain rounded-xl"
                      />
                    ) : (
                      <QrCode className="w-16 h-16 text-slate-400" />
                    )}
                  </div>

                  {activeQrImageSrc && (
                    <button
                      type="button"
                      onClick={handleDownloadQr}
                      className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center justify-center space-x-1.5 shadow-sm cursor-pointer active:scale-98 transition"
                    >
                      <Download className="w-4 h-4" />
                      <span>Save QR</span>
                    </button>
                  )}

                  <p className="text-[10.5px] text-[#64748B] leading-snug max-w-xs">
                    Scan this QR or tap <strong className="text-[#0F172A]">Save QR</strong>, open
                    PhonePe, GPay, Paytm, or any UPI app →{' '}
                    <strong className="text-[#0F172A]">Scan from Gallery</strong> &amp; pay exact{' '}
                    <strong className="text-indigo-700">₹{amountInr.toLocaleString('en-IN')}</strong>.
                  </p>
                </div>
              </div>

              {/* STEP 2: MANDATORY 12-DIGIT UTR SUBMISSION (ZERO INSTANT FREE CREDIT) */}
              <form
                onSubmit={handleSubmitUtr}
                className="p-3.5 rounded-2xl bg-white border-2 border-indigo-100 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black text-[#0F172A] uppercase tracking-wide flex items-center space-x-1">
                    <Lock className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Step 2: 12-Digit UTR / Reference Number</span>
                  </label>
                  <span className="text-[9.5px] font-black text-rose-600 uppercase">Required</span>
                </div>

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  value={utrInput}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 12);
                    setUtrInput(digits);
                    setUtrError(null);
                  }}
                  placeholder="Enter 12-digit UTR / Ref No. (e.g. 434192837465)"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#6366F1] text-sm font-mono font-bold text-[#0F172A] placeholder-[#94A3B8] outline-none tracking-wider tabular-nums"
                />

                {utrError && (
                  <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-700 flex items-start space-x-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{utrError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmittingUtr || utrInput.length !== 12}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 disabled:opacity-45 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-indigo-500/20 flex items-center justify-center space-x-2 cursor-pointer active:scale-98 transition"
                >
                  {isSubmittingUtr ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Submit UTR for Verification</span>
                    </>
                  )}
                </button>

                <p className="text-[10px] text-[#64748B] text-center leading-snug">
                  No free credit — {units.toLocaleString('en-IN')} {unitLabel} are credited ONLY after Admin confirms your ₹{amountInr} payment UTR.
                </p>
              </form>
            </>
            )
          ) : (
            <>
              <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-between gap-2">
                <div className="flex items-start space-x-2.5 min-w-0">
                  <Lock className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-indigo-900 font-semibold leading-snug">
                    Razorpay Instant Gateway: Auto-credits {units.toLocaleString('en-IN')} {unitLabel} immediately after verified payment.
                  </p>
                </div>
                <span
                  className={`text-[9px] font-black px-2 py-0.5 rounded-full shrink-0 border ${
                    isTestModeKey
                      ? 'bg-amber-100 text-amber-800 border-amber-300'
                      : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  }`}
                >
                  {isTestModeKey ? 'TEST' : 'LIVE'}
                </span>
              </div>

              {/* Preferred Razorpay Channel Quick Pills */}
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'phonepe', label: 'PhonePe' },
                    { id: 'gpay', label: 'GPay' },
                    { id: 'paytm', label: 'Paytm' },
                    { id: 'upi', label: 'Cards / UPI' },
                  ] as const
                ).map((item) => {
                  const active = selectedRzpMethod === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isProcessing}
                      onClick={() => triggerRazorpayGateway(item.id)}
                      className={`py-2 px-1.5 rounded-xl text-[10.5px] font-black border transition cursor-pointer active:scale-95 ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:border-indigo-300'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={isProcessing}
                onClick={() => triggerRazorpayGateway(selectedRzpMethod)}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#5f259f] via-[#6d28d9] to-[#4c1d95] hover:brightness-110 disabled:opacity-50 active:scale-[0.98] transition text-white shadow-lg shadow-purple-900/20 flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-white text-[#5f259f] flex items-center justify-center font-black text-base shrink-0">
                    ₹
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-sm font-black text-white">
                      {isProcessing
                        ? 'Opening Razorpay Checkout...'
                        : `Pay ₹${amountInr.toLocaleString('en-IN')} via Razorpay`}
                    </div>
                    <div className="text-[11px] text-purple-100 truncate">
                      PhonePe • GPay • Paytm • UPI QR • Cards
                    </div>
                  </div>
                </div>
                {isProcessing ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-white shrink-0" />
                ) : (
                  <ExternalLink className="w-4 h-4 text-white shrink-0" />
                )}
              </button>

              {razorpayErrorDetail && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-start space-x-2 text-rose-800">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div className="text-[11px] font-bold leading-snug">
                      {razorpayErrorDetail.message}
                    </div>
                  </div>

                  {razorpayErrorDetail.isDomainBlocked && (
                    <div className="space-y-1.5 pt-1 border-t border-rose-200/80 text-[10px] text-rose-900">
                      <p className="leading-snug">
                        <strong>Fix 1 (Razorpay Live Whitelist):</strong> Open Razorpay Dashboard →{' '}
                        <strong>Account &amp; Settings → Website &amp; App Settings</strong> and register this website URL
                        {razorpayErrorDetail.inIframe
                          ? ' (also open Chatzo directly in a standalone browser tab outside the preview iframe).'
                          : '.'}
                      </p>
                      <p className="leading-snug">
                        <strong>Fix 2 (Admin Test/Key Switch):</strong> Master Admin (78350001) can switch to a Razorpay Test Key (<code>rzp_test_...</code>) inside Admin Console → Paid Recharges.
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => triggerRazorpayGateway(selectedRzpMethod)}
                      className="py-2 px-2.5 rounded-xl bg-white border border-rose-300 text-rose-800 font-black text-[10.5px] cursor-pointer hover:bg-rose-100/50"
                    >
                      Retry Razorpay
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setActiveMode('upi_utr');
                      }}
                      className="py-2 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10.5px] cursor-pointer"
                    >
                      Offline Payment QR →
                    </button>
                  </div>
                </div>
              )}

              {hasValidHostedLink && razorpayConfig.paymentPageUrl && (
                <a
                  href={razorpayConfig.paymentPageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-black text-[11px] flex items-center justify-between transition"
                >
                  <span>Open Official Razorpay Payment Link</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              {currentOrigin && (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
                  <div className="text-[10.5px] font-black text-amber-900 flex items-center justify-between">
                    <span>Razorpay Registered Website URL</span>
                    <span className="text-[9px] font-mono text-amber-700">{razorpayConfig.keyId}</span>
                  </div>
                  <p className="text-[10px] text-amber-800 leading-snug">
                    For Live payments, make sure this exact URL is added under Razorpay Dashboard → Account &amp; Settings → Website &amp; App Settings:
                  </p>
                  <div className="flex items-center justify-between bg-white border border-amber-200 rounded-xl px-2.5 py-1.5">
                    <span className="text-[10px] font-mono text-slate-700 truncate">
                      {currentOrigin}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(currentOrigin, 'origin', 'Live website URL copied for Razorpay Dashboard!')
                      }
                      className="ml-2 text-[10px] font-black text-indigo-600 shrink-0 cursor-pointer flex items-center space-x-0.5"
                    >
                      {copiedKey === 'origin' ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedKey === 'origin' ? 'Copied' : 'Copy URL'}</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          <div className="flex items-center justify-center pt-1 text-[10px] text-slate-500 space-x-1 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>100% Paid-Only Recharge • Zero Unverified Credit</span>
          </div>
        </div>
      </div>
    </div>
  );
};
