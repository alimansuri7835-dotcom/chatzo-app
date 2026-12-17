export type VipTierGroupKey =
  | 'starter'
  | 'bronze'
  | 'silver'
  | 'golden_star'
  | 'platinum'
  | 'amethyst'
  | 'ruby'
  | 'emerald'
  | 'royal_sapphire'
  | 'diamond_crown'
  | 'emperor_legend';

export interface VipTierBadgeGroup {
  key: VipTierGroupKey;
  tierIndex: number; // 0 for Lv.0, 1..10 for the 10 luxury tiers
  name: string;
  shortName: string;
  minLevel: number;
  maxLevel: number;
  levelRangeLabel: string;
  minDiamonds: number;
  maxDiamonds: number;
  badgeGradient: string;
  borderColor: string;
  textColor: string;
  accentHex: string;
  glowClass: string;
}

export interface VipTierConfig {
  level: number;
  title: string;
  tierGroup: string;
  tierKey: VipTierGroupKey;
  tierIndex: number;
  requiredExp: number; // Cumulative recharged diamonds required (totalRechargeDiamonds)
  requiredDiamonds: number; // Alias for requiredExp
  badgeGradient: string;
  borderColor: string;
  textColor: string;
  glowClass: string;
  privileges: string[];
  entranceEffect?: string;
  frameReward?: string;
}

export const VIP_TIER_BADGE_GROUPS: VipTierBadgeGroup[] = [
  {
    key: 'bronze',
    tierIndex: 1,
    name: 'Bronze Tier',
    shortName: 'Bronze',
    minLevel: 1,
    maxLevel: 5,
    levelRangeLabel: 'LV.1–5',
    minDiamonds: 15_000,
    maxDiamonds: 150_000,
    badgeGradient: 'from-[#CD7F32] via-[#B87333] to-[#7C4716]',
    borderColor: 'border-amber-600/80',
    textColor: 'text-amber-50',
    accentHex: '#C67D3B',
    glowClass: 'shadow-[0_4px_14px_rgba(180,104,45,0.35)]',
  },
  {
    key: 'silver',
    tierIndex: 2,
    name: 'Silver Tier',
    shortName: 'Silver',
    minLevel: 6,
    maxLevel: 10,
    levelRangeLabel: 'LV.6–10',
    minDiamonds: 225_000,
    maxDiamonds: 650_000,
    badgeGradient: 'from-[#CBD5E1] via-[#94A3B8] to-[#475569]',
    borderColor: 'border-slate-300',
    textColor: 'text-white',
    accentHex: '#94A3B8',
    glowClass: 'shadow-[0_4px_14px_rgba(100,116,139,0.38)]',
  },
  {
    key: 'golden_star',
    tierIndex: 3,
    name: 'Golden Star Tier',
    shortName: 'Golden Star',
    minLevel: 11,
    maxLevel: 15,
    levelRangeLabel: 'LV.11–15',
    minDiamonds: 900_000,
    maxDiamonds: 2_400_000,
    badgeGradient: 'from-[#FDE047] via-[#F59E0B] to-[#B45309]',
    borderColor: 'border-amber-300',
    textColor: 'text-amber-950',
    accentHex: '#F59E0B',
    glowClass: 'shadow-[0_4px_16px_rgba(245,158,11,0.42)]',
  },
  {
    key: 'platinum',
    tierIndex: 4,
    name: 'Platinum Tier',
    shortName: 'Platinum',
    minLevel: 16,
    maxLevel: 20,
    levelRangeLabel: 'LV.16–20',
    minDiamonds: 2_950_000,
    maxDiamonds: 7_000_000,
    badgeGradient: 'from-[#E0F2FE] via-[#38BDF8] to-[#0284C7]',
    borderColor: 'border-cyan-300',
    textColor: 'text-slate-950',
    accentHex: '#0EA5E9',
    glowClass: 'shadow-[0_4px_16px_rgba(14,165,233,0.42)]',
  },
  {
    key: 'amethyst',
    tierIndex: 5,
    name: 'Amethyst Tier',
    shortName: 'Amethyst',
    minLevel: 21,
    maxLevel: 25,
    levelRangeLabel: 'LV.21–25',
    minDiamonds: 8_700_000,
    maxDiamonds: 18_600_000,
    badgeGradient: 'from-[#C084FC] via-[#9333EA] to-[#581C87]',
    borderColor: 'border-purple-300',
    textColor: 'text-white',
    accentHex: '#A855F7',
    glowClass: 'shadow-[0_4px_18px_rgba(147,51,234,0.45)]',
  },
  {
    key: 'ruby',
    tierIndex: 6,
    name: 'Ruby Tier',
    shortName: 'Ruby',
    minLevel: 26,
    maxLevel: 30,
    levelRangeLabel: 'LV.26–30',
    minDiamonds: 22_000_000,
    maxDiamonds: 41_500_000,
    badgeGradient: 'from-[#FB7185] via-[#E11D48] to-[#881337]',
    borderColor: 'border-rose-300',
    textColor: 'text-white',
    accentHex: '#E11D48',
    glowClass: 'shadow-[0_4px_18px_rgba(225,29,72,0.46)]',
  },
  {
    key: 'emerald',
    tierIndex: 7,
    name: 'Emerald Tier',
    shortName: 'Emerald',
    minLevel: 31,
    maxLevel: 35,
    levelRangeLabel: 'LV.31–35',
    minDiamonds: 48_500_000,
    maxDiamonds: 87_000_000,
    badgeGradient: 'from-[#34D399] via-[#059669] to-[#064E3B]',
    borderColor: 'border-emerald-300',
    textColor: 'text-white',
    accentHex: '#10B981',
    glowClass: 'shadow-[0_4px_18px_rgba(16,185,129,0.45)]',
  },
  {
    key: 'royal_sapphire',
    tierIndex: 8,
    name: 'Royal Sapphire Tier',
    shortName: 'Royal Sapphire',
    minLevel: 36,
    maxLevel: 40,
    levelRangeLabel: 'LV.36–40',
    minDiamonds: 100_000_000,
    maxDiamonds: 168_500_000,
    badgeGradient: 'from-[#60A5FA] via-[#2563EB] to-[#1E3A8A]',
    borderColor: 'border-blue-300',
    textColor: 'text-white',
    accentHex: '#2563EB',
    glowClass: 'shadow-[0_4px_20px_rgba(37,99,235,0.48)]',
  },
  {
    key: 'diamond_crown',
    tierIndex: 9,
    name: 'Diamond Crown Tier',
    shortName: 'Diamond Crown',
    minLevel: 41,
    maxLevel: 45,
    levelRangeLabel: 'LV.41–45',
    minDiamonds: 191_000_000,
    maxDiamonds: 307_500_000,
    badgeGradient: 'from-[#E0F2FE] via-[#818CF8] to-[#4338CA]',
    borderColor: 'border-sky-200',
    textColor: 'text-white',
    accentHex: '#6366F1',
    glowClass: 'shadow-[0_4px_22px_rgba(99,102,241,0.52)]',
  },
  {
    key: 'emperor_legend',
    tierIndex: 10,
    name: 'Emperor Legend Tier',
    shortName: 'Emperor Legend',
    minLevel: 46,
    maxLevel: 50,
    levelRangeLabel: 'LV.46–50',
    minDiamonds: 344_500_000,
    maxDiamonds: 535_000_000,
    badgeGradient: 'from-[#FDE047] via-[#A855F7] to-[#D97706]',
    borderColor: 'border-amber-300',
    textColor: 'text-white',
    accentHex: '#F59E0B',
    glowClass: 'shadow-[0_4px_24px_rgba(245,158,11,0.58)]',
  },
];

