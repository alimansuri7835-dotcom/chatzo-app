import React from 'react';

export type SheepSide = 'white' | 'black';
export type SheepTier = 1 | 2 | 3 | 4 | 5;

export interface SheepTierSpec {
  tier: SheepTier;
  name: string;
  weightKg: number;
  energyCost: number;
  hayForkLabel: string;
  damageHp: number;
  speed: number;
  spawnWeight: number;
  sizePx: number;
}

export const SHEEP_TIER_SPECS: Record<SheepTier, SheepTierSpec> = {
  1: {
    tier: 1,
    name: 'Mini Lamb',
    weightKg: 10,
    energyCost: 7,
    hayForkLabel: '-7',
    damageHp: 10,
    speed: 14.5,
    spawnWeight: 7,
    sizePx: 34,
  },
  2: {
    tier: 2,
    name: 'Small Horned Sheep',
    weightKg: 20,
    energyCost: 5,
    hayForkLabel: '-5',
    damageHp: 12,
    speed: 13.0,
    spawnWeight: 5,
    sizePx: 40,
  },
  3: {
    tier: 3,
    name: 'Curly-Horn Sheep',
    weightKg: 40,
    energyCost: 3,
    hayForkLabel: '-3',
    damageHp: 16,
    speed: 11.4,
    spawnWeight: 3,
    sizePx: 46,
  },
  4: {
    tier: 4,
    name: 'Headband Ram',
    weightKg: 60,
    energyCost: 2,
    hayForkLabel: '-2',
    damageHp: 20,
    speed: 10.0,
    spawnWeight: 2,
    sizePx: 50,
  },
  5: {
    tier: 5,
    name: 'Giant Boss Ram',
    weightKg: 80,
    energyCost: 1,
    hayForkLabel: '-1',
    damageHp: 25,
    speed: 8.6,
    spawnWeight: 1,
    sizePx: 56,
  },
};

export const SHEEP_TIERS_LIST: SheepTierSpec[] = [
  SHEEP_TIER_SPECS[1],
  SHEEP_TIER_SPECS[2],
  SHEEP_TIER_SPECS[3],
  SHEEP_TIER_SPECS[4],
  SHEEP_TIER_SPECS[5],
];

export const SHEEP_REACTION_EMOJIS = ['😜', '😍', '😭', '😡', '😥', '😁'] as const;
export type SheepReactionEmoji = (typeof SHEEP_REACTION_EMOJIS)[number];

/**
 * Crisp lightweight 2D cartoon sheep sprites matching the 5 tiers for both
 * White (Player) and Black (Opponent) teams.
 */
