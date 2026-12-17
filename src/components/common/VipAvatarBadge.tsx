import React from 'react';
import { Crown, Sparkles, Star } from 'lucide-react';
import { VipTier } from '../../types';

export interface VipAvatarBadgeProps {
  vipTier?: VipTier | string;
  vipLevel?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center';
  showText?: boolean;
  showLevel?: boolean;
  pulse?: boolean;
  className?: string;
}

/**
 * Returns Tailwind CSS classes for the glowing avatar border ring matching VIP/SVIP prestige.
 */
export const getVipAvatarRing = (
  vipTier?: VipTier | string,
  extraGlow: boolean = true
): string => {
  if (vipTier === 'SVIP') {
    return extraGlow
      ? 'p-[2px] bg-gradient-to-tr from-amber-400 via-yellow-200 to-amber-600 shadow-[0_0_14px_rgba(245,158,11,0.65)] ring-1 ring-amber-300/70'
      : 'p-[1.5px] bg-gradient-to-tr from-amber-400 via-yellow-200 to-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.4)]';
  }
  if (vipTier === 'VIP') {
    return extraGlow
      ? 'p-[2px] bg-gradient-to-tr from-purple-500 via-fuchsia-500 to-pink-500 shadow-[0_0_12px_rgba(217,70,239,0.55)] ring-1 ring-purple-300/60'
      : 'p-[1.5px] bg-gradient-to-tr from-purple-500 via-fuchsia-500 to-pink-500 shadow-[0_0_8px_rgba(217,70,239,0.35)]';
  }
  return 'p-[1.5px] bg-gradient-to-tr from-purple-800/40 via-purple-600/30 to-fuchsia-600/20 border border-purple-500/20';
};

/**
 * High-prestige VIP / SVIP indicator badge pinned to user avatars.
 */
export const VipAvatarBadge: React.FC<VipAvatarBadgeProps> = ({
  vipTier = 'none',
  vipLevel,
  size = 'sm',
  position = 'top-right',
  showText = true,
  showLevel = false,
  pulse = true,
  className = '',
}) => {
  if (!vipTier || vipTier === 'none') {
    return null;
  }

  const isSvip = vipTier === 'SVIP';

  // Position coordinates
  const positionClasses = {
    'top-right': 'absolute -top-1.5 -right-1.5',
    'top-left': 'absolute -top-1.5 -left-1.5',
    'bottom-right': 'absolute -bottom-1 -right-1',
    'bottom-left': 'absolute -bottom-1 -left-1',
    'top-center': 'absolute -top-2 left-1/2 -translate-x-1/2',
    'bottom-center': 'absolute -bottom-2 left-1/2 -translate-x-1/2',
  }[position];

  // Size specifications
  const sizeStyles = {
    xs: {
      container: 'px-1 py-0.2 text-[7px]',
      icon: 'w-2 h-2',
      crownText: 'SVIP',
      vipText: 'VIP',
    },
    sm: {
      container: 'px-1.5 py-0.5 text-[8px]',
      icon: 'w-2.5 h-2.5',
      crownText: 'SVIP',
      vipText: 'VIP',
    },
    md: {
      container: 'px-2 py-0.5 text-[9px]',
      icon: 'w-3 h-3',
      crownText: 'SVIP',
      vipText: 'VIP',
    },
    lg: {
      container: 'px-2.5 py-1 text-[10px]',
      icon: 'w-3.5 h-3.5',
      crownText: 'SVIP',
      vipText: 'VIP',
    },
  }[size];

  if (isSvip) {
    return (
      <div
        className={`${positionClasses} z-20 flex items-center space-x-0.5 rounded-full font-black tracking-tighter leading-none transition-transform duration-150 select-none ${
          sizeStyles.container
        } bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-500 text-slate-950 border border-yellow-100/90 shadow-[0_2px_8px_rgba(245,158,11,0.7)] ${
          pulse ? 'hover:scale-110' : ''
        } ${className}`}
        title={`Chatzo SVIP ${vipLevel ? `Lv.${vipLevel}` : 'Member'} (Super VIP Prestige)`}
      >
        <Crown className={`${sizeStyles.icon} fill-slate-950 text-slate-950 drop-shadow-xs shrink-0`} />
        {showText && (
          <span className="font-extrabold uppercase">
            {sizeStyles.crownText}
            {showLevel && vipLevel ? `.${vipLevel}` : ''}
          </span>
        )}
      </div>
    );
  }

  // Standard VIP
  return (
    <div
      className={`${positionClasses} z-20 flex items-center space-x-0.5 rounded-full font-black tracking-tighter leading-none transition-transform duration-150 select-none ${
        sizeStyles.container
      } bg-gradient-to-r from-fuchsia-600 via-purple-600 to-indigo-600 text-white border border-fuchsia-300/80 shadow-[0_2px_8px_rgba(192,38,211,0.6)] ${
        pulse ? 'hover:scale-110' : ''
      } ${className}`}
      title={`Chatzo VIP ${vipLevel ? `Lv.${vipLevel}` : 'Member'} (Premium VIP)`}
    >
      <Sparkles className={`${sizeStyles.icon} fill-white text-white drop-shadow-xs shrink-0`} />
      {showText && (
        <span className="font-extrabold uppercase">
          {sizeStyles.vipText}
          {showLevel && vipLevel ? `.${vipLevel}` : ''}
        </span>
      )}
    </div>
  );
};

