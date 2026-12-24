export const MAX_ROOM_LEVEL = 20;

export type RoomLevelTierGroupKey =
  | 'starter_bronze'
  | 'silver_iron'
  | 'gold_royal'
  | 'diamond_elite'
  | 'mythic_sovereign';

export interface RoomLevelConfig {
  level: number;
  name: string;
  tierLabel: string;
  tierGroup: RoomLevelTierGroupKey;
  requiredPoints: number;
  seatCapacity: 8 | 10 | 16 | 20;
  /** CSS gradient background for the full room card */
  cardGradient: string;
  /** Alias for cardGradient for RoomLevelCard & RoomDetailModal */
  cardBackground?: string;
  /** Decorative card border color */
  borderColor: string;
  /** Soft outer glow shadow */
  cardShadow: string;
  /** Whether the card surface is dark (light text) or light (dark text) */
  isDarkSurface: boolean;
  /** Primary & accent colors for SVG corner ornaments and background watermark */
  ornamentColor: string;
  ornamentAccent: string;
  /** Motif identifier for bespoke SVG card artwork */
  motif:
    | 'starter-lounge'
    | 'woodland-vines'
    | 'iron-rivets'
    | 'copper-scales'
    | 'bronze-wings'
    | 'gilded-filigree'
    | 'emerald-royal'
    | 'ruby-flame'
    | 'sapphire-waves'
    | 'amethyst-stars'
    | 'diamond-dragon'
    | 'onyx-geometric'
    | 'royal-damask'
    | 'titan-storm'
    | 'eternal-aura'
    | 'celestial-cosmos';
  /** Emblem metallic palette matching LV.1–LV.20 official badge reference */
  emblemPrimary: string;
  emblemSecondary: string;
  emblemGem: string;
  emblemWing: string;
  emblemShape: 'circle' | 'shield' | 'star' | 'hex' | 'diamond';
  hasCrown?: boolean;
  hasHalo?: boolean;
  hasFlameWings?: boolean;
  /** Badge pill styling */
  badgeGradient: string;
  badgeTextColor: string;
  badgeBorderColor: string;
  /** Surface typography & pill utility classes for light vs dark room cards */
  titleClass: string;
  subtitleClass: string;
  rankPillClass: string;
  onMicPillClass: string;
  seatTextClass: string;
  /** Short perk highlight shown in Room Detail / Roadmap modal */
  perkSummary: string;
}

type RawRoomLevelConfig = Omit<
  RoomLevelConfig,
  'cardBackground' | 'titleClass' | 'subtitleClass' | 'rankPillClass' | 'onMicPillClass' | 'seatTextClass'
>;

function hydrateRoomLevelConfig(raw: RawRoomLevelConfig): RoomLevelConfig {
  const dark = raw.isDarkSurface;
  return {
    ...raw,
    cardBackground: raw.cardGradient,
    titleClass: dark ? 'text-white' : 'text-[#0F172A]',
    subtitleClass: dark ? 'text-white/80' : 'text-[#475569]',
    rankPillClass: dark
      ? 'bg-white/15 text-amber-200 border border-white/25'
      : 'bg-white/80 text-indigo-700 border border-indigo-200/80',
    onMicPillClass: dark
      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
      : 'bg-emerald-50/90 text-emerald-700 border border-emerald-200',
    seatTextClass: dark ? 'text-amber-200' : 'text-indigo-700',
  };
}

export const ROOM_LEVEL_THRESHOLDS: readonly number[] = [
  0,          // Lv.0
  5000,       // Lv.1
  20000,      // Lv.2
  55000,      // Lv.3
  120000,     // Lv.4  (1,20,000)
  220000,     // Lv.5  (2,20,000)
  520000,     // Lv.6  (5,20,000 — Milestone Jump +3,00,000)
  970000,     // Lv.7  (9,70,000)
  1520000,    // Lv.8  (15,20,000 — +10,00,000 total across Lv.6→8)
  2200000,    // Lv.9  (22,00,000)
  3050000,    // Lv.10 (30,50,000)
  4100000,    // Lv.11 (41,00,000)
  5400000,    // Lv.12 (54,00,000)
  7000000,    // Lv.13 (70,00,000)
  8900000,    // Lv.14 (89,00,000)
  11100000,   // Lv.15 (1,11,00,000)
  13700000,   // Lv.16 (1,37,00,000)
  16700000,   // Lv.17 (1,67,00,000)
  20200000,   // Lv.18 (2,02,00,000)
  24200000,   // Lv.19 (2,42,00,000)
  28800000,   // Lv.20 (2,88,00,000)
] as const;

export const MAX_ROOM_POINTS = ROOM_LEVEL_THRESHOLDS[MAX_ROOM_LEVEL];

export const ROOM_LEVEL_ZERO: RoomLevelConfig = hydrateRoomLevelConfig({
  level: 0,
  name: 'Starter Lounge',
  tierLabel: 'Starter Tier',
  tierGroup: 'starter_bronze',
  requiredPoints: 0,
  seatCapacity: 8,
  cardGradient: 'linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 55%, #F1F5F9 100%)',
  borderColor: '#CBD5E1',
  cardShadow: '0 4px 16px -4px rgba(100, 116, 139, 0.14)',
  isDarkSurface: false,
  ornamentColor: '#94A3B8',
  ornamentAccent: '#64748B',
  motif: 'starter-lounge',
  emblemPrimary: '#64748B',
  emblemSecondary: '#CBD5E1',
  emblemGem: '#38BDF8',
  emblemWing: '#94A3B8',
  emblemShape: 'circle',
  badgeGradient: 'linear-gradient(135deg, #475569 0%, #64748B 100%)',
  badgeTextColor: '#FFFFFF',
  badgeBorderColor: '#CBD5E1',
  perkSummary: '8 Mic Seats • Earn 5,000 pts to reach LV.1',
});

