export type MonthlyTopCategory =
  | 'monthly_recharge'
  | 'monthly_tournament'
  | 'monthly_broad_owner';

export type MonthlyTopRank = 1 | 2 | 3;

export const MONTHLY_TOP_FRAMES_VIDEO_URL =
  '/assets/aistudio/eslamusser_ssspin.io_1796471924_0bd57103.mp4';

export interface MonthlyTopRibbonOverlay {
  text: 'TOP1' | 'TOP2' | 'TOP3';
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
  centerY: number;
  plaqueGradient: [string, string, string];
  borderColor: string;
  textGradient: [string, string];
  strokeColor: string;
}

export interface MonthlyTopFrameConfig {
  frameId: string;
  category: MonthlyTopCategory;
  rank: MonthlyTopRank;
  /** Grid row inside 3x3 sprite video: 0 = Top (Recharge), 1 = Middle (Tournament), 2 = Bottom (Broad Owner) */
  row: 0 | 1 | 2;
  /** Grid col inside 3x3 sprite video: 1 = Center (1st), 0 = Left (2nd), 2 = Right (3rd) */
  col: 0 | 1 | 2;
  title: string;
  shortLabel: string;
  categoryLabel: string;
  /** Circular DP center X (%) inside the frame canvas */
  dpCenterX: number;
  /** Circular DP center Y (%) inside the frame canvas */
  dpCenterY: number;
  /** Circular DP diameter (%) relative to frame wrapper */
  dpDiameterPct: number;
  /** Scale adjustment for the animated video frame overlay */
  frameScale: number;
  borderClass: string;
  badgeTextClass: string;
  accentGradient: string;
  /** Cleanly replaces the source video's bottom ribbon label with TOP1 (Center), TOP2 (Left), or TOP3 (Right) */
  ribbonOverlay: MonthlyTopRibbonOverlay;
}

