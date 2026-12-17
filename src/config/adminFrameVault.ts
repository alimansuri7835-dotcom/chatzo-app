import {
  AVATAR_FRAMES_CATALOG,
  AvatarFrameDef,
} from '../data/avatarCustomizationData';
import { INITIAL_BAG_ITEMS } from '../data/bagItems';
import { BagItem, OfficialUserRole } from '../types';

export type VaultFrameSourceGroup =
  | 'video-vault'
  | 'official-role'
  | 'monthly-top'
  | 'vip-store';

export interface VaultAvatarFrameItem {
  id: string;
  name: string;
  subtitle: string;
  sourceGroup: VaultFrameSourceGroup;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legend' | 'Mythic' | 'SVIP';
  /** Animated transparent WebP path for the 56 frames extracted from Master Vault video */
  imageUrl?: string;
  /** Video URL for animated official/recharge/monthly frames */
  videoUrl?: string;
  /** Scale around DP */
  frameScale: number;
  dpCenterX: number;
  dpCenterY: number;
  dpDiameterPct: number;
  accentGradient: string;
  borderColor: string;
  badgeText?: string;
  officialRole?: Exclude<OfficialUserRole, 'user'>;
  catalogFrame?: AvatarFrameDef | BagItem;
}

export type VaultEntrySourceGroup =
  | 'vehicles'
  | 'phoenix'
  | 'royalty';

export interface VaultEntryEffectItem {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  sourceGroup: VaultEntrySourceGroup;
  rarity: 'Rare' | 'Epic' | 'Legend' | 'Mythic' | 'SVIP';
  icon: string;
  videoUrl: string;
  maxDurationSec?: number;
  accentGradient: string;
  borderColor: string;
  arrivalAnimationId?:
    | 'dragon-chariot'
    | 'cyber-jet'
    | 'aurora-supercar'
    | 'golden-phoenix'
    | 'galaxy-vortex'
    | 'celestial-portal';
}

interface RawVideoVaultMeta {
  index: number;
  name: string;
  subtitle: string;
  rarity: 'Epic' | 'Legend' | 'Mythic' | 'SVIP';
  accent: string;
  border: string;
}