export const VIP_STARTER_GROUP: VipTierBadgeGroup = {
  key: 'starter',
  tierIndex: 0,
  name: 'Member',
  shortName: 'Member',
  minLevel: 0,
  maxLevel: 0,
  levelRangeLabel: 'LV.0',
  minDiamonds: 0,
  maxDiamonds: 0,
  badgeGradient: 'from-slate-500 via-slate-600 to-slate-700',
  borderColor: 'border-slate-300',
  textColor: 'text-white',
  accentHex: '#64748B',
  glowClass: '',
};

export function getVipTierGroupByLevel(level: number = 0): VipTierBadgeGroup {
  const safe = Math.max(0, Math.min(50, Math.floor(Number(level) || 0)));
  if (safe <= 0) return VIP_STARTER_GROUP;
  const idx = Math.min(9, Math.floor((safe - 1) / 5));
  return VIP_TIER_BADGE_GROUPS[idx] || VIP_STARTER_GROUP;
}

export const VIP_LEVEL_ZERO: VipTierConfig = {
  level: 0,
  title: 'Member',
  tierGroup: 'Member',
  tierKey: 'starter',
  tierIndex: 0,
  requiredExp: 0,
  requiredDiamonds: 0,
  badgeGradient: VIP_STARTER_GROUP.badgeGradient,
  borderColor: VIP_STARTER_GROUP.borderColor,
  textColor: VIP_STARTER_GROUP.textColor,
  glowClass: '',
  privileges: ['Recharge 15,000 Diamonds to unlock VIP Lv.1 (Bronze Tier)'],
};

