import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  X,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  Gem,
  RefreshCw,
  Lock,
  CreditCard,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { auth } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { openRazorpayStandardCheckout } from '../../services/razorpayRechargeService';
import { RECHARGE_PACKS_MATRIX } from '../../config/rechargePacks';

interface RealUpiPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  coinsAmount: number;
  inrAmount: number;
  packageName?: string;
  isCustomRecharge?: boolean;
}

/**
 * Paid-Only Razorpay Recharge Modal.
 * All unverified manual UTR / "Quick Test" auto-fill bypasses have been removed.
 */
export const RealUpiPaymentModal: React.FC<RealUpiPaymentModalProps> = ({
  isOpen,
  onClose,
  coinsAmount,
  inrAmount,
  packageName = 'Party Diamonds Pack',
}) => {
  const { user, updateUser, showToast } = useApp();
  const [isLaunching, setIsLaunching] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [verifiedPaymentId, setVerifiedPaymentId] = useState<string | null>(null);
  const [updatedBalance, setUpdatedBalance] = useState<number>(user.diamonds || 0);

  if (!isOpen) return null;

  const handlePayViaRazorpay = async () => {
    if (isLaunching) return;
    soundEngine.playClick();
    setIsLaunching(true);
    setErrorMessage(null);

    try {
      const firebaseUid = auth.currentUser?.uid || user.id;
      await openRazorpayStandardCheckout({
        pack: {
          ...RECHARGE_PACKS_MATRIX.pack_79,
          title: packageName,
          priceInr: inrAmount,
          amountPaise: Math.round(inrAmount * 100),
          baseCoins: coinsAmount,
          bonusCoins: 0,
          totalCoins: coinsAmount,
          exp: coinsAmount,
        },
        uid: firebaseUid,
        fallbackUserId: user.id,
        userUniqueId: user.uniqueId || '',
        userName: auth.currentUser?.displayName || user.name || '',
        userEmail: auth.currentUser?.email || user.email || '',
        creditTarget: 'diamonds',
        onCheckoutOpened: () => {
          setIsLaunching(false);
        },
        onSuccess: async ({ paymentId, newBalance, newExp, newVipLevel, newVipTitle }) => {
          setIsLaunching(false);
          setVerifiedPaymentId(paymentId);
          setUpdatedBalance(newBalance);
          await updateUser({
            diamonds: newBalance,
            totalExp: newExp,
            totalCoinsSpent: newExp,
            vipLevel: newVipLevel,
            level: newVipLevel,
            chatzoLevel: newVipLevel,
            vipTitle: newVipTitle,
          });
          soundEngine.playLevelUp();
          try {
            confetti({
              particleCount: 100,
              spread: 75,
              origin: { y: 0.6 },
            });
          } catch {}
          showToast(
            `₹${inrAmount.toLocaleString('en-IN')} payment verified! +${coinsAmount.toLocaleString('en-IN')} Diamonds added.`,
            'success'
          );
        },
        onDismissOrError: (msg) => {
          setIsLaunching(false);
          setErrorMessage(msg);
          showToast(msg, 'error');
        },
      });
    } catch (err: any) {
      const msg = err?.message || 'Payment could not be completed. No diamonds were added.';
      setErrorMessage(msg);
      showToast(msg, 'error');
    } finally {
      setIsLaunching(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-md animate-in fade-in select-none overflow-y-auto">
      <motion.div
        initial={{ scale: 0.92, opacity: 0, y: 15 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.92, opacity: 0, y: 15 }}
        className="relative w-full max-w-sm rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-[#0F172A] my-auto overflow-hidden"
      >
        {verifiedPaymentId ? (
          <div className="text-center py-2 space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-emerald-50 border border-emerald-200 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9 text-emerald-600" />
            </div>

            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                Payment Verified &amp; Credited
              </span>
              <h3 className="text-xl font-black text-[#0F172A] mt-1.5 tabular-nums">
                +{coinsAmount.toLocaleString('en-IN')} Diamonds Added!
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                ₹{inrAmount.toLocaleString('en-IN')} paid via Razorpay
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-left space-y-2 text-xs">
              <div className="flex justify-between items-center pb-2 border-b border-[#E2E8F0]">
                <span className="text-[#64748B]">Payment ID</span>
                <span className="font-mono font-bold text-emerald-600">{verifiedPaymentId}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#64748B]">New Balance</span>
                <span className="font-black text-[#0284C7] flex items-center gap-1 tabular-nums">
                  <Gem className="w-3.5 h-3.5 text-[#0EA5E9]" />
                  {updatedBalance.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-indigo-500/20 active:scale-95 transition cursor-pointer"
            >
              Done &amp; Return to Wallet
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-[#E2E8F0]">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-[#6366F1]">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-black text-[#0F172A] tracking-wide">
                    Verified Paid Recharge
                  </h3>
                  <span className="text-[10px] text-[#64748B]">{packageName}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-7 h-7 rounded-full bg-[#F1F5F9] hover:bg-slate-200 flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className="p-3.5 rounded-2xl border border-indigo-200 flex items-center justify-between"
              style={{
                background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)',
              }}
            >
              <div>
                <span className="text-[10px] text-[#64748B] uppercase font-bold block">
                  Payable Amount
                </span>
                <div className="text-2xl font-black text-emerald-600 leading-tight tabular-nums">
                  ₹{inrAmount.toLocaleString('en-IN')}
                </div>
                <span className="text-[10px] text-[#0284C7] font-bold flex items-center gap-1 tabular-nums">
                  <Gem className="w-3 h-3 text-[#0EA5E9]" />+{coinsAmount.toLocaleString('en-IN')} Diamonds
                </span>
              </div>
              <Lock className="w-6 h-6 text-[#6366F1]" />
            </div>

            {errorMessage && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-2 text-rose-700 text-[11px]">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="leading-tight">{errorMessage}</span>
              </div>
            )}

            <button
              type="button"
              disabled={isLaunching}
              onClick={handlePayViaRazorpay}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-indigo-500/20 active:scale-95 transition flex items-center justify-center space-x-1.5 cursor-pointer"
            >
              {isLaunching ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-white" />
                  <span>Opening Razorpay Checkout...</span>
                </>
              ) : (
                <>
                  <CreditCard className="w-4 h-4" />
                  <span>Pay ₹{inrAmount.toLocaleString('en-IN')} via Razorpay</span>
                </>
              )}
            </button>

            <p className="text-[10px] text-center text-[#64748B]">
              PhonePe, Google Pay, Paytm, UPI QR, Cards &amp; Netbanking supported. Diamonds are added only after real payment succeeds.
            </p>
          </div>
        )}
      </motion.div>
    </div>
  );
};
