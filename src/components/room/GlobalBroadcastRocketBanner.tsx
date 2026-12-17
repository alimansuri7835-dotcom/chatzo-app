import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown } from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

export interface GlobalBroadcastRocketBannerProps {
  /** Unique broadcast ID (changing this replays the full rocket S-curve flight) */
  broadcastId: string | null;
  /** Visible toggle (null/false hides banner with smooth slide-out) */
  isVisible: boolean;
  /** Left circular avatar image URL */
  avatarUrl?: string;
  /** Fallback initial if no avatar */
  avatarFallback: string;
  /** Optional right-side receiver circular avatar image URL */
  secondaryAvatarUrl?: string;
  /** Fallback initial for secondary avatar */
  secondaryAvatarFallback?: string;
  /** Top bold name (e.g. Sender name or Room name) */
  primaryName: string;
  /** Second line content (e.g. "sent Receiver" or "dropped a Room Chest!") */
  subtitleNode: React.ReactNode;
  /** Center elevated showcase (real-time sending gift animation OR real-time chest box) */
  centerVisual: React.ReactNode;
  /** Dynamic combo / multiplier count (e.g., 1, 2, 5) */
  comboValue: number;
  /** Pulse key incremented when combo updates */
  comboPulseKey?: number;
  /** Subtle helper caption below banner (e.g., "6s Auto-Close • Click GO to Enter Room") */
  helperCaption?: string;
  /** Whether to show the glowing GO -> button */
  showGoButton?: boolean;
  /** Called right at the peak of the golden shockwave burst when user taps GO -> */
  onGoClick?: () => void;
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
  maxAge: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  kind: 'star' | 'orb' | 'ember';
  rotation: number;
  vRot: number;
}

/**
 * Evaluates a cubic Bezier curve at parameter t in [0, 1].
 */
