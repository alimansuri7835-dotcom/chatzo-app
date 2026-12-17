export interface RoomBackgroundItem {
  id: string;
  name: string;
  nameHindi?: string;
  description: string;
  price: number; // In coins (0 = Free)
  category:
    | 'Luxury & Royal'
    | 'Romantic & Dreamy'
    | 'Party & Club'
    | 'Dynamic Animated'
    | 'Sci-Fi & Cyber';
  thumbnail: string;
  effectType: string;
  badge?: string;
  tag: string;
  tier: string;
  accent: string;
  textColor: string;
  borderColor: string;
  glowColor: string;
  isPopular?: boolean;
  isNew?: boolean;
  officialOnly?: boolean;
  colors: string[];
}

/**
 * Known legacy/missing wallpaper URLs that no longer exist on disk.
 * Used to sanitize persisted Firestore/localStorage room records so broken images never render.
 */
const BROKEN_LEGACY_WALLPAPER_URLS = new Set<string>([
  '/assets/aistudio/download__1__26481f6b.jpg',
  '/assets/aistudio/download__2__2a077e55.jpg',
  '/assets/aistudio/download_b6494746.jpg',
  '/assets/aistudio/_______________________________________________________________________________________H5____________PNG___________360d1715.jpg',
  '/assets/aistudio/download__5__6dd1c738.jpg',
  '/assets/aistudio/download__10__82edb62a.jpg',
  '/assets/aistudio/_____________________________________98519fa4.jpg',
  '/assets/aistudio/Champagne_Boho_Background_Design___578f97e2.jpg',
  '/assets/aistudio/download__6__ad2e7d83.jpg',
  '/assets/aistudio/download__7__f191bb95.jpg',
  '/assets/aistudio/download__4__27013e90.jpg',
  '/assets/aistudio/download__8__9b9ca1b7.jpg',
  '/assets/aistudio/download__3__5bdd3905.jpg',
]);

/**
 * Exclusive Chatroom Backgrounds strictly reserved for Chatzo Official Chatroom (Main Admin ID: 78350001)
 */
export const OFFICIAL_ROOM_BACKGROUNDS_CATALOG: RoomBackgroundItem[] = [
  {
    id: 'bg-official-gala-palace',
    name: 'Official Gala Palace',
    nameHindi: 'ऑफिशियल गाला पैलेस',
    description: 'Exclusive Official Chatroom royal gala backdrop with golden palace lights and festive splendour.',
    price: 0,
    category: 'Luxury & Royal',
    thumbnail: '/assets/home/gala_hero_banner.jpg',
    effectType: 'official-gala-palace',
    badge: 'OFFICIAL 👑',
    tag: 'OFFICIAL 78350001',
    tier: 'OFFICIAL',
    accent: 'from-amber-500 to-yellow-500',
    textColor: 'text-amber-100',
    borderColor: 'border-amber-400/60',
    glowColor: 'rgba(245,158,11,0.55)',
    isPopular: true,
    isNew: true,
    officialOnly: true,
    colors: ['#78350f', '#d97706', '#fde047'],
  },
  {
    id: 'bg-official-royal-throne',
    name: 'Official Royal Throne',
    nameHindi: 'ऑफिशियल रॉयल थ्रोन',
    description: 'Exclusive Official Chatroom sunlit rose-gold imperial throne room with grand pillars.',
    price: 0,
    category: 'Luxury & Royal',
    thumbnail: '/assets/home/card_theme_royal_throne.jpg',
    effectType: 'official-royal-throne',
    badge: 'OFFICIAL 🌟',
    tag: 'OFFICIAL 78350001',
    tier: 'OFFICIAL',
    accent: 'from-amber-400 to-rose-500',
    textColor: 'text-amber-100',
    borderColor: 'border-amber-300/60',
    glowColor: 'rgba(251,191,36,0.55)',
    isPopular: true,
    isNew: true,
    officialOnly: true,
    colors: ['#92400e', '#f59e0b', '#fecdd3'],
  },
  {
    id: 'bg-official-starlight-court',
    name: 'Official Starlight Court',
    nameHindi: 'ऑफिशियल स्टारलाइट कोर्ट',
    description: 'Exclusive Official Chatroom midnight royal palace courtyard shimmering beneath golden stars.',
    price: 0,
    category: 'Dynamic Animated',
    thumbnail: '/assets/home/card_theme_starlight_palace.jpg',
    effectType: 'official-starlight-court',
    badge: 'OFFICIAL ✨',
    tag: 'OFFICIAL 78350001',
    tier: 'OFFICIAL',
    accent: 'from-indigo-500 to-amber-400',
    textColor: 'text-indigo-100',
    borderColor: 'border-indigo-400/60',
    glowColor: 'rgba(99,102,241,0.55)',
    isPopular: true,
    isNew: true,
    officialOnly: true,
    colors: ['#1e1b4b', '#4338ca', '#facc15'],
  },
  {
    id: 'bg-official-aurora-prism',
    name: 'Official Aurora Prism',
    nameHindi: 'ऑफिशियल ऑरोरा प्रिज्म',
    description: 'Exclusive Official Chatroom pearl-gold crystal prism stage bathed in soft royal radiance.',
    price: 0,
    category: 'Romantic & Dreamy',
    thumbnail: '/assets/home/card_theme_aurora_crystal.jpg',
    effectType: 'official-aurora-prism',
    badge: 'OFFICIAL 💎',
    tag: 'OFFICIAL 78350001',
    tier: 'OFFICIAL',
    accent: 'from-violet-500 to-amber-400',
    textColor: 'text-purple-100',
    borderColor: 'border-purple-400/60',
    glowColor: 'rgba(139,92,246,0.5)',
    isPopular: true,
    isNew: true,
    officialOnly: true,
    colors: ['#581c87', '#c084fc', '#fde68a'],
  },
];

