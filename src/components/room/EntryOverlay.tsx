import React, { useEffect, useRef } from 'react';
import { QueuedEntryPlayback } from '../../services/entryStudioService';
import { GiftFourSideFeatherMask } from '../common/GiftFourSideFeatherMask';
import { DEFAULT_AVATAR_DATA_URI } from '../../utils/freshPlaceholders';

interface EntryOverlayProps {
  playback: QueuedEntryPlayback | null;
  onComplete: (queueId: string) => void;
}

export const EntryOverlay: React.FC<EntryOverlayProps> = ({
  playback,
  onComplete,
}) => {
  const completedIdRef = useRef<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const finishCurrent = (queueId: string) => {
    if (completedIdRef.current === queueId) return;
    completedIdRef.current = queueId;
    onComplete(queueId);
  };

  useEffect(() => {
    if (!playback) {
      completedIdRef.current = null;
      return;
    }

    const { queueId, entry } = playback;
    if (completedIdRef.current === queueId) {
      completedIdRef.current = null;
    }

    const safeDurationMs =
      Number.isFinite(entry.durationMs) && entry.durationMs > 0
        ? entry.durationMs
        : 4000;

    // For images, advance strictly on durationMs; for MP4, use durationMs as a safe fallback
    // if onEnded doesn't fire (or media stalls), advancing immediately when onEnded fires.
    const timeoutMs = entry.mediaType === 'mp4' ? Math.max(safeDurationMs, 4000) : safeDurationMs;
    const timer = setTimeout(() => {
      finishCurrent(queueId);
    }, timeoutMs);

    if (entry.mediaType === 'mp4' && videoRef.current) {
      const el = videoRef.current;
      el.currentTime = 0;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          el.muted = true;
          el.play().catch(() => {
            finishCurrent(queueId);
          });
        });
      }
    }

    return () => {
      clearTimeout(timer);
    };
  }, [playback?.queueId]);

  if (!playback) return null;

  const { queueId, entry, user } = playback;

  return (
    <div
      key={queueId}
      className="fixed inset-0 z-[140] pointer-events-none flex items-center justify-center overflow-hidden animate-in fade-in duration-300"
    >
      {/* Full-width Entrance Media with 4-Side Edge Fade Mask */}
      <div className="relative w-full max-w-[460px] h-[52vh] flex items-center justify-center isolate">
        <GiftFourSideFeatherMask
          fadeEnabled={typeof entry.fadeEnabled === 'boolean' ? entry.fadeEnabled : true}
          fadeTop={Number(entry.fadeTop ?? 12)}
          fadeBottom={Number(entry.fadeBottom ?? 12)}
          fadeLeft={Number(entry.fadeLeft ?? 12)}
          fadeRight={Number(entry.fadeRight ?? 12)}
          className="w-full h-full"
        >
          {entry.mediaType === 'mp4' ? (
            <video
              ref={videoRef}
              src={entry.url}
              autoPlay
              muted
              playsInline
              onEnded={() => finishCurrent(queueId)}
              onError={() => finishCurrent(queueId)}
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              src={entry.url}
              alt={entry.title}
              onError={() => finishCurrent(queueId)}
              className="w-full h-full object-cover"
            />
          )}
        </GiftFourSideFeatherMask>

        {/* Centered User DP + Name Only (no banner box) */}
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none px-4">
          <img
            src={user.avatar || DEFAULT_AVATAR_DATA_URI}
            alt={user.name || 'User'}
            className="w-16 h-16 rounded-full object-cover border-2 border-amber-300 shadow-[0_6px_24px_rgba(0,0,0,0.6)] shrink-0"
          />
          <p className="mt-2 max-w-[78vw] truncate text-center text-sm font-black text-white tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] [text-shadow:0_2px_8px_rgba(0,0,0,0.95),0_0_12px_rgba(0,0,0,0.7)]">
            {user.name || 'Member'}
          </p>
        </div>
      </div>
    </div>
  );
};
