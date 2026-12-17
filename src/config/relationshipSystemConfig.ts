import { RelationshipCategory, RelationshipItem } from '../types';

export interface RelationshipCardDefinition {
  id: string;
  relationshipType: RelationshipCategory;
  label: string;
  shortTitle: string;
  cardName: string;
  cpPoints: number;
  coinCost: number;
  icon: string;
  imageUrl: string;
  tagline: string;
  description: string;
  gradient: string;
  borderGlow: string;
  badgeBg: string;
  accentHex: string;
  maxLimit: number;
}

export interface CpLevelThresholdDef {
  level: number;
  minCp: number;
  nextLevelCp: number | null;
  title: string;
  perk: string;
  badgeGradient: string;
  souvenirIcon: string;
  souvenirName: string;
}

export interface DailyIntimacyTaskDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  points: number;
  actionLabel: string;
}

/**
 * 1. RELATIONSHIP CARDS & BASE CP VALUES (Sent from In-App Store)
 */
export const RELATIONSHIP_CARDS_CONFIG: RelationshipCardDefinition[] = [
  {
    id: 'rel-card-couple',
    relationshipType: 'cp',
    label: 'COUPLE',
    shortTitle: 'Couple',
    cardName: 'Royal Couple Card',
    cpPoints: 45000,
    coinCost: 45000,
    icon: '💍',
    imageUrl: '/assets/relationship-cards/royal_couple_cp_card_1797021605325.jpg',
    tagline: 'Crown your #1 soulmate on Chatzo',
    description: 'Send to your partner to form an official Couple bond and grant +45,000 CP upon acceptance.',
    gradient: 'from-rose-500 via-pink-500 to-amber-400',
    borderGlow: 'border-rose-300 shadow-rose-500/20',
    badgeBg: 'bg-rose-500',
    accentHex: '#F43F5E',
    maxLimit: 1,
  },
  {
    id: 'rel-card-bestu',
    relationshipType: 'bestu',
    label: 'BESTU',
    shortTitle: 'Bestu',
    cardName: 'Golden Bestu Card',
    cpPoints: 25000,
    coinCost: 25000,
    icon: '👑',
    imageUrl: '/assets/relationship-cards/golden_bestu_card_1797021607102.jpg',
    tagline: 'Unbreakable best friend forever',
    description: 'Send to your #1 Bestu to unlock the royal Best Friends frame and +25,000 CP upon acceptance.',
    gradient: 'from-violet-600 via-purple-500 to-amber-400',
    borderGlow: 'border-purple-300 shadow-purple-500/20',
    badgeBg: 'bg-purple-600',
    accentHex: '#8B5CF6',
    maxLimit: 1,
  },
  {
    id: 'rel-card-homie',
    relationshipType: 'homie',
    label: 'HOMIE',
    shortTitle: 'Homie',
    cardName: 'Squad Homie Card',
    cpPoints: 15000,
    coinCost: 15000,
    icon: '🤝',
    imageUrl: '/assets/relationship-cards/squad_homie_card_1797021609035.jpg',
    tagline: 'Ride-or-die voice party homie',
    description: 'Seal your party squad bond and add +15,000 CP to your shared total upon acceptance.',
    gradient: 'from-indigo-500 via-blue-500 to-cyan-400',
    borderGlow: 'border-indigo-300 shadow-indigo-500/20',
    badgeBg: 'bg-indigo-600',
    accentHex: '#6366F1',
    maxLimit: 10,
  },
  {
    id: 'rel-card-brother',
    relationshipType: 'brother',
    label: 'BROTHER',
    shortTitle: 'Brother',
    cardName: 'Brotherhood Shield Card',
    cpPoints: 15000,
    coinCost: 15000,
    icon: '🛡️',
    imageUrl: '/assets/relationship-cards/brotherhood_shield_card_1797021607414.jpg',
    tagline: 'Honor & loyalty brotherhood pact',
    description: 'Form an official Brother relationship with +15,000 CP credited upon acceptance.',
    gradient: 'from-emerald-600 via-teal-500 to-amber-400',
    borderGlow: 'border-emerald-300 shadow-emerald-500/20',
    badgeBg: 'bg-emerald-600',
    accentHex: '#10B981',
    maxLimit: 5,
  },
  {
    id: 'rel-card-sister',
    relationshipType: 'sister',
    label: 'SISTER',
    shortTitle: 'Sister',
    cardName: 'Sisterhood Blossom Card',
    cpPoints: 15000,
    coinCost: 15000,
    icon: '🌸',
    imageUrl: '/assets/relationship-cards/sisterhood_blossom_card_1797021610126.jpg',
    tagline: 'Forever sisterhood sparkle bond',
    description: 'Form an official Sister relationship with +15,000 CP credited upon acceptance.',
    gradient: 'from-fuchsia-500 via-pink-500 to-rose-400',
    borderGlow: 'border-fuchsia-300 shadow-fuchsia-500/20',
    badgeBg: 'bg-fuchsia-600',
    accentHex: '#D946EF',
    maxLimit: 5,
  },
];