const VIDEO_VAULT_META: RawVideoVaultMeta[] = [
  { index: 1, name: 'Owner Agency Flame', subtitle: 'Red Flame Dragon Crest', rarity: 'SVIP', accent: 'from-red-500 via-orange-500 to-amber-400', border: 'border-orange-500/60' },
  { index: 2, name: 'Silver Wing Admin', subtitle: 'Platinum Angel Wings', rarity: 'Legend', accent: 'from-slate-300 via-white to-sky-400', border: 'border-slate-300/60' },
  { index: 3, name: 'Violet Wing Co-Owner', subtitle: 'Amethyst Crystal Halo', rarity: 'Mythic', accent: 'from-purple-500 via-fuchsia-400 to-pink-500', border: 'border-fuchsia-400/60' },
  { index: 4, name: 'Neon Lightning Agency Owner', subtitle: 'Electric Pink Gold Wings', rarity: 'SVIP', accent: 'from-fuchsia-500 via-amber-400 to-purple-500', border: 'border-fuchsia-400/70' },
  { index: 5, name: 'Sapphire Wing Agency Admin', subtitle: 'Cobalt Ice Wings', rarity: 'Legend', accent: 'from-blue-400 via-cyan-300 to-indigo-500', border: 'border-blue-400/60' },
  { index: 6, name: 'Purple Gold Shipping Crown', subtitle: 'Violet Imperial Wreath', rarity: 'Legend', accent: 'from-amber-400 via-purple-500 to-indigo-500', border: 'border-purple-400/60' },

  { index: 7, name: 'Amber Phoenix Crest', subtitle: 'Molten Gold Wing Halo', rarity: 'Mythic', accent: 'from-amber-400 via-orange-500 to-yellow-300', border: 'border-amber-400/60' },
  { index: 8, name: 'Frost Crystal Admin', subtitle: 'Glacier Diamond Wings', rarity: 'Legend', accent: 'from-sky-300 via-cyan-400 to-blue-500', border: 'border-sky-400/60' },
  { index: 9, name: 'Rose Gold Super Admin', subtitle: 'Peach Gold Flame Ring', rarity: 'SVIP', accent: 'from-rose-400 via-amber-300 to-orange-400', border: 'border-rose-400/60' },
  { index: 10, name: 'Royal Sapphire BD Lion', subtitle: 'Golden Twin Lions Crest', rarity: 'SVIP', accent: 'from-amber-400 via-yellow-300 to-blue-500', border: 'border-amber-400/70' },
  { index: 11, name: 'Golden Triangle Shipping Agent', subtitle: 'Sovereign Gold Pyramid', rarity: 'Mythic', accent: 'from-yellow-300 via-amber-500 to-stone-700', border: 'border-amber-500/60' },
  { index: 12, name: 'Purple Shield Super Admin', subtitle: 'Royal Violet Shield Wings', rarity: 'SVIP', accent: 'from-amber-400 via-purple-500 to-violet-700', border: 'border-purple-400/70' },

  { index: 13, name: 'Ice Dragon Wing Admin', subtitle: 'Arctic Silver Dragon', rarity: 'Legend', accent: 'from-cyan-300 via-slate-200 to-blue-500', border: 'border-cyan-400/60' },
  { index: 14, name: 'Royal Purple Gold Agency No.1', subtitle: 'Rank 1 Violet Crown', rarity: 'SVIP', accent: 'from-purple-500 via-amber-400 to-yellow-300', border: 'border-amber-400/70' },
  { index: 15, name: 'Inferno Halo Agent', subtitle: 'Blazing Fire Phoenix', rarity: 'Mythic', accent: 'from-orange-500 via-red-500 to-yellow-400', border: 'border-orange-500/70' },
  { index: 16, name: 'Pearl Wing United Agency', subtitle: 'Ivory Gold Imperial Crest', rarity: 'Mythic', accent: 'from-amber-200 via-white to-red-500', border: 'border-amber-300/60' },
  { index: 17, name: 'Crimson Gold Recharge Agent', subtitle: 'Ruby Crown Gold Halo', rarity: 'SVIP', accent: 'from-red-500 via-amber-400 to-yellow-300', border: 'border-red-400/70' },
  { index: 18, name: 'Emerald Shield Admin', subtitle: 'Jade Neon Dragon Shield', rarity: 'Mythic', accent: 'from-emerald-400 via-lime-300 to-amber-400', border: 'border-emerald-400/60' },

  { index: 19, name: 'Blazing Sun Super Admin', subtitle: 'Solar Flare Fire Ring', rarity: 'SVIP', accent: 'from-amber-400 via-red-500 to-yellow-300', border: 'border-amber-400/75' },
  { index: 20, name: 'Obsidian Twin Lions Official', subtitle: 'Dark Winged Gold Lions', rarity: 'SVIP', accent: 'from-slate-700 via-amber-400 to-black', border: 'border-amber-400/75' },
  { index: 21, name: 'Rose Crystal Wing Admin', subtitle: 'Blush Quartz Feather Halo', rarity: 'Legend', accent: 'from-rose-300 via-pink-200 to-amber-300', border: 'border-rose-300/60' },
  { index: 22, name: 'Solar Flame Crest', subtitle: 'Radiant Sunburst Flame', rarity: 'Mythic', accent: 'from-orange-400 via-amber-300 to-red-500', border: 'border-orange-400/60' },
  { index: 23, name: 'Emerald Crown Super Admin', subtitle: 'Imperial Jade Wing Crown', rarity: 'SVIP', accent: 'from-emerald-400 via-amber-300 to-green-600', border: 'border-emerald-400/70' },
  { index: 24, name: 'Glacier Silver Admin', subtitle: 'Crystalline Ice Wings', rarity: 'Legend', accent: 'from-sky-200 via-blue-400 to-slate-200', border: 'border-sky-300/60' },

  { index: 25, name: 'Golden Sun Crown', subtitle: 'Sovereign Broadcast Gold', rarity: 'Mythic', accent: 'from-yellow-300 via-amber-400 to-orange-500', border: 'border-amber-400/65' },
  { index: 26, name: 'Violet Lion Copper Agency', subtitle: 'Amethyst Wing Lion Crest', rarity: 'Mythic', accent: 'from-purple-400 via-pink-300 to-amber-400', border: 'border-purple-400/65' },
  { index: 27, name: 'Magenta Gold Wing Admin', subtitle: 'Royal Orchid Flame Wings', rarity: 'SVIP', accent: 'from-fuchsia-500 via-amber-400 to-pink-500', border: 'border-fuchsia-400/70' },
  { index: 28, name: 'Jade Gold Wing Admin', subtitle: 'Vibrant Emerald Crest', rarity: 'SVIP', accent: 'from-emerald-400 via-amber-300 to-lime-400', border: 'border-emerald-400/70' },
  { index: 29, name: 'Champagne Wing Valid Agency', subtitle: 'Pearl Gold Angel Halo', rarity: 'Legend', accent: 'from-amber-200 via-stone-300 to-yellow-400', border: 'border-amber-200/60' },
  { index: 30, name: 'Imperial Laurel Supreme Admin', subtitle: 'Golden Crown Laurel', rarity: 'SVIP', accent: 'from-amber-400 via-yellow-300 to-red-500', border: 'border-amber-400/75' },

  { index: 31, name: 'Neon DJ Super Voice Idol', subtitle: 'Cyber Headphone Starlight', rarity: 'SVIP', accent: 'from-cyan-400 via-fuchsia-500 to-indigo-500', border: 'border-cyan-400/70' },
  { index: 32, name: 'Rose Diamond Wing Admin', subtitle: 'Crimson Quartz Wings', rarity: 'Legend', accent: 'from-rose-400 via-amber-200 to-red-400', border: 'border-rose-400/60' },
  { index: 33, name: 'Golden Wing Emblem I', subtitle: 'Pure Gold Sovereign Wings', rarity: 'Mythic', accent: 'from-yellow-300 via-amber-500 to-yellow-200', border: 'border-yellow-400/65' },
  { index: 34, name: 'Golden Wing Emblem II', subtitle: 'Royal Crown Golden Halo', rarity: 'Mythic', accent: 'from-amber-300 via-yellow-400 to-orange-400', border: 'border-yellow-400/65' },
  { index: 35, name: 'Solar Flame Wing Admin', subtitle: 'Phoenix Halo & Gold Wings', rarity: 'SVIP', accent: 'from-orange-400 via-amber-300 to-red-500', border: 'border-orange-400/70' },
  { index: 36, name: 'Crimson Gold Crown Admin', subtitle: 'Ruby Sovereign Dragon Ring', rarity: 'SVIP', accent: 'from-red-500 via-amber-400 to-yellow-300', border: 'border-amber-400/75' },

  { index: 37, name: 'Forest Vine Royal Agency', subtitle: 'Emerald & Gold Filigree', rarity: 'Mythic', accent: 'from-emerald-500 via-amber-400 to-teal-500', border: 'border-emerald-400/65' },
  { index: 38, name: 'Pink Starlight Wing Halo', subtitle: 'Star Blossom Ribbon Wings', rarity: 'Legend', accent: 'from-pink-400 via-purple-400 to-rose-300', border: 'border-pink-400/60' },
  { index: 39, name: 'Royal Sapphire Manager', subtitle: 'Sapphire Gem Gold Lion', rarity: 'SVIP', accent: 'from-blue-500 via-amber-400 to-cyan-400', border: 'border-blue-400/70' },
  { index: 40, name: 'Frost Flame BD Leader', subtitle: 'Ice Blue & Fire Gold Wings', rarity: 'SVIP', accent: 'from-cyan-400 via-amber-400 to-orange-500', border: 'border-cyan-400/75' },
  { index: 41, name: 'Golden Coin Wings I', subtitle: 'Imperial Prosperity Gold', rarity: 'Mythic', accent: 'from-amber-300 via-yellow-400 to-orange-400', border: 'border-amber-400/65' },
  { index: 42, name: 'Ruby Wing Coin Seller', subtitle: 'Crimson Ribbon & Gold Coins', rarity: 'SVIP', accent: 'from-rose-500 via-amber-300 to-red-600', border: 'border-rose-400/70' },

  { index: 43, name: 'Violet Flame Princess Crest', subtitle: 'Crystal Winged Halo', rarity: 'Mythic', accent: 'from-purple-400 via-amber-300 to-pink-400', border: 'border-purple-400/65' },
  { index: 44, name: 'Silver Gold Recharge Agency', subtitle: 'Twin Winged Gold Emblem', rarity: 'Mythic', accent: 'from-amber-300 via-slate-200 to-yellow-400', border: 'border-amber-300/65' },
  { index: 45, name: 'Golden Coin Wings II', subtitle: 'Radiant Gold Feather Ring', rarity: 'Mythic', accent: 'from-yellow-300 via-amber-400 to-yellow-500', border: 'border-amber-400/65' },
  { index: 46, name: 'Golden Music Mic Legend', subtitle: 'Broadcaster Star Mic & Guitar', rarity: 'SVIP', accent: 'from-amber-300 via-yellow-400 to-amber-600', border: 'border-amber-400/70' },
  { index: 47, name: 'Neon Kitty Idol Crown', subtitle: 'Pink & Gold Idol Ears', rarity: 'SVIP', accent: 'from-pink-400 via-amber-300 to-purple-500', border: 'border-pink-400/70' },
  { index: 48, name: 'Golden Crimson Wing Admin I', subtitle: 'Crimson Feather Crown', rarity: 'SVIP', accent: 'from-red-500 via-amber-400 to-yellow-300', border: 'border-red-400/70' },

  { index: 49, name: 'Golden Crimson Wing Admin II', subtitle: 'Blazing Ruby Wing Halo', rarity: 'SVIP', accent: 'from-amber-400 via-red-500 to-orange-400', border: 'border-red-400/70' },
  { index: 50, name: 'Crimson Flame Crown Official', subtitle: 'Imperial Official Fire Heart', rarity: 'SVIP', accent: 'from-red-500 via-amber-400 to-orange-500', border: 'border-amber-400/75' },
  { index: 51, name: 'Obsidian Gold Owner', subtitle: 'Black Diamond Crown & Wings', rarity: 'SVIP', accent: 'from-slate-600 via-amber-300 to-black', border: 'border-amber-400/80' },
  { index: 52, name: 'Golden Lion $$$ Reseller', subtitle: 'Platinum Reseller Lions', rarity: 'SVIP', accent: 'from-amber-300 via-yellow-200 to-red-500', border: 'border-amber-300/80' },
  { index: 53, name: 'Aurora Gold Wing Superadmin', subtitle: 'Prismatic Gold Angel Wings', rarity: 'SVIP', accent: 'from-amber-300 via-fuchsia-400 to-yellow-300', border: 'border-amber-400/75' },
  { index: 54, name: 'Phoenix Ring Super Admin', subtitle: 'Inferno Halo & Fire Orbit', rarity: 'SVIP', accent: 'from-orange-500 via-amber-400 to-red-600', border: 'border-orange-400/75' },

  { index: 55, name: 'Imperial Red Gold Crest', subtitle: 'Golden Dragon Banner Shield', rarity: 'SVIP', accent: 'from-red-600 via-amber-400 to-yellow-300', border: 'border-red-500/75' },
  { index: 56, name: 'Crimson Phoenix Super Admin', subtitle: 'Ruby Flame Crown Banner', rarity: 'SVIP', accent: 'from-red-500 via-amber-300 to-rose-600', border: 'border-amber-400/80' },
];

