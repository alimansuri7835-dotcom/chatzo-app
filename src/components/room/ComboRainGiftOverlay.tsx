import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Crown, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { GiftItem, ManagedGift } from '../../types';
import { GiftBannerStyle } from '../../services/giftAddStudioService';
import { GiftFourSideFeatherMask } from '../common/GiftFourSideFeatherMask';
import { AlphaKeyGiftMedia } from '../common/AlphaKeyGiftMedia';
import { shouldDefaultRemoveBlackBg } from '../../utils/giftLumaMatte';
import { UniversalGiftPlayer, detectGiftFormat, SupportedGiftFormat } from '../common/UniversalGiftPlayer';

interface ComboRainGiftOverlayProps {
  animationId: string;
  gift: GiftItem | ManagedGift;
  senderName: string;
  senderAvatar?: string;
  receiverName?: string;
  combo: number;
  comboPulseKey?: number;
  isMuted: boolean;
  onToggleMute: () => void;
  onVideoMetadata?: (el: HTMLVideoElement) => void;
  onEnded?: () => void;
  onError?: () => void;
  overlayOpacityStyle: React.CSSProperties;
}

interface RainCopyParticle {
  id: string;
  startX: number;
  driftX: number;
  scale: number;
  delay: number;
  duration: number;
  rotateStart: number;
  rotateEnd: number;
  opacityPeak: number;
}

interface SparklePetalParticle {
  id: string;
  kind: 'sparkle' | 'petal';
  startX: number;
  driftX: number;
  size: number;
  delay: number;
  duration: number;
  color: string;
  rotateEnd: number;
}

const BANNER_PRESETS: Record<
  GiftBannerStyle,
  {
    shell: string;
    avatarRing: string;
    nameText: string;
    subText: string;
    comboPill: string;
    accentIcon: string;
    globalBadge: string;
    heroGlow: string;
  }
> = {
  royal_gold: {
    shell:
      'from-[#2E1065]/95 via-[#581C87]/92 to-[#2E1065]/95 border-amber-300/85 shadow-[0_10px_32px_rgba(76,29,149,0.5),0_0_20px_rgba(245,158,11,0.38)]',
    avatarRing: 'border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.6)]',
    nameText: 'text-[#FFFDF5]',
    subText: 'text-amber-200/90',
    comboPill:
      'from-amber-200 via-yellow-400 to-amber-500 text-[#2E1065] shadow-[0_0_14px_rgba(251,191,36,0.65)]',
    accentIcon: 'text-amber-300',
    globalBadge: 'bg-amber-400/20 border-amber-300/60 text-amber-200',
    heroGlow:
      'radial-gradient(circle, rgba(251,191,36,0.34) 0%, rgba(147,51,234,0.22) 45%, transparent 74%)',
  },
  cp_neon: {
    shell:
      'from-[#3B0764]/95 via-[#831843]/92 to-[#1E1B4B]/95 border-pink-300/85 shadow-[0_10px_32px_rgba(236,72,153,0.48),0_0_20px_rgba(168,85,247,0.38)]',
    avatarRing: 'border-pink-300 shadow-[0_0_12px_rgba(244,114,182,0.6)]',
    nameText: 'text-[#FFFDF5]',
    subText: 'text-pink-200/90',
    comboPill:
      'from-pink-200 via-fuchsia-300 to-cyan-200 text-[#3B0764] shadow-[0_0_14px_rgba(244,114,182,0.65)]',
    accentIcon: 'text-pink-300',
    globalBadge: 'bg-pink-400/20 border-pink-300/60 text-pink-100',
    heroGlow:
      'radial-gradient(circle, rgba(244,114,182,0.34) 0%, rgba(168,85,247,0.24) 45%, transparent 74%)',
  },
  vip_crown: {
    shell:
      'from-[#1C1917]/95 via-[#451A03]/92 to-[#2E1065]/95 border-yellow-300/90 shadow-[0_10px_34px_rgba(250,204,21,0.46),0_0_22px_rgba(109,40,217,0.36)]',
    avatarRing: 'border-yellow-300 shadow-[0_0_12px_rgba(253,224,71,0.65)]',
    nameText: 'text-[#FFFDF5]',
    subText: 'text-yellow-200/90',
    comboPill:
      'from-yellow-100 via-amber-300 to-orange-400 text-[#1C1917] shadow-[0_0_14px_rgba(253,224,71,0.7)]',
    accentIcon: 'text-yellow-300',
    globalBadge: 'bg-yellow-400/20 border-yellow-300/60 text-yellow-100',
    heroGlow:
      'radial-gradient(circle, rgba(253,224,71,0.36) 0%, rgba(109,40,217,0.22) 45%, transparent 74%)',
  },
};