const RAW_ROOM_LEVELS: RawRoomLevelConfig[] = [
  // =========================================================================
  // LV.1 – LV.5: STARTER & BRONZE TIER (8 Mic Seats)
  // =========================================================================
  {
    level: 1,
    name: 'Bronze Spark',
    tierLabel: 'Starter & Bronze Tier',
    tierGroup: 'starter_bronze',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[1],
    seatCapacity: 8,
    cardGradient: 'linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 55%, #FED7AA 100%)',
    borderColor: '#C27849',
    cardShadow: '0 6px 20px -6px rgba(180, 83, 9, 0.22)',
    isDarkSurface: false,
    ornamentColor: '#B45309',
    ornamentAccent: '#10B981',
    motif: 'woodland-vines',
    emblemPrimary: '#A45A32',
    emblemSecondary: '#E7A977',
    emblemGem: '#10B981',
    emblemWing: '#C87D4F',
    emblemShape: 'circle',
    badgeGradient: 'linear-gradient(135deg, #7C3D1A 0%, #B46334 60%, #D98A54 100%)',
    badgeTextColor: '#FFFBEB',
    badgeBorderColor: '#FDBA74',
    perkSummary: '8 Mic Seats • Bronze Emerald Crest',
  },
  {
    level: 2,
    name: 'Copper Crest',
    tierLabel: 'Starter & Bronze Tier',
    tierGroup: 'starter_bronze',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[2],
    seatCapacity: 8,
    cardGradient: 'linear-gradient(135deg, #FFF5EB 0%, #FDE8D7 55%, #F7D1B5 100%)',
    borderColor: '#B97856',
    cardShadow: '0 6px 20px -6px rgba(154, 52, 18, 0.22)',
    isDarkSurface: false,
    ornamentColor: '#9A5B3C',
    ornamentAccent: '#F59E0B',
    motif: 'copper-scales',
    emblemPrimary: '#9E6248',
    emblemSecondary: '#E6B99D',
    emblemGem: '#F59E0B',
    emblemWing: '#C78E70',
    emblemShape: 'circle',
    badgeGradient: 'linear-gradient(135deg, #6E3F2C 0%, #A96B4F 55%, #D9A184 100%)',
    badgeTextColor: '#FFFBEB',
    badgeBorderColor: '#FCD9BD',
    perkSummary: '8 Mic Seats • Amber Bronze Wing Crest',
  },
  {
    level: 3,
    name: 'Bronze Wing',
    tierLabel: 'Starter & Bronze Tier',
    tierGroup: 'starter_bronze',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[3],
    seatCapacity: 8,
    cardGradient: 'linear-gradient(135deg, #F8FAFC 0%, #F1E9E2 52%, #E2D3C5 100%)',
    borderColor: '#A6836B',
    cardShadow: '0 6px 20px -6px rgba(120, 80, 50, 0.22)',
    isDarkSurface: false,
    ornamentColor: '#8B654E',
    ornamentAccent: '#3B82F6',
    motif: 'bronze-wings',
    emblemPrimary: '#8C6B57',
    emblemSecondary: '#DFC5B2',
    emblemGem: '#3B82F6',
    emblemWing: '#B8957E',
    emblemShape: 'circle',
    badgeGradient: 'linear-gradient(135deg, #5C4334 0%, #94715B 55%, #C9A993 100%)',
    badgeTextColor: '#FFFFFF',
    badgeBorderColor: '#E7D3C5',
    perkSummary: '8 Mic Seats • Sapphire Bronze Crest',
  },
  {
    level: 4,
    name: 'Antique Griffin',
    tierLabel: 'Starter & Bronze Tier',
    tierGroup: 'starter_bronze',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[4],
    seatCapacity: 8,
    cardGradient: 'linear-gradient(135deg, #FEFCE8 0%, #FEF3C7 55%, #FDE68A 100%)',
    borderColor: '#CA8A04',
    cardShadow: '0 6px 22px -6px rgba(161, 98, 7, 0.26)',
    isDarkSurface: false,
    ornamentColor: '#A16207',
    ornamentAccent: '#EC4899',
    motif: 'bronze-wings',
    emblemPrimary: '#B89448',
    emblemSecondary: '#F3E1A5',
    emblemGem: '#EC4899',
    emblemWing: '#D9C386',
    emblemShape: 'circle',
    badgeGradient: 'linear-gradient(135deg, #71521A 0%, #B48B36 55%, #E7CA78 100%)',
    badgeTextColor: '#FFFBEB',
    badgeBorderColor: '#FDE68A',
    perkSummary: '8 Mic Seats • Ruby Antique Gold Crest',
  },
  {
    level: 5,
    name: 'Gilded Wyvern',
    tierLabel: 'Starter & Bronze Tier',
    tierGroup: 'starter_bronze',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[5],
    seatCapacity: 8,
    cardGradient: 'linear-gradient(135deg, #FFFBEB 0%, #FDE68A 55%, #F59E0B 100%)',
    borderColor: '#D97706',
    cardShadow: '0 8px 24px -6px rgba(217, 119, 6, 0.30)',
    isDarkSurface: false,
    ornamentColor: '#B45309',
    ornamentAccent: '#F97316',
    motif: 'gilded-filigree',
    emblemPrimary: '#C47E1A',
    emblemSecondary: '#FBD277',
    emblemGem: '#F97316',
    emblemWing: '#E2A336',
    emblemShape: 'circle',
    badgeGradient: 'linear-gradient(135deg, #78350F 0%, #C27412 55%, #F5B335 100%)',
    badgeTextColor: '#FFFBEB',
    badgeBorderColor: '#FCD34D',
    perkSummary: '8 Mic Seats • Topaz Gilded Crest (Next: 10 Seats!)',
  },

  // =========================================================================
  // LV.6 – LV.8: SILVER & IRON GOLEM TIER (10 Mic Seats)
  // =========================================================================
  {
    level: 6,
    name: 'Silver Sentinel',
    tierLabel: 'Silver & Iron Golem Tier',
    tierGroup: 'silver_iron',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[6],
    seatCapacity: 10,
    cardGradient: 'linear-gradient(135deg, #F8FAFC 0%, #E2E8F0 55%, #CBD5E1 100%)',
    borderColor: '#64748B',
    cardShadow: '0 8px 24px -6px rgba(71, 85, 105, 0.28)',
    isDarkSurface: false,
    ornamentColor: '#475569',
    ornamentAccent: '#10B981',
    motif: 'iron-rivets',
    emblemPrimary: '#64748B',
    emblemSecondary: '#E2E8F0',
    emblemGem: '#10B981',
    emblemWing: '#CBD5E1',
    emblemShape: 'shield',
    badgeGradient: 'linear-gradient(135deg, #334155 0%, #64748B 55%, #94A3B8 100%)',
    badgeTextColor: '#FFFFFF',
    badgeBorderColor: '#E2E8F0',
    perkSummary: 'Unlocks 10 Mic Seats! • Silver Emerald Shield',
  },
  {
    level: 7,
    name: 'Iron Golem',
    tierLabel: 'Silver & Iron Golem Tier',
    tierGroup: 'silver_iron',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[7],
    seatCapacity: 10,
    cardGradient: 'linear-gradient(135deg, #F1F5F9 0%, #DBEAFE 55%, #BFDBFE 100%)',
    borderColor: '#475569',
    cardShadow: '0 8px 24px -6px rgba(37, 99, 235, 0.24)',
    isDarkSurface: false,
    ornamentColor: '#334155',
    ornamentAccent: '#2563EB',
    motif: 'iron-rivets',
    emblemPrimary: '#475569',
    emblemSecondary: '#CBD5E1',
    emblemGem: '#2563EB',
    emblemWing: '#D4AF37',
    emblemShape: 'shield',
    badgeGradient: 'linear-gradient(135deg, #1E293B 0%, #475569 55%, #94A3B8 100%)',
    badgeTextColor: '#F8FAFC',
    badgeBorderColor: '#93C5FD',
    perkSummary: '10 Mic Seats • Armored Sapphire Golem Shield',
  },
  {
    level: 8,
    name: 'Platinum Vanguard',
    tierLabel: 'Silver & Iron Golem Tier',
    tierGroup: 'silver_iron',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[8],
    seatCapacity: 10,
    cardGradient: 'linear-gradient(135deg, #FAF5FF 0%, #EDE9FE 55%, #DDD6FE 100%)',
    borderColor: '#7C3AED',
    cardShadow: '0 8px 24px -6px rgba(124, 58, 237, 0.28)',
    isDarkSurface: false,
    ornamentColor: '#6D28D9',
    ornamentAccent: '#A855F7',
    motif: 'amethyst-stars',
    emblemPrimary: '#6B7280',
    emblemSecondary: '#F3E8FF',
    emblemGem: '#A855F7',
    emblemWing: '#D8B4FE',
    emblemShape: 'shield',
    badgeGradient: 'linear-gradient(135deg, #3B0764 0%, #6D28D9 52%, #C084FC 100%)',
    badgeTextColor: '#FFFFFF',
    badgeBorderColor: '#E9D5FF',
    perkSummary: '10 Mic Seats • Amethyst Platinum Crest (Next: 16 Seats!)',
  },

  // =========================================================================
  // LV.9 – LV.12: GOLD & ROYAL GRAND TIER (16 Mic Seats)
  // =========================================================================
  {
    level: 9,
    name: 'Golden Sovereign',
    tierLabel: 'Gold & Royal Grand Tier',
    tierGroup: 'gold_royal',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[9],
    seatCapacity: 16,
    cardGradient: 'linear-gradient(135deg, #FEF9C3 0%, #FDE047 50%, #F59E0B 100%)',
    borderColor: '#D97706',
    cardShadow: '0 10px 26px -6px rgba(217, 119, 6, 0.34)',
    isDarkSurface: false,
    ornamentColor: '#92400E',
    ornamentAccent: '#DC2626',
    motif: 'royal-damask',
    emblemPrimary: '#D97706',
    emblemSecondary: '#FEF08A',
    emblemGem: '#EF4444',
    emblemWing: '#FACC15',
    emblemShape: 'shield',
    badgeGradient: 'linear-gradient(135deg, #92400E 0%, #D97706 55%, #FACC15 100%)',
    badgeTextColor: '#FFFBEB',
    badgeBorderColor: '#FEF08A',
    perkSummary: 'Unlocks 16 Mic Seats! • Royal Gold Ruby Shield',
  },
  {
    level: 10,
    name: 'Royal Crown',
    tierLabel: 'Gold & Royal Grand Tier',
    tierGroup: 'gold_royal',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[10],
    seatCapacity: 16,
    cardGradient: 'linear-gradient(135deg, #451A03 0%, #92400E 52%, #D97706 100%)',
    borderColor: '#FACC15',
    cardShadow: '0 10px 28px -6px rgba(202, 138, 4, 0.42)',
    isDarkSurface: true,
    ornamentColor: '#FDE047',
    ornamentAccent: '#14B8A6',
    motif: 'royal-damask',
    emblemPrimary: '#CA8A04',
    emblemSecondary: '#FEF08A',
    emblemGem: '#14B8A6',
    emblemWing: '#FDE047',
    emblemShape: 'shield',
    hasCrown: true,
    badgeGradient: 'linear-gradient(135deg, #78350F 0%, #CA8A04 50%, #FDE047 100%)',
    badgeTextColor: '#FFFBEB',
    badgeBorderColor: '#FEF08A',
    perkSummary: '16 Mic Seats • Crowned Royal Gold Emerald Crest',
  },
  {
    level: 11,
    name: 'Grand Star Crest',
    tierLabel: 'Gold & Royal Grand Tier',
    tierGroup: 'gold_royal',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[11],
    seatCapacity: 16,
    cardGradient: 'linear-gradient(135deg, #422006 0%, #854D0E 52%, #CA8A04 100%)',
    borderColor: '#FDE047',
    cardShadow: '0 10px 28px -6px rgba(234, 179, 8, 0.44)',
    isDarkSurface: true,
    ornamentColor: '#FEF08A',
    ornamentAccent: '#38BDF8',
    motif: 'gilded-filigree',
    emblemPrimary: '#D97706',
    emblemSecondary: '#FEF9C3',
    emblemGem: '#0EA5E9',
    emblemWing: '#FDE047',
    emblemShape: 'star',
    badgeGradient: 'linear-gradient(135deg, #713F12 0%, #D97706 50%, #FDE047 100%)',
    badgeTextColor: '#FFFBEB',
    badgeBorderColor: '#FEF08A',
    perkSummary: '16 Mic Seats • Radiant Golden Star Crest',
  },
  {
    level: 12,
    name: 'Rose Gold Imperial',
    tierLabel: 'Gold & Royal Grand Tier',
    tierGroup: 'gold_royal',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[12],
    seatCapacity: 16,
    cardGradient: 'linear-gradient(135deg, #4C1D24 0%, #9F433D 52%, #E29578 100%)',
    borderColor: '#FDBA74',
    cardShadow: '0 10px 28px -6px rgba(190, 80, 60, 0.42)',
    isDarkSurface: true,
    ornamentColor: '#FED7AA',
    ornamentAccent: '#F43F5E',
    motif: 'royal-damask',
    emblemPrimary: '#C26D53',
    emblemSecondary: '#FDE2C8',
    emblemGem: '#E11D48',
    emblemWing: '#F5B097',
    emblemShape: 'shield',
    hasCrown: true,
    badgeGradient: 'linear-gradient(135deg, #7C2D12 0%, #C26D53 55%, #FDBA74 100%)',
    badgeTextColor: '#FFFBEB',
    badgeBorderColor: '#FED7AA',
    perkSummary: '16 Mic Seats • Crowned Rose-Gold Crest (Next: 20 Seats!)',
  },

  // =========================================================================
  // LV.13 – LV.16: DIAMOND & ELITE CHAMPION TIER (20 Mic Seats)
  // =========================================================================
  {
    level: 13,
    name: 'Crystal Vanguard',
    tierLabel: 'Diamond & Elite Champion Tier',
    tierGroup: 'diamond_elite',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[13],
    seatCapacity: 20,
    cardGradient: 'linear-gradient(135deg, #082F49 0%, #0369A1 52%, #38BDF8 100%)',
    borderColor: '#7DD3FC',
    cardShadow: '0 12px 30px -6px rgba(14, 165, 233, 0.44)',
    isDarkSurface: true,
    ornamentColor: '#BAE6FD',
    ornamentAccent: '#FDE047',
    motif: 'diamond-dragon',
    emblemPrimary: '#0284C7',
    emblemSecondary: '#E0F2FE',
    emblemGem: '#38BDF8',
    emblemWing: '#7DD3FC',
    emblemShape: 'shield',
    badgeGradient: 'linear-gradient(135deg, #0C4A6E 0%, #0284C7 52%, #38BDF8 100%)',
    badgeTextColor: '#F0F9FF',
    badgeBorderColor: '#BAE6FD',
    perkSummary: 'Unlocks 20 Mic Seats! • Ice Diamond Winged Shield',
  },
  {
    level: 14,
    name: 'Glacial Champion',
    tierLabel: 'Diamond & Elite Champion Tier',
    tierGroup: 'diamond_elite',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[14],
    seatCapacity: 20,
    cardGradient: 'linear-gradient(135deg, #0F172A 0%, #1D4ED8 52%, #60A5FA 100%)',
    borderColor: '#93C5FD',
    cardShadow: '0 12px 30px -6px rgba(37, 99, 235, 0.44)',
    isDarkSurface: true,
    ornamentColor: '#BFDBFE',
    ornamentAccent: '#A855F7',
    motif: 'titan-storm',
    emblemPrimary: '#2563EB',
    emblemSecondary: '#DBEAFE',
    emblemGem: '#A855F7',
    emblemWing: '#93C5FD',
    emblemShape: 'shield',
    badgeGradient: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 52%, #60A5FA 100%)',
    badgeTextColor: '#EFF6FF',
    badgeBorderColor: '#BFDBFE',
    perkSummary: '20 Mic Seats • Faceted Glacial Crystal Shield',
  },
  {
    level: 15,
    name: 'Amethyst Sovereign',
    tierLabel: 'Diamond & Elite Champion Tier',
    tierGroup: 'diamond_elite',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[15],
    seatCapacity: 20,
    cardGradient: 'linear-gradient(135deg, #2E1065 0%, #6D28D9 52%, #A855F7 100%)',
    borderColor: '#D8B4FE',
    cardShadow: '0 12px 30px -6px rgba(147, 51, 234, 0.48)',
    isDarkSurface: true,
    ornamentColor: '#E9D5FF',
    ornamentAccent: '#FACC15',
    motif: 'amethyst-stars',
    emblemPrimary: '#7C3AED',
    emblemSecondary: '#F3E8FF',
    emblemGem: '#FACC15',
    emblemWing: '#C084FC',
    emblemShape: 'hex',
    hasCrown: true,
    badgeGradient: 'linear-gradient(135deg, #3B0764 0%, #7C3AED 52%, #C084FC 100%)',
    badgeTextColor: '#FAF5FF',
    badgeBorderColor: '#E9D5FF',
    perkSummary: '20 Mic Seats • Crowned Amethyst Diamond Crest',
  },
  {
    level: 16,
    name: 'Celestial Halo',
    tierLabel: 'Diamond & Elite Champion Tier',
    tierGroup: 'diamond_elite',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[16],
    seatCapacity: 20,
    cardGradient: 'linear-gradient(135deg, #064E3B 0%, #0284C7 50%, #67E8F9 100%)',
    borderColor: '#67E8F9',
    cardShadow: '0 12px 32px -6px rgba(6, 182, 212, 0.48)',
    isDarkSurface: true,
    ornamentColor: '#A5F3FC',
    ornamentAccent: '#FDE047',
    motif: 'diamond-dragon',
    emblemPrimary: '#06B6D4',
    emblemSecondary: '#ECFEFF',
    emblemGem: '#FDE047',
    emblemWing: '#67E8F9',
    emblemShape: 'diamond',
    hasHalo: true,
    badgeGradient: 'linear-gradient(135deg, #155E75 0%, #0891B2 50%, #38BDF8 100%)',
    badgeTextColor: '#ECFEFF',
    badgeBorderColor: '#A5F3FC',
    perkSummary: '20 Mic Seats • Haloed Angelic Diamond Shield',
  },

  // =========================================================================
  // LV.17 – LV.20: MYTHIC & SOVEREIGN TIER (20 Mic Seats)
  // =========================================================================
  {
    level: 17,
    name: 'Mythic Phoenix',
    tierLabel: 'Mythic & Emperor Grand Tier',
    tierGroup: 'mythic_sovereign',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[17],
    seatCapacity: 20,
    cardGradient: 'linear-gradient(135deg, #1E1B4B 0%, #7E22CE 48%, #F97316 100%)',
    borderColor: '#FDBA74',
    cardShadow: '0 12px 34px -6px rgba(168, 85, 247, 0.52)',
    isDarkSurface: true,
    ornamentColor: '#FDE68A',
    ornamentAccent: '#FB7185',
    motif: 'ruby-flame',
    emblemPrimary: '#9333EA',
    emblemSecondary: '#FDE68A',
    emblemGem: '#F43F5E',
    emblemWing: '#F97316',
    emblemShape: 'shield',
    hasCrown: true,
    hasFlameWings: true,
    badgeGradient: 'linear-gradient(135deg, #3B0764 0%, #9333EA 48%, #EA580C 100%)',
    badgeTextColor: '#FFFBEB',
    badgeBorderColor: '#FDBA74',
    perkSummary: '20 Mic Seats • Cosmic Phoenix Crowned Crest',
  },
  {
    level: 18,
    name: 'Solar Emperor',
    tierLabel: 'Mythic & Emperor Grand Tier',
    tierGroup: 'mythic_sovereign',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[18],
    seatCapacity: 20,
    cardGradient: 'linear-gradient(135deg, #1E1B4B 0%, #4338CA 45%, #F59E0B 100%)',
    borderColor: '#FDE047',
    cardShadow: '0 12px 34px -6px rgba(245, 158, 11, 0.50)',
    isDarkSurface: true,
    ornamentColor: '#FEF08A',
    ornamentAccent: '#38BDF8',
    motif: 'eternal-aura',
    emblemPrimary: '#F59E0B',
    emblemSecondary: '#FEF9C3',
    emblemGem: '#38BDF8',
    emblemWing: '#FDE047',
    emblemShape: 'circle',
    hasCrown: true,
    hasHalo: true,
    badgeGradient: 'linear-gradient(135deg, #312E81 0%, #B45309 50%, #FACC15 100%)',
    badgeTextColor: '#FFFBEB',
    badgeBorderColor: '#FEF08A',
    perkSummary: '20 Mic Seats • Solar Starburst Emperor Halo',
  },
  {
    level: 19,
    name: 'Grand Sovereign',
    tierLabel: 'Grand Sovereign Mythic Tier',
    tierGroup: 'mythic_sovereign',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[19],
    seatCapacity: 20,
    cardGradient: 'linear-gradient(135deg, #450A0A 0%, #991B1B 48%, #D97706 100%)',
    borderColor: '#FCD34D',
    cardShadow: '0 14px 36px -6px rgba(220, 38, 38, 0.50)',
    isDarkSurface: true,
    ornamentColor: '#FDE68A',
    ornamentAccent: '#F43F5E',
    motif: 'royal-damask',
    emblemPrimary: '#B91C1C',
    emblemSecondary: '#FEF3C7',
    emblemGem: '#EF4444',
    emblemWing: '#FACC15',
    emblemShape: 'shield',
    hasCrown: true,
    badgeGradient: 'linear-gradient(135deg, #7F1D1D 0%, #B45309 52%, #FDE047 100%)',
    badgeTextColor: '#FFFBEB',
    badgeBorderColor: '#FDE68A',
    perkSummary: '20 Mic Seats • Sovereign Golden Angel Wings Crest',
  },
  {
    level: 20,
    name: 'Ultimate Sovereign',
    tierLabel: 'Ultimate Sovereign Crown Crest',
    tierGroup: 'mythic_sovereign',
    requiredPoints: ROOM_LEVEL_THRESHOLDS[20],
    seatCapacity: 20,
    cardGradient: 'linear-gradient(135deg, #1E1B4B 0%, #9D174D 38%, #EA580C 72%, #FACC15 100%)',
    borderColor: '#FEF08A',
    cardShadow: '0 14px 40px -6px rgba(245, 158, 11, 0.58)',
    isDarkSurface: true,
    ornamentColor: '#FEF08A',
    ornamentAccent: '#38BDF8',
    motif: 'celestial-cosmos',
    emblemPrimary: '#F59E0B',
    emblemSecondary: '#FFFFFF',
    emblemGem: '#38BDF8',
    emblemWing: '#FB923C',
    emblemShape: 'diamond',
    hasCrown: true,
    hasHalo: true,
    hasFlameWings: true,
    badgeGradient: 'linear-gradient(135deg, #7C2D12 0%, #DB2777 35%, #F59E0B 70%, #FDE047 100%)',
  badgeTextColor: '#FFFFFF',
    badgeBorderColor: '#FEF08A',
    perkSummary: '20 Mic Seats • MAX LV.20 Sovereign Halo Flame Crest',
  },
];