export const MONTHLY_TOP_FRAMES: MonthlyTopFrameConfig[] = [
  /* ━━━━━━━━━━ ROW 0 (TOP 3): MONTHLY TOP 3 RECHARGE ━━━━━━━━━━ */
  // Center = TOP1 (1st Recharge)
  {
    frameId: 'frame-monthly-recharge-1',
    category: 'monthly_recharge',
    rank: 1,
    row: 0,
    col: 1,
    title: 'Monthly Top 1 Recharge',
    shortLabel: 'TOP1 Recharge',
    categoryLabel: 'Monthly Top 3 Recharge',
    dpCenterX: 50,
    dpCenterY: 48,
    dpDiameterPct: 54,
    frameScale: 1.24,
    borderClass: 'border-amber-400/80',
    badgeTextClass: 'text-amber-300',
    accentGradient: 'from-amber-400 via-yellow-300 to-red-500',
    ribbonOverlay: {
      text: 'TOP1',
      leftPct: 29,
      topPct: 77.2,
      widthPct: 42,
      heightPct: 12.6,
      centerY: 83.6,
      plaqueGradient: ['#b91c1c', '#881313', '#520707'],
      borderColor: 'rgba(253, 224, 71, 0.7)',
      textGradient: ['#fffbeb', '#fde047'],
      strokeColor: '#3b0509',
    },
  },
  // Left = TOP2 (2nd Recharge)
  {
    frameId: 'frame-monthly-recharge-2',
    category: 'monthly_recharge',
    rank: 2,
    row: 0,
    col: 0,
    title: 'Monthly Top 2 Recharge',
    shortLabel: 'TOP2 Recharge',
    categoryLabel: 'Monthly Top 3 Recharge',
    dpCenterX: 50,
    dpCenterY: 48,
    dpDiameterPct: 54,
    frameScale: 1.24,
    borderClass: 'border-orange-400/75',
    badgeTextClass: 'text-orange-300',
    accentGradient: 'from-orange-400 via-amber-400 to-yellow-300',
    ribbonOverlay: {
      text: 'TOP2',
      leftPct: 29,
      topPct: 77.2,
      widthPct: 42,
      heightPct: 12.6,
      centerY: 83.6,
      plaqueGradient: ['#7c1d10', '#541008', '#330804'],
      borderColor: 'rgba(251, 191, 36, 0.72)',
      textGradient: ['#fffbeb', '#fcd34d'],
      strokeColor: '#290503',
    },
  },
  // Right = TOP3 (3rd Recharge)
  {
    frameId: 'frame-monthly-recharge-3',
    category: 'monthly_recharge',
    rank: 3,
    row: 0,
    col: 2,
    title: 'Monthly Top 3 Recharge',
    shortLabel: 'TOP3 Recharge',
    categoryLabel: 'Monthly Top 3 Recharge',
    dpCenterX: 50,
    dpCenterY: 48,
    dpDiameterPct: 54,
    frameScale: 1.24,
    borderClass: 'border-rose-400/75',
    badgeTextClass: 'text-rose-300',
    accentGradient: 'from-rose-500 via-orange-400 to-emerald-400',
    ribbonOverlay: {
      text: 'TOP3',
      leftPct: 29.5,
      topPct: 73.2,
      widthPct: 41,
      heightPct: 12.4,
      centerY: 79.4,
      plaqueGradient: ['#dc2626', '#991b1b', '#5e0a0a'],
      borderColor: 'rgba(253, 224, 71, 0.7)',
      textGradient: ['#fffbeb', '#fde047'],
      strokeColor: '#3b0509',
    },
  },

  /* ━━━━━━━━━━ ROW 1 (CENTER 3): MONTHLY TOP 3 TOURNAMENT USER ━━━━━━━━━━ */
  // Center = TOP1 (1st Tournament)
  {
    frameId: 'frame-monthly-tournament-1',
    category: 'monthly_tournament',
    rank: 1,
    row: 1,
    col: 1,
    title: 'Monthly Top 1 Tournament',
    shortLabel: 'TOP1 Tournament',
    categoryLabel: 'Monthly Top 3 Tournament',
    dpCenterX: 50,
    dpCenterY: 48,
    dpDiameterPct: 54,
    frameScale: 1.24,
    borderClass: 'border-fuchsia-400/80',
    badgeTextClass: 'text-fuchsia-300',
    accentGradient: 'from-fuchsia-500 via-amber-300 to-purple-500',
    ribbonOverlay: {
      text: 'TOP1',
      leftPct: 29,
      topPct: 77.2,
      widthPct: 42,
      heightPct: 12.6,
      centerY: 83.6,
      plaqueGradient: ['#a21caf', '#7e22ce', '#4c1d95'],
      borderColor: 'rgba(240, 171, 252, 0.78)',
      textGradient: ['#fffbeb', '#fde047'],
      strokeColor: '#2e1065',
    },
  },
  // Left = TOP2 (2nd Tournament)
  {
    frameId: 'frame-monthly-tournament-2',
    category: 'monthly_tournament',
    rank: 2,
    row: 1,
    col: 0,
    title: 'Monthly Top 2 Tournament',
    shortLabel: 'TOP2 Tournament',
    categoryLabel: 'Monthly Top 3 Tournament',
    dpCenterX: 50,
    dpCenterY: 48,
    dpDiameterPct: 54,
    frameScale: 1.24,
    borderClass: 'border-amber-400/75',
    badgeTextClass: 'text-amber-300',
    accentGradient: 'from-amber-500 via-orange-400 to-red-500',
    ribbonOverlay: {
      text: 'TOP2',
      leftPct: 29,
      topPct: 77.2,
      widthPct: 42,
      heightPct: 12.6,
      centerY: 83.6,
      plaqueGradient: ['#b91c1c', '#991b1b', '#5c0a0a'],
      borderColor: 'rgba(251, 191, 36, 0.75)',
      textGradient: ['#fffbeb', '#fcd34d'],
      strokeColor: '#3b0509',
    },
  },
  // Right = TOP3 (3rd Tournament)
  {
    frameId: 'frame-monthly-tournament-3',
    category: 'monthly_tournament',
    rank: 3,
    row: 1,
    col: 2,
    title: 'Monthly Top 3 Tournament',
    shortLabel: 'TOP3 Tournament',
    categoryLabel: 'Monthly Top 3 Tournament',
    dpCenterX: 50,
    dpCenterY: 48,
    dpDiameterPct: 54,
    frameScale: 1.24,
    borderClass: 'border-purple-400/75',
    badgeTextClass: 'text-purple-300',
    accentGradient: 'from-purple-500 via-pink-400 to-slate-200',
    ribbonOverlay: {
      text: 'TOP3',
      leftPct: 29.5,
      topPct: 73.2,
      widthPct: 41,
      heightPct: 12.4,
      centerY: 79.4,
      plaqueGradient: ['#9333ea', '#701a75', '#4a044e'],
      borderColor: 'rgba(232, 121, 249, 0.75)',
      textGradient: ['#fffbeb', '#f5d0fe'],
      strokeColor: '#3b0764',
    },
  },

  /* ━━━━━━━━━━ ROW 2 (BOTTOM 3): MONTHLY TOP 3 BROAD OWNER ━━━━━━━━━━ */
  // Center = TOP1 (1st Broad Owner)
  {
    frameId: 'frame-monthly-broad-owner-1',
    category: 'monthly_broad_owner',
    rank: 1,
    row: 2,
    col: 1,
    title: 'Monthly Top 1 Broad Owner',
    shortLabel: 'TOP1 Broad Owner',
    categoryLabel: 'Monthly Top 3 Broad Owner',
    dpCenterX: 50,
    dpCenterY: 48,
    dpDiameterPct: 54,
    frameScale: 1.24,
    borderClass: 'border-emerald-400/80',
    badgeTextClass: 'text-emerald-300',
    accentGradient: 'from-emerald-400 via-slate-200 to-teal-500',
    ribbonOverlay: {
      text: 'TOP1',
      leftPct: 29,
      topPct: 77.2,
      widthPct: 42,
      heightPct: 12.6,
      centerY: 83.6,
      plaqueGradient: ['#15803d', '#166534', '#052e16'],
      borderColor: 'rgba(134, 239, 172, 0.78)',
      textGradient: ['#fffbeb', '#fde047'],
      strokeColor: '#052e16',
    },
  },
  // Left = TOP2 (2nd Broad Owner)
  {
    frameId: 'frame-monthly-broad-owner-2',
    category: 'monthly_broad_owner',
    rank: 2,
    row: 2,
    col: 0,
    title: 'Monthly Top 2 Broad Owner',
    shortLabel: 'TOP2 Broad Owner',
    categoryLabel: 'Monthly Top 3 Broad Owner',
    dpCenterX: 50,
    dpCenterY: 48,
    dpDiameterPct: 54,
    frameScale: 1.24,
    borderClass: 'border-violet-400/75',
    badgeTextClass: 'text-violet-300',
    accentGradient: 'from-amber-400 via-violet-500 to-purple-600',
    ribbonOverlay: {
      text: 'TOP2',
      leftPct: 29,
      topPct: 77.2,
      widthPct: 42,
      heightPct: 12.6,
      centerY: 83.6,
      plaqueGradient: ['#7e22ce', '#581c87', '#3b0764'],
      borderColor: 'rgba(251, 191, 36, 0.75)',
      textGradient: ['#fffbeb', '#fcd34d'],
      strokeColor: '#2e1065',
    },
  },
  // Right = TOP3 (3rd Broad Owner)
  {
    frameId: 'frame-monthly-broad-owner-3',
    category: 'monthly_broad_owner',
    rank: 3,
    row: 2,
    col: 2,
    title: 'Monthly Top 3 Broad Owner',
    shortLabel: 'TOP3 Broad Owner',
    categoryLabel: 'Monthly Top 3 Broad Owner',
    dpCenterX: 50,
    dpCenterY: 48,
    dpDiameterPct: 54,
    frameScale: 1.24,
    borderClass: 'border-lime-400/75',
    badgeTextClass: 'text-lime-300',
    accentGradient: 'from-lime-400 via-emerald-400 to-amber-400',
    ribbonOverlay: {
      text: 'TOP3',
      leftPct: 29.5,
      topPct: 73.2,
      widthPct: 41,
      heightPct: 12.4,
      centerY: 79.4,
      plaqueGradient: ['#4d7c0f', '#15803d', '#14532d'],
      borderColor: 'rgba(190, 242, 100, 0.78)',
      textGradient: ['#fffbeb', '#fde047'],
      strokeColor: '#14532d',
    },
  },
];

