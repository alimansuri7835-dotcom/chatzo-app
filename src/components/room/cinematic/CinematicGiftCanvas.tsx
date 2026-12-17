import React, { useRef, useEffect } from 'react';
import { CinematicGiftConfig, ActiveCinematicGiftEvent } from '../../../services/giftAnimationEngine';

interface CinematicGiftCanvasProps {
  event: ActiveCinematicGiftEvent;
  stage: 'buildup' | 'entrance' | 'camera_pan' | 'impact' | 'reveal' | 'exit';
  progress: number; // 0 to 1
  screenShake: number; // 0 to 1 intensity
}

interface Particle3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  alpha: number;
  color: string;
  maxLife: number;
  life: number;
  rotation: number;
  vRot: number;
}

interface TrailPoint {
  x: number;
  y: number;
  scale: number;
  rot: number;
  time: number;
}

export const CinematicGiftCanvas: React.FC<CinematicGiftCanvasProps> = ({
  event,
  stage,
  progress,
  screenShake,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle3D[]>([]);
  const animFrameRef = useRef<number | null>(null);
  const helicopterImgRef = useRef<HTMLImageElement | null>(null);
  const heliTrailRef = useRef<TrailPoint[]>([]);
  const stateRef = useRef({ stage, progress, screenShake, preset: event.config.animationPreset });

  stateRef.current = { stage, progress, screenShake, preset: event.config.animationPreset };

  useEffect(() => {
    // Preload the official Chatzo Luxury Helicopter asset
    const img = new Image();
    img.src = '/assets/chatzo_helicopter.svg';
    helicopterImgRef.current = img;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const particles: Particle3D[] = [];
    particlesRef.current = particles;

    let startTime = performance.now();

    // Helper to spawn themed particles
    const spawnParticles = (count: number, type: string, originX: number, originY: number) => {
      for (let i = 0; i < count; i++) {
        let color = '#f59e0b';
        let size = Math.random() * 6 + 3;
        let vx = (Math.random() - 0.5) * 8;
        let vy = (Math.random() - 0.5) * 8;
        let vz = (Math.random() - 0.5) * 4;

        if (type === 'fire') {
          color = Math.random() > 0.5 ? '#f97316' : Math.random() > 0.3 ? '#ef4444' : '#fbbf24';
          vy -= Math.random() * 4 + 2;
        } else if (type === 'diamonds') {
          color = Math.random() > 0.4 ? '#38bdf8' : '#e0f2fe';
          size = Math.random() * 5 + 3;
        } else if (type === 'petals') {
          color = Math.random() > 0.5 ? '#f43f5e' : '#fda4af';
          size = Math.random() * 8 + 4;
          vy += Math.random() * 2 + 1;
        } else if (type === 'smoke' && stateRef.current.preset !== 'helicopter') {
          color = 'rgba(156, 163, 175, 0.4)';
          size = Math.random() * 16 + 8;
        } else if (type === 'golden_dust' || stateRef.current.preset === 'helicopter') {
          // Luxury Chatzo Theme: 24K Gold, Neon Magenta/Pink, Royal Purple, and Diamond Shards
          const rand = Math.random();
          if (rand > 0.72) {
            color = '#ffd700'; // 24K Gold Stardust
            size = Math.random() * 6 + 3;
          } else if (rand > 0.46) {
            color = '#ff007f'; // Neon Magenta / Pink Ion Trail
            size = Math.random() * 6 + 3;
          } else if (rand > 0.22) {
            color = '#a855f7'; // Royal Purple Starlight
            size = Math.random() * 7 + 4;
          } else {
            color = '#e0f2fe'; // Sparkling Diamond Shard
            size = Math.random() * 5 + 2;
          }
        } else if (type === 'confetti') {
          const palette = ['#f43f5e', '#38bdf8', '#a855f7', '#fbbf24', '#34d399'];
          color = palette[Math.floor(Math.random() * palette.length)];
          size = Math.random() * 6 + 4;
        }

        particles.push({
          x: originX,
          y: originY,
          z: Math.random() * 100 - 50,
          vx,
          vy,
          vz,
          size,
          alpha: 1,
          color,
          maxLife: 60 + Math.random() * 40,
          life: 0,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.1,
        });
      }
    };

    // Render loop
    const render = (now: number) => {
      const elapsed = now - startTime;
      const { stage: curStage, progress: curProg, screenShake: curShake, preset } = stateRef.current;

      ctx.clearRect(0, 0, width, height);

      // 1. Dynamic screen shake offset during impact
      let shakeOffsetX = 0;
      let shakeOffsetY = 0;
      if (curShake > 0) {
        const shakeMag = curShake * 16;
        shakeOffsetX = (Math.random() - 0.5) * shakeMag;
        shakeOffsetY = (Math.random() - 0.5) * shakeMag;
      }

      ctx.save();
      ctx.translate(shakeOffsetX, shakeOffsetY);

      const centerX = width / 2;
      const centerY = height / 2 - 20;

      // 2. Volumetric Light Rays (God-rays)
      const rayAlpha =
        curStage === 'buildup'
          ? curProg * 0.4
          : curStage === 'impact'
          ? 0.7
          : curStage === 'reveal'
          ? 0.35
          : 0.25;

      if (rayAlpha > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const numRays = 12;
        const rayAngleStep = (Math.PI * 2) / numRays;
        const rayRotation = elapsed * 0.0008;

        for (let i = 0; i < numRays; i++) {
          const angle = rayRotation + i * rayAngleStep;
          const rayGrad = ctx.createRadialGradient(centerX, centerY, 10, centerX, centerY, Math.max(width, height) * 0.7);
          const rayColor =
            preset === 'helicopter'
              ? (i % 2 === 0 ? 'rgba(255, 215, 0, ' : 'rgba(255, 0, 127, ')
              : preset === 'dragon' || preset === 'rocket'
              ? 'rgba(251, 146, 60, '
              : preset === 'luxury_car'
              ? 'rgba(56, 189, 248, '
              : preset === 'crown' || preset === 'lion'
              ? 'rgba(250, 204, 21, '
              : 'rgba(244, 63, 94, ';

          rayGrad.addColorStop(0, `${rayColor}${rayAlpha})`);
          rayGrad.addColorStop(0.5, `${rayColor}${rayAlpha * 0.3})`);
          rayGrad.addColorStop(1, 'rgba(0,0,0,0)');

          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(centerX, centerY);
          ctx.arc(centerX, centerY, Math.max(width, height) * 0.7, angle - 0.12, angle + 0.12);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. Stage 1: Energy Buildup Convergence
      if (curStage === 'buildup') {
        const buildRadius = (1 - curProg / 0.15) * 220 + 20;
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(centerX, centerY, Math.max(10, buildRadius), 0, Math.PI * 2);
        ctx.stroke();

        // Particles converging into center
        if (Math.random() > 0.3) {
          const ang = Math.random() * Math.PI * 2;
          const dist = buildRadius + Math.random() * 40;
          particles.push({
            x: centerX + Math.cos(ang) * dist,
            y: centerY + Math.sin(ang) * dist,
            z: 0,
            vx: -Math.cos(ang) * 6,
            vy: -Math.sin(ang) * 6,
            vz: 0,
            size: Math.random() * 4 + 2,
            alpha: 1,
            color: '#38bdf8',
            maxLife: 30,
            life: 0,
            rotation: 0,
            vRot: 0,
          });
        }
        ctx.restore();
      }

      // 4. Dynamic Camera Perspective Math (Position of 3D Gift)
      let modelX = centerX;
      let modelY = centerY;
      let modelScale = 1;
      let modelRotZ = 0;
      let modelPitch = 0;

      if (preset === 'helicopter') {
        // ====================================================================
        // AAA CINEMATIC CAMERA & FLIGHT TRAJECTORY FOR CHATZO LUXURY HELICOPTER
        // ====================================================================
        const receiverY = height - 145; // Exact Receiver Spotlight Pedestal Y
        const hoverY = receiverY - 140; // Hover position directly above receiver

        if (curProg < 0.28) {
          // Phase 1: Starts far away in deep sky, accelerating rapidly toward camera
          const t = curProg / 0.28;
          const curveT = Math.pow(t, 2.5); // Rapid acceleration curve
          const startX = width * 0.95;
          const startY = height * 0.12;
          modelX = startX + (centerX + 35 - startX) * curveT;
          modelY = startY + (centerY - 35 - startY) * curveT;
          modelScale = 0.09 + (0.95 - 0.09) * curveT; // Dolly zoom: 0.09 -> 0.95
          modelRotZ = -0.18 * (1 - t * 0.3);
        } else if (curProg < 0.52) {
          // Phase 2: Dramatic close-up cinematic fly-by with dynamic tracking camera
          const t = (curProg - 0.28) / 0.24;
          modelX = (centerX + 35) - t * 75 + Math.sin(t * Math.PI) * 45;
          modelY = (centerY - 35) + Math.sin(t * Math.PI) * 30;
          modelScale = 0.95 + Math.sin(t * Math.PI) * 0.35; // Extreme close-up hero view up to 1.30x!
          modelRotZ = Math.sin(t * Math.PI * 2) * 0.12;
        } else if (curProg < 0.72) {
          // Phase 3: Banking turn & graceful descent toward the receiver profile area
          const t = (curProg - 0.52) / 0.20;
          const ease = t * t * (3 - 2 * t);
          modelX = (centerX - 40) + ease * 40;
          modelY = (centerY - 5) + ease * (hoverY - (centerY - 5));
          modelScale = 1.30 - ease * 0.25; // Transition down to 1.05
          modelRotZ = 0.08 * Math.sin(t * Math.PI); // Flare deceleration banking
        } else if (curProg < 0.85) {
          // Phase 4: Hover directly above receiver during luxury VFX impact moment
          modelX = centerX;
          modelY = hoverY + Math.sin((curProg - 0.72) * 35) * 3;
          modelScale = 1.05 + Math.sin(((curProg - 0.72) / 0.13) * Math.PI) * 0.08;
          modelRotZ = 0;
        } else {
          // Phase 5: Short hero shot hover pause, then smooth exit
          const t = (curProg - 0.85) / 0.15;
          if (t < 0.45) {
            // Hero pause with subtle rotor air-cushion hover
            modelX = centerX;
            modelY = hoverY + Math.sin(elapsed * 0.008) * 4;
            modelScale = 1.05;
            modelRotZ = 0;
          } else {
            // Smooth exit accelerating into the sky
            const exitT = (t - 0.45) / 0.55;
            const exitCurve = exitT * exitT;
            modelX = centerX - exitCurve * (width * 0.55);
            modelY = hoverY - exitCurve * (height * 0.65);
            modelScale = 1.05 - exitCurve * 0.4;
            modelRotZ = -0.16 * exitT;
          }
        }

        // Record flight path for smooth continuous energy ribbon trails
        heliTrailRef.current.push({
          x: modelX,
          y: modelY,
          scale: modelScale,
          rot: modelRotZ,
          time: now,
        });
        if (heliTrailRef.current.length > 35) {
          heliTrailRef.current.shift();
        }
      } else if (curProg < 0.45) {
        // Entrance trajectory
        const t = (curProg - 0.15) / 0.3; // 0 to 1
        const clampedT = Math.max(0, Math.min(1, t));

        if (event.config.entranceDirection === 'top_right') {
          modelX = width + 100 - (width * 0.5 + 100) * clampedT;
          modelY = -80 + (centerY + 80) * clampedT;
          modelRotZ = -0.15 * (1 - clampedT);
          modelScale = 0.4 + clampedT * 0.6;
        } else if (event.config.entranceDirection === 'bottom_left') {
          modelX = -100 + (centerX + 100) * clampedT;
          modelY = height + 100 - (height - centerY + 100) * clampedT;
          modelRotZ = 0.2 * (1 - clampedT);
          modelScale = 0.4 + clampedT * 0.6;
        } else if (event.config.entranceDirection === 'ground_up') {
          modelX = centerX;
          modelY = height + 150 - (height - centerY + 150) * clampedT;
          modelScale = 0.5 + clampedT * 0.5;
        } else if (event.config.entranceDirection === 'sky_fall') {
          modelX = centerX;
          modelY = -150 + (centerY + 150) * clampedT;
          modelScale = 0.3 + clampedT * 0.7;
        } else if (event.config.entranceDirection === 'spiral') {
          const spiralAngle = (1 - clampedT) * Math.PI * 4;
          const spiralRad = (1 - clampedT) * 250;
          modelX = centerX + Math.cos(spiralAngle) * spiralRad;
          modelY = centerY + Math.sin(spiralAngle) * spiralRad;
          modelRotZ = spiralAngle;
          modelScale = 0.3 + clampedT * 0.7;
        } else {
          // center zoom
          modelX = centerX;
          modelY = centerY;
          modelScale = Math.min(1, clampedT * 1.2);
        }
      } else if (curProg < 0.7) {
        // Camera orbital pan & gentle 3D float
        const t = (curProg - 0.45) / 0.25;
        modelX = centerX + Math.sin(t * Math.PI * 2) * 25;
        modelY = centerY + Math.cos(t * Math.PI * 2) * 15;
        modelScale = 1 + Math.sin(t * Math.PI) * 0.12;
        modelRotZ = Math.sin(t * Math.PI * 2) * 0.08;
        modelPitch = Math.cos(t * Math.PI * 2) * 0.15;
      } else if (curProg < 0.85) {
        // Impact moment: Dramatic zoom & slight tilt
        modelX = centerX;
        modelY = centerY;
        modelScale = 1.15;
      } else {
        // Exit: gentle floating fade
        const t = (curProg - 0.85) / 0.15;
        modelX = centerX;
        modelY = centerY - t * 40;
        modelScale = 1 - t * 0.2;
      }

      // ================================================================
      // WORLD-SPACE HELICOPTER EFFECTS: TRAILS, LIGHTING & VOLUMETRIC VFX
      // ================================================================
      if (preset === 'helicopter') {
        const receiverY = height - 145;
        const hoverY = receiverY - 140;

        // 1. Purple, Pink and Gold Energy Trails following the helicopter
        if (heliTrailRef.current.length > 2) {
          const trail = heliTrailRef.current;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';

          // Layer A: Wide Royal Purple Plasma Aura Ribbon
          ctx.beginPath();
          for (let i = 0; i < trail.length; i++) {
            const pt = trail[i];
            const cosR = Math.cos(pt.rot);
            const sinR = Math.sin(pt.rot);
            const exX = pt.x + (-65 * cosR - (-12) * sinR) * pt.scale;
            const exY = pt.y + (-65 * sinR + (-12) * cosR) * pt.scale;
            if (i === 0) ctx.moveTo(exX, exY);
            else ctx.lineTo(exX, exY);
          }
          ctx.strokeStyle = 'rgba(168, 85, 247, 0.75)';
          ctx.lineWidth = 15 * modelScale;
          ctx.shadowColor = '#a855f7';
          ctx.shadowBlur = 22;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();

          // Layer B: Glowing Neon Magenta / Pink Core Jet
          ctx.beginPath();
          for (let i = 0; i < trail.length; i++) {
            const pt = trail[i];
            const cosR = Math.cos(pt.rot);
            const sinR = Math.sin(pt.rot);
            const exX = pt.x + (-65 * cosR - (-12) * sinR) * pt.scale;
            const exY = pt.y + (-65 * sinR + (-12) * cosR) * pt.scale;
            if (i === 0) ctx.moveTo(exX, exY);
            else ctx.lineTo(exX, exY);
          }
          ctx.strokeStyle = 'rgba(255, 0, 127, 0.88)';
          ctx.lineWidth = 7.5 * modelScale;
          ctx.shadowColor = '#ff007f';
          ctx.shadowBlur = 16;
          ctx.stroke();

          // Layer C: 24K Liquid Gold Energy Filaments
          ctx.beginPath();
          for (let i = 0; i < trail.length; i++) {
            const pt = trail[i];
            const cosR = Math.cos(pt.rot);
            const sinR = Math.sin(pt.rot);
            const exX = pt.x + (-65 * cosR - (-12) * sinR) * pt.scale;
            const exY = pt.y + (-65 * sinR + (-12) * cosR) * pt.scale;
            if (i === 0) ctx.moveTo(exX, exY);
            else ctx.lineTo(exX, exY);
          }
          ctx.strokeStyle = 'rgba(255, 215, 0, 0.95)';
          ctx.lineWidth = 2.5 * modelScale;
          ctx.shadowColor = '#ffd700';
          ctx.shadowBlur = 10;
          ctx.stroke();

          ctx.restore();
        }

        // 2. High-speed Motion Blur Echoes during Fly-By (Phase 2)
        if (curProg >= 0.28 && curProg < 0.52 && heliTrailRef.current.length > 4) {
          const trail = heliTrailRef.current;
          const p1 = trail[trail.length - 2];
          const p2 = trail[trail.length - 4];
          if (helicopterImgRef.current && helicopterImgRef.current.complete) {
            ctx.save();
            ctx.globalAlpha = 0.22;
            ctx.translate(p1.x, p1.y);
            ctx.scale(p1.scale, p1.scale);
            ctx.rotate(p1.rot);
            ctx.drawImage(helicopterImgRef.current, -215, -107.5, 430, 215);
            ctx.restore();

            ctx.save();
            ctx.globalAlpha = 0.11;
            ctx.translate(p2.x, p2.y);
            ctx.scale(p2.scale, p2.scale);
            ctx.rotate(p2.rot);
            ctx.drawImage(helicopterImgRef.current, -215, -107.5, 430, 215);
            ctx.restore();
          }
        }

        // 3. Illuminated Ground Spotlight Pool around Receiver Avatar (Phases 3, 4, 5)
        if (curProg >= 0.52) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const poolRadius = 80 + Math.sin(elapsed * 0.005) * 10;
          const poolGrad = ctx.createRadialGradient(centerX, receiverY, 15, centerX, receiverY, poolRadius);
          poolGrad.addColorStop(0, 'rgba(255, 215, 0, 0.45)');
          poolGrad.addColorStop(0.5, 'rgba(255, 0, 127, 0.22)');
          poolGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = poolGrad;
          ctx.beginPath();
          ctx.ellipse(centerX, receiverY, poolRadius, poolRadius * 0.38, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 4. Volumetric Vertical Light Column connecting Helicopter to Receiver (Phase 4 & 5)
        if (curProg >= 0.70) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const pillarGrad = ctx.createLinearGradient(centerX - 90, modelY, centerX + 90, modelY);
          pillarGrad.addColorStop(0, 'rgba(168, 85, 247, 0)');
          pillarGrad.addColorStop(0.25, 'rgba(255, 0, 127, 0.25)');
          pillarGrad.addColorStop(0.5, 'rgba(255, 215, 0, 0.42)');
          pillarGrad.addColorStop(0.75, 'rgba(255, 0, 127, 0.25)');
          pillarGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
          ctx.fillStyle = pillarGrad;
          ctx.beginPath();
          ctx.moveTo(modelX - 55 * modelScale, modelY + 25 * modelScale);
          ctx.lineTo(modelX + 55 * modelScale, modelY + 25 * modelScale);
          ctx.lineTo(centerX + 115, receiverY + 25);
          ctx.lineTo(centerX - 115, receiverY + 25);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // 5. Continuous golden dust and magenta ion particles from turbines
        if (Math.random() > 0.2) {
          const cosR = Math.cos(modelRotZ);
          const sinR = Math.sin(modelRotZ);
          const exX = modelX + (-65 * cosR - (-12) * sinR) * modelScale;
          const exY = modelY + (-65 * sinR + (-12) * cosR) * modelScale;
          spawnParticles(2, 'golden_dust', exX, exY);
        }
      }

      // 5. Draw 3D-Style Cinematic Models based on Preset
      ctx.save();

      // Optical Depth-of-Field Blur when starting far away in Phase 1
      let appliedDof = false;
      if (preset === 'helicopter' && curProg < 0.28) {
        const dofBlur = Math.max(0, (1 - curProg / 0.28) * 7.5);
        if (dofBlur > 0.4 && (ctx as any).filter !== undefined) {
          ctx.filter = `blur(${dofBlur.toFixed(1)}px)`;
          appliedDof = true;
        }
      }

      ctx.translate(modelX, modelY);
      ctx.scale(modelScale, modelScale);
      ctx.rotate(modelRotZ);

      // Particle spawn from engine exhaust / core
      if (Math.random() > 0.4) {
        spawnParticles(2, event.config.particleStyle, modelX, modelY + 20);
      }

      // Render preset graphics:
      switch (preset) {
        case 'helicopter': {
          // ========================================================
          // CHATZO LUXURY HELICOPTER — EXACT PRESERVATION OF ASSET
          // Metallic Royal Purple, 24K Gold, Diamonds & Magenta Neon
          // ========================================================
          const heliW = 430;
          const heliH = 215;

          // 1. VOLUMETRIC DUAL SEARCHLIGHTS (Gold + Neon Magenta)
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const receiverY = height - 145;

          if (curProg >= 0.52) {
            // Dynamic tracking searchlights converging onto the receiver avatar
            const relTargetX = (centerX - modelX) / modelScale;
            const relTargetY = (receiverY - modelY) / modelScale;

            // 24K Gold Searchlight Beam focused on Receiver
            const goldSpot = ctx.createLinearGradient(90, 45, relTargetX, relTargetY);
            goldSpot.addColorStop(0, 'rgba(255, 215, 0, 0.85)');
            goldSpot.addColorStop(0.4, 'rgba(255, 215, 0, 0.35)');
            goldSpot.addColorStop(1, 'rgba(255, 215, 0, 0.05)');
            ctx.fillStyle = goldSpot;
            ctx.beginPath();
            ctx.moveTo(90, 45);
            ctx.lineTo(relTargetX - 70, relTargetY);
            ctx.lineTo(relTargetX + 70, relTargetY);
            ctx.closePath();
            ctx.fill();

            // Neon Magenta Auxiliary Searchlight Beam focused on Receiver
            const pinkSpot = ctx.createLinearGradient(-30, 45, relTargetX, relTargetY);
            pinkSpot.addColorStop(0, 'rgba(255, 0, 127, 0.75)');
            pinkSpot.addColorStop(0.4, 'rgba(255, 0, 127, 0.28)');
            pinkSpot.addColorStop(1, 'rgba(255, 0, 127, 0.05)');
            ctx.fillStyle = pinkSpot;
            ctx.beginPath();
            ctx.moveTo(-30, 45);
            ctx.lineTo(relTargetX - 55, relTargetY);
            ctx.lineTo(relTargetX + 55, relTargetY);
            ctx.closePath();
            ctx.fill();
          } else {
            // Dynamic sweeping searchlights across atmospheric sky
            const spotSweep = Math.sin(elapsed * 0.003) * 0.25;

            // 24K Gold Searchlight Beam sweeping downward
            const goldSpot = ctx.createRadialGradient(90, 50, 10, 90 + spotSweep * 100, 420, 340);
            goldSpot.addColorStop(0, 'rgba(255, 215, 0, 0.75)');
            goldSpot.addColorStop(0.5, 'rgba(255, 215, 0, 0.22)');
            goldSpot.addColorStop(1, 'rgba(255, 215, 0, 0)');
            ctx.fillStyle = goldSpot;
            ctx.beginPath();
            ctx.moveTo(90, 50);
            ctx.lineTo(-140 + spotSweep * 120, 450);
            ctx.lineTo(240 + spotSweep * 120, 450);
            ctx.closePath();
            ctx.fill();

            // Neon Magenta Auxiliary Searchlight Beam
            const pinkSpot = ctx.createRadialGradient(-30, 50, 10, -30 + spotSweep * 80, 400, 300);
            pinkSpot.addColorStop(0, 'rgba(255, 0, 127, 0.65)');
            pinkSpot.addColorStop(0.5, 'rgba(255, 0, 127, 0.18)');
            pinkSpot.addColorStop(1, 'rgba(255, 0, 127, 0)');
            ctx.fillStyle = pinkSpot;
            ctx.beginPath();
            ctx.moveTo(-30, 50);
            ctx.lineTo(-240 + spotSweep * 100, 450);
            ctx.lineTo(100 + spotSweep * 100, 450);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // 2. FUSELAGE RENDERING (Exact Asset Preservation)
          ctx.save();
          ctx.shadowColor = '#ff007f';
          ctx.shadowBlur = 18;

          if (helicopterImgRef.current && helicopterImgRef.current.complete && helicopterImgRef.current.naturalWidth > 0) {
            ctx.drawImage(helicopterImgRef.current, -heliW * 0.5, -heliH * 0.5, heliW, heliH);
          } else {
            // High-fidelity procedural rendering fallback matching exact design
            // Gold Skids
            ctx.strokeStyle = '#ffd700';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(-heliW * 0.35, heliH * 0.38);
            ctx.lineTo(heliW * 0.35, heliH * 0.38);
            ctx.stroke();

            // Fuselage Body
            const bodyGrad = ctx.createLinearGradient(-heliW * 0.5, -heliH * 0.2, heliW * 0.5, heliH * 0.2);
            bodyGrad.addColorStop(0, '#0b0114');
            bodyGrad.addColorStop(0.3, '#2a0845');
            bodyGrad.addColorStop(0.6, '#4e1078');
            bodyGrad.addColorStop(1, '#ffd700');
            ctx.fillStyle = bodyGrad;
            ctx.beginPath();
            ctx.ellipse(0, 0, heliW * 0.42, heliH * 0.32, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffd700';
            ctx.lineWidth = 4;
            ctx.stroke();

            // Chatzo Door Box
            ctx.strokeStyle = '#ff007f';
            ctx.lineWidth = 3;
            ctx.strokeRect(-heliW * 0.15, -heliH * 0.1, heliW * 0.28, heliH * 0.26);

            // Chatzo Text
            ctx.font = 'bold 22px sans-serif';
            ctx.fillStyle = '#ffd700';
            ctx.textAlign = 'center';
            ctx.fillText('Chatzo', 0, heliH * 0.08);
          }
          ctx.restore();

          // 3. 5-BLADE 3D ROTATING MAIN ROTOR WITH NEON CHANNELS
          const mastX = heliW * 0.03;
          const mastY = -heliH * 0.24;
          const rotorAngle = elapsed * 0.045; // Natural high-speed spinning

          ctx.save();
          ctx.translate(mastX, mastY);
          // 3D perspective tilt: rotor disc foreshortening
          ctx.scale(1, 0.34);

          // Volumetric Rotor Motion-Blur Disc (Glowing Purple-Pink-Gold Halo)
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const discGrad = ctx.createRadialGradient(0, 0, 30, 0, 0, 240);
          discGrad.addColorStop(0, 'rgba(255, 215, 0, 0.3)');
          discGrad.addColorStop(0.5, 'rgba(255, 0, 127, 0.35)');
          discGrad.addColorStop(0.85, 'rgba(168, 85, 247, 0.2)');
          discGrad.addColorStop(1, 'rgba(255, 0, 127, 0)');
          ctx.fillStyle = discGrad;
          ctx.beginPath();
          ctx.arc(0, 0, 240, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 5 Composite Rotor Blades with Gold Roots & Neon Pink Strips
          const numBlades = 5;
          for (let b = 0; b < numBlades; b++) {
            ctx.save();
            ctx.rotate(rotorAngle + (b * Math.PI * 2) / numBlades);

            // Blade Body: Deep Purple + 24K Gold Edge
            const bladeGrad = ctx.createLinearGradient(0, -6, 230, 6);
            bladeGrad.addColorStop(0, '#ffd700');
            bladeGrad.addColorStop(0.2, '#1a0429');
            bladeGrad.addColorStop(0.85, '#2e0a4f');
            bladeGrad.addColorStop(1, '#ffd700');
            ctx.fillStyle = bladeGrad;

            ctx.beginPath();
            ctx.moveTo(0, -4);
            ctx.lineTo(230, -5);
            ctx.lineTo(235, 5);
            ctx.lineTo(0, 4);
            ctx.closePath();
            ctx.fill();

            // Polished Gold Leading Edge
            ctx.strokeStyle = '#fff3a8';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(0, -4);
            ctx.lineTo(230, -5);
            ctx.stroke();

            // Glowing Neon Pink Spine Channel
            ctx.save();
            ctx.shadowColor = '#ff007f';
            ctx.shadowBlur = 14;
            ctx.strokeStyle = '#ff007f';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(35, 0);
            ctx.lineTo(215, 0);
            ctx.stroke();

            // White hot core of neon light
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(40, 0);
            ctx.lineTo(210, 0);
            ctx.stroke();

            // Blade tip neon jewel
            ctx.fillStyle = '#ff1493';
            ctx.beginPath();
            ctx.arc(226, 0, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            ctx.restore();
          }

          // Gold Rotor Hub Cap
          ctx.fillStyle = '#ffd700';
          ctx.beginPath();
          ctx.arc(0, 0, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#ff007f';
          ctx.beginPath();
          ctx.arc(0, 0, 7, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore(); // Restore rotor mast transform

          // 4. TAIL FENESTRON SPINNING FAN
          ctx.save();
          ctx.translate(-heliW * 0.42, heliH * 0.14);
          ctx.rotate(elapsed * 0.06); // ultra-fast spinning fan
          ctx.strokeStyle = 'rgba(255, 215, 0, 0.65)';
          ctx.lineWidth = 2.5;
          for (let s = 0; s < 10; s++) {
            const sa = (s * Math.PI) / 5;
            ctx.beginPath();
            ctx.moveTo(-16 * Math.cos(sa), -16 * Math.sin(sa));
            ctx.lineTo(16 * Math.cos(sa), 16 * Math.sin(sa));
            ctx.stroke();
          }
          ctx.restore();

          // 5. SPARKLING DIAMOND STARBURST GLINTS
          const glintSpots = [
            { x: -heliW * 0.12, y: -heliH * 0.05 },
            { x: heliW * 0.16, y: heliH * 0.08 },
            { x: heliW * 0.32, y: heliH * 0.02 },
            { x: -heliW * 0.28, y: -heliH * 0.18 },
            { x: -heliW * 0.02, y: heliH * 0.32 },
            { x: heliW * 0.22, y: heliH * 0.34 },
          ];
          glintSpots.forEach((spot, idx) => {
            const glintPhase = Math.sin(elapsed * 0.008 + idx * 1.8);
            if (glintPhase > 0.35) {
              const glintScale = (glintPhase - 0.35) / 0.65;
              ctx.save();
              ctx.translate(spot.x, spot.y);
              ctx.scale(glintScale, glintScale);
              ctx.fillStyle = '#ffffff';
              ctx.shadowColor = '#e0f2fe';
              ctx.shadowBlur = 14;

              // 4-point Diamond Starburst
              ctx.beginPath();
              ctx.moveTo(0, -10);
              ctx.quadraticCurveTo(0, 0, 10, 0);
              ctx.quadraticCurveTo(0, 0, 0, 10);
              ctx.quadraticCurveTo(0, 0, -10, 0);
              ctx.quadraticCurveTo(0, 0, 0, -10);
              ctx.fill();
              ctx.restore();
            }
          });

          ctx.restore();
          if (appliedDof) {
            (ctx as any).filter = 'none';
          }
          break;
        }

        case 'luxury_car': {
          // --- 3D Cyber Supercar ---
          ctx.save();
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 24;

          // Headlight volumetric light cones
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const carLight = ctx.createLinearGradient(0, 0, 240, 60);
          carLight.addColorStop(0, 'rgba(56, 189, 248, 0.8)');
          carLight.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = carLight;
          ctx.beginPath();
          ctx.moveTo(70, 0);
          ctx.lineTo(260, -70);
          ctx.lineTo(260, 70);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Aerodynamic Supercar Body
          const carGrad = ctx.createLinearGradient(-110, -25, 110, 25);
          carGrad.addColorStop(0, '#1e1b4b');
          carGrad.addColorStop(0.4, '#4338ca');
          carGrad.addColorStop(0.8, '#ec4899');
          carGrad.addColorStop(1, '#f43f5e');
          ctx.fillStyle = carGrad;

          ctx.beginPath();
          ctx.moveTo(-100, 15);
          ctx.lineTo(-80, -10);
          ctx.lineTo(-30, -22);
          ctx.lineTo(30, -22);
          ctx.lineTo(85, -5);
          ctx.lineTo(105, 15);
          ctx.lineTo(95, 25);
          ctx.lineTo(-90, 25);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Cockpit windshield
          ctx.fillStyle = '#06b6d4';
          ctx.beginPath();
          ctx.moveTo(-25, -20);
          ctx.lineTo(25, -20);
          ctx.lineTo(45, -6);
          ctx.lineTo(-35, -6);
          ctx.closePath();
          ctx.fill();

          // Neon Underglow
          ctx.shadowColor = '#06b6d4';
          ctx.shadowBlur = 30;
          ctx.fillStyle = 'rgba(6, 182, 212, 0.7)';
          ctx.fillRect(-85, 22, 170, 4);

          // Wheels with spinning rims
          [-60, 60].forEach((wx) => {
            ctx.save();
            ctx.translate(wx, 22);
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(0, 0, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 3;
            ctx.stroke();

            // Spokes
            ctx.rotate(elapsed * 0.03);
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-12, 0);
            ctx.lineTo(12, 0);
            ctx.moveTo(0, -12);
            ctx.lineTo(0, 12);
            ctx.stroke();
            ctx.restore();
          });

          ctx.restore();
          break;
        }

        case 'dragon': {
          // --- Celestial Golden Dragon ---
          ctx.save();
          ctx.shadowColor = '#f59e0b';
          ctx.shadowBlur = 28;

          // Undulating serpentine body
          const segments = 18;
          ctx.lineWidth = 22;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          ctx.beginPath();
          for (let i = 0; i <= segments; i++) {
            const segT = i / segments;
            const sx = -120 + segT * 240;
            const sy = Math.sin(segT * Math.PI * 3 + elapsed * 0.005) * 45;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          const dragonGrad = ctx.createLinearGradient(-120, -50, 120, 50);
          dragonGrad.addColorStop(0, '#dc2626');
          dragonGrad.addColorStop(0.5, '#f59e0b');
          dragonGrad.addColorStop(1, '#fde047');
          ctx.strokeStyle = dragonGrad;
          ctx.stroke();

          // Dragon Head at tip
          ctx.save();
          ctx.translate(115, Math.sin(Math.PI * 3 + elapsed * 0.005) * 45);
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(0, 0, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(8, -6, 5, 0, Math.PI * 2);
          ctx.fill();

          // Dragon Horns & Whiskers
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-4, -14);
          ctx.lineTo(-12, -32);
          ctx.moveTo(12, 6);
          ctx.quadraticCurveTo(35, 15, 45, 30);
          ctx.stroke();
          ctx.restore();

          // Fire breath cone
          if (curProg > 0.35 && curProg < 0.85) {
            spawnParticles(3, 'fire', modelX + 130, modelY + 10);
          }

          ctx.restore();
          break;
        }

        case 'crown': {
          // --- Imperial Royal Crown ---
          ctx.save();
          ctx.shadowColor = '#fbbf24';
          ctx.shadowBlur = 32;

          const crownGrad = ctx.createLinearGradient(-75, -50, 75, 40);
          crownGrad.addColorStop(0, '#fef08a');
          crownGrad.addColorStop(0.5, '#eab308');
          crownGrad.addColorStop(1, '#ca8a04');
          ctx.fillStyle = crownGrad;

          ctx.beginPath();
          ctx.moveTo(-65, 35);
          ctx.lineTo(-75, -20);
          ctx.lineTo(-40, 5);
          ctx.lineTo(0, -45); // Central peak
          ctx.lineTo(40, 5);
          ctx.lineTo(75, -20);
          ctx.lineTo(65, 35);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Crown jewels (rubies, sapphires, emeralds)
          [-40, 0, 40].forEach((jx, idx) => {
            ctx.fillStyle = idx === 1 ? '#ef4444' : '#38bdf8';
            ctx.beginPath();
            ctx.arc(jx, 20, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          });

          // Orbiting Diamond Shimmer
          const orbAngle = elapsed * 0.003;
          ctx.fillStyle = '#fff';
          ctx.shadowBlur = 15;
          ctx.shadowColor = '#fff';
          for (let oi = 0; oi < 4; oi++) {
            const oa = orbAngle + (oi * Math.PI) / 2;
            const ox = Math.cos(oa) * 90;
            const oy = Math.sin(oa) * 25;
            ctx.beginPath();
            ctx.arc(ox, oy, 4, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
          break;
        }

        case 'rose': {
          // --- Enchanted Crystal Rose ---
          ctx.save();
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 30;

          // Glowing stem
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(0, 30);
          ctx.quadraticCurveTo(-15, 65, 0, 100);
          ctx.stroke();

          // Petal Layers
          for (let pLayer = 4; pLayer >= 1; pLayer--) {
            const layerRadius = pLayer * 16;
            const pulse = Math.sin(elapsed * 0.004 + pLayer) * 3;
            ctx.fillStyle =
              pLayer % 2 === 0
                ? 'rgba(244, 63, 94, 0.85)'
                : 'rgba(251, 113, 133, 0.9)';
            ctx.beginPath();
            ctx.arc(0, 0, layerRadius + pulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffe4e6';
            ctx.lineWidth = 2;
            ctx.stroke();
          }

          // Crystal Core
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(0, 0, 8, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
          break;
        }

        case 'rocket': {
          // --- Target Reference: Cosmic Rocket with Launchpad Stage on Clouds & Hearts ---
          ctx.save();

          // 1. Launchpad Stage with Multi-Ring Neon Emitters
          ctx.save();
          ctx.translate(0, 100);
          ctx.scale(1, 0.35);

          // Outer glowing cloud base
          ctx.fillStyle = 'rgba(76, 29, 149, 0.5)';
          ctx.beginPath();
          ctx.arc(0, 0, 160, 0, Math.PI * 2);
          ctx.fill();

          // Golden Circular Neon Stage Rings
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 6;
          ctx.shadowColor = '#fbbf24';
          ctx.shadowBlur = 25;
          ctx.beginPath();
          ctx.arc(0, 0, 110, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, 80, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = 'rgba(245, 158, 11, 0.4)';
          ctx.beginPath();
          ctx.arc(0, 0, 50, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 2. Angled Rocket Body (3D Sleek Red/White Spacecraft)
          ctx.save();
          ctx.rotate(-0.32); // Launch angle matching target design
          ctx.shadowColor = '#f97316';
          ctx.shadowBlur = 32;

          // Exhaust Plume (Flames + Smoke + Golden Sparkles)
          const flameHeight = 85 + Math.random() * 35;
          const flameGrad = ctx.createLinearGradient(0, 50, 0, 50 + flameHeight);
          flameGrad.addColorStop(0, '#fef08a');
          flameGrad.addColorStop(0.3, '#f97316');
          flameGrad.addColorStop(0.7, '#ef4444');
          flameGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = flameGrad;
          ctx.beginPath();
          ctx.moveTo(-20, 50);
          ctx.lineTo(0, 50 + flameHeight);
          ctx.lineTo(20, 50);
          ctx.closePath();
          ctx.fill();

          // Rocket Body
          const rGrad = ctx.createLinearGradient(-28, 0, 28, 0);
          rGrad.addColorStop(0, '#ffffff');
          rGrad.addColorStop(0.4, '#f1f5f9');
          rGrad.addColorStop(1, '#94a3b8');
          ctx.fillStyle = rGrad;
          ctx.beginPath();
          ctx.moveTo(0, -100); // Nosecone
          ctx.lineTo(28, -35);
          ctx.lineTo(28, 50);
          ctx.lineTo(-28, 50);
          ctx.lineTo(-28, -35);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Crimson Nosecone
          ctx.fillStyle = '#e11d48';
          ctx.beginPath();
          ctx.moveTo(0, -100);
          ctx.lineTo(18, -60);
          ctx.lineTo(-18, -60);
          ctx.closePath();
          ctx.fill();

          // Wings & Stabilizers
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.moveTo(-28, 20);
          ctx.lineTo(-58, 52);
          ctx.lineTo(-28, 48);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(28, 20);
          ctx.lineTo(58, 52);
          ctx.lineTo(28, 48);
          ctx.closePath();
          ctx.fill();

          // Porthole Window
          ctx.fillStyle = '#0284c7';
          ctx.beginPath();
          ctx.arc(0, -22, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-3, -25, 3.5, 0, Math.PI * 2);
          ctx.fill();

          // Floating Hearts trailing the launch
          [-30, 40, -50, 48].forEach((hx, idx) => {
            const hy = 70 + idx * 28 + Math.sin(elapsed * 0.005 + idx) * 8;
            ctx.font = '18px sans-serif';
            ctx.fillText('💖', hx, hy);
          });

          ctx.restore();
          ctx.restore();
          break;
        }

        case 'heart': {
          // --- 3D Glowing Crystal Heart ---
          ctx.save();
          ctx.shadowColor = '#ec4899';
          ctx.shadowBlur = 35;

          const heartPulse = 1 + Math.sin(elapsed * 0.008) * 0.08;
          ctx.scale(heartPulse, heartPulse);

          // Romantic Aurora Background Glow
          const auraGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, 130);
          auraGrad.addColorStop(0, 'rgba(244, 63, 94, 0.4)');
          auraGrad.addColorStop(0.5, 'rgba(236, 72, 153, 0.2)');
          auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = auraGrad;
          ctx.beginPath();
          ctx.arc(0, 0, 130, 0, Math.PI * 2);
          ctx.fill();

          // 3D Crystal Heart
          const hGrad = ctx.createRadialGradient(-20, -20, 10, 0, 0, 80);
          hGrad.addColorStop(0, '#fdf2f8');
          hGrad.addColorStop(0.3, '#f472b6');
          hGrad.addColorStop(0.7, '#db2777');
          hGrad.addColorStop(1, '#831843');
          ctx.fillStyle = hGrad;

          ctx.beginPath();
          ctx.moveTo(0, 60);
          ctx.bezierCurveTo(-60, 20, -70, -40, -30, -50);
          ctx.bezierCurveTo(-10, -55, 0, -30, 0, -30);
          ctx.bezierCurveTo(0, -30, 10, -55, 30, -50);
          ctx.bezierCurveTo(70, -40, 60, 20, 0, 60);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#fbcfe8';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Specular highlights
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(-30, -25, 18, Math.PI * 0.9, Math.PI * 1.5);
          ctx.stroke();

          // Orbiting Mini Floating Hearts
          for (let hi = 0; hi < 6; hi++) {
            const hAng = elapsed * 0.003 + (hi * Math.PI) / 3;
            const hDist = 85 + Math.sin(elapsed * 0.004 + hi) * 15;
            const hx = Math.cos(hAng) * hDist;
            const hy = Math.sin(hAng) * (hDist * 0.5);
            ctx.font = '16px sans-serif';
            ctx.fillText('💗', hx - 8, hy + 8);
          }

          ctx.restore();
          break;
        }

        case 'castle': {
          // --- Fairytale Enchanted Palace ---
          ctx.save();
          ctx.shadowColor = '#c084fc';
          ctx.shadowBlur = 38;

          // Mystical Cloud Foundation
          ctx.fillStyle = 'rgba(147, 51, 234, 0.4)';
          ctx.beginPath();
          ctx.ellipse(0, 90, 140, 35, 0, 0, Math.PI * 2);
          ctx.fill();

          // Castle Grand Walls
          const cGrad = ctx.createLinearGradient(-80, -80, 80, 80);
          cGrad.addColorStop(0, '#fbcfe8');
          cGrad.addColorStop(0.35, '#c084fc');
          cGrad.addColorStop(0.7, '#6366f1');
          cGrad.addColorStop(1, '#1e1b4b');
          ctx.fillStyle = cGrad;

          ctx.fillRect(-65, 0, 130, 80);
          ctx.strokeStyle = '#fdf4ff';
          ctx.lineWidth = 2;
          ctx.strokeRect(-65, 0, 130, 80);

          // Center Grand Tower
          ctx.fillRect(-28, -50, 56, 70);
          ctx.strokeRect(-28, -50, 56, 70);
          // Center Spire
          ctx.fillStyle = '#ec4899';
          ctx.beginPath();
          ctx.moveTo(0, -110);
          ctx.lineTo(-32, -50);
          ctx.lineTo(32, -50);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#fef08a';
          ctx.stroke();

          // Side Towers
          [-65, 45].forEach((tx) => {
            ctx.fillStyle = cGrad;
            ctx.fillRect(tx, -30, 20, 60);
            ctx.strokeRect(tx, -30, 20, 60);
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.moveTo(tx + 10, -75);
            ctx.lineTo(tx - 4, -30);
            ctx.lineTo(tx + 24, -30);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#fef08a';
            ctx.stroke();
          });

          // Arched Gate & Stained Glass Window
          ctx.fillStyle = '#0f051d';
          ctx.beginPath();
          ctx.arc(0, 80, 22, Math.PI, 0);
          ctx.fill();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Golden Crown on Palace Spire
          ctx.font = '22px sans-serif';
          ctx.fillText('👑', -11, -115);

          // Fireworks Starbursts
          for (let fwi = 0; fwi < 4; fwi++) {
            const fwAng = elapsed * 0.004 + fwi * 1.5;
            const fwx = Math.cos(fwAng) * 95;
            const fwy = -70 + Math.sin(fwAng) * 35;
            ctx.font = '16px sans-serif';
            ctx.fillText('✨', fwx - 8, fwy);
          }

          ctx.restore();
          break;
        }

        case 'galaxy': {
          // --- Cosmic Purple Spiral Galaxy ---
          ctx.save();
          ctx.shadowColor = '#a855f7';
          ctx.shadowBlur = 40;

          const galRot = elapsed * 0.0015;
          ctx.rotate(galRot);

          // Deep Celestial Halo
          const gHalo = ctx.createRadialGradient(0, 0, 10, 0, 0, 140);
          gHalo.addColorStop(0, '#ffffff');
          gHalo.addColorStop(0.2, '#c084fc');
          gHalo.addColorStop(0.5, '#7c3aed');
          gHalo.addColorStop(0.8, '#3b0764');
          gHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = gHalo;
          ctx.beginPath();
          ctx.arc(0, 0, 140, 0, Math.PI * 2);
          ctx.fill();

          // 3 Luminous Spiral Arms
          for (let arm = 0; arm < 3; arm++) {
            const baseAngle = (arm * Math.PI * 2) / 3;
            ctx.beginPath();
            for (let d = 10; d < 120; d += 4) {
              const a = baseAngle + d * 0.045;
              const gx = Math.cos(a) * d;
              const gy = Math.sin(a) * (d * 0.65);
              if (d === 10) ctx.moveTo(gx, gy);
              else ctx.lineTo(gx, gy);
            }
            ctx.strokeStyle = arm === 0 ? '#38bdf8' : arm === 1 ? '#f472b6' : '#e9d5ff';
            ctx.lineWidth = 5;
            ctx.stroke();
          }

          // Blazing Supernova Core
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 3;
          ctx.stroke();

          // Orbiting Stardust Stars
          for (let si = 0; si < 8; si++) {
            const sa = -galRot * 2 + (si * Math.PI) / 4;
            const sx = Math.cos(sa) * 90;
            const sy = Math.sin(sa) * 60;
            ctx.fillStyle = si % 2 === 0 ? '#fef08a' : '#38bdf8';
            ctx.beginPath();
            ctx.arc(sx, sy, 3, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
          break;
        }

        case 'universe': {
          // --- Monumental Cosmic Planet & Solar System ---
          ctx.save();
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 45;

          const uniTilt = -0.38;
          ctx.rotate(uniTilt);

          // Deep Space Nebula Backdrop
          const uniGrad = ctx.createRadialGradient(0, 0, 15, 0, 0, 160);
          uniGrad.addColorStop(0, '#fdf4ff');
          uniGrad.addColorStop(0.25, '#38bdf8');
          uniGrad.addColorStop(0.55, '#4338ca');
          uniGrad.addColorStop(0.85, '#1e1b4b');
          uniGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = uniGrad;
          ctx.beginPath();
          ctx.arc(0, 0, 160, 0, Math.PI * 2);
          ctx.fill();

          // Back half of planetary rings
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.7)';
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.ellipse(0, 0, 130, 38, 0, Math.PI, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(244, 114, 182, 0.8)';
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.ellipse(0, 0, 110, 30, 0, Math.PI, Math.PI * 2);
          ctx.stroke();

          // Main Planet Sphere
          const pSphere = ctx.createLinearGradient(-60, -60, 60, 60);
          pSphere.addColorStop(0, '#38bdf8');
          pSphere.addColorStop(0.4, '#6366f1');
          pSphere.addColorStop(0.8, '#312e81');
          pSphere.addColorStop(1, '#0f172a');
          ctx.fillStyle = pSphere;
          ctx.beginPath();
          ctx.arc(0, 0, 52, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#a5b4fc';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Atmosphere Band Lines
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.6)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.ellipse(0, -10, 48, 12, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.ellipse(0, 14, 48, 12, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Front half of planetary rings
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.ellipse(0, 0, 130, 38, 0, 0, Math.PI);
          ctx.stroke();

          ctx.strokeStyle = '#f472b6';
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.ellipse(0, 0, 110, 30, 0, 0, Math.PI);
          ctx.stroke();

          // Orbiting Moons
          const moonAngle = elapsed * 0.003;
          const mx = Math.cos(moonAngle) * 115;
          const my = Math.sin(moonAngle) * 55;
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(mx, my, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ca8a04';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.restore();
          break;
        }

        case 'super_car':

        case 'diamond': {
          // --- Multi-Faceted 3D Celestial Diamond ---
          ctx.save();
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 35;

          const diaAngle = elapsed * 0.002;
          ctx.rotate(diaAngle);

          // Diamond Polygons
          const diamondGrad = ctx.createLinearGradient(-60, -60, 60, 60);
          diamondGrad.addColorStop(0, '#e0f2fe');
          diamondGrad.addColorStop(0.5, '#38bdf8');
          diamondGrad.addColorStop(1, '#0284c7');
          ctx.fillStyle = diamondGrad;

          ctx.beginPath();
          ctx.moveTo(0, -60);
          ctx.lineTo(55, -15);
          ctx.lineTo(0, 60);
          ctx.lineTo(-55, -15);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Inner Specular Facets
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.beginPath();
          ctx.moveTo(0, -60);
          ctx.lineTo(25, -15);
          ctx.lineTo(0, 60);
          ctx.closePath();
          ctx.fill();

          ctx.restore();
          break;
        }

        case 'lion': {
          // --- Golden Royal Lion ---
          ctx.save();
          ctx.shadowColor = '#f59e0b';
          ctx.shadowBlur = 35;

          // Mane Radial Flares
          const maneCount = 12;
          ctx.fillStyle = '#f59e0b';
          for (let mi = 0; mi < maneCount; mi++) {
            const ma = (mi * Math.PI * 2) / maneCount + elapsed * 0.002;
            const mx = Math.cos(ma) * 58;
            const my = Math.sin(ma) * 58;
            ctx.beginPath();
            ctx.arc(mx, my, 20, 0, Math.PI * 2);
            ctx.fill();
          }

          // Lion Face
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(0, 0, 42, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#b45309';
          ctx.lineWidth = 3;
          ctx.stroke();

          // Eyes & Snout
          ctx.fillStyle = '#b45309';
          ctx.beginPath();
          ctx.arc(-14, -8, 5, 0, Math.PI * 2);
          ctx.arc(14, -8, 5, 0, Math.PI * 2);
          ctx.fill();

          // Royal Crown on Lion
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.moveTo(-20, -36);
          ctx.lineTo(-25, -55);
          ctx.lineTo(0, -65);
          ctx.lineTo(25, -55);
          ctx.lineTo(20, -36);
          ctx.closePath();
          ctx.fill();

          ctx.restore();
          break;
        }

        case 'fireworks': {
          // --- Grand Fireworks Display Burst ---
          ctx.save();
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 30;

          // Multi-layer bursting fireworks stars
          const starRays = 16;
          for (let fi = 0; fi < starRays; fi++) {
            const fa = (fi * Math.PI * 2) / starRays;
            const fDist = 30 + Math.sin(elapsed * 0.006 + fi) * 45;
            const fx = Math.cos(fa) * fDist;
            const fy = Math.sin(fa) * fDist;

            ctx.fillStyle = fi % 2 === 0 ? '#38bdf8' : '#fbbf24';
            ctx.beginPath();
            ctx.arc(fx, fy, 6, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(fx, fy);
            ctx.stroke();
          }
          ctx.restore();
          break;
        }

        case 'custom':
        default: {
          // --- Cosmic Miracle Core ---
          ctx.save();
          ctx.shadowColor = '#a855f7';
          ctx.shadowBlur = 32;

          ctx.fillStyle = '#a855f7';
          ctx.beginPath();
          ctx.arc(0, 0, 45, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.ellipse(0, 0, 80, 24, elapsed * 0.002, 0, Math.PI * 2);
          ctx.stroke();

          ctx.restore();
          break;
        }
      }

      ctx.restore(); // Restore model transform

      // 6. Update and Draw 3D Particle Physics System
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life++;
        p.x += p.vx;
        p.y += p.vy;
        p.z += p.vz;
        p.rotation += p.vRot;
        p.alpha = Math.max(0, 1 - p.life / p.maxLife);

        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }

        // Draw particle with 3D depth scale
        const pDepthScale = Math.max(0.2, (p.z + 100) / 100);
        const pRenderSize = p.size * pDepthScale;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(0, 0, pRenderSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 7. Impact Shockwave Rings (Stage 4)
      if (curStage === 'impact') {
        const impactProg = Math.max(0, Math.min(1, (curProg - 0.7) / 0.15));
        const impactY = preset === 'helicopter' ? height - 145 : centerY;
        const shockRadius = impactProg * (Math.max(width, height) * 0.65);
        const shockAlpha = Math.max(0, 1 - impactProg);

        ctx.save();
        if (preset === 'helicopter') {
          // ========================================================
          // LUXURY CHATZO IMPACT VFX AROUND RECEIVER
          // Concentric 24K Gold, Neon Magenta & Royal Purple Shockwaves
          // Erupting Diamond Shards, Crowns and Volumetric Flares
          // ========================================================
          // 1. Expanding 24K Gold Shockwave
          ctx.strokeStyle = `rgba(255, 215, 0, ${shockAlpha * 0.95})`;
          ctx.lineWidth = 10 * (1 - impactProg);
          ctx.shadowColor = '#ffd700';
          ctx.shadowBlur = 32;
          ctx.beginPath();
          ctx.arc(centerX, impactY, shockRadius, 0, Math.PI * 2);
          ctx.stroke();

          // 2. Glowing Neon Magenta Shockwave
          ctx.strokeStyle = `rgba(255, 0, 127, ${shockAlpha * 0.85})`;
          ctx.lineWidth = 6 * (1 - impactProg);
          ctx.shadowColor = '#ff007f';
          ctx.shadowBlur = 25;
          ctx.beginPath();
          ctx.arc(centerX, impactY, shockRadius * 0.8, 0, Math.PI * 2);
          ctx.stroke();

          // 3. Royal Purple Energy Shockwave
          ctx.strokeStyle = `rgba(168, 85, 247, ${shockAlpha * 0.75})`;
          ctx.lineWidth = 4 * (1 - impactProg);
          ctx.shadowColor = '#a855f7';
          ctx.shadowBlur = 20;
          ctx.beginPath();
          ctx.arc(centerX, impactY, shockRadius * 0.6, 0, Math.PI * 2);
          ctx.stroke();

          // 4. Bursting Diamond & Royal Crown VFX Eruption
          const burstItems = 12;
          ctx.shadowBlur = 15;
          for (let bi = 0; bi < burstItems; bi++) {
            const bAngle = (bi * Math.PI * 2) / burstItems + elapsed * 0.003;
            const bDist = shockRadius * 0.72;
            const bx = centerX + Math.cos(bAngle) * bDist;
            const by = impactY + Math.sin(bAngle) * bDist;

            ctx.font = `${Math.floor(22 * (1 - impactProg * 0.4))}px sans-serif`;
            ctx.fillStyle = bi % 2 === 0 ? '#ffd700' : '#ffffff';
            ctx.shadowColor = bi % 2 === 0 ? '#ffd700' : '#e0f2fe';
            ctx.fillText(bi % 2 === 0 ? '👑' : '💎', bx - 10, by + 10);
          }
        } else {
          ctx.strokeStyle = `rgba(255, 255, 255, ${shockAlpha * 0.9})`;
          ctx.lineWidth = 8 * (1 - impactProg);
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 25;
          ctx.beginPath();
          ctx.arc(centerX, centerY, shockRadius, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(244, 63, 94, ${shockAlpha * 0.7})`;
          ctx.lineWidth = 4 * (1 - impactProg);
          ctx.beginPath();
          ctx.arc(centerX, centerY, shockRadius * 0.75, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 8. AAA Anamorphic 2.39:1 Cinematic Letterbox Bars
      if (preset === 'helicopter') {
        const barHeight = Math.max(28, height * 0.075);
        const barEase = Math.min(1, curProg / 0.12) * (curProg > 0.92 ? Math.max(0, (1 - curProg) / 0.08) : 1);
        if (barEase > 0.01) {
          const curBarH = barHeight * barEase;
          ctx.save();
          ctx.fillStyle = '#05010a';
          ctx.fillRect(0, 0, width, curBarH);
          ctx.fillRect(0, height - curBarH, width, curBarH);

          // Glowing gold & neon pink accent rim line
          ctx.fillStyle = 'rgba(255, 215, 0, 0.45)';
          ctx.fillRect(0, curBarH - 1.5, width, 1.5);
          ctx.fillStyle = 'rgba(255, 0, 127, 0.45)';
          ctx.fillRect(0, height - curBarH, width, 1.5);
          ctx.restore();
        }
      }

      ctx.restore(); // Restore shake offset

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [event]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none z-10" />;
};
