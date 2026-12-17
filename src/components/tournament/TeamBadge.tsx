import React from 'react';
import { Shield } from 'lucide-react';

export interface TeamBadgeMeta {
  ordinal: string;
  label: string;
  shortLabel: string;
  tier:
    | 'champion'
    | 'runner-up'
    | 'bronze'
    | 'platinum'
    | 'master'
    | 'veteran'
    | 'challenger'
    | 'elite'
    | 'guardian'
    | 'warrior'
    | 'royal';
  imageUrl: string | null;
  bgClass: string;
  borderClass: string;
  textClass: string;
  iconColorClass: string;
  glowClass: string;
}

const RANK_BADGE_MAP: Record<number, TeamBadgeMeta> = {
  1: {
    ordinal: '1st',
    label: 'Champion',
    shortLabel: 'CHAMPION',
    tier: 'champion',
    imageUrl: '/assets/tournament-badges/rank-1.png',
    bgClass: 'bg-gradient-to-r from-[#2B1F06] via-[#3A2908] to-[#1E1403]',
    borderClass: 'border-[#F5C451]/85',
    textClass: 'text-[#FFE69A]',
    iconColorClass: 'text-[#F5C451]',
    glowClass: 'drop-shadow-[0_2px_10px_rgba(245,196,81,0.6)]',
  },
  2: {
    ordinal: '2nd',
    label: 'Runner-Up',
    shortLabel: 'RUNNER-UP',
    tier: 'runner-up',
    imageUrl: '/assets/tournament-badges/rank-2.png',
    bgClass: 'bg-gradient-to-r from-[#172544] via-[#1E325C] to-[#121D38]',
    borderClass: 'border-[#CBD5E1]/80',
    textClass: 'text-[#F1F5F9]',
    iconColorClass: 'text-[#E2E8F0]',
    glowClass: 'drop-shadow-[0_2px_10px_rgba(203,213,225,0.5)]',
  },
  3: {
    ordinal: '3rd',
    label: 'Bronze',
    shortLabel: 'BRONZE',
    tier: 'bronze',
    imageUrl: '/assets/tournament-badges/rank-3.png',
    bgClass: 'bg-gradient-to-r from-[#2D170B] via-[#3B1E0E] to-[#211007]',
    borderClass: 'border-[#E7A36C]/80',
    textClass: 'text-[#FFE4C4]',
    iconColorClass: 'text-[#E7A36C]',
    glowClass: 'drop-shadow-[0_2px_10px_rgba(231,163,108,0.5)]',
  },
  4: {
    ordinal: '4th',
    label: 'Platinum',
    shortLabel: 'PLATINUM',
    tier: 'platinum',
    imageUrl: '/assets/tournament-badges/rank-4.png',
    bgClass: 'bg-gradient-to-r from-[#13294B] via-[#1A3866] to-[#0E1E3A]',
    borderClass: 'border-[#93C5FD]/75',
    textClass: 'text-[#E0F2FE]',
    iconColorClass: 'text-[#7DD3FC]',
    glowClass: 'drop-shadow-[0_2px_10px_rgba(125,211,252,0.5)]',
  },
  5: {
    ordinal: '5th',
    label: 'Master',
    shortLabel: 'MASTER',
    tier: 'master',
    imageUrl: '/assets/tournament-badges/rank-5.png',
    bgClass: 'bg-gradient-to-r from-[#291E08] via-[#38280B] to-[#1A1305]',
    borderClass: 'border-[#F5C451]/75',
    textClass: 'text-[#FDE68A]',
    iconColorClass: 'text-[#F5C451]',
    glowClass: 'drop-shadow-[0_2px_10px_rgba(245,196,81,0.5)]',
  },
  6: {
    ordinal: '6th',
    label: 'Veteran',
    shortLabel: 'VETERAN',
    tier: 'veteran',
    imageUrl: '/assets/tournament-badges/rank-6.png',
    bgClass: 'bg-gradient-to-r from-[#1A243B] via-[#243250] to-[#131B2E]',
    borderClass: 'border-[#94A3B8]/75',
    textClass: 'text-[#E2E8F0]',
    iconColorClass: 'text-[#CBD5E1]',
    glowClass: 'drop-shadow-[0_2px_9px_rgba(148,163,184,0.45)]',
  },
  7: {
    ordinal: '7th',
    label: 'Challenger',
    shortLabel: 'CHALLENGER',
    tier: 'challenger',
    imageUrl: '/assets/tournament-badges/rank-7.png',
    bgClass: 'bg-gradient-to-r from-[#2B160B] via-[#3B1E0F] to-[#1F0F07]',
    borderClass: 'border-[#D97745]/75',
    textClass: 'text-[#FED7AA]',
    iconColorClass: 'text-[#FB923C]',
    glowClass: 'drop-shadow-[0_2px_9px_rgba(234,128,74,0.5)]',
  },
  8: {
    ordinal: '8th',
    label: 'Elite',
    shortLabel: 'ELITE',
    tier: 'elite',
    imageUrl: '/assets/tournament-badges/rank-8.png',
    bgClass: 'bg-gradient-to-r from-[#0B2922] via-[#103A30] to-[#081E19]',
    borderClass: 'border-[#34D399]/75',
    textClass: 'text-[#A7F3D0]',
    iconColorClass: 'text-[#34D399]',
    glowClass: 'drop-shadow-[0_2px_10px_rgba(52,211,153,0.5)]',
  },
  9: {
    ordinal: '9th',
    label: 'Guardian',
    shortLabel: 'GUARDIAN',
    tier: 'guardian',
    imageUrl: '/assets/tournament-badges/rank-9.png',
    bgClass: 'bg-gradient-to-r from-[#132752] via-[#1B356D] to-[#0D1B3B]',
    borderClass: 'border-[#60A5FA]/75',
    textClass: 'text-[#DBEAFE]',
    iconColorClass: 'text-[#60A5FA]',
    glowClass: 'drop-shadow-[0_2px_10px_rgba(96,165,250,0.5)]',
  },
  10: {
    ordinal: '10th',
    label: 'Warrior',
    shortLabel: 'WARRIOR',
    tier: 'warrior',
    imageUrl: '/assets/tournament-badges/rank-10.png',
    bgClass: 'bg-gradient-to-r from-[#24133D] via-[#321A54] to-[#180C2B]',
    borderClass: 'border-[#C084FC]/75',
    textClass: 'text-[#F3E8FF]',
    iconColorClass: 'text-[#C084FC]',
    glowClass: 'drop-shadow-[0_2px_10px_rgba(192,132,252,0.5)]',
  },
};

