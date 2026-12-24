export interface AvatarFrameDef {
  id: string;
  name: string;
  description: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legend' | 'Mythic' | 'SVIP';
  icon: string;
  accentColor: string;
  glowColor: string;
  borderColor: string;
  isAnimated: boolean;
  animationType: 'solar' | 'cosmic' | 'wings' | 'dragon' | 'cyber' | 'sakura' | 'diamond' | 'first-recharge' | 'emerald';
  source: 'gift-gallery' | 'purchase' | 'vip' | 'event' | 'first-recharge';
  sourceDescription: string;
  diamondPrice?: number;
  coinPrice?: number;
  unlockedByDefault?: boolean;
  requiredGiftCollection?: string;
}

export interface AvatarBadgeDef {
  id: string;
  name: string;
  title: string;
  description: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legend' | 'Mythic' | 'SVIP';
  icon: string;
  badgeBg: string;
  glowColor: string;
  textColor: string;
  borderColor: string;
  source: 'gift-gallery' | 'purchase' | 'vip' | 'event' | 'tournament';
  sourceDescription: string;
  diamondPrice?: number;
  coinPrice?: number;
  unlockedByDefault?: boolean;
  requiredGiftCollection?: string;
}

export interface GiftGalleryMilestoneDef {
  id: string;
  title: string;
  rewardType: 'frame' | 'badge';
  rewardId: string;
  rewardName: string;
  rewardIcon: string;
  targetCount: number;
  currentCount: number;
  description: string;
  category: string;
}

// All bundled avatar frames removed per user request
export const AVATAR_FRAMES_CATALOG: AvatarFrameDef[] = [];

// Curated list of Prestige Badges
export const AVATAR_BADGES_CATALOG: AvatarBadgeDef[] = [
  {
    id: 'badge-solar-lord',
    name: 'Solar Phoenix Gifter',
    title: 'Solar Gifter',
    description: 'Honored recipient of the Mythic Solar Phoenix Gift in the 3D Gift Gallery',
    rarity: 'Mythic',
    icon: '☀️',
    badgeBg: 'bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 text-amber-950',
    glowColor: 'rgba(245,158,11,0.6)',
    textColor: 'text-amber-300',
    borderColor: 'border-amber-400',
    source: 'gift-gallery',
    sourceDescription: 'Unlock by acquiring Solar Phoenix in Gift Gallery',
    diamondPrice: 30000,
    unlockedByDefault: false,
  },
  {
    id: 'badge-svip-god',
    name: 'SVIP Supreme God',
    title: 'SVIP Lord',
    description: 'Exclusive sovereign badge reserved for top-tier SVIP patrons',
    rarity: 'SVIP',
    icon: '👑',
    badgeBg: 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-600 text-black',
    glowColor: 'rgba(251,191,36,0.7)',
    textColor: 'text-amber-300',
    borderColor: 'border-amber-300',
    source: 'vip',
    sourceDescription: 'Reach SVIP Tier 1 Prestige',
    diamondPrice: 50000,
    unlockedByDefault: false,
  },
  {
    id: 'badge-top-gifter',
    name: 'Supreme Gifter Lord',
    title: 'Gifter Lord',
    description: 'Recognized for gifting over 10 Million luxury diamonds in chatrooms',
    rarity: 'Mythic',
    icon: '💎',
    badgeBg: 'bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-600 text-white',
    glowColor: 'rgba(6,182,212,0.6)',
    textColor: 'text-cyan-300',
    borderColor: 'border-cyan-400',
    source: 'gift-gallery',
    sourceDescription: 'Unlocked via 10M Gift Gallery Diamonds Milestone',
    diamondPrice: 25000,
    unlockedByDefault: false,
  },
  {
    id: 'badge-sound-king',
    name: 'Master of Voice 2026',
    title: 'Voice Star',
    description: 'Awarded for over 500+ hours of top trending voice hosting & DJ sessions',
    rarity: 'Legend',
    icon: '🎙️',
    badgeBg: 'bg-gradient-to-r from-fuchsia-500 via-purple-600 to-pink-500 text-white',
    glowColor: 'rgba(217,70,239,0.6)',
    textColor: 'text-fuchsia-300',
    borderColor: 'border-fuchsia-400',
    source: 'event',
    sourceDescription: 'Awarded for Voice Hosting Milestone',
    diamondPrice: 15000,
    unlockedByDefault: false,
  },
  {
    id: 'badge-tournament-champion',
    name: 'Tournament MVP Champion',
    title: 'MVP Champ',
    description: 'State League Gujarat Elite Championship MVP Winner',
    rarity: 'Legend',
    icon: '🏆',
    badgeBg: 'bg-gradient-to-r from-yellow-400 via-amber-500 to-orange-500 text-black',
    glowColor: 'rgba(245,158,11,0.6)',
    textColor: 'text-yellow-300',
    borderColor: 'border-yellow-400',
    source: 'tournament',
    sourceDescription: 'Win 1st Place in State Tournament League',
    diamondPrice: 20000,
    unlockedByDefault: false,
  },
  {
    id: 'badge-romantic-soul',
    name: 'Eternal Love CP 999',
    title: 'CP Forever',
    description: 'Commemorating 365 Days of unbroken couple bond & couple gift exchanges',
    rarity: 'Epic',
    icon: '💖',
    badgeBg: 'bg-gradient-to-r from-pink-400 via-rose-500 to-red-500 text-white',
    glowColor: 'rgba(244,63,94,0.6)',
    textColor: 'text-pink-300',
    borderColor: 'border-pink-400',
    source: 'gift-gallery',
    sourceDescription: 'Complete Couple Gift Wall in Gift Gallery',
    diamondPrice: 10000,
    coinPrice: 100000,
    unlockedByDefault: false,
  },
  {
    id: 'badge-party-star',
    name: 'Superstar DJ Host',
    title: 'Party Star',
    description: 'Filled 20-seat rooms with 500+ concurrent listeners and vibrant parties',
    rarity: 'Rare',
    icon: '✨',
    badgeBg: 'bg-gradient-to-r from-violet-500 via-indigo-600 to-purple-600 text-white',
    glowColor: 'rgba(139,92,246,0.6)',
    textColor: 'text-violet-300',
    borderColor: 'border-violet-400',
    source: 'event',
    sourceDescription: 'Host a room with 500+ concurrent listeners',
    coinPrice: 80000,
    unlockedByDefault: false,
  },
  {
    id: 'badge-lucky-king',
    name: 'Lucky Bag Mega Jackpot',
    title: 'Jackpot King',
    description: 'Claimed a 100,000+ Coin Mega Jackpot Lucky Bag in a live PartyRoom',
    rarity: 'Epic',
    icon: '💰',
    badgeBg: 'bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-600 text-white',
    glowColor: 'rgba(16,185,129,0.6)',
    textColor: 'text-emerald-300',
    borderColor: 'border-emerald-400',
    source: 'purchase',
    sourceDescription: 'Win Lucky Bag Mega Jackpot or Purchase',
    coinPrice: 95000,
    diamondPrice: 9500,
    unlockedByDefault: false,
  },
];

// Gift Gallery Milestones (frame milestones removed)
export const GIFT_GALLERY_MILESTONES: GiftGalleryMilestoneDef[] = [];
