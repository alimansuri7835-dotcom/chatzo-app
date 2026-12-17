import { BagItem, BagCategory } from '../types';

export const BAG_CATEGORIES: {
  id: BagCategory;
  name: string;
  hindiName: string;
  icon: string;
  badge?: string;
  description: string;
}[] = [
  {
    id: 'avatar-frame',
    name: 'Avatar Frame',
    hindiName: 'अवतार फ्रेम',
    icon: '🖼️',
    badge: 'HOT',
    description: 'Luxury animated frames around your profile photo',
  },
  {
    id: 'medal-wear',
    name: 'Medal Wear',
    hindiName: 'मेडल वियर',
    icon: '🏅',
    description: 'Pin up to 3 prestige honor medals on your profile card',
  },
  {
    id: 'entrance-effect',
    name: 'Entrance Effect',
    hindiName: 'एंट्रेंस इफ़ेक्ट',
    icon: '🚀',
    badge: 'VIP',
    description: 'Grand room arrival animation with sound and vehicle banners',
  },
  {
    id: 'chat-bubble',
    name: 'Chat Bubble',
    hindiName: 'चैट बबल',
    icon: '💬',
    description: 'Custom stylized message bubble for in-room public chat',
  },
  {
    id: 'sound-wave',
    name: 'Sound Wave',
    hindiName: 'साउंड वेव',
    icon: '🌊',
    badge: 'MIC',
    description: 'Animated equalizer waves and aura while speaking on mic',
  },
  {
    id: 'couple-entrance',
    name: 'Couple Entrance',
    hindiName: 'कपल एंट्रेंस',
    icon: '👩‍❤️‍👨',
    badge: 'CP',
    description: 'Romantic dual-entry chariot and animations with your partner',
  },
  {
    id: 'profile-decoration',
    name: 'Profile Decoration',
    hindiName: 'प्रोफाइल डेकोरेशन',
    icon: '🎨',
    description: 'Premium themed cover backgrounds and atmosphere for profile',
  },
  {
    id: 'unique-id',
    name: 'Unique ID',
    hindiName: 'यूनिक आईडी',
    icon: '💎',
    badge: 'RARE',
    description: 'Golden prestige vanity numbers and custom unique ID plates',
  },
  {
    id: 'name-plate',
    name: 'Name Plate',
    hindiName: 'नेम प्लेट',
    icon: '🏷️',
    description: '3D metallic and neon glowing font plates for your username',
  },
];

// 1st Recharge Bonus Rewards (1 Week / 7 Days): Entry Video + Animated Avatar Frame
export const INITIAL_BAG_ITEMS: BagItem[] = [
  {
    id: 'cyber_car_entry',
    name: 'Crimson Corvette Supercar',
    category: 'entrance-effect',
    rarity: 'SVIP',
    icon: '',
    videoUrl: '/assets/aistudio/1st-recharge-entry_8sW6y6B1_f251da4e.mp4',
    animationUrl: '/assets/aistudio/1st-recharge-entry_8sW6y6B1_f251da4e.mp4',
    accentColor: 'from-red-500 via-orange-500 to-amber-400',
    description: '1st Recharge Bonus (1 Week) — Crimson Corvette C8 Supercar Room Entry Effect.',
    expiresIn: '7 Days (1st Recharge)',
    distributionMethod: 'recharge',
    bonusTargetRequirement: '1st Recharge Bonus (1 Week)',
  },
  {
    id: 'frame-first-recharge',
    name: 'First Recharge Royal Frame',
    category: 'avatar-frame',
    rarity: 'SVIP',
    icon: '👑',
    videoUrl: '/assets/aistudio/eslamusser_ssspin.io_1796456651_54ed48b0.mp4',
    animationUrl: '/assets/aistudio/eslamusser_ssspin.io_1796456651_54ed48b0.mp4',
    accentColor: 'from-amber-400 via-red-500 to-yellow-500',
    description: '1st Recharge Bonus (1 Week) — Animated Imperial Crown & Treasure Chests Avatar Frame.',
    expiresIn: '7 Days (1st Recharge)',
    distributionMethod: 'recharge',
    bonusTargetRequirement: '1st Recharge Bonus (1 Week)',
  },
];

export const getBagItemById = (id?: string): BagItem | undefined => {
  if (!id) return undefined;
  return INITIAL_BAG_ITEMS.find((item) => item.id === id);
};