export const SheepSprite: React.FC<{
  side: SheepSide;
  tier: SheepTier;
  size?: number;
  className?: string;
  direction?: 'up' | 'down';
}> = ({ side, tier, size, className = '', direction }) => {
  const px = size ?? SHEEP_TIER_SPECS[tier].sizePx;
  const isWhite = side === 'white';
  const woolFill = isWhite ? '#FFFFFF' : '#3B363C';
  const woolShade = isWhite ? '#E5E7EB' : '#252126';
  const woolStroke = isWhite ? '#9CA3AF' : '#181519';
  const faceFill = isWhite ? '#FBD3B6' : '#F3C1A0';
  const hornFill = tier === 5 ? '#FBBF24' : tier === 4 ? '#FDE047' : '#D98A3C';
  const hornStroke = '#78350F';
  const bandColor = isWhite ? '#38BDF8' : '#E11D48';

  const eyeY = direction === 'up' ? 35 : 41;

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 80 80"
      className={`select-none overflow-visible ${className}`}
      aria-label={`${isWhite ? 'White' : 'Black'} ${SHEEP_TIER_SPECS[tier].name}`}
    >
      {/* Ground drop shadow */}
      <ellipse cx="40" cy="70" rx={18 + tier * 2.2} ry="5.5" fill="rgba(0,0,0,0.22)" />

      {/* Hooves */}
      <rect x="24" y="57" width="7" height="12" rx="3.2" fill="#451A03" />
      <rect x="49" y="57" width="7" height="12" rx="3.2" fill="#451A03" />
      {tier >= 3 && (
        <>
          <rect x="32" y="60" width="6" height="10" rx="3" fill="#291205" />
          <rect x="42" y="60" width="6" height="10" rx="3" fill="#291205" />
        </>
      )}

      {/* Main Fluffy Body */}
      <g>
        <circle cx="24" cy="40" r={12 + tier * 0.7} fill={woolShade} />
        <circle cx="56" cy="40" r={12 + tier * 0.7} fill={woolShade} />
        <circle cx="40" cy="46" r={18 + tier * 1.1} fill={woolShade} stroke={woolStroke} strokeWidth="2" />
        <circle cx="26" cy="36" r={11 + tier * 0.6} fill={woolFill} />
        <circle cx="54" cy="36" r={11 + tier * 0.6} fill={woolFill} />
        <circle cx="40" cy="30" r={14 + tier * 0.8} fill={woolFill} />
        <circle cx="40" cy="42" r={16 + tier * 0.9} fill={woolFill} />
      </g>

      {/* Tier Horns (drawn behind/around head) */}
      {tier === 2 && (
        <g stroke={hornStroke} strokeWidth="1.8" strokeLinejoin="round">
          <path d="M24 27 Q16 18 20 12 Q25 18 29 24 Z" fill={hornFill} />
          <path d="M56 27 Q64 18 60 12 Q55 18 51 24 Z" fill={hornFill} />
        </g>
      )}

      {tier === 3 && (
        <g stroke={hornStroke} strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M25 25 C12 18, 12 36, 22 36" stroke={hornStroke} strokeWidth="7" />
          <path d="M25 25 C12 18, 12 36, 22 36" stroke={hornFill} strokeWidth="4" />
          <path d="M55 25 C68 18, 68 36, 58 36" stroke={hornStroke} strokeWidth="7" />
          <path d="M55 25 C68 18, 68 36, 58 36" stroke={hornFill} strokeWidth="4" />
        </g>
      )}

      {tier === 4 && (
        <g stroke={hornStroke} strokeWidth="1.8" strokeLinecap="round">
          <path d="M24 23 C12 13, 10 26, 19 32" fill="none" stroke={hornStroke} strokeWidth="8" />
          <path d="M24 23 C12 13, 10 26, 19 32" fill="none" stroke={hornFill} strokeWidth="5" />
          <path d="M56 23 C68 13, 70 26, 61 32" fill="none" stroke={hornStroke} strokeWidth="8" />
          <path d="M56 23 C68 13, 70 26, 61 32" fill="none" stroke={hornFill} strokeWidth="5" />
        </g>
      )}

      {tier === 5 && (
        <g strokeLinecap="round">
          {/* Massive sweeping gold boss horns */}
          <path d="M25 22 C8 8, 4 30, 17 39 C22 41, 24 35, 20 31" fill="none" stroke="#78350F" strokeWidth="10.5" />
          <path d="M25 22 C8 8, 4 30, 17 39 C22 41, 24 35, 20 31" fill="none" stroke="#FBBF24" strokeWidth="7" />
          <path d="M55 22 C72 8, 76 30, 63 39 C58 41, 56 35, 60 31" fill="none" stroke="#78350F" strokeWidth="10.5" />
          <path d="M55 22 C72 8, 76 30, 63 39 C58 41, 56 35, 60 31" fill="none" stroke="#FBBF24" strokeWidth="7" />
          {/* Horn ridges */}
          <path d="M16 17 L19 23 M11 24 L16 27" stroke="#92400E" strokeWidth="1.6" />
          <path d="M64 17 L61 23 M69 24 L64 27" stroke="#92400E" strokeWidth="1.6" />
        </g>
      )}

      {/* Ears */}
      <ellipse cx="21" cy="36" rx="5.5" ry="3.5" transform="rotate(-18 21 36)" fill={faceFill} stroke={woolStroke} strokeWidth="1.5" />
      <ellipse cx="59" cy="36" rx="5.5" ry="3.5" transform="rotate(18 59 36)" fill={faceFill} stroke={woolStroke} strokeWidth="1.5" />

      {/* Face */}
      <ellipse cx="40" cy="40" rx={14 + (tier >= 4 ? 1.5 : 0)} ry={12.5 + (tier >= 4 ? 1 : 0)} fill={faceFill} stroke="#D99B72" strokeWidth="1.5" />

      {/* Head Wool Crown */}
      <circle cx="32" cy="26" r="6" fill={woolFill} stroke={woolStroke} strokeWidth="1.2" />
      <circle cx="40" cy="24" r="6.8" fill={woolFill} stroke={woolStroke} strokeWidth="1.2" />
      <circle cx="48" cy="26" r="6" fill={woolFill} stroke={woolStroke} strokeWidth="1.2" />
      <circle cx="40" cy="27" r="7" fill={woolFill} />

      {/* Tier 4 Headband */}
      {tier === 4 && (
        <g>
          <rect x="25" y="25" width="30" height="6" rx="3" fill={isWhite ? '#FFFFFF' : '#1F2937'} stroke={bandColor} strokeWidth="1.6" />
          <line x1="27" y1="28" x2="53" y2="28" stroke={bandColor} strokeWidth="2.2" />
        </g>
      )}

      {/* Tier 3 & 5 Neck Collar */}
      {tier >= 3 && (
        <g>
          <path d="M29 52 Q40 56 51 52" fill="none" stroke={isWhite ? '#2563EB' : '#DC2626'} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="40" cy="54.5" r="3" fill="#FACC15" stroke="#92400E" strokeWidth="1.1" />
        </g>
      )}

      {/* Eyes & Fierce Brows */}
      <circle cx="33.5" cy={eyeY} r={tier === 1 ? 2.6 : 2.9} fill="#1E1B18" />
      <circle cx="46.5" cy={eyeY} r={tier === 1 ? 2.6 : 2.9} fill="#1E1B18" />
      <circle cx="32.7" cy={eyeY - 0.9} r="1" fill="#FFFFFF" />
      <circle cx="45.7" cy={eyeY - 0.9} r="1" fill="#FFFFFF" />

      {tier >= 4 && (
        <g stroke="#451A03" strokeWidth="2.2" strokeLinecap="round">
          <line x1="29" y1={eyeY - 4} x2="36" y2={eyeY - 2.5} />
          <line x1="51" y1={eyeY - 4} x2="44" y2={eyeY - 2.5} />
        </g>
      )}

      {/* Rosy cheeks + Nose/Mouth */}
      <ellipse cx="29" cy="43.5" rx="2.6" ry="1.6" fill="#FB7185" opacity="0.5" />
      <ellipse cx="51" cy="43.5" rx="2.6" ry="1.6" fill="#FB7185" opacity="0.5" />
      <path d="M37 44 L40 46.2 L43 44" fill="none" stroke="#78350F" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      {tier === 5 && (
        <path d="M36 48.5 Q40 46.8 44 48.5" fill="none" stroke="#78350F" strokeWidth="1.5" strokeLinecap="round" />
      )}
    </svg>
  );
};

