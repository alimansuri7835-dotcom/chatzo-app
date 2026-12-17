export type RechargePackId =
  | 'pack_79'
  | 'pack_200'
  | 'pack_500'
  | 'pack_1000'
  | 'pack_2500'
  | 'pack_5000';

export interface RechargeStarterReward {
  id: string;
  itemId: string;
  name: string;
  category: 'avatar-frame' | 'entrance-effect' | 'badge';
  icon: string;
  durationDays: number;
  description: string;
}

export interface RechargePackConfig {
  id: RechargePackId;
  title: string;
  priceInr: number;
  amountPaise: number;
  baseCoins: number;
  bonusCoins: number;
  totalCoins: number;
  exp: number;
  isFirstRechargeOnly?: boolean;
  badgeText?: string;
  popular?: boolean;
  vipUnlockHint?: string;
  starterRewards?: RechargeStarterReward[];
}

/** Exact 7 days (1 Week) in milliseconds: 7 * 24 * 60 * 60 * 1000 */
export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/** Backward-compatible alias retained for legacy imports */
export const TEN_DAYS_MS = SEVEN_DAYS_MS;

export const FIRST_RECHARGE_FRAME_ID = 'frame-first-recharge';
export const FIRST_RECHARGE_ENTRY_ID = 'cyber_car_entry';

export const FIRST_RECHARGE_BONUS_ENTRY_VIDEO_URL =
  '/assets/aistudio/1st-recharge-entry_8sW6y6B1_f251da4e.mp4';

export const FIRST_RECHARGE_BONUS_FRAME_VIDEO_URL =
  '/assets/aistudio/eslamusser_ssspin.io_1796456651_54ed48b0.mp4';

/**
 * Razorpay Live Checkout Configuration
 */
export const RAZORPAY_LIVE_KEY_ID = 'rzp_live_Tz7YO2amV1gTMv';

export function isValidRazorpayPublicKeyId(keyId?: string | null): boolean {
  const trimmed = String(keyId || '').trim();
  if (!trimmed || trimmed.includes('YOUR_KEY_ID')) return false;
  return /^rzp_(live|test)_[A-Za-z0-9]{8,40}$/.test(trimmed);
}

const ENV_RZP_KEY =
  typeof import.meta !== 'undefined' ? String((import.meta as any).env?.VITE_RAZORPAY_KEY_ID || '').trim() : '';

export const RAZORPAY_TEST_KEY_ID: string = isValidRazorpayPublicKeyId(ENV_RZP_KEY)
  ? ENV_RZP_KEY
  : RAZORPAY_LIVE_KEY_ID;

export const RAZORPAY_CHECKOUT_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

/**
 * Hold flag: Keep Razorpay checkout hidden from users while Live website approval is pending.
 * Set to false later when Razorpay gateway is ready for users.
 */
export const RAZORPAY_USER_CHECKOUT_ON_HOLD = true;

export const RAZORPAY_CLIENT_CONFIG = {
  keyId: RAZORPAY_LIVE_KEY_ID,
  currency: 'INR' as const,
  merchantName: 'Chatzo',
  checkoutScriptUrl: RAZORPAY_CHECKOUT_SCRIPT_URL,
};

export const FIRST_RECHARGE_REWARD_ITEMS: RechargeStarterReward[] = [
  {
    id: 'reward_first_recharge_frame',
    itemId: FIRST_RECHARGE_FRAME_ID,
    name: 'First Recharge Royal Frame',
    category: 'avatar-frame',
    icon: '👑',
    durationDays: 7,
    description: '1 Week (7 Days) Animated Golden Crown & Treasure First Recharge Avatar Frame',
  },
  {
    id: 'reward_royal_throne_entry',
    itemId: FIRST_RECHARGE_ENTRY_ID,
    name: 'Crimson Corvette Supercar',
    category: 'entrance-effect',
    icon: '',
    durationDays: 7,
    description: '1 Week (7 Days) Exclusive Crimson Corvette Supercar Room Entry Video',
  },
  {
    id: 'reward_vip1_badge',
    itemId: 'vip-badge-1',
    name: 'Instant VIP 1 Badge',
    category: 'badge',
    icon: '🛡️',
    durationDays: 7,
    description: 'Unlocks VIP Rank & Exclusive First Recharge Status',
  },
];

