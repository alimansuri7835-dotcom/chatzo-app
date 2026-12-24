import React, { useState, useEffect } from 'react';
import { BagItem, CustomAvatarFrameDef, OfficialUserRole, User, UserRoleType } from '../../types';
import { INITIAL_BAG_ITEMS } from '../../data/bagItems';
import { AVATAR_FRAMES_CATALOG, AVATAR_BADGES_CATALOG, AvatarFrameDef, AvatarBadgeDef } from '../../data/avatarCustomizationData';
import { processFrameTransparency } from '../../utils/frameTransparency';
import { FirstRechargeFrame } from './FirstRechargeFrame';
import { OfficialRoleVideoFrame } from './OfficialRoleVideoFrame';
import { MonthlyTopVideoFrame } from './MonthlyTopVideoFrame';
import {
  resolveOfficialRoleFrame,
  getUserOfficialRoleFrame,
} from '../../config/officialRoleFrames';
import { resolveMonthlyTopFrame } from '../../config/monthlyTopFrames';
import { getVaultVideoFrameById } from '../../config/adminFrameVault';
import { useApp } from '../../context/AppContext';
import { DynamicAvatarWaveform } from './SpeakingWaveform';
import { WaveformColorDef, getWaveformColorForVolume } from '../../hooks/useVoiceActivity';
import { resolveEffectiveVipFrame } from '../../utils/vipHelper';
import { resolveValidUserAvatarFrame, isInventoryItemExpired } from '../../utils/inventoryHelper';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';
import {
  FrameStudioConfig,
  STATIC_FRAME_OUTER_FADE_MASK,
  clampFrameNameOffset,
  clampFrameScale,
  detectFrameStudioMediaType,
  findActiveStudioFrameByIdOrUrl,
  isFrameAnimatedType,
  isFrameVideoType,
  isValidHttpsUrl,
  useStudioFramesCatalog,
} from '../../services/frameStudioService';
import { StudioAnimatedFrameRenderer } from './StudioAnimatedFrameRenderer';

export const SUPER_ADMIN_ROYAL_FRAME_URL = '';

export { getUserOfficialRoleFrame };

export function isUserSuperAdmin(u?: Partial<User> | null): boolean {
  if (!u) return false;
  return (
    u.role === 'superadmin' ||
    u.role === 'chatzo_official_admin' ||
    u.email?.toLowerCase().trim() === 'alimansuri7835@gmail.com' ||
    u.uniqueId === '78350001'
  );
}

interface AvatarWithFrameProps {
  avatarUrl?: string;
  name?: string;
  frameId?: string;
  vipLevel?: number;
  frameItem?: BagItem | AvatarFrameDef | null;
  frameLayerPlacement?: 'front' | 'behind';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  fixedDpSizePx?: number;
  className?: string;
  avatarClassName?: string;
  showMicIndicator?: boolean;
  isMicOn?: boolean;
  isMuted?: boolean;
  badgeId?: string;
  wornMedals?: string[];
  showBadge?: boolean;
  badgePosition?: 'bottom-right' | 'top-right' | 'bottom-left' | 'top-left';
  removeBlackBg?: boolean;
  blendMode?: 'screen' | 'normal' | 'lighten';
  cutoutCenter?: boolean;
  children?: React.ReactNode;
  isSpeaking?: boolean;
  speakingVolume?: number;
  waveformBars?: [number, number, number, number, number] | number[];
  showWaveform?: boolean;
  speakingTheme?: 'emerald' | 'cyan' | 'purple' | 'golden' | 'dynamic';
  speakingColorDef?: WaveformColorDef;
  isSuperAdmin?: boolean;
  officialRole?: UserRoleType | OfficialUserRole | null;
  /** Optional direct URL-only Frame Studio configuration (live preview & cards). */
  studioFrame?: FrameStudioConfig | null;
}

