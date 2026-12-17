import React from 'react';
import { OfficialUserRole, UserRoleType } from '../../types';
import { normalizeOfficialRole } from '../../services/userService';

export interface RoleTagAssetConfig {
  role: OfficialUserRole;
  label: string;
  imageUrl: string;
}

export const ROLE_TAG_ASSETS: Record<OfficialUserRole, RoleTagAssetConfig> = {
  superadmin: {
    role: 'superadmin',
    label: 'Super Admin',
    imageUrl: '/assets/badges/tag-super-admin.png',
  },
  staff_mod: {
    role: 'staff_mod',
    label: 'Staff / Mod',
    imageUrl: '/assets/badges/tag-staff-mod.png',
  },
  agency_owner: {
    role: 'agency_owner',
    label: 'Agency Owner',
    imageUrl: '/assets/badges/tag-agency-owner.png',
  },
  official_host: {
    role: 'official_host',
    label: 'Official Host',
    imageUrl: '/assets/badges/tag-official-host.png',
  },
  host: {
    role: 'host',
    label: 'Host Partner',
    imageUrl: '/assets/badges/tag-host-partner.png',
  },
  official: {
    role: 'official',
    label: 'Official Partner',
    imageUrl: '/assets/badges/tag-official-partner.png',
  },
  user: {
    role: 'user',
    label: 'User',
    imageUrl: '/assets/badges/tag-regular-user.png',
  },
};

export const TOURNAMENT_TAG_IMAGE_URL = '/assets/badges/tag-tournament.png';

const SUPER_ADMIN_EMAIL = 'alimansuri7835@gmail.com';
const SUPER_ADMIN_ID = '78350001';

/**
 * Resolves any user's real-time role/email/uniqueId into the authoritative
 * OfficialUserRole used for live badge rendering across the platform.
 */
export function resolveOfficialRoleForTag(
  role?: UserRoleType | OfficialUserRole | string | null,
  email?: string | null,
  uniqueId?: string | null
): OfficialUserRole {
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanId = (uniqueId || '').trim();
  if (cleanEmail === SUPER_ADMIN_EMAIL || cleanId === SUPER_ADMIN_ID) {
    return 'superadmin';
  }
  return normalizeOfficialRole(role || undefined);
}

const ROLE_TAG_HEIGHT_MAP: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'h-[17px]',
  sm: 'h-[21px]',
  md: 'h-[24px]',
  lg: 'h-[30px]',
};

export const OfficialRoleTagBadge: React.FC<{
  role?: UserRoleType | OfficialUserRole | string | null;
  email?: string | null;
  uniqueId?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showRegularUser?: boolean;
  className?: string;
  onClick?: (e: React.MouseEvent) => void;
}> = React.memo(
  ({
    role,
    email,
    uniqueId,
    size = 'md',
    showRegularUser = true,
    className = '',
    onClick,
  }) => {
    const resolvedRole = resolveOfficialRoleForTag(role, email, uniqueId);
    if (!showRegularUser && resolvedRole === 'user') {
      return null;
    }

    const asset = ROLE_TAG_ASSETS[resolvedRole] || ROLE_TAG_ASSETS.user;
    const heightClass = ROLE_TAG_HEIGHT_MAP[size] || ROLE_TAG_HEIGHT_MAP.md;

    if (onClick) {
      return (
        <button
          type="button"
          onClick={onClick}
          title={asset.label}
          className={`inline-flex items-center justify-center shrink-0 select-none cursor-pointer active:scale-95 transition ${className}`}
        >
          <img
            src={asset.imageUrl}
            alt={asset.label}
            className={`${heightClass} w-auto object-contain drop-shadow-[0_1px_3px_rgba(15,23,42,0.22)]`}
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        </button>
      );
    }

    return (
      <span
        title={asset.label}
        className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
      >
        <img
          src={asset.imageUrl}
          alt={asset.label}
          className={`${heightClass} w-auto object-contain drop-shadow-[0_1px_3px_rgba(15,23,42,0.22)]`}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      </span>
    );
  }
);

export const TournamentTagBadge: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: (e: React.MouseEvent) => void;
}> = React.memo(({ size = 'md', className = '', onClick }) => {
  const heightClass = ROLE_TAG_HEIGHT_MAP[size] || ROLE_TAG_HEIGHT_MAP.md;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title="Chatzo Tournament"
        className={`inline-flex items-center justify-center shrink-0 select-none cursor-pointer active:scale-95 transition ${className}`}
      >
        <img
          src={TOURNAMENT_TAG_IMAGE_URL}
          alt="Tournament"
          className={`${heightClass} w-auto object-contain drop-shadow-[0_1px_4px_rgba(180,83,9,0.35)]`}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      </button>
    );
  }

  return (
    <span
      title="Chatzo Tournament"
      className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <img
        src={TOURNAMENT_TAG_IMAGE_URL}
        alt="Tournament"
        className={`${heightClass} w-auto object-contain drop-shadow-[0_1px_4px_rgba(180,83,9,0.35)]`}
        loading="lazy"
        decoding="async"
        draggable={false}
      />
    </span>
  );
});
