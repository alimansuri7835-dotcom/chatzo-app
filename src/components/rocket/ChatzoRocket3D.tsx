import React from 'react';
import { RocketTier } from '../../types';

interface ChatzoRocket3DProps {
  tier?: RocketTier;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'fullscreen';
  className?: string;
  isLaunching?: boolean;
  showPlatform?: boolean;
  showFloatingHeartsAndStars?: boolean;
  showSmoke?: boolean;
  showEnergyRings?: boolean;
  pilotAvatar?: string;
  pilotName?: string;
}

export const ChatzoRocket3D: React.FC<ChatzoRocket3DProps> = ({
  tier = 1,
  size = 'md',
  className = '',
  isLaunching = false,
  showPlatform = true,
  showFloatingHeartsAndStars = true,
  showSmoke = true,
  showEnergyRings = true,
  pilotAvatar,
  pilotName,
}) => {
  // Dimension scale
  const sizeMap = {
    sm: { width: 120, height: 140 },
    md: { width: 220, height: 260 },
    lg: { width: 320, height: 380 },
    xl: { width: 440, height: 520 },
    fullscreen: { width: 500, height: 600 },
  };

  const { width, height } = sizeMap[size];

  // Color schemes based on tier
  // Tier 1: Reference image (Purple / Pink / Gold)
  // Tier 2: Electric Cyan / Violet
  // Tier 3: Royal Blue / Gold / Purple
  // Tier 4: Diamond Gold / Pink / Quad Boosters
  // Tier 5: Imperial 24K Gold / Crystal Diamond Supernova
  const tierThemes = {
    1: {
      neonPrimary: '#ec4899', // Hot Pink
      neonSecondary: '#a855f7', // Purple
      neonGlow: '#d946ef',
      goldAccent: '#f59e0b',
      goldLight: '#fde047',
      goldDark: '#b45309',
      portholeCosmos: '#581c87',
      portholeStar: '#c084fc',
      brandText: 'CHATZO',
      flameCore: '#ffffff',
      flameMid: '#fde047',
      flameOuter: '#ec4899',
      smokeColor: '#7e22ce',
    },
    2: {
      neonPrimary: '#06b6d4', // Cyan
      neonSecondary: '#8b5cf6', // Violet
      neonGlow: '#38bdf8',
      goldAccent: '#0ea5e9',
      goldLight: '#a5f3fc',
      goldDark: '#0369a1',
      portholeCosmos: '#164e63',
      portholeStar: '#67e8f9',
      brandText: 'CHATZO',
      flameCore: '#ffffff',
      flameMid: '#38bdf8',
      flameOuter: '#8b5cf6',
      smokeColor: '#0e7490',
    },
    3: {
      neonPrimary: '#3b82f6', // Royal Blue
      neonSecondary: '#a855f7', // Purple
      neonGlow: '#60a5fa',
      goldAccent: '#f59e0b', // Gold
      goldLight: '#fde047',
      goldDark: '#b45309',
      portholeCosmos: '#1e3a8a',
      portholeStar: '#fcd34d',
      brandText: 'CHATZO',
      flameCore: '#ffffff',
      flameMid: '#fbbf24',
      flameOuter: '#3b82f6',
      smokeColor: '#4338ca',
    },
    4: {
      neonPrimary: '#f59e0b', // Imperial Gold
      neonSecondary: '#ec4899', // Diamond Pink
      neonGlow: '#fde047',
      goldAccent: '#fbbf24',
      goldLight: '#fef08a',
      goldDark: '#92400e',
      portholeCosmos: '#831843',
      portholeStar: '#38bdf8',
      brandText: 'CHATZO',
      flameCore: '#ffffff',
      flameMid: '#fde047',
      flameOuter: '#f43f5e',
      smokeColor: '#86198f',
    },
    5: {
      neonPrimary: '#fbbf24', // 24K Gold
      neonSecondary: '#f43f5e', // Imperial Ruby
      neonGlow: '#fde047',
      goldAccent: '#f59e0b',
      goldLight: '#ffffff',
      goldDark: '#78350f',
      portholeCosmos: '#4c0519',
      portholeStar: '#fef08a',
      brandText: 'CHATZO',
      flameCore: '#ffffff',
      flameMid: '#fef08a',
      flameOuter: '#e11d48',
      smokeColor: '#9d174d',
    },
  };

  const theme = tierThemes[tier] || tierThemes[1];
  const uid = `rkt-tier-${tier}-${size}`;

  return (
    <div
      className={`relative flex items-center justify-center select-none pointer-events-none ${className}`}
      style={{ width: `${width}px`, height: `${height}px` }}
    >
      <svg
        viewBox="0 0 500 600"
        width="100%"
        height="100%"
        className="overflow-visible filter drop-shadow-[0_15px_35px_rgba(0,0,0,0.85)]"
      >
        <defs>
          {/* Neon Glow Filters */}
          <filter id={`neonGlow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="6" result="blur1" />
            <feGaussianBlur stdDeviation="14" result="blur2" />
            <feMerge>
              <feMergeNode in="blur2" />
              <feMergeNode in="blur1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id={`intenseGlow-${uid}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="12" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Obsidian Metallic Body Gradient */}
          <linearGradient id={`obsidianBody-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e1035" />
            <stop offset="25%" stopColor="#2b144b" />
            <stop offset="55%" stopColor="#0f071f" />
            <stop offset="85%" stopColor="#080312" />
            <stop offset="100%" stopColor="#1a0b30" />
          </linearGradient>

          {/* Specular Highlight Strip */}
          <linearGradient id={`specularHighlight-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.75" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.1" />
            <stop offset="100%" stopColor="transparent" />
          </linearGradient>

          {/* Polished Gold Trim Gradient */}
          <linearGradient id={`goldTrim-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.goldLight} />
            <stop offset="35%" stopColor={theme.goldAccent} />
            <stop offset="70%" stopColor={theme.goldDark} />
            <stop offset="100%" stopColor={theme.goldLight} />
          </linearGradient>

          {/* Neon Edge Gradient */}
          <linearGradient id={`neonEdge-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.neonPrimary} />
            <stop offset="50%" stopColor={theme.neonGlow} />
            <stop offset="100%" stopColor={theme.neonSecondary} />
          </linearGradient>

          {/* Nose Cone Crystal Gradient */}
          <radialGradient id={`noseCone-${uid}`} cx="40%" cy="30%" r="70%">
            <stop offset="0%" stopColor={theme.neonPrimary} />
            <stop offset="60%" stopColor={theme.neonSecondary} />
            <stop offset="100%" stopColor="#3b0764" />
          </radialGradient>

          {/* Cosmic Galaxy Porthole Gradient */}
          <radialGradient id={`galaxyPorthole-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={theme.portholeStar} stopOpacity="0.9" />
            <stop offset="45%" stopColor={theme.portholeCosmos} />
            <stop offset="85%" stopColor="#090117" />
            <stop offset="100%" stopColor="#000000" />
          </radialGradient>

          {/* Core Thruster Fire Gradient */}
          <linearGradient id={`thrusterFlame-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor={theme.flameCore} />
            <stop offset="25%" stopColor={theme.flameMid} />
            <stop offset="60%" stopColor={theme.flameOuter} />
            <stop offset="100%" stopColor="transparent" />
          </linearGradient>

          {/* Launch Pad Ring Gradient */}
          <linearGradient id={`padRing-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="50%" stopColor="#312e81" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>

          {/* Pilot Window Avatar Clip */}
          <clipPath id={`pilotClip-${uid}`}>
            <circle cx="0" cy="0" r="26" />
          </clipPath>
        </defs>

        {/* ======================================================== */}
        {/* 1. HIGH-TECH LAUNCH PEDESTAL PLATFORM */}
        {/* ======================================================== */}
        {showPlatform && (
          <g transform="translate(0, 480)">
            {/* Outer Base Shadow */}
            <ellipse cx="250" cy="55" rx="190" ry="32" fill="#030008" opacity="0.8" />

            {/* Bottom Tier Metallic Rim */}
            <ellipse cx="250" cy="48" rx="180" ry="28" fill="#130826" stroke="#4c1d95" strokeWidth="2" />
            
            {/* Middle Pedestal Ring */}
            <ellipse cx="250" cy="40" rx="165" ry="24" fill="#0d041c" stroke={theme.goldAccent} strokeWidth="1.5" />

            {/* Glowing Neon LED Slits around circular platform */}
            <path
              d="M 110 40 A 150 22 0 0 0 170 48"
              fill="none"
              stroke={theme.neonPrimary}
              strokeWidth="5"
              strokeLinecap="round"
              filter={`url(#neonGlow-${uid})`}
            />
            <path
              d="M 210 50 A 150 22 0 0 0 290 50"
              fill="none"
              stroke={theme.neonPrimary}
              strokeWidth="5"
              strokeLinecap="round"
              filter={`url(#neonGlow-${uid})`}
            />
            <path
              d="M 330 48 A 150 22 0 0 0 390 40"
              fill="none"
              stroke={theme.neonPrimary}
              strokeWidth="5"
              strokeLinecap="round"
              filter={`url(#neonGlow-${uid})`}
            />

            {/* Inner Core Platform Deck */}
            <ellipse cx="250" cy="34" rx="140" ry="20" fill="#070210" stroke={theme.neonSecondary} strokeWidth="2" />
            <ellipse cx="250" cy="32" rx="120" ry="16" fill="#160829" opacity="0.9" />

            {/* Gold Central Core Lock */}
            <ellipse cx="250" cy="30" rx="60" ry="9" fill={`url(#goldTrim-${uid})`} opacity="0.85" />
          </g>
        )}

        {/* ======================================================== */}
        {/* 2. BILLOWING LUMINOUS PURPLE SMOKE CLOUDS */}
        {/* ======================================================== */}
        {showSmoke && (
          <g transform="translate(0, 390)">
            {/* Deep Volumetric Billows */}
            <circle cx="160" cy="85" r="50" fill={theme.smokeColor} opacity="0.75" filter={`url(#neonGlow-${uid})`} />
            <circle cx="210" cy="95" r="58" fill={theme.smokeColor} opacity="0.85" filter={`url(#neonGlow-${uid})`} />
            <circle cx="270" cy="92" r="62" fill={theme.smokeColor} opacity="0.9" filter={`url(#neonGlow-${uid})`} />
            <circle cx="330" cy="88" r="52" fill={theme.smokeColor} opacity="0.8" filter={`url(#neonGlow-${uid})`} />
            <circle cx="190" cy="65" r="44" fill={theme.neonSecondary} opacity="0.8" filter={`url(#neonGlow-${uid})`} />
            <circle cx="250" cy="60" r="50" fill={theme.neonPrimary} opacity="0.85" filter={`url(#neonGlow-${uid})`} />
            <circle cx="300" cy="68" r="46" fill={theme.neonSecondary} opacity="0.75" filter={`url(#neonGlow-${uid})`} />

            {/* Luminous Core Cloud Highlights */}
            <ellipse cx="250" cy="70" rx="90" ry="32" fill="#d946ef" opacity="0.35" filter={`url(#intenseGlow-${uid})`} />
            <ellipse cx="250" cy="72" rx="60" ry="20" fill="#ffffff" opacity="0.5" filter={`url(#neonGlow-${uid})`} />
          </g>
        )}

        {/* ======================================================== */}
        {/* 3. CORE EXHAUST THRUSTER FLAME JET */}
        {/* ======================================================== */}
        <g transform="translate(245, 290) rotate(32)">
          {/* Outer Fiery Flare */}
          <path
            d="M -30 40 Q -70 140 0 220 Q 70 140 30 40 Z"
            fill={`url(#thrusterFlame-${uid})`}
            opacity="0.95"
            filter={`url(#intenseGlow-${uid})`}
          />

          {/* Inner Radiant Core Jet (White-Hot) */}
          <path
            d="M -18 38 Q -35 110 0 170 Q 35 110 18 38 Z"
            fill="#ffffff"
            opacity="0.95"
            filter={`url(#neonGlow-${uid})`}
          />

          {/* Lateral Shock Flame Spurs */}
          <path
            d="M -25 50 Q -55 90 -40 120 Q -25 95 -15 65 Z"
            fill={theme.flameMid}
            opacity="0.8"
          />
          <path
            d="M 25 50 Q 55 90 40 120 Q 25 95 15 65 Z"
            fill={theme.flameMid}
            opacity="0.8"
          />
        </g>

        {/* ======================================================== */}
        {/* 4. SWIRLING NEON ENERGY RINGS (Matches Reference) */}
        {/* ======================================================== */}
        {showEnergyRings && (
          <g transform="translate(240, 275) rotate(32)">
            <ellipse
              cx="0"
              cy="50"
              rx="95"
              ry="26"
              fill="none"
              stroke={theme.neonPrimary}
              strokeWidth="4"
              strokeDasharray="18 10 32 8"
              filter={`url(#neonGlow-${uid})`}
              opacity="0.95"
            />
            <ellipse
              cx="0"
              cy="75"
              rx="75"
              ry="20"
              fill="none"
              stroke={theme.goldLight}
              strokeWidth="2.5"
              strokeDasharray="24 12"
              filter={`url(#neonGlow-${uid})`}
              opacity="0.8"
            />
          </g>
        )}

        {/* ======================================================== */}
        {/* 5. 3D ROCKET MAIN BODY (DYNAMIC ~35° ANGLE AS IN REFERENCE) */}
        {/* ======================================================== */}
        <g transform="translate(250, 220) rotate(35)">
          {/* 5A. BACK / BOTTOM FINS */}
          {/* Left Swept Wing */}
          <path
            d="M -48 60 C -115 85 -145 155 -125 185 C -105 180 -75 140 -40 115 Z"
            fill={`url(#obsidianBody-${uid})`}
            stroke={`url(#goldTrim-${uid})`}
            strokeWidth="3.5"
          />
          {/* Left Wing Neon Glow Trim */}
          <path
            d="M -125 185 C -145 155 -115 85 -48 60"
            fill="none"
            stroke={theme.neonPrimary}
            strokeWidth="5"
            strokeLinecap="round"
            filter={`url(#neonGlow-${uid})`}
          />

          {/* Right Swept Wing */}
          <path
            d="M 48 60 C 115 85 145 155 125 185 C 105 180 75 140 40 115 Z"
            fill={`url(#obsidianBody-${uid})`}
            stroke={`url(#goldTrim-${uid})`}
            strokeWidth="3.5"
          />
          {/* Right Wing Neon Glow Trim */}
          <path
            d="M 125 185 C 145 155 115 85 48 60"
            fill="none"
            stroke={theme.neonPrimary}
            strokeWidth="5"
            strokeLinecap="round"
            filter={`url(#neonGlow-${uid})`}
          />

          {/* Additional Booster Pods for Tier 4 and 5 */}
          {(tier === 4 || tier === 5) && (
            <>
              {/* Left Booster Pod */}
              <g transform="translate(-75, 40)">
                <rect x="-14" y="0" width="28" height="90" rx="14" fill={`url(#obsidianBody-${uid})`} stroke={`url(#goldTrim-${uid})`} strokeWidth="2.5" />
                <path d="M -14 0 Q 0 -22 14 0 Z" fill={`url(#goldTrim-${uid})`} />
                <rect x="-8" y="10" width="4" height="70" fill="#ffffff" opacity="0.6" />
                <line x1="-14" y1="45" x2="14" y2="45" stroke={theme.neonPrimary} strokeWidth="3" filter={`url(#neonGlow-${uid})`} />
              </g>
              {/* Right Booster Pod */}
              <g transform="translate(75, 40)">
                <rect x="-14" y="0" width="28" height="90" rx="14" fill={`url(#obsidianBody-${uid})`} stroke={`url(#goldTrim-${uid})`} strokeWidth="2.5" />
                <path d="M -14 0 Q 0 -22 14 0 Z" fill={`url(#goldTrim-${uid})`} />
                <rect x="-8" y="10" width="4" height="70" fill="#ffffff" opacity="0.6" />
                <line x1="-14" y1="45" x2="14" y2="45" stroke={theme.neonPrimary} strokeWidth="3" filter={`url(#neonGlow-${uid})`} />
              </g>
            </>
          )}

          {/* 5B. THRUSTER BELL NOZZLE */}
          <path
            d="M -36 98 L -48 128 L 48 128 L 36 98 Z"
            fill={`url(#goldTrim-${uid})`}
            stroke={theme.goldLight}
            strokeWidth="2"
          />
          <ellipse cx="0" cy="128" rx="48" ry="12" fill="#2d1303" stroke={theme.goldAccent} strokeWidth="2" />
          <ellipse cx="0" cy="128" rx="40" ry="9" fill="#ffffff" opacity="0.9" filter={`url(#intenseGlow-${uid})`} />

          {/* Base Gold Collar Ring */}
          <ellipse cx="0" cy="98" rx="46" ry="11" fill={`url(#goldTrim-${uid})`} stroke={theme.goldLight} strokeWidth="2" />

          {/* 5C. MAIN FUSELAGE BODY */}
          <path
            d="M -46 95 C -56 30 -54 -70 0 -150 C 54 -70 56 30 46 95 Z"
            fill={`url(#obsidianBody-${uid})`}
            stroke={`url(#goldTrim-${uid})`}
            strokeWidth="2.5"
          />

          {/* Specular Left Sheen on Fuselage */}
          <path
            d="M -42 85 C -50 25 -48 -60 0 -140 C -12 -70 -20 15 -18 85 Z"
            fill={`url(#specularHighlight-${uid})`}
          />

          {/* Outer Neon Edge Glow on Body Curves */}
          <path
            d="M -46 95 C -56 30 -54 -70 0 -150"
            fill="none"
            stroke={theme.neonPrimary}
            strokeWidth="4"
            filter={`url(#neonGlow-${uid})`}
          />
          <path
            d="M 46 95 C 56 30 54 -70 0 -150"
            fill="none"
            stroke={theme.neonPrimary}
            strokeWidth="4"
            filter={`url(#neonGlow-${uid})`}
          />

          {/* 5D. NOSE CONE */}
          <path
            d="M -32 -95 C -25 -135 -14 -165 0 -185 C 14 -165 25 -135 32 -95 Z"
            fill={`url(#noseCone-${uid})`}
            stroke={theme.goldLight}
            strokeWidth="2.5"
          />
          {/* Nose Cone Glowing Tip */}
          <circle cx="0" cy="-185" r="7" fill="#ffffff" filter={`url(#neonGlow-${uid})`} />
          {/* Nose Cone Gold Collar */}
          <ellipse cx="0" cy="-95" rx="33" ry="8" fill={`url(#goldTrim-${uid})`} stroke={theme.goldLight} strokeWidth="1.5" />

          {/* 5E. CIRCULAR OBSERVATION PORTHOLE (COSMIC GALAXY WINDOW / TOP SENDER DP) */}
          <g transform="translate(0, -35)">
            {/* Outer Gold Bezel */}
            <circle cx="0" cy="0" r="34" fill={`url(#goldTrim-${uid})`} stroke={theme.goldLight} strokeWidth="2.5" filter="drop-shadow(0 4px 6px rgba(0,0,0,0.8))" />
            {/* Inner Dark Rim */}
            <circle cx="0" cy="0" r="28" fill="#1e1035" stroke="#090117" strokeWidth="2" />
            
            {pilotAvatar ? (
              <g clipPath={`url(#pilotClip-${uid})`}>
                <image
                  href={pilotAvatar}
                  x="-26"
                  y="-26"
                  width="52"
                  height="52"
                  preserveAspectRatio="xMidYMid slice"
                />
              </g>
            ) : (
              <>
                {/* Swirling Galaxy Star Cluster */}
                <circle cx="0" cy="0" r="25" fill={`url(#galaxyPorthole-${uid})`} />
                {/* Twinkling Galaxy Core Star */}
                <circle cx="-5" cy="-2" r="3.5" fill="#ffffff" filter={`url(#neonGlow-${uid})`} />
                <circle cx="8" cy="7" r="1.8" fill={theme.goldLight} />
                <circle cx="-12" cy="10" r="1.2" fill={theme.neonPrimary} />
              </>
            )}

            {/* Glass Glare Sheen */}
            <path d="M -18 -12 A 25 25 0 0 1 12 -18 A 20 20 0 0 0 -18 -12" fill="#ffffff" opacity="0.45" />

            {/* Glowing Ring around Pilot Window */}
            <circle cx="0" cy="0" r="28" fill="none" stroke={theme.neonPrimary} strokeWidth="1.5" opacity="0.85" />
          </g>

          {/* 5F. CHATZO CROWN & NEON TYPOGRAPHY (EXACT MATCH TO REFERENCE) */}
          <g transform="translate(0, 36)">
            {/* Neon Magenta Crown (👑) */}
            <path
              d="M -16 -12 L -20 2 L 20 2 L 16 -12 L 6 -5 L 0 -15 L -6 -5 Z"
              fill={theme.neonPrimary}
              stroke={theme.goldLight}
              strokeWidth="1.2"
              filter={`url(#neonGlow-${uid})`}
            />
            {/* Crown Jewel Points */}
            <circle cx="-16" cy="-12" r="2.2" fill={theme.goldLight} />
            <circle cx="0" cy="-15" r="2.5" fill="#ffffff" />
            <circle cx="16" cy="-12" r="2.2" fill={theme.goldLight} />

            {/* Glowing Neon 'CHATZO' Branding */}
            <text
              x="0"
              y="22"
              textAnchor="middle"
              fill={theme.neonPrimary}
              stroke={theme.goldLight}
              strokeWidth="0.8"
              fontFamily="system-ui, -apple-system, sans-serif"
              fontWeight="900"
              fontSize="16.5"
              letterSpacing="2.5"
              filter={`url(#intenseGlow-${uid})`}
            >
              {theme.brandText}
            </text>
            <text
              x="0"
              y="22"
              textAnchor="middle"
              fill="#ffffff"
              fontFamily="system-ui, -apple-system, sans-serif"
              fontWeight="900"
              fontSize="16.5"
              letterSpacing="2.5"
            >
              {theme.brandText}
            </text>
          </g>
        </g>

        {/* ======================================================== */}
        {/* 6. FLOATING NEON PINK HEARTS & GOLDEN SPARKLE STARS */}
        {/* ======================================================== */}
        {showFloatingHeartsAndStars && (
          <g>
            {/* Floating Neon Hearts (💖) */}
            {/* Heart 1 (Left near mid fuselage) */}
            <g transform="translate(160, 160) scale(1.1)">
              <path
                d="M 0 0 C -8 -10 -18 -3 -12 8 C -6 18 0 24 0 24 C 0 24 6 18 12 8 C 18 -3 8 -10 0 0 Z"
                fill={theme.neonPrimary}
                stroke="#ffffff"
                strokeWidth="1"
                filter={`url(#neonGlow-${uid})`}
                opacity="0.95"
              />
            </g>

            {/* Heart 2 (Right lower near thruster) */}
            <g transform="translate(365, 340) scale(1.2)">
              <path
                d="M 0 0 C -8 -10 -18 -3 -12 8 C -6 18 0 24 0 24 C 0 24 6 18 12 8 C 18 -3 8 -10 0 0 Z"
                fill={theme.neonPrimary}
                stroke="#ffffff"
                strokeWidth="1"
                filter={`url(#neonGlow-${uid})`}
                opacity="0.9"
              />
            </g>

            {/* 4-Point Golden Sparkle Stars (⭐) */}
            {/* Star 1 (Top Left) */}
            <g transform="translate(220, 115) scale(1.15)">
              <path
                d="M 0 -16 Q 0 0 16 0 Q 0 0 0 16 Q 0 0 -16 0 Q 0 0 0 -16 Z"
                fill={theme.goldLight}
                filter={`url(#neonGlow-${uid})`}
              />
              <circle cx="0" cy="0" r="3" fill="#ffffff" />
            </g>

            {/* Star 2 (Far Left Mid) */}
            <g transform="translate(130, 215) scale(0.9)">
              <path
                d="M 0 -14 Q 0 0 14 0 Q 0 0 0 14 Q 0 0 -14 0 Q 0 0 0 -14 Z"
                fill={theme.goldAccent}
                filter={`url(#neonGlow-${uid})`}
              />
              <circle cx="0" cy="0" r="2.5" fill="#ffffff" />
            </g>

            {/* Star 3 (Right Mid) */}
            <g transform="translate(390, 290) scale(1.2)">
              <path
                d="M 0 -18 Q 0 0 18 0 Q 0 0 0 18 Q 0 0 -18 0 Q 0 0 0 -18 Z"
                fill={theme.goldLight}
                filter={`url(#neonGlow-${uid})`}
              />
              <circle cx="0" cy="0" r="3.5" fill="#ffffff" />
            </g>

            {/* Micro Sparkles */}
            <circle cx="155" cy="260" r="2.5" fill="#ffffff" filter={`url(#neonGlow-${uid})`} />
            <circle cx="340" cy="180" r="2" fill={theme.goldLight} />
            <circle cx="370" cy="120" r="3" fill={theme.neonPrimary} filter={`url(#neonGlow-${uid})`} />
          </g>
        )}
      </svg>
    </div>
  );
};
