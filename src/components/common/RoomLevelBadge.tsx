import React, { useState } from 'react';
import { getRoomLevelConfig, RoomLevelConfig } from '../../config/roomLevels';
import { getOfficialRoomBadgeImageUrl } from '../../config/roomCardThemes';

interface RoomLevelEmblemProps {
  level?: number;
  size?: number;
  showLabel?: boolean;
  className?: string;
}

/**
 * Official Chatzo Room Level Crest Emblem (LV.0 starter + exact LV.1–LV.20 3D transparent crests).
 * Automatically reflects the room's live level across Home room cards, Room headers, and modals.
 */
export const RoomLevelEmblem: React.FC<RoomLevelEmblemProps> = ({
  level = 0,
  size = 24,
  showLabel = false,
  className = '',
}) => {
  const cfg = getRoomLevelConfig(level);
  const officialImgUrl = getOfficialRoomBadgeImageUrl(cfg.level);
  const [imgFailed, setImgFailed] = useState(false);

  if (officialImgUrl && !imgFailed) {
    return (
      <img
        src={officialImgUrl}
        alt={`LV.${cfg.level} ${cfg.name}`}
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`shrink-0 object-contain select-none pointer-events-none drop-shadow-[0_3px_8px_rgba(15,23,42,0.35)] ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  const uid = `rl-emblem-${cfg.level}-${size}-${showLabel ? 'lbl' : 'ico'}`;
  const isHighMythic = cfg.level >= 17;
  const isDiamond = cfg.level >= 13 && cfg.level <= 16;
  const isGold = cfg.level >= 9 && cfg.level <= 12;
  const isSilver = cfg.level >= 6 && cfg.level <= 8;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 drop-shadow-xs ${className}`}
      aria-label={`Level ${cfg.level} ${cfg.name} Emblem`}
    >
      <defs>
        <linearGradient id={`${uid}-metal`} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={cfg.emblemSecondary} />
          <stop offset="50%" stopColor={cfg.emblemPrimary} />
          <stop offset="100%" stopColor={cfg.emblemSecondary} />
        </linearGradient>
        <linearGradient id={`${uid}-wing`} x1="4" y1="16" x2="60" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={cfg.emblemSecondary} />
          <stop offset="55%" stopColor={cfg.emblemWing} />
          <stop offset="100%" stopColor={cfg.emblemPrimary} />
        </linearGradient>
        <radialGradient id={`${uid}-core`} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor={cfg.emblemSecondary} stopOpacity="0.96" />
          <stop offset="58%" stopColor={cfg.emblemPrimary} stopOpacity="0.96" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.92" />
        </radialGradient>
        {cfg.level === 20 && (
          <linearGradient id={`${uid}-prism`} x1="16" y1="16" x2="48" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="35%" stopColor="#F472B6" />
            <stop offset="70%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#FDE047" />
          </linearGradient>
        )}
      </defs>

      {/* Halo Ring for LV.16, LV.18, LV.20 */}
      {cfg.hasHalo && (
        <ellipse
          cx="32"
          cy="10"
          rx={cfg.level === 18 ? '18' : '13'}
          ry="3.6"
          stroke="#FEF08A"
          strokeWidth="2.2"
          fill="none"
          opacity="0.95"
        />
      )}

      {/* Solar Starburst Aura for LV.18 */}
      {cfg.level === 18 && (
        <g opacity="0.88">
          <circle cx="32" cy="34" r="23" stroke="#FDE047" strokeWidth="1.6" strokeDasharray="4 3" />
          <polygon
            points="32,8 35,20 47,20 38,28 42,40 32,33 22,40 26,28 17,20 29,20"
            fill="#FEF08A"
            opacity="0.25"
          />
          <polygon points="32,4 34.5,14 29.5,14" fill="#FEF08A" />
          <polygon points="32,62 34.5,52 29.5,52" fill="#FEF08A" />
          <polygon points="4,34 14,31.5 14,36.5" fill="#FEF08A" />
          <polygon points="60,34 50,31.5 50,36.5" fill="#FEF08A" />
        </g>
      )}

      {/* Wings Silhouette (every level >= 1 except LV.11 star & LV.18 halo) */}
      {cfg.level >= 1 && cfg.level !== 11 && cfg.level !== 18 && (
        <g>
          {/* Left Wing */}
          <path
            d={
              cfg.hasFlameWings
                ? 'M18 36C8 35 3 24 6 14C10 19 14 20 18 22C11 26 12 31 19 32L18 36ZM17 44C9 45 5 39 7 31C11 35 15 36 20 38L17 44Z'
                : isDiamond || isGold || isHighMythic
                ? 'M19 22L4 14L8 24L5 28L12 33L8 39L19 42L21 26Z'
                : isSilver
                ? 'M18 22L6 17L10 26L7 32L14 38L19 41Z'
                : 'M18 24C10 22 6 19 5 16C5 23 9 28 15 30C10 31 8 34 10 38C14 39 17 38 19 36Z'
            }
            fill={`url(#${uid}-wing)`}
            stroke={cfg.emblemSecondary}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Right Wing */}
          <path
            d={
              cfg.hasFlameWings
                ? 'M46 36C56 35 61 24 58 14C54 19 50 20 46 22C53 26 52 31 45 32L46 36ZM47 44C55 45 59 39 57 31C53 35 49 36 44 38L47 44Z'
                : isDiamond || isGold || isHighMythic
                ? 'M45 22L60 14L56 24L59 28L52 33L56 39L45 42L43 26Z'
                : isSilver
                ? 'M46 22L58 17L54 26L57 32L50 38L45 41Z'
                : 'M46 24C54 22 58 19 59 16C59 23 55 28 49 30C54 31 56 34 54 38C50 39 47 38 45 36Z'
            }
            fill={`url(#${uid}-wing)`}
            stroke={cfg.emblemSecondary}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Crown on Top for LV.10, LV.12, LV.15, LV.17, LV.18, LV.19, LV.20 */}
      {cfg.hasCrown && (
        <path
          d="M21 19L23 10L28 15L32 8L36 15L41 10L43 19H21Z"
          fill="#FACC15"
          stroke="#FEF9C3"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}

      {/* Main Crest Body Shape */}
      {cfg.emblemShape === 'star' ? (
        <polygon
          points="32,8 39,23 55,25 43,36 46,53 32,45 18,53 21,36 9,25 25,23"
          fill={`url(#${uid}-core)`}
          stroke={`url(#${uid}-metal)`}
          strokeWidth="3"
          strokeLinejoin="round"
        />
      ) : cfg.emblemShape === 'hex' ? (
        <polygon
          points="32,14 48,23 48,41 32,53 16,41 16,23"
          fill={`url(#${uid}-core)`}
          stroke={`url(#${uid}-metal)`}
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      ) : cfg.emblemShape === 'diamond' ? (
        <polygon
          points="32,15 50,27 32,54 14,27"
          fill={cfg.level === 20 ? `url(#${uid}-prism)` : `url(#${uid}-core)`}
          stroke={`url(#${uid}-metal)`}
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      ) : cfg.emblemShape === 'shield' ? (
        <path
          d="M16 17L32 13L48 17V34C48 44 32 53 32 53C32 53 16 44 16 34V17Z"
          fill={`url(#${uid}-core)`}
          stroke={`url(#${uid}-metal)`}
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      ) : (
        <circle
          cx="32"
          cy="32"
          r="18"
          fill={`url(#${uid}-core)`}
          stroke={`url(#${uid}-metal)`}
          strokeWidth="3.4"
        />
      )}

      {/* Inner Filigree Ring */}
      {cfg.emblemShape === 'circle' ? (
        <circle
          cx="32"
          cy="32"
          r="14"
          stroke={cfg.emblemSecondary}
          strokeWidth="1.2"
          opacity="0.72"
        />
      ) : cfg.emblemShape === 'shield' ? (
        <path
          d="M20 20L32 17L44 20V33C44 40.5 32 48 32 48C32 48 20 40.5 20 33V20Z"
          stroke={cfg.emblemSecondary}
          strokeWidth="1.2"
          opacity="0.65"
        />
      ) : null}

      {/* Center Content: either LV.X label (for gallery/large badges) or crisp inner sigil */}
      {showLabel ? (
        <text
          x="32"
          y={cfg.emblemShape === 'diamond' ? '34' : '36'}
          textAnchor="middle"
          fill="#FFFFFF"
          stroke="#0F172A"
          strokeWidth="2.4"
          paintOrder="stroke"
          fontSize={cfg.level >= 10 ? '11.5' : '12.5'}
          fontWeight="900"
          fontFamily="system-ui, -apple-system, sans-serif"
          letterSpacing="-0.4"
        >
          {cfg.level === 0 ? 'LV.0' : `LV.${cfg.level}`}
        </text>
      ) : (
        <text
          x="32"
          y={cfg.emblemShape === 'diamond' ? '34' : '36'}
          textAnchor="middle"
          fill="#FFFFFF"
          stroke="#0F172A"
          strokeWidth="2.6"
          paintOrder="stroke"
          fontSize={cfg.level >= 10 ? '13.5' : '15'}
          fontWeight="900"
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          {cfg.level}
        </text>
      )}

      {/* Top Star / Gem accent when not crowned */}
      {!cfg.hasCrown && (
        <polygon
          points="32,10 34,14.2 38.5,14.8 35.2,17.8 36,22 32,19.8 28,22 28.8,17.8 25.5,14.8 30,14.2"
          fill={cfg.emblemSecondary}
          transform="translate(0, -1) scale(0.75) translate(10.5, 4)"
        />
      )}

      {/* Bottom Faceted Gem (Signature of the official LV.1–LV.20 Reference Badges) */}
      <polygon
        points="32,46 37.5,51.5 32,57.5 26.5,51.5"
        fill={cfg.emblemGem}
        stroke="#FFFFFF"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <polygon
        points="32,48 35,51.5 32,54.5 29,51.5"
        fill="#FFFFFF"
        opacity="0.45"
      />
    </svg>
  );
};

interface RoomLevelBadgeProps {
  level?: number;
  showName?: boolean;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

/**
 * Metallic & gemmed "Lvl X" badge pill anchored below the room avatar or displayed on room cards.
 */
export const RoomLevelBadge: React.FC<RoomLevelBadgeProps> = ({
  level = 0,
  showName = false,
  size = 'sm',
  className = '',
}) => {
  const cfg = getRoomLevelConfig(level);
  const iconSize = size === 'xs' ? 17 : size === 'md' ? 26 : 21;

  return (
    <div
      className={`inline-flex items-center space-x-1 rounded-full border shadow-sm whitespace-nowrap shrink-0 tabular-nums ${
        size === 'xs'
          ? 'px-1.5 py-0.5 text-[9px]'
          : size === 'md'
          ? 'px-2.5 py-0.5 text-[11px]'
          : 'px-2 py-0.5 text-[10px]'
      } font-black ${className}`}
      style={{
        background: cfg.badgeGradient,
        color: cfg.badgeTextColor,
        borderColor: cfg.badgeBorderColor,
      }}
      title={`Room Level ${cfg.level}: ${cfg.name} (${cfg.seatCapacity} Mic Seats)`}
    >
      <RoomLevelEmblem level={cfg.level} size={iconSize} className="-ml-0.5" />
      <span>Lvl {cfg.level}</span>
      {showName && (
        <span className="opacity-95 font-extrabold">· {cfg.name}</span>
      )}
    </div>
  );
};

/**
 * Ornate SVG border corners and subtle thematic background watermark motif for Room Level cards.
 */
export const RoomLevelCardArtwork: React.FC<{ config: RoomLevelConfig }> = ({ config }) => {
  const { ornamentColor, ornamentAccent, motif, isDarkSurface } = config;
  const watermarkOpacity = isDarkSurface ? 0.16 : 0.14;
  const borderOpacity = isDarkSurface ? 0.72 : 0.58;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl" aria-hidden="true">
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 400 120"
        preserveAspectRatio="none"
        fill="none"
        style={{ opacity: watermarkOpacity }}
      >
        {(motif === 'celestial-cosmos' || motif === 'amethyst-stars') && (
          <g stroke={ornamentColor} fill={ornamentAccent}>
            <path d="M110 28L142 46L172 24L210 52L245 30L280 58" strokeWidth="1" strokeDasharray="2 2" fill="none" />
            <circle cx="110" cy="28" r="2.2" />
            <circle cx="142" cy="46" r="1.8" />
            <circle cx="172" cy="24" r="2.5" />
            <circle cx="210" cy="52" r="2" />
            <circle cx="245" cy="30" r="2.4" />
            <circle cx="280" cy="58" r="1.8" />
            <circle cx="315" cy="25" r="1.6" />
            <circle cx="160" cy="86" r="1.8" />
            <circle cx="255" cy="92" r="2.1" />
          </g>
        )}

        {(motif === 'royal-damask' || motif === 'emerald-royal' || motif === 'gilded-filigree') && (
          <g stroke={ornamentColor} strokeWidth="1.2" fill="none">
            <path d="M150 60C170 20 200 20 220 60C200 100 170 100 150 60Z" />
            <path d="M220 60C240 20 270 20 290 60C270 100 240 100 220 60Z" />
            <circle cx="185" cy="60" r="14" />
            <circle cx="255" cy="60" r="14" />
            <path d="M120 16H310M120 104H310" strokeDasharray="6 4" />
          </g>
        )}

        {(motif === 'diamond-dragon' || motif === 'titan-storm') && (
          <g stroke={ornamentColor} strokeWidth="1.2" fill={ornamentAccent} fillOpacity="0.22">
            <polygon points="180,15 215,45 190,85 155,55" />
            <polygon points="225,20 265,55 240,100 198,65" />
            <polygon points="270,10 305,40 285,80 252,48" />
          </g>
        )}

        {(motif === 'woodland-vines' || motif === 'bronze-wings' || motif === 'eternal-aura') && (
          <g stroke={ornamentColor} strokeWidth="1.3" fill="none">
            <path d="M115 95C150 75 180 35 235 45C275 52 295 25 320 20" />
            <path d="M165 65C175 48 192 48 195 62C182 68 172 68 165 65Z" fill={ornamentAccent} fillOpacity="0.25" />
            <path d="M245 48C258 32 275 34 276 48C264 54 252 54 245 48Z" fill={ornamentAccent} fillOpacity="0.25" />
          </g>
        )}

        {(motif === 'starter-lounge' || motif === 'iron-rivets' || motif === 'onyx-geometric') && (
          <g stroke={ornamentColor} strokeWidth="1.2" fill="none">
            <polygon points="160,20 190,20 205,45 190,70 160,70 145,45" />
            <polygon points="205,45 235,45 250,70 235,95 205,95 190,70" />
            <polygon points="250,20 280,20 295,45 280,70 250,70 235,45" />
          </g>
        )}

        {(motif === 'copper-scales' || motif === 'sapphire-waves' || motif === 'ruby-flame') && (
          <g stroke={ornamentColor} strokeWidth="1.2" fill="none">
            <path d="M120 35C145 15 170 55 195 35C220 15 245 55 270 35C295 15 315 45 335 30" />
            <path d="M120 75C145 55 170 95 195 75C220 55 245 95 270 75C295 55 315 85 335 70" />
          </g>
        )}
      </svg>

      <div
        className="absolute inset-[3px] rounded-[13px] border"
        style={{
          borderColor: ornamentColor,
          opacity: borderOpacity * 0.55,
        }}
      />

      {[
        'top-0.5 left-0.5',
        'top-0.5 right-0.5 -scale-x-100',
        'bottom-0.5 left-0.5 -scale-y-100',
        'bottom-0.5 right-0.5 -scale-x-100 -scale-y-100',
      ].map((posClass, idx) => (
        <svg
          key={idx}
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          className={`absolute ${posClass}`}
          style={{ opacity: borderOpacity }}
        >
          <path
            d="M3 14V5C3 3.9 3.9 3 5 3H14"
            stroke={ornamentColor}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M6 10C6 7.5 7.5 6 10 6"
            stroke={ornamentAccent}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="5.5" cy="5.5" r="1.4" fill={ornamentAccent} />
        </svg>
      ))}
    </div>
  );
};