/**
 * Special Brown-Horned Booster / Flag Ram appearing mid-lane with Blue & Red flags.
 */
export const BoosterFlagRamSprite: React.FC<{ size?: number; className?: string }> = ({
  size = 54,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 90 80"
    className={`select-none overflow-visible ${className}`}
    aria-label="Booster Flag Ram"
  >
    <ellipse cx="45" cy="66" rx="22" ry="6" fill="rgba(0,0,0,0.22)" />
    {/* Left Blue Flag */}
    <g>
      <line x1="22" y1="42" x2="10" y2="18" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />
      <polygon points="10,18 2,26 15,28" fill="#3B82F6" stroke="#1D4ED8" strokeWidth="1.2" />
    </g>
    {/* Right Red Flag */}
    <g>
      <line x1="68" y1="42" x2="80" y2="18" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />
      <polygon points="80,18 88,26 75,28" fill="#EF4444" stroke="#B91C1C" strokeWidth="1.2" />
    </g>
    {/* Fluffy Caramel Brown Wool */}
    <circle cx="30" cy="44" r="14" fill="#9A4E1C" />
    <circle cx="60" cy="44" r="14" fill="#9A4E1C" />
    <circle cx="45" cy="45" r="20" fill="#B45309" stroke="#78350F" strokeWidth="2" />
    <circle cx="45" cy="34" r="14" fill="#D97706" />
    {/* Horns */}
    <path d="M30 27 Q21 17 25 11 Q31 18 35 24 Z" fill="#92400E" stroke="#451A03" strokeWidth="1.5" />
    <path d="M60 27 Q69 17 65 11 Q59 18 55 24 Z" fill="#92400E" stroke="#451A03" strokeWidth="1.5" />
    {/* Face */}
    <ellipse cx="45" cy="43" rx="14" ry="11.5" fill="#FCD5B5" stroke="#D99B72" strokeWidth="1.5" />
    {/* Cute Closed Happy Eyes */}
    <path d="M36 42 Q39 39 42 42" fill="none" stroke="#451A03" strokeWidth="2" strokeLinecap="round" />
    <path d="M48 42 Q51 39 54 42" fill="none" stroke="#451A03" strokeWidth="2" strokeLinecap="round" />
    <path d="M42 47 Q45 49.5 48 47" fill="none" stroke="#78350F" strokeWidth="1.8" strokeLinecap="round" />
    {/* Tiny Floating Zzz / Star Spark */}
    <text x="58" y="21" fontSize="10" fontWeight="900" fill="#FEF08A">⚡</text>
  </svg>
);

/**
 * Dark-Brown Kettlebell Weight Icon (matching HELP modal).
 */
export const WeightKettlebellIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
    <path d="M12 12 V9 A6 6 0 0 1 24 9 V12" fill="none" stroke="#6E3B10" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M8 13 H28 L31 30 Q31 33 28 33 H8 Q5 33 5 30 Z" fill="#7A4112" stroke="#542A08" strokeWidth="1.5" />
    <text x="18" y="25.5" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#C97D38" fontFamily="sans-serif">
      kg
    </text>
  </svg>
);

