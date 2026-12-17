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

// Curated list of Animated Profile Frames
export const AVATAR_FRAMES_CATALOG: AvatarFrameDef[] = [
  {
    id: 'neon_wings_starter',
    name: 'Neon Wings Starter Frame',
    description: '10-Day First Recharge Exclusive glowing cyan & gold neon wings frame',
    rarity: 'Legend',
    icon: '🪽',
    accentColor: 'from-cyan-400 via-sky-500 to-amber-400',
    glowColor: 'rgba(34,211,238,0.85)',
    borderColor: 'border-cyan-400',
    isAnimated: true,
    animationType: 'wings',
    source: 'first-recharge',
    sourceDescription: '₹79 First Recharge Special (10-Day Starter Reward)',
    diamondPrice: 790,
    unlockedByDefault: false,
  },
  {
    id: 'frame-first-recharge',
    name: 'First Recharge Royal Frame',
    description: '1 Week (7 Days) First Recharge Bonus — Animated Royal Crown & Golden Treasure Chests Frame',
    rarity: 'SVIP',
    icon: '👑',
    accentColor: 'from-amber-400 via-orange-500 to-red-600',
    glowColor: 'rgba(245,158,11,0.85)',
    borderColor: 'border-amber-400',
    isAnimated: true,
    animationType: 'first-recharge',
    source: 'first-recharge',
    sourceDescription: '1st Recharge Bonus Reward (1 Week / 7 Days)',
    diamondPrice: 50000,
    unlockedByDefault: false,
  },
  {
    id: 'frame-solar-phoenix',
    name: 'Solar Phoenix Golden Halo',
    description: 'Blazing phoenix wings with orbiting solar orbs and swirling golden embers',
    rarity: 'Mythic',
    icon: '☀️',
    accentColor: 'from-amber-400 via-yellow-300 to-orange-600',
    glowColor: 'rgba(251,191,36,0.8)',
    borderColor: 'border-amber-300',
    isAnimated: true,
    animationType: 'solar',
    source: 'gift-gallery',
    sourceDescription: 'Unlocked from Gift Gallery: Collect Mythic Solar Phoenix Gift',
    diamondPrice: 45000,
    requiredGiftCollection: 'Solar Phoenix',
    unlockedByDefault: true,
  },
  {
    id: 'frame-cosmic',
    name: 'Cosmic Galaxy Nebula',
    description: 'Swirling celestial violet vortex with pulsing starlight and orbiting constellations',
    rarity: 'SVIP',
    icon: '🪐',
    accentColor: 'from-purple-500 via-indigo-500 to-pink-500',
    glowColor: 'rgba(168,85,247,0.75)',
    borderColor: 'border-purple-400',
    isAnimated: true,
    animationType: 'cosmic',
    source: 'vip',
    sourceDescription: 'SVIP Exclusive Milestone Unlock',
    diamondPrice: 35000,
    unlockedByDefault: true,
  },
  {
    id: 'frame-celestial-wing-crown',
    name: 'Celestial Sovereign Wings',
    description: 'Majestic winged golden wreath and radiant crystal floral crown encircling avatar',
    rarity: 'SVIP',
    icon: '🪽',
    accentColor: 'from-amber-400 via-pink-500 to-indigo-500',
    glowColor: 'rgba(244,114,182,0.75)',
    borderColor: 'border-amber-300',
    isAnimated: true,
    animationType: 'wings',
    source: 'first-recharge',
    sourceDescription: 'SVIP Sovereign Pack Exclusive',
    diamondPrice: 50000,
    unlockedByDefault: false,
  },
  {
    id: 'frame-royal-dragon',
    name: 'Imperial Golden Dragon',
    description: 'Coiling golden dragon with flaming eyes and dancing flame aura',
    rarity: 'Mythic',
    icon: '🐉',
    accentColor: 'from-amber-400 via-yellow-300 to-orange-500',
    glowColor: 'rgba(245,158,11,0.8)',
    borderColor: 'border-yellow-400',
    isAnimated: true,
    animationType: 'dragon',
    source: 'gift-gallery',
    sourceDescription: 'Unlocked from Gift Gallery: Collect Neon Dragon Gift',
    diamondPrice: 40000,
    requiredGiftCollection: 'Neon Dragon',
    unlockedByDefault: false,
  },
  {
    id: 'frame-neon-cyber',
    name: 'Cyberpunk Matrix Pulse',
    description: 'Futuristic glowing cyber circuit ring with electric beams and dynamic neon scanlines',
    rarity: 'Legend',
    icon: '⚡',
    accentColor: 'from-cyan-400 via-blue-500 to-fuchsia-500',
    glowColor: 'rgba(6,182,212,0.75)',
    borderColor: 'border-cyan-400',
    isAnimated: true,
    animationType: 'cyber',
    source: 'gift-gallery',
    sourceDescription: 'Unlocked from Gift Gallery: Send 25,000 Diamonds in Chatroom Gifts',
    diamondPrice: 18000,
    unlockedByDefault: true,
  },
  {
    id: 'frame-sakura-blossom',
    name: 'Sakura Petal Dream',
    description: 'Spiraling pink cherry blossom petals drifting gracefully in a tranquil breeze',
    rarity: 'Epic',
    icon: '🌸',
    accentColor: 'from-pink-400 via-rose-300 to-pink-500',
    glowColor: 'rgba(244,114,182,0.7)',
    borderColor: 'border-pink-300',
    isAnimated: true,
    animationType: 'sakura',
    source: 'gift-gallery',
    sourceDescription: 'Unlocked from Gift Gallery: Romantic Couple Gifts collection',
    diamondPrice: 12000,
    coinPrice: 120000,
    unlockedByDefault: false,
  },
  {
    id: 'frame-diamond-halo',
    name: 'Prismatic Diamond Halo',
    description: 'Pure platinum diamond halo with multi-faceted crystal reflections and royal sparkle',
    rarity: 'Legend',
    icon: '💎',
    accentColor: 'from-sky-300 via-white to-amber-200',
    glowColor: 'rgba(255,255,255,0.8)',
    borderColor: 'border-sky-300',
    isAnimated: true,
    animationType: 'diamond',
    source: 'purchase',
    sourceDescription: 'Available for Direct Diamond Purchase in Store',
    diamondPrice: 22000,
    unlockedByDefault: false,
  },
  {
    id: 'frame-emerald-serpent',
    name: 'Emerald Viper Ring',
    description: 'Luminous jade scales with coiling mystical emerald mist and venomous gleam',
    rarity: 'Epic',
    icon: '🐍',
    accentColor: 'from-emerald-400 via-teal-500 to-green-600',
    glowColor: 'rgba(16,185,129,0.7)',
    borderColor: 'border-emerald-400',
    isAnimated: true,
    animationType: 'emerald',
    source: 'purchase',
    sourceDescription: 'Available for Coin Purchase in Store',
    coinPrice: 150000,
    diamondPrice: 15000,
    unlockedByDefault: false,
  },
];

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