export const ROOM_LEVELS: RoomLevelConfig[] = RAW_ROOM_LEVELS.map(hydrateRoomLevelConfig);

export function clampRoomLevel(level: number = 0): number {
  const num = Math.floor(Number(level) || 0);
  return Math.min(MAX_ROOM_LEVEL, Math.max(0, num));
}

export function getRoomRequiredPointsForLevel(level: number = 0): number {
  const clamped = clampRoomLevel(level);
  return ROOM_LEVEL_THRESHOLDS[clamped] ?? 0;
}

export function getRoomNextLevelExp(level: number = 0): number {
  const clamped = clampRoomLevel(level);
  if (clamped >= MAX_ROOM_LEVEL) {
    return MAX_ROOM_POINTS;
  }
  return ROOM_LEVEL_THRESHOLDS[clamped + 1] ?? MAX_ROOM_POINTS;
}

export function getRoomLevelConfig(level: number = 0): RoomLevelConfig {
  const clamped = clampRoomLevel(level);
  if (clamped === 0) return ROOM_LEVEL_ZERO;
  return ROOM_LEVELS[clamped - 1] || ROOM_LEVEL_ZERO;
}

export interface RoomLevelProgressResult {
  currentLevel: number;
  nextLevel: number;
  currentPoints: number;
  currentLevelPoints: number;
  nextLevelPoints: number;
  pointsRemaining: number;
  progressPercent: number;
  isMaxLevel: boolean;
  seatCapacity: 8 | 10 | 16 | 20;
  config: RoomLevelConfig;
  nextConfig: RoomLevelConfig;
}

