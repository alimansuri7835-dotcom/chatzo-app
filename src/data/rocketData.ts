import { RocketTierConfig, RocketGlobalLeaderboardEntry, RocketGlobalNotification } from '../types';

export const ROCKET_TIERS: RocketTierConfig[] = [
  {
    tier: 1,
    name: 'Rocket Level 1 • 2 Lakh (Neon Blaze)',
    subtitle: 'Signature Cyber Pink & 2 Lakh Gifting Unlock',
    coinCost: 200000,
    diamondPool: 20000,
    diamondsPerUser: 600,
    durationSeconds: 5,
    themeColor: '#d946ef', // Neon Fuchsia / Pink
    accentColor: '#a855f7', // Neon Purple
    glowColor: '#ec4899', // Hot Pink
    bgGradient: 'from-fuchsia-950/80 via-purple-950/70 to-black/90',
    rocketIcon: '🚀',
    badge: 'LV.1 • 2 LAKH',
    effectType: 'standard_cinematic',
    description:
      'Tier 1 Rocket fueled at 2 Lakh (200,000) gifting. Obsidian body with neon magenta glowing crown & CHATZO typography with diamond rain.',
  },
  {
    tier: 2,
    name: 'Rocket Level 2 • 5 Lakh (Cyber Azure)',
    subtitle: 'Electric Cyan & 5 Lakh Gifting Unlock',
    coinCost: 500000,
    diamondPool: 50000,
    diamondsPerUser: 1500,
    durationSeconds: 5,
    themeColor: '#06b6d4', // Cyan
    accentColor: '#8b5cf6', // Violet
    glowColor: '#38bdf8', // Sky Blue
    bgGradient: 'from-cyan-950/80 via-blue-950/70 to-purple-950/90',
    rocketIcon: '🛸',
    badge: 'LV.2 • 5 LAKH',
    effectType: 'plasma_azure',
    description:
      'Tier 2 Rocket fueled at 5 Lakh (500,000) gifting. Dual-spectrum azure & violet neon trims, plasma thrusters, and 50,000 diamond drop pool.',
  },
  {
    tier: 3,
    name: 'Rocket Level 3 • 10 Lakh (Cosmic Royal)',
    subtitle: 'Deep Royal Blue, Imperial Gold & 10 Lakh Gifting',
    coinCost: 1000000,
    diamondPool: 120000,
    diamondsPerUser: 3500,
    durationSeconds: 5,
    themeColor: '#3b82f6', // Royal Blue
    accentColor: '#f59e0b', // Imperial Gold
    glowColor: '#a855f7', // Royal Purple
    bgGradient: 'from-blue-950/85 via-indigo-950/75 to-purple-950/90',
    rocketIcon: '👑',
    badge: 'LV.3 • 10 LAKH',
    effectType: 'cosmic_shockwave',
    description:
      'Tier 3 Rocket fueled at 10 Lakh (1,000,000) gifting. Expanding sonic shockwaves, 24K gold accents, and 120,000 diamond rain.',
  },
  {
    tier: 4,
    name: 'Rocket Level 4 • 25 Lakh (Diamond Nebula)',
    subtitle: 'Quad Boosters, Diamond Armor & 25 Lakh Gifting',
    coinCost: 2500000,
    diamondPool: 300000,
    diamondsPerUser: 8000,
    durationSeconds: 5,
    themeColor: '#eab308', // Gold
    accentColor: '#ec4899', // Diamond Neon Pink
    glowColor: '#38bdf8', // Diamond Sparkle
    bgGradient: 'from-amber-950/85 via-rose-950/75 to-purple-950/90',
    rocketIcon: '💎',
    badge: 'LV.4 • 25 LAKH',
    effectType: 'diamond_starlight',
    description:
      'Tier 4 Rocket fueled at 25 Lakh (2,500,000) gifting. Diamond crystal armor, hyper-velocity light trails, and 300,000 diamond drops.',
  },
  {
    tier: 5,
    name: 'Rocket Level 5 • 50 Lakh (Imperial Supernova)',
    subtitle: 'Supreme Sovereign Rocket & 50 Lakh Gifting Unlock',
    coinCost: 5000000,
    diamondPool: 750000,
    diamondsPerUser: 20000,
    durationSeconds: 5,
    themeColor: '#f59e0b', // Pure 24K Gold
    accentColor: '#f43f5e', // Imperial Magenta
    glowColor: '#e0e7ff', // Crystal Diamond
    bgGradient: 'from-yellow-950/90 via-fuchsia-950/80 to-purple-950/95',
    rocketIcon: '🪐',
    badge: 'LV.5 • 50 LAKH MEGA',
    effectType: 'supernova_hyperdrive',
    description:
      'The ultimate sovereign rocket fueled at 50 Lakh (5,000,000) gifting. Detonates a full supernova explosion with 750,000 diamond rain across the broad!',
  },
];

export const INITIAL_GLOBAL_ROCKET_LEADERBOARD: RocketGlobalLeaderboardEntry[] = [];

export const INITIAL_GLOBAL_ROCKET_NOTIFICATIONS: RocketGlobalNotification[] = [];