/**
 * Dark-Brown Knife & Hay-Fork Icon (matching HELP modal).
 */
export const HayForkEnergyIcon: React.FC<{ size?: number }> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
    {/* Knife */}
    <path d="M10 4 C13 4 14 9 14 18 L12 18 L12 32 L9 32 L9 4 Z" fill="#783F11" />
    {/* Fork */}
    <path
      d="M21 4 L21 13 M24 4 L24 13 M27 4 L27 13 M20 12 Q24 16 28 12 L25.5 18 L25.5 32 L22.5 32 L22.5 18 Z"
      fill="#783F11"
      stroke="#783F11"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Crisp White Picket Fence Divider for the Left Sidebar Queue.
 */
export const WhitePicketFenceIcon: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 110 28" className={`w-full h-6 ${className}`} aria-hidden="true">
    <rect x="4" y="10" width="102" height="3.2" rx="1" fill="#E5E7EB" />
    <rect x="4" y="19" width="102" height="3.2" rx="1" fill="#E5E7EB" />
    {[10, 29, 48, 67, 86].map((x) => (
      <path
        key={x}
        d={`M${x} 26 V8 L${x + 6} 2 L${x + 12} 8 V26 Z`}
        fill="#FFFFFF"
        stroke="#D1D5DB"
        strokeWidth="1"
      />
    ))}
  </svg>
);

/**
 * Bright Blue Sky, Clouds, Red Barn, Windmills, Rolling Sunlit Green Hills Backdrop.
 */
