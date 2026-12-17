import React from 'react';
import { FIRST_RECHARGE_BONUS_FRAME_VIDEO_URL } from '../../config/rechargePacks';

interface FirstRechargeFrameProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

/**
 * Animated First Recharge Royal Crown & Treasure Avatar Frame
 * Renders the user-uploaded First Recharge animated frame video cleanly around the circular DP
 * with center cutout & dark-background screen blending so the user's photo shines crisply inside.
 */
export const FirstRechargeFrame: React.FC<FirstRechargeFrameProps> = ({
  className = '',
}) => {
  return (
    <div
      className={`relative w-full h-full aspect-square pointer-events-none select-none overflow-visible flex items-center justify-center ${className}`}
      style={{ background: 'transparent' }}
    >
      {/* Subtle golden inner halo hugging the circular avatar */}
      <div
        className="absolute w-[75%] h-[75%] rounded-full pointer-events-none"
        style={{
          boxShadow:
            '0 0 10px rgba(251, 146, 60, 0.7), inset 0 0 6px rgba(254, 240, 138, 0.5)',
        }}
      />

      {/* Uploaded First Recharge Animated Frame Video */}
      <div
        className="relative w-[132%] h-[132%] max-w-none flex items-center justify-center pointer-events-none overflow-hidden rounded-full"
        style={{
          WebkitMaskImage:
            'radial-gradient(circle at 50% 50%, transparent 25.5%, rgba(0,0,0,0.65) 28.5%, black 31%, black 67%, transparent 74%)',
          maskImage:
            'radial-gradient(circle at 50% 50%, transparent 25.5%, rgba(0,0,0,0.65) 28.5%, black 31%, black 67%, transparent 74%)',
        }}
      >
        <video
          src={FIRST_RECHARGE_BONUS_FRAME_VIDEO_URL}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className="w-full h-full object-cover pointer-events-none select-none"
          style={{
            mixBlendMode: 'screen',
            filter: 'contrast(1.42) brightness(0.92) saturate(1.25)',
            transform: 'scale(1.03)',
          }}
        />
      </div>
    </div>
  );
};
