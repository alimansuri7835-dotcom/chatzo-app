import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { diamondPackages } from '../../data/mockData';
import {
  ArrowLeft,
  ChevronRight,
  Check,
  X,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  History,
  ArrowDownToLine,
  RefreshCw,
  Zap,
  Info,
  QrCode,
  Clock,
  Crown,
  UserPlus,
  Store,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { AgencyApplicationModal } from './AgencyApplicationModal';
import { RechargeAgencyPortalModal } from './RechargeAgencyPortalModal';
import confetti from 'canvas-confetti';
import { getUserRechargeOrders } from '../../services/rechargeService';
import {
  DirectUpiAppId,
  RazorpayCheckoutErrorDetail,
  openRazorpayStandardCheckout,
  loadRazorpayCheckoutScript,
} from '../../services/razorpayRechargeService';
import {
  RechargePackId,
  RECHARGE_PACKS_MATRIX,
  SEVEN_DAYS_MS,
  FIRST_RECHARGE_FRAME_ID,
  FIRST_RECHARGE_ENTRY_ID,
  RAZORPAY_USER_CHECKOUT_ON_HOLD,
} from '../../config/rechargePacks';
import { auth } from '../../lib/firebase';
import { UpiRechargeOrder } from '../../types';
import { RechargeModal } from './RechargeModal';
import { UpiPaymentOptionsModal } from './UpiPaymentOptionsModal';
import {
  PaidRechargeRequest,
  isPendingRechargeStatus,
  subscribeToUserRechargeRequests,
} from '../../services/paidRechargeRequestService';
import { isReferralEligibleUser } from '../../services/referralCommissionService';

const WALLET_UPI_CHANNELS: Array<{
  id: 'PhonePe' | 'Google Pay' | 'Paytm' | 'UPI';
  appId: DirectUpiAppId;
  label: string;
  subLabel: string;
  badge: string;
  logoText: string;
  iconBg: string;
  activeBorder: string;
  activeBg: string;
}> = [
  {
    id: 'PhonePe',
    appId: 'phonepe',
    label: 'PhonePe',
    subLabel: 'Direct App Open',
    badge: 'Popular',
    logoText: 'Pe',
    iconBg: 'bg-[#5f259f] text-white',
    activeBorder: 'border-[#5f259f] ring-2 ring-[#5f259f]/20',
    activeBg: 'bg-purple-50/90',
  },
  {
    id: 'Google Pay',
    appId: 'gpay',
    label: 'Google Pay',
    subLabel: 'Direct GPay UPI',
    badge: 'Instant',
    logoText: 'GPay',
    iconBg: 'bg-gradient-to-br from-blue-600 via-red-500 to-amber-500 text-white',
    activeBorder: 'border-blue-600 ring-2 ring-blue-600/20',
    activeBg: 'bg-blue-50/90',
  },
  {
    id: 'Paytm',
    appId: 'paytm',
    label: 'Paytm UPI',
    subLabel: 'Direct Paytm App',
    badge: 'Fast',
    logoText: 'Paytm',
    iconBg: 'bg-[#00baf2] text-slate-950',
    activeBorder: 'border-[#00baf2] ring-2 ring-[#00baf2]/20',
    activeBg: 'bg-cyan-50/90',
  },
  {
    id: 'UPI',
    appId: 'upi',
    label: 'All UPI / BHIM',
    subLabel: 'Any UPI App',
    badge: 'All Apps',
    logoText: 'UPI',
    iconBg: 'bg-emerald-600 text-white',
    activeBorder: 'border-emerald-600 ring-2 ring-emerald-600/20',
    activeBg: 'bg-emerald-50/90',
  },
];

// Visual Diamond SVGs matching the screenshot's progressive tiers
const TierDiamondIcon: React.FC<{ tier: number }> = ({ tier }) => {
  if (tier === 1) {
    // 1 Big Faceted Diamond
    return (
      <div className="w-12 h-10 flex items-center justify-center my-0.5">
        <svg viewBox="0 0 64 64" className="w-10 h-10 drop-shadow-md">
          <defs>
            <linearGradient id="cyanDiamond1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#67e8f9" />
              <stop offset="50%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
            <linearGradient id="cyanTop1" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
          </defs>
          <polygon points="20,14 44,14 56,26 8,26" fill="url(#cyanTop1)" />
          <polygon points="8,26 24,26 32,54" fill="#0891b2" />
          <polygon points="24,26 40,26 32,54" fill="url(#cyanDiamond1)" />
          <polygon points="40,26 56,26 32,54" fill="#0284c7" />
          <polygon points="20,14 32,14 24,26" fill="#bae6fd" />
          <polygon points="32,14 44,14 40,26" fill="#7dd3fc" />
          <polygon points="20,14 8,26 24,26" fill="#38bdf8" />
          <polygon points="44,14 56,26 40,26" fill="#0ea5e9" />
          {/* Highlight sparkle */}
          <polygon points="22,18 25,18 23.5,23" fill="#ffffff" opacity="0.9" />
        </svg>
      </div>
    );
  }

  if (tier === 2) {
    // 2 Diamonds
    return (
      <div className="w-12 h-10 flex items-center justify-center my-0.5 relative">
        <svg viewBox="0 0 72 64" className="w-11 h-10 drop-shadow-md">
          <defs>
            <linearGradient id="cyanD2" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          {/* Left diamond */}
          <g transform="translate(4, 10) scale(0.65)">
            <polygon points="18,12 42,12 52,24 8,24" fill="#bae6fd" />
            <polygon points="8,24 22,24 30,50" fill="#0891b2" />
            <polygon points="22,24 38,24 30,50" fill="url(#cyanD2)" />
            <polygon points="38,24 52,24 30,50" fill="#0369a1" />
          </g>
          {/* Right main diamond */}
          <g transform="translate(24, 4) scale(0.8)">
            <polygon points="18,12 42,12 52,24 8,24" fill="#e0f2fe" />
            <polygon points="8,24 22,24 30,50" fill="#06b6d4" />
            <polygon points="22,24 38,24 30,50" fill="url(#cyanD2)" />
            <polygon points="38,24 52,24 30,50" fill="#0284c7" />
            <circle cx="20" cy="18" r="2" fill="#fff" />
          </g>
        </svg>
      </div>
    );
  }

  if (tier === 3) {
    // 3 Cluster of Diamonds
    return (
      <div className="w-12 h-10 flex items-center justify-center my-0.5">
        <svg viewBox="0 0 76 64" className="w-11 h-10 drop-shadow-md">
          <defs>
            <linearGradient id="cyanD3" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7dd3fc" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          <g transform="translate(0, 14) scale(0.55)">
            <polygon points="18,12 42,12 52,24 8,24" fill="#bae6fd" />
            <polygon points="8,24 30,50 52,24" fill="#0891b2" />
          </g>
          <g transform="translate(38, 14) scale(0.55)">
            <polygon points="18,12 42,12 52,24 8,24" fill="#bae6fd" />
            <polygon points="8,24 30,50 52,24" fill="#0369a1" />
          </g>
          <g transform="translate(16, 2) scale(0.8)">
            <polygon points="18,12 42,12 54,24 6,24" fill="#e0f2fe" />
            <polygon points="6,24 22,24 30,52" fill="#06b6d4" />
            <polygon points="22,24 38,24 30,52" fill="url(#cyanD3)" />
            <polygon points="38,24 54,24 30,52" fill="#0284c7" />
            <polygon points="20,14 26,14 23,20" fill="#fff" opacity="0.9" />
          </g>
        </svg>
      </div>
    );
  }

  if (tier === 4) {
    // Crystal glass bowl with diamonds
    return (
      <div className="w-12 h-10 flex items-center justify-center my-0.5">
        <svg viewBox="0 0 74 64" className="w-11 h-10 drop-shadow-md">
          <defs>
            <linearGradient id="bowlGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#a5f3fc" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.9" />
            </linearGradient>
          </defs>
          {/* Diamonds pile inside bowl */}
          <ellipse cx="37" cy="24" rx="24" ry="12" fill="#0ea5e9" />
          <polygon points="26,12 36,12 42,20 20,20" fill="#e0f2fe" />
          <polygon points="20,20 42,20 31,30" fill="#38bdf8" />
          <polygon points="36,10 48,10 54,18 30,18" fill="#bae6fd" />
          <polygon points="30,18 54,18 42,28" fill="#0284c7" />
          {/* Glass Bowl */}
          <path
            d="M 12 24 C 12 42, 24 52, 37 52 C 50 52, 62 42, 62 24 Z"
            fill="url(#bowlGrad)"
            stroke="#bae6fd"
            strokeWidth="1.5"
          />
          {/* Bowl rim shine */}
          <ellipse cx="37" cy="24" rx="25" ry="5" fill="none" stroke="#ffffff" strokeWidth="1.5" opacity="0.8" />
          {/* Bowl base */}
          <path d="M 28 52 L 24 58 L 50 58 L 46 52 Z" fill="#0369a1" />
        </svg>
      </div>
    );
  }

  if (tier === 5) {
    // Pedestal chalice overflowing with gems
    return (
      <div className="w-12 h-10 flex items-center justify-center my-0.5">
        <svg viewBox="0 0 74 64" className="w-11 h-10 drop-shadow-md">
          <defs>
            <linearGradient id="chaliceGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#67e8f9" />
              <stop offset="50%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#0369a1" />
            </linearGradient>
          </defs>
          {/* Diamonds popping out */}
          <polygon points="24,6 34,6 40,16 18,16" fill="#e0f2fe" />
          <polygon points="18,16 40,16 29,26" fill="#38bdf8" />
          <polygon points="36,8 48,8 54,18 30,18" fill="#bae6fd" />
          <polygon points="30,18 54,18 42,28" fill="#0284c7" />
          <polygon points="12,14 22,14 26,22 8,22" fill="#7dd3fc" />
          {/* Elegant Chalice */}
          <path
            d="M 14 20 C 14 36, 26 44, 37 44 C 48 44, 60 36, 60 20 Z"
            fill="url(#chaliceGrad)"
            stroke="#bae6fd"
            strokeWidth="1.2"
          />
          {/* Chalice stem & base */}
          <rect x="34" y="44" width="6" height="10" fill="#0284c7" />
          <ellipse cx="37" cy="56" rx="16" ry="4" fill="#0369a1" stroke="#38bdf8" strokeWidth="1" />
          <ellipse cx="37" cy="20" rx="23" ry="4" fill="none" stroke="#fff" strokeWidth="1.2" opacity="0.9" />
        </svg>
      </div>
    );
  }

  // Tier 6: Royal Glass Chest / Basket filled with glittering diamonds
  return (
    <div className="w-12 h-10 flex items-center justify-center my-0.5">
      <svg viewBox="0 0 76 64" className="w-11 h-10 drop-shadow-md">
        <defs>
          <linearGradient id="chestGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="40%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
        </defs>
        {/* Diamond pile inside */}
        <polygon points="20,4 32,4 38,14 14,14" fill="#e0f2fe" />
        <polygon points="14,14 38,14 26,24" fill="#06b6d4" />
        <polygon points="34,6 48,6 56,16 26,16" fill="#bae6fd" />
        <polygon points="26,16 56,16 41,26" fill="#0284c7" />
        <polygon points="46,10 58,10 64,18 40,18" fill="#7dd3fc" />
        {/* Ornate Chest Basin */}
        <path
          d="M 8 22 L 14 52 L 62 52 L 68 22 Z"
          fill="url(#chestGrad)"
          stroke="#fde047"
          strokeWidth="1.8"
        />
        {/* Golden rim and accents */}
        <line x1="8" y1="22" x2="68" y2="22" stroke="#fef08a" strokeWidth="2.5" />
        <rect x="34" y="24" width="8" height="10" rx="2" fill="#eab308" stroke="#fef08a" strokeWidth="1" />
        <line x1="20" y1="23" x2="24" y2="51" stroke="#fef08a" strokeWidth="1.2" opacity="0.7" />
        <line x1="56" y1="23" x2="52" y2="51" stroke="#fef08a" strokeWidth="1.2" opacity="0.7" />
      </svg>
    </div>
  );
};

export const WalletScreen: React.FC = () => {
  const {
    user,
    updateUser,
    navigateBack,
    withdrawEarnings,
    walletTransactions,
    showToast,
    setCurrentScreen,
    openJoinTeamModal,
    pendingTeamInvites,
  } = useApp();

  // Top Tabs: 'Diamonds' or 'Crystal' (Matching screenshot)
  const [walletTab, setWalletTab] = useState<'diamonds' | 'crystal'>('diamonds');

  // Selected Diamond Package (Default: 1st package = INR 79 for 15,000 diamonds)
  const [selectedPkgId, setSelectedPkgId] = useState<string>(diamondPackages[0]?.id || 'dp-79');

  // Recharge Agreement modal state
  const [isAgreementOpen, setIsAgreementOpen] = useState(false);

  // Channels selector modal state
  const [isChannelSelectorOpen, setIsChannelSelectorOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<'PhonePe' | 'Google Pay' | 'Paytm' | 'UPI'>('PhonePe');

  // Agency modal states
  const [isAgencyAppOpen, setIsAgencyAppOpen] = useState(false);
  const [isAgencyPortalOpen, setIsAgencyPortalOpen] = useState(false);

  // Verified Paid Checkout state (modal ONLY shown after real verified Razorpay payment)
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string>('');
  const [verifiedReceipt, setVerifiedReceipt] = useState<{
    paymentId: string;
    diamondsAdded: number;
    amountInr: number;
    newBalance: number;
  } | null>(null);

  // History modal
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [recentOrders, setRecentOrders] = useState<UpiRechargeOrder[]>([]);

  // Crystal / Earnings withdrawal state
  const [withdrawAmount, setWithdrawAmount] = useState('500');
  const [withdrawUpi, setWithdrawUpi] = useState('user@upi');
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [isCoinRechargeOpen, setIsCoinRechargeOpen] = useState(false);
  const [isPaidUpiModalOpen, setIsPaidUpiModalOpen] = useState(false);
  const [paymentModalMode, setPaymentModalMode] = useState<'razorpay' | 'upi_utr'>(
    RAZORPAY_USER_CHECKOUT_ON_HOLD ? 'upi_utr' : 'razorpay'
  );
  const [paymentPreferredApp, setPaymentPreferredApp] = useState<DirectUpiAppId>('phonepe');
  const [razorpayErrorDetail, setRazorpayErrorDetail] = useState<RazorpayCheckoutErrorDetail | null>(null);
  const [paidRequests, setPaidRequests] = useState<PaidRechargeRequest[]>([]);

  // Load orders & live Paid UPI recharge requests
  useEffect(() => {
    getUserRechargeOrders(user.id)
      .then((orders) => setRecentOrders(orders))
      .catch(() => {});
  }, [user.id, isPaymentModalOpen]);

  useEffect(() => {
    const uid = auth.currentUser?.uid || user.id;
    if (!uid) return;
    return subscribeToUserRechargeRequests(uid, setPaidRequests);
  }, [user.id]);

  useEffect(() => {
    const handleCloseModalEvent = (e: Event) => {
      if (isCoinRechargeOpen) {
        setIsCoinRechargeOpen(false);
        e.preventDefault();
      } else if (isPaymentModalOpen) {
        setIsPaymentModalOpen(false);
        e.preventDefault();
      } else if (isChannelSelectorOpen) {
        setIsChannelSelectorOpen(false);
        e.preventDefault();
      } else if (isAgreementOpen) {
        setIsAgreementOpen(false);
        e.preventDefault();
      } else if (isHistoryOpen) {
        setIsHistoryOpen(false);
        e.preventDefault();
      } else if (isWithdrawOpen) {
        setIsWithdrawOpen(false);
        e.preventDefault();
      }
    };
    window.addEventListener('chatzo-close-top-modal', handleCloseModalEvent);
    return () => window.removeEventListener('chatzo-close-top-modal', handleCloseModalEvent);
  }, [
    isCoinRechargeOpen,
    isPaymentModalOpen,
    isChannelSelectorOpen,
    isAgreementOpen,
    isHistoryOpen,
    isWithdrawOpen,
  ]);

  // Find currently active package
  const activePackage = diamondPackages.find((p) => p.id === selectedPkgId) || diamondPackages[0];

  const getAppIdFromChannel = (channel: 'PhonePe' | 'Google Pay' | 'Paytm' | 'UPI'): DirectUpiAppId => {
    const found = WALLET_UPI_CHANNELS.find((c) => c.id === channel);
    return found ? found.appId : 'phonepe';
  };

  useEffect(() => {
    if (RAZORPAY_USER_CHECKOUT_ON_HOLD) return;
    loadRazorpayCheckoutScript().catch(() => {});
  }, []);

  const mapInrToPackId = (inr: number): RechargePackId => {
    if (inr <= 79) return 'pack_79';
    if (inr <= 200) return 'pack_200';
    if (inr <= 500) return 'pack_500';
    if (inr <= 1000) return 'pack_1000';
    if (inr <= 2500) return 'pack_2500';
    return 'pack_5000';
  };

  // Open verified Live Razorpay Checkout ONLY (zero free / "I Have Paid" bypasses)
  const handleOpenRazorpayCheckout = async (preferredApp: DirectUpiAppId = 'phonepe') => {
    if (isProcessingPayment) return;
    soundEngine.playClick();
    setIsProcessingPayment(true);
    setRazorpayErrorDetail(null);
    setIsChannelSelectorOpen(false);

    const mappedPackId = mapInrToPackId(activePackage.inr);
    const packConfig = {
      ...RECHARGE_PACKS_MATRIX[mappedPackId],
      priceInr: activePackage.inr,
      amountPaise: Math.round(activePackage.inr * 100),
      baseCoins: activePackage.diamonds,
      totalCoins: activePackage.diamonds,
      exp: activePackage.diamonds,
    };

    const firebaseUid = auth.currentUser?.uid || user.id;

    try {
      await openRazorpayStandardCheckout({
        pack: packConfig,
        uid: firebaseUid,
        fallbackUserId: user.id,
        userUniqueId: user.uniqueId || '',
        userName: auth.currentUser?.displayName || user.name || '',
        userEmail: auth.currentUser?.email || user.email || '',
        preferredUpiApp: preferredApp,
        creditTarget: 'diamonds',
        onCheckoutOpened: () => {
          setIsProcessingPayment(false);
        },
        onSuccess: async ({
          paymentId,
          coinsAdded,
          amountInr,
          newBalance,
          newExp,
          newVipLevel,
          newVipTitle,
          unlockedFirstRechargeRewards,
        }) => {
          setIsProcessingPayment(false);
          setIsPaidUpiModalOpen(false);
          setRazorpayErrorDetail(null);

          const nowMs = Date.now();
          const oneWeekExpiresAt = nowMs + SEVEN_DAYS_MS;

          let firstRechargeUpdates: Record<string, any> = {};
          if (unlockedFirstRechargeRewards) {
            const existingBackpack = Array.isArray(user.backpackItems) ? user.backpackItems : [];
            const filtered = existingBackpack.filter(
              (i) => i.itemId !== FIRST_RECHARGE_FRAME_ID && i.itemId !== FIRST_RECHARGE_ENTRY_ID
            );
            firstRechargeUpdates = {
              hasClaimedFirstRecharge: true,
              activeAvatarFrame: FIRST_RECHARGE_FRAME_ID,
              avatarFrame: FIRST_RECHARGE_FRAME_ID,
              activeEntryEffect: FIRST_RECHARGE_ENTRY_ID,
              entranceEffect: FIRST_RECHARGE_ENTRY_ID,
              backpackItems: [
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
              ],
            };
          }

          const nextVipTier =
            newVipLevel >= 10 ? 'SVIP' : newVipLevel >= 1 ? 'VIP' : 'none';
          const nextRechargeInr = (user.totalRechargeInr || 0) + amountInr;
          await updateUser({
            diamonds: newBalance,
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
            vipTier: nextVipTier,
            vipBadgeUrl: newVipLevel > 0 ? `vip-badge-${newVipLevel}` : '',
            economyResetV1: true,
            ...firstRechargeUpdates,
          });

          setActiveOrderId(paymentId);
          setVerifiedReceipt({
            paymentId,
            diamondsAdded: coinsAdded,
            amountInr,
            newBalance,
          });
          soundEngine.playSuccess();
          try {
            confetti({
              particleCount: 90,
              spread: 70,
              origin: { y: 0.6 },
            });
          } catch {}
          setIsPaymentModalOpen(true);
          showToast(
            unlockedFirstRechargeRewards
              ? `🎉 ${coinsAdded.toLocaleString('en-IN')} Diamonds + 1 Week Royal Entry & Frame Unlocked! 👑`
              : `🎉 ${coinsAdded.toLocaleString('en-IN')} Diamonds added after verified payment!`,
            'success'
          );
        },
        onDismissOrError: (msg, detail) => {
          setIsProcessingPayment(false);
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
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // Launch Razorpay Payment Gateway directly while keeping modal open underneath for recovery / UPI QR
  const handleDirectPayWithChannel = (
    channelOverride?: 'PhonePe' | 'Google Pay' | 'Paytm' | 'UPI'
  ) => {
    if (RAZORPAY_USER_CHECKOUT_ON_HOLD) {
      handleOpenOfflineUpiFallback();
      return;
    }
    const targetChannel = channelOverride || selectedChannel;
    const appId = getAppIdFromChannel(targetChannel);
    setSelectedChannel(targetChannel);
    setPaymentPreferredApp(appId);
    setPaymentModalMode('razorpay');
    setRazorpayErrorDetail(null);
    setActiveOrderId(`CZ_${Date.now()}`);
    setIsPaidUpiModalOpen(true);
    void handleOpenRazorpayCheckout(appId);
  };

  const handleOpenOfflineUpiFallback = () => {
    soundEngine.playClick();
    setPaymentPreferredApp(getAppIdFromChannel(selectedChannel));
    setPaymentModalMode('upi_utr');
    setRazorpayErrorDetail(null);
    setActiveOrderId(`UPI_${Date.now()}`);
    setIsPaidUpiModalOpen(true);
  };

  // Handle bottom Pay Click -> Launch Offline Payment QR (or Razorpay when enabled)
  const handleInitiatePay = () => {
    if (RAZORPAY_USER_CHECKOUT_ON_HOLD) {
      handleOpenOfflineUpiFallback();
      return;
    }
    handleDirectPayWithChannel(selectedChannel);
  };

  const pendingPaidRequests = paidRequests.filter((r) => isPendingRechargeStatus(r.status));

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] max-w-md mx-auto relative flex flex-col font-sans pb-28">
      {/* 1. TOP HEADER & TABS */}
      <div className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-md px-4 py-3 flex items-center justify-between border-b border-[#E2E8F0] shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
        <button
          type="button"
          onClick={navigateBack}
          className="p-1.5 -ml-1.5 text-[#0F172A] hover:text-[#6366F1] transition cursor-pointer active:scale-95"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.4]" />
        </button>

        {/* Center Tabs: Diamonds | Crystal */}
        <div className="flex items-center space-x-7">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setWalletTab('diamonds');
            }}
            className={`text-base font-black transition cursor-pointer relative pb-1 ${
              walletTab === 'diamonds'
                ? 'text-[#0F172A] font-extrabold after:content-[""] after:absolute after:bottom-0 after:left-1/2 after:-translate-x-1/2 after:w-5 after:h-0.5 after:bg-[#6366F1] after:rounded-full'
                : 'text-[#94A3B8] font-semibold hover:text-[#64748B]'
            }`}
          >
            Diamonds
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setWalletTab('crystal');
            }}
            className={`text-base font-black transition cursor-pointer relative pb-1 ${
              walletTab === 'crystal'
                ? 'text-[#0F172A] font-extrabold after:content-[""] after:absolute after:bottom-0 after:left-1/2 after:-translate-x-1/2 after:w-5 after:h-0.5 after:bg-[#6366F1] after:rounded-full'
                : 'text-[#94A3B8] font-semibold hover:text-[#64748B]'
            }`}
          >
            Crystal
          </button>
        </div>

        {/* Empty placeholder for symmetry */}
        <div className="w-6" />
      </div>

      {/* 2. BODY CONTENT */}
      {walletTab === 'diamonds' ? (
        <div className="px-4 pt-3 space-y-3.5">
          {/* AVAILABLE DIAMONDS CARD */}
          <div
            className="rounded-2xl p-4 border border-sky-200 shadow-[0_4px_20px_rgba(15,23,42,0.06)]"
            style={{
              background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)',
            }}
          >
            <div className="flex items-center justify-between text-xs font-semibold text-[#64748B]">
              <span className="text-[#0F172A] text-xs font-bold tracking-tight">Available Diamonds</span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsHistoryOpen(true);
                }}
                className="text-[#6366F1] hover:text-indigo-700 text-xs font-bold flex items-center space-x-0.5 cursor-pointer"
              >
                <span>History</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center mt-3 space-x-2.5">
              {/* 3D Cyan Diamond Icon */}
              <div className="w-10 h-9 flex items-center justify-center">
                <svg viewBox="0 0 64 64" className="w-9 h-9 drop-shadow">
                  <polygon points="20,14 44,14 56,26 8,26" fill="#cffafe" />
                  <polygon points="8,26 24,26 32,54" fill="#0891b2" />
                  <polygon points="24,26 40,26 32,54" fill="#06b6d4" />
                  <polygon points="40,26 56,26 32,54" fill="#0284c7" />
                  <polygon points="20,14 32,14 24,26" fill="#bae6fd" />
                  <polygon points="32,14 44,14 40,26" fill="#7dd3fc" />
                  <polygon points="20,14 8,26 24,26" fill="#38bdf8" />
                  <polygon points="44,14 56,26 40,26" fill="#0ea5e9" />
                  <circle cx="22" cy="18" r="2" fill="#ffffff" />
                </svg>
              </div>

              {/* Diamonds Balance */}
              <span className="text-3xl font-black text-[#0F172A] tracking-tight tabular-nums">
                {(user.diamonds || 0).toLocaleString()}
              </span>
            </div>
          </div>

          {/* DIAMOND RECHARGE & ₹79 FIRST RECHARGE SPECIAL BANNER */}
          <div
            onClick={() => {
              soundEngine.playClick();
              setIsCoinRechargeOpen(true);
            }}
            className="rounded-2xl p-3.5 bg-[#FFFFFF] border border-sky-200 text-[#0F172A] shadow-[0_4px_20px_rgba(15,23,42,0.06)] cursor-pointer flex items-center justify-between transition hover:border-sky-300"
          >
            <div className="space-y-0.5">
              <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-sm bg-sky-100 border border-sky-300 text-sky-800 text-[9px] font-black uppercase">
                <Sparkles className="w-2.5 h-2.5 text-sky-600" />
                <span>
                  {user.hasClaimedFirstRecharge
                    ? RAZORPAY_USER_CHECKOUT_ON_HOLD
                      ? 'Diamond & VIP EXP Store'
                      : 'Razorpay Diamond & VIP EXP Store'
                    : 'First Recharge Special: Only ₹79!'}
                </span>
              </div>
              <div className="text-sm font-black text-[#0F172A] tabular-nums">
                Diamonds: <span className="text-sky-600">{(user.diamonds || 0).toLocaleString('en-IN')} 💎</span> •{' '}
                <span className="text-[#6366F1]">VIP.{user.vipLevel ?? 0}</span>
              </div>
              <div className="text-[10px] text-[#64748B]">
                {user.hasClaimedFirstRecharge
                  ? RAZORPAY_USER_CHECKOUT_ON_HOLD
                    ? 'Tap to recharge Diamonds & unlock VIP 1-50 privileges via Payment QR'
                    : 'Tap to recharge Diamonds & unlock VIP 1-50 privileges via Razorpay'
                  : '1st Recharge Bonus: 1 Week Royal Throne Entry & Animated Crown Frame 👑'}
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shrink-0 shadow-sm shadow-indigo-500/20">
              Recharge
            </span>
          </div>

          {/* Recharge Agency Card (Visible only when active agent) */}
          {user.isRechargeAgency && user.agencyStatus === 'active' && (
            <div
              onClick={() => {
                soundEngine.playClick();
                setIsAgencyPortalOpen(true);
              }}
              className="rounded-2xl p-3.5 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white shadow-md cursor-pointer flex items-center justify-between transition hover:brightness-105"
            >
              <div className="space-y-0.5">
                <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-sm bg-black/30 text-amber-200 text-[9px] font-black uppercase">
                  <Store className="w-2.5 h-2.5 text-amber-200" />
                  <span>Authorized Recharge Agency • {user.agencyCode || '#AGENCY'}</span>
                </div>
                <div className="text-sm font-black text-white tabular-nums">
                  Agency Quota: 💎 {(user.agencyDiamondBalance ?? 0).toLocaleString()} • ₹{(user.agencyInrBalance ?? 0).toLocaleString('en-IN')}
                </div>
                <div className="text-[10px] text-amber-100">
                  Tap to open Agency Portal &amp; instant user recharge by Chatzo User ID
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-white text-amber-800 font-black text-xs shrink-0 shadow-sm">
                Portal
              </span>
            </div>
          )}

          {/* FESTIVE PROMOTIONAL BANNER ("दैनिक उपहार पैक") */}
          <div className="rounded-2xl p-3.5 bg-gradient-to-r from-[#df1b78] via-[#ab22b7] to-[#731ca4] text-white shadow-md relative overflow-hidden flex items-center justify-between">
            {/* Ambient shimmer circles */}
            <div className="absolute top-0 right-1/3 w-32 h-32 bg-yellow-400/15 rounded-full blur-xl pointer-events-none" />
            <div className="absolute -bottom-6 right-2 w-28 h-28 bg-pink-400/25 rounded-full blur-lg pointer-events-none" />

            {/* Left text & pill */}
            <div className="relative z-10">
              <h3 className="text-xl font-black text-white tracking-wide flex items-center space-x-1.5 drop-shadow-sm">
                <span>दैनिक उपहार पैक</span>
                <Sparkles className="w-4 h-4 text-yellow-300 animate-pulse" />
              </h3>

              <div className="mt-2">
                <span className="inline-block px-3 py-1 rounded-full bg-[#6d1396]/85 border border-purple-300/40 text-[11px] font-bold text-white shadow-sm">
                  विशेष लाभ
                </span>
              </div>
            </div>

            {/* Right 3D Gift Box Visual */}
            <div className="relative z-10 w-24 h-20 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 100 80" className="w-20 h-20 drop-shadow-lg">
                <defs>
                  <linearGradient id="boxBlue" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#0284c7" />
                  </linearGradient>
                  <linearGradient id="lidBlue" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#7dd3fc" />
                    <stop offset="100%" stopColor="#0ea5e9" />
                  </linearGradient>
                </defs>
                {/* Glowing Burst background */}
                <circle cx="50" cy="40" r="28" fill="#fde047" opacity="0.3" />
                {/* Diamonds erupting from box */}
                <polygon points="46,12 54,12 58,18 42,18" fill="#cffafe" />
                <polygon points="42,18 58,18 50,30" fill="#38bdf8" />
                <polygon points="62,18 70,18 74,23 58,23" fill="#bae6fd" />
                <polygon points="58,23 74,23 66,32" fill="#0284c7" />
                <polygon points="28,20 36,20 40,25 24,25" fill="#e0f2fe" />
                <polygon points="24,25 40,25 32,34" fill="#06b6d4" />
                {/* Gift Box Body */}
                <polygon points="25,38 75,38 68,68 32,68" fill="url(#boxBlue)" stroke="#0369a1" strokeWidth="1" />
                {/* Yellow Ribbons */}
                <polygon points="46,38 54,38 52,68 48,68" fill="#facc15" />
                {/* Floating Lid tilted */}
                <g transform="rotate(-14 50 34)">
                  <rect x="20" y="30" width="60" height="10" rx="3" fill="url(#lidBlue)" stroke="#bae6fd" strokeWidth="1" />
                  <rect x="46" y="30" width="8" height="10" fill="#fde047" />
                  {/* Ribbon bow on top */}
                  <ellipse cx="44" cy="27" rx="6" ry="4" fill="#facc15" />
                  <ellipse cx="56" cy="27" rx="6" ry="4" fill="#facc15" />
                  <circle cx="50" cy="28" r="3" fill="#eab308" />
                </g>
                {/* Sparkles */}
                <polygon points="80,14 83,18 87,19 83,21 80,25 78,21 74,19 78,18" fill="#fef08a" />
                <polygon points="18,24 20,27 23,28 20,29 18,32 16,29 13,28 16,27" fill="#fef08a" />
              </svg>
            </div>
          </div>

          {/* 6 DIAMOND PACKAGES GRID (2 ROWS x 3 COLUMNS) */}
          <div className="grid grid-cols-3 gap-2.5">
            {diamondPackages.map((pkg, idx) => {
              const isSelected = pkg.id === selectedPkgId;
              const tierNumber = pkg.tier || idx + 1;

              return (
                <div
                  key={pkg.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedPkgId(pkg.id);
                  }}
                  className={`rounded-2xl transition-all cursor-pointer relative flex flex-col justify-between active:scale-[0.98] shadow-[0_4px_14px_rgba(15,23,42,0.04)] ${
                    isSelected
                      ? 'border-2 border-[#6366F1] bg-indigo-50/60 shadow-md shadow-indigo-500/10'
                      : 'border border-[#E2E8F0] bg-[#FFFFFF] hover:border-indigo-300'
                  }`}
                >
                  {/* Top Discount Tag */}
                  <div className="p-1.5 flex justify-center">
                    <span className="bg-rose-500 text-white text-[9.5px] font-black px-2 py-0.5 rounded-full leading-none shadow-xs">
                      {pkg.discountLabel || pkg.tag || '-INR 4.16'}
                    </span>
                  </div>

                  {/* Middle: Diamond Graphic & Amount */}
                  <div className="px-1 py-1 text-center flex flex-col items-center justify-center">
                    <TierDiamondIcon tier={tierNumber} />

                    <div className="text-sm font-black text-sky-600 tracking-tight mt-0.5 tabular-nums">
                      {pkg.diamonds.toLocaleString()}
                    </div>
                  </div>

                  {/* Bottom Price Area */}
                  {isSelected ? (
                    <div className="bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white py-1.5 px-1 text-center w-full rounded-b-[13px] mt-1.5 tabular-nums">
                      <div className="text-xs font-black leading-tight text-white">
                        INR {pkg.inr.toLocaleString()}
                      </div>
                      <div className="text-[9px] text-indigo-100 font-medium line-through leading-tight">
                        INR {pkg.originalInr ? pkg.originalInr.toLocaleString() : (pkg.inr * 1.05).toFixed(2)}
                      </div>
                    </div>
                  ) : (
                    <div className="py-1.5 px-1 text-center w-full mt-1.5 tabular-nums">
                      <div className="text-xs font-black text-[#0F172A] leading-tight">
                        INR {pkg.inr.toLocaleString()}
                      </div>
                      <div className="text-[9px] text-[#94A3B8] font-medium line-through leading-tight">
                        INR {pkg.originalInr ? pkg.originalInr.toLocaleString() : (pkg.inr * 1.05).toFixed(2)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* VERIFIED PAID PAYMENT METHODS */}
          <div className="pt-2 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#0F172A] px-1">
              <div className="flex items-center space-x-1.5">
                <span>Verified Paid Recharge:</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-black">
                  {RAZORPAY_USER_CHECKOUT_ON_HOLD ? 'PAYMENT QR' : 'RAZORPAY LIVE'}
                </span>
              </div>

              {!RAZORPAY_USER_CHECKOUT_ON_HOLD && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setIsChannelSelectorOpen(true);
                  }}
                  className="text-[#6366F1] hover:text-indigo-700 font-semibold flex items-center space-x-0.5 cursor-pointer text-xs"
                >
                  <span>{selectedChannel}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {!RAZORPAY_USER_CHECKOUT_ON_HOLD && (
              <div className="grid grid-cols-2 gap-2">
                {WALLET_UPI_CHANNELS.map((ch) => {
                  const isSelected = selectedChannel === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      disabled={isProcessingPayment}
                      onClick={() => handleDirectPayWithChannel(ch.id)}
                      className={`p-2.5 rounded-2xl border transition cursor-pointer disabled:opacity-50 flex items-center justify-between text-left active:scale-[0.98] ${
                        isSelected
                          ? `${ch.activeBorder} ${ch.activeBg}`
                          : 'border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div className="flex items-center space-x-2 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-[10px] shrink-0 shadow-xs ${ch.iconBg}`}
                        >
                          {ch.logoText}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-black text-[#0F172A] truncate">
                            {ch.label}
                          </div>
                          <div className="text-[9px] font-semibold text-[#64748B] truncate tabular-nums">
                            Pay ₹{activePackage.inr} via Razorpay
                          </div>
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#94A3B8] shrink-0 ml-1" />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Direct Offline UPI / QR (Manual Verify) Option */}
            <button
              type="button"
              onClick={handleOpenOfflineUpiFallback}
              className="w-full p-3 rounded-2xl bg-gradient-to-r from-emerald-50 via-white to-indigo-50 border border-emerald-200 hover:border-emerald-400 flex items-center justify-between text-left transition cursor-pointer active:scale-[0.99]"
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <QrCode className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black text-[#0F172A] truncate">
                    Offline Payment QR (Manual Verify)
                  </div>
                  <div className="text-[10px] text-[#64748B] truncate tabular-nums">
                    Scan or Save QR to pay ₹{activePackage.inr.toLocaleString('en-IN')} &amp; submit 12-digit UTR
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-black text-emerald-700 bg-emerald-100 px-2 py-1 rounded-lg shrink-0">
                Scan / Save QR
              </span>
            </button>

            {pendingPaidRequests.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsHistoryOpen(true);
                }}
                className="w-full p-2.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between text-left cursor-pointer hover:border-amber-300"
              >
                <div className="flex items-center space-x-2 min-w-0">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-black text-amber-900 truncate">
                      {pendingPaidRequests.length} Offline Payment QR Request Pending Admin Verification
                    </div>
                    <div className="text-[10px] text-amber-700 truncate font-mono">
                      Latest UTR: {pendingPaidRequests[0].utrNumber || pendingPaidRequests[0].utr} • ₹
                      {pendingPaidRequests[0].amountInr}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-amber-700 shrink-0" />
              </button>
            )}

            {/* Host / Official 10% Commission or Join Host / Official Team Card */}
            {isReferralEligibleUser(user) ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setCurrentScreen('referral-team');
                }}
                className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-[#1D0F3B] via-[#281450] to-[#170B30] border border-amber-400/40 text-white flex items-center justify-between text-left cursor-pointer active:scale-[0.99] shadow-md"
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-950 flex items-center justify-center shrink-0">
                    <Crown className="w-4 h-4 stroke-[2.4]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-amber-300 truncate">
                      My Team
                    </div>
                    <div className="text-[10.5px] text-purple-200/85 truncate tabular-nums">
                      Code: {user.uniqueId} · Earned +
                      {(user.totalReferralEarnings || 0).toLocaleString('en-IN')} 💎 · Payout Setup
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-amber-300 shrink-0" />
              </button>
            ) : user.role !== 'superadmin' ? (
              user.referredBy ? (
                <div className="w-full p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-left">
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-black text-emerald-950 truncate">
                        Team Permanently Linked
                      </div>
                      <div className="text-[10px] text-emerald-700 font-mono truncate">
                        Under {user.referredByName || 'Host'} (ID {user.referredByUniqueId})
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    openJoinTeamModal({ isFirstLoginPrompt: false });
                  }}
                  className="w-full p-3 rounded-2xl bg-white border border-purple-200 hover:border-purple-400 flex items-center justify-between text-left cursor-pointer active:scale-[0.99]"
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                      <UserPlus className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[#0F172A] truncate">
                        Join Host / Official Team
                      </div>
                      <div className="text-[10px] text-[#64748B] truncate">
                        {pendingTeamInvites.length > 0
                          ? `${pendingTeamInvites.length} pending invite · Tap to respond`
                          : 'Enter an 8-digit Host or Official Invite ID'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-purple-600 shrink-0" />
                </button>
              )
            ) : null}
          </div>
        </div>
      ) : (
        /* CRYSTAL TAB CONTENT */
        <div className="px-4 pt-4 space-y-4">
          <div
            className="rounded-2xl p-5 text-[#0F172A] border border-indigo-200 shadow-[0_4px_20px_rgba(15,23,42,0.06)]"
            style={{
              background: 'linear-gradient(135deg, #EEF2FF 0%, #F5F3FF 50%, #ECFEFF 100%)',
            }}
          >
            <span className="text-xs text-[#6366F1] font-bold uppercase tracking-wider block">
              Available Crystal Balance
            </span>
            <div className="text-3xl font-black text-[#0F172A] mt-1 flex items-baseline space-x-1.5 tabular-nums">
              <span className="text-sky-500">💎</span>
              <span>{(user.diamonds || 0).toLocaleString()}</span>
              <span className="text-xs font-semibold text-[#64748B]">Crystals</span>
            </div>
            <p className="text-[11px] text-[#64748B] mt-1">
              Crystals received from live room gifts can be exchanged for diamonds or withdrawn to your bank account.
            </p>

            <div className="mt-4 flex items-center space-x-2.5">
              <button
                type="button"
                onClick={() => setIsWithdrawOpen(true)}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#10B981] to-teal-500 text-white text-xs font-black shadow-md shadow-emerald-500/20 active:scale-95 transition cursor-pointer flex items-center justify-center space-x-1.5"
              >
                <ArrowDownToLine className="w-4 h-4" />
                <span>Withdraw to UPI/Bank</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setWalletTab('diamonds');
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1F5F9] text-[#0F172A] text-xs font-black border border-[#E2E8F0] active:scale-95 transition cursor-pointer flex items-center justify-center space-x-1.5"
              >
                <span>Recharge Diamonds</span>
              </button>
            </div>
          </div>

          {/* Crystal conversion guide */}
          <div className="p-4 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_2px_10px_rgba(15,23,42,0.03)] text-xs text-[#64748B] space-y-2">
            <h4 className="font-bold text-[#0F172A] flex items-center space-x-1.5">
              <Info className="w-4 h-4 text-[#6366F1]" />
              <span>Crystal & Earnings Guide</span>
            </h4>
            <p className="text-[11px] text-[#64748B] leading-relaxed">
              1. Minimum withdrawal threshold is ₹500 directly transferred to your verified UPI ID within 24 hours.
            </p>
            <p className="text-[11px] text-[#64748B] leading-relaxed">
              2. 100% genuine verified transactions with official invoice and UTR payment proof.
            </p>
          </div>
        </div>
      )}

      {/* 3. FIXED BOTTOM BAR (VERIFIED PAID PAY BUTTON & RECHARGE AGREEMENT) */}
      {walletTab === 'diamonds' && (
        <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto p-4 bg-[#FFFFFF]/95 backdrop-blur-md border-t border-[#E2E8F0] z-30 shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
          {/* PAY BUTTON -> LAUNCHES PAYMENT QR (OR RAZORPAY WHEN ENABLED) */}
          <button
            type="button"
            disabled={isProcessingPayment}
            onClick={handleInitiatePay}
            className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-105 disabled:opacity-50 active:scale-[0.98] transition cursor-pointer text-white font-black text-base shadow-lg shadow-indigo-500/25 flex items-center justify-center space-x-2"
          >
            {isProcessingPayment ? (
              <RefreshCw className="w-4 h-4 animate-spin text-white" />
            ) : RAZORPAY_USER_CHECKOUT_ON_HOLD ? (
              <QrCode className="w-4 h-4 text-emerald-300" />
            ) : (
              <Zap className="w-4 h-4 text-amber-300" />
            )}
            <span>
              {RAZORPAY_USER_CHECKOUT_ON_HOLD
                ? `Pay INR ${activePackage.inr.toLocaleString()} • Payment QR`
                : isProcessingPayment
                ? 'Opening Razorpay Checkout...'
                : `Pay INR ${activePackage.inr.toLocaleString()} • Razorpay`}
            </span>
          </button>

          {/* AGREEMENT CHECKBOX ROW */}
          <div className="mt-2.5 flex items-center justify-center space-x-2 text-[11px] text-[#64748B]">
            <div className="w-4 h-4 rounded-full bg-[#6366F1] flex items-center justify-center text-white shrink-0">
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </div>

            <div>
              <span>Ticks it means you agree </span>
              <button
                type="button"
                onClick={() => setIsAgreementOpen(true)}
                className="text-[#0F172A] font-bold underline cursor-pointer hover:text-[#6366F1]"
              >
                Recharge Agreement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. RECHARGE AGREEMENT MODAL */}
      {isAgreementOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-md p-3">
          <div className="w-full max-w-md rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.16)] space-y-3.5 animate-in slide-in-from-bottom">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
              <h3 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                <span>Recharge & Payment Agreement</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAgreementOpen(false)}
                className="p-1 rounded-full hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-[#64748B] max-h-60 overflow-y-auto pr-1 leading-relaxed">
              <p>
                <strong className="text-[#0F172A]">1. Instant Diamond Delivery:</strong> Diamonds purchased through this gateway are credited immediately to your Chatzo account balance upon confirmation.
              </p>
              <p>
                <strong className="text-[#0F172A]">2. Proportional Pricing:</strong> Base rate is set at ₹79 for 15,000 Diamonds. Higher value packs include higher diamond volumes and discount values as indicated.
              </p>
              <p>
                <strong className="text-[#0F172A]">3. Non-Transferable:</strong> Virtual diamonds are digital entertainment goods meant for party rooms, gifting, and VIP tier advancement inside the Chatzo platform.
              </p>
              <p>
                <strong className="text-[#0F172A]">4. Security & Support:</strong> All transactions are processed through encrypted UPI channels. If you have any dispute, contact 24/7 Chatzo support with your Order ID.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsAgreementOpen(false)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-black cursor-pointer active:scale-95 transition"
            >
              I Understand & Agree
            </button>
          </div>
        </div>
      )}

      {/* 5. CHANNEL SELECTOR MODAL */}
      {isChannelSelectorOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-md p-3">
          <div className="w-full max-w-md rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.16)] space-y-3 animate-in slide-in-from-bottom">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <h3 className="text-sm font-black text-gray-900">Select UPI App (Tap to Open Directly)</h3>
              <button
                type="button"
                onClick={() => setIsChannelSelectorOpen(false)}
                className="p-1 rounded-full hover:bg-gray-100 text-gray-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {WALLET_UPI_CHANNELS.map((channel) => (
                <div
                  key={channel.id}
                  onClick={() => {
                    setIsChannelSelectorOpen(false);
                    handleDirectPayWithChannel(channel.id);
                  }}
                  className={`p-3 rounded-2xl border transition cursor-pointer flex items-center justify-between ${
                    selectedChannel === channel.id
                      ? 'border-black bg-gray-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-[10px] ${channel.iconBg}`}
                    >
                      {channel.logoText}
                    </div>
                    <div>
                      <div className="text-xs font-black text-gray-900">{channel.label}</div>
                      <div className="text-[10px] text-gray-500">{channel.subLabel}</div>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 flex items-center space-x-1">
                    <span>Pay ₹{activePackage.inr}</span>
                    <ExternalLink className="w-3 h-3" />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. VERIFIED PAID RECHARGE RECEIPT MODAL */}
      {isPaymentModalOpen && verifiedReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-md p-3">
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.16)] space-y-4 animate-in zoom-in-95">
            <div className="space-y-3 text-center py-2">
              <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-[#10B981] flex items-center justify-center mx-auto shadow-sm">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>

              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700">
                  Razorpay Payment Verified
                </span>
                <h4 className="text-base font-black text-[#0F172A] mt-0.5">Recharge Successful!</h4>
                <p className="text-xs text-[#64748B] mt-1">
                  Added <strong className="text-emerald-600">+{verifiedReceipt.diamondsAdded.toLocaleString('en-IN')} Diamonds</strong> to your wallet balance.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#64748B] space-y-1.5 text-left">
                <div className="flex justify-between">
                  <span>Payment ID:</span>
                  <strong className="text-[#0F172A] font-mono text-[11px]">{verifiedReceipt.paymentId}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Amount Paid:</span>
                  <strong className="text-[#0F172A]">INR {verifiedReceipt.amountInr.toLocaleString('en-IN')}</strong>
                </div>
                <div className="flex justify-between">
                  <span>New Balance:</span>
                  <strong className="text-sky-600">
                    {verifiedReceipt.newBalance.toLocaleString('en-IN')} 💎
                  </strong>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsPaymentModalOpen(false);
                  setVerifiedReceipt(null);
                }}
                className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs cursor-pointer active:scale-95 transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. TRANSACTION HISTORY MODAL */}
      {isHistoryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-md p-3">
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.16)] space-y-3.5 animate-in zoom-in-95 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
              <h3 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                <History className="w-4 h-4 text-[#6366F1]" />
                <span>Wallet &amp; Diamond History</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsHistoryOpen(false)}
                className="p-1 rounded-full hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 flex-1 pr-1">
              {paidRequests.length > 0 && (
                <div className="space-y-1.5 pb-2 border-b border-[#E2E8F0]">
                  <div className="text-[10px] font-black uppercase tracking-wider text-indigo-700">
                    Verified UPI UTR Requests
                  </div>
                  {paidRequests.map((req) => {
                    const isPending = isPendingRechargeStatus(req.status);
                    const utrVal = req.utrNumber || req.utr;
                    const unitsVal = req.coinsOrDiamondsToCredit || req.units;
                    return (
                    <div
                      key={req.id}
                      className="p-2.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-black text-[#0F172A] truncate">
                          ₹{req.amountInr} • UTR {utrVal}
                        </div>
                        <div className="text-[10px] text-[#64748B]">
                          {new Date(req.createdAtMs).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-2 tabular-nums">
                        <div className="font-black text-sky-700">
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
                  );})}
                </div>
              )}

              {walletTransactions.length === 0 && recentOrders.length === 0 && paidRequests.length === 0 ? (
                <div className="text-center py-8 text-[#94A3B8] text-xs">
                  No wallet history yet.
                </div>
              ) : (
                walletTransactions.map((tx) => {
                  const isDebit = tx.amount < 0;
                  const unitSymbol = '💎';
                  const formattedAmount = `${isDebit ? '-' : '+'}${Math.abs(tx.amount).toLocaleString('en-IN')}`;
                  const badgeLabel =
                    tx.type === 'gift_received'
                      ? '20% Receiver'
                      : tx.type === 'host_commission'
                      ? '10% Room Host'
                      : tx.type === 'gift_sent'
                      ? 'Gift Sent'
                      : tx.status;

                  return (
                    <div
                      key={tx.id}
                      className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-black text-[#0F172A] truncate">{tx.title}</div>
                        <div className="text-[10px] text-[#64748B] truncate">
                          {tx.date}
                          {tx.paymentMethod ? ` • ${tx.paymentMethod}` : ''}
                        </div>
                      </div>
                      <div className="text-right tabular-nums shrink-0">
                        <div
                          className={`font-black ${
                            isDebit
                              ? 'text-rose-600'
                              : tx.type === 'host_commission'
                              ? 'text-indigo-700'
                              : 'text-[#10B981]'
                          }`}
                        >
                          {formattedAmount} {unitSymbol}
                        </div>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full border inline-block ${
                            tx.type === 'host_commission'
                              ? 'text-indigo-700 bg-indigo-50 border-indigo-200'
                              : tx.type === 'gift_sent'
                              ? 'text-rose-700 bg-rose-50 border-rose-200'
                              : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                          }`}
                        >
                          {badgeLabel}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* 8. WITHDRAWAL MODAL (FOR CRYSTAL TAB) */}
      {isWithdrawOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-md p-3">
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFFFF] border border-[#E2E8F0] p-5 text-[#0F172A] shadow-[0_20px_50px_rgba(15,23,42,0.16)] space-y-3.5 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
              <h3 className="text-sm font-black text-[#0F172A] flex items-center space-x-1.5">
                <ArrowDownToLine className="w-4 h-4 text-[#10B981]" />
                <span>Withdraw Crystals to UPI</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsWithdrawOpen(false)}
                className="p-1 rounded-full hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = parseFloat(withdrawAmount);
                if (!amt || amt < 500) {
                  showToast('Minimum withdrawal is ₹500', 'error');
                  return;
                }
                withdrawEarnings(amt, `UPI (${withdrawUpi})`);
                setIsWithdrawOpen(false);
                showToast(`Withdrawal request of ₹${amt} submitted!`, 'success');
              }}
              className="space-y-3"
            >
              <div>
                <label className="text-[11px] font-bold text-[#0F172A] block mb-1">
                  Amount in INR (₹)
                </label>
                <input
                  type="number"
                  min="500"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-sm font-bold text-[#0F172A] focus:outline-none focus:border-[#6366F1]"
                  placeholder="Min ₹500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#0F172A] block mb-1">
                  Your UPI ID (VPA)
                </label>
                <input
                  type="text"
                  value={withdrawUpi}
                  onChange={(e) => setWithdrawUpi(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-sm font-medium text-[#0F172A] focus:outline-none focus:border-[#6366F1]"
                  placeholder="name@okaxis"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white text-xs font-black cursor-pointer active:scale-95 transition"
              >
                Confirm Withdrawal
              </button>
            </form>
          </div>
        </div>
      )}

      <UpiPaymentOptionsModal
        isOpen={isPaidUpiModalOpen}
        onClose={() => {
          setIsPaidUpiModalOpen(false);
          setRazorpayErrorDetail(null);
        }}
        packId={activePackage.id}
        amountInr={activePackage.inr}
        units={activePackage.diamonds}
        creditTarget="diamonds"
        itemLabel={`${activePackage.diamonds.toLocaleString('en-IN')} Diamonds`}
        orderId={activeOrderId || `CZ_${Date.now()}`}
        userUid={auth.currentUser?.uid || user.id}
        userUniqueId={user.uniqueId || ''}
        userName={user.name || 'Chatzo User'}
        userAvatar={user.avatar}
        initialMode={paymentModalMode}
        initialPreferredApp={paymentPreferredApp}
        isProcessing={isProcessingPayment}
        razorpayErrorDetail={razorpayErrorDetail}
        onClearRazorpayError={() => setRazorpayErrorDetail(null)}
        onOpenRazorpayCheckout={(appId) => {
          handleOpenRazorpayCheckout(appId || getAppIdFromChannel(selectedChannel));
        }}
        onNotify={showToast}
      />

      <RechargeModal
        isOpen={isCoinRechargeOpen}
        onClose={() => setIsCoinRechargeOpen(false)}
      />

      <AgencyApplicationModal
        isOpen={isAgencyAppOpen}
        onClose={() => setIsAgencyAppOpen(false)}
      />

      <RechargeAgencyPortalModal
        isOpen={isAgencyPortalOpen}
        onClose={() => setIsAgencyPortalOpen(false)}
      />
    </div>
  );
};
