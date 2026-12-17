import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Check,
  ShieldCheck,
  Zap,
  Crown,
  History,
  Gem,
  Flame,
  Gift,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Smartphone,
  QrCode,
  Clock,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { soundEngine } from '../../utils/soundEffects';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import {
  FIRST_RECHARGE_PACK,
  STANDARD_RECHARGE_PACKS,
  RechargePackConfig,
  RechargePackId,
  SEVEN_DAYS_MS,
  FIRST_RECHARGE_FRAME_ID,
  FIRST_RECHARGE_ENTRY_ID,
  FIRST_RECHARGE_BONUS_ENTRY_VIDEO_URL,
  RAZORPAY_USER_CHECKOUT_ON_HOLD,
} from '../../config/rechargePacks';
import {
  loadRazorpayCheckoutScript,
  openRazorpayStandardCheckout,
  subscribeToUserWalletHistory,
  WalletHistoryEntry,
  DirectUpiAppId,
  RazorpayCheckoutErrorDetail,
} from '../../services/razorpayRechargeService';
import {
  PaidRechargeRequest,
  isPendingRechargeStatus,
  subscribeToUserRechargeRequests,
} from '../../services/paidRechargeRequestService';
import { calculateVipProgress, getUserVipRechargeExp } from '../../utils/vipHelper';
import { FirstRechargeFrame } from '../common/FirstRechargeFrame';
import { UpiPaymentOptionsModal } from './UpiPaymentOptionsModal';
import confetti from 'canvas-confetti';

interface RechargeModalProps {
  isOpen: boolean;
  onClose: () => void;
  missingAmount?: number;
}

const UPI_APPS_LIST: Array<{
  id: DirectUpiAppId;
  name: string;
  shortLabel: string;
  badge: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  iconBg: string;
  logoText: string;
}> = [
  {
    id: 'phonepe',
    name: 'PhonePe',
    shortLabel: 'PhonePe',
    badge: 'Direct Open',
    bgClass: 'from-purple-50 to-indigo-50',
    borderClass: 'border-purple-200 hover:border-purple-400',
    textClass: 'text-purple-700',
    iconBg: 'bg-[#5f259f] text-white',
    logoText: 'Pe',
  },
  {
    id: 'gpay',
    name: 'Google Pay',
    shortLabel: 'Google Pay',
    badge: 'Fast UPI',
    bgClass: 'from-sky-50 to-blue-50',
    borderClass: 'border-sky-200 hover:border-sky-400',
    textClass: 'text-sky-700',
    iconBg: 'bg-gradient-to-br from-blue-500 via-red-500 to-amber-500 text-white',
    logoText: 'GPay',
  },
  {
    id: 'paytm',
    name: 'Paytm UPI',
    shortLabel: 'Paytm',
    badge: 'Instant',
    bgClass: 'from-cyan-50 to-sky-50',
    borderClass: 'border-cyan-200 hover:border-cyan-400',
    textClass: 'text-cyan-700',
    iconBg: 'bg-[#00baf2] text-slate-950',
    logoText: 'Paytm',
  },
  {
    id: 'upi',
    name: 'All UPI Apps',
    shortLabel: 'BHIM / UPI',
    badge: 'Any App',
    bgClass: 'from-emerald-50 to-teal-50',
    borderClass: 'border-emerald-200 hover:border-emerald-400',
    textClass: 'text-emerald-700',
    iconBg: 'bg-emerald-600 text-white',
    logoText: 'UPI',
  },
];