function cubicBezier(
  t: number,
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number }
): { x: number; y: number } {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

/**
 * Evaluates the exact 2-segment sweeping S-curve rocket flight path matching the reference video:
 *  - Segment A (0 -> 0.44): Enters from lower-right, swoops across lower-mid screen to mid-left
 *  - Segment B (0.44 -> 1.0): Banks upward from mid-left, climbs across top-left of the banner,
 *    glides directly over the top edge of the banner showering golden stars, and exits top-right.
 */
function sampleRocketTrajectory(
  progress: number,
  viewW: number,
  viewH: number,
  bannerRect: { left: number; right: number; top: number; bottom: number; width: number }
): { x: number; y: number; angleRad: number } {
  const p = Math.max(0, Math.min(1, progress));
  const cx = (bannerRect.left + bannerRect.right) / 2;
  const bw = Math.min(viewW - 16, Math.max(320, bannerRect.width));
  const leftEdge = cx - bw / 2;
  const rightEdge = cx + bw / 2;
  const bannerTop = bannerRect.top;

  // Segment A: lower-right swoop -> mid-left bank
  const a0 = { x: Math.min(viewW + 40, rightEdge + 68), y: Math.min(viewH * 0.68, bannerTop + 360) };
  const a1 = { x: cx + bw * 0.16, y: Math.min(viewH * 0.72, bannerTop + 395) };
  const a2 = { x: leftEdge + bw * 0.12, y: Math.min(viewH * 0.56, bannerTop + 280) };
  const a3 = { x: Math.max(24, leftEdge + bw * 0.08), y: Math.min(viewH * 0.36, bannerTop + 148) };

  // Segment B: climbs diagonally over top-left shoulder -> hovers/glides across top of banner -> exits top-right
  const b0 = a3;
  const b1 = { x: leftEdge + bw * 0.04, y: Math.max(20, bannerTop - 24) };
  const b2 = { x: cx + bw * 0.06, y: Math.max(14, bannerTop - 32) };
  const b3 = { x: Math.min(viewW + 64, rightEdge + 68), y: Math.max(6, bannerTop - 52) };

  const split = 0.42;
  const dt = 0.004;

  const evalPos = (u: number) => {
    if (u <= split) {
      const localT = u / split;
      return cubicBezier(localT, a0, a1, a2, a3);
    }
    const localT = (u - split) / (1 - split);
    return cubicBezier(localT, b0, b1, b2, b3);
  };

  const cur = evalPos(p);
  const next = evalPos(Math.min(1, p + dt));
  const prev = evalPos(Math.max(0, p - dt));
  const dx = next.x - prev.x;
  const dy = next.y - prev.y;
  const angleRad = Math.atan2(dy, dx);
  return { x: cur.x, y: cur.y, angleRad };
}

/**
 * Draws a crisp 4-point glowing star on canvas.
 */
function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number,
  color: string,
  alpha: number
) {
  if (alpha <= 0.01 || radius <= 0.2) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = color;
  ctx.shadowColor = '#FDE047';
  ctx.shadowBlur = radius * 2.2;
  ctx.beginPath();
  const inner = radius * 0.28;
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? radius : inner;
    const a = (i * Math.PI) / 4;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Full-screen Golden Radial Energy Shockwave Portal Burst played on clicking GO ->
 * (Matches the exact golden radial fire-ring shockwave transition at 00:06 of the reference video).
 */
const GoldenShockwaveBurstOverlay: React.FC<{
  origin: { x: number; y: number } | null;
}> = ({ origin }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!origin) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = w / 2;
    const cy = Math.min(h * 0.42, Math.max(h * 0.25, origin.y + 120));
    const maxRadius = Math.hypot(w, h) * 0.65;
    const startMs = performance.now();
    const durationMs = 540;

    // Pre-generate 44 radial plasma rays + 55 flying golden sparks
    const rays = Array.from({ length: 44 }, (_, i) => ({
      angle: (i / 44) * Math.PI * 2 + (Math.random() - 0.5) * 0.08,
      amp: 0.72 + Math.random() * 0.52,
      width: 0.03 + Math.random() * 0.045,
      phase: Math.random() * Math.PI * 2,
    }));

    const sparks = Array.from({ length: 56 }, () => {
      const ang = Math.random() * Math.PI * 2;
      const spd = 220 + Math.random() * 520;
      return {
        ang,
        spd,
        size: 2.2 + Math.random() * 4.5,
        kind: Math.random() > 0.45 ? 'star' : 'orb',
        rot: Math.random() * Math.PI,
      };
    });

    let rafId = 0;
    const render = (now: number) => {
      const elapsed = now - startMs;
      const t = Math.min(1, elapsed / durationMs);
      ctx.clearRect(0, 0, w, h);

      // Ease-out expansion curve
      const easeOut = 1 - Math.pow(1 - t, 3);
      const radius = 24 + easeOut * maxRadius;
      const fade = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 1. Warm golden screen wash flash at peak
      const flashAlpha = Math.sin(t * Math.PI) * 0.34;
      if (flashAlpha > 0.01) {
        const bgGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.2);
        bgGrad.addColorStop(0, `rgba(255, 250, 210, ${flashAlpha})`);
        bgGrad.addColorStop(0.45, `rgba(251, 191, 36, ${flashAlpha * 0.75})`);
        bgGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);
      }

      // 2. Jagged golden fire shockwave crown ring (exact frame 00:06 burst silhouette)
      const ringThickness = Math.max(18, radius * 0.38);
      const innerR = Math.max(4, radius - ringThickness);

      const ringGrad = ctx.createRadialGradient(cx, cy, innerR * 0.65, cx, cy, radius * 1.08);
      ringGrad.addColorStop(0, 'rgba(255, 245, 180, 0)');
      ringGrad.addColorStop(0.35, `rgba(255, 248, 196, ${0.88 * fade})`);
      ringGrad.addColorStop(0.62, `rgba(251, 191, 36, ${0.95 * fade})`);
      ringGrad.addColorStop(0.84, `rgba(217, 119, 6, ${0.72 * fade})`);
      ringGrad.addColorStop(1, 'rgba(180, 83, 9, 0)');

      ctx.fillStyle = ringGrad;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const ang = (i / 120) * Math.PI * 2;
        const wave =
          Math.sin(ang * 14 + t * 8) * 0.09 +
          Math.cos(ang * 23 - t * 11) * 0.06 +
          Math.sin(ang * 7 + t * 4) * 0.05;
        const rOut = radius * (1 + wave);
        const px = cx + Math.cos(ang) * rOut;
        const py = cy + Math.sin(ang) * rOut;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // 3. Fiery golden coronal rays radiating outward
      for (const ray of rays) {
        const rStart = innerR * 0.72;
        const rEnd = radius * (0.94 + 0.24 * ray.amp);
        const a1 = ray.angle - ray.width;
        const a2 = ray.angle + ray.width;
        ctx.fillStyle = `rgba(254, 240, 138, ${0.42 * fade})`;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a1) * rStart, cy + Math.sin(a1) * rStart);
        ctx.lineTo(cx + Math.cos(ray.angle) * rEnd, cy + Math.sin(ray.angle) * rEnd);
        ctx.lineTo(cx + Math.cos(a2) * rStart, cy + Math.sin(a2) * rStart);
        ctx.closePath();
        ctx.fill();
      }

      // 4. Flying golden stars & sparks
      for (const sp of sparks) {
        const dist = sp.spd * (elapsed / 1000) * (1 - t * 0.25);
        const sx = cx + Math.cos(sp.ang) * (20 + dist);
        const sy = cy + Math.sin(sp.ang) * (20 + dist);
        if (sp.kind === 'star') {
          drawFourPointStar(ctx, sx, sy, sp.size * (1.2 - t * 0.4), sp.rot + t * 4, '#FEF08A', fade);
        } else {
          ctx.globalAlpha = fade * 0.9;
          ctx.fillStyle = '#FBBF24';
          ctx.beginPath();
          ctx.arc(sx, sy, sp.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      if (t < 1) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [origin]);

  if (!origin) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[195] pointer-events-none"
    />
  );
};

