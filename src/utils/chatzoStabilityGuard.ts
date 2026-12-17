import React from 'react';

export const CRAZY_ZOO_SYMBOL_ASSETS: readonly string[] = [
  '/assets/games/crazy-zoo/cat.png',
  '/assets/games/crazy-zoo/dog.png',
  '/assets/games/crazy-zoo/rabbit.png',
  '/assets/games/crazy-zoo/sheep.png',
  '/assets/games/crazy-zoo/dolphin.png',
  '/assets/games/crazy-zoo/lion.png',
  '/assets/games/crazy-zoo/eagle.png',
  '/assets/games/crazy-zoo/panda.png',
  '/assets/games/crazy-zoo/wild.png',
  '/assets/games/crazy-zoo/scatter.png',
  '/assets/games/crazy-zoo/bonus.png',
  '/assets/games/crazy-zoo/super.png',
];

export const CHATZO_ROOM_BANNER_ASSETS: readonly string[] = [
  '/assets/home/gala_hero_banner.jpg',
  '/assets/home/card_theme_pastel_melody.jpg',
  '/assets/home/card_theme_aurora_crystal.jpg',
  '/assets/home/card_theme_royal_throne.jpg',
  '/assets/home/card_theme_starlight_palace.jpg',
  '/assets/aistudio/1_3a037348.jpg',
  '/assets/aistudio/2_774fe265.jpg',
  '/assets/aistudio/3_c76ba368.jpg',
  '/assets/aistudio/4_580f5bdd.jpg',
  '/assets/aistudio/5_c4ac6712.jpg',
  '/assets/aistudio/6_e435bac3.jpg',
];

const preloadedAssetStatus = new Map<string, 'loading' | 'loaded' | 'error'>();
const failedAssetUrls = new Set<string>();

/**
 * Lightweight, non-blocking asset preloader with deduplication and safe error isolation.
 * Preloads game symbols and room banners once per session without crashing if any URL fails.
 */
export function preloadChatzoAssets(urls: readonly string[]): Promise<void> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve();
  }

  const uniqueUrls = Array.from(
    new Set(
      urls
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter((u) => Boolean(u) && !preloadedAssetStatus.has(u))
    )
  );

  if (uniqueUrls.length === 0) {
    return Promise.resolve();
  }

  const jobs = uniqueUrls.map(
    (url) =>
      new Promise<void>((resolve) => {
        preloadedAssetStatus.set(url, 'loading');
        try {
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => {
            preloadedAssetStatus.set(url, 'loaded');
            failedAssetUrls.delete(url);
            resolve();
          };
          img.onerror = () => {
            preloadedAssetStatus.set(url, 'error');
            failedAssetUrls.add(url);
            resolve();
          };
          img.src = url;
        } catch {
          preloadedAssetStatus.set(url, 'error');
          failedAssetUrls.add(url);
          resolve();
        }
      })
  );

  return Promise.all(jobs).then(() => undefined);
}

export function clearFailedAssetMark(url?: string): void {
  if (!url) return;
  const trimmed = url.trim();
  failedAssetUrls.delete(trimmed);
  if (preloadedAssetStatus.get(trimmed) === 'error') {
    preloadedAssetStatus.delete(trimmed);
  }
}

export interface SafeAssetImageProps {
  src?: string | null;
  fallbackSrc?: string | string[];
  fallbackNode?: React.ReactNode;
  fallbackGradient?: string;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
  draggable?: boolean;
  loading?: 'eager' | 'lazy';
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
  onError?: () => void;
  onLoad?: () => void;
}

/**
 * Safe image renderer that chains optional fallback URLs and seamlessly falls back
 * to a styled gradient or custom fallback node (such as an inline SVG) so zero
 * broken-image icons or leaked alt-text ever appear.
 */
