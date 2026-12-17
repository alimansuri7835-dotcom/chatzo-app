import { OfficialUserRole, User, UserRoleType } from '../types';

export type OfficialRoleFrameKeyType = 'white' | 'green' | 'black';

export interface OfficialRoleBannerOverlay {
  text: string;
  /** Center X (%) in native square video coordinates */
  centerX: number;
  /** Center Y (%) in native square video coordinates */
  centerY: number;
  /** Max text width (%) inside the banner plaque */
  maxWidthPct: number;
  /** Font size (% of canvas height) */
  fontSizePct: number;
  /** Text fill color (top -> bottom gradient stops) */
  textGradient: [string, string];
  /** Stroke color for crisp contrast */
  strokeColor: string;
  /** Shadow color for depth */
  shadowColor: string;
  /** Optional plaque cover to replace existing text inside the banner box */
  coverPlaque?: {
    leftPct: number;
    topPct: number;
    widthPct: number;
    heightPct: number;
    radiusPct: number;
    fillGradient: [string, string, string];
    borderColor?: string;
  };
}

export interface OfficialRoleFrameConfig {
  role: Exclude<OfficialUserRole, 'user'>;
  frameId: string;
  title: string;
  shortLabel: string;
  videoUrl: string;
  keyType: OfficialRoleFrameKeyType;
  /** Optional loop trim in seconds (e.g., Super Admin video switches demo bg colors after 7.2s) */
  loopEndSec?: number;
  /** Circular DP center X (%) inside the frame canvas */
  dpCenterX: number;
  /** Circular DP center Y (%) inside the frame canvas */
  dpCenterY: number;
  /** Circular DP diameter (%) relative to frame wrapper */
  dpDiameterPct: number;
  /** Scale adjustment for the animated video frame overlay */
  frameScale: number;
  accentGradient: string;
  borderColor: string;
  badgeTextColor: string;
  /** Role title rendered directly inside the frame's nameplate banner section */
  bannerOverlay?: OfficialRoleBannerOverlay;
}

export const OFFICIAL_ROLE_FRAMES: Record<
  Exclude<OfficialUserRole, 'user'>,
  OfficialRoleFrameConfig
