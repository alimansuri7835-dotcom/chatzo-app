import React, { useId } from 'react';
import { clampEdgeFadePct } from '../../services/giftAddStudioService';

interface GiftFourSideFeatherMaskProps {
  fadeEnabled: boolean;
  fadeTop: number;
  fadeBottom: number;
  fadeLeft: number;
  fadeRight: number;
  className?: string;
  children: React.ReactNode;
}

/**
 * Renders gift media with independent 4-side edge fading using an SVG <mask>
 * that multiplies a horizontal linearGradient and vertical linearGradient
 * (opaque black = transparent edge, opaque white = visible center).
 * When fadeEnabled is false, renders children directly with zero masking.
 */
export const GiftFourSideFeatherMask: React.FC<GiftFourSideFeatherMaskProps> = ({
  fadeEnabled,
  fadeTop,
  fadeBottom,
  fadeLeft,
  fadeRight,
  className = 'w-full h-full',
  children,
}) => {
  const reactId = useId();
  const safeId = reactId.replace(/[^a-zA-Z0-9_-]/g, '');
  const horizId = `chatzo-hgrad-${safeId}`;
  const vertId = `chatzo-vgrad-${safeId}`;
  const maskId = `chatzo-4fade-${safeId}`;

  if (!fadeEnabled) {
    return <div className={`${className} flex items-center justify-center`}>{children}</div>;
  }

  const left = clampEdgeFadePct(fadeLeft, 12);
  const right = clampEdgeFadePct(fadeRight, 12);
  const top = clampEdgeFadePct(fadeTop, 12);
  const bottom = clampEdgeFadePct(fadeBottom, 12);

  const leftStop = `${left}%`;
  const rightStop = `${Math.max(left, 100 - right)}%`;
  const topStop = `${top}%`;
  const bottomStop = `${Math.max(top, 100 - bottom)}%`;

  return (
    <svg
      className={`${className} pointer-events-none select-none isolate`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* Horizontal Gradient (Left & Right independent) */}
        <linearGradient id={horizId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={left > 0 ? 'black' : 'white'} stopOpacity="1" />
          <stop offset={leftStop} stopColor="white" stopOpacity="1" />
          <stop offset={rightStop} stopColor="white" stopOpacity="1" />
          <stop offset="100%" stopColor={right > 0 ? 'black' : 'white'} stopOpacity="1" />
        </linearGradient>

        {/* Vertical Gradient (Top & Bottom independent) */}
        <linearGradient id={vertId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={top > 0 ? 'black' : 'white'} stopOpacity="1" />
          <stop offset={topStop} stopColor="white" stopOpacity="1" />
          <stop offset={bottomStop} stopColor="white" stopOpacity="1" />
          <stop offset="100%" stopColor={bottom > 0 ? 'black' : 'white'} stopOpacity="1" />
        </linearGradient>

        {/* Multiply both gradients inside the mask */}
        <mask
          id={maskId}
          maskUnits="objectBoundingBox"
          maskContentUnits="objectBoundingBox"
        >
          <rect x="0" y="0" width="1" height="1" fill={`url(#${horizId})`} />
          <rect
            x="0"
            y="0"
            width="1"
            height="1"
            fill={`url(#${vertId})`}
            style={{ mixBlendMode: 'multiply' }}
          />
        </mask>
      </defs>

      <g mask={`url(#${maskId})`}>
        <foreignObject x="0" y="0" width="100%" height="100%">
          <div
            {...({ xmlns: 'http://www.w3.org/1999/xhtml' } as any)}
            className="w-full h-full flex items-center justify-center isolate"
          >
            {children}
          </div>
        </foreignObject>
      </g>
    </svg>
  );
};