export const RELATIONSHIP_CARDS_BY_TYPE: Record<
  RelationshipCategory,
  RelationshipCardDefinition
> = RELATIONSHIP_CARDS_CONFIG.reduce((acc, card) => {
  acc[card.relationshipType] = card;
  return acc;
}, {} as Record<RelationshipCategory, RelationshipCardDefinition>);

/**
 * 2. EXACT CP LEVEL PROGRESSION THRESHOLDS
 * - Level 1 -> Level 2: 50,000 CP
 * - Level 2 -> Level 3: 175,000 CP
 * - Level 3 -> Level 4: 500,000 CP
 * - Level 4 -> Level 5: 1,000,000 CP
 * - Level 5 -> Level 6: 1,800,000 CP
 */
export const CP_LEVEL_THRESHOLDS: CpLevelThresholdDef[] = [
  {
    level: 1,
    minCp: 0,
    nextLevelCp: 50000,
    title: 'Spark Bond',
    perk: 'Twin Profile Banner & Shared Heart Counter',
    badgeGradient: 'from-pink-400 to-rose-500',
    souvenirIcon: '💌',
    souvenirName: 'First Bond Promise Card',
  },
  {
    level: 2,
    minCp: 50000,
    nextLevelCp: 175000,
    title: 'Golden Hearts',
    perk: 'Golden Floral Emblem & Priority Pair Glow',
    badgeGradient: 'from-rose-500 to-amber-500',
    souvenirIcon: '🌹',
    souvenirName: '50K Golden Rose Crest',
  },
  {
    level: 3,
    minCp: 175000,
    nextLevelCp: 500000,
    title: 'Winged Devotion',
    perk: 'Animated Heartbeat Pulse & Room Highlight',
    badgeGradient: 'from-purple-500 to-fuchsia-600',
    souvenirIcon: '🦋',
    souvenirName: '175K Winged Crystal Charm',
  },
  {
    level: 4,
    minCp: 500000,
    nextLevelCp: 1000000,
    title: 'Celestial Oath',
    perk: 'Royal Starlight Aura & Chatroom Couple Tag',
    badgeGradient: 'from-fuchsia-500 via-amber-400 to-orange-500',
    souvenirIcon: '💎',
    souvenirName: '500K Celestial Diamond Ring',
  },
  {
    level: 5,
    minCp: 1000000,
    nextLevelCp: 1800000,
    title: 'Imperial Soulmates',
    perk: '1M Imperial Crown Emblem & VIP Pair Spotlight',
    badgeGradient: 'from-amber-400 via-yellow-500 to-orange-500',
    souvenirIcon: '👑',
    souvenirName: '1M Sovereign Crown Keepsake',
  },
  {
    level: 6,
    minCp: 1800000,
    nextLevelCp: null,
    title: 'Eternal Legend',
    perk: 'Max Tier Hall of Fame & Permanent Golden Halo',
    badgeGradient: 'from-yellow-300 via-amber-400 to-rose-500',
    souvenirIcon: '🏆',
    souvenirName: '1.8M Eternal Legend Trophy',
  },
];