export const RECHARGE_PACKS_MATRIX: Record<RechargePackId, RechargePackConfig> = {
  pack_79: {
    id: 'pack_79',
    title: '15,000 Diamonds Recharge',
    priceInr: 79,
    amountPaise: 7900,
    baseCoins: 15000,
    bonusCoins: 0,
    totalCoins: 15000,
    exp: 15000,
    isFirstRechargeOnly: false,
    popular: true,
    badgeText: 'POPULAR ₹79 PACK',
    vipUnlockHint: '15,000 Diamonds Instant Recharge',
    starterRewards: FIRST_RECHARGE_REWARD_ITEMS,
  },
  pack_200: {
    id: 'pack_200',
    title: 'VIP 1 Starter Pack',
    priceInr: 200,
    amountPaise: 20000,
    baseCoins: 20000,
    bonusCoins: 0,
    totalCoins: 20000,
    exp: 20000,
    badgeText: 'Instant VIP 1',
    vipUnlockHint: 'Unlocks VIP 1 (20,000 EXP)',
  },
  pack_500: {
    id: 'pack_500',
    title: 'Party Booster Pack',
    priceInr: 500,
    amountPaise: 50000,
    baseCoins: 50000,
    bonusCoins: 2500,
    totalCoins: 52500,
    exp: 50000,
    popular: true,
    badgeText: '+2,500 Bonus',
    vipUnlockHint: '+50,000 VIP EXP',
  },
  pack_1000: {
    id: 'pack_1000',
    title: 'Royal Club Pack',
    priceInr: 1000,
    amountPaise: 100000,
    baseCoins: 100000,
    bonusCoins: 8000,
    totalCoins: 108000,
    exp: 100000,
    badgeText: '+8,000 Bonus',
    vipUnlockHint: '+1,00,000 VIP EXP',
  },
  pack_2500: {
    id: 'pack_2500',
    title: 'Dynasty Gold Pack',
    priceInr: 2500,
    amountPaise: 250000,
    baseCoins: 250000,
    bonusCoins: 25000,
    totalCoins: 275000,
    exp: 250000,
    badgeText: '+25,000 Bonus',
    vipUnlockHint: '+2,50,000 VIP EXP',
  },
  pack_5000: {
    id: 'pack_5000',
    title: 'Supreme Sovereign Pack',
    priceInr: 5000,
    amountPaise: 500000,
    baseCoins: 500000,
    bonusCoins: 60000,
    totalCoins: 560000,
    exp: 500000,
    badgeText: '+60,000 Mega Bonus',
    vipUnlockHint: '+5,00,000 VIP EXP',
  },
};

export const FIRST_RECHARGE_PACK: RechargePackConfig = RECHARGE_PACKS_MATRIX.pack_79;

export const STANDARD_RECHARGE_PACKS: RechargePackConfig[] = [
  RECHARGE_PACKS_MATRIX.pack_79,
  RECHARGE_PACKS_MATRIX.pack_200,
  RECHARGE_PACKS_MATRIX.pack_500,
  RECHARGE_PACKS_MATRIX.pack_1000,
  RECHARGE_PACKS_MATRIX.pack_2500,
  RECHARGE_PACKS_MATRIX.pack_5000,
];

export const ALL_RECHARGE_PACKS: RechargePackConfig[] = [
  ...STANDARD_RECHARGE_PACKS,
];

export function getRechargePackById(packId: string): RechargePackConfig | undefined {
  return (RECHARGE_PACKS_MATRIX as Record<string, RechargePackConfig>)[packId];
}