export const SheepFarmBackdrop: React.FC<{ showDaisies?: boolean }> = ({ showDaisies = true }) => (
  <svg
    viewBox="0 0 400 220"
    preserveAspectRatio="xMidYMin slice"
    className="w-full h-full pointer-events-none select-none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="sfSkyGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#3B9EFF" />
        <stop offset="65%" stopColor="#8FD0FF" />
        <stop offset="100%" stopColor="#D7F2FF" />
      </linearGradient>
      <linearGradient id="sfFarHill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#D4DB34" />
        <stop offset="100%" stopColor="#94C520" />
      </linearGradient>
      <linearGradient id="sfNearHill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#87CE1B" />
        <stop offset="100%" stopColor="#5BB318" />
      </linearGradient>
    </defs>

    {/* Sky */}
    <rect width="400" height="220" fill="url(#sfSkyGrad)" />

    {/* Fluffy Clouds */}
    <g fill="#FFFFFF" opacity="0.92">
      <path d="M98 46 Q104 34 118 36 Q128 24 142 32 Q154 32 158 46 Z" />
      <path d="M206 44 Q216 26 234 28 Q248 20 264 32 Q276 34 282 44 Z" />
      <path d="M30 70 Q42 56 58 60 Q70 54 78 70 Z" opacity="0.7" />
    </g>

    {/* Rolling Golden-Green Back Hills */}
    <path d="M0 132 Q125 84 260 118 Q340 135 400 112 V220 H0 Z" fill="url(#sfFarHill)" />

    {/* Hay Bales on Hill */}
    <g transform="translate(262,102)">
      <rect x="0" y="6" width="16" height="12" rx="3" fill="#EAB308" stroke="#CA8A04" strokeWidth="1" />
      <ellipse cx="14" cy="12" rx="3" ry="6" fill="#FACC15" />
      <rect x="20" y="10" width="18" height="13" rx="3" fill="#EAB308" stroke="#CA8A04" strokeWidth="1" />
      <ellipse cx="36" cy="16.5" rx="3" ry="6.5" fill="#FACC15" />
    </g>

    {/* Two White Farm Windmills on Right */}
    {[305, 344].map((wx, idx) => {
      const scale = idx === 0 ? 1 : 0.78;
      const wy = idx === 0 ? 74 : 88;
      return (
        <g key={wx} transform={`translate(${wx},${wy}) scale(${scale})`}>
          <line x1="0" y1="0" x2="-8" y2="48" stroke="#F8FAFC" strokeWidth="2.4" />
          <line x1="0" y1="0" x2="8" y2="48" stroke="#F8FAFC" strokeWidth="2.4" />
          <line x1="-5" y1="26" x2="5" y2="26" stroke="#F8FAFC" strokeWidth="1.8" />
          <line x1="-7" y1="38" x2="7" y2="38" stroke="#F8FAFC" strokeWidth="1.8" />
          <g>
            <circle cx="0" cy="0" r="11" fill="none" stroke="#FFFFFF" strokeWidth="1.6" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <line
                key={deg}
                x1="0"
                y1="0"
                x2="0"
                y2="-12"
                stroke="#FFFFFF"
                strokeWidth="1.8"
                transform={`rotate(${deg})`}
              />
            ))}
            <circle cx="0" cy="0" r="3" fill="#E2E8F0" />
          </g>
        </g>
      );
    })}

    {/* Foreground Sunlit Green Hill */}
    <path d="M0 130 Q145 142 290 120 Q360 112 400 125 V220 H0 Z" fill="url(#sfNearHill)" />

    {/* 3 Cypress / Pine Trees in Center */}
    {[172, 192, 214].map((tx, i) => (
      <g key={tx} transform={`translate(${tx}, ${i === 1 ? 82 : 88})`}>
        <rect x="-2" y="25" width="4" height="10" fill="#78350F" />
        <ellipse cx="0" cy="14" rx="7.5" ry="15" fill="#15803D" />
        <ellipse cx="-2" cy="13" rx="4" ry="12" fill="#22C55E" opacity="0.45" />
      </g>
    ))}

    {/* Red Barn Farmhouse on Left */}
    <g transform="translate(18, 62)">
      {/* Side wing */}
      <rect x="0" y="34" width="32" height="24" fill="#DC2626" />
      <polygon points="-2,34 16,24 34,34" fill="#334155" />
      <rect x="8" y="42" width="10" height="16" fill="#991B1B" />
      {/* Main Barn */}
      <rect x="30" y="20" width="48" height="38" fill="#EF4444" />
      <polygon points="27,20 42,4 66,4 81,20" fill="#1E293B" />
      {/* Barn X Doors */}
      <rect x="44" y="34" width="20" height="24" fill="#FFFFFF" />
      <rect x="46" y="36" width="16" height="22" fill="#B91C1C" />
      <line x1="46" y1="36" x2="62" y2="58" stroke="#FFFFFF" strokeWidth="1.6" />
      <line x1="62" y1="36" x2="46" y2="58" stroke="#FFFFFF" strokeWidth="1.6" />
      {/* Barn Loft Window */}
      <rect x="50" y="11" width="8" height="7" fill="#FEF3C7" stroke="#FFFFFF" strokeWidth="1" />
      {/* Mini White Fence next to Barn */}
      {[82, 87, 92, 97, 102].map((fx) => (
        <rect key={fx} x={fx} y="47" width="3" height="11" rx="1" fill="#FFFFFF" />
      ))}
      <rect x="81" y="51" width="26" height="2" fill="#FFFFFF" />
    </g>

    {/* Subtle Meadow Daisies */}
    {showDaisies && (
      <g>
        {[
          { x: 64, y: 170 },
          { x: 356, y: 162 },
        ].map((d, idx) => (
          <g key={idx} transform={`translate(${d.x}, ${d.y})`}>
            {[0, 72, 144, 216, 288].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-4"
                rx="2.3"
                ry="4"
                fill="#FFFFFF"
                transform={`rotate(${deg})`}
              />
            ))}
            <circle cx="0" cy="0" r="2.2" fill="#FACC15" />
          </g>
        ))}
      </g>
    )}
  </svg>
);

