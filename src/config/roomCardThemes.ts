import { Room } from '../types';
import { calculateRoomLevelProgress, clampRoomLevel, getSafeRoomPoints } from './roomLevels';

export interface PartyCardThemePreset {
  id: string;
  name: string;
  subtitle: string;
  imageUrl: string;
  /** Outer ornate metallic frame border color */
  borderColor: string;
  /** Secondary highlight for inner corner jewel accents */
  accentColor: string;
  /** Outer drop glow shadow */
  shadow: string;
  /** Whether text should use dark or light styling */
  isDark: boolean;
  /** Title text color class */
  titleClass: string;
  /** User count text color class */
  countClass: string;
  /** Left readability scrim gradient */
  scrimGradient: string;
  /** Minimum recommended level tag (all free/selectable in Room Settings) */
  tierTag: string;
  /** Clean royal gradient fallback shown if the card banner image ever fails to load */
  fallbackGradient: string;
}

export const PARTY_CARD_THEMES: PartyCardThemePreset[] = [
  {
    id: 'pastel-melody',
    name: 'Pastel Melody',
    subtitle: 'Sky-blue & lilac glass equalizer',
    imageUrl: '/assets/home/card_theme_pastel_melody.jpg',
    borderColor: '#38BDF8',
    accentColor: '#A855F7',
    shadow: '0 6px 20px -4px rgba(56, 189, 248, 0.28)',
    isDark: false,
    titleClass: 'text-[#8B2CF5]',
    countClass: 'text-[#1E1B4B]',
    scrimGradient:
      'linear-gradient(90deg, rgba(240,249,255,0.72) 0%, rgba(245,243,255,0.34) 52%, rgba(255,255,255,0.02) 100%)',
    tierTag: 'LV.0 – LV.5',
    fallbackGradient: 'linear-gradient(135deg, #E0F2FE 0%, #EDE9FE 55%, #F5D0FE 100%)',
  },
  {
    id: 'aurora-crystal',
    name: 'Aurora Crystal',
    subtitle: 'Pearl-gold winged crystal prism',
    imageUrl: '/assets/home/card_theme_aurora_crystal.jpg',
    borderColor: '#D97706',
    accentColor: '#FDE047',
    shadow: '0 6px 22px -4px rgba(217, 119, 6, 0.30)',
    isDark: false,
    titleClass: 'text-[#7C3AED]',
    countClass: 'text-[#1E1B4B]',
    scrimGradient:
      'linear-gradient(90deg, rgba(255,251,235,0.74) 0%, rgba(254,243,199,0.28) 50%, rgba(255,255,255,0.02) 100%)',
    tierTag: 'LV.6 – LV.8',
    fallbackGradient: 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 50%, #E9D5FF 100%)',
  },
  {
    id: 'royal-throne',
    name: 'Royal Palace Throne',
    subtitle: 'Sunlit rose-gold imperial hall',
    imageUrl: '/assets/home/card_theme_royal_throne.jpg',
    borderColor: '#38BDF8',
    accentColor: '#F59E0B',
    shadow: '0 8px 24px -4px rgba(245, 158, 11, 0.34)',
    isDark: false,
    titleClass: 'text-[#B45309]',
    countClass: 'text-[#1E1B4B]',
    scrimGradient:
      'linear-gradient(90deg, rgba(255,248,235,0.76) 0%, rgba(254,226,226,0.32) 50%, rgba(255,255,255,0.0) 100%)',
    tierTag: 'LV.9 – LV.12',
    fallbackGradient: 'linear-gradient(135deg, #FEF3C7 0%, #FECDD3 55%, #FDE68A 100%)',
  },
  {
    id: 'starlight-palace',
    name: 'Starlight Courtyard',
    subtitle: 'Midnight golden star palace',
    imageUrl: '/assets/home/card_theme_starlight_palace.jpg',
    borderColor: '#818CF8',
    accentColor: '#FACC15',
    shadow: '0 10px 26px -4px rgba(49, 46, 129, 0.44)',
    isDark: true,
    titleClass: 'text-[#FDE68A]',
    countClass: 'text-white',
    scrimGradient:
      'linear-gradient(90deg, rgba(15,10,40,0.72) 0%, rgba(15,10,40,0.34) 55%, rgba(15,10,40,0.12) 100%)',
    tierTag: 'LV.13 – LV.20',
    fallbackGradient: 'linear-gradient(135deg, #1E1B4B 0%, #312E81 55%, #4C1D95 100%)',
  },
  {
    id: 'royal-crown-stage',
    name: 'Royal Crescent Palace',
    subtitle: 'Golden archway & starry crescent domes',
    imageUrl: '/assets/aistudio/2_774fe265.jpg',
    borderColor: '#F59E0B',
    accentColor: '#FEF08A',
    shadow: '0 8px 24px -4px rgba(245, 158, 11, 0.38)',
    isDark: true,
    titleClass: 'text-[#FEF08A]',
    countClass: 'text-white',
    scrimGradient:
      'linear-gradient(90deg, rgba(28,15,4,0.76) 0%, rgba(28,15,4,0.36) 55%, rgba(28,15,4,0.14) 100%)',
    tierTag: 'ROYAL',
    fallbackGradient: 'linear-gradient(135deg, #1E1B4B 0%, #78350F 55%, #D97706 100%)',
  },
  {
    id: 'velvet-rose-gold',
    name: 'Pink Love Galaxy',
    subtitle: 'Dreamy magenta stars & couple planets',
    imageUrl: '/assets/aistudio/4_580f5bdd.jpg',
    borderColor: '#FB7185',
    accentColor: '#FDE68A',
    shadow: '0 8px 24px -4px rgba(225, 29, 72, 0.36)',
    isDark: true,
    titleClass: 'text-[#FFE4E6]',
    countClass: 'text-white',
    scrimGradient:
      'linear-gradient(90deg, rgba(64,10,28,0.76) 0%, rgba(64,10,28,0.34) 56%, rgba(64,10,28,0.12) 100%)',
    tierTag: 'ROMANTIC',
    fallbackGradient: 'linear-gradient(135deg, #831843 0%, #BE185D 55%, #EC4899 100%)',
  },
  {
    id: 'amethyst-silk-luxe',
    name: 'Mystic Moon Canyon',
    subtitle: 'Twin moons & glowing turquoise river',
    imageUrl: '/assets/aistudio/5_c4ac6712.jpg',
    borderColor: '#C084FC',
    accentColor: '#FDE047',
    shadow: '0 8px 24px -4px rgba(147, 51, 234, 0.38)',
    isDark: true,
    titleClass: 'text-[#F3E8FF]',
    countClass: 'text-white',
    scrimGradient:
      'linear-gradient(90deg, rgba(38,10,68,0.74) 0%, rgba(38,10,68,0.32) 56%, rgba(38,10,68,0.10) 100%)',
    tierTag: 'VIP',
    fallbackGradient: 'linear-gradient(135deg, #312E81 0%, #6D28D9 55%, #0891B2 100%)',
  },
  {
    id: 'cyber-concert-arena',
    name: 'Deep Blue Cosmos',
    subtitle: 'Sapphire nebula & ringed ocean planet',
    imageUrl: '/assets/aistudio/6_e435bac3.jpg',
    borderColor: '#22D3EE',
    accentColor: '#F43F5E',
    shadow: '0 8px 24px -4px rgba(6, 182, 212, 0.38)',
    isDark: true,
    titleClass: 'text-[#CFFAFE]',
    countClass: 'text-white',
    scrimGradient:
      'linear-gradient(90deg, rgba(8,20,38,0.78) 0%, rgba(8,20,38,0.38) 55%, rgba(8,20,38,0.12) 100%)',
    tierTag: 'STAGE',
    fallbackGradient: 'linear-gradient(135deg, #0C4A6E 0%, #0369A1 55%, #1E3A8A 100%)',
  },
];