const SPARKLE_COLORS = ['#FDE047', '#F59E0B', '#D8B4FE', '#A855F7', '#FFFDF5'];

const SOFT_HERO_MASK: React.CSSProperties = {
  maskImage: 'radial-gradient(ellipse 72% 72% at 50% 50%, black 58%, transparent 98%)',
  WebkitMaskImage: 'radial-gradient(ellipse 72% 72% at 50% 50%, black 58%, transparent 98%)',
};

const SOFT_PARTICLE_MASK: React.CSSProperties = {
  maskImage: 'radial-gradient(circle at 50% 50%, black 60%, transparent 98%)',
  WebkitMaskImage: 'radial-gradient(circle at 50% 50%, black 60%, transparent 98%)',
};

function createSeededRandom(seedInput: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedInput.length; i += 1) {
    h ^= seedInput.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isLoadableUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const s = raw.trim();
  if (!s) return false;
  return (
    s.startsWith('https://') ||
    s.startsWith('http://') ||
    s.startsWith('/') ||
    s.startsWith('./') ||
    s.startsWith('data:') ||
    s.startsWith('blob:')
  );
}

/**
 * Resolves the real gift asset URL with priority:
 * gift.animUrl || gift.iconUrl || gift.imageUrl || gift.icon
 * Only falls back to secondary catalog media fields if none of those four exist.
 * Never returns a hardcoded placeholder or emoji.
 */
function resolveGiftSrc(gift: GiftItem | ManagedGift): string {
  const g = gift as GiftItem & ManagedGift & Record<string, unknown>;
  const primary = [g.animUrl, g.iconUrl, g.imageUrl, g.icon];
  for (const val of primary) {
    if (isLoadableUrl(val)) return val.trim();
  }
  const secondary = [
    g.animationUrl,
    g.videoUrl,
    g.svgaUrl,
    g.vapUrl,
    g.pagUrl,
    g.jsonUrl,
    g.movUrl,
    g.gifUrl,
    g.webpUrl,
    g.thumbnailUrl,
  ];
  for (const val of secondary) {
    if (isLoadableUrl(val)) return val.trim();
  }
  // Return raw non-empty string if present so console/UI diagnostic surfaces the exact broken value.
  for (const val of primary) {
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return '';
}

const RASTER_IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|apng|avif|svg|bmp)$/i;
const VIDEO_EXT_RE = /\.(mp4|m4v|webm|mov|ogv)$/i;

function resolveAssetFormat(url: string, explicitMediaType?: unknown): SupportedGiftFormat {
  const lower = url.toLowerCase();
  const clean = lower.split('?')[0].split('#')[0];

  // 1. Explicit URL extensions / data URI headers always win over stale metadata
  if (clean.endsWith('.svga') || lower.includes('format=svga')) return 'svga';
  if (clean.endsWith('.vap') || lower.includes('format=vap')) return 'vap';
  if (clean.endsWith('.pag') || lower.includes('format=pag')) return 'pag';
  if (clean.endsWith('.json') || lower.startsWith('data:application/json')) return 'json';
  if (clean.endsWith('.webp') || lower.startsWith('data:image/webp')) return 'webp';
  if (clean.endsWith('.gif') || lower.startsWith('data:image/gif')) return 'gif';
  if (RASTER_IMAGE_EXT_RE.test(clean) || lower.startsWith('data:image/')) return 'image';
  if (clean.endsWith('.mov') || lower.includes('video/quicktime')) return 'mov';
  if (VIDEO_EXT_RE.test(clean) || lower.startsWith('data:video/')) return 'mp4';

  // 2. Cloudinary resource path hints when there is no file extension
  if (clean.includes('/image/upload/')) return 'image';
  if (clean.includes('/video/upload/')) return 'mp4';

  // 3. Secondary detection & explicit metadata fallback only for ambiguous/extensionless URLs
  const detected = detectGiftFormat(url);
  if (detected !== 'image') return detected;
  const mt = String(explicitMediaType || '').toLowerCase().trim();
  if (mt === 'svga' || mt === 'vap' || mt === 'pag' || mt === 'json' || mt === 'mov' || mt === 'gif' || mt === 'webp') {
    return mt;
  }
  if (mt === 'mp4' || mt === 'webm' || mt === 'video') {
    return 'mp4';
  }
  return 'image';
}