/**
 * 3. CENTRALIZED EDITABLE DAILY INTIMACY RULES CONFIG
 * Update caps, rates, or task point values here without breaking existing
 * totalCp, cpLevel, or active Firestore relationship records.
 */
export const DAILY_INTIMACY_RULES = {
  /** Maximum daily intimacy a pair can earn per IST day */
  dailyCap: 20000,
  /** Gifting XP daily cap (18,000 XP/day) */
  giftingCap: 18000,
  /** Co-Presence sitting XP daily cap (2,000 XP/day) */
  sittingCap: 2000,
  /** Diamond Gifting XP Rate: 10 Diamonds = 1 Relationship XP (0.1 XP per diamond) */
  giftCoinToIntimacyRate: 0.1,
  /** Co-Presence XP Rate: 1 hour (60 minutes) = 100 Relationship XP */
  sittingXpPerMinute: 100 / 60,
  /** Quick heartbeat / love tap intimacy value */
  quickInteractionPoints: 250,
  /** Configurable daily partner tasks */
  tasks: [
    {
      id: 'daily_checkin',
      title: 'Daily Pair Check-in',
      description: 'Sign in together to warm up your bond today',
      icon: '☀️',
      points: 300,
      actionLabel: 'Check In',
    },
    {
      id: 'send_heartbeat',
      title: 'Send Heartbeat Hello',
      description: 'Send a sweet heartbeat pulse to your partner',
      icon: '💓',
      points: 450,
      actionLabel: 'Pulse',
    },
    {
      id: 'voice_party_together',
      title: 'Voice Room Hangout',
      description: 'Spend time together inside any Chatzo voice room',
      icon: '🎙️',
      points: 750,
      actionLabel: 'Claim',
    },
    {
      id: 'daily_gift_exchange',
      title: 'Partner Gift Exchange',
      description: 'Gift roses or luxury items to boost pair intimacy',
      icon: '🎁',
      points: 1000,
      actionLabel: 'Claim',
    },
    {
      id: 'share_memory',
      title: 'Keep a Daily Souvenir',
      description: 'Record today’s milestone in your shared bond diary',
      icon: '✨',
      points: 500,
      actionLabel: 'Save',
    },
  ] as DailyIntimacyTaskDef[],
};

export interface CpLevelProgress {
  cpLevel: number;
  totalCp: number;
  currentLevelMinCp: number;
  nextLevelCp: number | null;
  remainingToNext: number;
  progressPercent: number;
  title: string;
  perk: string;
  badgeGradient: string;
}

/**
 * Computes exact cpLevel and nextLevelCp from a pair's shared totalCp.
 */
export function computeCpLevelProgress(rawTotalCp: number): CpLevelProgress {
  const totalCp = Math.max(0, Math.floor(Number(rawTotalCp) || 0));
  let matched = CP_LEVEL_THRESHOLDS[0];
  for (let i = CP_LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (totalCp >= CP_LEVEL_THRESHOLDS[i].minCp) {
      matched = CP_LEVEL_THRESHOLDS[i];
      break;
    }
  }

  const nextLevelCp = matched.nextLevelCp;
  if (nextLevelCp === null) {
    return {
      cpLevel: matched.level,
      totalCp,
      currentLevelMinCp: matched.minCp,
      nextLevelCp: null,
      remainingToNext: 0,
      progressPercent: 100,
      title: matched.title,
      perk: matched.perk,
      badgeGradient: matched.badgeGradient,
    };
  }

  const span = Math.max(1, nextLevelCp - matched.minCp);
  const gainedInTier = Math.max(0, totalCp - matched.minCp);
  const progressPercent = Math.min(100, Math.max(0, Math.round((gainedInTier / span) * 100)));

  return {
    cpLevel: matched.level,
    totalCp,
    currentLevelMinCp: matched.minCp,
    nextLevelCp,
    remainingToNext: Math.max(0, nextLevelCp - totalCp),
    progressPercent,
    title: matched.title,
    perk: matched.perk,
    badgeGradient: matched.badgeGradient,
  };
}