/**
 * Maps a Chatzo Room Level (LV.0–LV.20) to its automatic default Party Box Theme.
 * As a room levels up, its Home card theme upgrades automatically unless the host
 * explicitly picks a custom Party Box Theme inside Room Settings.
 */
export function getDefaultCardThemeForLevel(level: number = 0): PartyCardThemePreset {
  const lvl = clampRoomLevel(level);
  if (lvl >= 17) return PARTY_CARD_THEMES[3]; // Starlight Courtyard (Mythic Sovereign)
  if (lvl >= 13) return PARTY_CARD_THEMES[1]; // Aurora Crystal (Diamond Elite)
  if (lvl >= 9) return PARTY_CARD_THEMES[2];  // Royal Palace Throne (Gold Royal)
  if (lvl >= 6) return PARTY_CARD_THEMES[1];  // Aurora Crystal (Silver & Iron)
  return PARTY_CARD_THEMES[0];                // Pastel Melody (Starter & Bronze)
}

export function getPartyCardThemeById(themeId?: string | null): PartyCardThemePreset | undefined {
  if (!themeId || themeId === 'auto') return undefined;
  return PARTY_CARD_THEMES.find((t) => t.id === themeId);
}

/**
 * Resolves the active Party Room Box Theme for a room:
 * 1) Explicit host-chosen `room.cardThemeId` (from Room Settings) if set and not 'auto'
 * 2) Automatic Room-Level-matched box theme otherwise
 */