export const ROOM_BACKGROUNDS_CATALOG: RoomBackgroundItem[] = [
  {
    id: 'bg-royal-crescent-palace',
    name: 'Royal Crescent Palace',
    nameHindi: 'रॉयल क्रिसेंट पैलेस',
    description: 'Ornate golden archway with glowing lanterns opening onto a starry crescent moon and palace domes.',
    price: 0,
    category: 'Luxury & Royal',
    thumbnail: '/assets/aistudio/2_774fe265.jpg',
    effectType: 'royal-crescent-palace',
    badge: 'ROYAL 🌙',
    tag: 'ROYAL',
    tier: 'FREE',
    accent: 'from-indigo-600 to-amber-400',
    textColor: 'text-amber-100',
    borderColor: 'border-amber-400/60',
    glowColor: 'rgba(251,191,36,0.55)',
    isPopular: true,
    isNew: true,
    colors: ['#1e1b4b', '#f59e0b', '#fef08a'],
  },
  {
    id: 'bg-golden-mars-canyon',
    name: 'Golden Mars Canyon',
    nameHindi: 'गोल्डन मार्स कैन्यन',
    description: 'Warm amber desert peaks glowing beneath twin ringed planets and a calm horizon stream.',
    price: 0,
    category: 'Sci-Fi & Cyber',
    thumbnail: '/assets/aistudio/1_3a037348.jpg',
    effectType: 'golden-mars-canyon',
    badge: 'NEW 🪐',
    tag: 'NEW',
    tier: 'FREE',
    accent: 'from-amber-500 to-orange-600',
    textColor: 'text-amber-100',
    borderColor: 'border-amber-400/60',
    glowColor: 'rgba(245,158,11,0.55)',
    isPopular: true,
    isNew: true,
    colors: ['#d97706', '#f59e0b', '#7c2d12'],
  },
  {
    id: 'bg-starry-meteor-sky',
    name: 'Starry Meteor Twilight',
    nameHindi: 'स्टारी मीटियोर स्काई',
    description: 'Luminous indigo-violet twilight sky filled with shooting stars above serene forest silhouettes.',
    price: 0,
    category: 'Romantic & Dreamy',
    thumbnail: '/assets/aistudio/3_c76ba368.jpg',
    effectType: 'starry-meteor-sky',
    badge: 'METEOR ✨',
    tag: 'NEW',
    tier: 'FREE',
    accent: 'from-blue-600 to-fuchsia-500',
    textColor: 'text-sky-100',
    borderColor: 'border-sky-400/60',
    glowColor: 'rgba(99,102,241,0.55)',
    isPopular: true,
    isNew: true,
    colors: ['#1d4ed8', '#7c3aed', '#e879f9'],
  },
  {
    id: 'bg-pink-love-galaxy',
    name: 'Pink Love Galaxy',
    nameHindi: 'पिंक लव गैलेक्सी',
    description: 'Dreamy magenta starry sky with glowing meteor trails and twin ringed couple planets.',
    price: 0,
    category: 'Romantic & Dreamy',
    thumbnail: '/assets/aistudio/4_580f5bdd.jpg',
    effectType: 'pink-love-galaxy',
    badge: 'COUPLE 💖',
    tag: 'NEW',
    tier: 'FREE',
    accent: 'from-pink-500 to-fuchsia-600',
    textColor: 'text-pink-100',
    borderColor: 'border-pink-400/60',
    glowColor: 'rgba(236,72,153,0.55)',
    isPopular: true,
    isNew: true,
    colors: ['#be185d', '#ec4899', '#f9a8d4'],
  },
  {
    id: 'bg-mystic-moon-canyon',
    name: 'Mystic Moon Canyon',
    nameHindi: 'मिस्टिक मून कैन्यन',
    description: 'Starlit purple canyon illuminated by twin moons, shooting stars, and a glowing turquoise river.',
    price: 0,
    category: 'Dynamic Animated',
    thumbnail: '/assets/aistudio/5_c4ac6712.jpg',
    effectType: 'mystic-moon-canyon',
    badge: 'MYSTIC 🌌',
    tag: 'NEW',
    tier: 'FREE',
    accent: 'from-violet-600 to-cyan-400',
    textColor: 'text-cyan-100',
    borderColor: 'border-cyan-400/60',
    glowColor: 'rgba(6,182,212,0.55)',
    isPopular: true,
    isNew: true,
    colors: ['#312e81', '#06b6d4', '#a78bfa'],
  },
  {
    id: 'bg-deep-blue-cosmos',
    name: 'Deep Blue Cosmos',
    nameHindi: 'डीप ब्लू कॉसमॉस',
    description: 'Deep sapphire space nebula shimmering with stardust and serene ringed ocean-blue planets.',
    price: 0,
    category: 'Sci-Fi & Cyber',
    thumbnail: '/assets/aistudio/6_e435bac3.jpg',
    effectType: 'deep-blue-cosmos',
    badge: 'COSMOS 🪐',
    tag: 'NEW',
    tier: 'FREE',
    accent: 'from-sky-600 to-blue-800',
    textColor: 'text-sky-100',
    borderColor: 'border-sky-400/60',
    glowColor: 'rgba(14,165,233,0.55)',
    isPopular: true,
    isNew: true,
    colors: ['#0c4a6e', '#0284c7', '#38bdf8'],
  },
  {
    id: 'bg-pastel-melody',
    name: 'Pastel Melody Lounge',
    nameHindi: 'पेस्टल मेलोडी लाउंज',
    description: 'Airy sky-blue and lilac music lounge illuminated by soft glowing equalizer waves.',
    price: 0,
    category: 'Party & Club',
    thumbnail: '/assets/home/card_theme_pastel_melody.jpg',
    effectType: 'pastel-melody',
    badge: 'MUSIC 🎵',
    tag: 'PARTY',
    tier: 'FREE',
    accent: 'from-sky-400 to-purple-500',
    textColor: 'text-sky-100',
    borderColor: 'border-sky-300/60',
    glowColor: 'rgba(56,189,248,0.5)',
    colors: ['#0284c7', '#818cf8', '#c084fc'],
  },
];

