import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GiftItem, ManagedGift } from '../../types';
import { SeatGiftFlightEvent } from '../../utils/giftTypes';
import { soundEngine } from '../../utils/soundEffects';
import { GiftVisualIcon } from './GiftVisualIcon';
import { UniversalGiftPlayer } from '../common/UniversalGiftPlayer';

type GiftEffectKind = 'banana' | 'kiss' | 'standard';

interface ActiveProjectile {
  id: string;
  gift: GiftItem | ManagedGift;
  combo: number;
  startX: number;
  startY: number;
  midX: number;
  midY: number;
  endX: number;
  endY: number;
  senderName: string;
  senderAvatar: string;
  senderSeatIndex?: number | null;
  receiverSeatIndex: number;
  receiverName: string;
  receiverAvatar?: string;
  effectKind: GiftEffectKind;
}

interface ActiveSeatBurst {
  id: string;
  x: number;
  y: number;
  combo: number;
  effectKind: 'banana' | 'kiss';
  thumbUrl: string;
  giftName?: string;
}

interface SeatGiftFlightLayerProps {
  seatCapacity?: number;
}

const BANANA_PARTICLES = [
  { emoji: '🍌', dx: -44, dy: -38, rot: -25 },
  { emoji: '✨', dx: 42, dy: -42, rot: 20 },
  { emoji: '⭐', dx: -48, dy: 14, rot: -15 },
  { emoji: '🎉', dx: 48, dy: 18, rot: 28 },
  { emoji: '💫', dx: 0, dy: -54, rot: 0 },
  { emoji: '🍌', dx: -26, dy: 42, rot: 35 },
  { emoji: '⚡', dx: 28, dy: 40, rot: -18 },
];

const KISS_PARTICLES = [
  { emoji: '💋', dx: -42, dy: -36, rot: -18 },
  { emoji: '❤️', dx: 40, dy: -40, rot: 16 },
  { emoji: '💖', dx: -46, dy: 12, rot: -22 },
  { emoji: '💕', dx: 46, dy: 14, rot: 22 },
  { emoji: '💋', dx: 0, dy: -54, rot: 0 },
  { emoji: '✨', dx: -26, dy: 38, rot: -10 },
  { emoji: '💗', dx: 28, dy: 38, rot: 14 },
];

