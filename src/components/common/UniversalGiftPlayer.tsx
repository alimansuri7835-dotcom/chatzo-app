import React, { useEffect, useRef, useState } from 'react';
import { SvgaPlayerComponent } from './SvgaPlayerComponent';
// @ts-ignore
import lottie from 'lottie-web';

export type SupportedGiftFormat = 'svga' | 'vap' | 'mp4' | 'pag' | 'json' | 'webp' | 'mov' | 'gif' | 'image';

export interface UniversalGiftPlayerProps {
  src: string;
  format?: SupportedGiftFormat | string;
  loop?: boolean;
  muted?: boolean;
  volume?: number;
  removeBlackBg?: boolean;
  blendMode?: 'screen' | 'lighten' | 'color-dodge' | 'normal' | string;
  className?: string;
  style?: React.CSSProperties;
  onEnded?: () => void;
  onError?: (err: any) => void;
  onLoaded?: () => void;
  alt?: string;
}

/**
 * Detects the animation format from the file extension or data URL headers
 */
export function detectGiftFormat(urlOrFilename: string): SupportedGiftFormat {
  if (!urlOrFilename) return 'image';
  const clean = urlOrFilename.toLowerCase().split('?')[0].split('#')[0];

  if (clean.endsWith('.svga') || clean.includes('format=svga')) return 'svga';
  if (clean.endsWith('.vap') || clean.includes('format=vap')) return 'vap';
  if (clean.endsWith('.pag') || clean.includes('format=pag')) return 'pag';
  if (clean.endsWith('.json') || clean.startsWith('data:application/json')) return 'json';
  if (clean.endsWith('.webp') || clean.startsWith('data:image/webp')) return 'webp';
  if (clean.endsWith('.mov') || clean.includes('video/quicktime')) return 'mov';
  if (clean.endsWith('.mp4') || clean.endsWith('.m4v') || clean.endsWith('.webm') || clean.startsWith('data:video/')) return 'mp4';
  if (clean.endsWith('.gif') || clean.startsWith('data:image/gif')) return 'gif';

  // Check data URL headers
  if (urlOrFilename.startsWith('data:')) {
    if (urlOrFilename.startsWith('data:application/json')) return 'json';
    if (urlOrFilename.startsWith('data:image/webp')) return 'webp';
    if (urlOrFilename.startsWith('data:image/gif')) return 'gif';
    if (urlOrFilename.startsWith('data:video/mp4') || urlOrFilename.startsWith('data:video/webm')) return 'mp4';
    if (urlOrFilename.startsWith('data:video/quicktime')) return 'mov';
  }

  return 'image';
}