export const DEFAULT_ROOM_BACKGROUND = ROOM_BACKGROUNDS_CATALOG[0];
export const DEFAULT_ROOM_BACKGROUND_URL = DEFAULT_ROOM_BACKGROUND.thumbnail;

export function getRoomBackgroundFallbackGradient(colors?: string[]): string {
  if (Array.isArray(colors) && colors.length >= 2) {
    const c0 = colors[0];
    const c1 = colors[1];
    const c2 = colors[2] || colors[1];
    return `linear-gradient(135deg, ${c0} 0%, ${c1} 55%, ${c2} 100%)`;
  }
  return 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 55%, #0f172a 100%)';
}

export function isBrokenLegacyWallpaperUrl(wallpaper?: string): boolean {
  if (!wallpaper) return false;
  return BROKEN_LEGACY_WALLPAPER_URLS.has(wallpaper.trim());
}

export function sanitizeRoomWallpaperUrl(
  wallpaper?: string,
  fallbackUrl: string = DEFAULT_ROOM_BACKGROUND_URL
): string {
  if (!wallpaper) return fallbackUrl;
  const trimmed = wallpaper.trim();
  if (!trimmed || trimmed.startsWith('data:image/svg+xml') || BROKEN_LEGACY_WALLPAPER_URLS.has(trimmed)) {
    return fallbackUrl;
  }
  return trimmed;
}

export function getAvailableRoomBackgrounds(
  isOfficialRoom: boolean,
  isOfficialMainAdmin: boolean
): RoomBackgroundItem[] {
  if (isOfficialRoom && isOfficialMainAdmin) {
    return [...OFFICIAL_ROOM_BACKGROUNDS_CATALOG, ...ROOM_BACKGROUNDS_CATALOG];
  }
  return ROOM_BACKGROUNDS_CATALOG;
}

export function isOfficialOnlyBackground(idThemeOrUrl?: string): boolean {
  if (!idThemeOrUrl) return false;
  const normalized = String(idThemeOrUrl).trim().toLowerCase();
  return OFFICIAL_ROOM_BACKGROUNDS_CATALOG.some(
    (bg) =>
      bg.id.toLowerCase() === normalized ||
      bg.effectType.toLowerCase() === normalized ||
      bg.name.toLowerCase() === normalized ||
      bg.thumbnail.toLowerCase() === normalized
  );
}

export function getRoomBackgroundById(idOrTheme?: string): RoomBackgroundItem | undefined {
  if (!idOrTheme) return undefined;
  const normalized = String(idOrTheme).trim().toLowerCase();
  return [...OFFICIAL_ROOM_BACKGROUNDS_CATALOG, ...ROOM_BACKGROUNDS_CATALOG].find(
    (bg) =>
      bg.id.toLowerCase() === normalized ||
      bg.effectType.toLowerCase() === normalized ||
      bg.name.toLowerCase() === normalized
  );
}

/**
 * Returns true if the wallpaper URL is a valid room background photo (not an old SVG placeholder or broken legacy asset).
 */
export function isCustomPhotoWallpaper(wallpaper?: string): boolean {
  if (!wallpaper) return false;
  const trimmed = wallpaper.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/svg+xml')) return false;
  if (BROKEN_LEGACY_WALLPAPER_URLS.has(trimmed)) return false;
  return true;
}