export const MONTHLY_TOP_FRAME_BY_ID: Record<string, MonthlyTopFrameConfig> =
  MONTHLY_TOP_FRAMES.reduce((acc, item) => {
    acc[item.frameId] = item;
    return acc;
  }, {} as Record<string, MonthlyTopFrameConfig>);

export const MONTHLY_TOP_CATEGORIES: {
  id: MonthlyTopCategory;
  title: string;
  shortTitle: string;
  icon: string;
  description: string;
  /** Podium display order: Left (#2), Center (#1), Right (#3) */
  podiumFrames: [MonthlyTopFrameConfig, MonthlyTopFrameConfig, MonthlyTopFrameConfig];
}[] = [
  {
    id: 'monthly_recharge',
    title: 'Monthly Top 3 Recharge',
    shortTitle: 'Top Recharge',
    icon: '💎',
    description: 'Top 3 highest INR / Diamond recharge supporters of the month',
    podiumFrames: [
      MONTHLY_TOP_FRAME_BY_ID['frame-monthly-recharge-2'],
      MONTHLY_TOP_FRAME_BY_ID['frame-monthly-recharge-1'],
      MONTHLY_TOP_FRAME_BY_ID['frame-monthly-recharge-3'],
    ],
  },
  {
    id: 'monthly_tournament',
    title: 'Monthly Top 3 Tournament User',
    shortTitle: 'Top Tournament',
    icon: '🏆',
    description: 'Top 3 highest tournament contributors & event champions of the month',
    podiumFrames: [
      MONTHLY_TOP_FRAME_BY_ID['frame-monthly-tournament-2'],
      MONTHLY_TOP_FRAME_BY_ID['frame-monthly-tournament-1'],
      MONTHLY_TOP_FRAME_BY_ID['frame-monthly-tournament-3'],
    ],
  },
  {
    id: 'monthly_broad_owner',
    title: 'Monthly Top 3 Broad Owner',
    shortTitle: 'Top Broad Owner',
    icon: '🎙️',
    description: 'Top 3 most active voice broadcast room owners of the month',
    podiumFrames: [
      MONTHLY_TOP_FRAME_BY_ID['frame-monthly-broad-owner-2'],
      MONTHLY_TOP_FRAME_BY_ID['frame-monthly-broad-owner-1'],
      MONTHLY_TOP_FRAME_BY_ID['frame-monthly-broad-owner-3'],
    ],
  },
];

export function resolveMonthlyTopFrame(
  frameId?: string | null
): MonthlyTopFrameConfig | null {
  if (!frameId) return null;
  return MONTHLY_TOP_FRAME_BY_ID[frameId] || null;
}

export function getMonthlyTopFrame(
  category: MonthlyTopCategory,
  rank: MonthlyTopRank
): MonthlyTopFrameConfig {
  return (
    MONTHLY_TOP_FRAMES.find((f) => f.category === category && f.rank === rank) ||
    MONTHLY_TOP_FRAMES[0]
  );
}