/**
 * Returns the highest valid non-negative cumulative room XP stored across `roomPoints` and `exp`,
 * ensuring a stale `0` in one field never hides or resets accumulated XP in the other.
 */
export function getSafeRoomPoints(
  data?: { roomPoints?: number | string | null; exp?: number | string | null } | null
): number {
  if (!data) return 0;
  const rp = Number(data.roomPoints);
  const exp = Number(data.exp);
  const validRp = Number.isFinite(rp) && rp > 0 ? Math.floor(rp) : 0;
  const validExp = Number.isFinite(exp) && exp > 0 ? Math.floor(exp) : 0;
  return Math.max(validRp, validExp);
}

/**
 * Pure cumulative calculation for Chatzo Room Levels (Lv.0 to Lv.20)
 */
export function calculateRoomLevelProgress(roomPointsInput: number = 0): RoomLevelProgressResult {
  const currentPoints = Math.max(0, Math.floor(Number(roomPointsInput) || 0));

  let currentLevel = 0;
  for (let lvl = MAX_ROOM_LEVEL; lvl >= 0; lvl--) {
    if (currentPoints >= ROOM_LEVEL_THRESHOLDS[lvl]) {
      currentLevel = lvl;
      break;
    }
  }

  const isMaxLevel = currentLevel >= MAX_ROOM_LEVEL;
  const nextLevel = isMaxLevel ? MAX_ROOM_LEVEL : currentLevel + 1;
  const currentLevelPoints = ROOM_LEVEL_THRESHOLDS[currentLevel] ?? 0;
  const nextLevelPoints = ROOM_LEVEL_THRESHOLDS[nextLevel] ?? MAX_ROOM_POINTS;
  const pointsRemaining = isMaxLevel ? 0 : Math.max(0, nextLevelPoints - currentPoints);

  const span = Math.max(1, nextLevelPoints - currentLevelPoints);
  const gainedInSpan = Math.max(0, currentPoints - currentLevelPoints);
  const progressPercent = isMaxLevel
    ? 100
    : Math.min(100, Math.max(0, Math.round((gainedInSpan / span) * 100)));

  const config = getRoomLevelConfig(currentLevel);
  const nextConfig = getRoomLevelConfig(nextLevel);

  return {
    currentLevel,
    nextLevel,
    currentPoints,
    currentLevelPoints,
    nextLevelPoints,
    pointsRemaining,
    progressPercent,
    isMaxLevel,
    seatCapacity: config.seatCapacity,
    config,
    nextConfig,
  };
}

