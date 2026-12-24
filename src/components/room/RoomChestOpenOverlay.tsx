import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Crown, Gem, Sparkles, X, CheckCircle2 } from 'lucide-react';
import { ChestContributor, ChestTierWinnerRecord, RoomChestState } from '../../types';
import {
  ChestBoxTierNumber,
  formatChestOpenCountdownMMSS,
  getChestTierConfig,
  normalizeChestState,
} from '../../utils/chestBoxConfig';
import { soundEngine } from '../../utils/soundEffects';

interface RoomChestOpenOverlayProps {
  tier: ChestBoxTierNumber | null;
  roomId: string;
  chestState?: RoomChestState | null;
  currentUserId: string;
  onClaimDiamonds: (roomId: string, tier: ChestBoxTierNumber) => void;
  onClose: () => void;
}

interface BurstParticle {
  id: number;
  symbol: string;
  dx: number;
  dy: number;
  rotate: number;
  delay: number;
  duration: number;
  size: string;
}

const SYMBOLS_BY_TIER: Record<ChestBoxTierNumber, string[]> = {
  1: ['💎', '✨', '💠', '💎', '⭐', '💎', '✨', '💠'],
  2: ['💎', '👑', '✨', '💠', '💜', '⭐', '💎', '✨'],
  3: ['💎', '👑', '🔥', '💠', '✨', '🌟', '💎', '💫'],
};

