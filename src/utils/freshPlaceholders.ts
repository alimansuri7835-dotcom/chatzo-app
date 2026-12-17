export function makeSvgDataUri(svgBody: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgBody)}`;
}

export function makeAvatarSvgDataUri(
  bg1: string,
  bg2: string,
  skinColor = '#FDE68A',
  accentColor = '#FFFFFF'
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><circle cx="60" cy="46" r="20" fill="${skinColor}" opacity="0.95"/><path d="M24 108c4-22 20-32 36-32s32 10 36 32" fill="${accentColor}" opacity="0.9"/></svg>`;
  return makeSvgDataUri(svg);
}

export function makeFrameEffectSvgDataUri(
  ringColor1: string,
  ringColor2: string,
  bgColor = '#EEF2FF'
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${ringColor1}"/><stop offset="100%" stop-color="${ringColor2}"/></linearGradient></defs><rect width="160" height="160" rx="80" fill="${bgColor}"/><circle cx="80" cy="80" r="66" fill="none" stroke="url(#rg)" stroke-width="10"/><circle cx="80" cy="80" r="54" fill="none" stroke="${ringColor1}" stroke-width="2" stroke-dasharray="8 6" opacity="0.7"/></svg>`;
  return makeSvgDataUri(svg);
}

export function makePosterSvgDataUri(
  title: string,
  c1: string,
  c2: string,
  accent: string
): string {
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="400" height="300" rx="24" fill="url(#bg)"/><circle cx="320" cy="60" r="70" fill="${accent}" opacity="0.22"/><circle cx="70" cy="240" r="90" fill="#ffffff" opacity="0.18"/><rect x="36" y="198" width="328" height="64" rx="16" fill="#ffffff" opacity="0.88"/><text x="56" y="237" font-family="system-ui,sans-serif" font-size="22" font-weight="800" fill="#0F172A">${safeTitle}</text></svg>`;
  return makeSvgDataUri(svg);
}

export const DEFAULT_AVATAR_DATA_URI = makeAvatarSvgDataUri('#6366F1', '#8B5CF6', '#FEF3C7', '#FFFFFF');
export const DEFAULT_FEMALE_AVATAR_DATA_URI = makeAvatarSvgDataUri('#EC4899', '#8B5CF6', '#FDE68A', '#FFFFFF');

export const PRESET_AVATAR_DATA_URIS: string[] = [
  makeAvatarSvgDataUri('#EC4899', '#8B5CF6', '#FDE68A', '#FFFFFF'),
  makeAvatarSvgDataUri('#6366F1', '#06B6D4', '#FEF3C7', '#FFFFFF'),
  makeAvatarSvgDataUri('#8B5CF6', '#EC4899', '#FDE68A', '#FFFFFF'),
  makeAvatarSvgDataUri('#F59E0B', '#EC4899', '#FEF3C7', '#FFFFFF'),
  makeAvatarSvgDataUri('#10B981', '#06B6D4', '#FEF3C7', '#FFFFFF'),
  makeAvatarSvgDataUri('#3B82F6', '#6366F1', '#FDE68A', '#FFFFFF'),
  makeAvatarSvgDataUri('#F43F5E', '#F59E0B', '#FEF3C7', '#FFFFFF'),
  makeAvatarSvgDataUri('#14B8A6', '#6366F1', '#FDE68A', '#FFFFFF'),
  makeAvatarSvgDataUri('#6366F1', '#A855F7', '#FEF3C7', '#FFFFFF'),
];

export const CHATZO_LOGO_URL = '/assets/aistudio/Gemini_Generated_Image_jthu6yjthu6yjthu_60b34d8f.png';

export function getChestFallbackSvg(tier: number = 1): string {
  const colors = tier === 3 ? ['#F59E0B', '#B45309'] : tier === 2 ? ['#D946EF', '#7E22CE'] : ['#06B6D4', '#1D4ED8'];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${colors[0]}"/><stop offset="100%" stop-color="${colors[1]}"/></linearGradient></defs><rect width="120" height="120" rx="28" fill="url(#cg)"/><rect x="20" y="44" width="80" height="52" rx="10" fill="#1E293B" stroke="#FDE047" stroke-width="3"/><rect x="16" y="32" width="88" height="18" rx="6" fill="#334155" stroke="#FDE047" stroke-width="2"/><circle cx="60" cy="68" r="8" fill="#FDE047"/><text x="60" y="24" font-family="system-ui" font-size="12" font-weight="900" fill="#FDE047" text-anchor="middle">CHEST #${tier}</text></svg>`;
  return makeSvgDataUri(svg);
}

export function handleImageError(e: React.SyntheticEvent<HTMLImageElement, Event>, fallbackType: 'avatar' | 'chest' | 'badge' = 'avatar') {
  const target = e.currentTarget;
  if (target.dataset.fallbackApplied) return;
  target.dataset.fallbackApplied = 'true';
  if (fallbackType === 'chest') {
    target.src = getChestFallbackSvg(1);
  } else {
    target.src = DEFAULT_AVATAR_DATA_URI;
  }
}