export const SafeAssetImage: React.FC<SafeAssetImageProps> = ({
  src,
  fallbackSrc,
  fallbackNode,
  fallbackGradient,
  alt = '',
  className = '',
  style,
  draggable = false,
  loading,
  referrerPolicy = 'no-referrer',
  onError,
  onLoad,
}) => {
  const candidateUrls = React.useMemo(() => {
    const raw: string[] = [];
    if (typeof src === 'string' && src.trim()) raw.push(src.trim());
    if (typeof fallbackSrc === 'string' && fallbackSrc.trim()) {
      raw.push(fallbackSrc.trim());
    } else if (Array.isArray(fallbackSrc)) {
      fallbackSrc.forEach((item) => {
        if (typeof item === 'string' && item.trim()) raw.push(item.trim());
      });
    }
    return Array.from(new Set(raw));
  }, [src, fallbackSrc]);

  const firstUnfailedIndex = React.useMemo(() => {
    const idx = candidateUrls.findIndex((u) => !failedAssetUrls.has(u));
    return idx >= 0 ? idx : candidateUrls.length;
  }, [candidateUrls]);

  const [step, setStep] = React.useState<number>(firstUnfailedIndex);

  React.useEffect(() => {
    setStep(firstUnfailedIndex);
  }, [firstUnfailedIndex, src]);

  const activeUrl = candidateUrls[step];

  if (!activeUrl) {
    if (fallbackNode !== undefined && fallbackNode !== null) {
      return React.createElement(React.Fragment, null, fallbackNode);
    }
    if (fallbackGradient) {
      return React.createElement('div', {
        'aria-hidden': 'true',
        className,
        style: { ...(style || {}), background: fallbackGradient },
      });
    }
    return null;
  }

  return React.createElement('img', {
    src: activeUrl,
    alt,
    draggable,
    loading,
    referrerPolicy,
    style,
    className,
    onLoad: () => {
      preloadedAssetStatus.set(activeUrl, 'loaded');
      failedAssetUrls.delete(activeUrl);
      if (onLoad) onLoad();
    },
    onError: () => {
      preloadedAssetStatus.set(activeUrl, 'error');
      failedAssetUrls.add(activeUrl);
      const nextStep = step + 1;
      setStep(nextStep);
      if (nextStep >= candidateUrls.length && onError) {
        onError();
      }
    },
  });
};

export interface ChatzoModuleGuardProps {
  moduleName: string;
  children: React.ReactNode;
  onReset?: () => void;
  onClose?: () => void;
  fallbackMode?: 'modal' | 'inline';
}

interface ChatzoModuleGuardState {
  hasError: boolean;
  errorMessage: string;
  reloadCounter: number;
}

/**
 * Module-scoped Error Boundary that isolates game/modal crashes from the live voice room.
 * Renders a clean "Reload Module" fallback UI so audio seats and room controls stay uninterrupted.
 */
export class ChatzoModuleGuard extends React.Component<
  ChatzoModuleGuardProps,
  ChatzoModuleGuardState
> {
  constructor(props: ChatzoModuleGuardProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      reloadCounter: 0,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ChatzoModuleGuardState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected module error',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[ChatzoModuleGuard:${this.props.moduleName}] Caught module error:`, error, info);
  }

  private handleReload = (): void => {
    this.setState((prev) => ({
      hasError: false,
      errorMessage: '',
      reloadCounter: prev.reloadCounter + 1,
    }));
    if (this.props.onReset) {
      try {
        this.props.onReset();
      } catch (err) {
        console.warn('[ChatzoModuleGuard] onReset handler error:', err);
      }
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return React.createElement(
        React.Fragment,
        { key: this.state.reloadCounter },
        this.props.children
      );
    }

    const { moduleName, onClose, fallbackMode = 'modal' } = this.props;

    const card = React.createElement(
      'div',
      {
        className:
          'w-full max-w-sm rounded-3xl bg-slate-900/95 border border-amber-400/35 p-5 text-center shadow-[0_24px_60px_rgba(0,0,0,0.65)] text-white space-y-3.5',
        onClick: (e: React.MouseEvent) => e.stopPropagation(),
      },
      React.createElement(
        'div',
        {
          className:
            'mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400/25 to-rose-500/25 border border-amber-300/40 flex items-center justify-center text-2xl',
        },
        '🛡️'
      ),
      React.createElement(
        'div',
        { className: 'space-y-1' },
        React.createElement(
          'h3',
          { className: 'text-sm font-black tracking-wide text-amber-200' },
          `${moduleName} Paused`
        ),
        React.createElement(
          'p',
          { className: 'text-xs text-slate-300 leading-relaxed' },
          'Your voice room, mic seats, and diamond wallet are safe. Tap below to reload this module cleanly.'
        )
      ),
      React.createElement(
        'div',
        { className: 'flex items-center justify-center gap-2 pt-1' },
        React.createElement(
          'button',
          {
            type: 'button',
            onClick: this.handleReload,
            className:
              'flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 text-slate-950 text-xs font-black shadow-md hover:brightness-105 active:scale-95 transition cursor-pointer',
          },
          'Reload Module'
        ),
        onClose
          ? React.createElement(
              'button',
              {
                type: 'button',
                onClick: () => {
                  this.setState({ hasError: false, errorMessage: '' });
                  onClose();
                },
                className:
                  'py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold active:scale-95 transition cursor-pointer',
              },
              'Close'
            )
          : null
      )
    );

    if (fallbackMode === 'inline') {
      return React.createElement(
        'div',
        { className: 'w-full flex items-center justify-center p-4' },
        card
      );
    }

    return React.createElement(
      'div',
      {
        className:
          'fixed inset-0 z-[999] isolate flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md pointer-events-auto',
        onClick: () => {
          if (onClose) {
            this.setState({ hasError: false, errorMessage: '' });
            onClose();
          }
        },
      },
      card
    );
  }
}
