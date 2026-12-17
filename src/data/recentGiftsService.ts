import { ReceivedGift, GiftRarity } from '../types';
import { PRESET_AVATAR_DATA_URIS } from '../utils/freshPlaceholders';

const RECENT_GIFTS_STORAGE_KEY = 'chatzo_recent_received_gifts_v3';

/**
 * Computes official rarity classification based on coin price & category
 */
export function getGiftRarity(gift: { coinPrice?: number; category?: string; badge?: string }): GiftRarity {
  const price = gift.coinPrice || 0;
  if (price >= 12000 || gift.badge?.includes('MYTHIC') || gift.badge?.includes('ROYAL SVIP') || gift.badge?.includes('SUPREME') || gift.badge?.includes('CELESTIAL')) {
    return 'Mythic';
  }
  if (price >= 7000 || gift.badge?.includes('SVIP') || gift.badge?.includes('HOLY')) {
    return 'Legendary';
  }
  if (price >= 3000 || gift.badge?.includes('JACKPOT') || gift.badge?.includes('SCI-FI') || gift.badge?.includes('THUNDER') || gift.badge?.includes('3D IMPACT') || gift.badge?.includes('NEON 3D')) {
    return 'Epic';
  }
  if (price >= 400 || gift.badge?.includes('ROMANCE') || gift.badge?.includes('ANIMATED') || gift.badge?.includes('3D FX')) {
    return 'Rare';
  }
  return 'Common';
}

