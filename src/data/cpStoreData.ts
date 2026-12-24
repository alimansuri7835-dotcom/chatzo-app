import { CpStoreItem, CpAchievement } from '../types';

export interface CpLevelInfo {
  level: number;
  title: string;
  minIntimacy: number;
  maxIntimacy: number;
  badgeColor: string;
  perk: string;
}

export const CP_LEVELS_CONFIG: CpLevelInfo[] = [
  { level: 1, title: 'Spark Bond', minIntimacy: 0, maxIntimacy: 50000, badgeColor: 'from-pink-400 to-rose-500', perk: 'Twin Profile Banner & Shared Heart Counter' },
  { level: 2, title: 'Golden Hearts', minIntimacy: 50000, maxIntimacy: 175000, badgeColor: 'from-rose-500 to-amber-500', perk: 'Golden Floral Emblem & Priority Pair Glow' },
  { level: 3, title: 'Winged Devotion', minIntimacy: 175000, maxIntimacy: 500000, badgeColor: 'from-purple-500 to-fuchsia-600', perk: 'Animated Heartbeat Pulse & Room Highlight' },
  { level: 4, title: 'Celestial Oath', minIntimacy: 500000, maxIntimacy: 1000000, badgeColor: 'from-fuchsia-500 via-amber-400 to-orange-500', perk: 'Royal Starlight Aura & Chatroom Couple Tag' },
  { level: 5, title: 'Imperial Soulmates', minIntimacy: 1000000, maxIntimacy: 1800000, badgeColor: 'from-amber-400 via-yellow-500 to-orange-500', perk: '1M Imperial Crown Emblem & VIP Pair Spotlight' },
  { level: 6, title: 'Eternal Legend', minIntimacy: 1800000, maxIntimacy: 1800000, badgeColor: 'from-yellow-300 via-amber-400 to-rose-500', perk: 'Max Tier Hall of Fame & Permanent Golden Halo' },
];

export const CP_STORE_ITEMS: CpStoreItem[] = [
  // Couple frames removed per user request

  // 2. COUPLE EFFECTS
  {
    id: 'cp-eff-1',
    name: 'Aurora Lovewave',
    category: 'effects',
    price: 25000,
    requiredCpLevel: 2,
    icon: '✨',
    previewColor: '#ec4899',
    description: 'Continuous romantic celestial aurora lights radiating between you and your partner.',
  },
  {
    id: 'cp-eff-2',
    name: 'Heartbeat Nebula',
    category: 'effects',
    price: 45000,
    requiredCpLevel: 3,
    icon: '💓',
    previewColor: '#f43f5e',
    description: 'Animated cosmic heart pulse emitting stardust across the chatroom.',
  },
  {
    id: 'cp-eff-3',
    name: 'Golden Stardust Bond',
    category: 'effects',
    price: 90000,
    requiredCpLevel: 4,
    icon: '🌟',
    previewColor: '#fbbf24',
    description: 'A brilliant stream of golden light that connects partner seats dynamically.',
    tag: 'Luxury',
  },

  // 3. HEART EFFECTS
  {
    id: 'cp-hrt-1',
    name: 'Pink Galaxy Heart Storm',
    category: 'hearts',
    price: 18000,
    requiredCpLevel: 1,
    icon: '💖',
    previewColor: '#f472b6',
    description: 'Showers floating dimensional holographic hearts across the screen.',
  },
  {
    id: 'cp-hrt-2',
    name: 'Golden Diamond Heart',
    category: 'hearts',
    price: 50000,
    requiredCpLevel: 3,
    icon: '💎',
    previewColor: '#f59e0b',
    description: 'Pristine cut diamond heart with 24-facet specular refraction and gold sparkles.',
  },
  {
    id: 'cp-hrt-3',
    name: 'Rose Petal Vortex',
    category: 'hearts',
    price: 75000,
    requiredCpLevel: 4,
    icon: '🌹',
    previewColor: '#e11d48',
    description: 'Whirling vortex of crimson rose petals with soft satin wind sound effect.',
  },

  // Entry effects removed per user request

  // 5. CHAT EFFECTS
  {
    id: 'cp-cht-1',
    name: 'Velvet Rose Bubble',
    category: 'chat',
    price: 12000,
    requiredCpLevel: 1,
    icon: '💬',
    previewColor: '#f43f5e',
    description: 'Deep velvet gradient chat bubble with floating petal accents.',
  },
  {
    id: 'cp-cht-2',
    name: 'Cosmic Love Bubble',
    category: 'chat',
    price: 30000,
    requiredCpLevel: 2,
    icon: '🌌',
    previewColor: '#a855f7',
    description: 'Star-flecked nebula gradient chat bubble with animated starlight border.',
  },

  // 6. PROFILE DECORATIONS
  {
    id: 'cp-prf-1',
    name: 'Eternal Flame CP Badge',
    category: 'profile',
    price: 20000,
    requiredCpLevel: 2,
    icon: '🔥',
    previewColor: '#f97316',
    description: 'Fiery gold badge indicating an unbreakable romantic bond on both profiles.',
  },
  {
    id: 'cp-prf-2',
    name: 'Soulmate Golden Key',
    category: 'profile',
    price: 55000,
    requiredCpLevel: 4,
    icon: '🗝️',
    previewColor: '#eab308',
    description: 'Vintage ornate golden key unlocking the secret chambers of true love.',
  },
];

export interface CpGiftItem {
  id: string;
  name: string;
  coinCost: number;
  intimacyBoost: number;
  cpPoints: number;
  cpPointsAdded?: number;
  icon: string;
  description: string;
  videoUrl?: string;
  cpOnly?: boolean;
}

// All couple gifts removed per user request
export const CP_GIFTS: CpGiftItem[] = [];

export const CP_ACHIEVEMENTS: CpAchievement[] = [
  {
    id: 'ach-1',
    title: 'Love At First Sight',
    description: 'Become CP partners and set your relationship.',
    icon: '💘',
    unlocked: true,
    progress: 1,
    maxProgress: 1,
    rewardIntimacy: 1000,
  },
  {
    id: 'ach-2',
    title: 'Centennial Devotion',
    description: 'Reach 100 consecutive days as active CP.',
    icon: '⏳',
    unlocked: true,
    progress: 120,
    maxProgress: 100,
    rewardIntimacy: 5000,
  },
  {
    id: 'ach-3',
    title: 'Intimacy Milestone 50K',
    description: 'Accumulate 50,000 total Intimacy points with partner.',
    icon: '🔥',
    unlocked: false,
    progress: 24225,
    maxProgress: 50000,
    rewardIntimacy: 10000,
  },
  {
    id: 'ach-4',
    title: 'Gift Giver of the Year',
    description: 'Send 20 romantic couple gifts to your partner.',
    icon: '🎁',
    unlocked: false,
    progress: 8,
    maxProgress: 20,
    rewardIntimacy: 15000,
  },
  {
    id: 'ach-5',
    title: 'Golden Soulmates Ring',
    description: 'Equip any Couple Frame from the CP Store.',
    icon: '💍',
    unlocked: true,
    progress: 1,
    maxProgress: 1,
    rewardIntimacy: 20000,
  },
];