// Gift Gallery Milestones that unlock Avatar Customization items
export const GIFT_GALLERY_MILESTONES: GiftGalleryMilestoneDef[] = [
  {
    id: 'milestone-mythic-phoenix',
    title: 'Mythic Phoenix Discovery',
    rewardType: 'frame',
    rewardId: 'frame-solar-phoenix',
    rewardName: 'Solar Phoenix Golden Halo',
    rewardIcon: '☀️',
    targetCount: 1,
    currentCount: 1,
    description: 'Send or receive the Mythic Solar Phoenix gift in Gift Gallery',
    category: 'Mythic Gifts',
  },
  {
    id: 'milestone-cyber-master',
    title: 'Cyberpunk Pioneer',
    rewardType: 'frame',
    rewardId: 'frame-neon-cyber',
    rewardName: 'Cyberpunk Matrix Pulse',
    rewardIcon: '⚡',
    targetCount: 5,
    currentCount: 5,
    description: 'Send 5 Cyber-themed gifts from the Gift Gallery catalog',
    category: 'Gifting Support',
  },
  {
    id: 'milestone-dragon-lord',
    title: 'Dragon Flame Awakening',
    rewardType: 'frame',
    rewardId: 'frame-royal-dragon',
    rewardName: 'Imperial Golden Dragon',
    rewardIcon: '🐉',
    targetCount: 3,
    currentCount: 1,
    description: 'Collect 3 Dragon gifts from live chatrooms and gift box',
    category: 'Dragon Lore',
  },
  {
    id: 'milestone-sakura-romance',
    title: 'Sweetheart Couple Garland',
    rewardType: 'frame',
    rewardId: 'frame-sakura-blossom',
    rewardName: 'Sakura Petal Dream',
    rewardIcon: '🌸',
    targetCount: 10,
    currentCount: 4,
    description: 'Exchange 10 CP Romance gifts in PartyRoom with your partner',
    category: 'Romance Collection',
  },
  {
    id: 'milestone-gifter-sovereign',
    title: 'Diamond Sovereign Gifter',
    rewardType: 'badge',
    rewardId: 'badge-top-gifter',
    rewardName: 'Supreme Gifter Lord',
    rewardIcon: '💎',
    targetCount: 100000,
    currentCount: 65000,
    description: 'Accumulate 100,000 Diamonds spent in the Gift Gallery',
    category: 'Diamond Prestige',
  },
  {
    id: 'milestone-lucky-bag-master',
    title: 'Lucky Bag Gold Rush',
    rewardType: 'badge',
    rewardId: 'badge-lucky-king',
    rewardName: 'Lucky Bag Mega Jackpot',
    rewardIcon: '💰',
    targetCount: 20,
    currentCount: 12,
    description: 'Grab 20 Lucky Bags dropped in party chatrooms',
    category: 'Lucky Bags',
  },
];