/**
 * 3D Glossy Space Rocket SVG matching the reference video:
 * white fuselage, red-orange nose cone & fins, glowing blue circular window, roaring golden exhaust flame.
 */
const CartoonRocketSvg: React.FC = () => (
  <svg
    viewBox="0 0 84 48"
    className="w-[62px] h-[36px] drop-shadow-[0_4px_12px_rgba(251,191,36,0.9)] overflow-visible"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="rkBody" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="55%" stopColor="#F8FAFC" />
        <stop offset="100%" stopColor="#CBD5E1" />
      </linearGradient>
      <linearGradient id="rkRed" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FF7A59" />
        <stop offset="50%" stopColor="#EF4444" />
        <stop offset="100%" stopColor="#B91C1C" />
      </linearGradient>
      <radialGradient id="rkWindow" cx="35%" cy="30%" r="68%">
        <stop offset="0%" stopColor="#E0F2FE" />
        <stop offset="45%" stopColor="#38BDF8" />
        <stop offset="100%" stopColor="#0369A1" />
      </radialGradient>
      <linearGradient id="rkFlameOuter" x1="100%" y1="50%" x2="0%" y2="50%">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="45%" stopColor="#F97316" />
        <stop offset="100%" stopColor="rgba(239,68,68,0)" />
      </linearGradient>
      <linearGradient id="rkFlameCore" x1="100%" y1="50%" x2="0%" y2="50%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="60%" stopColor="#FDE047" />
        <stop offset="100%" stopColor="rgba(251,191,36,0)" />
      </linearGradient>
    </defs>

    {/* Thruster Exhaust Flame */}
    <path
      d="M24 18 C14 16, 4 20, -4 24 C4 28, 14 32, 24 30 Z"
      fill="url(#rkFlameOuter)"
      className="animate-pulse"
    />
    <path
      d="M24 20.5 C16 20, 9 22, 4 24 C9 26, 16 28, 24 27.5 Z"
      fill="url(#rkFlameCore)"
    />

    {/* Top & Bottom Red Swept Fins */}
    <path
      d="M36 14 C28 6, 20 6, 16 11 C21 15, 25 17, 29 19 Z"
      fill="url(#rkRed)"
      stroke="#FCA5A5"
      strokeWidth="0.6"
    />
    <path
      d="M36 34 C28 42, 20 42, 16 37 C21 33, 25 31, 29 29 Z"
      fill="url(#rkRed)"
      stroke="#FCA5A5"
      strokeWidth="0.6"
    />

    {/* Engine Nozzle Collar */}
    <rect x="22" y="17.5" width="7" height="13" rx="2" fill="#475569" stroke="#CBD5E1" strokeWidth="0.8" />

    {/* Contoured White Fuselage */}
    <path
      d="M27 16 C38 11, 56 11, 70 19 L70 29 C56 37, 38 37, 27 32 Z"
      fill="url(#rkBody)"
      stroke="#E2E8F0"
      strokeWidth="0.8"
    />
    {/* Specular Gloss Highlight on Fuselage */}
    <path
      d="M32 16.5 C42 13.5, 54 13.8, 63 18 C54 16.5, 42 16.5, 32 18.5 Z"
      fill="rgba(255,255,255,0.85)"
    />

    {/* Center Fin Accent */}
    <path d="M27 22.5 L38 24 L27 25.5 Z" fill="#DC2626" />

    {/* Red-Orange Nose Cone */}
    <path
      d="M62 15.6 C70 17.6, 77 20.8, 82 24 C77 27.2, 70 30.4, 62 32.4 C65 27, 65 21, 62 15.6 Z"
      fill="url(#rkRed)"
    />
    <path
      d="M65 18.2 C70 19.6, 74 21.4, 77.5 23 C73.5 22.2, 69.5 21.2, 65 20.4 Z"
      fill="rgba(255,255,255,0.55)"
    />

    {/* Glowing Blue Circular Porthole Window */}
    <circle cx="48" cy="24" r="6.4" fill="#94A3B8" stroke="#E2E8F0" strokeWidth="1" />
    <circle cx="48" cy="24" r="4.8" fill="url(#rkWindow)" />
    <ellipse cx="46.2" cy="22.1" rx="1.8" ry="1" transform="rotate(-25 46.2 22.1)" fill="rgba(255,255,255,0.85)" />
  </svg>
);