export function getTournamentRankBadgeUrl(rank: number): string | null {
  const normalized = Number.isFinite(rank) ? Math.floor(rank) : 0;
  return RANK_BADGE_MAP[normalized]?.imageUrl ?? null;
}

export function getTeamBadgeMeta(rank: number): TeamBadgeMeta {
  const normalized = Number.isFinite(rank) ? Math.floor(rank) : 0;
  if (RANK_BADGE_MAP[normalized]) {
    return RANK_BADGE_MAP[normalized];
  }
  return {
    ordinal: normalized > 0 ? `#${normalized}` : 'CLAN',
    label: 'Royal Clan',
    shortLabel: 'CLAN',
    tier: 'royal',
    imageUrl: null,
    bgClass: 'bg-gradient-to-r from-[#142654] to-[#0E1B3F]',
    borderClass: 'border-[#3B62B8]/55',
    textClass: 'text-[#BFD7FF]',
    iconColorClass: 'text-[#60A5FA]',
    glowClass: '',
  };
}

export const TeamBadge: React.FC<{
  rank: number;
  compact?: boolean;
  className?: string;
}> = React.memo(({ rank, compact = false, className = '' }) => {
  const meta = getTeamBadgeMeta(rank);

  if (meta.imageUrl) {
    if (compact) {
      return (
        <span
          title={`${meta.ordinal} • ${meta.label}`}
          className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
        >
          <img
            src={meta.imageUrl}
            alt={`${meta.ordinal} ${meta.label} Badge`}
            className={`w-11 h-11 object-contain ${meta.glowClass}`}
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        </span>
      );
    }

    return (
      <span
        title={`${meta.ordinal} • ${meta.label}`}
        className={`inline-flex items-center gap-2 pl-1 pr-2.5 py-0.5 rounded-xl border font-black uppercase tracking-wider shrink-0 shadow-sm select-none ${meta.bgClass} ${meta.borderClass} ${meta.textClass} ${className}`}
      >
        <img
          src={meta.imageUrl}
          alt={`${meta.ordinal} ${meta.label} Badge`}
          className={`w-10 h-10 object-contain shrink-0 ${meta.glowClass}`}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
        <span className="flex flex-col items-start leading-tight">
          <span className="text-[8.5px] opacity-80 font-extrabold tracking-widest">
            {meta.ordinal} RANK
          </span>
          <span className="text-[11px] font-black tracking-wider">{meta.label}</span>
        </span>
      </span>
    );
  }

  return (
    <span
      title={`${meta.ordinal} • ${meta.label}`}
      className={`inline-flex items-center gap-1 rounded-md border font-black uppercase tracking-wider shrink-0 shadow-xs ${
        compact ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[10px]'
      } ${meta.bgClass} ${meta.borderClass} ${meta.textClass} ${className}`}
    >
      <Shield className={`${compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} ${meta.iconColorClass} shrink-0`} />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
});

export const TeamCircularDP: React.FC<{
  logo?: string;
  name: string;
  sizeClass?: string;
  ringClass?: string;
}> = React.memo(({ logo, name, sizeClass = 'w-11 h-11', ringClass = 'border-[#F5C451]/70' }) => {
  const isImage =
    Boolean(logo) &&
    (logo!.startsWith('data:image/') ||
      logo!.startsWith('http://') ||
      logo!.startsWith('https://') ||
      logo!.startsWith('/'));

  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden border-2 ${ringClass} bg-gradient-to-br from-[#162B63] to-[#0A1433] flex items-center justify-center shrink-0 shadow-md`}
    >
      {isImage ? (
        <img
          src={logo}
          alt={name}
          className="w-full h-full object-cover"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
        />
      ) : (
        <span className="text-lg font-black text-[#F5C451] leading-none select-none">
          {logo && logo.length <= 4 ? logo : name.slice(0, 1).toUpperCase() || 'T'}
        </span>
      )}
    </div>
  );
});

export interface LiveUserTournamentTeamInfo {
  team: {
    id: string;
    name: string;
    logo?: string;
    ownerId?: string;
    teamRank?: number;
    totalTournamentPoints?: number;
    members?: Array<{ userId: string; teamRole?: string }>;
  };
  liveRank: number;
}

/**
 * Resolves a user's joined Chatzo Tournament team AND its real-time live rank
 * (dynamically ranked by totalTournamentPoints descending).
 */
export function resolveLiveUserTournamentTeam<
  T extends {
    id: string;
    name: string;
    logo?: string;
    ownerId?: string;
    teamRank?: number;
    totalTournamentPoints?: number;
    members?: Array<{ userId: string; teamRole?: string }>;
  }
>(
  tournamentTeams: T[] | undefined | null,
  targetUser: { id?: string; teamId?: string } | undefined | null
): { team: T; liveRank: number } | null {
  if (!targetUser?.id || !Array.isArray(tournamentTeams) || tournamentTeams.length === 0) {
    return null;
  }

  const ranked = [...tournamentTeams].sort((a, b) => {
    const ptsDiff = (b.totalTournamentPoints || 0) - (a.totalTournamentPoints || 0);
    if (ptsDiff !== 0) return ptsDiff;
    return (a.teamRank || 9999) - (b.teamRank || 9999);
  });

  const idx = ranked.findIndex(
    (t) =>
      (targetUser.teamId && t.id === targetUser.teamId) ||
      t.ownerId === targetUser.id ||
      t.members?.some((m) => m.userId === targetUser.id)
  );

  if (idx === -1) return null;
  return {
    team: ranked[idx],
    liveRank: idx + 1,
  };
}

export const TOURNAMENT_TEAM_TAG_BG_URL = '/assets/badges/tag-tournament-blank.png';

/**
 * Real-Time Chatzo Tournament Team Tag:
 * [ Golden Tournament Tag Frame with Team Name inside ] -> [ Real-Time Rank Badge ]
 */
export const TournamentTeamTagBadge: React.FC<{
  teamName: string;
  liveRank: number;
  size?: 'sm' | 'md' | 'lg';
  onClick?: (e: React.MouseEvent) => void;
  className?: string;
}> = React.memo(({ teamName, liveRank, size = 'md', onClick, className = '' }) => {
  const safeRank = Number.isFinite(liveRank) && liveRank > 0 ? Math.floor(liveRank) : 1;
  const meta = getTeamBadgeMeta(safeRank);

  const tagHeightClass =
    size === 'sm' ? 'h-[22px] w-[82px]' : size === 'lg' ? 'h-[30px] w-[112px]' : 'h-[26px] w-[96px]';
  const textSizeClass =
    size === 'sm' ? 'text-[9px]' : size === 'lg' ? 'text-[11.5px]' : 'text-[10px]';
  const emblemSizeClass =
    size === 'sm' ? 'w-6 h-6' : size === 'lg' ? 'w-9 h-9' : 'w-7 h-7';

  const Wrapper = onClick ? 'button' : 'span';

  return (
    <Wrapper
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      title={`${teamName} • Chatzo Tournament #${safeRank} (${meta.label})`}
      className={`inline-flex items-center ${size === 'sm' ? 'gap-1' : 'gap-1.5'} shrink-0 select-none ${
        onClick ? 'cursor-pointer active:scale-95 transition' : ''
      } ${className}`}
    >
      {/* 1. Official Ornate Tournament Tag with Real-Time Team Name Inside */}
      <span
        className={`relative inline-flex items-center justify-center shrink-0 ${tagHeightClass}`}
      >
        <img
          src={TOURNAMENT_TEAM_TAG_BG_URL}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none drop-shadow-[0_1px_4px_rgba(180,83,9,0.45)]"
          draggable={false}
        />
        <span
          className={`relative z-10 w-full pl-[29%] pr-[10%] text-center font-black uppercase tracking-wide text-[#FFFBEB] leading-none truncate drop-shadow-[0_1px_2px_rgba(88,24,0,0.95)] ${textSizeClass}`}
        >
          {teamName}
        </span>
      </span>

      {/* 2. Adjacent Real-Time Tournament Rank Emblem Badge directly after Tag */}
      <span
        className={`relative inline-flex items-center justify-center shrink-0 ${emblemSizeClass}`}
      >
        {meta.imageUrl ? (
          <img
            src={meta.imageUrl}
            alt={`Rank #${safeRank} ${meta.label}`}
            className={`w-full h-full object-contain ${meta.glowClass}`}
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        ) : (
          <span className="w-full h-full rounded-lg bg-gradient-to-b from-[#7c3f1d] via-[#b86d35] to-[#4a220d] border border-[#f5c451]/85 shadow-xs flex items-center justify-center text-[8.5px] font-black text-[#fef3c7] tabular-nums">
            #{safeRank}
          </span>
        )}
      </span>
    </Wrapper>
  );
});