export const SeatGiftFlightLayer: React.FC<SeatGiftFlightLayerProps> = ({ seatCapacity = 8 }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const timeoutsRef = useRef<number[]>([]);
  const [projectiles, setProjectiles] = useState<ActiveProjectile[]>([]);
  const [bursts, setBursts] = useState<ActiveSeatBurst[]>([]);

  // Calculate coordinates fallback if DOM element not queried yet
  const getSeatCoordsFallback = (seatIndex: number) => {
    if (!containerRef.current) {
      return { x: window.innerWidth * 0.5, y: window.innerHeight * 0.3 };
    }
    const rect = containerRef.current.getBoundingClientRect();
    const cols = seatCapacity === 20 || seatCapacity === 10 || seatCapacity > 8 ? 5 : 4;
    const col = seatIndex % cols;
    const row = Math.floor(seatIndex / cols);

    const x = rect.width * ((col + 0.5) / cols);
    const topOffset = rect.height * 0.22;
    const rowHeight = seatCapacity === 20 ? rect.height * 0.085 : rect.height * 0.11;
    const y = topOffset + row * rowHeight;

    return { x, y };
  };

  // Get exact DP center coordinates from DOM element for 100% precision
  const getSeatCoords = (seatIndex?: number | null) => {
    const validSeatIdx =
      seatIndex !== null && seatIndex !== undefined && seatIndex >= 0 ? seatIndex : 0;

    if (containerRef.current) {
      const containerRect = containerRef.current.getBoundingClientRect();

      // 1. Prefer explicit seat DP wrapper element
      const dpElem = document.getElementById(`room-mic-seat-dp-${validSeatIdx}`);
      if (dpElem) {
        const dpRect = dpElem.getBoundingClientRect();
        if (dpRect.width > 0 && dpRect.height > 0) {
          return {
            x: dpRect.left - containerRect.left + dpRect.width / 2,
            y: dpRect.top - containerRect.top + dpRect.height / 2,
          };
        }
      }

      // 2. Fallback to seat container element
      const seatElem = document.getElementById(`room-mic-seat-${validSeatIdx}`);
      if (seatElem) {
        const dpImg = seatElem.querySelector('img');
        const targetRect =
          dpImg && dpImg.getBoundingClientRect().width > 0
            ? dpImg.getBoundingClientRect()
            : seatElem.getBoundingClientRect();
        return {
          x: targetRect.left - containerRect.left + targetRect.width / 2,
          y: targetRect.top - containerRect.top + targetRect.height / 2,
        };
      }
    }

    return getSeatCoordsFallback(validSeatIdx);
  };

  // Clear pending timers cleanly on unmount
  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach((timerId) => window.clearTimeout(timerId));
      timeoutsRef.current = [];
    };
  }, []);

  // Listen for seat gift flight events dispatched across the app
  useEffect(() => {
    const handleFlightEvent = (e: Event) => {
      const customEvent = e as CustomEvent<SeatGiftFlightEvent>;
      const detail = customEvent.detail;
      if (!detail || !detail.gift) return;

      const senderSeatIdx =
        detail.senderSeatIndex !== null &&
        detail.senderSeatIndex !== undefined &&
        detail.senderSeatIndex >= 0
          ? detail.senderSeatIndex
          : 0;
      const receiverSeatIdx =
        detail.receiverSeatIndex !== null &&
        detail.receiverSeatIndex !== undefined &&
        detail.receiverSeatIndex >= 0
          ? detail.receiverSeatIndex
          : 0;

      const start = getSeatCoords(senderSeatIdx);
      const end = getSeatCoords(receiverSeatIdx);

      // Direct smooth path from Sender Seat DP center to Receiver Seat DP center
      const isSameSeat =
        senderSeatIdx === receiverSeatIdx ||
        (Math.abs(start.x - end.x) < 10 && Math.abs(start.y - end.y) < 10);
      const midX = isSameSeat ? start.x : (start.x + end.x) / 2;
      const midY = isSameSeat ? start.y - 48 : (start.y + end.y) / 2 - 22;

      const projectileId = `proj-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

      const giftNameLower = String(detail.gift?.name || '').toLowerCase();
      const giftIdLower = String(detail.gift?.id || '').toLowerCase();
      const animTypeLower = String((detail.gift as any)?.animationType || '').toLowerCase();
      const soundEffectLower = String((detail.gift as any)?.soundEffect || '').toLowerCase();
      const isBananaGift =
        giftIdLower.includes('banana') ||
        giftNameLower.includes('banana') ||
        animTypeLower === 'wow-banana';
      const isKissGift =
        giftNameLower.includes('kiss') ||
        giftIdLower.includes('kiss') ||
        animTypeLower.includes('kiss');

      const effectKind: GiftEffectKind = isBananaGift
        ? 'banana'
        : isKissGift
        ? 'kiss'
        : 'standard';

      const newProjectile: ActiveProjectile = {
        id: projectileId,
        gift: detail.gift,
        combo: detail.combo || 1,
        startX: start.x,
        startY: start.y,
        midX,
        midY,
        endX: end.x,
        endY: end.y,
        senderName: detail.senderName,
        senderAvatar: detail.senderAvatar,
        senderSeatIndex: senderSeatIdx,
        receiverSeatIndex: receiverSeatIdx,
        receiverName: detail.receiverName,
        receiverAvatar: detail.receiverAvatar,
        effectKind,
      };

      if (effectKind === 'banana') {
        soundEngine.playWowBanana();
      } else if (effectKind === 'kiss') {
        soundEngine.playMwahKiss();
      } else if (soundEffectLower.includes('ring') || soundEffectLower.includes('diamond-shimmer') || animTypeLower === 'necklace') {
        soundEngine.playRomanticChime();
      } else if (soundEffectLower.includes('chest') || animTypeLower === 'treasure-chest') {
        soundEngine.playHighValueExplosion(false);
      } else if (soundEffectLower.includes('keys') || soundEffectLower.includes('cigar')) {
        soundEngine.playVipEntranceGold();
      } else if (soundEffectLower.includes('cake')) {
        soundEngine.playGiftFanfare();
      } else {
        soundEngine.playCoinWin();
      }

      setProjectiles((prev) => [...prev, newProjectile]);

      // Trigger destination seat landing impact effect only for Wow Banana & Hot Kiss
      if (effectKind === 'banana' || effectKind === 'kiss') {
        const burstId = `burst-${projectileId}`;
        const burstStartTimer = window.setTimeout(() => {
          setBursts((prev) => [
            ...prev,
            {
              id: burstId,
              x: end.x,
              y: end.y,
              combo: detail.combo || 1,
              effectKind,
              thumbUrl: detail.gift.thumbnailUrl || '',
              giftName: detail.gift.name,
            },
          ]);
          const burstCleanupTimer = window.setTimeout(() => {
            setBursts((prev) => prev.filter((b) => b.id !== burstId));
          }, 1250);
          timeoutsRef.current.push(burstCleanupTimer);
        }, 1100);
        timeoutsRef.current.push(burstStartTimer);
      }

      const projCleanupTimer = window.setTimeout(() => {
        setProjectiles((prev) => prev.filter((p) => p.id !== projectileId));
      }, 1750);
      timeoutsRef.current.push(projCleanupTimer);
    };

    window.addEventListener('chatzo-seat-gift-flight', handleFlightEvent);
    return () => {
      window.removeEventListener('chatzo-seat-gift-flight', handleFlightEvent);
    };
  }, [seatCapacity]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 pointer-events-none z-40 overflow-hidden select-none"
    >
      <AnimatePresence>
        {projectiles.map((proj) => {
          const g = proj.gift as any;
          const animSrc =
            g?.svgaUrl ||
            g?.vapUrl ||
            g?.pagUrl ||
            g?.jsonUrl ||
            g?.movUrl ||
            g?.videoUrl ||
            g?.animationUrl ||
            '';
          const thumbUrl = proj.gift.thumbnailUrl || g?.imageUrl || '';
          const isImage =
            thumbUrl.startsWith('http') ||
            thumbUrl.startsWith('data:image') ||
            thumbUrl.startsWith('blob:') ||
            thumbUrl.startsWith('/assets/');
          const halfSize = 28; // 56px / 2 so gift center aligns strictly with DP center

          return (
            <motion.div
              key={proj.id}
              initial={{
                x: proj.startX - halfSize,
                y: proj.startY - halfSize,
                scale: 0.45,
                opacity: 0.95,
              }}
              animate={{
                x: [
                  proj.startX - halfSize,
                  proj.midX - halfSize,
                  proj.endX - halfSize,
                  proj.endX - halfSize,
                ],
                y: [
                  proj.startY - halfSize,
                  proj.midY - halfSize,
                  proj.endY - halfSize,
                  proj.endY - halfSize,
                ],
                scale: [0.5, 1.18, 1.3, 0.72],
                opacity: [0.95, 1, 1, 0],
                rotate:
                  proj.effectKind === 'banana'
                    ? [0, -14, 12, 0]
                    : proj.effectKind === 'kiss'
                    ? [0, 8, -8, 0]
                    : 0,
              }}
              exit={{ scale: 0.3, opacity: 0 }}
              transition={{
                duration: 1.65,
                times: [0, 0.42, 0.82, 1],
                ease: 'easeInOut',
              }}
              className="absolute z-45 w-14 h-14 flex items-center justify-center pointer-events-none"
            >
              {/* Soft effect halo & floating sparkles for Wow Banana and Hot Kiss */}
              {proj.effectKind === 'banana' && (
                <>
                  <div className="absolute -inset-2 rounded-full bg-amber-400/35 blur-md animate-pulse" />
                  <span className="absolute -top-2 -left-2 text-xs animate-ping">✨</span>
                  <span className="absolute -bottom-1 -right-2 text-xs animate-bounce">🍌</span>
                </>
              )}
              {proj.effectKind === 'kiss' && (
                <>
                  <div className="absolute -inset-2 rounded-full bg-rose-500/35 blur-md animate-pulse" />
                  <span className="absolute -top-2 -right-2 text-xs animate-ping">💕</span>
                  <span className="absolute -bottom-1 -left-2 text-xs animate-bounce">💖</span>
                </>
              )}

              {animSrc ? (
                <div className="relative z-10 w-13 h-13 rounded-xl overflow-hidden flex items-center justify-center drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]">
                  <UniversalGiftPlayer
                    src={animSrc}
                    format={g?.assetType}
                    loop
                    muted
                    removeBlackBg={g?.removeBlackBg !== false && g?.transparentBg !== false}
                    blendMode={
                      g?.removeBlackBg !== false && g?.transparentBg !== false ? 'screen' : 'normal'
                    }
                    className="w-full h-full object-contain"
                    alt={proj.gift.name || 'Gift'}
                  />
                </div>
              ) : isImage ? (
                <img
                  src={thumbUrl}
                  alt={proj.gift.name || 'Gift'}
                  onError={(e) => {
                    const imgEl = e.currentTarget;
                    imgEl.style.display = 'none';
                    const nextEl = imgEl.nextElementSibling as HTMLElement | null;
                    if (nextEl) nextEl.style.display = 'flex';
                  }}
                  className={`relative z-10 w-13 h-13 object-contain ${
                    proj.effectKind === 'banana'
                      ? 'drop-shadow-[0_0_12px_rgba(251,191,36,0.85)]'
                      : proj.effectKind === 'kiss'
                      ? 'drop-shadow-[0_0_12px_rgba(244,63,94,0.85)]'
                      : 'drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]'
                  }`}
                />
              ) : null}
              <div
                style={{ display: animSrc || isImage ? 'none' : 'flex' }}
                className="relative z-10 drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)] items-center justify-center"
              >
                <GiftVisualIcon
                  id={proj.gift.id}
                  name={proj.gift.name}
                  icon={proj.gift.icon}
                  size={52}
                />
              </div>

              {proj.combo > 1 && (
                <span className="absolute -bottom-2 -right-2 z-20 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-rose-500 text-white text-[9px] font-black shadow-md">
                  x{proj.combo}
                </span>
              )}
            </motion.div>
          );
        })}

        {/* Destination Seat Impact Burst Effects (Wow Banana & Hot Kiss) */}
        {bursts.map((burst) => {
          const isBanana = burst.effectKind === 'banana';
          const particles = isBanana ? BANANA_PARTICLES : KISS_PARTICLES;

          return (
            <div
              key={burst.id}
              style={{ left: burst.x, top: burst.y }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-50 flex items-center justify-center"
            >
              {/* Expanding Shockwave Ring */}
              <motion.div
                initial={{ scale: 0.4, opacity: 0.95 }}
                animate={{ scale: 2.35, opacity: 0 }}
                transition={{ duration: 0.85, ease: 'easeOut' }}
                className={`w-16 h-16 rounded-full border-4 ${
                  isBanana
                    ? 'border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.9)]'
                    : 'border-rose-400 shadow-[0_0_24px_rgba(244,63,94,0.9)]'
                }`}
              />

              {/* Secondary Warm Glow Flash */}
              <motion.div
                initial={{ scale: 0.6, opacity: 0.8 }}
                animate={{ scale: 1.7, opacity: 0 }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
                className={`absolute w-14 h-14 rounded-full blur-md ${
                  isBanana ? 'bg-amber-400/60' : 'bg-rose-500/60'
                }`}
              />

              {/* Comic WOW! or MWAH! Impact Badge */}
              <motion.div
                initial={{ y: 4, scale: 0.4, opacity: 0 }}
                animate={{ y: -34, scale: [0.85, 1.2, 1], opacity: [0, 1, 1, 0] }}
                transition={{ duration: 1.15, times: [0, 0.2, 0.7, 1], ease: 'easeOut' }}
                className={`absolute whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-black tracking-wide shadow-lg border ${
                  isBanana
                    ? 'bg-gradient-to-r from-yellow-400 via-amber-400 to-orange-400 text-slate-950 border-yellow-100'
                    : 'bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-500 text-white border-pink-200'
                }`}
              >
                {isBanana ? 'WOW! 🍌' : 'MWAH! 💋'}
                {burst.combo > 1 ? ` x${burst.combo}` : ''}
              </motion.div>

              {/* Radiating Burst Emojis */}
              {particles.map((pt, idx) => (
                <motion.span
                  key={idx}
                  initial={{ x: 0, y: 0, scale: 0.3, opacity: 1, rotate: 0 }}
                  animate={{
                    x: pt.dx,
                    y: pt.dy,
                    scale: [0.6, 1.25, 0.85],
                    opacity: [1, 1, 0],
                    rotate: pt.rot,
                  }}
                  transition={{
                    duration: 0.95,
                    delay: idx * 0.025,
                    ease: 'easeOut',
                  }}
                  className="absolute text-base drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
                >
                  {pt.emoji}
                </motion.span>
              ))}
            </div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