export function resolveRoomCardTheme(room: Partial<Room>): PartyCardThemePreset {
  const explicit = getPartyCardThemeById(room.cardThemeId);
  if (explicit) return explicit;

  const effectiveLevel = clampRoomLevel(
    Math.max(
      Number(room.level ?? room.roomLevel ?? 0) || 0,
      calculateRoomLevelProgress(getSafeRoomPoints(room)).currentLevel
    )
  );
  return getDefaultCardThemeForLevel(effectiveLevel);
}

/**
 * Returns the exact official transparent 3D Room Level Badge PNG path for LV.1–LV.20.
 * Returns null for LV.0 so LV.0 renders the clean starter emblem.
 */
export function getOfficialRoomBadgeImageUrl(level: number = 0): string | null {
  const lvl = clampRoomLevel(level);
  if (lvl < 1 || lvl > 20) return null;
  return `/assets/room-badges/lv${lvl}.png`;
}

export const FUN_GAME_LABELS: Record<string, string> = {
  ludo: 'Ludo',
  sheep_fight: 'Sheep Fight',
  pool_game: 'Pool',
  fruit_cut: 'Fruit Cut',
};

/**
 * Live dynamic heat score used to auto-rank Party rooms in real time (Top 1, Top 2, Top 3...).
 * Strictly based on:
 *  - Real-time live users & seated mic users in the room right now
 *  - Daily Sending (daily gift diamonds, host daily gifts, daily senders)
 *  - Daily Gathering (daily unique user joins)
 *  - Daily Room Time (combined active minutes spent in room today)
 *  - Daily Tasks completed & daily chests opened
 *  - Live PickMe / Fun Game activity (when room has live users)
 * Room Level is intentionally EXCLUDED so an active LV.3 room always ranks above a quieter LV.6 room.
 */
export function computeRoomLiveRankScore(room: Room): number {
  const seated = Array.isArray(room.seats)
    ? room.seats.filter((s) => s && s.user !== null).length
    : 0;
  const liveOnline = Math.max(0, Number(room.onlineCount ?? 0), seated);

  const stats = room.dailyRoomStats;
  const dailyGiftDiamonds = Math.max(0, Number(stats?.dailyGiftDiamonds || 0));
  const hostDailyGifts = Math.max(0, Number(stats?.hostDailyGiftDiamonds || 0));
  const dailyUniqueJoins = Array.isArray(stats?.uniqueJoinUserIds)
    ? stats.uniqueJoinUserIds.length
    : 0;
  const dailyActiveMinutes = Math.max(0, Number(stats?.combinedActiveMinutes || 0));
  const completedDailyTasks = Array.isArray(stats?.completedTaskIds)
    ? stats.completedTaskIds.length
    : 0;
  const chestsOpenedToday = Math.max(0, Number(stats?.chestsOpenedToday || 0));
  const dailySendersCount = Array.isArray(stats?.contributors)
    ? stats.contributors.length
    : 0;

  const liveUsersScore = liveOnline * 1500 + seated * 500;
  const dailySendingScore =
    Math.min(50000, Math.floor(dailyGiftDiamonds / 5)) +
    Math.min(10000, Math.floor(hostDailyGifts / 10)) +
    dailySendersCount * 250;
  const dailyGatheringScore = dailyUniqueJoins * 350;
  const dailyTimeScore = dailyActiveMinutes * 60;
  const dailyTasksScore = completedDailyTasks * 1200 + chestsOpenedToday * 600;

  const liveModeBonus =
    liveOnline > 0
      ? room.activeFunGame
        ? 300
        : room.isPickMeActive
        ? 250
        : 0
      : 0;
  const recencyMs = Number(room.lastActivityAtMs || stats?.updatedAtMs || 0);
  const recencyBonus =
    liveOnline > 0 && recencyMs > 0 && Date.now() - recencyMs < 15 * 60 * 1000 ? 150 : 0;

  return (
    liveUsersScore +
    dailySendingScore +
    dailyGatheringScore +
    dailyTimeScore +
    dailyTasksScore +
    liveModeBonus +
    recencyBonus
  );
}