/**
 * Full-height farm sky & rolling meadow backdrop for the Title/Menu screen.
 */
export const SheepMenuFullBackdrop: React.FC = () => (
  <svg
    viewBox="0 0 400 720"
    preserveAspectRatio="xMidYMid slice"
    className="w-full h-full pointer-events-none select-none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="sfMenuSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#389BFF" />
        <stop offset="32%" stopColor="#8FD0FF" />
        <stop offset="50%" stopColor="#D8F3FF" />
      </linearGradient>
    </defs>
    <rect width="400" height="720" fill="url(#sfMenuSky)" />

    {/* Clouds */}
    <g fill="#FFFFFF" opacity="0.9">
      <path d="M24 228 Q34 214 52 216 Q66 202 82 214 Q96 214 102 228 Z" />
      <path d="M294 224 Q306 208 326 212 Q342 200 356 214 Q368 214 374 224 Z" />
      <path d="M28 118 Q44 102 64 108 Q80 98 92 118 Z" opacity="0.35" />
      <path d="M292 80 Q314 66 336 74 Q354 66 368 80 Z" opacity="0.3" />
    </g>

    {/* Golden Far Hill */}
    <path d="M0 315 Q120 250 250 285 Q340 310 400 280 V720 H0 Z" fill="#CBD72B" />
    {/* Windmills */}
    {[286, 326].map((wx, idx) => {
      const scale = idx === 0 ? 1 : 0.8;
      const wy = idx === 0 ? 226 : 242;
      return (
        <g key={wx} transform={`translate(${wx},${wy}) scale(${scale})`}>
          <line x1="0" y1="0" x2="-9" y2="54" stroke="#F8FAFC" strokeWidth="2.6" />
          <line x1="0" y1="0" x2="9" y2="54" stroke="#F8FAFC" strokeWidth="2.6" />
          <circle cx="0" cy="0" r="12" fill="none" stroke="#FFFFFF" strokeWidth="1.6" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line key={deg} x1="0" y1="0" x2="0" y2="-13" stroke="#FFFFFF" strokeWidth="1.8" transform={`rotate(${deg})`} />
          ))}
        </g>
      );
    })}

    {/* Mid Green Hills */}
    <path d="M0 325 Q160 365 310 295 Q370 278 400 290 V720 H0 Z" fill="#82CC1A" />
    <path d="M0 445 Q130 390 290 435 Q360 455 400 420 V720 H0 Z" fill="#6BBF18" />
    <path d="M0 575 Q170 500 320 555 Q370 572 400 545 V720 H0 Z" fill="#88D41E" />

    {/* Red Barn */}
    <g transform="translate(12, 232)">
      <rect x="0" y="34" width="32" height="24" fill="#DC2626" />
      <polygon points="-2,34 16,24 34,34" fill="#334155" />
      <rect x="30" y="20" width="48" height="38" fill="#EF4444" />
      <polygon points="27,20 42,4 66,4 81,20" fill="#1E293B" />
      <rect x="44" y="34" width="20" height="24" fill="#FFFFFF" />
      <rect x="46" y="36" width="16" height="22" fill="#B91C1C" />
      <line x1="46" y1="36" x2="62" y2="58" stroke="#FFFFFF" strokeWidth="1.6" />
      <line x1="62" y1="36" x2="46" y2="58" stroke="#FFFFFF" strokeWidth="1.6" />
      {[82, 87, 92, 97, 102].map((fx) => (
        <rect key={fx} x={fx} y="47" width="3" height="11" rx="1" fill="#FFFFFF" />
      ))}
      <rect x="81" y="51" width="26" height="2" fill="#FFFFFF" />
    </g>

    {/* Hay Bales Left Foreground */}
    <g transform="translate(22, 305)">
      <rect x="40" y="0" width="28" height="22" rx="5" fill="#EAB308" stroke="#CA8A04" strokeWidth="1.2" />
      <ellipse cx="64" cy="11" rx="4" ry="11" fill="#FACC15" />
      <rect x="0" y="14" width="32" height="24" rx="5" fill="#EAB308" stroke="#CA8A04" strokeWidth="1.2" />
      <ellipse cx="28" cy="26" rx="4.5" ry="12" fill="#FACC15" />
      <rect x="36" y="28" width="34" height="26" rx="5" fill="#EAB308" stroke="#CA8A04" strokeWidth="1.2" />
      <ellipse cx="65" cy="41" rx="4.5" ry="13" fill="#FACC15" />
    </g>

    {/* Center & Right Pine Trees */}
    {[190, 212, 232].map((tx, i) => (
      <g key={tx} transform={`translate(${tx}, ${i === 1 ? 236 : 242})`}>
        <rect x="-2" y="24" width="4" height="9" fill="#78350F" />
        <ellipse cx="0" cy="13" rx="7" ry="14" fill="#15803D" />
      </g>
    ))}
    <g transform="translate(310, 315)">
      <rect x="-4" y="45" width="8" height="22" fill="#78350F" />
      <ellipse cx="0" cy="24" rx="18" ry="34" fill="#15803D" />
    </g>
    <g transform="translate(352, 312)">
      <rect x="-3" y="34" width="6" height="16" fill="#78350F" />
      <ellipse cx="0" cy="18" rx="13" ry="24" fill="#166534" />
    </g>

    {/* Bottom White Daisies */}
    {[
      { x: 54, y: 668, s: 1.1 },
      { x: 226, y: 684, s: 1.0 },
      { x: 356, y: 660, s: 1.25 },
      { x: 320, y: 582, s: 0.75 },
    ].map((d, idx) => (
      <g key={idx} transform={`translate(${d.x}, ${d.y}) scale(${d.s})`}>
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse key={deg} cx="0" cy="-6" rx="3.3" ry="5.8" fill="#FFFFFF" transform={`rotate(${deg})`} />
        ))}
        <circle cx="0" cy="0" r="3.4" fill="#FACC15" />
      </g>
    ))}
  </svg>
);