// =========================================================================
// UNIFIED 0/5 ROOM POINT TASKS & DIFFICULTY TIERS (Lv.0–5 → Lv.13–20)
// =========================================================================
export type RoomDailyTaskId =
  | 'daily_room_gifts'
  | 'combined_room_time'
  | 'unique_room_joins'
  | 'host_daily_gift'
  | 'chest_box_open';

export interface RoomDailyTaskDefinition {
  id: RoomDailyTaskId;
  title: string;
  shortLabel: string;
  description: string;
  target: number;
  unit: string;
  rewardPoints: number;
  isPerActionBonus?: boolean;
  icon: 'gift' | 'clock' | 'users' | 'crown' | 'chest';
}

export interface RoomTaskDifficultyTier {
  key: 'easy' | 'medium' | 'hard' | 'elite';
  label: string;
  levelRangeLabel: string;
  seatLabel: string;
  tasks: RoomDailyTaskDefinition[];
}

export function getRoomTaskDifficultyTier(roomLevel: number = 0): RoomTaskDifficultyTier {
  const lvl = clampRoomLevel(roomLevel);

  if (lvl <= 5) {
    return {
      key: 'easy',
      label: 'Starter & Bronze Tier',
      levelRangeLabel: 'Lv.0 – Lv.5',
      seatLabel: '8 Seats',
      tasks: [
        {
          id: 'daily_room_gifts',
          title: '24h Room Diamond Gift Target',
          shortLabel: 'Room Gifts',
          description: 'Receive 2,000 diamonds in gifts inside this room within 24 hours.',
          target: 2000,
          unit: 'diamonds',
          rewardPoints: 200,
          icon: 'gift',
        },
        {
          id: 'combined_room_time',
          title: 'Combined Multi-User Room Time',
          shortLabel: 'Combined Time',
          description: 'Accumulate 500 combined active minutes across all users in the room (e.g. 5 users × 10 min = 50 min).',
          target: 500,
          unit: 'min',
          rewardPoints: 200,
          icon: 'clock',
        },
        {
          id: 'unique_room_joins',
          title: 'Unique Room Joins',
          shortLabel: 'Unique Joins',
          description: 'Have 5 unique users join the chatroom during the current 24h cycle.',
          target: 5,
          unit: 'users',
          rewardPoints: 100,
          icon: 'users',
        },
        {
          id: 'host_daily_gift',
          title: 'Host Daily Diamond Gift',
          shortLabel: 'Host Gift',
          description: 'Room host sends 1,000 diamonds in gifts during the current 24h cycle.',
          target: 1000,
          unit: 'diamonds',
          rewardPoints: 200,
          icon: 'crown',
        },
        {
          id: 'chest_box_open',
          title: 'Treasure Chest Box Open',
          shortLabel: 'Chest Box',
          description: 'Open 1 Treasure Chest Box in this chatroom (+250 room XP on task completion).',
          target: 1,
          unit: 'chest',
          rewardPoints: 250,
          icon: 'chest',
        },
      ],
    };
  }

  if (lvl <= 8) {
    return {
      key: 'medium',
      label: 'Silver & Iron Golem Tier',
      levelRangeLabel: 'Lv.6 – Lv.8',
      seatLabel: '10 Seats',
      tasks: [
        {
          id: 'daily_room_gifts',
          title: '24h Room Diamond Gift Target',
          shortLabel: 'Room Gifts',
          description: 'Receive 10,000 diamonds in gifts inside this room within 24 hours.',
          target: 10000,
          unit: 'diamonds',
          rewardPoints: 600,
          icon: 'gift',
        },
        {
          id: 'combined_room_time',
          title: 'Combined Multi-User Room Time',
          shortLabel: 'Combined Time',
          description: 'Accumulate 1,200 combined active minutes across all users in the room.',
          target: 1200,
          unit: 'min',
          rewardPoints: 500,
          icon: 'clock',
        },
        {
          id: 'unique_room_joins',
          title: 'Unique Room Joins',
          shortLabel: 'Unique Joins',
          description: 'Have 12 unique users join the chatroom during the current 24h cycle.',
          target: 12,
          unit: 'users',
          rewardPoints: 300,
          icon: 'users',
        },
        {
          id: 'host_daily_gift',
          title: 'Host Daily Diamond Gift',
          shortLabel: 'Host Gift',
          description: 'Room host sends 3,000 diamonds in gifts during the current 24h cycle.',
          target: 3000,
          unit: 'diamonds',
          rewardPoints: 500,
          icon: 'crown',
        },
        {
          id: 'chest_box_open',
          title: 'Treasure Chest Box Open',
          shortLabel: 'Chest Box',
          description: 'Open 1 Treasure Chest Box in this chatroom (+600 room XP on task completion).',
          target: 1,
          unit: 'chest',
          rewardPoints: 600,
          icon: 'chest',
        },
      ],
    };
  }

  if (lvl <= 12) {
    return {
      key: 'hard',
      label: 'Gold & Royal Grand Tier',
      levelRangeLabel: 'Lv.9 – Lv.12',
      seatLabel: '16 Seats',
      tasks: [
        {
          id: 'daily_room_gifts',
          title: '24h Room Diamond Gift Target',
          shortLabel: 'Room Gifts',
          description: 'Receive 35,000 diamonds in gifts inside this room within 24 hours.',
          target: 35000,
          unit: 'diamonds',
          rewardPoints: 1500,
          icon: 'gift',
        },
        {
          id: 'combined_room_time',
          title: 'Combined Multi-User Room Time',
          shortLabel: 'Combined Time',
          description: 'Accumulate 2,500 combined active minutes across all users in the room.',
          target: 2500,
          unit: 'min',
          rewardPoints: 1200,
          icon: 'clock',
        },
        {
          id: 'unique_room_joins',
          title: 'Unique Room Joins',
          shortLabel: 'Unique Joins',
          description: 'Have 25 unique users join the chatroom during the current 24h cycle.',
          target: 25,
          unit: 'users',
          rewardPoints: 750,
          icon: 'users',
        },
        {
          id: 'host_daily_gift',
          title: 'Host Daily Diamond Gift',
          shortLabel: 'Host Gift',
          description: 'Room host sends 8,000 diamonds in gifts during the current 24h cycle.',
          target: 8000,
          unit: 'diamonds',
          rewardPoints: 1200,
          icon: 'crown',
        },
        {
          id: 'chest_box_open',
          title: 'Treasure Chest Box Open',
          shortLabel: 'Chest Box',
          description: 'Open 2 Treasure Chest Boxes in this chatroom (+1,500 room XP on task completion).',
          target: 2,
          unit: 'chests',
          rewardPoints: 1500,
          icon: 'chest',
        },
      ],
    };
  }

  return {
    key: 'elite',
    label: 'Diamond & Mythic Elite Tier',
    levelRangeLabel: 'Lv.13 – Lv.20',
    seatLabel: '20 Seats',
    tasks: [
      {
        id: 'daily_room_gifts',
        title: '24h Room Diamond Gift Target',
        shortLabel: 'Room Gifts',
        description: 'Receive 1,00,000 diamonds in gifts inside this room within 24 hours.',
        target: 100000,
        unit: 'diamonds',
        rewardPoints: 3500,
        icon: 'gift',
      },
      {
        id: 'combined_room_time',
        title: 'Combined Multi-User Room Time',
        shortLabel: 'Combined Time',
        description: 'Accumulate 5,000 combined active minutes across all users in the room.',
        target: 5000,
        unit: 'min',
        rewardPoints: 2500,
        icon: 'clock',
      },
      {
        id: 'unique_room_joins',
        title: 'Unique Room Joins',
        shortLabel: 'Unique Joins',
        description: 'Have 50 unique users join the chatroom during the current 24h cycle.',
        target: 50,
        unit: 'users',
        rewardPoints: 1500,
        icon: 'users',
      },
      {
        id: 'host_daily_gift',
        title: 'Host Daily Diamond Gift',
        shortLabel: 'Host Gift',
        description: 'Room host sends 20,000 diamonds in gifts during the current 24h cycle.',
        target: 20000,
        unit: 'diamonds',
        rewardPoints: 2500,
        icon: 'crown',
      },
      {
        id: 'chest_box_open',
        title: 'Treasure Chest Box Open',
        shortLabel: 'Chest Box',
        description: 'Open 3 Treasure Chest Boxes in this chatroom (+3,500 room XP on task completion).',
        target: 3,
        unit: 'chests',
        rewardPoints: 3500,
        icon: 'chest',
      },
    ],
  };
}