export const initialReceivedGifts: ReceivedGift[] = [
  {
    id: 'rg-chariot-1',
    giftId: 'g-anim-17',
    name: 'Apollo Solar Chariot',
    icon: '☀️',
    category: 'VIP',
    rarity: 'Mythic',
    coinPrice: 30000,
    count: 1,
    senderId: 'u-1',
    senderName: 'Zara Khan',
    senderAvatar: PRESET_AVATAR_DATA_URIS[0],
    senderVipTier: 'SVIP',
    receivedAt: 'Just now',
    roomName: '👑 Gujarat Elite - War Room',
    badge: 'SUPREME 3D',
    animationType: 'solar-chariot',
  },
  {
    id: 'rg-whale-1',
    giftId: 'g-anim-14',
    name: 'Starlight Aurora Whale',
    icon: '🐋',
    category: 'Special',
    rarity: 'Mythic',
    coinPrice: 22000,
    count: 1,
    senderId: 'u-2',
    senderName: 'Kabir Singh',
    senderAvatar: PRESET_AVATAR_DATA_URIS[1],
    senderVipTier: 'SVIP',
    receivedAt: '1m ago',
    roomName: '🌌 Cosmic Starlight Lounge',
    badge: 'CELESTIAL 3D',
    animationType: 'aurora-whale',
  },
  {
    id: 'rg-genie-1',
    giftId: 'g-anim-13',
    name: 'Mystic Genie Lamp',
    icon: '🧞',
    category: 'Luxury',
    rarity: 'Mythic',
    coinPrice: 13500,
    count: 1,
    senderId: 'u-3',
    senderName: 'Priya Sharma',
    senderAvatar: PRESET_AVATAR_DATA_URIS[2],
    senderVipTier: 'VIP',
    receivedAt: '2m ago',
    roomName: '✨ 1001 Arabian Nights',
    badge: 'MYTHIC 3D',
    animationType: 'magic-genie',
  },
  {
    id: 'rg-angel-1',
    giftId: 'g-anim-15',
    name: 'Seraphim Angel Wings',
    icon: '🪽',
    category: 'Romantic',
    rarity: 'Legendary',
    coinPrice: 11111,
    count: 1,
    senderId: 'u-4',
    senderName: 'Dev Patel',
    senderAvatar: PRESET_AVATAR_DATA_URIS[3],
    senderVipTier: 'VIP',
    receivedAt: '3m ago',
    roomName: '💖 Romantic Melodies',
    badge: 'HOLY 3D FX',
    animationType: 'angel-wings',
  },
  {
    id: 'rg-meteor-1',
    giftId: 'g-anim-16',
    name: 'Cosmic Meteor Strike',
    icon: '☄️',
    category: 'Animated FX',
    rarity: 'Legendary',
    coinPrice: 9500,
    count: 1,
    senderId: 'u-5',
    senderName: 'Rohan Mehta',
    senderAvatar: PRESET_AVATAR_DATA_URIS[4],
    senderVipTier: 'VIP',
    receivedAt: '5m ago',
    roomName: '⚡ Delhi Royals Arena',
    badge: '3D IMPACT',
    animationType: 'meteor-strike',
  },
  {
    id: 'rg-ninja-1',
    giftId: 'g-anim-18',
    name: 'Cyber Phantom Ninja',
    icon: '🥷',
    category: 'Animated FX',
    rarity: 'Epic',
    coinPrice: 5555,
    count: 2,
    senderId: 'u-4',
    senderName: 'Dev Patel',
    senderAvatar: PRESET_AVATAR_DATA_URIS[3],
    senderVipTier: 'VIP',
    receivedAt: '7m ago',
    roomName: '💎 SVIP Royal Velvet Lounge',
    badge: 'NEON 3D',
    animationType: 'cyber-ninja',
  },
  {
    id: 'rg-lion-1',
    giftId: 'g-anim-11',
    name: 'Imperial Gold Lion',
    icon: '🦁',
    category: 'VIP',
    rarity: 'Mythic',
    coinPrice: 25000,
    count: 1,
    senderId: 'u-1',
    senderName: 'Zara Khan',
    senderAvatar: PRESET_AVATAR_DATA_URIS[0],
    senderVipTier: 'SVIP',
    receivedAt: '9m ago',
    roomName: '👑 Gujarat Elite - War Room',
    badge: 'ROYAL SVIP',
    animationType: 'golden-lion',
  },
  {
    id: 'rg-vortex-1',
    giftId: 'g-anim-7',
    name: 'Galactic Vortex',
    icon: '🌌',
    category: 'Special',
    rarity: 'Mythic',
    coinPrice: 18888,
    count: 1,
    senderId: 'u-2',
    senderName: 'Kabir Singh',
    senderAvatar: PRESET_AVATAR_DATA_URIS[1],
    senderVipTier: 'SVIP',
    receivedAt: '1m ago',
    roomName: '⚡ Delhi Royals Arena',
    badge: 'COSMIC FX',
    animationType: 'galaxy',
  },
  {
    id: 'rg-mecha-1',
    giftId: 'g-anim-12',
    name: 'Cyber Mecha Titan',
    icon: '🤖',
    category: 'Special',
    rarity: 'Mythic',
    coinPrice: 16000,
    count: 1,
    senderId: 'u-4',
    senderName: 'Dev Patel',
    senderAvatar: PRESET_AVATAR_DATA_URIS[3],
    senderVipTier: 'VIP',
    receivedAt: '3m ago',
    roomName: '💎 SVIP Royal Velvet Lounge',
    badge: 'CYBER FX',
    animationType: 'cyber-mecha',
  },
  {
    id: 'rg-phoenix-1',
    giftId: 'g-anim-5',
    name: 'Golden Phoenix',
    icon: '🦅',
    category: 'Animated FX',
    rarity: 'Mythic',
    coinPrice: 12000,
    count: 2,
    senderId: 'u-1',
    senderName: 'Zara Khan',
    senderAvatar: PRESET_AVATAR_DATA_URIS[0],
    senderVipTier: 'SVIP',
    receivedAt: '5m ago',
    roomName: '👑 Gujarat Elite - War Room',
    badge: 'MYTHIC 3D',
    animationType: 'phoenix',
  },
  {
    id: 'rg-dragon-1',
    giftId: 'g-8',
    name: 'Neon Dragon',
    icon: '🐉',
    category: 'VIP',
    rarity: 'Legendary',
    coinPrice: 9999,
    count: 2,
    senderId: 'u-2',
    senderName: 'Kabir Singh',
    senderAvatar: PRESET_AVATAR_DATA_URIS[1],
    senderVipTier: 'VIP',
    receivedAt: '15m ago',
    roomName: '⚡ Delhi Royals Arena',
    badge: 'SVIP FX',
    animationType: 'dragon',
  },
  {
    id: 'rg-falcon-1',
    giftId: 'g-anim-9',
    name: 'Thunder Falcon God',
    icon: '⚡',
    category: 'VIP',
    rarity: 'Legendary',
    coinPrice: 8888,
    count: 1,
    senderId: 'u-3',
    senderName: 'Pooja Sharma',
    senderAvatar: PRESET_AVATAR_DATA_URIS[5],
    senderVipTier: 'VIP',
    receivedAt: '25m ago',
    roomName: '👑 Gujarat Elite - War Room',
    badge: 'THUNDER FX',
    animationType: 'lightning-god',
  },
  {
    id: 'rg-pegasus-1',
    giftId: 'g-anim-3',
    name: 'Dream Pegasus',
    icon: '🦄',
    category: 'Animated FX',
    rarity: 'Legendary',
    coinPrice: 7777,
    count: 1,
    senderId: 'u-6',
    senderName: 'Simran Gill',
    senderAvatar: PRESET_AVATAR_DATA_URIS[6],
    senderVipTier: 'VIP',
    receivedAt: '45m ago',
    roomName: '✨ Punjabi Beat Night',
    badge: 'ANIMATED',
    animationType: 'pegasus',
  },
  {
    id: 'rg-chest-1',
    giftId: 'g-anim-8',
    name: 'Treasure Chest',
    icon: '🪙',
    category: 'Luxury',
    rarity: 'Epic',
    coinPrice: 6666,
    count: 3,
    senderId: 'u-5',
    senderName: 'Sneha Patil',
    senderAvatar: PRESET_AVATAR_DATA_URIS[2],
    senderVipTier: 'VIP',
    receivedAt: '1h ago',
    roomName: '🎸 Late Night Acoustic Jam',
    badge: 'JACKPOT FX',
    animationType: 'treasure-chest',
  },
  {
    id: 'rg-castle-1',
    giftId: 'g-7',
    name: 'Royal Castle',
    icon: '🏰',
    category: 'VIP',
    rarity: 'Epic',
    coinPrice: 5000,
    count: 5,
    senderId: 'u-3',
    senderName: 'Pooja Sharma',
    senderAvatar: PRESET_AVATAR_DATA_URIS[5],
    senderVipTier: 'VIP',
    receivedAt: '2h ago',
    roomName: '👑 Gujarat Elite - War Room',
    badge: 'SVIP',
    animationType: 'castle',
  },
  {
    id: 'rg-ufo-1',
    giftId: 'g-anim-6',
    name: 'Alien UFO',
    icon: '🛸',
    category: 'Animated FX',
    rarity: 'Epic',
    coinPrice: 4888,
    count: 2,
    senderId: 'u-4',
    senderName: 'Dev Patel',
    senderAvatar: PRESET_AVATAR_DATA_URIS[3],
    senderVipTier: 'none',
    receivedAt: '3h ago',
    roomName: '💎 SVIP Royal Velvet Lounge',
    badge: 'SCI-FI FX',
    animationType: 'ufo',
  },
  {
    id: 'rg-planet-1',
    giftId: 'g-anim-2',
    name: 'Galactic Planet',
    icon: '🪐',
    category: 'Animated FX',
    rarity: 'Epic',
    coinPrice: 3500,
    count: 2,
    senderId: 'u-7',
    senderName: 'Rohan Deshmukh',
    senderAvatar: PRESET_AVATAR_DATA_URIS[7],
    senderVipTier: 'VIP',
    receivedAt: '4h ago',
    roomName: '🔥 Maharashtra Titans War Room',
    badge: 'ANIMATED',
    animationType: 'planet',
  },
  {
    id: 'rg-kiss-1',
    giftId: 'g-anim-10',
    name: 'Kiss Storm',
    icon: '💋',
    category: 'Romantic',
    rarity: 'Rare',
    coinPrice: 999,
    count: 8,
    senderId: 'u-5',
    senderName: 'Sneha Patil',
    senderAvatar: PRESET_AVATAR_DATA_URIS[2],
    senderVipTier: 'VIP',
    receivedAt: '5h ago',
    roomName: '🎸 Late Night Acoustic Jam',
    badge: 'ROMANCE FX',
    animationType: 'kiss-storm',
  },
  {
    id: 'rg-supercar-1',
    giftId: 'g-anim-1',
    name: 'Cyber Supercar',
    icon: '🏎️',
    category: 'Animated FX',
    rarity: 'Rare',
    coinPrice: 888,
    count: 3,
    senderId: 'u-4',
    senderName: 'Dev Patel',
    senderAvatar: PRESET_AVATAR_DATA_URIS[3],
    senderVipTier: 'none',
    receivedAt: '6h ago',
    roomName: '💎 SVIP Royal Velvet Lounge',
    badge: 'ANIMATED',
    animationType: 'supercar',
  },
  {
    id: 'rg-rocket-1',
    giftId: 'g-4',
    name: 'Love Rocket',
    icon: '🚀',
    category: 'Animated FX',
    rarity: 'Rare',
    coinPrice: 500,
    count: 10,
    senderId: 'u-1',
    senderName: 'Zara Khan',
    senderAvatar: PRESET_AVATAR_DATA_URIS[0],
    senderVipTier: 'SVIP',
    receivedAt: '7h ago',
    roomName: '🎵 Chatzo Official Party',
    badge: 'ANIMATED',
    animationType: 'rocket',
  },
  {
    id: 'rg-ring-1',
    giftId: 'g-3',
    name: 'Diamond Ring',
    icon: '💍',
    category: 'Romantic',
    rarity: 'Rare',
    coinPrice: 200,
    count: 6,
    senderId: 'u-5',
    senderName: 'Sneha Patil',
    senderAvatar: PRESET_AVATAR_DATA_URIS[2],
    senderVipTier: 'VIP',
    receivedAt: '8h ago',
    roomName: '🎸 Late Night Acoustic Jam',
    badge: '3D FX',
    animationType: 'diamond',
  },
  {
    id: 'rg-cocktail-1',
    giftId: 'g-5',
    name: 'Party Cocktail',
    icon: '🍸',
    category: 'Popular',
    rarity: 'Common',
    coinPrice: 150,
    count: 12,
    senderId: 'u-8',
    senderName: 'Hardik_King',
    senderAvatar: PRESET_AVATAR_DATA_URIS[8],
    senderVipTier: 'VIP',
    receivedAt: 'Yesterday',
    roomName: '🎵 Chatzo Official Party',
    animationType: 'heart-rain',
  },
  {
    id: 'rg-rose-1',
    giftId: 'g-1',
    name: 'Red Rose',
    icon: '🌹',
    category: 'Popular',
    rarity: 'Common',
    coinPrice: 10,
    count: 99,
    senderId: 'u-8',
    senderName: 'Hardik_King',
    senderAvatar: PRESET_AVATAR_DATA_URIS[8],
    senderVipTier: 'VIP',
    receivedAt: '2 days ago',
    roomName: '🎵 Chatzo Official Party',
    animationType: 'flowers',
  },
];