export interface VipAvatarProps {
  src: string;
  alt?: string;
  vipTier?: VipTier | string;
  vipLevel?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'rounded' | 'circle';
  showLiveDot?: boolean;
  showBadge?: boolean;
  badgePosition?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center';
  badgeSize?: 'xs' | 'sm' | 'md' | 'lg';
  showBadgeText?: boolean;
  showBadgeLevel?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  className?: string;
  imageClassName?: string;
}

/**
 * All-in-one VIP Avatar with luxury border glow, animated aura, and visual VIP/SVIP indicator badge.
 */
export const VipAvatar: React.FC<VipAvatarProps> = ({
  src,
  alt = 'User Avatar',
  vipTier = 'none',
  vipLevel,
  size = 'md',
  shape = 'rounded',
  showLiveDot = false,
  showBadge = true,
  badgePosition = 'top-right',
  badgeSize,
  showBadgeText = true,
  showBadgeLevel = false,
  onClick,
  className = '',
  imageClassName = '',
}) => {
  const dimensionClasses = {
    xs: 'w-6 h-6',
    sm: 'w-8 h-8',
    md: 'w-12 h-12',
    lg: 'w-14 h-14',
    xl: 'w-16 h-16',
  }[size];

  const defaultBadgeSize =
    badgeSize || (size === 'xs' ? 'xs' : size === 'sm' ? 'xs' : size === 'md' ? 'sm' : 'md');

  const shapeOuter = shape === 'circle' ? 'rounded-full' : 'rounded-2xl';
  const shapeInner = shape === 'circle' ? 'rounded-full' : 'rounded-[14px]';

  const ringClass = getVipAvatarRing(vipTier, vipTier === 'SVIP' || vipTier === 'VIP');

  return (
    <div
      onClick={onClick}
      className={`relative shrink-0 ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {/* Golden Aura Glow for SVIP */}
      {vipTier === 'SVIP' && (
        <span className={`absolute -inset-1 ${shapeOuter} bg-gradient-to-r from-amber-400 to-yellow-500 opacity-40 blur-sm pointer-events-none animate-pulse`} />
      )}

      {/* Royal Purple Aura Glow for VIP */}
      {vipTier === 'VIP' && (
        <span className={`absolute -inset-1 ${shapeOuter} bg-gradient-to-r from-fuchsia-500 to-purple-600 opacity-30 blur-sm pointer-events-none animate-pulse`} />
      )}

      {/* Avatar Container with Prestige Border Ring */}
      <div className={`${dimensionClasses} ${shapeOuter} ${ringClass} transition-transform duration-200 relative`}>
        <img
          src={src}
          alt={alt}
          className={`w-full h-full ${shapeInner} object-cover ${imageClassName}`}
          referrerPolicy="no-referrer"
        />
      </div>

      {/* VIP / SVIP Indicator Badge */}
      {showBadge && (
        <VipAvatarBadge
          vipTier={vipTier}
          vipLevel={vipLevel}
          size={defaultBadgeSize}
          position={badgePosition}
          showText={showBadgeText}
          showLevel={showBadgeLevel}
        />
      )}

      {/* Live Pulsating Green Dot */}
      {showLiveDot && (
        <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 z-10 pointer-events-none">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-[#11091f]"></span>
        </span>
      )}
    </div>
  );
};