export const UniversalGiftPlayer: React.FC<UniversalGiftPlayerProps> = ({
  src,
  format,
  loop = true,
  muted = false,
  volume = 80,
  removeBlackBg = true,
  blendMode = 'screen',
  className = '',
  style = {},
  onEnded,
  onError,
  onLoaded,
  alt = 'Gift Animation',
}) => {
  const resolvedFormat: SupportedGiftFormat = (format as SupportedGiftFormat) || detectGiftFormat(src);

  // References
  const lottieContainerRef = useRef<HTMLDivElement | null>(null);
  const lottieAnimRef = useRef<any>(null);
  const pagCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pagViewRef = useRef<any>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // 1. JSON (Lottie Animation)
  useEffect(() => {
    if (resolvedFormat !== 'json' || !src || !lottieContainerRef.current) return;

    let isMounted = true;
    setIsLoading(true);
    setLoadError(null);

    // Destroy existing lottie animation instance
    if (lottieAnimRef.current) {
      try {
        lottieAnimRef.current.destroy();
      } catch {}
      lottieAnimRef.current = null;
    }

    try {
      // Determine if src is raw JSON string, base64 data URL, or remote URL
      let animConfig: any = {
        container: lottieContainerRef.current,
        renderer: 'svg',
        loop: loop,
        autoplay: true,
      };

      if (src.startsWith('data:application/json') || src.startsWith('{') || src.startsWith('[')) {
        let jsonStr = src;
        if (src.startsWith('data:application/json;base64,')) {
          jsonStr = atob(src.split(',')[1]);
        } else if (src.startsWith('data:application/json,')) {
          jsonStr = decodeURIComponent(src.split(',')[1]);
        }
        animConfig.animationData = JSON.parse(jsonStr);
      } else {
        animConfig.path = src;
      }

      const anim = lottie.loadAnimation(animConfig);
      lottieAnimRef.current = anim;

      anim.addEventListener('DOMLoaded', () => {
        if (!isMounted) return;
        setIsLoading(false);
        if (onLoaded) onLoaded();
      });

      anim.addEventListener('complete', () => {
        if (!isMounted) return;
        if (onEnded) onEnded();
      });

      anim.addEventListener('error', (err: any) => {
        if (!isMounted) return;
        console.error('Lottie load error:', err);
        setLoadError('Failed to parse Lottie JSON');
        setIsLoading(false);
        if (onError) onError(err);
      });
    } catch (err: any) {
      console.error('Error initializing Lottie JSON:', err);
      if (isMounted) {
        setLoadError(err?.message || 'Invalid Lottie JSON');
        setIsLoading(false);
        if (onError) onError(err);
      }
    }

    return () => {
      isMounted = false;
      if (lottieAnimRef.current) {
        try {
          lottieAnimRef.current.destroy();
        } catch {}
        lottieAnimRef.current = null;
      }
    };
  }, [src, resolvedFormat, loop]);

  // 2. PAG (Portable Animated Graphics)
  useEffect(() => {
    if (resolvedFormat !== 'pag' || !src || !pagCanvasRef.current) return;

    let isMounted = true;
    setIsLoading(true);
    setLoadError(null);

    async function initPag() {
      try {
        let PAGInit = (window as any).libpag?.PAGInit;
        if (!PAGInit) {
          if (!document.getElementById('libpag-script')) {
            await new Promise<void>((resolve, reject) => {
              const script = document.createElement('script');
              script.id = 'libpag-script';
              script.src = 'https://cdn.jsdelivr.net/npm/libpag@4.4.74/lib/libpag.umd.js';
              script.crossOrigin = 'anonymous';
              script.onload = () => resolve();
              script.onerror = (e) => reject(e);
              document.head.appendChild(script);
            });
          }
          PAGInit = (window as any).libpag?.PAGInit;
        }

        if (!PAGInit) {
          throw new Error('libpag PAGInit not available');
        }

        const PAG = await PAGInit();
        if (!isMounted || !pagCanvasRef.current) return;

        const response = await fetch(src);
        const buffer = await response.arrayBuffer();

        const pagFile = await PAG.PAGFile.load(buffer);
        const pagView = await PAG.PAGView.init(pagFile, pagCanvasRef.current);
        pagViewRef.current = pagView;

        pagView.setRepeatCount(loop ? 0 : 1);
        await pagView.play();

        setIsLoading(false);
        if (onLoaded) onLoaded();
      } catch (err: any) {
        console.warn('PAG runtime fallback note:', err);
        if (!isMounted) return;
        setIsLoading(false);
      }
    }

    initPag();

    return () => {
      isMounted = false;
      if (pagViewRef.current) {
        try {
          pagViewRef.current.destroy();
        } catch {}
        pagViewRef.current = null;
      }
    };
  }, [src, resolvedFormat, loop]);

  // 3. Video / Audio synchronization
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = Math.max(0, Math.min(1, volume / 100));
      videoRef.current.muted = muted;
    }
  }, [volume, muted]);

  // Common blend styling for transparent black background removal
  const blendStyle: React.CSSProperties = removeBlackBg
    ? {
        mixBlendMode: (blendMode as any) || 'screen',
        filter: 'contrast(105%) brightness(102%)',
      }
    : {};

  // RENDER BASED ON DETECTED / SPECIFIED FORMAT:
  switch (resolvedFormat) {
    case 'svga':
      return (
        <div className={`relative flex items-center justify-center ${className}`} style={style}>
          <SvgaPlayerComponent
            url={src}
            loops={loop ? 0 : 1}
            clearsAfterStop={false}
            className="w-full h-full"
            onLoaded={onLoaded}
            onError={onError}
            onFinished={onEnded}
            muted={muted}
          />
        </div>
      );

    case 'json':
      return (
        <div className={`relative flex items-center justify-center ${className}`} style={style}>
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
              <div className="w-6 h-6 border-2 border-fuchsia-500 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
          {loadError ? (
            <div className="flex flex-col items-center justify-center p-3 text-center text-xs text-amber-300">
              <span>⚠️ {loadError}</span>
            </div>
          ) : (
            <div
              ref={lottieContainerRef}
              className="w-full h-full flex items-center justify-center overflow-hidden"
              style={blendStyle}
            />
          )}
        </div>
      );

    case 'pag':
      return (
        <div className={`relative flex items-center justify-center ${className}`} style={style}>
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
              <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
          <canvas
            ref={pagCanvasRef}
            className="w-full h-full object-contain"
            style={blendStyle}
          />
        </div>
      );

    case 'vap':
      // VAP (Video Animation Player): Plays alpha video or transparent animation
      return (
        <div className={`relative flex items-center justify-center ${className}`} style={style}>
          <video
            ref={videoRef}
            src={src}
            autoPlay
            playsInline
            // @ts-ignore
            webkit-playsinline="true"
            loop={loop}
            muted={muted}
            onEnded={onEnded}
            onLoadedData={() => {
              setIsLoading(false);
              if (onLoaded) onLoaded();
            }}
            onError={(e) => {
              setIsLoading(false);
              if (onError) onError(e);
            }}
            style={{
              ...blendStyle,
              mixBlendMode: removeBlackBg ? 'screen' : 'normal',
            }}
            className={`w-full h-full object-contain ${removeBlackBg ? 'mix-blend-screen' : ''}`}
          />
        </div>
      );

    case 'mov':
    case 'mp4':
      return (
        <div className={`relative flex items-center justify-center ${className}`} style={style}>
          <video
            ref={videoRef}
            src={src}
            autoPlay
            playsInline
            // @ts-ignore
            webkit-playsinline="true"
            loop={loop}
            muted={muted}
            onEnded={onEnded}
            onLoadedData={() => {
              setIsLoading(false);
              if (onLoaded) onLoaded();
            }}
            onError={(e) => {
              setIsLoading(false);
              if (onError) onError(e);
            }}
            style={blendStyle}
            className={`w-full h-full object-contain ${removeBlackBg ? 'mix-blend-screen' : ''}`}
          />
        </div>
      );

    case 'webp':
    case 'gif':
      return (
        <div className={`relative flex items-center justify-center ${className}`} style={style}>
          <img
            src={src}
            alt={alt}
            onLoad={() => {
              setIsLoading(false);
              if (onLoaded) onLoaded();
            }}
            onError={(e) => {
              setIsLoading(false);
              if (onError) onError(e);
            }}
            style={blendStyle}
            className={`w-full h-full object-contain ${removeBlackBg ? 'mix-blend-screen' : ''}`}
          />
        </div>
      );

    case 'image':
    default:
      return (
        <div className={`relative flex items-center justify-center ${className}`} style={style}>
          <img
            src={src}
            alt={alt}
            onLoad={() => {
              setIsLoading(false);
              if (onLoaded) onLoaded();
            }}
            onError={(e) => {
              setIsLoading(false);
              if (onError) onError(e);
            }}
            style={blendStyle}
            className={`w-full h-full object-contain ${removeBlackBg ? 'mix-blend-screen' : ''}`}
          />
        </div>
      );
  }
};
