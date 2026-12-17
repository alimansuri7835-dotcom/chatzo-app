import React, { useEffect, useRef, useState } from 'react';
// @ts-ignore
import SVGAModule from 'svgaplayerweb';

// Resilient fallback extraction of SVGA constructor
const SVGA: any = (SVGAModule as any)?.default || SVGAModule || (typeof window !== 'undefined' ? (window as any).SVGA : null);

interface SvgaPlayerComponentProps {
  url: string;
  loops?: number; // 0 for infinite loop, 1 for play once
  clearsAfterStop?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onFinished?: () => void;
  onError?: (error: any) => void;
  onLoaded?: (videoItem: any) => void;
  muted?: boolean;
}

export const SvgaPlayerComponent: React.FC<SvgaPlayerComponentProps> = ({
  url,
  loops = 0,
  clearsAfterStop = false,
  className = '',
  style = {},
  onFinished,
  onError,
  onLoaded,
  muted = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!url || !containerRef.current) return;

    let isMounted = true;
    setIsLoading(true);
    setLoadError(null);

    // Clean up any existing canvas in container
    if (containerRef.current) {
      containerRef.current.innerHTML = '';
    }

    try {
      if (!SVGA || !SVGA.Player || !SVGA.Parser) {
        throw new Error('SVGA Player library is not initialized');
      }

      const player = new SVGA.Player(containerRef.current);
      const parser = new SVGA.Parser();
      playerRef.current = player;

      player.loops = loops;
      player.clearsAfterStop = clearsAfterStop;

      // Handle onFinished callback
      player.onFinished(() => {
        if (isMounted && onFinished) {
          onFinished();
        }
      });

      // Load SVGA animation file
      parser.load(
        url,
        (videoItem: any) => {
          if (!isMounted) return;
          setIsLoading(false);

          try {
            player.setVideoItem(videoItem);
            player.startAnimation();

            if (onLoaded) {
              onLoaded(videoItem);
            }
          } catch (animErr: any) {
            console.error('SVGA setVideoItem/start error:', animErr);
            setLoadError(animErr.message || 'Error playing SVGA');
            if (onError) onError(animErr);
          }
        },
        (error: any) => {
          if (!isMounted) return;
          console.error('SVGA parser load error:', error);
          setIsLoading(false);
          setLoadError(error?.message || 'Failed to parse SVGA file');
          if (onError) onError(error);
        }
      );
    } catch (err: any) {
      console.error('SVGA initialization error:', err);
      setIsLoading(false);
      setLoadError(err.message || 'SVGA not supported');
      if (onError) onError(err);
    }

    return () => {
      isMounted = false;
      try {
        if (playerRef.current) {
          playerRef.current.stopAnimation();
          playerRef.current.clear();
        }
      } catch {}
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [url, loops, clearsAfterStop]);

  if (loadError) {
    return (
      <div
        className={`flex flex-col items-center justify-center p-3 rounded-xl bg-rose-50 border border-rose-200 text-[#0F172A] text-xs text-center ${className}`}
        style={style}
      >
        <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mb-1">
          ⚠️
        </div>
        <span className="font-bold">SVGA Load Notice</span>
        <span className="text-[10px] text-[#64748B] mt-0.5 max-w-[200px] truncate">{loadError}</span>
      </div>
    );
  }

  return (
    <div className={`relative flex items-center justify-center ${className}`} style={style}>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
          <div className="w-6 h-6 border-2 border-fuchsia-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      <div
        ref={containerRef}
        className="w-full h-full flex items-center justify-center overflow-hidden"
      />
    </div>
  );
};
