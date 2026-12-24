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

// All bundled vault avatar frames removed per user request
export const VAULT_VIDEO_FRAMES: VaultAvatarFrameItem[] = [];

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
  return [];
}

// All bundled entry effects removed per user request
export const STATIC_VAULT_ENTRY_EFFECTS: VaultEntryEffectItem[] = [];

export function getAllVaultEntries(): VaultEntryEffectItem[] {
  return [];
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