const CUSTOM_BAG_KEY = 'chatzo_custom_bag_items';

// Load stored custom items from localStorage into INITIAL_BAG_ITEMS
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    const saved = localStorage.getItem(CUSTOM_BAG_KEY);
    if (saved) {
      const parsed: BagItem[] = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        parsed.forEach((customItem) => {
          if (!INITIAL_BAG_ITEMS.some((i) => i.id === customItem.id)) {
            INITIAL_BAG_ITEMS.unshift(customItem);
          }
        });
      }
    }
  }
} catch {
  // ignore
}

export const addCustomBagItem = (item: BagItem): void => {
  const existingIdx = INITIAL_BAG_ITEMS.findIndex((i) => i.id === item.id);
  if (existingIdx >= 0) {
    INITIAL_BAG_ITEMS[existingIdx] = item;
  } else {
    INITIAL_BAG_ITEMS.unshift(item);
  }

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = localStorage.getItem(CUSTOM_BAG_KEY);
      let list: BagItem[] = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(list)) list = [];
      const idx = list.findIndex((i) => i.id === item.id);
      if (idx >= 0) {
        list[idx] = item;
      } else {
        list.unshift(item);
      }
      localStorage.setItem(CUSTOM_BAG_KEY, JSON.stringify(list));
    }
  } catch (err) {
    console.error('Failed to save custom bag item:', err);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('chatzo-bag-items-updated', { detail: item }));
  }
};

/**
 * Synchronize published official AI studio items (Frames, Entries, VIP effects) into the Flo Bag
 */
export const registerPublishedOfficialBagItems = (
  items: Array<{
    id: string;
    name: string;
    type: string;
    category?: string;
    coinPrice?: number;
    vipRequirement?: string;
    referenceImageUrl?: string;
    videoUrl?: string;
    thumbnailUrl?: string;
    description?: string;
    duration?: number;
  }>
): void => {
  items.forEach((item) => {
    const isFrame = item.type === 'frame' || item.type === 'tournament_frame';
    const isEntry =
      item.type === 'entry' ||
      item.type === 'vip_effect' ||
      item.type === 'svip_effect';

    if (isFrame) {
      const existingIdx = INITIAL_BAG_ITEMS.findIndex((b) => b.id === item.id);
      const frameItem: BagItem = {
        id: item.id,
        name: item.name,
        category: 'avatar-frame',
        rarity: item.vipRequirement?.includes('SVIP')
          ? 'SVIP'
          : item.vipRequirement?.includes('VIP')
          ? 'Legend'
          : 'Epic',
        icon: '👑',
        accentColor: 'from-amber-400 via-pink-500 to-purple-600',
        description: item.description || 'Chatzo Official AI Studio Frame',
        tag: '🔥 NEW FRAME',
        isAnimated: true,
        frameType: item.vipRequirement?.includes('VIP') ? 'vip' : 'animated',
        frameLayerPlacement: 'front',
        distributionMethod: 'shop',
        price: item.coinPrice || 35000,
        effectTheme:
          'border-amber-400 ring-2 ring-fuchsia-400 ring-offset-2 ring-offset-black animate-pulse',
        previewImage: item.thumbnailUrl || item.referenceImageUrl,
      };
      if (existingIdx >= 0) {
        INITIAL_BAG_ITEMS[existingIdx] = frameItem;
      } else {
        INITIAL_BAG_ITEMS.unshift(frameItem);
      }
    } else if (isEntry) {
      const existingIdx = INITIAL_BAG_ITEMS.findIndex((b) => b.id === item.id);
      const entryItem: BagItem = {
        id: item.id,
        name: item.name,
        category: 'entrance-effect',
        rarity: item.type === 'svip_effect' ? 'SVIP' : 'Legend',
        icon: '🚀',
        accentColor: 'from-fuchsia-500 via-purple-600 to-amber-400',
        description: item.description || 'Chatzo Official Cinematic Entry',
        tag: '🔥 NEW ENTRY',
        distributionMethod: 'recharge',
        price: item.coinPrice || 75000,
        previewImage: item.thumbnailUrl || item.referenceImageUrl,
      };
      if (existingIdx >= 0) {
        INITIAL_BAG_ITEMS[existingIdx] = entryItem;
      } else {
        INITIAL_BAG_ITEMS.unshift(entryItem);
      }
    }
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('chatzo-bag-items-updated'));
  }
};