> = {
  superadmin: {
    role: 'superadmin',
    frameId: 'frame-official-superadmin',
    title: 'Super Admin Royal Frame',
    shortLabel: 'Super Admin',
    videoUrl: '/assets/aistudio/super_admin_9a135bce.mp4',
    keyType: 'white',
    loopEndSec: 6.8,
    dpCenterX: 50,
    dpCenterY: 46.5,
    dpDiameterPct: 54,
    frameScale: 1.18,
    accentGradient: 'from-amber-500 via-orange-500 to-red-600',
    borderColor: 'border-amber-400/70',
    badgeTextColor: 'text-amber-300',
    // Native video already renders animated glowing "Super Admin" inside the red ribbon
  },
  staff_mod: {
    role: 'staff_mod',
    frameId: 'frame-official-staff-mod',
    title: 'Staff / Mod Ice & Fire Frame',
    shortLabel: 'Staff / Mod',
    videoUrl: '/assets/aistudio/staff_mod_2cf11c83.mp4',
    keyType: 'white',
    dpCenterX: 50,
    dpCenterY: 48.5,
    dpDiameterPct: 49,
    frameScale: 1.24,
    accentGradient: 'from-cyan-400 via-sky-500 to-orange-500',
    borderColor: 'border-cyan-400/70',
    badgeTextColor: 'text-cyan-300',
    bannerOverlay: {
      text: 'Staff / Mod',
      centerX: 50,
      centerY: 79.3,
      maxWidthPct: 37,
      fontSizePct: 5.4,
      textGradient: ['#fffbeb', '#fcd34d'],
      strokeColor: '#3b0509',
      shadowColor: 'rgba(0, 0, 0, 0.92)',
    },
  },
  agency_owner: {
    role: 'agency_owner',
    frameId: 'frame-official-agency-owner',
    title: 'Agency Owner Imperial Crown',
    shortLabel: 'Agency Owner',
    videoUrl: '/assets/aistudio/agency_owner_5451023b.mp4',
    keyType: 'green',
    dpCenterX: 50,
    dpCenterY: 46,
    dpDiameterPct: 52,
    frameScale: 1.2,
    accentGradient: 'from-fuchsia-500 via-amber-400 to-rose-500',
    borderColor: 'border-fuchsia-400/70',
    badgeTextColor: 'text-fuchsia-300',
    bannerOverlay: {
      text: 'Agency Owner',
      centerX: 50,
      centerY: 81.3,
      maxWidthPct: 42,
      fontSizePct: 5.1,
      textGradient: ['#5c0b0e', '#260305'],
      strokeColor: 'rgba(255, 247, 214, 0.78)',
      shadowColor: 'rgba(255, 241, 194, 0.55)',
    },
  },
  official_host: {
    role: 'official_host',
    frameId: 'frame-official-official-host',
    title: 'Official Host Golden Wings',
    shortLabel: 'Official Host',
    videoUrl: '/assets/aistudio/official_host__fe7ff48e.mp4',
    keyType: 'black',
    dpCenterX: 50,
    dpCenterY: 47,
    dpDiameterPct: 50,
    frameScale: 1.22,
    accentGradient: 'from-emerald-400 via-amber-400 to-yellow-500',
    borderColor: 'border-emerald-400/70',
    badgeTextColor: 'text-emerald-300',
    bannerOverlay: {
      text: 'Official Host',
      centerX: 50,
      centerY: 78.7,
      maxWidthPct: 31.5,
      fontSizePct: 4.9,
      textGradient: ['#fffbeb', '#fde047'],
      strokeColor: '#290305',
      shadowColor: 'rgba(0, 0, 0, 0.95)',
      coverPlaque: {
        leftPct: 32.6,
        topPct: 74.8,
        widthPct: 34.8,
        heightPct: 7.7,
        radiusPct: 1.3,
        fillGradient: ['#6b0f16', '#4c070c', '#320306'],
        borderColor: 'rgba(253, 224, 71, 0.35)',
      },
    },
  },
  host: {
    role: 'host',
    frameId: 'frame-official-official-host',
    title: 'Verified Host Golden Wings',
    shortLabel: 'Host',
    videoUrl: '/assets/aistudio/official_host__fe7ff48e.mp4',
    keyType: 'black',
    dpCenterX: 50,
    dpCenterY: 47,
    dpDiameterPct: 50,
    frameScale: 1.22,
    accentGradient: 'from-purple-500 via-fuchsia-500 to-amber-400',
    borderColor: 'border-purple-400/70',
    badgeTextColor: 'text-amber-300',
    bannerOverlay: {
      text: 'Chatzo Host',
      centerX: 50,
      centerY: 78.7,
      maxWidthPct: 31.5,
      fontSizePct: 4.9,
      textGradient: ['#fffbeb', '#fde047'],
      strokeColor: '#290305',
      shadowColor: 'rgba(0, 0, 0, 0.95)',
      coverPlaque: {
        leftPct: 32.6,
        topPct: 74.8,
        widthPct: 34.8,
        heightPct: 7.7,
        radiusPct: 1.3,
        fillGradient: ['#6b0f16', '#4c070c', '#320306'],
        borderColor: 'rgba(253, 224, 71, 0.35)',
      },
    },
  },
  official: {
    role: 'official',
    frameId: 'frame-official-agency-owner',
    title: 'Official Partner Imperial Crown',
    shortLabel: 'Official',
    videoUrl: '/assets/aistudio/agency_owner_5451023b.mp4',
    keyType: 'green',
    dpCenterX: 50,
    dpCenterY: 46,
    dpDiameterPct: 52,
    frameScale: 1.2,
    accentGradient: 'from-amber-400 via-yellow-500 to-purple-600',
    borderColor: 'border-amber-400/70',
    badgeTextColor: 'text-amber-300',
    bannerOverlay: {
      text: 'Official Partner',
      centerX: 50,
      centerY: 81.3,
      maxWidthPct: 42,
      fontSizePct: 5.1,
      textGradient: ['#5c0b0e', '#260305'],
      strokeColor: 'rgba(255, 247, 214, 0.78)',
      shadowColor: 'rgba(255, 241, 194, 0.55)',
    },
  },
};