/**
 * Returns IST calendar day key in YYYY-MM-DD format (UTC+5:30) for daily XP reset at 00:00 IST.
 */
export function getTodayIntimacyDayKey(nowMs: number = Date.now()): string {
  const istOffsetMs = (5 * 60 + 30) * 60 * 1000;
  const d = new Date(nowMs + istOffsetMs);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Resolves a relationship bond's live daily XP and caps for today.
 * Total XP is permanent and cumulative. Only daily earning counters reset at 00:00 IST.
 */
export function resolveBondDailyIntimacy(
  item: Partial<RelationshipItem> | null | undefined,
  nowMs: number = Date.now()
): {
  dayKey: string;
  dailyIntimacy: number;
  dailyGiftingXp: number;
  dailySittingXp: number;
  dailyCap: number;
  giftingCap: number;
  sittingCap: number;
  remainingCap: number;
  completedTaskIds: string[];
  dailyProgressPercent: number;
} {
  const todayKey = getTodayIntimacyDayKey(nowMs);
  const dailyCap = DAILY_INTIMACY_RULES.dailyCap;
  const giftingCap = DAILY_INTIMACY_RULES.giftingCap;
  const sittingCap = DAILY_INTIMACY_RULES.sittingCap;

  const isSameDay = item?.intimacyDayKey === todayKey;
  const dailyGiftingXp = isSameDay
    ? Math.max(0, Math.min(giftingCap, Math.floor(Number(item?.dailyGiftingXp || 0))))
    : 0;
  const dailySittingXp = isSameDay
    ? Math.max(0, Math.min(sittingCap, Math.floor(Number(item?.dailySittingXp || 0))))
    : 0;
  const dailyIntimacy = Math.min(dailyCap, dailyGiftingXp + dailySittingXp);

  const completedTaskIds =
    isSameDay && Array.isArray(item?.completedTaskIds) ? item!.completedTaskIds! : [];
  const remainingCap = Math.max(0, dailyCap - dailyIntimacy);
  const dailyProgressPercent =
    dailyCap > 0 ? Math.min(100, Math.round((dailyIntimacy / dailyCap) * 100)) : 0;

  return {
    dayKey: todayKey,
    dailyIntimacy,
    dailyGiftingXp,
    dailySittingXp,
    dailyCap,
    giftingCap,
    sittingCap,
    remainingCap,
    completedTaskIds,
    dailyProgressPercent,
  };
}

export function getRelationshipTitleForLevel(
  category: RelationshipCategory,
  level: number
): string {
  const safeLevel = Math.max(1, Math.floor(level || 1));
  switch (category) {
    case 'cp':
      return `Lv. ${safeLevel} Couple`;
    case 'bestu':
      return `Lv. ${safeLevel} Bestu`;
    case 'homie':
      return `Lv. ${safeLevel} Homie`;
    case 'brother':
      return `Lv. ${safeLevel} Brother`;
    case 'sister':
      return `Lv. ${safeLevel} Sister`;
    default:
      return `Lv. ${safeLevel} Bond`;
  }
}

export function getRelationshipSlotKey(
  category: RelationshipCategory
): 'cp' | 'homies' | 'brothers' | 'sisters' | 'bestu' {
  switch (category) {
    case 'cp':
      return 'cp';
    case 'bestu':
      return 'bestu';
    case 'homie':
      return 'homies';
    case 'brother':
      return 'brothers';
    case 'sister':
      return 'sisters';
  }
}

export function getRelationshipCardByType(
  category: RelationshipCategory
): RelationshipCardDefinition {
  return RELATIONSHIP_CARDS_BY_TYPE[category] || RELATIONSHIP_CARDS_CONFIG[0];
}