export const AvatarWithFrame: React.FC<AvatarWithFrameProps> = ({
  avatarUrl,
  name = 'User',
  frameId: rawFrameIdProp,
  vipLevel,
  frameItem,
  frameLayerPlacement,
  removeBlackBg,
  blendMode,
  cutoutCenter,
  size = 'md',
  fixedDpSizePx,
  className = '',
  avatarClassName = '',
  showMicIndicator = false,
  isMicOn = false,
  isMuted = false,
  badgeId,
  wornMedals,
  showBadge = true,
  badgePosition = 'bottom-right',
  children,
  isSpeaking = false,
  speakingVolume = 0.5,
  waveformBars,
  showWaveform = true,
  speakingTheme = 'emerald',
  speakingColorDef,
  isSuperAdmin = false,
  officialRole,
  studioFrame: studioFrameProp,
}) => {
  // Gracefully read user custom frames and backpack expiry if within AppContext
  let userCustomFrames: CustomAvatarFrameDef[] = [];
  let contextUser: any = null;
  try {
    const app = useApp();
    contextUser = app.user;
    userCustomFrames = app.user?.customFrames || [];
  } catch {
    // Graceful fallback if rendered outside AppProvider
  }

  const isCurrentContextUser =
    contextUser &&
    (contextUser.avatar === avatarUrl || contextUser.name === name);

  const hasExplicitRole = officialRole !== undefined;

  const effectiveIsSuperAdmin = Boolean(
    isSuperAdmin ||
      officialRole === 'superadmin' ||
      officialRole === 'chatzo_official_admin' ||
      (!hasExplicitRole && isCurrentContextUser && isUserSuperAdmin(contextUser))
  );

  const frameId = isCurrentContextUser
    ? resolveValidUserAvatarFrame(contextUser, rawFrameIdProp, vipLevel)
    : resolveEffectiveVipFrame(rawFrameIdProp, vipLevel);

  const studioFramesCatalog = useStudioFramesCatalog();
  const resolvedStudioFrame: FrameStudioConfig | null =
    studioFrameProp && isValidHttpsUrl(studioFrameProp.url)
      ? studioFrameProp
      : findActiveStudioFrameByIdOrUrl(studioFramesCatalog, rawFrameIdProp || frameId);

  const explicitMonthlyTopFrame = resolveMonthlyTopFrame(rawFrameIdProp);
  const activeMonthlyTopFrame =
    explicitMonthlyTopFrame || resolveMonthlyTopFrame(frameId);

  const explicitVaultVideoFrame = getVaultVideoFrameById(rawFrameIdProp);
  const activeVaultVideoFrame =
    explicitMonthlyTopFrame
      ? null
      : explicitVaultVideoFrame || getVaultVideoFrameById(frameId);

  const activeOfficialRoleFrame =
    explicitMonthlyTopFrame || activeVaultVideoFrame
      ? null
      : resolveOfficialRoleFrame({
          role: hasExplicitRole
            ? officialRole
            : isCurrentContextUser
            ? contextUser?.role
            : undefined,
          frameId:
            hasExplicitRole && officialRole === 'user'
              ? undefined
              : rawFrameIdProp || frameId,
          isSuperAdmin: effectiveIsSuperAdmin,
        });

  const validFrameItem =
    frameItem && isInventoryItemExpired(frameItem as any) ? null : frameItem;

  // 1. Resolve frame definition from frameItem, frameId, catalog, or user's custom gallery frames
  const catalogFrame = frameId
    ? AVATAR_FRAMES_CATALOG.find((f) => f.id === frameId)
    : undefined;

  const bagFrame = frameId
    ? INITIAL_BAG_ITEMS.find((i) => i.id === frameId && i.category === 'avatar-frame')
    : undefined;

  const customUserFrame = frameId
    ? userCustomFrames.find((f) => f.id === frameId)
    : undefined;

  const directImageFrame = (frameId && (frameId.startsWith('data:') || frameId.startsWith('http') || frameId.startsWith('blob:')))
    ? {
        id: frameId,
        name: 'Custom Frame',
        icon: frameId,
        customIconUrl: frameId,
        frameScale: 1,
        isCustom: true,
      }
    : undefined;

  const resolvedCustomFrame = customUserFrame
    ? {
        id: customUserFrame.id,
        name: customUserFrame.name,
        icon: customUserFrame.imageUrl,
        customIconUrl: customUserFrame.imageUrl,
        frameScale: customUserFrame.scale ?? 1,
        frameOffsetX: customUserFrame.offsetX ?? 0,
        frameOffsetY: customUserFrame.offsetY ?? 0,
        frameLayerPlacement: customUserFrame.frameLayerPlacement ?? 'front',
        effectType: customUserFrame.effectType,
        glowColor: customUserFrame.glowColor,
        isGif: customUserFrame.isGif,
        cutoutCenter: customUserFrame.cutoutCenter ?? true,
        removeBlackBg: customUserFrame.removeBlackBg,
        blendMode: customUserFrame.blendMode,
        isCustom: true,
      }
    : directImageFrame;

  const equippedFrame = (validFrameItem as (BagItem & AvatarFrameDef) | undefined) || catalogFrame || bagFrame || resolvedCustomFrame;

  // Determine whether to remove black background (via screen blend mode)
  const shouldRemoveBlackBg =
    removeBlackBg !== undefined
      ? removeBlackBg
      : Boolean(
          ('removeBlackBg' in (equippedFrame || {}) && (equippedFrame as any).removeBlackBg) ||
          ('blendMode' in (equippedFrame || {}) && (equippedFrame as any).blendMode === 'screen')
        );

  const activeBlendMode =
    blendMode ||
    (('blendMode' in (equippedFrame || {}) && (equippedFrame as any).blendMode)
      ? (equippedFrame as any).blendMode
      : shouldRemoveBlackBg
      ? 'screen'
      : undefined);

  const shouldCutoutCenter =
    cutoutCenter !== undefined
      ? cutoutCenter
      : (('cutoutCenter' in (equippedFrame || {}) && (equippedFrame as any).cutoutCenter !== undefined)
          ? (equippedFrame as any).cutoutCenter
          : shouldRemoveBlackBg
          ? true
          : ('cutoutCenter' in (equippedFrame || {}) ? (equippedFrame as any).cutoutCenter : false));

  // 2. Resolve badge definition from badgeId, wornMedals, or catalog
  const primaryBadgeId = badgeId || (wornMedals && wornMedals.length > 0 ? wornMedals[0] : undefined);
  
  const equippedBadge: AvatarBadgeDef | undefined = primaryBadgeId
    ? AVATAR_BADGES_CATALOG.find((b) => b.id === primaryBadgeId || b.name === primaryBadgeId) ||
      (INITIAL_BAG_ITEMS.find((i) => i.id === primaryBadgeId && i.category === 'medal-wear') as unknown as AvatarBadgeDef)
    : undefined;

  // Determine frame layer placement (in front of or behind profile picture)
  const layerPlacement = frameLayerPlacement || ('frameLayerPlacement' in (equippedFrame || {}) ? (equippedFrame as any).frameLayerPlacement : undefined) || 'front';
  const isBehind = layerPlacement === 'behind';
  const frameZIndexClass = isBehind ? 'z-[5]' : 'z-20';
  const effectsZIndexClass = isBehind ? 'z-[4]' : 'z-30';

  // Determine custom image URL if provided
  const rawFrameImageUrl =
    ('customIconUrl' in (equippedFrame || {}) ? (equippedFrame as any).customIconUrl : undefined) ||
    (equippedFrame?.icon &&
    (equippedFrame.icon.startsWith('data:') ||
      equippedFrame.icon.startsWith('http') ||
      equippedFrame.icon.startsWith('blob:') ||
      equippedFrame.icon.startsWith('/'))
      ? equippedFrame.icon
      : undefined);

  const [processedFrameUrl, setProcessedFrameUrl] = useState<string | undefined>(rawFrameImageUrl);

  useEffect(() => {
    if (!rawFrameImageUrl) {
      setProcessedFrameUrl(undefined);
      return;
    }

    let isMounted = true;
    processFrameTransparency(rawFrameImageUrl)
      .then((transparentUrl) => {
        if (isMounted) setProcessedFrameUrl(transparentUrl);
      })
      .catch(() => {
        if (isMounted) setProcessedFrameUrl(rawFrameImageUrl);
      });

    return () => {
      isMounted = false;
    };
  }, [rawFrameImageUrl]);

  // Size configurations: Avatar is standardized to 72% of wrapper (r=36 in 100x100 viewBox)
  // so every frame ring (r=36..42) hugs the exact outer edge of the user's circular DP.
  const sizeMap = {
    xs: {
      wrapper: 'w-11 h-11',
      avatar: 'w-[80%] h-[80%]',
      emblem: 'w-4 h-4 text-xs',
      badgeSize: 'w-3.5 h-3.5 text-[8px]',
      badgeContainer: '-bottom-0.5 -right-0.5',
    },
    sm: {
      wrapper: 'w-14 h-14',
      avatar: 'w-[80%] h-[80%]',
      emblem: 'w-5 h-5 text-sm',
      badgeSize: 'w-4.5 h-4.5 text-[9px]',
      badgeContainer: '-bottom-1 -right-1',
    },
    md: {
      wrapper: 'w-[72px] h-[72px]',
      avatar: 'w-[74%] h-[74%]',
      emblem: 'w-6 h-6 text-base',
      badgeSize: 'w-5 h-5 text-[11px]',
      badgeContainer: '-bottom-1 -right-1',
    },
    lg: {
      wrapper: 'w-24 h-24',
      avatar: 'w-[72%] h-[72%]',
      emblem: 'w-8 h-8 text-xl',
      badgeSize: 'w-6 h-6 text-xs',
      badgeContainer: '-bottom-1.5 -right-1.5',
    },
    xl: {
      wrapper: 'w-28 h-28',
      avatar: 'w-[72%] h-[72%]',
      emblem: 'w-10 h-10 text-2xl',
      badgeSize: 'w-7 h-7 text-sm',
      badgeContainer: '-bottom-2 -right-2',
    },
    '2xl': {
      wrapper: 'w-36 h-36',
      avatar: 'w-[72%] h-[72%]',
      emblem: 'w-12 h-12 text-3xl',
      badgeSize: 'w-8 h-8 text-base',
      badgeContainer: '-bottom-2.5 -right-2.5',
    },
  };

  const config = sizeMap[size] || sizeMap.md;
  const isSpecialFrame = !!equippedFrame;
  const isCustomFrameImage = !!processedFrameUrl;

  const frameIdStr = equippedFrame?.id || '';
  const animType = ('animationType' in (equippedFrame || {}) ? (equippedFrame as any).animationType : undefined) || '';

  const isFirstRecharge =
    frameIdStr === 'frame-first-recharge' ||
    animType === 'first-recharge' ||
    ('frameDesignStyle' in (equippedFrame || {}) && (equippedFrame as any).frameDesignStyle === 'first-recharge');

  const isSolarPhoenix = frameIdStr === 'frame-solar-phoenix' || animType === 'solar';
  const isCosmic = frameIdStr === 'frame-cosmic' || animType === 'cosmic';
  const isCelestialWings = frameIdStr === 'frame-celestial-wing-crown' || animType === 'wings';
  const isRoyalDragon = frameIdStr === 'frame-royal-dragon' || animType === 'dragon';
  const isNeonCyber = frameIdStr === 'frame-neon-cyber' || animType === 'cyber';
  const isSakura = frameIdStr === 'frame-sakura-blossom' || animType === 'sakura';
  const isDiamond = frameIdStr === 'frame-diamond-halo' || animType === 'diamond';
  const isEmerald = frameIdStr === 'frame-emerald-serpent' || animType === 'emerald';

  const fallbackAvatar = DEFAULT_AVATAR_DATA_URI;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const resolvedAvatarSrc = !imgFailed && avatarUrl ? avatarUrl : fallbackAvatar;

  // Badge position styling
  const badgePositionClass = {
    'bottom-right': config.badgeContainer,
    'top-right': '-top-1 -right-1',
    'bottom-left': '-bottom-1 -left-1',
    'top-left': '-top-1 -left-1',
  }[badgePosition];

  // Dynamic color for volume-reactive speaking waveform animation
  const activeSpeakingColor: WaveformColorDef =
    speakingColorDef || getWaveformColorForVolume(speakingVolume ?? 0.5);

  const hasFixedDpSize = typeof fixedDpSizePx === 'number' && fixedDpSizePx > 0;

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none bg-transparent ${
        hasFixedDpSize ? '' : config.wrapper
      } ${className}`}
      style={{
        background: 'transparent',
        ...(hasFixedDpSize ? { width: `${fixedDpSizePx}px`, height: `${fixedDpSizePx}px` } : {}),
      }}
    >
      {/* ━━━━━━━━━━━━━━━━━━━━ URL-ONLY FRAME STUDIO RENDERER (MP4/WebM Ring Mask & Static Outer Fade) ━━━━━━━━━━━━━━━━━━━━ */}
      {resolvedStudioFrame ? (
        <div className="relative w-full h-full flex items-center justify-center overflow-visible bg-transparent">
          {/* Circular user avatar underneath */}
          <div
            className={`relative z-10 rounded-full overflow-hidden flex items-center justify-center shrink-0 bg-transparent transition-all duration-150 ${
              hasFixedDpSize ? 'w-full h-full' : config.avatar
            } ${
              isSpeaking ? `ring-2 ${activeSpeakingColor.ringBorder}` : ''
            } ${avatarClassName}`}
            style={{
              background: 'transparent',
              boxShadow: isSpeaking
                ? `0 0 ${Math.round(14 + (speakingVolume ?? 0.5) * 22)}px ${activeSpeakingColor.glowColor}`
                : undefined,
            }}
          >
            <img
              src={resolvedAvatarSrc}
              alt={name}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover rounded-full select-none"
              referrerPolicy="no-referrer"
              loading="eager"
            />
          </div>

          {children && (
            <div
              className={`absolute z-30 rounded-full flex items-center justify-center shrink-0 pointer-events-none overflow-visible ${
                hasFixedDpSize ? 'w-full h-full' : config.avatar
              }`}
            >
              {children}
            </div>
          )}

          {/* Overlaid HTTPS frame with pointer-events-none */}
          <div
            className="absolute z-20 pointer-events-none flex items-center justify-center bg-transparent overflow-visible"
            style={
              hasFixedDpSize
                ? {
                    width: '140%',
                    height: '140%',
                    left: '50%',
                    top: '50%',
                    transform: 'translate(-50%, -50%)',
                    background: 'transparent',
                  }
                : { inset: 0, width: '100%', height: '100%', background: 'transparent' }
            }
          >
            {(() => {
              const effectiveMediaType = detectFrameStudioMediaType(
                resolvedStudioFrame.url,
                resolvedStudioFrame.mediaType
              );
              const safeScale = clampFrameScale(resolvedStudioFrame.frameScale);
              const isAnimated = isFrameAnimatedType(effectiveMediaType);
              const fallbackOn =
                typeof resolvedStudioFrame.removeBlackBgFallback === 'boolean'
                  ? resolvedStudioFrame.removeBlackBgFallback
                  : isFrameVideoType(effectiveMediaType)
                  ? resolvedStudioFrame.useVideoBlend !== false
                  : false;

              if (isAnimated) {
                return (
                  <StudioAnimatedFrameRenderer
                    url={resolvedStudioFrame.url}
                    mediaType={effectiveMediaType}
                    name={resolvedStudioFrame.name}
                    maskInnerPct={resolvedStudioFrame.maskInnerPct}
                    maskOuterPct={resolvedStudioFrame.maskOuterPct}
                    removeBlackBgFallback={fallbackOn}
                    frameScale={safeScale}
                  />
                );
              }

              // Static PNG frame — preserve existing outer radial fade and apply center transform scale.
              return (
                <img
                  key={resolvedStudioFrame.url}
                  src={resolvedStudioFrame.url}
                  alt={resolvedStudioFrame.name || 'Avatar Frame'}
                  className="w-full h-full object-contain pointer-events-none select-none bg-transparent"
                  style={{
                    background: 'transparent',
                    transform: `scale(${safeScale})`,
                    transformOrigin: 'center center',
                    maskImage: STATIC_FRAME_OUTER_FADE_MASK,
                    WebkitMaskImage: STATIC_FRAME_OUTER_FADE_MASK,
                  }}
                  referrerPolicy="no-referrer"
                />
              );
            })()}

            {/* Purple ribbon frame name overlay synced with frameScale and custom Y/X offsets */}
            {resolvedStudioFrame.showNameOverlay === true &&
              Boolean(resolvedStudioFrame.name?.trim()) &&
              (() => {
                const safeScale = clampFrameScale(resolvedStudioFrame.frameScale);
                const offsetX = clampFrameNameOffset(resolvedStudioFrame.nameOffsetX);
                const offsetY = clampFrameNameOffset(resolvedStudioFrame.nameOffsetY);
                const frameBoxPx = hasFixedDpSize
                  ? (fixedDpSizePx || 40) * 1.4
                  : size === 'xs'
                  ? 44
                  : size === 'sm'
                  ? 56
                  : size === 'md'
                  ? 72
                  : size === 'lg'
                  ? 96
                  : size === 'xl'
                  ? 112
                  : 144;
                const ribbonFontSizePx = Math.max(
                  4.5,
                  Math.min(13.5, Math.round(frameBoxPx * 0.112 * 10) / 10)
                );
                const isCompact = ribbonFontSizePx < 7;

                return (
                  <div
                    className="absolute inset-0 z-20 pointer-events-none overflow-visible"
                    style={{
                      transform: `scale(${safeScale})`,
                      transformOrigin: 'center center',
                    }}
                  >
                    <span
                      className="absolute left-1/2 bottom-[15%] z-20 pointer-events-none max-w-[68%] truncate font-serif font-bold text-[#FFFDF5] leading-none tracking-[0.02em] text-center whitespace-nowrap rounded-full"
                      style={{
                        left: `calc(50% + ${offsetX}%)`,
                        bottom: `calc(15% + ${offsetY}%)`,
                        transform: 'translateX(-50%)',
                        fontSize: `${ribbonFontSizePx}px`,
                        padding: isCompact
                          ? `${Math.max(1, ribbonFontSizePx * 0.2)}px ${Math.max(2.5, ribbonFontSizePx * 0.48)}px`
                          : `${Math.max(1.5, ribbonFontSizePx * 0.24)}px ${Math.max(4, ribbonFontSizePx * 0.6)}px`,
                        background:
                          'linear-gradient(180deg, #6D28D9 0%, #4C1D95 52%, #2E1065 100%)',
                        border: `${isCompact ? '0.6px' : '1px'} solid rgba(251, 191, 36, 0.85)`,
                        boxShadow:
                          '0 1px 4px rgba(46, 16, 101, 0.72), 0 0 6px rgba(245, 158, 11, 0.42), inset 0 0.5px 0 rgba(255, 253, 245, 0.35)',
                        textShadow:
                          '0 0 1px #2E1065, 0 0 2px #4C1D95, 0 1px 2px rgba(46, 16, 101, 0.95), 0 0 5px rgba(245, 158, 11, 0.65)',
                        WebkitTextStroke: isCompact ? '0.14px #3B0764' : '0.28px #3B0764',
                        paintOrder: 'stroke fill',
                      }}
                    >
                      {resolvedStudioFrame.name!.trim()}
                    </span>
                  </div>
                );
              })()}
          </div>
        </div>
      ) : activeOfficialRoleFrame ? (
        <div
          className={`relative w-full h-full flex items-center justify-center overflow-visible ${
            hasFixedDpSize ? '' : size === 'sm' ? 'scale-[1.32]' : size === 'xs' ? 'scale-[1.24]' : ''
          }`}
        >
          {/* 1. Circular DP aligned precisely to the role frame inner circle opening */}
          <div
            className={`absolute z-10 rounded-full overflow-hidden flex items-center justify-center bg-transparent transition-all duration-150 ${
              isSpeaking ? `ring-2 ${activeSpeakingColor.ringBorder}` : ''
            } ${avatarClassName}`}
            style={
              hasFixedDpSize
                ? {
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    boxShadow: isSpeaking
                      ? `0 0 ${Math.round(14 + (speakingVolume ?? 0.5) * 22)}px ${activeSpeakingColor.glowColor}`
                      : undefined,
                  }
                : {
                    width: `${activeOfficialRoleFrame.dpDiameterPct}%`,
                    height: `${activeOfficialRoleFrame.dpDiameterPct}%`,
                    left: `${activeOfficialRoleFrame.dpCenterX}%`,
                    top: `${activeOfficialRoleFrame.dpCenterY}%`,
                    transform: 'translate(-50%, -50%)',
                    boxShadow: isSpeaking
                      ? `0 0 ${Math.round(14 + (speakingVolume ?? 0.5) * 22)}px ${activeSpeakingColor.glowColor}`
                      : undefined,
                  }
            }
          >
            <img
              src={resolvedAvatarSrc}
              alt={name}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover rounded-full select-none"
              referrerPolicy="no-referrer"
              loading="eager"
            />
          </div>

          {/* 1.5 Optional children overlay (e.g. mute icon / seat emoji) */}
          {children && (
            <div
              className="absolute z-30 rounded-full flex items-center justify-center pointer-events-none overflow-visible"
              style={
                hasFixedDpSize
                  ? { inset: 0, width: '100%', height: '100%' }
                  : {
                      width: `${activeOfficialRoleFrame.dpDiameterPct}%`,
                      height: `${activeOfficialRoleFrame.dpDiameterPct}%`,
                      left: `${activeOfficialRoleFrame.dpCenterX}%`,
                      top: `${activeOfficialRoleFrame.dpCenterY}%`,
                      transform: 'translate(-50%, -50%)',
                    }
              }
            >
              {children}
            </div>
          )}

          {/* 2. Real-time chroma-keyed animated role video frame */}
          {hasFixedDpSize ? (
            <div
              className="absolute z-20 pointer-events-none flex items-center justify-center overflow-visible"
              style={{
                width: `${(100 / activeOfficialRoleFrame.dpDiameterPct) * 100}%`,
                height: `${(100 / activeOfficialRoleFrame.dpDiameterPct) * 100}%`,
                left: '50%',
                top: '50%',
                transform: `translate(-${activeOfficialRoleFrame.dpCenterX}%, -${activeOfficialRoleFrame.dpCenterY}%)`,
              }}
            >
              <OfficialRoleVideoFrame config={activeOfficialRoleFrame} />
            </div>
          ) : (
            <OfficialRoleVideoFrame config={activeOfficialRoleFrame} className="z-20" />
          )}
        </div>
      ) : activeMonthlyTopFrame ? (
        <div
          className={`relative w-full h-full flex items-center justify-center overflow-visible ${
            hasFixedDpSize ? '' : size === 'sm' ? 'scale-[1.28]' : size === 'xs' ? 'scale-[1.2]' : ''
          }`}
        >
          {/* 1. Circular DP aligned to the Monthly Top 3 frame opening */}
          <div
            className={`absolute z-10 rounded-full overflow-hidden flex items-center justify-center bg-transparent transition-all duration-150 ${
              isSpeaking ? `ring-2 ${activeSpeakingColor.ringBorder}` : ''
            } ${avatarClassName}`}
            style={
              hasFixedDpSize
                ? {
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    boxShadow: isSpeaking
                      ? `0 0 ${Math.round(14 + (speakingVolume ?? 0.5) * 22)}px ${activeSpeakingColor.glowColor}`
                      : undefined,
                  }
                : {
                    width: `${activeMonthlyTopFrame.dpDiameterPct}%`,
                    height: `${activeMonthlyTopFrame.dpDiameterPct}%`,
                    left: `${activeMonthlyTopFrame.dpCenterX}%`,
                    top: `${activeMonthlyTopFrame.dpCenterY}%`,
                    transform: 'translate(-50%, -50%)',
                    boxShadow: isSpeaking
                      ? `0 0 ${Math.round(14 + (speakingVolume ?? 0.5) * 22)}px ${activeSpeakingColor.glowColor}`
                      : undefined,
                  }
            }
          >
            <img
              src={resolvedAvatarSrc}
              alt={name}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover rounded-full select-none"
              referrerPolicy="no-referrer"
              loading="eager"
            />
          </div>

          {children && (
            <div
              className="absolute z-30 rounded-full flex items-center justify-center pointer-events-none overflow-visible"
              style={
                hasFixedDpSize
                  ? { inset: 0, width: '100%', height: '100%' }
                  : {
                      width: `${activeMonthlyTopFrame.dpDiameterPct}%`,
                      height: `${activeMonthlyTopFrame.dpDiameterPct}%`,
                      left: `${activeMonthlyTopFrame.dpCenterX}%`,
                      top: `${activeMonthlyTopFrame.dpCenterY}%`,
                      transform: 'translate(-50%, -50%)',
                    }
              }
            >
              {children}
            </div>
          )}

          {/* 2. Real-time cropped & chroma-keyed Monthly Top 3 animated video frame */}
          {hasFixedDpSize ? (
            <div
              className="absolute z-20 pointer-events-none flex items-center justify-center overflow-visible"
              style={{
                width: `${(100 / activeMonthlyTopFrame.dpDiameterPct) * 100}%`,
                height: `${(100 / activeMonthlyTopFrame.dpDiameterPct) * 100}%`,
                left: '50%',
                top: '50%',
                transform: `translate(-${activeMonthlyTopFrame.dpCenterX}%, -${activeMonthlyTopFrame.dpCenterY}%)`,
              }}
            >
              <MonthlyTopVideoFrame config={activeMonthlyTopFrame} />
            </div>
          ) : (
            <MonthlyTopVideoFrame config={activeMonthlyTopFrame} className="z-20" />
          )}
        </div>
      ) : activeVaultVideoFrame ? (
        <div
          className={`relative w-full h-full flex items-center justify-center overflow-visible ${
            hasFixedDpSize ? '' : size === 'sm' ? 'scale-[1.28]' : size === 'xs' ? 'scale-[1.2]' : ''
          }`}
        >
          {/* 1. Circular DP centered cleanly inside the animated Vault Frame opening */}
          <div
            className={`absolute z-10 rounded-full overflow-hidden flex items-center justify-center bg-slate-900 transition-all duration-150 ${
              isSpeaking ? `ring-2 ${activeSpeakingColor.ringBorder}` : ''
            } ${avatarClassName}`}
            style={
              hasFixedDpSize
                ? {
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    boxShadow: isSpeaking
                      ? `0 0 ${Math.round(14 + (speakingVolume ?? 0.5) * 22)}px ${activeSpeakingColor.glowColor}`
                      : undefined,
                  }
                : {
                    width: `${activeVaultVideoFrame.dpDiameterPct}%`,
                    height: `${activeVaultVideoFrame.dpDiameterPct}%`,
                    left: `${activeVaultVideoFrame.dpCenterX}%`,
                    top: `${activeVaultVideoFrame.dpCenterY}%`,
                    transform: 'translate(-50%, -50%)',
                    boxShadow: isSpeaking
                      ? `0 0 ${Math.round(14 + (speakingVolume ?? 0.5) * 22)}px ${activeSpeakingColor.glowColor}`
                      : undefined,
                  }
            }
          >
            <img
              src={resolvedAvatarSrc}
              alt={name}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover rounded-full select-none"
              referrerPolicy="no-referrer"
              loading="eager"
            />
          </div>

          {children && (
            <div
              className="absolute z-30 rounded-full flex items-center justify-center pointer-events-none overflow-visible"
              style={
                hasFixedDpSize
                  ? { inset: 0, width: '100%', height: '100%' }
                  : {
                      width: `${activeVaultVideoFrame.dpDiameterPct}%`,
                      height: `${activeVaultVideoFrame.dpDiameterPct}%`,
                      left: `${activeVaultVideoFrame.dpCenterX}%`,
                      top: `${activeVaultVideoFrame.dpCenterY}%`,
                      transform: 'translate(-50%, -50%)',
                    }
              }
            >
              {children}
            </div>
          )}

          {/* 2. Pre-keyed transparent animated WebP frame from Master Admin Vault */}
          <img
            src={activeVaultVideoFrame.imageUrl}
            alt={activeVaultVideoFrame.name}
            className="relative z-20 w-full h-full object-contain pointer-events-none select-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.6)]"
            style={
              hasFixedDpSize
                ? {
                    position: 'absolute',
                    width: `${(100 / activeVaultVideoFrame.dpDiameterPct) * 100}%`,
                    height: `${(100 / activeVaultVideoFrame.dpDiameterPct) * 100}%`,
                    left: '50%',
                    top: '50%',
                    transform: `translate(-${activeVaultVideoFrame.dpCenterX}%, -${activeVaultVideoFrame.dpCenterY}%) scale(${activeVaultVideoFrame.frameScale})`,
                    transformOrigin: 'center center',
                    maskImage: 'radial-gradient(circle at 50% 48%, transparent 21%, black 24.5%)',
                    WebkitMaskImage: 'radial-gradient(circle at 50% 48%, transparent 21%, black 24.5%)',
                  }
                : {
                    transform: `scale(${activeVaultVideoFrame.frameScale})`,
                    transformOrigin: 'center center',
                    maskImage: 'radial-gradient(circle at 50% 48%, transparent 21%, black 24.5%)',
                    WebkitMaskImage: 'radial-gradient(circle at 50% 48%, transparent 21%, black 24.5%)',
                  }
            }
            loading="eager"
          />
        </div>
      ) : (
        <>
          {/* ━━━━━━━━━━━━━━━━━━━━ LAYER 1: USER DP (BASE LAYER) ━━━━━━━━━━━━━━━━━━━━ */}
          {/* Full circle when no frame is equipped or fixedDpSizePx is set; sized to hug ring otherwise */}
          <div
            className={`relative z-10 rounded-full overflow-hidden flex items-center justify-center shrink-0 bg-transparent transition-all duration-150 ${
              !hasFixedDpSize && isSpecialFrame ? config.avatar : 'w-full h-full'
            } ${
              isSpeaking ? `ring-2 ${activeSpeakingColor.ringBorder}` : ''
            } ${avatarClassName}`}
            style={{
              background: 'transparent',
              boxShadow: isSpeaking
                ? `0 0 ${Math.round(14 + (speakingVolume ?? 0.5) * 22)}px ${activeSpeakingColor.glowColor}`
                : undefined,
              borderColor: isSpeaking ? activeSpeakingColor.primaryColor : undefined,
            }}
          >
            <img
              src={resolvedAvatarSrc}
              alt={name}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover rounded-full select-none"
              referrerPolicy="no-referrer"
              loading="eager"
            />
          </div>

          {/* ━━━━━━━━━━━━━━━━━━━━ LAYER 1.5: UNCLIPPED CHILDREN OVERLAY (ABOVE DP & FRAME) ━━━━━━━━━━━━━━━━━━━━ */}
          {children && (
            <div
              className={`absolute z-30 rounded-full flex items-center justify-center shrink-0 pointer-events-none overflow-visible ${
                !hasFixedDpSize && isSpecialFrame ? config.avatar : 'w-full h-full'
              }`}
            >
              {children}
            </div>
          )}

          {/* ━━━━━━━━━━━━━━━━━━━━ LAYER 2: ANIMATED FRAME OVERLAY (HUGS & FLOWS AROUND DP) ━━━━━━━━━━━━━━━━━━━━ */}
          {isSpecialFrame && (
        <div
          className={`absolute pointer-events-none ${frameZIndexClass} flex items-center justify-center bg-transparent overflow-visible transition-transform duration-150 ease-out ${
            hasFixedDpSize ? '' : 'inset-0 w-full h-full'
          }`}
          style={{
            background: 'transparent',
            ...(hasFixedDpSize
              ? {
                  width: '136%',
                  height: '136%',
                  left: '50%',
                  top: '50%',
                  transform: `translate(-50%, -50%) scale(${('frameScale' in (equippedFrame || {}) ? (equippedFrame as any).frameScale : 1) ?? 1}) translate(${('frameOffsetX' in (equippedFrame || {}) ? (equippedFrame as any).frameOffsetX : 0) ?? 0}px, ${('frameOffsetY' in (equippedFrame || {}) ? (equippedFrame as any).frameOffsetY : 0) ?? 0}px)`,
                }
              : {
                  transform: `scale(${('frameScale' in (equippedFrame || {}) ? (equippedFrame as any).frameScale : 1) ?? 1}) translate(${('frameOffsetX' in (equippedFrame || {}) ? (equippedFrame as any).frameOffsetX : 0) ?? 0}px, ${('frameOffsetY' in (equippedFrame || {}) ? (equippedFrame as any).frameOffsetY : 0) ?? 0}px)`,
                }),
            transformOrigin: 'center center',
          }}
        >
          {/* Seamless Flowing Aura Stream hugging the exact DP circumference (r=36.5) */}
          {!isFirstRecharge && (
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-[19] overflow-visible"
              viewBox="0 0 100 100"
              fill="none"
            >
              <defs>
                <linearGradient id={`dp-flow-ring-${frameIdStr || 'default'}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fde047" stopOpacity="0.95" />
                  <stop offset="35%" stopColor="#38bdf8" stopOpacity="0.9" />
                  <stop offset="70%" stopColor="#ec4899" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#fde047" stopOpacity="0.95" />
                </linearGradient>
              </defs>
              {/* Base inner collar hugging the DP edge (r=36) */}
              <circle
                cx="50"
                cy="50"
                r="36.2"
                stroke={`url(#dp-flow-ring-${frameIdStr || 'default'})`}
                strokeWidth="1.8"
                opacity="0.85"
              />
              {/* Continuous counter-flowing light arc hugging DP */}
              <circle
                cx="50"
                cy="50"
                r="36.8"
                stroke="#ffffff"
                strokeWidth="2"
                strokeDasharray="22 55 18 60"
                strokeLinecap="round"
                className="animate-[spin_4.5s_linear_infinite]"
                style={{
                  transformOrigin: '50px 50px',
                  filter: 'drop-shadow(0 0 4px rgba(253,224,71,0.9))',
                }}
              />
            </svg>
          )}

          {/* A. EXACT ANIMATED FIRST RECHARGE ROYAL FRAME */}
          {isFirstRecharge ? (
            <FirstRechargeFrame />
          ) : isSolarPhoenix ? (
            /* B. MYTHIC SOLAR PHOENIX GOLDEN HALO (Hugs DP at r=36..41) */
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-20 overflow-visible bg-transparent"
              viewBox="0 0 100 100"
              fill="none"
              style={{ background: 'transparent' }}
            >
              <defs>
                <linearGradient id="solar-fire-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="35%" stopColor="#fbbf24" />
                  <stop offset="70%" stopColor="#f97316" />
                  <stop offset="100%" stopColor="#dc2626" />
                </linearGradient>
                <filter id="solar-glow">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>

              {/* Inner Golden Rim Hugging DP (r=36.5) */}
              <circle
                cx="50"
                cy="50"
                r="36.5"
                stroke="url(#solar-fire-grad)"
                strokeWidth="2.6"
              />
              {/* Rotating Solar Flare Ring Flowing Around DP (r=39.5) */}
              <circle
                cx="50"
                cy="50"
                r="39.5"
                stroke="url(#solar-fire-grad)"
                strokeWidth="3.5"
                strokeDasharray="16 5 10 5"
                strokeLinecap="round"
                className="animate-[spin_5s_linear_infinite]"
                style={{ transformOrigin: '50px 50px' }}
                filter="url(#solar-glow)"
              />
              <circle
                cx="50"
                cy="50"
                r="38"
                stroke="#fde047"
                strokeWidth="1.8"
                strokeDasharray="6 8"
                strokeLinecap="round"
                className="animate-[spin_7s_linear_infinite_reverse]"
                style={{ transformOrigin: '50px 50px' }}
              />

              {/* Top Majestic Phoenix Crest */}
              <path
                d="M 31 16 Q 50 2 69 16 Q 50 10 31 16 Z"
                fill="url(#solar-fire-grad)"
                className="animate-pulse"
              />
              {/* Fiery Wing Flares Hugging Left & Right of DP */}
              <path
                d="M 13 38 Q 4 48 14 62 Q 18 50 13 38 Z"
                fill="url(#solar-fire-grad)"
                opacity="0.95"
              />
              <path
                d="M 87 38 Q 96 48 86 62 Q 82 50 87 38 Z"
                fill="url(#solar-fire-grad)"
                opacity="0.95"
              />
              {/* Orbiting Solar Gem Orbs */}
              <circle cx="50" cy="11" r="3" fill="#fef08a" filter="url(#solar-glow)" />
              <circle cx="89" cy="50" r="2.3" fill="#f97316" />
              <circle cx="11" cy="50" r="2.3" fill="#f97316" />
            </svg>
          ) : isCosmic ? (
            /* C. COSMIC GALAXY NEBULA (Hugs DP at r=36..41) */
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-20 overflow-visible bg-transparent"
              viewBox="0 0 100 100"
              fill="none"
              style={{ background: 'transparent' }}
            >
              <defs>
                <linearGradient id="cosmic-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="35%" stopColor="#c084fc" />
                  <stop offset="70%" stopColor="#f472b6" />
                  <stop offset="100%" stopColor="#818cf8" />
                </linearGradient>
                <filter id="cosmic-glow">
                  <feGaussianBlur stdDeviation="2.2" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>

              <circle
                cx="50"
                cy="50"
                r="36.5"
                stroke="url(#cosmic-grad)"
                strokeWidth="2.4"
              />
              {/* Swirling Nebula Rings Flowing Around DP */}
              <circle
                cx="50"
                cy="50"
                r="39.5"
                stroke="url(#cosmic-grad)"
                strokeWidth="3.2"
                strokeDasharray="18 6 10 6"
                strokeLinecap="round"
                className="animate-[spin_6s_linear_infinite]"
                style={{ transformOrigin: '50px 50px' }}
                filter="url(#cosmic-glow)"
              />
              <circle
                cx="50"
                cy="50"
                r="37.8"
                stroke="#e879f9"
                strokeWidth="1.8"
                strokeDasharray="6 9"
                strokeLinecap="round"
                className="animate-[spin_5s_linear_infinite_reverse]"
                style={{ transformOrigin: '50px 50px' }}
              />

              {/* Orbiting Stardust Stars */}
              <circle cx="50" cy="11" r="2.6" fill="#ffffff" filter="url(#cosmic-glow)" />
              <circle cx="84" cy="24" r="2" fill="#38bdf8" />
              <circle cx="89" cy="52" r="2" fill="#f472b6" />
              <circle cx="16" cy="74" r="2" fill="#c084fc" />
              <circle cx="50" cy="89" r="2.3" fill="#ffffff" />
            </svg>
          ) : isRoyalDragon ? (
            /* D. IMPERIAL GOLDEN DRAGON (Hugs DP at r=36..41) */
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-20 overflow-visible bg-transparent"
              viewBox="0 0 100 100"
              fill="none"
              style={{ background: 'transparent' }}
            >
              <defs>
                <linearGradient id="dragon-gold-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fffbeb" />
                  <stop offset="30%" stopColor="#fde047" />
                  <stop offset="70%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#b45309" />
                </linearGradient>
              </defs>

              <circle
                cx="50"
                cy="50"
                r="36.5"
                stroke="#fef08a"
                strokeWidth="2.2"
              />
              {/* Golden Dragon Scale Ring Flowing Around DP */}
              <circle
                cx="50"
                cy="50"
                r="39.5"
                stroke="url(#dragon-gold-grad)"
                strokeWidth="3.8"
                strokeDasharray="14 4 8 4"
                strokeLinecap="round"
                className="animate-[spin_7s_linear_infinite]"
                style={{ transformOrigin: '50px 50px' }}
              />

              {/* Dragon Head at Top of DP */}
              <path
                d="M 33 17 Q 50 4 67 17 Q 50 10 33 17 Z"
                fill="url(#dragon-gold-grad)"
                className="animate-pulse"
              />
              <circle cx="45" cy="11" r="1.8" fill="#ef4444" />
              <circle cx="55" cy="11" r="1.8" fill="#ef4444" />
              <path d="M 14 44 Q 6 52 15 62" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
              <path d="M 86 44 Q 94 52 85 62" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
            </svg>
          ) : isNeonCyber ? (
            /* E. CYBERPUNK MATRIX PULSE (Hugs DP at r=36..41) */
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-20 overflow-visible bg-transparent"
              viewBox="0 0 100 100"
              fill="none"
              style={{ background: 'transparent' }}
            >
              <defs>
                <linearGradient id="cyber-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#06b6d4" />
                  <stop offset="50%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#d946ef" />
                </linearGradient>
              </defs>

              <circle
                cx="50"
                cy="50"
                r="36.5"
                stroke="#06b6d4"
                strokeWidth="2"
              />
              {/* Cyber Circuit Ring Flowing Around DP */}
              <circle
                cx="50"
                cy="50"
                r="39.5"
                stroke="url(#cyber-grad)"
                strokeWidth="3.2"
                strokeDasharray="18 4 6 4"
                strokeLinecap="round"
                className="animate-[spin_5.5s_linear_infinite]"
                style={{ transformOrigin: '50px 50px' }}
              />
              <rect x="47" y="9" width="6" height="3.5" rx="1" fill="#06b6d4" />
              <rect x="47" y="87.5" width="6" height="3.5" rx="1" fill="#d946ef" />
              <rect x="9" y="47" width="3.5" height="6" rx="1" fill="#06b6d4" />
              <rect x="87.5" y="47" width="3.5" height="6" rx="1" fill="#d946ef" />
            </svg>
          ) : isSakura ? (
            /* F. SAKURA PETAL DREAM (Hugs DP at r=36..41) */
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-20 overflow-visible bg-transparent"
              viewBox="0 0 100 100"
              fill="none"
              style={{ background: 'transparent' }}
            >
              <defs>
                <linearGradient id="sakura-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fda4af" />
                  <stop offset="50%" stopColor="#f472b6" />
                  <stop offset="100%" stopColor="#fb7185" />
                </linearGradient>
              </defs>

              <circle
                cx="50"
                cy="50"
                r="36.5"
                stroke="#fbcfe8"
                strokeWidth="2"
              />
              <circle
                cx="50"
                cy="50"
                r="39.2"
                stroke="url(#sakura-grad)"
                strokeWidth="3"
                strokeDasharray="12 5 16 5"
                strokeLinecap="round"
                className="animate-[spin_9s_linear_infinite]"
                style={{ transformOrigin: '50px 50px' }}
              />
              <ellipse cx="50" cy="11" rx="4.5" ry="2.5" fill="#fda4af" transform="rotate(-15 50 11)" />
              <ellipse cx="85" cy="32" rx="4" ry="2.2" fill="#f472b6" transform="rotate(30 85 32)" />
              <ellipse cx="82" cy="72" rx="4" ry="2.2" fill="#fda4af" transform="rotate(60 82 72)" />
              <ellipse cx="18" cy="72" rx="4.5" ry="2.5" fill="#f472b6" transform="rotate(-40 18 72)" />
              <ellipse cx="15" cy="32" rx="4" ry="2.2" fill="#fda4af" transform="rotate(15 15 32)" />
            </svg>
          ) : isCustomFrameImage ? (
            /* Uploaded/Custom PNG/WebP/GIF frame asset centered and hugging the 72% DP */
            <div
              className={`relative w-full h-full flex items-center justify-center ${
                ('effectType' in (equippedFrame || {}) && (equippedFrame as any).effectType === 'spin')
                  ? 'animate-[spin_10s_linear_infinite]'
                  : ('effectType' in (equippedFrame || {}) && (equippedFrame as any).effectType === 'pulse')
                  ? 'animate-[pulse_2.2s_ease-in-out_infinite]'
                  : ('effectType' in (equippedFrame || {}) && (equippedFrame as any).effectType === 'sparkle')
                  ? 'animate-pulse'
                  : ''
              }`}
              style={{
                filter: ('glowColor' in (equippedFrame || {}) && (equippedFrame as any).glowColor)
                  ? `drop-shadow(0 0 10px ${(equippedFrame as any).glowColor})`
                  : ('effectType' in (equippedFrame || {}) && (equippedFrame as any).effectType === 'neon')
                  ? 'drop-shadow(0 0 8px #06b6d4) drop-shadow(0 0 14px #ec4899)'
                  : ('effectType' in (equippedFrame || {}) && (equippedFrame as any).effectType === 'rgb-glow')
                  ? 'drop-shadow(0 0 8px #eab308) drop-shadow(0 0 12px #3b82f6)'
                  : undefined,
              }}
            >
              <img
                src={processedFrameUrl}
                alt={equippedFrame.name || 'Frame'}
                className={`w-full h-full object-contain pointer-events-none select-none bg-transparent drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)] ${
                  shouldRemoveBlackBg ? 'mix-blend-screen' : ''
                }`}
                style={{
                  background: 'transparent',
                  ...(activeBlendMode ? { mixBlendMode: activeBlendMode } : {}),
                  ...(shouldCutoutCenter ? {
                    maskImage: 'radial-gradient(circle at center, transparent 34.5%, black 37.5%)',
                    WebkitMaskImage: 'radial-gradient(circle at center, transparent 34.5%, black 37.5%)',
                  } : {}),
                }}
              />
            </div>
          ) : (
            /* Standard Sovereign Wings Crown SVG frame (Hugs DP at r=36..40) */
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-20 overflow-visible bg-transparent"
              viewBox="0 0 100 100"
              fill="none"
              style={{ background: 'transparent' }}
            >
              <defs>
                <linearGradient id={`frame-grad-${equippedFrame.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="25%" stopColor="#818cf8" />
                  <stop offset="50%" stopColor="#ec4899" />
                  <stop offset="75%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#38bdf8" />
                </linearGradient>
                <linearGradient id={`gold-grad-${equippedFrame.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="50%" stopColor="#eab308" />
                  <stop offset="100%" stopColor="#ca8a04" />
                </linearGradient>
              </defs>

              {/* Inner Gold Rim Hugging DP Edge */}
              <circle
                cx="50"
                cy="50"
                r="36.5"
                stroke={`url(#gold-grad-${equippedFrame.id})`}
                strokeWidth="2.4"
              />
              {/* Outer Flowing Energy Ring Around DP */}
              <circle
                cx="50"
                cy="50"
                r="39.5"
                stroke={`url(#frame-grad-${equippedFrame.id})`}
                strokeWidth="3.5"
                strokeDasharray="10 4 14 4"
                strokeLinecap="round"
                className="animate-[spin_6.5s_linear_infinite]"
                style={{ transformOrigin: '50px 50px' }}
              />

              {/* Crown Top Resting on DP */}
              <path
                d="M 32 18 Q 50 5 68 18 Q 50 12 32 18 Z"
                fill={`url(#gold-grad-${equippedFrame.id})`}
                className="drop-shadow-sm"
              />
              {/* Wing Accents Hugging Left & Right */}
              <path
                d="M 14 40 Q 4 50 15 62 Q 19 52 14 40 Z"
                fill={`url(#frame-grad-${equippedFrame.id})`}
                opacity="0.95"
              />
              <path
                d="M 86 40 Q 96 50 85 62 Q 81 52 86 40 Z"
                fill={`url(#frame-grad-${equippedFrame.id})`}
                opacity="0.95"
              />
            </svg>
          )}
        </div>
      )}
        </>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ LAYER 3: DYNAMIC PRESTIGE BADGE ━━━━━━━━━━━━━━━━━━━━ */}
      {/* Renders equipped medal/badge dynamically around the avatar corner */}
      {showBadge && equippedBadge && (
        <div
          className={`absolute ${badgePositionClass} z-40 flex items-center justify-center filter drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)] pointer-events-auto`}
          title={`${equippedBadge.name || equippedBadge.title}: ${equippedBadge.description || ''}`}
        >
          <div
            className={`rounded-full flex items-center justify-center p-0.5 border shadow-md transition-transform hover:scale-125 cursor-default ${config.badgeSize} ${
              equippedBadge.badgeBg || 'bg-gradient-to-r from-amber-400 to-yellow-500 text-black'
            } ${equippedBadge.borderColor || 'border-amber-300'}`}
            style={{
              boxShadow: `0 0 8px ${equippedBadge.glowColor || 'rgba(245,158,11,0.6)'}`,
            }}
          >
            <span className="leading-none select-none filter drop-shadow-xs">
              {equippedBadge.icon || '🏅'}
            </span>
          </div>
        </div>
      )}

      {/* Optional Mic Indicator at Bottom Left */}
      {showMicIndicator && (
        <div
          className={`absolute -bottom-0.5 -left-0.5 w-4 h-4 rounded-full flex items-center justify-center border border-black shadow-xs z-40 ${
            isMicOn ? 'bg-emerald-500 text-black' : isMuted ? 'bg-gray-600 text-gray-300' : 'bg-rose-500 text-white'
          }`}
        >
          {isMicOn ? (
            <span className="w-1.5 h-1.5 rounded-full bg-black animate-ping" />
          ) : (
            <span className="text-[8px] font-black leading-none">✕</span>
          )}
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━━━━━━ LAYER 4: DYNAMIC SPEAKING WAVEFORM ANIMATION ━━━━━━━━━━━━━━━━━━━━ */}
      {/* Renders concentric audio pulse rings, sound arcs, and dynamic equalizer waveform bars */}
      {showWaveform && isSpeaking && (
        <DynamicAvatarWaveform
          isSpeaking={isSpeaking}
          volume={speakingVolume}
          frequencyBars={waveformBars}
          size={size}
          theme={speakingTheme}
          colorDef={activeSpeakingColor}
          showBadge={false}
        />
      )}
    </div>
  );
};