export const OFFICIAL_ROLE_FRAME_LIST: OfficialRoleFrameConfig[] = [
  OFFICIAL_ROLE_FRAMES.superadmin,
  OFFICIAL_ROLE_FRAMES.staff_mod,
  OFFICIAL_ROLE_FRAMES.agency_owner,
  OFFICIAL_ROLE_FRAMES.official_host,
];

export const OFFICIAL_ROLE_FRAME_IDS = new Set(
  OFFICIAL_ROLE_FRAME_LIST.map((f) => f.frameId)
);

/**
 * Resolves an official role frame config from a role string or frame ID.
 */
export function resolveOfficialRoleFrame(params: {
  role?: UserRoleType | OfficialUserRole | string | null;
  frameId?: string | null;
  isSuperAdmin?: boolean;
}): OfficialRoleFrameConfig | null {
  const { role, frameId, isSuperAdmin } = params;
  const trimmedFrameId = typeof frameId === 'string' ? frameId.trim() : '';

  if (trimmedFrameId) {
    const byId = OFFICIAL_ROLE_FRAME_LIST.find((f) => f.frameId === trimmedFrameId);
    if (byId) return byId;
    // Respect explicit non-official frames (e.g., Admin Vault frames, Monthly Top, VIP/Bag frames)
    return null;
  }

  if (isSuperAdmin || role === 'superadmin' || role === 'chatzo_official_admin') {
    return OFFICIAL_ROLE_FRAMES.superadmin;
  }
  if (role === 'staff_mod' || role === 'admin') {
    return OFFICIAL_ROLE_FRAMES.staff_mod;
  }
  if (role === 'agency_owner') {
    return OFFICIAL_ROLE_FRAMES.agency_owner;
  }
  if (role === 'official_host') {
    return OFFICIAL_ROLE_FRAMES.official_host;
  }
  if (role === 'host') {
    return OFFICIAL_ROLE_FRAMES.host;
  }
  if (role === 'official') {
    return OFFICIAL_ROLE_FRAMES.official;
  }

  return null;
}

/**
 * Resolves official role frame config directly from a User object.
 */
export function getUserOfficialRoleFrame(
  u?: Partial<User> | null
): OfficialRoleFrameConfig | null {
  if (!u) return null;
  const isSuper =
    u.role === 'superadmin' ||
    u.role === 'chatzo_official_admin' ||
    u.email?.toLowerCase().trim() === 'alimansuri7835@gmail.com' ||
    u.uniqueId === '78350001';

  return resolveOfficialRoleFrame({
    role: u.role,
    frameId: u.activeAvatarFrame || u.avatarFrame,
    isSuperAdmin: isSuper,
  });
}

/**
 * Returns the assigned frameId for an OfficialUserRole (or undefined for regular 'user').
 */
export function getOfficialFrameIdForRole(role: OfficialUserRole): string | undefined {
  if (role === 'user') return undefined;
  return OFFICIAL_ROLE_FRAMES[role]?.frameId;
}

/* ━━━━━━━━━━━━━━━━━━━━ OFFICIAL ROOM ENTRY VIDEO EFFECTS ━━━━━━━━━━━━━━━━━━━━ */

export const MASTER_ID_LION_ENTRY_ID = 'entry-official-master-lion';
export const OFFICIAL_ROLE_EAGLE_ENTRY_ID = 'entry-official-role-eagle';

export const MASTER_ID_LION_VIDEO_URL =
  '/assets/aistudio/WhatsApp_Video_2026-11-09_at_22.38.00_1f0969f2.mp4';

export const OFFICIAL_ROLE_EAGLE_VIDEO_URL =
  '/assets/aistudio/WhatsApp_Video_2026-11-09_at_22.38.00__1__8776eb4b.mp4';