/**
 * Exact 50-Level VIP progression thresholds driven strictly by cumulative recharged diamonds
 * (`totalRechargeDiamonds`), grouped into 10 luxury badge tiers (new badge every 5 levels).
 */
const VIP_LEVEL_SPECS: Array<{
  level: number;
  requiredDiamonds: number;
  title: string;
  privileges: string[];
  entranceEffect?: string;
  frameReward?: string;
}> = [
  // Lv 1–5: Bronze Tier
  { level: 1, requiredDiamonds: 15_000, title: 'Bronze Tier I', privileges: ['Bronze Tier Shield Badge (Lv.1–5)', 'LV.1 Profile & Room Chat Tag', 'Priority Room Entry'] },
  { level: 2, requiredDiamonds: 30_000, title: 'Bronze Tier II', privileges: ['Bronze Tier Shield Badge', 'Custom Profile Bio Accent', 'Emoji Pack Unlock'] },
  { level: 3, requiredDiamonds: 60_000, title: 'Bronze Tier III', privileges: ['Bronze Tier Shield Badge', 'VIP Chat Bubble Lv.1', 'Room Join Highlight'] },
  { level: 4, requiredDiamonds: 100_000, title: 'Bronze Tier IV', privileges: ['Bronze Tier Shield Badge', 'Silver Wing Avatar Frame', 'Gift Combo Boost'], frameReward: 'Silver Wing Frame' },
  { level: 5, requiredDiamonds: 150_000, title: 'Bronze Tier V', privileges: ['Bronze Tier Mastery Crest', 'Highlighted Room Entrance', 'VIP Sticker Access'] },

  // Lv 6–10: Silver Tier
  { level: 6, requiredDiamonds: 225_000, title: 'Silver Tier I', privileges: ['Silver Winged Gem Badge (Lv.6–10)', 'Room Entry Banner Effect', 'Glowing Chat Name'] },
  { level: 7, requiredDiamonds: 300_000, title: 'Silver Tier II', privileges: ['Silver Winged Gem Badge', 'Visitor Kick Protection Shield', 'VIP Seat Glow'] },
  { level: 8, requiredDiamonds: 400_000, title: 'Silver Tier III', privileges: ['Silver Winged Gem Badge', 'Sparkle VIP Chat Bubble', 'Priority Mic Request'] },
  { level: 9, requiredDiamonds: 500_000, title: 'Silver Tier IV', privileges: ['Silver Winged Gem Badge', 'Silver Aura Avatar Glow', 'Exclusive Room Reactions'] },
  { level: 10, requiredDiamonds: 650_000, title: 'Silver Tier V', privileges: ['SVIP Status Unlocked', 'Silver Winged Mastery Badge', 'Sports Car Entrance FX'], entranceEffect: 'Sports Car Entrance' },

  // Lv 11–15: Golden Star Tier
  { level: 11, requiredDiamonds: 900_000, title: 'Golden Star I', privileges: ['Golden Star Laurel Badge (Lv.11–15)', 'Gold Shimmer Nameplate', 'Priority Support'] },
  { level: 12, requiredDiamonds: 1_200_000, title: 'Golden Star II', privileges: ['Golden Star Laurel Badge', 'Golden Star Seat Ring', 'Room Arrival Chime'] },
  { level: 13, requiredDiamonds: 1_550_000, title: 'Golden Star III', privileges: ['Golden Star Laurel Badge', 'Golden Crown Chat Pill', 'VIP Gift Wall Border'] },
  { level: 14, requiredDiamonds: 1_950_000, title: 'Golden Star IV', privileges: ['Golden Star Laurel Badge', 'Animated Laurel Avatar Aura', 'VIP Room Tag'] },
  { level: 15, requiredDiamonds: 2_400_000, title: 'Golden Star V', privileges: ['Golden Star Mastery Crest', 'Full Admin Kick Shield', 'Golden Chariot Entry'], entranceEffect: 'Golden Chariot Entry' },

  // Lv 16–20: Platinum Tier
  { level: 16, requiredDiamonds: 2_950_000, title: 'Platinum Tier I', privileges: ['Platinum Winged Diamond Badge (Lv.16–20)', 'Frost Cyan Name Glow', 'VIP Seat Halo'] },
  { level: 17, requiredDiamonds: 3_600_000, title: 'Platinum Tier II', privileges: ['Platinum Winged Diamond Badge', 'Platinum Chat Highlight', 'Exclusive Sound Wave'] },
  { level: 18, requiredDiamonds: 4_400_000, title: 'Platinum Tier III', privileges: ['Platinum Winged Diamond Badge', 'Prismatic Gift Trail', 'VIP Lounge Priority'] },
  { level: 19, requiredDiamonds: 5_600_000, title: 'Platinum Tier IV', privileges: ['Platinum Winged Diamond Badge', 'Diamond Winged Room Entry', 'VIP Leaderboard Frame'] },
  { level: 20, requiredDiamonds: 7_000_000, title: 'Platinum Tier V', privileges: ['Platinum Tier Mastery Crest', 'Private Jet Entrance FX', 'Platinum Avatar Halo'], entranceEffect: 'Private Jet Entrance' },

  // Lv 21–25: Amethyst Tier
  { level: 21, requiredDiamonds: 8_700_000, title: 'Amethyst Tier I', privileges: ['Crowned Amethyst Badge (Lv.21–25)', 'Royal Violet Name Glow', 'Amethyst Seat Aura'] },
  { level: 22, requiredDiamonds: 10_700_000, title: 'Amethyst Tier II', privileges: ['Crowned Amethyst Badge', 'Mystic Crystal Chat Frame', 'Global Arrival Notice'] },
  { level: 23, requiredDiamonds: 13_000_000, title: 'Amethyst Tier III', privileges: ['Crowned Amethyst Badge', 'Violet Nebula Mic Wave', 'VIP Gift Multiplier Visual'] },
  { level: 24, requiredDiamonds: 15_600_000, title: 'Amethyst Tier IV', privileges: ['Crowned Amethyst Badge', 'Crowned Crystal Profile Banner', 'Priority Room Pinned Slot'] },
  { level: 25, requiredDiamonds: 18_600_000, title: 'Amethyst Tier V', privileges: ['Amethyst Tier Mastery Crest', 'Royal Yacht Entrance FX', 'Amethyst Crown Aura'], entranceEffect: 'Royal Yacht Entrance' },

  // Lv 26–30: Ruby Tier
  { level: 26, requiredDiamonds: 22_000_000, title: 'Ruby Tier I', privileges: ['Ruby Winged Heart Badge (Lv.26–30)', 'Crimson Flame Name Glow', 'Ruby Seat Halo'] },
  { level: 27, requiredDiamonds: 26_000_000, title: 'Ruby Tier II', privileges: ['Ruby Winged Heart Badge', 'Scarlet Velvet Chat Bubble', 'VIP Firework Entry'] },
  { level: 28, requiredDiamonds: 30_500_000, title: 'Ruby Tier III', privileges: ['Ruby Winged Heart Badge', 'Crimson Heart Trail Effect', 'Priority Support Concierge'] },
  { level: 29, requiredDiamonds: 35_500_000, title: 'Ruby Tier IV', privileges: ['Ruby Winged Heart Badge', 'Golden-Ruby Avatar Frame', 'VIP Room Spotlight'] },
  { level: 30, requiredDiamonds: 41_500_000, title: 'Ruby Tier V', privileges: ['Ruby Tier Mastery Crest', 'Crimson Phoenix Arrival FX', 'Top-Room Banner Broadcast'], entranceEffect: 'Crimson Phoenix Entry' },

  // Lv 31–35: Emerald Tier
  { level: 31, requiredDiamonds: 48_500_000, title: 'Emerald Tier I', privileges: ['Emerald Winged Gem Badge (Lv.31–35)', 'Emerald Radiance Name Glow', 'Jade Seat Ring'] },
  { level: 32, requiredDiamonds: 56_500_000, title: 'Emerald Tier II', privileges: ['Emerald Winged Gem Badge', 'Emerald Crystal Chat Frame', 'Room Aura Pulse'] },
  { level: 33, requiredDiamonds: 65_500_000, title: 'Emerald Tier III', privileges: ['Emerald Winged Gem Badge', 'Sovereign Green Mic Wave', 'VIP Profile Showcase'] },
  { level: 34, requiredDiamonds: 75_500_000, title: 'Emerald Tier IV', privileges: ['Emerald Winged Gem Badge', 'Gilded Emerald Avatar Aura', 'VIP Concierge Access'] },
  { level: 35, requiredDiamonds: 87_000_000, title: 'Emerald Tier V', privileges: ['Emerald Tier Mastery Crest', 'Emerald Dragon Arrival FX', 'Global Room Notice'], entranceEffect: 'Emerald Dragon Entry' },

  // Lv 36–40: Royal Sapphire Tier
  { level: 36, requiredDiamonds: 100_000_000, title: 'Royal Sapphire I', privileges: ['Royal Sapphire Crown Badge (Lv.36–40)', 'Sapphire Lightning Name Glow', 'Royal Ribbon Seat Frame'] },
  { level: 37, requiredDiamonds: 114_500_000, title: 'Royal Sapphire II', privileges: ['Royal Sapphire Crown Badge', 'Celestial Blue Chat Aura', 'VIP Broadcast Priority'] },
  { level: 38, requiredDiamonds: 130_500_000, title: 'Royal Sapphire III', privileges: ['Royal Sapphire Crown Badge', 'Prismatic Diamond Chat Bubble', 'Royal Ribbon Profile Theme'] },
  { level: 39, requiredDiamonds: 148_500_000, title: 'Royal Sapphire IV', privileges: ['Royal Sapphire Crown Badge', 'Sapphire Wings Mic Wave', 'Global Entrance Sound'] },
  { level: 40, requiredDiamonds: 168_500_000, title: 'Royal Sapphire V', privileges: ['Royal Sapphire Mastery Crest', 'Solar Phoenix Golden Wings Frame', 'Royal Sapphire Sovereign Entry'], entranceEffect: 'Royal Sapphire Sovereign Entry', frameReward: 'Solar Phoenix Golden Wings' },

  // Lv 41–45: Diamond Crown Tier
  { level: 41, requiredDiamonds: 191_000_000, title: 'Diamond Crown I', privileges: ['Diamond Crown Winged Badge (Lv.41–45)', 'Prismatic Diamond Name Glow', 'Angel Wings Seat Aura'] },
  { level: 42, requiredDiamonds: 216_000_000, title: 'Diamond Crown II', privileges: ['Diamond Crown Winged Badge', 'Radiant Diamond Chat Frame', 'Global Arrival Spotlight'] },
  { level: 43, requiredDiamonds: 243_500_000, title: 'Diamond Crown III', privileges: ['Diamond Crown Winged Badge', 'Celestial Diamond Mic Wave', 'VIP Custom Profile Glow'] },
  { level: 44, requiredDiamonds: 274_000_000, title: 'Diamond Crown IV', privileges: ['Diamond Crown Winged Badge', 'Diamond Crown Profile Crest', 'Priority VIP Concierge'] },
  { level: 45, requiredDiamonds: 307_500_000, title: 'Diamond Crown V', privileges: ['Diamond Crown Mastery Crest', 'Complete Host Kick Immunity', 'Diamond Sovereign Arrival'], entranceEffect: 'Diamond Sovereign Arrival' },

  // Lv 46–50: Emperor Legend Tier
  { level: 46, requiredDiamonds: 344_500_000, title: 'Emperor Legend I', privileges: ['Emperor Legend Winged Crown (Lv.46–50)', 'Imperial Gold-Purple Name Glow', 'Imperial Throne Seat Aura'] },
  { level: 47, requiredDiamonds: 385_000_000, title: 'Emperor Legend II', privileges: ['Emperor Legend Winged Crown', 'Imperial Royal Chat Bubble', 'All-Room Broadcast Arrival'] },
  { level: 48, requiredDiamonds: 430_000_000, title: 'Emperor Legend III', privileges: ['Emperor Legend Winged Crown', 'Golden Phoenix Mic Wave', 'Supreme Profile Prestige'] },
  { level: 49, requiredDiamonds: 480_000_000, title: 'Emperor Legend IV', privileges: ['Emperor Legend Winged Crown', 'Emperor Halo & Entrance Sound', 'Dedicated VIP Account Manager'] },
  { level: 50, requiredDiamonds: 535_000_000, title: 'Emperor Legend MAX', privileges: ['MAX VIP Lv.50 Emperor Legend Crown', 'Complete Host Kick Immunity', 'Supreme Imperial Global Entrance FX', 'Permanent Hall of Fame Status'], entranceEffect: 'Emperor Legend Supreme Arrival', frameReward: 'Emperor Legend Winged Crown' },
];

export const VIP_MATRIX: VipTierConfig[] = VIP_LEVEL_SPECS.map((spec) => {
  const group = getVipTierGroupByLevel(spec.level);
  return {
    level: spec.level,
    title: spec.title,
    tierGroup: group.name,
    tierKey: group.key,
    tierIndex: group.tierIndex,
    requiredExp: spec.requiredDiamonds,
    requiredDiamonds: spec.requiredDiamonds,
    badgeGradient: group.badgeGradient,
    borderColor: group.borderColor,
    textColor: group.textColor,
    glowClass: group.glowClass,
    privileges: spec.privileges,
    entranceEffect: spec.entranceEffect,
    frameReward: spec.frameReward,
  };
});

export const MAX_VIP_DIAMONDS = 535_000_000;