export const GlobalBroadcastRocketBanner: React.FC<GlobalBroadcastRocketBannerProps> = ({
  broadcastId,
  isVisible,
  avatarUrl,
  avatarFallback,
  secondaryAvatarUrl,
  secondaryAvatarFallback,
  primaryName,
  subtitleNode,
  centerVisual,
  comboValue,
  comboPulseKey = 0,
  helperCaption,
  showGoButton = true,
  onGoClick,
}) => {
  const bannerContainerRef = useRef<HTMLDivElement | null>(null);
  const trailCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rocketElRef = useRef<HTMLDivElement | null>(null);
  const [shockwaveOrigin, setShockwaveOrigin] = useState<{ x: number; y: number } | null>(null);
  const [isGoBursting, setIsGoBursting] = useState(false);

  // Full 60fps sweeping rocket + purple-gold stardust ribbon trail + ambient floating stars
  useEffect(() => {
    if (!isVisible || !broadcastId) return;

    const canvas = trailCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Gentle celebratory swoosh when broadcast flies in
    try {
      soundEngine.playVipEntranceSwoosh();
    } catch {}

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    const resize = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const trail: TrailPoint[] = [];
    const particles: SparkParticle[] = [];
    const startTime = performance.now();
    const flightDurationMs = 3600; // Matches 00:01 -> 00:04.5 smooth rocket arc
    let lastFrameMs = startTime;
    let lastSparkSpawnMs = startTime;
    let rafId = 0;
    let active = true;

    const getBannerBounds = () => {
      const rect = bannerContainerRef.current?.getBoundingClientRect();
      if (rect && rect.width > 100) {
        return {
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
        };
      }
      const fallbackW = Math.min(viewW - 16, 444);
      const fallbackLeft = (viewW - fallbackW) / 2;
      return {
        left: fallbackLeft,
        right: fallbackLeft + fallbackW,
        top: 56,
        bottom: 124,
        width: fallbackW,
      };
    };

    const spawnBurstSparks = (x: number, y: number, count: number, spread = 46) => {
      const palette = ['#FEF08A', '#FACC15', '#FDE68A', '#E879F9', '#C084FC', '#FFFFFF'];
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = 10 + Math.random() * spread;
        const r = Math.random();
        particles.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 8,
          size: r > 0.52 ? 4 + Math.random() * 6 : 1.8 + Math.random() * 3.4,
          alpha: 0.95,
          decay: 0.42 + Math.random() * 0.55,
          color: palette[Math.floor(Math.random() * palette.length)],
          kind: r > 0.55 ? 'star' : r > 0.25 ? 'orb' : 'ember',
          rotation: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 3.5,
        });
      }
    };

    // Seed initial ambient sparkle burst around the banner on slide-in
    const initRect = getBannerBounds();
    spawnBurstSparks((initRect.left + initRect.right) / 2, initRect.top + 30, 18, 70);

    const tick = (now: number) => {
      if (!active) return;
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000));
      lastFrameMs = now;
      const elapsed = now - startTime;
      const bannerBounds = getBannerBounds();

      ctx.clearRect(0, 0, viewW, viewH);

      // Update rocket along exact S-curve trajectory
      const rocketEl = rocketElRef.current;
      if (elapsed <= flightDurationMs) {
        const rawP = elapsed / flightDurationMs;
        // Smooth S-curve pacing: quick sweep across bottom, slightly lingering majestic glide over the top of the banner
        const easedP =
          rawP < 0.45
            ? rawP * 1.05
            : 0.4725 + ((rawP - 0.45) / 0.55) * 0.5275;
        const pos = sampleRocketTrajectory(easedP, viewW, viewH, bannerBounds);

        // Position rocket element directly via GPU transform
        if (rocketEl) {
          const deg = (pos.angleRad * 180) / Math.PI;
          const fadeOutRocket = rawP > 0.9 ? Math.max(0, 1 - (rawP - 0.9) / 0.1) : 1;
          const fadeInRocket = rawP < 0.06 ? rawP / 0.06 : 1;
          const scale = rawP > 0.45 && rawP < 0.85 ? 1.04 : 0.92;
          rocketEl.style.opacity = String(fadeInRocket * fadeOutRocket);
          rocketEl.style.transform = `translate3d(${pos.x - 31}px, ${pos.y - 18}px, 0) rotate(${deg}deg) scale(${scale})`;
        }

        // Compute tail exhaust coordinates slightly behind rocket nose
        const tailX = pos.x - Math.cos(pos.angleRad) * 26;
        const tailY = pos.y - Math.sin(pos.angleRad) * 26;
        trail.push({ x: tailX, y: tailY, age: 0, maxAge: 1.55 });

        // Spawn golden stars & purple-gold stardust along rocket exhaust
        if (now - lastSparkSpawnMs >= 26) {
          lastSparkSpawnMs = now;
          spawnBurstSparks(tailX, tailY, 3, 38);
        }
      } else {
        if (rocketEl) {
          rocketEl.style.opacity = '0';
        }
        // Subtle ambient golden stardust twinkling around the banner while banner stays visible
        if (now - lastSparkSpawnMs >= 160) {
          lastSparkSpawnMs = now;
          const rx = bannerBounds.left + Math.random() * bannerBounds.width;
          const ry = bannerBounds.top + (Math.random() - 0.15) * 66;
          spawnBurstSparks(rx, ry, 1, 18);
        }
      }

      // Age and prune ribbon trail points
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].age += dtSec;
        if (trail[i].age >= trail[i].maxAge) {
          trail.splice(i, 1);
        }
      }

      // Draw multi-layered luminous Purple-Magenta + Bright Gold Nebula Ribbon
      if (trail.length > 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalCompositeOperation = 'lighter';

        for (let i = 1; i < trail.length; i++) {
          const p0 = trail[i - 1];
          const p1 = trail[i];
          const life = Math.max(0, 1 - p1.age / p1.maxAge);
          const taper = Math.sin(Math.min(1, (i / trail.length) * Math.PI));
          const strength = life * (0.35 + 0.65 * taper);

          // Outer violet-purple stardust mist
          ctx.strokeStyle = `rgba(168, 85, 247, ${0.34 * strength})`;
          ctx.lineWidth = Math.max(2, 24 * strength);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();

          // Mid orchid-gold swirl ribbon
          ctx.strokeStyle = `rgba(232, 121, 249, ${0.46 * strength})`;
          ctx.lineWidth = Math.max(1.5, 13 * strength);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();

          // Bright molten gold inner energy stream
          ctx.strokeStyle = `rgba(253, 224, 71, ${0.85 * strength})`;
          ctx.lineWidth = Math.max(1, 5.5 * strength);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();

          // White-gold sparkle core
          ctx.strokeStyle = `rgba(255, 255, 240, ${0.9 * strength})`;
          ctx.lineWidth = Math.max(0.6, 2.1 * strength);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Update & draw sparkling golden stars & bokeh dust particles
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dtSec;
        pt.y += pt.vy * dtSec;
        pt.vx *= 0.97;
        pt.vy *= 0.97;
        pt.rotation += pt.vRot * dtSec;
        pt.alpha -= pt.decay * dtSec;
        if (pt.alpha <= 0.02) {
          particles.splice(i, 1);
          continue;
        }
        if (pt.kind === 'star') {
          drawFourPointStar(ctx, pt.x, pt.y, pt.size, pt.rotation, pt.color, pt.alpha);
        } else {
          ctx.globalAlpha = pt.alpha;
          ctx.fillStyle = pt.color;
          ctx.shadowColor = pt.color;
          ctx.shadowBlur = pt.kind === 'orb' ? 10 : 5;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      active = false;
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [broadcastId, isVisible]);

  const handleGoButtonClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!onGoClick || isGoBursting) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const origin = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };

    setIsGoBursting(true);
    setShockwaveOrigin(origin);

    try {
      soundEngine.playSparkle();
      soundEngine.playSuccess();
    } catch {}

    // Fire navigation right at the golden shockwave peak (~240ms) matching frame 00:06 -> 00:07
    window.setTimeout(() => {
      onGoClick();
    }, 240);

    // Clear shockwave overlay cleanly after full burst settles
    window.setTimeout(() => {
      setShockwaveOrigin(null);
      setIsGoBursting(false);
    }, 580);
  };

  return (
    <>
      {/* Full-screen Golden Radial Energy Shockwave Portal Transition on GO -> click */}
      <GoldenShockwaveBurstOverlay origin={shockwaveOrigin} />

      <AnimatePresence mode="wait">
        {isVisible && broadcastId && (
          <React.Fragment key={broadcastId}>
            {/* Full-viewport 60fps Rocket Flight & Purple-Gold Stardust Ribbon Canvas (pointer-events-none) */}
            <canvas
              ref={trailCanvasRef}
              aria-hidden="true"
              className="fixed inset-0 z-[89] pointer-events-none"
            />

            {/* 3D Animated Cartoon Space Rocket following the Bezier Curve */}
            <div
              ref={rocketElRef}
              aria-hidden="true"
              className="fixed top-0 left-0 z-[91] pointer-events-none will-change-transform"
              style={{ opacity: 0 }}
            >
              <CartoonRocketSvg />
            </div>

            {/* Ornate Metallic Purple & Faceted Gold Winged Top Broadcast Banner */}
            <motion.div
              ref={bannerContainerRef}
              initial={{ x: '112%', opacity: 0, scale: 0.92 }}
              animate={{ x: 0, opacity: 1, scale: 1 }}
              exit={{ x: '-112%', opacity: 0, scale: 0.92 }}
              transition={{ type: 'spring', duration: 0.44, bounce: 0.24 }}
              onClick={(e) => {
                // Strict GO -> button click rule: tapping banner background does NOT navigate
                e.stopPropagation();
              }}
              className="fixed top-[54px] inset-x-2 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[444px] z-[90] pointer-events-auto select-none cursor-default"
            >
              <div className="relative mx-auto w-full">
                {/* Soft Radiant Purple-Gold Outer Aura Behind Frame */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-x-1 inset-y-0.5 rounded-2xl bg-gradient-to-r from-amber-400/25 via-fuchsia-500/35 to-amber-400/25 blur-md"
                />

                {/* Exact Video-Matched Ornate Faceted Gold & Royal Purple Winged Frame */}
                <div className="relative h-[62px] sm:h-[66px] flex items-center px-3.5 sm:px-4">
                  {/* Structural SVG Frame Backdrop */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 440 74"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 w-full h-full drop-shadow-[0_10px_24px_rgba(32,7,68,0.88)]"
                  >
                    <defs>
                      <linearGradient id="gbFramePurpleBg" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#2A0954" />
                        <stop offset="22%" stopColor="#5D1E96" />
                        <stop offset="50%" stopColor="#7A249E" />
                        <stop offset="78%" stopColor="#591C8F" />
                        <stop offset="100%" stopColor="#2A0954" />
                      </linearGradient>
                      <linearGradient id="gbGoldTrim" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#FFF7B8" />
                        <stop offset="35%" stopColor="#F6C344" />
                        <stop offset="68%" stopColor="#D68B19" />
                        <stop offset="100%" stopColor="#FCE181" />
                      </linearGradient>
                      <linearGradient id="gbGoldWing" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#FFF9C4" />
                        <stop offset="48%" stopColor="#F5B830" />
                        <stop offset="100%" stopColor="#A85E08" />
                      </linearGradient>
                      <linearGradient id="gbInnerGloss" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
                        <stop offset="48%" stopColor="rgba(255,255,255,0.04)" />
                        <stop offset="100%" stopColor="rgba(192,132,252,0.12)" />
                      </linearGradient>
                    </defs>

                    {/* Outer Chamfered Wing Silhouette */}
                    <path
                      d="M24 8 L416 8 L434 37 L416 66 L24 66 L6 37 Z"
                      fill="url(#gbFramePurpleBg)"
                      stroke="url(#gbGoldTrim)"
                      strokeWidth="3.2"
                      strokeLinejoin="round"
                    />
                    {/* Inner Metallic Gold Rim */}
                    <path
                      d="M27 12.5 L413 12.5 L428 37 L413 61.5 L27 61.5 L12 37 Z"
                      fill="url(#gbInnerGloss)"
                      stroke="rgba(254, 240, 138, 0.55)"
                      strokeWidth="1.1"
                    />
                    {/* Left & Right Ornate Wing Tip Accents */}
                    <path
                      d="M1 37 L15 21 L22 25 L11 37 L22 49 L15 53 Z"
                      fill="url(#gbGoldWing)"
                      stroke="#FFF7B8"
                      strokeWidth="0.9"
                    />
                    <path
                      d="M439 37 L425 21 L418 25 L429 37 L418 49 L425 53 Z"
                      fill="url(#gbGoldWing)"
                      stroke="#FFF7B8"
                      strokeWidth="0.9"
                    />
                    {/* Top & Bottom Center Golden Bracket Flourishes */}
                    <path
                      d="M178 8 L194 3 L246 3 L262 8 L244 12 L196 12 Z"
                      fill="url(#gbGoldWing)"
                      stroke="#FEF08A"
                      strokeWidth="0.8"
                    />
                    <path
                      d="M188 66 L202 71 L238 71 L252 66 L236 62 L204 62 Z"
                      fill="url(#gbGoldWing)"
                      stroke="#FEF08A"
                      strokeWidth="0.8"
                    />
                    {/* Corner Faceted Gold Jewels */}
                    <polygon points="24,8 30,4 36,8 30,12" fill="#FFF7AE" />
                    <polygon points="404,8 410,4 416,8 410,12" fill="#FFF7AE" />
                    <polygon points="24,66 30,62 36,66 30,70" fill="#FFF7AE" />
                    <polygon points="404,66 410,62 416,66 410,70" fill="#FFF7AE" />
                  </svg>

                  {/* Animated Metallic Sheen Sweep Clipped Inside Banner */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-4 inset-y-1.5 overflow-hidden rounded-xl"
                  >
                    <div className="w-1/2 h-full bg-gradient-to-r from-transparent via-amber-100/25 to-transparent -translate-x-full animate-[chatzoBannerShimmer_2.6s_ease-in-out_infinite]" />
                  </div>

                  {/* Subtle Twinkling Interior 4-Point Stars */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-[17%] top-1.5 text-[9px] text-amber-200 drop-shadow-[0_0_6px_#fde047] animate-pulse"
                  >
                    ✦
                  </span>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-[28%] top-1.5 text-[8px] text-yellow-100 drop-shadow-[0_0_5px_#facc15] animate-ping"
                  >
                    ✦
                  </span>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-[43%] bottom-1 text-[8px] text-fuchsia-200 animate-pulse"
                  >
                    ✦
                  </span>

                  {/* MAIN HORIZONTAL CONTENT ROW */}
                  <div className="relative z-10 w-full flex items-center justify-between gap-1.5 sm:gap-2">
                    {/* LEFT: Circular Avatar inside Ornate Golden VIP Crown Ring */}
                    <div className="relative shrink-0 ml-0.5">
                      <div className="w-11 h-11 rounded-full p-[2.5px] bg-gradient-to-b from-[#FFF8BE] via-[#F5B731] to-[#9A5306] shadow-[0_0_12px_rgba(250,204,21,0.85)]">
                        <div className="w-full h-full rounded-full overflow-hidden border border-amber-100/80 bg-purple-950">
                          {avatarUrl ? (
                            <img
                              src={avatarUrl}
                              alt={primaryName}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-purple-700 to-indigo-950 flex items-center justify-center text-sm font-black text-amber-200">
                              {(avatarFallback || 'U')[0]}
                            </div>
                          )}
                        </div>
                      </div>
                      {/* Top Golden VIP Crown */}
                      <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 w-5 h-4 flex items-center justify-center drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                        <Crown className="w-3.5 h-3.5 text-[#FEF08A] fill-[#F59E0B]" />
                      </div>
                      {/* Bottom Tiny Jewel Stud */}
                      <div className="pointer-events-none absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-gradient-to-br from-[#FFFBEB] via-[#FBBF24] to-[#B45309] border border-white/80 shadow-xs" />
                    </div>

                    {/* CENTER-LEFT: Crown Badge + Name + Action Subtitle */}
                    <div className="min-w-0 flex-1 leading-tight pr-0.5">
                      <div className="flex items-center gap-1 min-w-0">
                        <Crown className="w-3.5 h-3.5 text-[#FDE047] fill-[#F59E0B] shrink-0 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]" />
                        <span className="text-[12.5px] sm:text-[13px] font-black text-[#FFF7CC] truncate drop-shadow-[0_1.5px_3px_rgba(18,3,40,0.95)]">
                          {primaryName}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] font-bold text-purple-100/95 truncate drop-shadow-[0_1px_2px_rgba(18,3,40,0.9)]">
                        {subtitleNode}
                      </div>
                    </div>

                    {/* CENTER: Elevated Floating Real-Time Gift Animation / Chest Box (Replaces Trophy Cup) */}
                    <motion.div
                      animate={{ y: [0, -3, 0], scale: [1, 1.05, 1] }}
                      transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
                      className="relative -my-3 w-[56px] h-[56px] sm:w-[60px] sm:h-[60px] shrink-0 flex items-center justify-center z-20"
                    >
                      {/* Radiant Golden Aura Halo behind the Gift / Chest */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-full blur-[6px] animate-pulse"
                        style={{
                          background:
                            'radial-gradient(circle, rgba(254,240,138,0.82) 0%, rgba(245,158,11,0.42) 52%, transparent 76%)',
                        }}
                      />
                      <div className="relative z-10 w-full h-full flex items-center justify-center">
                        {centerVisual}
                      </div>
                    </motion.div>

                    {/* RIGHT: Receiver DP Badge + Big 3D Metallic Gold Combo Counter (x1) + Glowing Gold Pill GO -> Button */}
                    <div className="flex items-center gap-1.5 shrink-0 mr-0.5">
                      {(secondaryAvatarUrl || secondaryAvatarFallback) && (
                        <div
                          className="relative shrink-0"
                          title={secondaryAvatarFallback || 'Receiver'}
                        >
                          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full p-[2px] bg-gradient-to-b from-cyan-200 via-sky-400 to-indigo-600 shadow-[0_0_10px_rgba(56,189,248,0.75)]">
                            <div className="w-full h-full rounded-full overflow-hidden border border-cyan-100/80 bg-slate-900">
                              {secondaryAvatarUrl ? (
                                <img
                                  src={secondaryAvatarUrl}
                                  alt={secondaryAvatarFallback || 'Receiver'}
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className="w-full h-full bg-gradient-to-br from-cyan-600 to-indigo-900 flex items-center justify-center text-xs font-black text-white">
                                  {(secondaryAvatarFallback || 'R')[0]}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                      <motion.div
                        key={`combo-${comboValue}-${comboPulseKey}`}
                        initial={{ scale: 1.65, y: -3 }}
                        animate={{ scale: 1, y: 0 }}
                        transition={{ type: 'spring', stiffness: 440, damping: 14 }}
                        className="flex items-baseline pr-0.5"
                      >
                        <span
                          className="text-[15px] font-black italic text-[#FDE68A] leading-none"
                          style={{
                            textShadow:
                              '0 2px 4px rgba(34,7,68,0.95), 0 0 8px rgba(251,191,36,0.65)',
                          }}
                        >
                          x
                        </span>
                        <span
                          className="text-[24px] sm:text-[26px] font-black italic leading-none tracking-tight bg-gradient-to-b from-[#FFFDF0] via-[#FCD34D] to-[#F97316] bg-clip-text text-transparent tabular-nums"
                          style={{
                            filter:
                              'drop-shadow(0 2px 3px rgba(34,7,68,0.95)) drop-shadow(0 0 8px rgba(251,191,36,0.55))',
                          }}
                        >
                          {Math.max(1, comboValue || 1)}
                        </span>
                      </motion.div>

                      {showGoButton && onGoClick && (
                        <button
                          type="button"
                          onClick={handleGoButtonClick}
                          disabled={isGoBursting}
                          className="relative overflow-hidden min-h-[34px] px-3.5 py-1.5 rounded-full bg-gradient-to-b from-[#FFF3B0] via-[#F2B341] to-[#C67B17] hover:brightness-110 active:scale-95 border-[1.5px] border-[#FEF9C3] text-[#3B102E] text-[12px] font-black tracking-wide shadow-[0_0_18px_rgba(250,204,21,0.85),inset_0_1.5px_2px_rgba(255,255,255,0.85)] transition cursor-pointer shrink-0 whitespace-nowrap"
                          aria-label="Go to chatroom"
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-1.5 top-0.5 h-[42%] rounded-full bg-gradient-to-b from-white/55 to-transparent"
                          />
                          <span className="relative z-10 flex items-center gap-1">
                            <span>GO</span>
                            <span className="text-[13px] leading-none font-black">→</span>
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Subtle Auto-Close & GO Helper Caption Directly Below Banner (Exact Video Style) */}
                {helperCaption && (
                  <div className="mt-1 text-center pointer-events-none">
                    <span className="text-[10px] font-semibold tracking-wide text-purple-100/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                      {helperCaption}
                    </span>
                  </div>
                )}
              </div>
            </motion.div>
          </React.Fragment>
        )}
      </AnimatePresence>
    </>
  );
};