/**
 * Fetches the user's recently received virtual gifts with realistic simulated network latency.
 */
export async function fetchRecentGifts(userId?: string): Promise<ReceivedGift[]> {
  // Simulate network request latency (300ms)
  await new Promise((resolve) => setTimeout(resolve, 320));

  try {
    const raw = localStorage.getItem(RECENT_GIFTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback to initial
  }

  // If not yet saved in localStorage, seed and return
  try {
    localStorage.setItem(RECENT_GIFTS_STORAGE_KEY, JSON.stringify(initialReceivedGifts));
  } catch {
    // localstorage quota safety
  }

  return initialReceivedGifts;
}

/**
 * Records a newly received gift into local persistence and dispatches custom update event.
 */
export function recordReceivedGift(gift: ReceivedGift): void {
  try {
    const raw = localStorage.getItem(RECENT_GIFTS_STORAGE_KEY);
    const existing: ReceivedGift[] = raw ? JSON.parse(raw) : initialReceivedGifts;
    const updated = [gift, ...existing.filter((g) => g.id !== gift.id)].slice(0, 30);
    localStorage.setItem(RECENT_GIFTS_STORAGE_KEY, JSON.stringify(updated));

    // Dispatch event so active components re-sync instantly
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('chatzo:gift-received', { detail: gift }));
    }
  } catch (err) {
    console.error('Failed to record received gift', err);
  }
}