export const VAULT_VIDEO_FRAMES: VaultAvatarFrameItem[] = VIDEO_VAULT_META.map(
  (meta) => {
    const num = String(meta.index).padStart(2, '0');
    return {
      id: `vault-frame-${num}`,
      name: meta.name,
      subtitle: meta.subtitle,
      sourceGroup: 'video-vault',
      rarity: meta.rarity,
      imageUrl: `/assets/frames/vault_${num}.webp`,
      frameScale: 1.32,
      dpCenterX: 50,
      dpCenterY: 48,
      dpDiameterPct: 54,
      accentGradient: meta.accent,
      borderColor: meta.border,
      badgeText: `#${num}`,
    };
  }
);

export const VAULT_VIDEO_FRAME_BY_ID: Record<string, VaultAvatarFrameItem> =
  VAULT_VIDEO_FRAMES.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {} as Record<string, VaultAvatarFrameItem>);

export function getVaultVideoFrameById(
  frameId?: string | null
): VaultAvatarFrameItem | null {
  if (!frameId) return null;
  return VAULT_VIDEO_FRAME_BY_ID[frameId.trim()] || null;
}

const BROKEN_VAULT_FRAME_IDS = new Set<string>([
  'frame-first-recharge',
]);

const BROKEN_VAULT_MEDIA_URLS = new Set<string>([
  '/assets/aistudio/super_admin_9a135bce.mp4',
  '/assets/aistudio/staff_mod_2cf11c83.mp4',
  '/assets/aistudio/agency_owner_5451023b.mp4',
  '/assets/aistudio/official_host__fe7ff48e.mp4',
  '/assets/aistudio/eslamusser_ssspin.io_1796471924_0bd57103.mp4',
  '/assets/aistudio/eslamusser_ssspin.io_1796456651_54ed48b0.mp4',
]);