/**
 * Wide Grassy HP Bar (brown trough + lime-green grassy blade fill + crisp white score).
 */
export const GrassyHpBar: React.FC<{
  hp: number;
  maxHp?: number;
  className?: string;
}> = ({ hp, maxHp = 100, className = '' }) => {
  const clamped = Math.max(0, Math.min(maxHp, Math.round(hp)));
  const pct = Math.max(0, Math.min(100, (clamped / maxHp) * 100));

  return (
    <div
      className={`relative h-7 w-full rounded-md bg-[#7A3511] border-2 border-[#592308] shadow-[inset_0_2px_4px_rgba(0,0,0,0.45)] overflow-visible ${className}`}
    >
      {/* Green grassy fill */}
      <div
        className="relative h-full rounded-l-[4px] transition-[width] duration-200 ease-out overflow-visible"
        style={{
          width: `${pct}%`,
          background: 'linear-gradient(180deg, #D9F99D 0%, #A3E635 38%, #65A30D 100%)',
        }}
      >
        {pct > 2 && (
          <>
            {/* Top grass tufts */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-[6px] left-0 right-0 h-[8px] opacity-95"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(-60deg, #BEEF48 0 4px, transparent 4px 8px), repeating-linear-gradient(60deg, #A3E635 0 4px, transparent 4px 8px)',
              }}
            />
            {/* Bottom grass tufts */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-[5px] left-0 right-0 h-[7px] opacity-90"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(60deg, #65A30D 0 4px, transparent 4px 8px), repeating-linear-gradient(-60deg, #84CC16 0 4px, transparent 4px 8px)',
              }}
            />
          </>
        )}
      </div>

      {/* Centered Numeric HP */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
        <span
          className="text-[16px] font-black text-white tabular-nums tracking-tight"
          style={{ textShadow: '0 2px 3px rgba(0,0,0,0.75), 0 0 2px rgba(0,0,0,0.9)' }}
        >
          {clamped}
        </span>
      </div>
    </div>
  );
};