export const RechargeModal: React.FC<RechargeModalProps> = ({
  isOpen,
  onClose,
  missingAmount = 0,
}) => {
  const { user, updateUser, showToast } = useApp();

  // Live Firestore user state for real-time balance, VIP & first-recharge eligibility
  const [liveCoins, setLiveCoins] = useState<number>(user.diamonds || 0);
  const [liveTotalExp, setLiveTotalExp] = useState<number>(() => getUserVipRechargeExp(user));
  const [liveVipLevel, setLiveVipLevel] = useState<number>(user.vipLevel ?? 0);
  const [hasClaimedFirstRecharge, setHasClaimedFirstRecharge] = useState<boolean>(
    Boolean(user.hasClaimedFirstRecharge)
  );
  const [walletHistory, setWalletHistory] = useState<WalletHistoryEntry[]>([]);
  const [paidRequests, setPaidRequests] = useState<PaidRechargeRequest[]>([]);

  // Active UI tab & selected pack (default to ₹79 for 15,000 Coins)
  const [activeTab, setActiveTab] = useState<'packs' | 'history'>('packs');
  const [selectedPackId, setSelectedPackId] = useState<RechargePackId>('pack_79');
  const [selectedUpiApp, setSelectedUpiApp] = useState<DirectUpiAppId>('phonepe');

  // Active Razorpay checkout state
  const [isCreatingOrder, setIsCreatingOrder] = useState<boolean>(false);
  const [isPaidUpiModalOpen, setIsPaidUpiModalOpen] = useState<boolean>(false);
  const [paymentModalMode, setPaymentModalMode] = useState<'razorpay' | 'upi_utr'>(
    RAZORPAY_USER_CHECKOUT_ON_HOLD ? 'upi_utr' : 'razorpay'
  );
  const [razorpayErrorDetail, setRazorpayErrorDetail] = useState<RazorpayCheckoutErrorDetail | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cancelNotice, setCancelNotice] = useState<string | null>(null);
  const [isEntryVideoPreviewOpen, setIsEntryVideoPreviewOpen] = useState<boolean>(false);
  const [successReceipt, setSuccessReceipt] = useState<{
    pack: RechargePackConfig;
    newCoinsBalance: number;
    newVipLevel: number;
    newVipTitle: string;
    unlockedFirstRechargeRewards: boolean;
    paymentId: string;
    orderId: string;
  } | null>(null);

  // Preload https://checkout.razorpay.com/v1/checkout.js when modal opens (only when active)
  useEffect(() => {
    if (!isOpen || RAZORPAY_USER_CHECKOUT_ON_HOLD) return;
    loadRazorpayCheckoutScript().catch(() => {});
  }, [isOpen]);

  // Sync live balance, VIP level & first recharge status from cached AppContext user state
  useEffect(() => {
    if (!isOpen || !user?.id) return;
    const expVal = getUserVipRechargeExp(user);
    const vipProg = calculateVipProgress(expVal);
    setLiveCoins(user.diamonds || 0);
    setLiveTotalExp(expVal);
    setLiveVipLevel(vipProg.currentLevel);
    setHasClaimedFirstRecharge(Boolean(user.hasClaimedFirstRecharge));
  }, [
    isOpen,
    user?.id,
    user?.diamonds,
    user?.totalRechargeDiamonds,
    user?.vipRechargeExp,
    user?.totalRechargeInr,
    user?.totalExp,
    user?.vipLevel,
    user?.economyResetV1,
    user?.hasClaimedFirstRecharge,
  ]);

  // Wallet recharge history & offline UTR requests subscription
  useEffect(() => {
    if (!isOpen || !user?.id || user.id.startsWith('u-')) return;

    const uid = auth.currentUser?.uid || user.id;
    const unsubHistory = subscribeToUserWalletHistory(uid, (records) => {
      setWalletHistory(records);
    });
    const unsubPaidReqs = subscribeToUserRechargeRequests(uid, (reqs) => {
      setPaidRequests(reqs);
    });

    return () => {
      unsubHistory();
      unsubPaidReqs();
    };
  }, [isOpen, user?.id]);

  if (!isOpen) return null;

  const selectedPack: RechargePackConfig =
    STANDARD_RECHARGE_PACKS.find((p) => p.id === selectedPackId) || FIRST_RECHARGE_PACK;

  const projectedVip = calculateVipProgress(liveTotalExp + (selectedPack.totalCoins || 0));

  // Open verified Live Razorpay Checkout ONLY (zero free / "I Have Paid" bypasses)
  const handleRazorpayCheckout = async (
    packToBuy: RechargePackConfig = selectedPack,
    appIdOverride?: DirectUpiAppId
  ) => {
    if (isCreatingOrder) return;
    soundEngine.playClick();
    setErrorMessage(null);
    setCancelNotice(null);
    setRazorpayErrorDetail(null);
    setIsCreatingOrder(true);
    setSelectedPackId(packToBuy.id);
    if (appIdOverride) {
      setSelectedUpiApp(appIdOverride);
    }

    const targetApp = appIdOverride || selectedUpiApp;

    try {
      const firebaseUid = auth.currentUser?.uid || user.id;
      await openRazorpayStandardCheckout({
        pack: packToBuy,
        uid: firebaseUid,
        fallbackUserId: user.id,
        userUniqueId: user.uniqueId || '',
        userName: auth.currentUser?.displayName || user.name || '',
        userEmail: auth.currentUser?.email || user.email || '',
        preferredUpiApp: targetApp,
        creditTarget: 'diamonds',
        onCheckoutOpened: () => {
          setIsCreatingOrder(false);
        },
        onSuccess: async ({
          paymentId,
          coinsAdded,
          newBalance,
          newExp,
          newVipLevel,
          newVipTitle,
          unlockedFirstRechargeRewards,
          pack,
        }) => {
          const nextVipTier =
            newVipLevel >= 10 ? 'SVIP' : newVipLevel >= 1 ? 'VIP' : 'none';
          const nowMs = Date.now();
          const oneWeekExpiresAt = nowMs + SEVEN_DAYS_MS;

          const existingBackpack = Array.isArray(user.backpackItems) ? user.backpackItems : [];
          let nextBackpackItems = existingBackpack;
          let nextAvatarFrame = user.activeAvatarFrame || user.avatarFrame;
          let nextEntryEffect = user.activeEntryEffect || user.entranceEffect;

          if (unlockedFirstRechargeRewards) {
            const filtered = existingBackpack.filter(
              (i) =>
                i.itemId !== FIRST_RECHARGE_FRAME_ID &&
                i.itemId !== FIRST_RECHARGE_ENTRY_ID
            );
            nextBackpackItems = [
              ...filtered,
              {
                id: `bp_first_recharge_frame_${nowMs}`,
                itemId: FIRST_RECHARGE_FRAME_ID,
                name: 'First Recharge Royal Frame (7 Days)',
                category: 'avatar-frame' as const,
                icon: '👑',
                obtainedAt: nowMs,
                expiresAt: oneWeekExpiresAt,
                status: 'active' as const,
                source: 'first_recharge_79' as const,
              },
              {
                id: `bp_cyber_car_${nowMs}`,
                itemId: FIRST_RECHARGE_ENTRY_ID,
                name: 'Royal Throne King Entry (7 Days)',
                category: 'entrance-effect' as const,
                icon: '🦁',
                obtainedAt: nowMs,
                expiresAt: oneWeekExpiresAt,
                status: 'active' as const,
                source: 'first_recharge_79' as const,
              },
            ];
            nextAvatarFrame = FIRST_RECHARGE_FRAME_ID;
            nextEntryEffect = FIRST_RECHARGE_ENTRY_ID;
          }

          setLiveCoins(newBalance);
          setLiveTotalExp(newExp);
          setLiveVipLevel(newVipLevel);
          setHasClaimedFirstRecharge(true);

          await updateUser({
            diamonds: newBalance,
            totalRechargeDiamonds: newExp,
            vipRechargeExp: newExp,
            totalExp: newExp,
            exp: newExp,
            totalRechargeInr: (user.totalRechargeInr || 0) + pack.priceInr,
            totalVipSpendInr: (user.totalRechargeInr || 0) + pack.priceInr,
            vipLevel: newVipLevel,
            level: newVipLevel,
            chatzoLevel: newVipLevel,
            vipTitle: newVipTitle,
            vipTier: nextVipTier,
            economyResetV1: true,
            hasClaimedFirstRecharge: true,
            activeAvatarFrame: nextAvatarFrame,
            avatarFrame: nextAvatarFrame,
            activeEntryEffect: nextEntryEffect,
            entranceEffect: nextEntryEffect,
            backpackItems: nextBackpackItems,
          });

          soundEngine.playSuccess();
          try {
            confetti({
              particleCount: 95,
              spread: 75,
              origin: { y: 0.6 },
            });
          } catch {}

          setSuccessReceipt({
            pack: {
              ...pack,
              totalCoins: coinsAdded,
            },
            newCoinsBalance: newBalance,
            newVipLevel,
            newVipTitle,
            unlockedFirstRechargeRewards,
            paymentId,
            orderId: paymentId,
          });

          setIsCreatingOrder(false);
          setIsPaidUpiModalOpen(false);
          setRazorpayErrorDetail(null);
          showToast(
            unlockedFirstRechargeRewards
              ? `🎉 ${coinsAdded.toLocaleString('en-IN')} Diamonds + 1 Week Royal Throne Entry & First Recharge Frame Unlocked! 👑`
              : `🎉 ${coinsAdded.toLocaleString('en-IN')} Diamonds added after verified payment!`,
            'success'
          );
        },
        onDismissOrError: (msg, detail) => {
          setIsCreatingOrder(false);
          const nextDetail: RazorpayCheckoutErrorDetail = detail || {
            message: msg,
            isDomainBlocked: false,
            isCancelled: false,
            currentOrigin: typeof window !== 'undefined' ? window.location.origin : '',
            inIframe: false,
            activeKeyId: '',
          };
          setRazorpayErrorDetail(nextDetail);
          const shouldFallbackToOfflineUpi =
            nextDetail.isDomainBlocked || !nextDetail.isCancelled;
          if (!shouldFallbackToOfflineUpi) {
            setErrorMessage(msg);
          } else {
            setErrorMessage(null);
          }
          setPaymentModalMode(shouldFallbackToOfflineUpi ? 'upi_utr' : 'razorpay');
          setIsPaidUpiModalOpen(true);
          showToast(
            shouldFallbackToOfflineUpi
              ? 'Razorpay unavailable — switched to Offline Payment QR (Manual Verify).'
              : msg,
            shouldFallbackToOfflineUpi ? 'info' : 'error'
          );
        },
      });
    } catch (err: any) {
      const msg = err?.message || 'Payment could not be completed. No diamonds were added.';
      setErrorMessage(msg);
      showToast(msg, 'error');
    } finally {
      setIsCreatingOrder(false);
    }
  };

  const launchPackPayment = (
    packToBuy: RechargePackConfig,
    appOverride: DirectUpiAppId = selectedUpiApp
  ) => {
    if (RAZORPAY_USER_CHECKOUT_ON_HOLD) {
      openOfflineUpiFallback(packToBuy);
      return;
    }
    setSelectedPackId(packToBuy.id);
    setSelectedUpiApp(appOverride);
    setPaymentModalMode('razorpay');
    setRazorpayErrorDetail(null);
    setIsPaidUpiModalOpen(true);
    void handleRazorpayCheckout(packToBuy, appOverride);
  };

  const openOfflineUpiFallback = (packToBuy: RechargePackConfig = selectedPack) => {
    soundEngine.playClick();
    setSelectedPackId(packToBuy.id);
    setPaymentModalMode('upi_utr');
    setRazorpayErrorDetail(null);
    setIsPaidUpiModalOpen(true);
  };

  const pendingPaidRequests = paidRequests.filter((r) => isPendingRechargeStatus(r.status));

  return (
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-md animate-in fade-in duration-200 select-none">
      <div className="w-full max-w-md max-h-[92vh] bg-[#F8FAFC] border-t sm:border border-[#E2E8F0] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-[0_20px_50px_rgba(15,23,42,0.18)] relative text-[#0F172A]">
        {/* TOP HEADER BAR */}
        <div
          className="px-4 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between relative z-10 shrink-0"
          style={{
            background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)',
          }}
        >
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-md shadow-sky-500/20">
              <Gem className="w-5 h-5 text-white stroke-[2.4]" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <h2 className="text-sm font-black text-[#0F172A] tracking-wide uppercase">
                  Chatzo Diamond Wallet
                </h2>
                <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200 font-black">
                  {RAZORPAY_USER_CHECKOUT_ON_HOLD ? 'PAYMENT QR' : 'UPI DIRECT'}
                </span>
              </div>
              <p className="text-[10px] text-[#64748B]">
                {RAZORPAY_USER_CHECKOUT_ON_HOLD
                  ? 'Scan or Save QR • Verified 12-Digit UTR • VIP Sync'
                  : 'PhonePe • Google Pay • Paytm • Instant VIP Sync'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* Live Diamond Balance & VIP Badge */}
            <div className="flex items-center space-x-1.5 bg-[#FFFFFF] border border-sky-200 px-2.5 py-1 rounded-xl shadow-xs tabular-nums">
              <span className="text-xs">💎</span>
              <span className="text-xs font-black text-sky-700">
                {liveCoins.toLocaleString('en-IN')}
              </span>
              <span className="text-[9px] px-1.5 py-0.2 rounded-sm bg-amber-400 text-amber-950 font-black">
                VIP.{liveVipLevel}
              </span>
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* SUB-NAVIGATION TABS: Recharge Packs vs Wallet History */}
        <div className="px-4 pt-2.5 pb-2 bg-[#FFFFFF] border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
          <div className="flex space-x-2">
            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('packs');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center space-x-1.5 transition cursor-pointer ${
                activeTab === 'packs'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm shadow-indigo-500/20'
                  : 'bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0] hover:text-[#0F172A]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Recharge Packs</span>
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                setActiveTab('history');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center space-x-1.5 transition cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white shadow-sm shadow-indigo-500/20'
                  : 'bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0] hover:text-[#0F172A]'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Wallet History ({walletHistory.length})</span>
            </button>
          </div>

          <div className="text-[10px] text-[#64748B] font-bold tabular-nums">
            EXP: <span className="text-[#0F172A] font-black">{liveTotalExp.toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* MISSING COINS ALERT BANNER IF OPENED FROM GIFTING */}
        {missingAmount > 0 && (
          <div className="mx-4 mt-2.5 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span className="text-rose-800 font-semibold">
                Need <strong className="text-sky-700">{missingAmount.toLocaleString('en-IN')} 💎</strong> more diamonds for this gift
              </span>
            </div>
            <span className="text-[10px] font-black text-rose-600 uppercase">Instant Top-Up</span>
          </div>
        )}

        {/* PAYMENT CANCELLED NOTICE */}
        {cancelNotice && (
          <div className="mx-4 mt-2.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs text-amber-800 shrink-0">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{cancelNotice}</span>
            </div>
            <button
              onClick={() => setCancelNotice(null)}
              className="text-amber-700 hover:text-amber-950 ml-2 font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* ERROR ALERT */}
        {errorMessage && (
          <div className="mx-4 mt-2.5 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between text-xs text-rose-700 shrink-0">
            <span>{errorMessage}</span>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-rose-600 hover:text-rose-900 ml-2 font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 no-scrollbar">
          {activeTab === 'packs' ? (
            <>
              {/* 1. TOP FEATURED ₹79 FOR 15,000 COINS RECHARGE PACK */}
              <div className="sticky top-0 z-20 pt-0.5 pb-1 bg-[#F8FAFC]/95 backdrop-blur-md">
                <div
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedPackId('pack_79');
                  }}
                  className={`rounded-2xl p-3.5 relative overflow-hidden cursor-pointer transition-all border-2 shadow-[0_4px_20px_rgba(15,23,42,0.06)] ${
                    selectedPackId === 'pack_79'
                      ? 'bg-[#FFFFFF] border-amber-400 ring-2 ring-amber-400/25'
                      : 'bg-[#FFFFFF] border-[#E2E8F0] hover:border-amber-300'
                  }`}
                >
                  {/* Top Offer Ribbon */}
                  <div className="flex items-center justify-between mb-2">
                    <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-md bg-gradient-to-r from-sky-400 to-cyan-500 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow-xs">
                      <Flame className="w-3 h-3 fill-slate-950" />
                      <span>Special Pack: ₹79 for 15,000 Diamonds</span>
                    </div>
                    <span className="text-[9px] font-black px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200 uppercase">
                      {RAZORPAY_USER_CHECKOUT_ON_HOLD ? 'PAYMENT QR' : 'RAZORPAY LIVE'}
                    </span>
                  </div>

                  {/* Main Hero Content */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-baseline space-x-1.5 tabular-nums">
                        <span className="text-xl font-black text-sky-600">
                          💎 15,000
                        </span>
                        <span className="text-xs font-black text-[#0F172A] uppercase">Diamonds</span>
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded-sm">
                          ₹79 Only
                        </span>
                      </div>
                      <p className="text-[10px] text-[#64748B] font-semibold">
                        {RAZORPAY_USER_CHECKOUT_ON_HOLD ? (
                          <>
                            <strong className="text-sky-700">15,000 Diamonds Recharge</strong> via Official Payment QR
                          </>
                        ) : (
                          <>
                            Instant <strong className="text-sky-700">15,000 Diamonds Recharge</strong> via Razorpay Checkout
                          </>
                        )}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        soundEngine.playClick();
                        launchPackPayment(FIRST_RECHARGE_PACK, selectedUpiApp);
                      }}
                      disabled={isCreatingOrder}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 disabled:opacity-50 text-white font-black text-xs shadow-md shadow-indigo-500/20 active:scale-95 transition shrink-0 cursor-pointer"
                    >
                      Recharge ₹79
                    </button>
                  </div>

                  {/* 1ST RECHARGE BONUS PREVIEW: 1 WEEK ROYAL THRONE ENTRY + ANIMATED FIRST RECHARGE FRAME */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2.5 pt-2.5 border-t border-[#E2E8F0]"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-black text-amber-700 uppercase tracking-wide flex items-center gap-1">
                        <Gift className="w-3 h-3 text-amber-600" />
                        <span>
                          {hasClaimedFirstRecharge
                            ? '1st Recharge Bonus Claimed ✓'
                            : '1st Recharge Free Bonus (1 Week / 7 Days)'}
                        </span>
                      </span>
                      <span className="px-1.5 py-[1px] rounded-full bg-amber-50 border border-amber-200 text-[8.5px] font-black text-amber-700">
                        7 DAYS FREE
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {/* Bonus 1: Royal Throne King Entry (1 Week) */}
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setIsEntryVideoPreviewOpen(true);
                        }}
                        className="p-2 rounded-xl bg-[#F8FAFC] hover:bg-[#EEF2FF] border border-[#E2E8F0] flex items-center gap-2 text-left transition active:scale-95 cursor-pointer"
                        title="Tap to watch 1st Recharge Royal Entry Video"
                      >
                        <div className="relative w-11 h-12 rounded-lg overflow-hidden border border-amber-300 shrink-0 bg-slate-900">
                          <video
                            src={FIRST_RECHARGE_BONUS_ENTRY_VIDEO_URL}
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-slate-900/80 text-[7px] font-black text-amber-300">
                            ▶
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-black text-[#0F172A] leading-tight truncate">
                            Royal Entry
                          </div>
                          <div className="text-[8.5px] font-bold text-amber-700 mt-0.5">
                            1 Week (7d)
                          </div>
                          <div className="text-[8px] text-[#6366F1] font-semibold">Tap to Preview</div>
                        </div>
                      </button>

                      {/* Bonus 2: Animated First Recharge Royal Frame (1 Week) */}
                      <div className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center gap-2 text-left">
                        <div className="relative w-13 h-13 shrink-0 flex items-center justify-center rounded-full bg-slate-900/90 p-0.5">
                          <div className="w-[72%] h-[72%] rounded-full overflow-hidden relative z-10 bg-slate-900">
                            <img
                              src={
                                user.avatar ||
                                DEFAULT_AVATAR_DATA_URI
                              }
                              alt={user.name}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                          <div className="absolute inset-0 z-20 pointer-events-none">
                            <FirstRechargeFrame />
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-black text-[#0F172A] leading-tight truncate">
                            1st Recharge Frame
                          </div>
                          <div className="text-[8.5px] font-bold text-amber-700 mt-0.5">
                            1 Week (7d)
                          </div>
                          <div className="text-[8px] text-emerald-700 font-semibold">Auto-Equipped</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. PAYMENT METHOD SECTION */}
              <div className="space-y-2">
                {!RAZORPAY_USER_CHECKOUT_ON_HOLD && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider flex items-center space-x-1.5">
                        <Smartphone className="w-3.5 h-3.5 text-[#6366F1]" />
                        <span>Tap Payment App to Open Directly (₹{selectedPack.priceInr})</span>
                      </span>
                      <span className="text-[9.5px] text-[#10B981] font-bold">1-Tap Launch</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {UPI_APPS_LIST.map((app) => {
                        const isSelectedApp = selectedUpiApp === app.id;
                        return (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              launchPackPayment(selectedPack, app.id);
                            }}
                            disabled={isCreatingOrder}
                            className={`p-2.5 rounded-2xl bg-gradient-to-r ${app.bgClass} border ${
                              isSelectedApp
                                ? 'border-[#6366F1] ring-2 ring-[#6366F1]/25 shadow-sm'
                                : app.borderClass
                            } flex items-center justify-between transition active:scale-95 cursor-pointer text-left`}
                          >
                            <div className="flex items-center space-x-2.5 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-xl ${app.iconBg} flex items-center justify-center font-black text-[11px] shrink-0 shadow-xs`}
                              >
                                {app.logoText}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-black text-[#0F172A] truncate">
                                  {app.name}
                                </div>
                                <div className={`text-[9.5px] font-bold ${app.textClass} truncate tabular-nums`}>
                                  Pay ₹{selectedPack.priceInr} →
                                </div>
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                {/* Direct Offline UPI / QR Fallback Card */}
                <button
                  type="button"
                  onClick={() => openOfflineUpiFallback(selectedPack)}
                  className="w-full p-2.5 rounded-2xl bg-gradient-to-r from-emerald-50 via-white to-indigo-50 border border-emerald-200 hover:border-emerald-400 flex items-center justify-between text-left transition cursor-pointer active:scale-[0.99]"
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <QrCode className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#0F172A] truncate">
                        Offline Payment QR (Manual Verify)
                      </div>
                      <div className="text-[9.5px] text-[#64748B] truncate tabular-nums">
                        Scan or Save QR to pay ₹{selectedPack.priceInr.toLocaleString('en-IN')} &amp; submit 12-digit UTR
                      </div>
                    </div>
                  </div>
                  <span className="text-[9.5px] font-black text-emerald-700 bg-emerald-100 px-2 py-1 rounded-lg shrink-0">
                    Scan / Save QR
                  </span>
                </button>

                {pendingPaidRequests.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveTab('history');
                    }}
                    className="w-full p-2.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between text-left cursor-pointer hover:border-amber-300"
                  >
                    <div className="flex items-center space-x-2 min-w-0">
                      <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[11px] font-black text-amber-900 truncate">
                          {pendingPaidRequests.length} Offline Payment QR Request Pending Admin Verification
                        </div>
                        <div className="text-[9.5px] text-amber-700 truncate font-mono">
                          UTR: {pendingPaidRequests[0].utrNumber || pendingPaidRequests[0].utr} • ₹
                          {pendingPaidRequests[0].amountInr}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-black text-amber-800 shrink-0 ml-2">
                      View →
                    </span>
                  </button>
                )}
              </div>

              {/* 3. STANDARD COIN RECHARGE PACKS GRID */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-black text-[#0F172A] uppercase tracking-wider flex items-center space-x-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#6366F1]" />
                    <span>Select Diamond &amp; VIP EXP Pack</span>
                  </span>
                  <span className="text-[10px] text-[#64748B]">Tap pack to select</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {STANDARD_RECHARGE_PACKS.map((pack) => {
                    const isSelected = selectedPack.id === pack.id;
                    return (
                      <div
                        key={pack.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setSelectedPackId(pack.id);
                        }}
                        className={`rounded-2xl p-3 border transition-all cursor-pointer relative flex flex-col justify-between shadow-[0_4px_14px_rgba(15,23,42,0.04)] ${
                          isSelected
                            ? 'bg-indigo-50/70 border-[#6366F1] ring-2 ring-[#6366F1]/20'
                            : 'bg-[#FFFFFF] hover:bg-[#F8FAFC] border-[#E2E8F0]'
                        }`}
                      >
                        {/* Top Tag Badge */}
                        <div className="flex items-center justify-between mb-1.5">
                          <span
                            className={`text-[8.5px] font-black px-1.5 py-0.5 rounded-sm uppercase tracking-wider ${
                              pack.popular
                                ? 'bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white'
                                : 'bg-indigo-50 text-[#6366F1] border border-indigo-200'
                            }`}
                          >
                            {pack.badgeText || 'VIP PACK'}
                          </span>

                          {isSelected && (
                            <span className="w-4 h-4 rounded-full bg-[#6366F1] text-white flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>

                        {/* Diamond Count & Bonus Breakdown */}
                        <div className="my-1">
                          <div className="flex items-baseline space-x-1 tabular-nums">
                            <span className="text-sm">💎</span>
                            <span className="text-base font-black text-[#0F172A]">
                              {pack.totalCoins.toLocaleString('en-IN')}
                            </span>
                          </div>

                          {pack.bonusCoins > 0 ? (
                            <div className="text-[9.5px] font-bold text-emerald-700 mt-0.5 tabular-nums">
                              {pack.baseCoins.toLocaleString('en-IN')} +{' '}
                              <span className="text-sky-600">
                                {pack.bonusCoins.toLocaleString('en-IN')} Bonus
                              </span>
                            </div>
                          ) : (
                            <div className="text-[9.5px] text-[#64748B] mt-0.5 tabular-nums">
                              {pack.baseCoins.toLocaleString('en-IN')} Base Diamonds
                            </div>
                          )}
                        </div>

                        {/* VIP EXP Badge & Price Footer */}
                        <div className="mt-2 pt-2 border-t border-[#E2E8F0] flex items-center justify-between">
                          <span className="text-[9px] font-black text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-sm tabular-nums">
                            +{pack.exp.toLocaleString('en-IN')} EXP
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              soundEngine.playClick();
                              launchPackPayment(pack, selectedUpiApp);
                            }}
                            className="text-xs font-black text-white bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 px-2.5 py-0.5 rounded-lg shadow-xs cursor-pointer tabular-nums"
                          >
                            Pay ₹{pack.priceInr.toLocaleString('en-IN')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4. VIP PROGRESSION PREVIEW STRIP */}
              <div
                className="rounded-2xl p-3 border border-indigo-200 flex items-center justify-between"
                style={{
                  background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)',
                }}
              >
                <div className="flex items-center space-x-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                    <Crown className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-[#0F172A] flex items-center space-x-1.5">
                      <span>VIP Progression Preview</span>
                      <span className="text-[10px] text-[#6366F1] font-black">
                        VIP.{liveVipLevel} → VIP.{projectedVip.currentLevel}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#64748B] mt-0.5">
                      +{selectedPack.exp.toLocaleString('en-IN')} EXP unlocks{' '}
                      <strong className="text-amber-700">{projectedVip.currentTitle}</strong>
                    </p>
                  </div>
                </div>

                <div className="text-right tabular-nums">
                  <div className="text-[10px] text-[#64748B]">Total Diamonds</div>
                  <div className="text-xs font-black text-sky-700">
                    +{selectedPack.totalCoins.toLocaleString('en-IN')} 💎
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* WALLET RECHARGE HISTORY TAB */
            <div className="space-y-2.5">
              {paidRequests.length > 0 && (
                <div className="space-y-2 pb-2 border-b border-[#E2E8F0]">
                  <div className="text-[10px] font-black uppercase tracking-wider text-indigo-700">
                    Offline Payment QR / UTR Requests
                  </div>
                  {paidRequests.map((req) => {
                    const isPending = isPendingRechargeStatus(req.status);
                    const utrVal = req.utrNumber || req.utr;
                    const unitsVal = req.coinsOrDiamondsToCredit || req.units;
                    return (
                      <div
                        key={req.id}
                        className="p-3 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_2px_8px_rgba(15,23,42,0.03)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-xs font-black text-[#0F172A] truncate font-mono">
                            UTR: {utrVal}
                          </div>
                          <div className="text-[10px] text-[#64748B] truncate">
                            ₹{req.amountInr} • {req.packId} •{' '}
                            {new Date(req.createdAtMs).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                          {req.rejectionReason && req.status === 'rejected' && (
                            <div className="text-[9.5px] text-rose-600 truncate">
                              {req.rejectionReason}
                            </div>
                          )}
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <div className="text-xs font-black text-sky-700">
                            +{unitsVal.toLocaleString('en-IN')} 💎
                          </div>
                          <span
                            className={`text-[9px] font-black px-1.5 py-0.5 rounded-lg inline-block ${
                              req.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : req.status === 'rejected'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : isPending
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {req.status === 'approved'
                              ? 'Approved'
                              : req.status === 'rejected'
                              ? 'Rejected'
                              : 'Pending Admin Verification'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {walletHistory.length === 0 && paidRequests.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <History className="w-8 h-8 text-[#94A3B8] mx-auto" />
                  <p className="text-xs font-bold text-[#0F172A]">No Recharge Records Yet</p>
                  <p className="text-[10px] text-[#64748B]">
                    Your verified diamond recharges will appear here in real-time.
                  </p>
                </div>
              ) : (
                walletHistory.map((item) => {
                  const isDiamondCredit =
                    item.creditTarget === 'diamonds' ||
                    item.currency === 'diamonds' ||
                    item.type === 'gift_received' ||
                    item.type === 'host_commission';
                  const isGiftDebit = item.type === 'gift_sent' || item.coinsCredited < 0;
                  const displayUnits = Math.abs(
                    Number(item.diamondsCredited ?? item.coinsCredited ?? 0)
                  );
                  const unitEmoji = '💎';
                  const subText =
                    item.paymentMethod ||
                    `Order: ${item.orderId.slice(0, 18)}`;

                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_2px_8px_rgba(15,23,42,0.03)] flex items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center space-x-1.5">
                          <span className="text-xs font-black text-[#0F172A] truncate">
                            {item.title}
                          </span>
                          {item.unlockedStarterPack && (
                            <span className="text-[8px] px-1.5 py-0.2 rounded-sm bg-amber-50 text-amber-700 border border-amber-200 font-black shrink-0">
                              FIRST OFFER
                            </span>
                          )}
                          {item.type === 'gift_received' && (
                            <span className="text-[8px] px-1.5 py-0.2 rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200 font-black shrink-0">
                              20% GIFT
                            </span>
                          )}
                          {item.type === 'host_commission' && (
                            <span className="text-[8px] px-1.5 py-0.2 rounded-sm bg-indigo-50 text-indigo-700 border border-indigo-200 font-black shrink-0">
                              10% HOST
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#64748B] truncate">
                          {subText} • {new Date(item.createdAtMs).toLocaleDateString()}
                        </div>
                        {item.unlockedStarterPack && (
                          <div className="text-[9px] text-[#6366F1] font-semibold">
                            🎁 1 Week (7d) Royal Throne Entry &amp; First Recharge Crown Frame
                          </div>
                        )}
                      </div>

                      <div className="text-right tabular-nums shrink-0">
                        <div
                          className={`text-xs font-black ${
                            isGiftDebit
                              ? 'text-rose-600'
                              : isDiamondCredit
                              ? 'text-indigo-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {isGiftDebit ? '-' : '+'}
                          {displayUnits.toLocaleString('en-IN')} {unitEmoji}
                        </div>
                        <div className="text-[10px] font-bold text-emerald-600">
                          {item.amountInr > 0
                            ? `₹${item.amountInr} • SUCCESS`
                            : item.type === 'host_commission'
                            ? 'ROOM HOST 10%'
                            : item.type === 'gift_received'
                            ? 'RECEIVER 20%'
                            : item.type === 'gift_sent'
                            ? 'GIFT SENT'
                            : 'CREDITED'}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* BOTTOM STICKY ACTION FOOTER */}
        {activeTab === 'packs' && (
          <div className="p-3.5 bg-[#FFFFFF] border-t border-[#E2E8F0] space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="tabular-nums">
                <div className="text-[10px] text-[#64748B] font-semibold">Selected Pack</div>
                <div className="flex items-baseline space-x-1.5">
                  <span className="text-base font-black text-[#0F172A]">
                    ₹{selectedPack.priceInr.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs font-bold text-sky-700">
                    ({selectedPack.totalCoins.toLocaleString('en-IN')} 💎)
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  launchPackPayment(selectedPack, selectedUpiApp);
                }}
                disabled={isCreatingOrder}
                className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-indigo-500/25 flex items-center justify-center space-x-2 active:scale-98 transition cursor-pointer"
              >
                {RAZORPAY_USER_CHECKOUT_ON_HOLD ? (
                  <QrCode className="w-4 h-4 stroke-[2.5]" />
                ) : (
                  <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
                )}
                <span>
                  {RAZORPAY_USER_CHECKOUT_ON_HOLD
                    ? `Pay ₹${selectedPack.priceInr.toLocaleString('en-IN')} • Payment QR`
                    : isCreatingOrder
                    ? 'Opening Razorpay...'
                    : `Pay ₹${selectedPack.priceInr.toLocaleString('en-IN')} • Razorpay`}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* CELEBRATORY PAYMENT SUCCESS & REWARD UNLOCK SHEET */}
        {successReceipt && (
          <div className="fixed inset-0 z-[140] bg-slate-900/45 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
            <div className="w-full max-w-sm rounded-3xl p-5 bg-[#FFFFFF] border border-[#E2E8F0] text-center space-y-3.5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-[#0F172A]">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-[#10B981] shadow-xs">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700">
                  Payment Verified Successfully
                </span>
                <h3 className="text-lg font-black text-[#0F172A] mt-0.5 tabular-nums">
                  +{successReceipt.pack.totalCoins.toLocaleString('en-IN')} Diamonds Added!
                </h3>
                <p className="text-xs text-sky-700 font-bold tabular-nums">
                  New Balance: {successReceipt.newCoinsBalance.toLocaleString('en-IN')} 💎 • VIP.
                  {successReceipt.newVipLevel} ({successReceipt.newVipTitle})
                </p>
                <p className="text-[9.5px] text-[#64748B] mt-1 font-mono">
                  {successReceipt.orderId} • {successReceipt.paymentId}
                </p>
              </div>

              {successReceipt.unlockedFirstRechargeRewards && (
                <div
                  className="p-3 rounded-2xl border border-amber-200 text-left space-y-1.5"
                  style={{
                    background: 'linear-gradient(135deg, #FEF3C7 0%, #EEF2FF 100%)',
                  }}
                >
                  <div className="text-[10px] font-black text-amber-800 uppercase flex items-center space-x-1">
                    <Gift className="w-3.5 h-3.5" />
                    <span>1st Recharge 1-Week Bonus Equipped!</span>
                  </div>
                  <div className="text-[11px] text-[#0F172A] font-semibold flex items-center justify-between">
                    <span>👑 First Recharge Royal Frame Equipped</span>
                    <span className="text-[9px] px-1.5 py-0.2 rounded-sm bg-amber-100 border border-amber-300 text-amber-800">
                      7d left
                    </span>
                  </div>
                  <div className="text-[11px] text-[#6366F1] font-semibold flex items-center justify-between">
                    <span>🦁 Royal Throne King Entry Equipped</span>
                    <span className="text-[9px] px-1.5 py-0.2 rounded-sm bg-indigo-100 border border-indigo-200 text-[#6366F1]">
                      7d left
                    </span>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => setSuccessReceipt(null)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs uppercase tracking-wider cursor-pointer shadow-md shadow-indigo-500/20"
              >
                Awesome! Continue
              </button>
            </div>
          </div>
        )}

        {/* FULLSCREEN PREVIEW FOR 1ST RECHARGE ROYAL THRONE ENTRY VIDEO */}
        {isEntryVideoPreviewOpen && (
          <div
            className="fixed inset-0 z-[150] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setIsEntryVideoPreviewOpen(false)}
          >
            <div
              className="relative w-full max-w-[340px] rounded-3xl overflow-hidden border border-[#E2E8F0] shadow-[0_20px_50px_rgba(15,23,42,0.28)] bg-[#FFFFFF]"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setIsEntryVideoPreviewOpen(false)}
                className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center border border-white/25 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <video
                src={FIRST_RECHARGE_BONUS_ENTRY_VIDEO_URL}
                autoPlay
                loop
                playsInline
                className="w-full max-h-[70vh] object-cover bg-slate-900"
              />
              <div className="p-3 bg-[#FFFFFF] border-t border-[#E2E8F0] text-center">
                <div className="text-xs font-black text-[#0F172A]">
                  🦁 1st Recharge Bonus: Royal Throne Entry
                </div>
                <div className="text-[10px] text-[#6366F1] font-semibold mt-0.5">
                  1 Week (7 Days) Free on your 1st Recharge!
                </div>
              </div>
            </div>
          </div>
        )}
        <UpiPaymentOptionsModal
          isOpen={isPaidUpiModalOpen}
          onClose={() => {
            setIsPaidUpiModalOpen(false);
            setRazorpayErrorDetail(null);
          }}
          packId={selectedPack.id}
          amountInr={selectedPack.priceInr}
          units={selectedPack.totalCoins}
          creditTarget="diamonds"
          itemLabel={`${selectedPack.totalCoins.toLocaleString('en-IN')} Diamonds`}
          orderId={`DM_${Date.now()}`}
          userUid={auth.currentUser?.uid || user.id}
          userUniqueId={user.uniqueId || ''}
          userName={user.name || 'Chatzo User'}
          userAvatar={user.avatar}
          initialMode={paymentModalMode}
          initialPreferredApp={selectedUpiApp}
          isProcessing={isCreatingOrder}
          razorpayErrorDetail={razorpayErrorDetail}
          onClearRazorpayError={() => setRazorpayErrorDetail(null)}
          onOpenRazorpayCheckout={(appId) => {
            handleRazorpayCheckout(selectedPack, appId || selectedUpiApp);
          }}
          onNotify={showToast}
        />
      </div>
    </div>
  );
};