export const RoomChestOpenOverlay: React.FC<RoomChestOpenOverlayProps> = ({
  tier,
  roomId,
  chestState,
  currentUserId,
  onClaimDiamonds,
  onClose,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const state = normalizeChestState(chestState, nowMs);
  const tierCfg = tier ? getChestTierConfig(tier) : null;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!tier) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [tier]);

  // Deterministic burst particles per tier so animation stays silky smooth
  const particles: BurstParticle[] = useMemo(() => {
    if (!tier) return [];
    const symbols = SYMBOLS_BY_TIER[tier];
    return Array.from({ length: 18 }).map((_, i) => {
      const angle = (-155 + (i * 130) / 17) * (Math.PI / 180);
      const distance = 95 + (i % 4) * 32;
      return {
        id: i,
        symbol: symbols[i % symbols.length],
        dx: Math.cos(angle) * distance,
        dy: Math.sin(angle) * distance - 30,
        rotate: (i % 2 === 0 ? 1 : -1) * (140 + (i % 5) * 45),
        delay: 0.48 + (i % 6) * 0.08,
        duration: 1.55 + (i % 4) * 0.25,
        size: i % 3 === 0 ? 'text-2xl' : i % 3 === 1 ? 'text-lg' : 'text-base',
      };
    });
  }, [tier]);

  // Fire audio + confetti burst when box pops open, and auto-dismiss strictly after 5s
  useEffect(() => {
    if (!tier) return;

    try {
      soundEngine.playSuccess();
    } catch {
      // ignore audio unlock errors
    }

    const burstTimer = window.setTimeout(() => {
      try {
        const palette =
          tier === 1
            ? ['#38bdf8', '#60a5fa', '#fbbf24', '#ffffff']
            : tier === 2
            ? ['#e879f9', '#a855f7', '#fbbf24', '#fde047']
            : ['#fbbf24', '#f97316', '#38bdf8', '#e879f9', '#ef4444'];
        confetti({
          particleCount: tier === 3 ? 95 : tier === 2 ? 70 : 50,
          spread: 85,
          origin: { x: 0.5, y: 0.52 },
          colors: palette,
          zIndex: 135,
        });
      } catch {
        // ignore confetti error
      }
    }, 520);

    const autoCloseTimer = window.setTimeout(() => {
      onCloseRef.current();
    }, 5000);

    return () => {
      window.clearTimeout(burstTimer);
      window.clearTimeout(autoCloseTimer);
    };
  }, [tier]);

  if (!tier || !tierCfg) return null;

  const isOpenedInRoom = state.openedTiers.includes(tier);
  const claimedList = Array.isArray(state.claimedByTier?.[String(tier)])
    ? state.claimedByTier[String(tier)]
    : [];
  const hasClaimed = claimedList.includes(currentUserId);

  // Resolve Top #1–#3 senders: prefer saved winnersByTier for this tier, fallback to live contributors
  const tierWinners: ChestTierWinnerRecord[] = Array.isArray(state.winnersByTier?.[String(tier)])
    ? state.winnersByTier[String(tier)]
    : [];

  const sortedContributors: ChestContributor[] = [...state.contributors]
    .sort((a, b) => Number(b.totalCoins || 0) - Number(a.totalCoins || 0))
    .slice(0, 3);

  const displayTopSenders =
    tierWinners.length > 0
      ? tierWinners.slice(0, 3).map((w) => ({
          rank: w.rank,
          name: w.name,
          avatar: w.avatar || '',
          totalCoins: w.totalCoins,
          bonusGiftName: w.bonusGiftName,
          bonusGiftIcon: w.bonusGiftIcon,
          bonusDiamonds: w.bonusDiamonds,
        }))
      : sortedContributors.map((c, idx) => {
          const bonus = tierCfg.topBonuses[idx];
          return {
            rank: (idx + 1) as 1 | 2 | 3,
            name: c.name,
            avatar: c.avatar || '',
            totalCoins: c.totalCoins,
            bonusGiftName: bonus?.giftName || '',
            bonusGiftIcon: bonus?.giftIcon || '🎁',
            bonusDiamonds: bonus?.bonusDiamonds || 0,
          };
        });

  const topOne = displayTopSenders[0] || null;
  const runnersUp = displayTopSenders.slice(1, 3);

  const ringColor =
    tier === 1
      ? 'border-sky-300/85'
      : tier === 2
      ? 'border-fuchsia-300/85'
      : 'border-amber-300/95';

  const headerGradient =
    tier === 1
      ? 'from-sky-500 via-blue-600 to-cyan-400 border-sky-200/80'
      : tier === 2
      ? 'from-fuchsia-600 via-purple-600 to-amber-400 border-fuchsia-200/80'
      : 'from-amber-400 via-orange-500 to-rose-600 border-yellow-200/90';

  const rayGradient =
    tier === 1
      ? 'conic-gradient(from 0deg, transparent 0deg, rgba(56,189,248,0.45) 18deg, transparent 36deg, rgba(251,191,36,0.4) 54deg, transparent 72deg, rgba(56,189,248,0.45) 90deg, transparent 108deg, rgba(251,191,36,0.4) 126deg, transparent 144deg, rgba(56,189,248,0.45) 162deg, transparent 180deg, rgba(251,191,36,0.4) 198deg, transparent 216deg, rgba(56,189,248,0.45) 234deg, transparent 252deg, rgba(251,191,36,0.4) 270deg, transparent 288deg, rgba(56,189,248,0.45) 306deg, transparent 324deg, rgba(251,191,36,0.4) 342deg, transparent 360deg)'
      : tier === 2
      ? 'conic-gradient(from 0deg, transparent 0deg, rgba(232,121,249,0.5) 18deg, transparent 36deg, rgba(251,191,36,0.48) 54deg, transparent 72deg, rgba(232,121,249,0.5) 90deg, transparent 108deg, rgba(251,191,36,0.48) 126deg, transparent 144deg, rgba(232,121,249,0.5) 162deg, transparent 180deg, rgba(251,191,36,0.48) 198deg, transparent 216deg, rgba(232,121,249,0.5) 234deg, transparent 252deg, rgba(251,191,36,0.48) 270deg, transparent 288deg, rgba(232,121,249,0.5) 306deg, transparent 324deg, rgba(251,191,36,0.48) 342deg, transparent 360deg)'
      : 'conic-gradient(from 0deg, transparent 0deg, rgba(251,191,36,0.6) 15deg, transparent 30deg, rgba(249,115,22,0.5) 45deg, transparent 60deg, rgba(56,189,248,0.45) 75deg, transparent 90deg, rgba(251,191,36,0.6) 105deg, transparent 120deg, rgba(232,121,249,0.45) 135deg, transparent 150deg, rgba(251,191,36,0.6) 165deg, transparent 180deg, rgba(249,115,22,0.5) 195deg, transparent 210deg, rgba(56,189,248,0.45) 225deg, transparent 240deg, rgba(251,191,36,0.6) 255deg, transparent 270deg, rgba(232,121,249,0.45) 285deg, transparent 300deg, rgba(251,191,36,0.6) 315deg, transparent 330deg, rgba(249,115,22,0.5) 345deg, transparent 360deg)';

  return (
    <AnimatePresence>
      <motion.div
        key={`chest-open-overlay-${tier}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
        className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px] select-none pointer-events-auto"
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-[360px] flex flex-col items-center text-center"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute -top-2 right-0 z-40 w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 border border-white/25 text-white flex items-center justify-center shadow-lg cursor-pointer active:scale-90 transition"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>

          {/* ===================================================== */}
          {/* 1. TOP SECTION: TIER TITLE + TOP SENDER NAME SPOTLIGHT */}
          {/* ===================================================== */}
          <motion.div
            initial={{ y: -32, opacity: 0, scale: 0.85 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 20, delay: 0.08 }}
            className="relative z-30 flex flex-col items-center w-full mb-1"
          >
            {/* Box Opened Title Pill */}
            <div
              className={`inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-gradient-to-r ${headerGradient} border shadow-[0_0_24px_rgba(251,191,36,0.65)]`}
            >
              <Sparkles className="w-3.5 h-3.5 text-yellow-100 animate-spin" />
              <span className="text-[11px] font-black uppercase tracking-wider text-white drop-shadow">
                {tierCfg.name} OPENED! ({tierCfg.targetCoins.toLocaleString()})
              </span>
              <Sparkles className="w-3.5 h-3.5 text-yellow-100 animate-spin" />
            </div>

            {/* TOP #1 SENDER SPOTLIGHT CARD ABOVE THE BOX */}
            <motion.div
              initial={{ y: -16, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              transition={{ delay: 0.25, type: 'spring', stiffness: 260, damping: 18 }}
              className="mt-2.5 w-full max-w-[310px] px-3.5 py-2 rounded-2xl bg-gradient-to-r from-[#1d0f3a]/95 via-[#2e1654]/95 to-[#1d0f3a]/95 border-2 border-amber-300/85 shadow-[0_0_26px_rgba(251,191,36,0.55)]"
            >
              <div className="flex items-center justify-center gap-1 text-[9.5px] font-black uppercase tracking-widest text-amber-300 mb-1">
                <Crown className="w-3.5 h-3.5 text-yellow-300 fill-yellow-300" />
                <span>TOP SENDER</span>
                <Crown className="w-3.5 h-3.5 text-yellow-300 fill-yellow-300" />
              </div>

              {topOne ? (
                <div className="flex items-center justify-center gap-2.5">
                  <div className="relative shrink-0">
                    {topOne.avatar ? (
                      <img
                        src={topOne.avatar}
                        alt={topOne.name}
                        className="w-10 h-10 rounded-full object-cover border-2 border-yellow-300 shadow-[0_0_12px_rgba(253,224,71,0.85)]"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 border-2 border-yellow-200 flex items-center justify-center text-sm font-black text-black">
                        {(topOne.name || 'T')[0]}
                      </div>
                    )}
                    <span className="absolute -top-2 -right-1 text-sm drop-shadow">👑</span>
                  </div>

                  <div className="min-w-0 text-left">
                    <div className="text-sm font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-200 via-amber-300 to-white truncate max-w-[195px] drop-shadow">
                      {topOne.name}
                    </div>
                    <div className="text-[10px] font-bold text-cyan-200 flex items-center gap-1.5 flex-wrap">
                      <span>💎 {Number(topOne.totalCoins || 0).toLocaleString()}</span>
                      {topOne.bonusGiftName && (
                        <span className="px-1.5 py-[1px] rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 text-[9px] font-black">
                          {topOne.bonusGiftIcon} {topOne.bonusGiftName} +{topOne.bonusDiamonds}💎
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs font-black text-amber-100 py-0.5">
                  Room Top Gifters Unlocked This Chest!
                </div>
              )}

              {/* Compact #2 & #3 Top Senders right below #1 */}
              {runnersUp.length > 0 && (
                <div className="mt-1.5 pt-1.5 border-t border-white/15 flex items-center justify-center gap-2 flex-wrap">
                  {runnersUp.map((w) => (
                    <span
                      key={w.rank}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/45 border border-white/15 text-[9.5px] font-bold text-purple-100 max-w-[135px] truncate"
                    >
                      <span>{w.rank === 2 ? '🥈' : '🥉'}</span>
                      <span className="truncate font-black text-white">{w.name}</span>
                    </span>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>

          {/* ===================================================== */}
          {/* 2. CENTER ANIMATED OPENING CHEST BOX IMAGE STAGE       */}
          {/* ===================================================== */}
          <div className="relative w-72 h-72 flex items-center justify-center my-1">
            {/* Ambient radial glow halo */}
            <motion.div
              initial={{ scale: 0.3, opacity: 0 }}
              animate={{
                scale: [0.4, 1.35, 1.05, 1.2, 1.05],
                opacity: [0, 0.95, 0.72, 0.9, 0.75],
              }}
              transition={{ duration: 2.8, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
              className="absolute inset-2 rounded-full blur-3xl pointer-events-none"
              style={{ background: tierCfg.openGlowColor }}
            />

            {/* Rotating volumetric light rays behind chest */}
            <motion.div
              initial={{ opacity: 0, scale: 0.4, rotate: 0 }}
              animate={{ opacity: 0.9, scale: 1.15, rotate: 360 }}
              transition={{
                opacity: { duration: 0.5, delay: 0.35 },
                scale: { duration: 0.7, delay: 0.35 },
                rotate: { duration: 14, repeat: Infinity, ease: 'linear' },
              }}
              className="absolute -inset-6 rounded-full pointer-events-none"
              style={{
                background: rayGradient,
                WebkitMaskImage: 'radial-gradient(circle, black 25%, transparent 72%)',
                maskImage: 'radial-gradient(circle, black 25%, transparent 72%)',
              }}
            />

            {/* Expanding shockwave rings on open */}
            <motion.div
              initial={{ scale: 0.3, opacity: 0 }}
              animate={{ scale: [0.3, 1.65], opacity: [0.95, 0] }}
              transition={{ duration: 1.0, delay: 0.48, ease: 'easeOut' }}
              className={`absolute w-44 h-44 rounded-full border-4 ${ringColor} pointer-events-none`}
            />
            <motion.div
              initial={{ scale: 0.3, opacity: 0 }}
              animate={{ scale: [0.3, 1.95], opacity: [0.85, 0] }}
              transition={{ duration: 1.25, delay: 0.62, ease: 'easeOut' }}
              className="absolute w-44 h-44 rounded-full border-2 border-yellow-200/80 pointer-events-none"
            />

            {/* Intense white-gold opening flash burst */}
            <motion.div
              initial={{ scale: 0.2, opacity: 0 }}
              animate={{ scale: [0.2, 1.65, 0.6], opacity: [0, 0.95, 0] }}
              transition={{ duration: 0.85, delay: 0.45, ease: 'easeOut' }}
              className="absolute w-40 h-40 rounded-full bg-radial from-white via-amber-200 to-transparent blur-xl pointer-events-none z-20"
            />

            {/* Erupting Flying Gems, Coins & Sparkles from inside the open chest */}
            <div className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center">
              {particles.map((p) => (
                <motion.span
                  key={p.id}
                  initial={{ x: 0, y: 12, scale: 0, opacity: 0, rotate: 0 }}
                  animate={{
                    x: [0, p.dx * 0.65, p.dx],
                    y: [12, p.dy * 0.75, p.dy - 20],
                    scale: [0, 1.25, 0.85, 0],
                    opacity: [0, 1, 1, 0],
                    rotate: [0, p.rotate],
                  }}
                  transition={{
                    duration: p.duration,
                    delay: p.delay,
                    repeat: Infinity,
                    repeatDelay: 0.65,
                    ease: 'easeOut',
                  }}
                  className={`absolute ${p.size} drop-shadow-[0_0_8px_rgba(255,255,255,0.9)]`}
                >
                  {p.symbol}
                </motion.span>
              ))}
            </div>

            {/* HERO OPENING CHEST BOX IMAGE (Shake Charge -> Pop Open -> Levitate) */}
            <motion.div
              initial={{ scale: 0.25, y: 40, opacity: 0 }}
              animate={{
                scale: [0.25, 1.05, 0.92, 1.18, 1.0],
                y: [40, 0, 6, -12, 0],
                rotate: [0, -7, 7, -9, 9, -4, 4, 0],
                opacity: 1,
              }}
              transition={{
                duration: 0.95,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="relative z-10 w-64 h-64 flex items-center justify-center"
            >
              <motion.div
                animate={{
                  y: [0, -10, 0],
                  scale: [1, 1.05, 1],
                }}
                transition={{
                  delay: 0.95,
                  duration: 2.2,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className="relative w-full h-full flex items-center justify-center"
              >
                <img
                  src={tierCfg.openImageUrl}
                  alt={tierCfg.name}
                  className="w-full h-full object-cover scale-[1.06] pointer-events-none"
                  style={{
                    WebkitMaskImage:
                      'radial-gradient(ellipse 46% 45% at 50% 48%, black 66%, transparent 94%)',
                    maskImage:
                      'radial-gradient(ellipse 46% 45% at 50% 48%, black 66%, transparent 94%)',
                    filter: `drop-shadow(0 0 22px ${tierCfg.openGlowColor})`,
                  }}
                />
              </motion.div>
            </motion.div>
          </div>

          {/* ===================================================== */}
          {/* 3. BOTTOM ACTION: CLAIM FREE DIAMONDS OR STATUS        */}
          {/* ===================================================== */}
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.55, type: 'spring', stiffness: 250, damping: 20 }}
            className="relative z-30 flex flex-col items-center gap-1.5"
          >
            {isOpenedInRoom ? (
              hasClaimed ? (
                <div className="px-4 py-2 rounded-full bg-emerald-500/25 border border-emerald-400/70 text-emerald-200 text-xs font-black flex items-center gap-1.5 shadow-lg">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  <span>Free Diamonds Claimed!</span>
                </div>
              ) : (() => {
                const openedAt = tier ? Number(state.openedAtByTier?.[String(tier)] || 0) : 0;
                const countdownEndsAt = tier
                  ? Number(
                      state.countdownEndsAtByTier?.[String(tier)] ||
                        (openedAt > 0 ? openedAt + 120_000 : 0)
                    )
                  : 0;
                const isCountdownActive = countdownEndsAt > 0 && nowMs < countdownEndsAt;
                const mmss = isCountdownActive
                  ? formatChestOpenCountdownMMSS(countdownEndsAt, nowMs)
                  : '';

                return isCountdownActive ? (
                  <div className="px-5 py-2.5 rounded-full bg-indigo-950/90 border border-indigo-300/70 text-indigo-100 text-xs font-black shadow-lg flex items-center gap-1.5 tabular-nums">
                    <span>⏳ {mmss}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClaimDiamonds(roomId, tier);
                    }}
                    className="px-6 py-2.5 rounded-full bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-400 hover:brightness-110 text-black text-xs font-black shadow-[0_0_25px_rgba(251,191,36,0.9)] flex items-center gap-1.5 active:scale-95 transition animate-pulse cursor-pointer"
                  >
                    <Gem className="w-4 h-4 text-cyan-900" />
                    <span>
                      CLAIM FREE DIAMONDS ({tierCfg.visitorDiamondMin}–{tierCfg.visitorDiamondMax} 💎)
                    </span>
                  </button>
                );
              })()
            ) : (
              <div className="px-4 py-1.5 rounded-full bg-black/65 border border-amber-400/50 text-amber-200 text-[11px] font-black shadow-lg">
                ✨ Opens at 💎 {tierCfg.targetCoins.toLocaleString()} Gifting!
              </div>
            )}

            <span className="text-[10px] font-bold text-white/75 drop-shadow">
              Auto-closing in 5s • Tap anywhere to continue
            </span>
          </motion.div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
