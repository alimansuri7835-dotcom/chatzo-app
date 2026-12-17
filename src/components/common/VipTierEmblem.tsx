import React, { useId } from 'react';
import { getVipTierGroupByLevel } from '../../config/vipMatrix';

export interface VipTierEmblemProps {
  level?: number;
  tierIndex?: number; // 0 (Member) or 1..10 (Bronze .. Emperor Legend)
  size?: number;
  className?: string;
}

/**
 * Renders the exact luxury metallic crest emblem for Chatzo's 10 VIP Tiers (new badge every 5 levels):
 * 0: Member (Lv.0)
 * 1: Bronze Tier (Lv.1-5)
 * 2: Silver Tier (Lv.6-10)
 * 3: Golden Star Tier (Lv.11-15)
 * 4: Platinum Tier (Lv.16-20)
 * 5: Amethyst Tier (Lv.21-25)
 * 6: Ruby Tier (Lv.26-30)
 * 7: Emerald Tier (Lv.31-35)
 * 8: Royal Sapphire Tier (Lv.36-40)
 * 9: Diamond Crown Tier (Lv.41-45)
 * 10: Emperor Legend Tier (Lv.46-50)
 */
export const VipTierEmblem: React.FC<VipTierEmblemProps> = ({
  level = 0,
  tierIndex,
  size = 40,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const resolvedTierIndex =
    typeof tierIndex === 'number'
      ? Math.max(0, Math.min(10, Math.floor(tierIndex)))
      : getVipTierGroupByLevel(level).tierIndex;

  // Tier 0: Member (Clean subtle crest)
  if (resolvedTierIndex === 0) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 select-none ${className}`}
        aria-label="Member Lv.0 Badge"
      >
        <defs>
          <linearGradient id={`${uid}-m-bg`} x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E2E8F0" />
            <stop offset="50%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
          <linearGradient id={`${uid}-m-in`} x1="18" y1="14" x2="46" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
        </defs>
        <path
          d="M32 7L51 15V31C51 43.5 42.8 52.8 32 57C21.2 52.8 13 43.5 13 31V15L32 7Z"
          fill={`url(#${uid}-m-bg)`}
          stroke="#64748B"
          strokeWidth="2"
        />
        <path
          d="M32 12L46 18V30.5C46 40 39.8 47.4 32 51C24.2 47.4 18 40 18 30.5V18L32 12Z"
          fill={`url(#${uid}-m-in)`}
        />
        <path
          d="M32 21L34.7 26.8L41 27.6L36.3 32L37.5 38.2L32 35.2L26.5 38.2L27.7 32L23 27.6L29.3 26.8L32 21Z"
          fill="#94A3B8"
          stroke="#64748B"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  // Tier 1: Bronze Tier (Lv.1-5) — Sculpted bronze beveled shield with raised 5-point star
  if (resolvedTierIndex === 1) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 select-none drop-shadow-[0_3px_6px_rgba(146,64,14,0.35)] ${className}`}
        aria-label="Bronze Tier Badge"
      >
        <defs>
          <linearGradient id={`${uid}-br-rim`} x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F6C28B" />
            <stop offset="45%" stopColor="#C87A3C" />
            <stop offset="100%" stopColor="#6D3712" />
          </linearGradient>
          <linearGradient id={`${uid}-br-face`} x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DC8E4D" />
            <stop offset="55%" stopColor="#9D5524" />
            <stop offset="100%" stopColor="#5C2D0F" />
          </linearGradient>
          <linearGradient id={`${uid}-br-star`} x1="22" y1="18" x2="42" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFE1B8" />
            <stop offset="55%" stopColor="#D68A49" />
            <stop offset="100%" stopColor="#7C3F17" />
          </linearGradient>
        </defs>
        <path
          d="M32 6L52 14.5V31.5C52 44.5 43.2 53.6 32 58C20.8 53.6 12 44.5 12 31.5V14.5L32 6Z"
          fill={`url(#${uid}-br-rim)`}
          stroke="#5A2A0C"
          strokeWidth="1.6"
        />
        <path
          d="M32 11.5L47 18V31C47 41.2 40.3 48.6 32 52.3C23.7 48.6 17 41.2 17 31V18L32 11.5Z"
          fill={`url(#${uid}-br-face)`}
          stroke="#F5BD83"
          strokeWidth="1.2"
        />
        <path
          d="M32 19L35.4 26.2L43.2 27.2L37.5 32.6L39 40.4L32 36.6L25 40.4L26.5 32.6L20.8 27.2L28.6 26.2L32 19Z"
          fill={`url(#${uid}-br-star)`}
          stroke="#6A3410"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // Tier 2: Silver Tier (Lv.6-10) — Silver winged shield with faceted sapphire gem
  if (resolvedTierIndex === 2) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 select-none drop-shadow-[0_3px_7px_rgba(71,85,105,0.4)] ${className}`}
        aria-label="Silver Tier Badge"
      >
        <defs>
          <linearGradient id={`${uid}-sv-m`} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="40%" stopColor="#CBD5E1" />
            <stop offset="75%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
          <linearGradient id={`${uid}-sv-g`} x1="27" y1="22" x2="37" y2="39" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="50%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
        </defs>
        {/* Twin Silver Wings */}
        <path
          d="M17 24L4 17L8 25L4 28L10 33L7 36L16 39L20 30L17 24Z"
          fill={`url(#${uid}-sv-m)`}
          stroke="#475569"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M47 24L60 17L56 25L60 28L54 33L57 36L48 39L44 30L47 24Z"
          fill={`url(#${uid}-sv-m)`}
          stroke="#475569"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Silver Shield */}
        <path
          d="M32 7L49 14.5V31.5C49 43.8 41.8 52.5 32 57C22.2 52.5 15 43.8 15 31.5V14.5L32 7Z"
          fill={`url(#${uid}-sv-m)`}
          stroke="#334155"
          strokeWidth="1.5"
        />
        <path
          d="M32 12L44.5 17.5V31C44.5 40.4 39.2 47.4 32 51.2C24.8 47.4 19.5 40.4 19.5 31V17.5L32 12Z"
          fill="#64748B"
          fillOpacity="0.28"
          stroke="#F8FAFC"
          strokeWidth="1.1"
        />
        {/* Center Faceted Blue Gem */}
        <path
          d="M32 21L38 26.5V35.5L32 41L26 35.5V26.5L32 21Z"
          fill={`url(#${uid}-sv-g)`}
          stroke="#E2E8F0"
          strokeWidth="1.5"
        />
        <path d="M32 23.5L35.5 27.5L32 37.5L28.5 27.5L32 23.5Z" fill="#BAE6FD" fillOpacity="0.55" />
      </svg>
    );
  }

  // Tier 3: Golden Star Tier (Lv.11-15) — Golden laurel wreath shield, raised star & amber jewel
  if (resolvedTierIndex === 3) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 select-none drop-shadow-[0_3px_8px_rgba(217,119,6,0.45)] ${className}`}
        aria-label="Golden Star Tier Badge"
      >
        <defs>
          <linearGradient id={`${uid}-gd-m`} x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="45%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
          <linearGradient id={`${uid}-gd-in`} x1="18" y1="12" x2="46" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="60%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#78350F" />
          </linearGradient>
        </defs>
        {/* Golden Laurel Wreath */}
        <path
          d="M15 20C9 25 7 35 12 44C15 49 21 53 27 55"
          stroke={`url(#${uid}-gd-m)`}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M49 20C55 25 57 35 52 44C49 49 43 53 37 55"
          stroke={`url(#${uid}-gd-m)`}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        {/* Golden Shield */}
        <path
          d="M32 6L50 14V31C50 43.2 42.4 51.8 32 56.5C21.6 51.8 14 43.2 14 31V14L32 6Z"
          fill={`url(#${uid}-gd-m)`}
          stroke="#78350F"
          strokeWidth="1.5"
        />
        <path
          d="M32 11L45.5 17V30.5C45.5 40 39.8 47 32 51C24.2 47 18.5 40 18.5 30.5V17L32 11Z"
          fill={`url(#${uid}-gd-in)`}
          stroke="#FEF9C3"
          strokeWidth="1.1"
        />
        {/* Raised Gold Star */}
        <path
          d="M32 17.5L35.6 25.2L44 26.2L37.8 31.9L39.4 40.2L32 36.1L24.6 40.2L26.2 31.9L20 26.2L28.4 25.2L32 17.5Z"
          fill="#FEF08A"
          stroke="#92400E"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Bottom Amber Jewel */}
        <path d="M32 47L36.5 51.5L32 56L27.5 51.5L32 47Z" fill="#F97316" stroke="#FEF08A" strokeWidth="1.4" />
      </svg>
    );
  }

  // Tier 4: Platinum Tier (Lv.16-20) — Platinum winged crest with cyan diamond
  if (resolvedTierIndex === 4) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 select-none drop-shadow-[0_3px_8px_rgba(14,165,233,0.45)] ${className}`}
        aria-label="Platinum Tier Badge"
      >
        <defs>
          <linearGradient id={`${uid}-pt-m`} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="38%" stopColor="#E0F2FE" />
            <stop offset="72%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <linearGradient id={`${uid}-pt-gem`} x1="24" y1="20" x2="40" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="45%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#0284C7" />
          </linearGradient>
        </defs>
        <path
          d="M16 21L3 13L7 23L3 27L10 33L7 37L17 42L21 29L16 21Z"
          fill={`url(#${uid}-pt-m)`}
          stroke="#475569"
          strokeWidth="1.2"
        />
        <path
          d="M48 21L61 13L57 23L61 27L54 33L57 37L47 42L43 29L48 21Z"
          fill={`url(#${uid}-pt-m)`}
          stroke="#475569"
          strokeWidth="1.2"
        />
        <path
          d="M32 6L50 15V32C50 44 42.2 53 32 58C21.8 53 14 44 14 32V15L32 6Z"
          fill={`url(#${uid}-pt-m)`}
          stroke="#0369A1"
          strokeWidth="1.4"
        />
        <path
          d="M32 12L45 18.5V31.5C45 40.8 39.2 48 32 52C24.8 48 19 40.8 19 31.5V18.5L32 12Z"
          fill="#0F172A"
          fillOpacity="0.14"
          stroke="#FFFFFF"
          strokeWidth="1.2"
        />
        {/* Radiant Cyan Diamond */}
        <path
          d="M32 19L41 31L32 43L23 31L32 19Z"
          fill={`url(#${uid}-pt-gem)`}
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
        <path d="M32 23L37 31L32 39L27 31L32 23Z" fill="#ECFEFF" fillOpacity="0.5" />
        {/* Top & Bottom Cyan Accent Studs */}
        <path d="M32 7.5L35 11.5L32 15.5L29 11.5L32 7.5Z" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1" />
        <path d="M32 46.5L35.5 50.5L32 54.5L28.5 50.5L32 46.5Z" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1" />
      </svg>
    );
  }

  // Tier 5: Amethyst Tier (Lv.21-25) — Crowned gold-purple winged shield with amethyst crystal
  if (resolvedTierIndex === 5) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 select-none drop-shadow-[0_3px_9px_rgba(147,51,234,0.48)] ${className}`}
        aria-label="Amethyst Tier Badge"
      >
        <defs>
          <linearGradient id={`${uid}-am-gd`} x1="12" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
          <linearGradient id={`${uid}-am-pr`} x1="16" y1="16" x2="48" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D8B4FE" />
            <stop offset="50%" stopColor="#9333EA" />
            <stop offset="100%" stopColor="#4C1D95" />
          </linearGradient>
        </defs>
        {/* Violet Crystal Wings */}
        <path d="M16 24L4 17L9 28L5 33L16 39L20 30L16 24Z" fill={`url(#${uid}-am-pr)`} stroke="#E9D5FF" strokeWidth="1.2" />
        <path d="M48 24L60 17L55 28L59 33L48 39L44 30L48 24Z" fill={`url(#${uid}-am-pr)`} stroke="#E9D5FF" strokeWidth="1.2" />
        {/* Royal Gold Crown */}
        <path
          d="M21 15L24 7L29 12L32 5L35 12L40 7L43 15H21Z"
          fill={`url(#${uid}-am-gd)`}
          stroke="#78350F"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Gold Rimmed Shield */}
        <path
          d="M32 14L49 20V34C49 45.2 41.8 53.5 32 58C22.2 53.5 15 45.2 15 34V20L32 14Z"
          fill={`url(#${uid}-am-gd)`}
          stroke="#78350F"
          strokeWidth="1.4"
        />
        <path
          d="M32 18.5L44.5 23V33.5C44.5 42 39.2 48.6 32 52.3C24.8 48.6 19.5 42 19.5 33.5V23L32 18.5Z"
          fill={`url(#${uid}-am-pr)`}
          stroke="#FDE68A"
          strokeWidth="1.2"
        />
        {/* Faceted Amethyst Crystal */}
        <path d="M32 23L41 33L32 44L23 33L32 23Z" fill="#C084FC" stroke="#FEF08A" strokeWidth="1.5" />
        <path d="M32 27L37 33L32 40L27 33L32 27Z" fill="#F3E8FF" fillOpacity="0.65" />
      </svg>
    );
  }

  // Tier 6: Ruby Tier (Lv.26-30) — Golden winged crimson shield with glowing ruby heart crystal
  if (resolvedTierIndex === 6) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 select-none drop-shadow-[0_3px_9px_rgba(225,29,72,0.5)] ${className}`}
        aria-label="Ruby Tier Badge"
      >
        <defs>
          <linearGradient id={`${uid}-rb-gd`} x1="8" y1="8" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
          <linearGradient id={`${uid}-rb-rd`} x1="18" y1="16" x2="46" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDA4AF" />
            <stop offset="45%" stopColor="#E11D48" />
            <stop offset="100%" stopColor="#881337" />
          </linearGradient>
        </defs>
        {/* Golden Swept Wings */}
        <path d="M16 20L3 11L7 22L2 27L10 34L6 39L17 44L21 29L16 20Z" fill={`url(#${uid}-rb-gd)`} stroke="#9F1239" strokeWidth="1.2" />
        <path d="M48 20L61 11L57 22L62 27L54 34L58 39L47 44L43 29L48 20Z" fill={`url(#${uid}-rb-gd)`} stroke="#9F1239" strokeWidth="1.2" />
        {/* Ornate Shield */}
        <path
          d="M32 6L50 15V32C50 44 42.2 53 32 58.5C21.8 53 14 44 14 32V15L32 6Z"
          fill={`url(#${uid}-rb-gd)`}
          stroke="#881337"
          strokeWidth="1.4"
        />
        <path
          d="M32 11.5L45.5 18.5V31.5C45.5 41 39.6 48.2 32 52.5C24.4 48.2 18.5 41 18.5 31.5V18.5L32 11.5Z"
          fill={`url(#${uid}-rb-rd)`}
          stroke="#FEF08A"
          strokeWidth="1.2"
        />
        {/* Faceted Ruby Heart */}
        <path
          d="M32 42.5C32 42.5 21 35 21 27.5C21 23.8 24 21 27.3 21C29.5 21 31.2 22.3 32 24C32.8 22.3 34.5 21 36.7 21C40 21 43 23.8 43 27.5C43 35 32 42.5 32 42.5Z"
          fill="#FB7185"
          stroke="#FEF08A"
          strokeWidth="1.6"
        />
        <path
          d="M32 39C32 39 24.5 33.5 24.5 28C24.5 25.8 26.2 24 28.2 24C29.8 24 31.2 25 32 26.3C32.8 25 34.2 24 35.8 24C37.8 24 39.5 25.8 39.5 28C39.5 33.5 32 39 32 39Z"
          fill="#E11D48"
        />
        <circle cx="28" cy="27.5" r="1.8" fill="#FFE4E6" />
      </svg>
    );
  }

  // Tier 7: Emerald Tier (Lv.31-35) — Golden-emerald winged shield with octagonal emerald gem
  if (resolvedTierIndex === 7) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 select-none drop-shadow-[0_3px_9px_rgba(16,185,129,0.5)] ${className}`}
        aria-label="Emerald Tier Badge"
      >
        <defs>
          <linearGradient id={`${uid}-em-gd`} x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="50%" stopColor="#EAB308" />
            <stop offset="100%" stopColor="#854D0E" />
          </linearGradient>
          <linearGradient id={`${uid}-em-gn`} x1="18" y1="14" x2="46" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6EE7B7" />
            <stop offset="50%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#065F46" />
          </linearGradient>
        </defs>
        {/* Emerald-Gold Feathered Wings */}
        <path d="M16 19L3 10L6 21L2 27L9 34L6 40L17 44L21 29L16 19Z" fill={`url(#${uid}-em-gn)`} stroke="#FEF08A" strokeWidth="1.3" />
        <path d="M48 19L61 10L58 21L62 27L55 34L58 40L47 44L43 29L48 19Z" fill={`url(#${uid}-em-gn)`} stroke="#FEF08A" strokeWidth="1.3" />
        {/* Golden Shield */}
        <path
          d="M32 6L50 15V32C50 44.2 42 53 32 58.5C22 53 14 44.2 14 32V15L32 6Z"
          fill={`url(#${uid}-em-gd)`}
          stroke="#064E3B"
          strokeWidth="1.4"
        />
        <path
          d="M32 11.5L45 18.5V31.5C45 41 39.2 48.2 32 52.5C24.8 48.2 19 41 19 31.5V18.5L32 11.5Z"
          fill="#064E3B"
          stroke="#A7F3D0"
          strokeWidth="1.1"
        />
        {/* Glowing Octagonal Emerald Gem */}
        <path
          d="M27 20H37L41 25V37L37 42H27L23 37V25L27 20Z"
          fill={`url(#${uid}-em-gn)`}
          stroke="#FEF08A"
          strokeWidth="1.6"
        />
        <path d="M29 23.5H35L37.5 26.5V35.5L35 38.5H29L26.5 35.5V26.5L29 23.5Z" fill="#A7F3D0" fillOpacity="0.45" />
      </svg>
    );
  }

  // Tier 8: Royal Sapphire Tier (Lv.36-40) — Crowned gold winged shield with sapphire gem & ribbons
  if (resolvedTierIndex === 8) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 select-none drop-shadow-[0_3px_10px_rgba(37,99,235,0.52)] ${className}`}
        aria-label="Royal Sapphire Tier Badge"
      >
        <defs>
          <linearGradient id={`${uid}-sp-gd`} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
          <linearGradient id={`${uid}-sp-bl`} x1="22" y1="20" x2="42" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="45%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
        </defs>
        {/* Royal Blue Ribbons */}
        <path d="M22 47L15 58L24 55L28 50Z" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="1" />
        <path d="M42 47L49 58L40 55L36 50Z" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="1" />
        {/* Golden Wings */}
        <path d="M16 21L3 11L7 22L2 28L10 35L6 41L17 45L21 30L16 21Z" fill={`url(#${uid}-sp-gd)`} stroke="#1E3A8A" strokeWidth="1.2" />
        <path d="M48 21L61 11L57 22L62 28L54 35L58 41L47 45L43 30L48 21Z" fill={`url(#${uid}-sp-gd)`} stroke="#1E3A8A" strokeWidth="1.2" />
        {/* Jeweled Royal Crown */}
        <path d="M22 15L25 7L29 12L32 5L35 12L39 7L42 15H22Z" fill={`url(#${uid}-sp-gd)`} stroke="#1E3A8A" strokeWidth="1.1" />
        <circle cx="32" cy="12" r="1.8" fill="#3B82F6" />
        {/* Shield */}
        <path
          d="M32 14L48 20V34C48 45 41.2 53 32 57.5C22.8 53 16 45 16 34V20L32 14Z"
          fill={`url(#${uid}-sp-gd)`}
          stroke="#1E3A8A"
          strokeWidth="1.4"
        />
        <path
          d="M32 19L43.5 23.5V33.5C43.5 41.8 38.6 48.2 32 51.8C25.4 48.2 20.5 41.8 20.5 33.5V23.5L32 19Z"
          fill="#0F172A"
          stroke="#93C5FD"
          strokeWidth="1.1"
        />
        {/* Faceted Sapphire Gem */}
        <path d="M32 22L40 28.5V39.5L32 46L24 39.5V28.5L32 22Z" fill={`url(#${uid}-sp-bl)`} stroke="#FEF08A" strokeWidth="1.5" />
        <path d="M32 25.5L36.5 30V38L32 42.5L27.5 38V30L32 25.5Z" fill="#BFDBFE" fillOpacity="0.45" />
      </svg>
    );
  }

  // Tier 9: Diamond Crown Tier (Lv.41-45) — Crowned white-winged gold shield with brilliant diamond
  if (resolvedTierIndex === 9) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        className={`shrink-0 select-none drop-shadow-[0_3px_11px_rgba(99,102,241,0.52)] ${className}`}
        aria-label="Diamond Crown Tier Badge"
      >
        <defs>
          <linearGradient id={`${uid}-dc-gd`} x1="12" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
          <linearGradient id={`${uid}-dc-wg`} x1="4" y1="12" x2="22" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#E0F2FE" />
            <stop offset="100%" stopColor="#93C5FD" />
          </linearGradient>
          <linearGradient id={`${uid}-dc-dm`} x1="22" y1="24" x2="42" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor="#BAE6FD" />
            <stop offset="100%" stopColor="#818CF8" />
          </linearGradient>
        </defs>
        {/* White-Silver Angel Wings */}
        <path d="M17 20L2 9L6 21L1 27L9 35L5 42L17 46L22 30L17 20Z" fill={`url(#${uid}-dc-wg)`} stroke="#60A5FA" strokeWidth="1.2" />
        <path d="M47 20L62 9L58 21L63 27L55 35L59 42L47 46L42 30L47 20Z" fill={`url(#${uid}-dc-wg)`} stroke="#60A5FA" strokeWidth="1.2" />
        {/* Royal Gold Crown */}
        <path d="M20 17L23 7L28 13L32 5L36 13L41 7L44 17H20Z" fill={`url(#${uid}-dc-gd)`} stroke="#92400E" strokeWidth="1.2" />
        <circle cx="32" cy="5" r="2" fill="#E0F2FE" />
        {/* Gold Shield */}
        <path
          d="M32 15L49 21V35C49 46 41.5 53.8 32 58.5C22.5 53.8 15 46 15 35V21L32 15Z"
          fill={`url(#${uid}-dc-gd)`}
          stroke="#92400E"
          strokeWidth="1.4"
        />
        <path
          d="M32 19.5L44.5 24V34.5C44.5 43 39 49.2 32 53C25 49.2 19.5 43 19.5 34.5V24L32 19.5Z"
          fill="#E0F2FE"
          stroke="#FFFFFF"
          strokeWidth="1.2"
        />
        {/* Brilliant-Cut Faceted Diamond */}
        <path d="M25 26H39L43 32L32 46L21 32L25 26Z" fill={`url(#${uid}-dc-dm)`} stroke="#FFFFFF" strokeWidth="1.4" />
        <path d="M21 32H43M25 26L28 32L32 46L36 32L39 26" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.9" />
      </svg>
    );
  }

  // Tier 10: Emperor Legend Tier (Lv.46-50) — Majestic golden winged royal purple dome crown
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`shrink-0 select-none drop-shadow-[0_4px_12px_rgba(245,158,11,0.58)] ${className}`}
      aria-label="Emperor Legend Tier Badge"
    >
      <defs>
        <linearGradient id={`${uid}-el-gd`} x1="4" y1="6" x2="60" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="35%" stopColor="#FACC15" />
          <stop offset="70%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id={`${uid}-el-pr`} x1="20" y1="16" x2="44" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C084FC" />
          <stop offset="50%" stopColor="#7E22CE" />
          <stop offset="100%" stopColor="#3B0764" />
        </linearGradient>
      </defs>
      {/* Royal Purple & Gold Lower Ribbons */}
      <path d="M22 45L14 58L24 54L29 48Z" fill="#7E22CE" stroke="#FDE047" strokeWidth="1.1" />
      <path d="M42 45L50 58L40 54L35 48Z" fill="#7E22CE" stroke="#FDE047" strokeWidth="1.1" />
      {/* Grand Sweeping Imperial Golden Wings */}
      <path d="M18 26L2 10L6 23L1 29L10 37L6 44L19 48L24 34L18 26Z" fill={`url(#${uid}-el-gd)`} stroke="#92400E" strokeWidth="1.2" />
      <path d="M46 26L62 10L58 23L63 29L54 37L58 44L45 48L40 34L46 26Z" fill={`url(#${uid}-el-gd)`} stroke="#92400E" strokeWidth="1.2" />
      {/* Imperial Velvet Crown Dome */}
      <path d="M18 33C18 20 24 14 32 14C40 14 46 20 46 33H18Z" fill={`url(#${uid}-el-pr)`} stroke="#FDE047" strokeWidth="1.5" />
      {/* Crown Arches & Cross Finial */}
      <path d="M32 6V14M29 9H35" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M32 14V33M24 17C26 22 26 28 25 33M40 17C38 22 38 28 39 33" stroke="#FDE047" strokeWidth="1.6" />
      {/* Jeweled Imperial Crown Band */}
      <rect x="17" y="32" width="30" height="8" rx="3" fill={`url(#${uid}-el-gd)`} stroke="#78350F" strokeWidth="1.3" />
      <circle cx="24" cy="36" r="1.8" fill="#A855F7" />
      <circle cx="32" cy="36" r="2.2" fill="#E11D48" />
      <circle cx="40" cy="36" r="1.8" fill="#A855F7" />
      {/* Bottom Amethyst Crest Medallion */}
      <path d="M32 41L38 48L32 56L26 48L32 41Z" fill="#A855F7" stroke="#FEF08A" strokeWidth="1.6" />
      <path d="M32 44.5L35 48L32 52L29 48L32 44.5Z" fill="#F3E8FF" fillOpacity="0.7" />
    </svg>
  );
};

export default VipTierEmblem;