export const OFFICIAL_ENTRY_EFFECT_IDS = new Set<string>([
  MASTER_ID_LION_ENTRY_ID,
  OFFICIAL_ROLE_EAGLE_ENTRY_ID,
]);

export interface OfficialEntryEffectConfig {
  id: string;
  title: string;
  subtitle: string;
  videoUrl: string;
  /** Playback cutoff in seconds (trims Eagle video cleanly at 14.5s before trailing ad) */
  maxDurationSec: number;
  icon: string;
}

/**
 * Resolves the exclusive animated video room entry effect for:
 * - Master ID `78350001` -> Inferno Fire Lion Entry
 * - Master Admin Console roles (`staff_mod`, `agency_owner`, `official_host`) -> Fire Eagle Entry
 */
export function resolveOfficialEntryEffect(
  u?: Partial<User> | null
): OfficialEntryEffectConfig | null {
  if (!u) return null;

  const uniqueId = String(u.uniqueId || '').trim();
  const email = String(u.email || '').toLowerCase().trim();
  const activeEntry = String(u.activeEntryEffect || u.entranceEffect || '').trim();
  const role = u.role;

  // Respect explicitly equipped non-official entry effects (e.g., Vault / Store / Luxury MP4 entries)
  if (
    activeEntry &&
    activeEntry !== MASTER_ID_LION_ENTRY_ID &&
    activeEntry !== OFFICIAL_ROLE_EAGLE_ENTRY_ID
  ) {
    return null;
  }

  // 1. Exclusive Master ID 78350001 -> Inferno Fire Lion Entry
  if (
    activeEntry === MASTER_ID_LION_ENTRY_ID ||
    (!activeEntry && (uniqueId === '78350001' || email === 'alimansuri7835@gmail.com'))
  ) {
    return {
      id: MASTER_ID_LION_ENTRY_ID,
      title: 'Inferno Fire Lion Entry',
      subtitle: 'Super Admin • ID 78350001',
      videoUrl: MASTER_ID_LION_VIDEO_URL,
      maxDurationSec: 5,
      icon: '🦁',
    };
  }

  // 2. Master Admin Console roles: Staff / Mod, Agency Owner, Official Host, Host, Official -> Fire Eagle Entry
  if (
    activeEntry === OFFICIAL_ROLE_EAGLE_ENTRY_ID ||
    role === 'staff_mod' ||
    role === 'admin' ||
    role === 'agency_owner' ||
    role === 'official_host' ||
    role === 'host' ||
    role === 'official'
  ) {
    const roleSubtitle =
      role === 'agency_owner'
        ? 'Agency Owner • Entered the Room'
        : role === 'official_host'
        ? 'Official Host • Entered the Room'
        : role === 'host'
        ? 'Verified Host • Entered the Room'
        : role === 'official'
        ? 'Official Partner • Entered the Room'
        : role === 'staff_mod' || role === 'admin'
        ? 'Staff / Mod • Entered the Room'
        : 'Official Royal Entry';

    return {
      id: OFFICIAL_ROLE_EAGLE_ENTRY_ID,
      title: 'Fire Eagle Royal Entry',
      subtitle: roleSubtitle,
      videoUrl: OFFICIAL_ROLE_EAGLE_VIDEO_URL,
      maxDurationSec: 5,
      icon: '🦅',
    };
  }

  return null;
}

/**
 * Returns the assigned official entry effect ID when saving a role in Master Admin Console.
 */
export function getOfficialEntryIdForRole(
  role: OfficialUserRole,
  uniqueId?: string,
  email?: string
): string | undefined {
  if (
    String(uniqueId || '').trim() === '78350001' ||
    String(email || '').toLowerCase().trim() === 'alimansuri7835@gmail.com'
  ) {
    return MASTER_ID_LION_ENTRY_ID;
  }
  if (
    role === 'staff_mod' ||
    role === 'agency_owner' ||
    role === 'official_host' ||
    role === 'host' ||
    role === 'official'
  ) {
    return OFFICIAL_ROLE_EAGLE_ENTRY_ID;
  }
  return undefined;
}