export function getAllVaultFrames(): VaultAvatarFrameItem[] {
  const catalogItems: VaultAvatarFrameItem[] = AVATAR_FRAMES_CATALOG.filter(
    (c) => !BROKEN_VAULT_FRAME_IDS.has(c.id)
  ).map((c) => ({
    id: c.id,
    name: c.name,
    subtitle: c.sourceDescription,
    sourceGroup: 'vip-store',
    rarity: c.rarity,
    frameScale: 1,
    dpCenterX: 50,
    dpCenterY: 50,
    dpDiameterPct: 72,
    accentGradient: c.accentColor,
    borderColor: c.borderColor,
    badgeText: c.rarity,
    catalogFrame: c,
  }));

  const seenIds = new Set<string>([
    ...VAULT_VIDEO_FRAMES.map((i) => i.id),
    ...catalogItems.map((i) => i.id),
  ]);

  const extraBagFrames: VaultAvatarFrameItem[] = INITIAL_BAG_ITEMS.filter(
    (b) =>
      b.category === 'avatar-frame' &&
      !seenIds.has(b.id) &&
      !BROKEN_VAULT_FRAME_IDS.has(b.id) &&
      !(b.videoUrl && BROKEN_VAULT_MEDIA_URLS.has(b.videoUrl)) &&
      !(b.animationUrl && BROKEN_VAULT_MEDIA_URLS.has(b.animationUrl))
  ).map((b) => ({
    id: b.id,
    name: b.name,
    subtitle: b.description || 'Bag Avatar Frame',
    sourceGroup: 'vip-store',
    rarity: b.rarity,
    imageUrl: b.customIconUrl || b.previewImage,
    videoUrl: b.videoUrl,
    frameScale: b.frameScale ?? 1,
    dpCenterX: 50,
    dpCenterY: 50,
    dpDiameterPct: 72,
    accentGradient: b.accentColor,
    borderColor: 'border-amber-400/50',
    badgeText: b.rarity,
    catalogFrame: b,
  }));

  return [...VAULT_VIDEO_FRAMES, ...catalogItems, ...extraBagFrames];
}

