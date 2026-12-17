import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  CheckCircle2,
  AlertCircle,
  Gem,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { auth } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { UpiRechargeOrder } from '../../types';
import { openRazorpayStandardCheckout } from '../../services/razorpayRechargeService';
import { RECHARGE_PACKS_MATRIX } from '../../config/rechargePacks';

interface SecureUpiPaymentFormProps {
  onSuccess?: (order: UpiRechargeOrder) => void;
  className?: string;
  defaultAmount?: number;
}

type BalanceTarget = 'diamonds';

const PRESET_AMOUNTS = [
  { inr: 79, label: '₹79' },
  { inr: 200, label: '₹200' },
  { inr: 500, label: '₹500' },
  { inr: 1000, label: '₹1,000' },
  { inr: 2500, label: '₹2,500' },
];

/**
 * Paid-Only Razorpay Checkout Form.
 * All simulated/mock UPI PIN flows have been completely removed.
 */
export const SecureUpiPaymentForm: React.FC<SecureUpiPaymentFormProps> = ({
  onSuccess,
  className = '',
  defaultAmount = 79,
}) => {
  const { user, updateUser, showToast } = useApp();
  const [customAmount, setCustomAmount] = useState<string>(defaultAmount.toString());
  const [balanceTarget] = useState<BalanceTarget>('diamonds');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [completedPaymentId, setCompletedPaymentId] = useState<string | null>(null);

  const parsedAmount = Math.max(0, Math.round(parseFloat(customAmount) || 0));
  const unitsToCredit = parsedAmount === 79 ? 15000 : parsedAmount * 190;

  const handleProceedPaidCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessing) return;

    if (!parsedAmount || parsedAmount < 10) {
      setErrorMessage('Minimum recharge amount is ₹10.');
      return;
    }

    soundEngine.playClick();
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const firebaseUid = auth.currentUser?.uid || user.id;
      await openRazorpayStandardCheckout({
        pack: {
          ...RECHARGE_PACKS_MATRIX.pack_79,
          title: `Custom ₹${parsedAmount} Recharge`,
          priceInr: parsedAmount,
          amountPaise: parsedAmount * 100,
          baseCoins: unitsToCredit,
          bonusCoins: 0,
          totalCoins: unitsToCredit,
          exp: unitsToCredit,
        },
        uid: firebaseUid,
        fallbackUserId: user.id,
        userUniqueId: user.uniqueId || '',
        userName: auth.currentUser?.displayName || user.name || '',
        userEmail: auth.currentUser?.email || user.email || '',
        creditTarget: balanceTarget,
        onCheckoutOpened: () => {
          setIsProcessing(false);
        },
        onSuccess: async ({ paymentId, newBalance, newExp, newVipLevel, newVipTitle }) => {
          setIsProcessing(false);
          setCompletedPaymentId(paymentId);
          const nextVipTier =
            newVipLevel >= 10 ? 'SVIP' : newVipLevel >= 1 ? 'VIP' : 'none';
          const nextRechargeInr = (user.totalRechargeInr || 0) + parsedAmount;
          const commonVipPatch = {
            totalRechargeDiamonds: newExp,
            vipRechargeExp: newExp,
            totalExp: newExp,
            exp: newExp,
            totalRechargeInr: nextRechargeInr,
            totalVipSpendInr: nextRechargeInr,
            vipLevel: newVipLevel,
            level: newVipLevel,
            chatzoLevel: newVipLevel,
            vipTitle: newVipTitle,
            vipTier: nextVipTier as 'none' | 'VIP' | 'SVIP',
            vipBadgeUrl: newVipLevel > 0 ? `vip-badge-${newVipLevel}` : '',
            economyResetV1: true,
          };
          await updateUser({
            diamonds: newBalance,
            ...commonVipPatch,
          });
          soundEngine.playCoinWin();
          try {
            confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
          } catch {}
          showToast(
            `Payment verified! +${unitsToCredit.toLocaleString('en-IN')} Diamonds added.`,
            'success'
          );
          if (onSuccess) {
            onSuccess({
              id: paymentId,
              userId: user.id,
              userName: user.name,
              userEmail: user.email,
              coins: unitsToCredit,
              inrAmount: parsedAmount,
              receiverUpiId: 'razorpay_verified',
              receiverName: 'Chatzo',
              upiUri: '',
              status: 'completed',
              utrNumber: paymentId,
              paymentApp: 'Razorpay Verified',
              createdAt: new Date().toISOString(),
              verifiedAt: new Date().toISOString(),
            });
          }
        },
        onDismissOrError: (msg) => {
          setIsProcessing(false);
          setErrorMessage(msg);
          showToast(msg, 'error');
        },
      });
    } catch (err: any) {
      const msg = err?.message || 'Payment could not be completed. No balance was added.';
      setErrorMessage(msg);
      showToast(msg, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className={`rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] p-4 shadow-[0_4px_20px_rgba(15,23,42,0.06)] relative overflow-hidden text-[#0F172A] ${className}`}
    >
      {completedPaymentId ? (
        <div className="space-y-3 text-center py-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="text-sm font-black text-[#0F172A]">
            Paid Recharge Verified!
          </div>
          <div className="text-xs text-[#64748B] font-mono">
            Payment ID: {completedPaymentId}
          </div>
          <button
            type="button"
            onClick={() => setCompletedPaymentId(null)}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs cursor-pointer"
          >
            Make Another Paid Recharge
          </button>
        </div>
      ) : (
        <form onSubmit={handleProceedPaidCheckout} className="space-y-3.5">
          <div className="flex items-start justify-between">
            <div>
              <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black uppercase tracking-wider mb-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                <span>Razorpay Live Paid Gateway</span>
              </div>
              <h3 className="text-sm font-black text-[#0F172A]">Verified Paid Recharge</h3>
              <p className="text-[11px] text-[#64748B]">
                Balance is credited only after completing real payment.
              </p>
            </div>
          </div>

          <div className="p-2.5 rounded-xl border bg-sky-50 border-[#0EA5E9] text-[#0F172A] flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Gem className="w-4 h-4 text-[#0EA5E9]" />
              <span className="text-xs font-black">Diamonds Wallet Credit</span>
            </div>
            <span className="text-xs font-black text-[#0284C7] tabular-nums">
              +{unitsToCredit.toLocaleString('en-IN')} 💎
            </span>
          </div>

          <div className="space-y-2">
            <div className="relative">
              <span className="absolute left-3.5 top-2.5 text-base font-black text-[#F59E0B]">₹</span>
              <input
                type="number"
                min="10"
                max="50000"
                required
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                className="w-full pl-8 pr-16 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#6366F1] focus:bg-white rounded-2xl text-base font-black text-[#0F172A] focus:outline-none tabular-nums"
              />
              <span className="absolute right-3.5 top-3 text-[11px] font-bold text-[#64748B]">INR</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_AMOUNTS.map((p) => (
                <button
                  key={p.inr}
                  type="button"
                  onClick={() => setCustomAmount(String(p.inr))}
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-black border transition cursor-pointer tabular-nums ${
                    parsedAmount === p.inr
                      ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white border-transparent'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {errorMessage && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-2 text-rose-700 text-[11px]">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isProcessing}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 disabled:opacity-50 text-white font-black text-xs tracking-wider shadow-lg shadow-indigo-500/20 flex items-center justify-center space-x-2 cursor-pointer tabular-nums"
          >
            {isProcessing ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span>Pay ₹{parsedAmount.toLocaleString('en-IN')} via Razorpay</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
};