export const ComboRainGiftOverlay: React.FC<ComboRainGiftOverlayProps> = ({
  animationId,
  gift,
  senderName,
  senderAvatar,
  receiverName,
  combo,
  comboPulseKey = 0,
  isMuted,
  onToggleMute,
  onVideoMetadata,
  onEnded,
  onError,
  overlayOpacityStyle,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const loggedErrorRef = useRef<string>('');
  const [senderImgFailed, setSenderImgFailed] = useState(false);
  const [assetFailed, setAssetFailed] = useState(false);
  const [forceImageMode, setForceImageMode] = useState(false);
  const [dropCrossOrigin, setDropCrossOrigin] = useState(false);

  const g = gift as GiftItem & ManagedGift & Record<string, unknown>;
  const src = resolveGiftSrc(gift);
  const mediaType = typeof g.mediaType === 'string' ? g.mediaType : '';
  const hasLoadableSrc = isLoadableUrl(src);
  const detectedFormat: SupportedGiftFormat = src
    ? resolveAssetFormat(src, mediaType)
    : 'image';
  const assetFormat: SupportedGiftFormat = forceImageMode ? 'image' : detectedFormat;
  const isSvgaOrCanvas =
    assetFormat === 'svga' ||
    assetFormat === 'vap' ||
    assetFormat === 'pag' ||
    assetFormat === 'json';
  const isVideo = assetFormat === 'mp4' || assetFormat === 'mov';

  const reportAssetFailure = (reason: string) => {
    const key = `${animationId}::${src}::${reason}`;
    if (loggedErrorRef.current !== key) {
      loggedErrorRef.current = key;
      console.error('Combo gift asset failed:', src || '(empty)', gift);
    }
    setAssetFailed(true);
  };

  useEffect(() => {
    setSenderImgFailed(false);
    setAssetFailed(false);
    setForceImageMode(false);
    setDropCrossOrigin(false);
    loggedErrorRef.current = '';

    if (!src || !hasLoadableSrc) {
      reportAssetFailure('missing-or-invalid-url');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animationId, src, hasLoadableSrc]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !isVideo || assetFailed || !hasLoadableSrc) return;
    const vol = Math.max(0, Math.min(1, Number(gift.volume ?? 90) / 100));
    el.volume = vol;
    el.currentTime = 0;
    const p = el.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        if (!videoRef.current) return;
        videoRef.current.muted = true;
        videoRef.current.play().catch(() => {});
      });
    }

    return () => {
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch {
        // Ignore cleanup errors during unmount
      }
    };
  }, [animationId, isVideo, src, assetFailed, hasLoadableSrc, gift.volume]);

  const bannerStyleKey: GiftBannerStyle =
    gift.bannerStyle === 'cp_neon' || gift.bannerStyle === 'vip_crown'
      ? gift.bannerStyle
      : 'royal_gold';
  const preset = BANNER_PRESETS[bannerStyleKey];

  const showGlobalBadge = Boolean(
    g.showInGlobalChatroom ||
      gift.broadcastScope === 'global' ||
      gift.broadcastScope === 'global_and_room'
  );

  // 18 miniature copies for raster images, 14 for MP4/SVGA players
  const rainCopyCount = isVideo || isSvgaOrCanvas ? 14 : 18;
  const showerKey = `${animationId}-${comboPulseKey}`;

  const { rainCopies, sparklesAndPetals } = useMemo(() => {
    const rand = createSeededRandom(showerKey);
    const copies: RainCopyParticle[] = Array.from({ length: rainCopyCount }, (_, idx) => {
      const startX = -6 + rand() * 98;
      const driftX = 8 + rand() * 18;
      const scale = 0.22 + rand() * 0.16; // 0.22–0.38
      const delay = rand() * 0.85;
      const duration = 1.6 + rand() * 1.2; // 1.6s–2.8s
      const rotateStart = -22 + rand() * 44;
      const rotateEnd = rotateStart + (rand() > 0.5 ? 28 : -28);
      return {
        id: `${showerKey}-copy-${idx}`,
        startX,
        driftX,
        scale,
        delay,
        duration,
        rotateStart,
        rotateEnd,
        opacityPeak: 0.78 + rand() * 0.22,
      };
    });

    const accentCount = 14;
    const accents: SparklePetalParticle[] = Array.from({ length: accentCount }, (_, idx) => {
      const kind: 'sparkle' | 'petal' = idx % 2 === 0 ? 'sparkle' : 'petal';
      return {
        id: `${showerKey}-accent-${idx}`,
        kind,
        startX: -4 + rand() * 100,
        driftX: 10 + rand() * 20,
        size: kind === 'sparkle' ? 6 + rand() * 8 : 8 + rand() * 8,
        delay: rand() * 0.95,
        duration: 1.6 + rand() * 1.2, // 1.6s–2.8s
        color: SPARKLE_COLORS[Math.floor(rand() * SPARKLE_COLORS.length)],
        rotateEnd: 120 + rand() * 220,
      };
    });

    return { rainCopies: copies, sparklesAndPetals: accents };
  }, [showerKey, rainCopyCount]);

  const safeSenderName = (senderName || 'Member').trim() || 'Member';
  const senderInitial = safeSenderName.charAt(0).toUpperCase() || 'M';
  const displayReceiverName = (receiverName || '').trim();
  const comboCount = Math.max(1, Math.round(Number(combo || 1)));
  const removeBlackBg =
    typeof gift.removeBlackBg === 'boolean'
      ? gift.removeBlackBg
      : shouldDefaultRemoveBlackBg(mediaType || assetFormat);
  const lumaThreshold = (gift as any).lumaThreshold;
  const lumaSoftness = (gift as any).lumaSoftness;
  const staticFallbackIcon =
    typeof g.iconUrl === 'string' && g.iconUrl.trim() && g.iconUrl.trim() !== src
      ? g.iconUrl.trim()
      : typeof g.thumbnailUrl === 'string' &&
        g.thumbnailUrl.trim() &&
        g.thumbnailUrl.trim() !== src
      ? g.thumbnailUrl.trim()
      : undefined;
  const canRenderAsset = hasLoadableSrc && !assetFailed;

  const handleAssetError = (reason: string, isHero: boolean) => {
    if ((isVideo || isSvgaOrCanvas) && !forceImageMode) {
      setForceImageMode(true);
      return;
    }
    if (!isVideo && !isSvgaOrCanvas && !dropCrossOrigin) {
      setDropCrossOrigin(true);
      return;
    }
    reportAssetFailure(reason);
    if (isHero) {
      onError?.();
    }
  };

  const handleHeroLoadError = () => {
    handleAssetError('hero-load-error', true);
  };

  return (
    <div
      key={animationId}
      className="fixed inset-0 z-[44] bg-transparent pointer-events-none select-none overflow-hidden flex flex-col items-center justify-between px-3"
      style={{
        ...overlayOpacityStyle,
        paddingTop: 'calc(var(--safe-top) + 3.75rem)',
        paddingBottom: 'calc(var(--safe-bottom) + 4rem)',
      }}
    >
      {/* Hero + Rain overlay layer at z-30 pointer-events-none above the seat grid */}
      <div
        key={`rain-${showerKey}`}
        className="absolute inset-0 z-30 pointer-events-none overflow-hidden bg-transparent"
      >
        {/* 14–18 miniature copies of the real sent gift asset falling diagonally */}
        {canRenderAsset &&
          rainCopies.map((p) => (
            <motion.div
              key={p.id}
              initial={{
                x: `${p.startX}vw`,
                y: '-12vh',
                scale: p.scale,
                rotate: p.rotateStart,
                opacity: 0,
              }}
              animate={{
                x: `${p.startX + p.driftX}vw`,
                y: '108vh',
                scale: p.scale,
                rotate: p.rotateEnd,
                opacity: [0, p.opacityPeak, p.opacityPeak, 0],
              }}
              transition={{
                duration: p.duration,
                delay: p.delay,
                ease: 'easeIn',
                times: [0, 0.14, 0.82, 1],
              }}
              className="absolute top-0 left-0 w-24 h-24 flex items-center justify-center bg-transparent pointer-events-none will-change-transform"
            >
              {isSvgaOrCanvas ? (
                <UniversalGiftPlayer
                  src={src}
                  format={assetFormat}
                  loop
                  muted
                  removeBlackBg={removeBlackBg}
                  blendMode="normal"
                  onError={() => handleAssetError('rain-player-error', false)}
                  className="w-full h-full object-contain bg-transparent"
                  style={SOFT_PARTICLE_MASK}
                />
              ) : (
                <AlphaKeyGiftMedia
                  key={`${p.id}-${forceImageMode ? 'img' : assetFormat}`}
                  src={src}
                  isVideo={isVideo}
                  enabled={removeBlackBg}
                  threshold={lumaThreshold}
                  softness={lumaSoftness}
                  thumbnailMode
                  fallbackIconUrl={staticFallbackIcon}
                  alt=""
                  debugContext={`combo-rain:${gift.name}`}
                  onError={() => handleAssetError(isVideo ? 'rain-video-error' : 'rain-img-error', false)}
                  className="w-full h-full object-contain bg-transparent"
                  style={SOFT_PARTICLE_MASK}
                />
              )}
            </motion.div>
          ))}

        {/* Soft gold & amethyst sparkles and petals falling diagonally */}
        {sparklesAndPetals.map((a) => (
          <motion.div
            key={a.id}
            initial={{
              x: `${a.startX}vw`,
              y: '-8vh',
              rotate: 0,
              opacity: 0,
              scale: 0.6,
            }}
            animate={{
              x: `${a.startX + a.driftX}vw`,
              y: '106vh',
              rotate: a.rotateEnd,
              opacity: [0, 0.92, 0.78, 0],
              scale: a.kind === 'sparkle' ? [0.6, 1.15, 0.8, 0.4] : [0.7, 1, 0.9, 0.5],
            }}
            transition={{
              duration: a.duration,
              delay: a.delay,
              ease: 'easeInOut',
              times: [0, 0.18, 0.8, 1],
            }}
            className="absolute top-0 left-0 pointer-events-none will-change-transform"
          >
            {a.kind === 'sparkle' ? (
              <svg
                width={a.size}
                height={a.size}
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                style={{ filter: `drop-shadow(0 0 5px ${a.color})` }}
              >
                <path
                  d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z"
                  fill={a.color}
                />
              </svg>
            ) : (
              <span
                className="block rounded-full"
                aria-hidden="true"
                style={{
                  width: `${a.size}px`,
                  height: `${Math.max(4, a.size * 0.55)}px`,
                  background: `radial-gradient(circle at 30% 30%, #FFFDF5 0%, ${a.color} 68%, transparent 100%)`,
                  boxShadow: `0 0 6px ${a.color}`,
                }}
              />
            )}
          </motion.div>
        ))}
      </div>

      {/* Optional Mute Toggle for video hero gifts */}
      {isVideo && canRenderAsset && (
        <div
          className="pointer-events-auto absolute right-3 z-50"
          style={{ top: 'calc(var(--safe-top) + 4rem)' }}
        >
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-full bg-black/50 hover:bg-black/70 border border-amber-300/45 text-white transition cursor-pointer"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-gray-300" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-amber-300" />
            )}
          </button>
        </div>
      )}

      {/* Top Royal Gold & Amethyst Combo Banner (No raw user IDs) */}
      <motion.div
        key={`combo-banner-${animationId}`}
        initial={{ y: -22, opacity: 0, scale: 0.92 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className={`relative z-40 flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-full bg-gradient-to-r border backdrop-blur-md max-w-[min(92vw,390px)] ${preset.shell}`}
      >
        {/* Sender Avatar */}
        <div
          className={`w-10 h-10 rounded-full overflow-hidden border-2 shrink-0 bg-[#2E1065] flex items-center justify-center ${preset.avatarRing}`}
        >
          {senderAvatar && !senderImgFailed ? (
            <img
              src={senderAvatar}
              alt={safeSenderName}
              onError={() => setSenderImgFailed(true)}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="text-sm font-black text-amber-200">{senderInitial}</span>
          )}
        </div>

        {/* Sender Name & Gift Title (strictly no raw IDs) */}
        <div className="min-w-0 flex-1 leading-tight pr-1">
          <div className="flex items-center gap-1.5 min-w-0">
            {bannerStyleKey === 'vip_crown' ? (
              <Crown className={`w-3.5 h-3.5 shrink-0 ${preset.accentIcon}`} />
            ) : (
              <Sparkles className={`w-3.5 h-3.5 shrink-0 ${preset.accentIcon}`} />
            )}
            <span className={`text-xs font-black truncate ${preset.nameText}`}>
              {safeSenderName}
            </span>
            {showGlobalBadge && (
              <span
                className={`px-1.5 py-[1px] rounded-full border text-[8px] font-black uppercase tracking-wider shrink-0 ${preset.globalBadge}`}
              >
                Global
              </span>
            )}
          </div>
          <p className={`text-[10.5px] font-bold truncate ${preset.subText}`}>
            {gift.name}
            {displayReceiverName ? ` → ${displayReceiverName}` : ''}
          </p>
        </div>

        {/* Live Combo Counter */}
        <motion.div
          key={`${animationId}-combo-${comboCount}-${comboPulseKey}`}
          initial={{ scale: 1.55, rotate: -6 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 16 }}
          className={`px-3 py-1 rounded-full bg-gradient-to-r text-sm font-black italic tabular-nums shrink-0 leading-none ${preset.comboPill}`}
        >
          x{comboCount}
        </motion.div>
      </motion.div>

      {/* Central Hero Gift Layer (z-30 pointer-events-none above seats, scale ~1.0, object-contain, bg-transparent) */}
      <div className="relative z-30 flex-1 w-full flex items-center justify-center bg-transparent pointer-events-none">
        {canRenderAsset && (
          <div
            aria-hidden="true"
            className="absolute w-64 h-64 sm:w-72 sm:h-72 rounded-full pointer-events-none blur-2xl opacity-80"
            style={{ background: preset.heroGlow }}
          />
        )}

        <motion.div
          key={`hero-${animationId}-${comboPulseKey}`}
          initial={{ scale: 0.72, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="relative w-52 h-52 sm:w-64 sm:h-64 max-w-[70vw] max-h-[42vh] flex items-center justify-center bg-transparent pointer-events-none"
        >
          {canRenderAsset ? (
            isSvgaOrCanvas ? (
              <UniversalGiftPlayer
                key={`hero-player-${animationId}`}
                src={src}
                format={assetFormat}
                loop
                muted={isMuted || gift.soundEnabled === false || gift.useMp4Audio === false}
                volume={gift.volume ?? 80}
                removeBlackBg={removeBlackBg}
                blendMode="normal"
                onEnded={onEnded}
                onError={handleHeroLoadError}
                className="w-full h-full object-contain bg-transparent"
                style={SOFT_HERO_MASK}
                alt={gift.name}
              />
            ) : isVideo ? (
              <GiftFourSideFeatherMask
                fadeEnabled={typeof gift.fadeEnabled === 'boolean' ? gift.fadeEnabled : true}
                fadeTop={Number(gift.fadeTop ?? 12)}
                fadeBottom={Number(gift.fadeBottom ?? 12)}
                fadeLeft={Number(gift.fadeLeft ?? 12)}
                fadeRight={Number(gift.fadeRight ?? 12)}
                className="w-full h-full flex items-center justify-center"
              >
                <AlphaKeyGiftMedia
                  key={`hero-vid-${animationId}-${forceImageMode ? 'img' : 'vid'}`}
                  src={src}
                  isVideo
                  enabled={removeBlackBg}
                  threshold={lumaThreshold}
                  softness={lumaSoftness}
                  videoRef={videoRef}
                  autoPlay
                  loop
                  playsInline
                  muted={isMuted}
                  fallbackIconUrl={staticFallbackIcon}
                  alt={gift.name}
                  debugContext={`combo-hero:${gift.name}`}
                  onLoadedMetadata={(e) => onVideoMetadata?.(e.currentTarget)}
                  onEnded={onEnded}
                  onError={handleHeroLoadError}
                  className="w-full h-full object-contain bg-transparent"
                  style={SOFT_HERO_MASK}
                />
              </GiftFourSideFeatherMask>
            ) : (
              <AlphaKeyGiftMedia
                key={`hero-img-${animationId}-${dropCrossOrigin ? 'nocors' : 'cors'}`}
                src={src}
                isVideo={false}
                enabled={removeBlackBg}
                threshold={lumaThreshold}
                softness={lumaSoftness}
                fallbackIconUrl={staticFallbackIcon}
                alt={gift.name}
                debugContext={`combo-hero:${gift.name}`}
                onError={handleHeroLoadError}
                className="w-full h-full object-contain bg-transparent drop-shadow-[0_8px_24px_rgba(76,29,149,0.45)]"
                style={SOFT_HERO_MASK}
              />
            )
          ) : (
            <div className="max-w-[82vw] rounded-2xl border border-rose-400/70 bg-black/80 backdrop-blur-md px-3.5 py-2.5 text-center shadow-xl">
              <div className="flex items-center justify-center gap-1.5 text-rose-300 text-xs font-bold mb-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Combo gift asset failed</span>
              </div>
              <p className="text-[10px] leading-snug text-rose-100/90 break-all font-mono">
                {src || `Missing animUrl / iconUrl / imageUrl / icon for "${gift.name}"`}
              </p>
            </div>
          )}
        </motion.div>
      </div>

      {/* Bottom spacer keeps hero vertically centered cleanly */}
      <div className="h-4 pointer-events-none" aria-hidden="true" />
    </div>
  );
};