export const STATIC_VAULT_ENTRY_EFFECTS: VaultEntryEffectItem[] = [
  {
    id: 'vault-entry-crimson-corvette',
    name: 'Crimson Corvette Supercar',
    subtitle: '1st Recharge & VIP • Sunset Highway Drift',
    description:
      'Red Corvette C8 supercar tearing across a sunlit mountain highway with roaring exhaust.',
    sourceGroup: 'vehicles',
    rarity: 'SVIP',
    icon: '',
    videoUrl: '/assets/aistudio/1st-recharge-entry_8sW6y6B1_f251da4e.mp4',
    maxDurationSec: 7,
    accentGradient: 'from-red-500 via-orange-500 to-amber-400',
    borderColor: 'border-red-500/75',
  },
  {
    id: 'vault-entry-blazing-fire-lion',
    name: 'Blazing Fire Lion',
    subtitle: 'Inferno Sovereign • Molten Ember Walk',
    description:
      'Fiery golden lion striding out of darkness trailing glowing flame sparks.',
    sourceGroup: 'phoenix',
    rarity: 'SVIP',
    icon: '',
    videoUrl: '/assets/aistudio/1xyliganka1-ssspinio-1797065824_KxIoUzpq_1a584118.mp4',
    maxDurationSec: 5,
    accentGradient: 'from-amber-400 via-orange-500 to-red-600',
    borderColor: 'border-amber-400/75',
  },
  {
    id: 'vault-entry-crimson-empress-lion',
    name: 'Crimson Empress & Fire Lion',
    subtitle: 'Royal Sovereign • Blazing Lion Guard',
    description:
      'Crowned crimson flame empress walking forward beside a roaring fire lion.',
    sourceGroup: 'royalty',
    rarity: 'SVIP',
    icon: '',
    videoUrl: '/assets/aistudio/amidarashop-ssspinio-1794327024_aXSWcxiN_1ff445c2.mp4',
    maxDurationSec: 6,
    accentGradient: 'from-red-500 via-amber-400 to-rose-600',
    borderColor: 'border-red-500/75',
  },
  {
    id: 'vault-entry-celestial-white-lion',
    name: 'Celestial White Lion',
    subtitle: 'Starlight Alpha • Luminous Gold Mane',
    description:
      'Radiant white celestial lion walking through shimmering golden stardust trails.',
    sourceGroup: 'royalty',
    rarity: 'Mythic',
    icon: '',
    videoUrl: '/assets/aistudio/bambioko69_ssspin.io_1797065769_e17aa443.mp4',
    maxDurationSec: 5,
    accentGradient: 'from-amber-200 via-white to-yellow-400',
    borderColor: 'border-amber-300/75',
  },
  {
    id: 'vault-entry-inferno-cheetah-hypercar',
    name: 'Inferno Cheetah Hypercar',
    subtitle: 'Apex Speed • Flame Cheetah & Bugatti',
    description:
      'Colossal blazing cheetah roaring atop a glowing hypercar shrouded in fire mist.',
    sourceGroup: 'vehicles',
    rarity: 'SVIP',
    icon: '',
    videoUrl: '/assets/aistudio/bf7b35e9b49e91723978dfa6e61e4a93-720w_qAha72Wb_0976a32f.mp4',
    maxDurationSec: 5,
    accentGradient: 'from-orange-500 via-amber-400 to-rose-600',
    borderColor: 'border-orange-500/75',
  },
  {
    id: 'vault-entry-pink-rose-helicopter',
    name: 'Pink Rose Helicopter',
    subtitle: 'Sky Glamour • Rose Petal Chopper',
    description:
      'Luxury pink helicopter soaring across pastel sunset clouds in a shower of red rose petals.',
    sourceGroup: 'vehicles',
    rarity: 'Legend',
    icon: '',
    videoUrl: '/assets/aistudio/fatovirtual-oficial-ssspinio-1797065630_qYHmRDZc_557647da.mp4',
    maxDurationSec: 12,
    accentGradient: 'from-pink-400 via-rose-400 to-amber-300',
    borderColor: 'border-pink-400/75',
  },
  {
    id: 'vault-entry-winged-golden-lion',
    name: 'Winged Golden Angel Lion',
    subtitle: 'Divine Royalty • Lightning Wing Sovereign',
    description:
      'Golden-armored white winged lion stepping over shimmering gold water with lightning strikes.',
    sourceGroup: 'royalty',
    rarity: 'SVIP',
    icon: '',
    videoUrl: '/assets/aistudio/melifernandez20-ssspinio-1797065707_60JXC5CL_09c1576e.mp4',
    maxDurationSec: 7,
    accentGradient: 'from-amber-300 via-yellow-400 to-amber-600',
    borderColor: 'border-amber-400/80',
  },
  {
    id: 'vault-entry-volcanic-inferno-lion',
    name: 'Volcanic Inferno Lion King',
    subtitle: 'Magma Overlord • Volcano Roar',
    description:
      'Armored volcanic flame lion striding over molten lava rivers before a thunderous roar.',
    sourceGroup: 'phoenix',
    rarity: 'SVIP',
    icon: '',
    videoUrl: '/assets/aistudio/whatsapp-video-2026-11-09-at-223800_2NFlyAM5_fecacd6b.mp4',
    maxDurationSec: 15,
    accentGradient: 'from-red-600 via-orange-500 to-amber-400',
    borderColor: 'border-red-500/80',
  },
  {
    id: 'vault-entry-neon-cyber-superbike',
    name: 'Neon Cyber Superbike',
    subtitle: 'Cyber Highway • Glowing Rim Drift',
    description:
      'Futuristic neon-rimmed cyber superbike blasting sparks down a midnight skyline freeway.',
    sourceGroup: 'vehicles',
    rarity: 'Mythic',
    icon: '',
    videoUrl: '/assets/aistudio/oxyjenmotion-ssspinio-1797067734_gddnJeT9__1__a2384fb6.mp4',
    maxDurationSec: 9,
    accentGradient: 'from-orange-400 via-amber-400 to-cyan-500',
    borderColor: 'border-orange-400/75',
  },
  {
    id: 'vault-entry-midnight-phantom-supercar',
    name: 'Midnight Phantom Supercar',
    subtitle: 'Night Storm • Neon Red Rim Hypercar',
    description:
      'Matte-black midnight hypercar with glowing crimson rims tearing down a rain-soaked cliff highway.',
    sourceGroup: 'vehicles',
    rarity: 'SVIP',
    icon: '',
    videoUrl: '/assets/aistudio/gothicmario_ssspin.io_1797067889_625f8e7e.mp4',
    maxDurationSec: 6,
    accentGradient: 'from-slate-700 via-rose-500 to-blue-600',
    borderColor: 'border-rose-500/75',
  },
  {
    id: 'vault-entry-blaze-rider-sportbike',
    name: 'Blaze Rider Sportbike',
    subtitle: 'Street Inferno • Fire-Wheel Chase',
    description:
      'Black leather rider speeding through rain-drenched city lights on a blazing flame-wheel sportbike.',
    sourceGroup: 'vehicles',
    rarity: 'Mythic',
    icon: '',
    videoUrl: '/assets/aistudio/StephenGrimesPhotography_ssspin.io_1797067839_1db14480.mp4',
    maxDurationSec: 8,
    accentGradient: 'from-amber-400 via-orange-500 to-slate-800',
    borderColor: 'border-orange-400/75',
  },
  {
    id: 'vault-entry-ghost-flame-superbike',
    name: 'Ghost Flame Superbike',
    subtitle: 'Hellfire Nitro • Blazing Ghost Rider',
    description:
      'Shadow rider igniting twin fire wheels and roaring flames across a pitch-black arena.',
    sourceGroup: 'phoenix',
    rarity: 'SVIP',
    icon: '',
    videoUrl: '/assets/aistudio/refaxpress16_ssspin.io_1797067808_97a05710.mp4',
    maxDurationSec: 6,
    accentGradient: 'from-orange-500 via-red-600 to-amber-400',
    borderColor: 'border-orange-500/80',
  },
];

export function getAllVaultEntries(): VaultEntryEffectItem[] {
  return STATIC_VAULT_ENTRY_EFFECTS;
}

export function getVaultEntryById(
  entryId?: string | null
): VaultEntryEffectItem | null {
  if (!entryId) return null;
  const clean = entryId.trim();
  if (!clean) return null;
  return getAllVaultEntries().find((e) => e.id === clean) || null;
}

export function getAnyVaultFrameById(
  frameId?: string | null
): VaultAvatarFrameItem | null {
  if (!frameId) return null;
  const clean = frameId.trim();
  if (!clean) return null;
  return getAllVaultFrames().find((f) => f.id === clean) || null;
}
