/**
 * AI Prompt-Based Image to Video Animation Engine
 * 
 * Takes an image and a user prompt (e.g. "dragon breathing fire", "supercar drifting with neon smoke",
 * "diamond shining with sparkles", "royal crown with golden rays"), analyzes the prompt semantics,
 * and dynamically renders/encodes a customized cinematic looping video gift!
 */

export interface PromptAnimationConfig {
  prompt: string;
  theme:
    | 'fire'
    | 'cyber'
    | 'cosmic'
    | 'luxury_gold'
    | 'diamond'
    | 'romantic'
    | 'rocket'
    | 'thunder'
    | 'fireworks'
    | 'water'
    | 'lion'
    | 'money'
    | 'magic'
    | 'snow'
    | 'dark'
    | 'music'
    | 'wings'
    | 'custom';
  themeName: string;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  particleType:
    | 'flames'
    | 'lightning'
    | 'hearts'
    | 'stars'
    | 'diamonds'
    | 'petals'
    | 'sparkles'
    | 'smoke'
    | 'bubbles'
    | 'shockwave'
    | 'coins'
    | 'snowflakes'
    | 'runes'
    | 'notes'
    | 'feathers';
  particleCount: number;
  motionStyle: 'pulse' | 'drift' | 'zoom_shake' | 'orbital' | 'rocket_launch' | 'swirl' | 'shockwave' | 'levitate' | 'surge';
  hasLightning: boolean;
  hasSmoke: boolean;
  hasShockwave: boolean;
  hasLensFlares: boolean;
  hasRays?: boolean;
  speed: number;
  intensity: number;
}

/**
 * Intelligent prompt parser that extracts visual theme, colors, particles & motion dynamics
 */
export function parsePromptToAnimationConfig(
  rawPrompt: string,
  overrides?: { speed?: number; intensity?: number }
): PromptAnimationConfig {
  const p = (rawPrompt || '').toLowerCase().trim();
  const speed = overrides?.speed ?? 1.0;
  const intensity = overrides?.intensity ?? 1.0;

  // 1. Fire / Dragon / Flames
  if (
    p.includes('fire') ||
    p.includes('flame') ||
    p.includes('dragon') ||
    p.includes('aag') ||
    p.includes('shole') ||
    p.includes('burn') ||
    p.includes('blaze') ||
    p.includes('inferno') ||
    p.includes('lava')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'fire',
      themeName: '🔥 Dragon Fire & Fiery Aura',
      primaryColor: '#f97316',
      secondaryColor: '#ef4444',
      glowColor: 'rgba(249, 115, 22, 0.5)',
      particleType: 'flames',
      particleCount: Math.floor(32 * intensity),
      motionStyle: 'zoom_shake',
      hasLightning: false,
      hasSmoke: true,
      hasShockwave: true,
      hasLensFlares: false,
      speed,
      intensity,
    };
  }

  // 2. Car / Drift / Racing / Cyber Supercar
  if (
    p.includes('car') ||
    p.includes('supercar') ||
    p.includes('drift') ||
    p.includes('race') ||
    p.includes('speed') ||
    p.includes('drive') ||
    p.includes('chariot') ||
    p.includes('asphalt') ||
    p.includes('turbo') ||
    p.includes('engine')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'cyber',
      themeName: '🏎️ Cyber Supercar Neon Drift',
      primaryColor: '#06b6d4',
      secondaryColor: '#a855f7',
      glowColor: 'rgba(6, 182, 212, 0.55)',
      particleType: 'smoke',
      particleCount: Math.floor(30 * intensity),
      motionStyle: 'drift',
      hasLightning: true,
      hasSmoke: true,
      hasShockwave: true,
      hasLensFlares: true,
      speed: speed * 1.2,
      intensity,
    };
  }

  // 3. Rocket / Space / Interstellar
  if (
    p.includes('rocket') ||
    p.includes('space') ||
    p.includes('launch') ||
    p.includes('meteor') ||
    p.includes('interstellar') ||
    p.includes('blastoff')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'rocket',
      themeName: '🚀 Cosmic Rocket Blastoff & Trails',
      primaryColor: '#ef4444',
      secondaryColor: '#f59e0b',
      glowColor: 'rgba(239, 68, 68, 0.5)',
      particleType: 'stars',
      particleCount: Math.floor(35 * intensity),
      motionStyle: 'rocket_launch',
      hasLightning: false,
      hasSmoke: true,
      hasShockwave: true,
      hasLensFlares: true,
      speed: speed * 1.1,
      intensity,
    };
  }

  // 4. Diamond / Crystal / Gems / Shine
  if (
    p.includes('diamond') ||
    p.includes('crystal') ||
    p.includes('shine') ||
    p.includes('sparkle') ||
    p.includes('chamak') ||
    p.includes('gem') ||
    p.includes('ring') ||
    p.includes('glare') ||
    p.includes('glitter')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'diamond',
      themeName: '💎 Diamond Crystal Flare & Shimmer',
      primaryColor: '#38bdf8',
      secondaryColor: '#e0f2fe',
      glowColor: 'rgba(56, 189, 248, 0.5)',
      particleType: 'diamonds',
      particleCount: Math.floor(28 * intensity),
      motionStyle: 'pulse',
      hasLightning: false,
      hasSmoke: false,
      hasShockwave: false,
      hasLensFlares: true,
      speed,
      intensity,
    };
  }

  // 5. Crown / Royal / Gold / King
  if (
    p.includes('crown') ||
    p.includes('royal') ||
    p.includes('king') ||
    p.includes('queen') ||
    p.includes('taj') ||
    p.includes('shahi') ||
    p.includes('gold') ||
    p.includes('golden') ||
    p.includes('sovereign') ||
    p.includes('imperial')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'luxury_gold',
      themeName: '👑 Royal Golden Rays & Halo',
      primaryColor: '#f59e0b',
      secondaryColor: '#fef08a',
      glowColor: 'rgba(245, 158, 11, 0.55)',
      particleType: 'stars',
      particleCount: Math.floor(30 * intensity),
      motionStyle: 'orbital',
      hasLightning: false,
      hasSmoke: false,
      hasShockwave: true,
      hasLensFlares: true,
      speed,
      intensity,
    };
  }

  // 6. Heart / Love / Romantic / Rose
  if (
    p.includes('heart') ||
    p.includes('love') ||
    p.includes('pyar') ||
    p.includes('dil') ||
    p.includes('rose') ||
    p.includes('flower') ||
    p.includes('petal') ||
    p.includes('romantic') ||
    p.includes('valentine') ||
    p.includes('kiss')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'romantic',
      themeName: '💖 Romantic Love Vortex & Petals',
      primaryColor: '#ec4899',
      secondaryColor: '#f43f5e',
      glowColor: 'rgba(236, 72, 153, 0.5)',
      particleType: p.includes('rose') || p.includes('petal') ? 'petals' : 'hearts',
      particleCount: Math.floor(32 * intensity),
      motionStyle: 'swirl',
      hasLightning: false,
      hasSmoke: false,
      hasShockwave: false,
      hasLensFlares: true,
      speed,
      intensity,
    };
  }

  // 7. Lightning / Electric / Thunder / Neon
  if (
    p.includes('lightning') ||
    p.includes('thunder') ||
    p.includes('bijli') ||
    p.includes('electric') ||
    p.includes('neon') ||
    p.includes('cyber') ||
    p.includes('storm') ||
    p.includes('glitch')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'thunder',
      themeName: '⚡ Cyber Electric Thunder & Lightning',
      primaryColor: '#22d3ee',
      secondaryColor: '#a855f7',
      glowColor: 'rgba(34, 211, 238, 0.6)',
      particleType: 'lightning',
      particleCount: Math.floor(25 * intensity),
      motionStyle: 'zoom_shake',
      hasLightning: true,
      hasSmoke: false,
      hasShockwave: true,
      hasLensFlares: true,
      speed: speed * 1.25,
      intensity,
    };
  }

  // 8. Fireworks / Party / Celebration
  if (
    p.includes('firework') ||
    p.includes('aatishbaazi') ||
    p.includes('blast') ||
    p.includes('celebrat') ||
    p.includes('party') ||
    p.includes('confetti') ||
    p.includes('pop')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'fireworks',
      themeName: '🎆 Grand Fireworks Celebration Blast',
      primaryColor: '#f43f5e',
      secondaryColor: '#fbbf24',
      glowColor: 'rgba(244, 63, 94, 0.55)',
      particleType: 'sparkles',
      particleCount: Math.floor(40 * intensity),
      motionStyle: 'shockwave',
      hasLightning: false,
      hasSmoke: true,
      hasShockwave: true,
      hasLensFlares: true,
      speed: speed * 1.15,
      intensity,
    };
  }

  // 9. Lion / Beast / Roar
  if (p.includes('lion') || p.includes('sher') || p.includes('roar') || p.includes('beast')) {
    return {
      prompt: rawPrompt,
      theme: 'lion',
      themeName: '🦁 Golden Lion Roar & Shockwave',
      primaryColor: '#f59e0b',
      secondaryColor: '#d97706',
      glowColor: 'rgba(245, 158, 11, 0.55)',
      particleType: 'shockwave',
      particleCount: Math.floor(25 * intensity),
      motionStyle: 'shockwave',
      hasLightning: false,
      hasSmoke: true,
      hasShockwave: true,
      hasLensFlares: true,
      speed,
      intensity,
    };
  }

  // 10. Water / Ocean / Ripple / Splash
  if (
    p.includes('water') ||
    p.includes('ocean') ||
    p.includes('wave') ||
    p.includes('splash') ||
    p.includes('sea') ||
    p.includes('aqua') ||
    p.includes('samundar') ||
    p.includes('rain')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'water',
      themeName: '🌊 Ocean Wave Ripple & Aqua Glow',
      primaryColor: '#0ea5e9',
      secondaryColor: '#38bdf8',
      glowColor: 'rgba(14, 165, 233, 0.5)',
      particleType: 'bubbles',
      particleCount: Math.floor(26 * intensity),
      motionStyle: 'drift',
      hasLightning: false,
      hasSmoke: false,
      hasShockwave: true,
      hasLensFlares: false,
      speed: speed * 0.9,
      intensity,
    };
  }

  // 11. Money / Cash / Coins / Wealth
  if (
    p.includes('money') ||
    p.includes('cash') ||
    p.includes('coin') ||
    p.includes('paisa') ||
    p.includes('dollar') ||
    p.includes('daulat') ||
    p.includes('rich') ||
    p.includes('wealth')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'money',
      themeName: '💰 Golden Coin Shower & Wealth Rain',
      primaryColor: '#eab308',
      secondaryColor: '#facc15',
      glowColor: 'rgba(234, 179, 8, 0.6)',
      particleType: 'coins',
      particleCount: Math.floor(34 * intensity),
      motionStyle: 'levitate',
      hasLightning: false,
      hasSmoke: false,
      hasShockwave: true,
      hasLensFlares: true,
      hasRays: true,
      speed: speed * 1.05,
      intensity,
    };
  }

  // 12. Magic / Arcane / Portal / Fantasy
  if (
    p.includes('magic') ||
    p.includes('jaadu') ||
    p.includes('portal') ||
    p.includes('spell') ||
    p.includes('wizard') ||
    p.includes('mystic') ||
    p.includes('arcane') ||
    p.includes('rune')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'magic',
      themeName: '🔮 Arcane Magic Portal & Mystic Runes',
      primaryColor: '#c084fc',
      secondaryColor: '#818cf8',
      glowColor: 'rgba(192, 132, 252, 0.55)',
      particleType: 'runes',
      particleCount: Math.floor(30 * intensity),
      motionStyle: 'orbital',
      hasLightning: true,
      hasSmoke: true,
      hasShockwave: true,
      hasLensFlares: true,
      speed,
      intensity,
    };
  }

  // 13. Snow / Ice / Winter / Frozen
  if (
    p.includes('snow') ||
    p.includes('ice') ||
    p.includes('baraf') ||
    p.includes('winter') ||
    p.includes('frost') ||
    p.includes('frozen') ||
    p.includes('blizzard')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'snow',
      themeName: '❄️ Crystal Blizzard & Icy Snowflakes',
      primaryColor: '#7dd3fc',
      secondaryColor: '#e0f2fe',
      glowColor: 'rgba(125, 211, 252, 0.55)',
      particleType: 'snowflakes',
      particleCount: Math.floor(38 * intensity),
      motionStyle: 'drift',
      hasLightning: false,
      hasSmoke: false,
      hasShockwave: false,
      hasLensFlares: true,
      speed: speed * 0.95,
      intensity,
    };
  }

  // 14. Dark / Shadow / Ghost / Demon
  if (
    p.includes('dark') ||
    p.includes('shadow') ||
    p.includes('ghost') ||
    p.includes('demon') ||
    p.includes('skull') ||
    p.includes('andhera') ||
    p.includes('bhoot') ||
    p.includes('evil')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'dark',
      themeName: '🖤 Shadow Phantom & Dark Vortex',
      primaryColor: '#9333ea',
      secondaryColor: '#dc2626',
      glowColor: 'rgba(147, 51, 234, 0.6)',
      particleType: 'smoke',
      particleCount: Math.floor(32 * intensity),
      motionStyle: 'zoom_shake',
      hasLightning: true,
      hasSmoke: true,
      hasShockwave: true,
      hasLensFlares: false,
      speed: speed * 1.1,
      intensity,
    };
  }

  // 15. Music / Disco / DJ / Beat
  if (
    p.includes('music') ||
    p.includes('disco') ||
    p.includes('dj') ||
    p.includes('beat') ||
    p.includes('song') ||
    p.includes('gaana') ||
    p.includes('sound') ||
    p.includes('dance')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'music',
      themeName: '🎵 Disco Neon Beats & Soundwaves',
      primaryColor: '#f43f5e',
      secondaryColor: '#06b6d4',
      glowColor: 'rgba(244, 63, 94, 0.6)',
      particleType: 'notes',
      particleCount: Math.floor(28 * intensity),
      motionStyle: 'pulse',
      hasLightning: true,
      hasSmoke: false,
      hasShockwave: true,
      hasLensFlares: true,
      speed: speed * 1.2,
      intensity,
    };
  }

  // 16. Wings / Angel / Flying / Feathers
  if (
    p.includes('wing') ||
    p.includes('angel') ||
    p.includes('fly') ||
    p.includes('udna') ||
    p.includes('pankh') ||
    p.includes('feather') ||
    p.includes('bird') ||
    p.includes('eagle')
  ) {
    return {
      prompt: rawPrompt,
      theme: 'wings',
      themeName: '🪶 Celestial Wings & Feather Aura',
      primaryColor: '#fef08a',
      secondaryColor: '#ec4899',
      glowColor: 'rgba(254, 240, 138, 0.55)',
      particleType: 'feathers',
      particleCount: Math.floor(26 * intensity),
      motionStyle: 'swirl',
      hasLightning: false,
      hasSmoke: false,
      hasShockwave: true,
      hasLensFlares: true,
      hasRays: true,
      speed: speed * 0.95,
      intensity,
    };
  }

  // Default / Free-form Custom Prompt Analysis
  let primaryColor = '#a855f7';
  let secondaryColor = '#3b82f6';
  let glowColor = 'rgba(168, 85, 247, 0.5)';

  if (p.includes('green') || p.includes('emerald')) {
    primaryColor = '#10b981';
    secondaryColor = '#34d399';
    glowColor = 'rgba(16, 185, 129, 0.5)';
  } else if (p.includes('blue') || p.includes('ice') || p.includes('frost')) {
    primaryColor = '#3b82f6';
    secondaryColor = '#60a5fa';
    glowColor = 'rgba(59, 130, 246, 0.5)';
  } else if (p.includes('red') || p.includes('ruby')) {
    primaryColor = '#ef4444';
    secondaryColor = '#f87171';
    glowColor = 'rgba(239, 68, 68, 0.5)';
  } else if (p.includes('gold') || p.includes('yellow')) {
    primaryColor = '#eab308';
    secondaryColor = '#fef08a';
    glowColor = 'rgba(234, 179, 8, 0.5)';
  }

  return {
    prompt: rawPrompt || 'Cinematic Virtual Gift Animation',
    theme: 'custom',
    themeName: `✨ Prompt: "${rawPrompt.slice(0, 30)}${rawPrompt.length > 30 ? '...' : ''}"`,
    primaryColor,
    secondaryColor,
    glowColor,
    particleType: 'sparkles',
    particleCount: Math.floor(30 * intensity),
    motionStyle: 'pulse',
    hasLightning: p.includes('flash') || p.includes('electric'),
    hasSmoke: p.includes('smoke') || p.includes('cloud') || p.includes('fog'),
    hasShockwave: true,
    hasLensFlares: true,
    speed,
    intensity,
  };
}

/**
 * Renders a single frame of the prompt-driven animation onto a 2D canvas context
 */
export function renderPromptAnimationFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  config: PromptAnimationConfig,
  timeMs: number,
  width: number,
  height: number
): void {
  const t = (timeMs / 1000) * config.speed;
  const intensity = config.intensity;

  // Clear canvas
  ctx.clearRect(0, 0, width, height);

  const cx = width / 2;
  const cy = height / 2;

  // 1. Ambient Background Glow from parsed prompt colors
  const bgGlowRadius = Math.min(width, height) * 0.48;
  const bgGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, bgGlowRadius);
  bgGrad.addColorStop(0, config.glowColor);
  bgGrad.addColorStop(0.65, `${config.primaryColor}22`);
  bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Compute Dynamic Transformation based on motionStyle
  let scale = 1.0;
  let rotation = 0;
  let offsetX = 0;
  let offsetY = 0;

  switch (config.motionStyle) {
    case 'zoom_shake': {
      // Impact shake and pulse
      scale = 0.95 + Math.sin(t * 6) * 0.08 * intensity;
      const shakeAmt = Math.sin(t * 18) * 3 * intensity;
      offsetX = shakeAmt;
      offsetY = Math.cos(t * 14) * 2 * intensity;
      break;
    }
    case 'rocket_launch': {
      // Ascending launch surge
      const launchPhase = (t * 1.5) % 3;
      scale = 0.92 + Math.min(0.2, launchPhase * 0.1) * intensity;
      offsetY = -Math.abs(Math.sin(t * 4)) * 14 * intensity;
      break;
    }
    case 'drift': {
      // Horizontal drift with subtle tilt
      scale = 0.96 + Math.sin(t * 5) * 0.04 * intensity;
      offsetX = Math.sin(t * 3) * 12 * intensity;
      rotation = Math.sin(t * 3) * 0.05 * intensity;
      break;
    }
    case 'swirl': {
      // Floating romantic swirl
      scale = 0.94 + Math.sin(t * 4) * 0.07 * intensity;
      offsetY = Math.sin(t * 2.5) * 8 * intensity;
      rotation = Math.sin(t * 1.8) * 0.04;
      break;
    }
    case 'orbital': {
      // 3D majestic orbit
      scale = 0.95 + Math.sin(t * 3) * 0.06 * intensity;
      rotation = Math.sin(t * 1.2) * 0.06 * intensity;
      offsetY = Math.sin(t * 2) * 5;
      break;
    }
    case 'shockwave': {
      const burst = (t * 2.5) % 2;
      scale = 0.93 + (burst < 0.4 ? burst * 0.25 : 0.1 - (burst - 0.4) * 0.08) * intensity;
      break;
    }
    case 'levitate': {
      // Gentle mystical floating with tilt
      scale = 0.96 + Math.sin(t * 3) * 0.05 * intensity;
      offsetY = Math.sin(t * 2) * 10 * intensity;
      rotation = Math.sin(t * 1.5) * 0.03 * intensity;
      break;
    }
    case 'surge': {
      // Energetic rhythmic forward surge
      scale = 0.94 + Math.abs(Math.sin(t * 5)) * 0.12 * intensity;
      offsetY = -Math.sin(t * 4) * 6;
      break;
    }
    default: {
      // General pulse
      scale = 0.95 + Math.sin(t * 4) * 0.06 * intensity;
      offsetY = Math.sin(t * 2) * 4;
    }
  }

  // 2.5 Optional Majestic God Rays (Sunburst rays)
  if (config.hasRays) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.4);
    const numRays = 12;
    const rayLength = Math.max(width, height) * 0.7;
    for (let r = 0; r < numRays; r++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      const a1 = (r * Math.PI * 2) / numRays - 0.08;
      const a2 = (r * Math.PI * 2) / numRays + 0.08;
      ctx.lineTo(Math.cos(a1) * rayLength, Math.sin(a1) * rayLength);
      ctx.lineTo(Math.cos(a2) * rayLength, Math.sin(a2) * rayLength);
      ctx.closePath();
      ctx.fillStyle = r % 2 === 0 ? `${config.primaryColor}18` : `${config.secondaryColor}10`;
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. Render Background Themed Particles (Under image)
  renderPromptParticles(ctx, config, t, cx, cy, width, height, true);

  // 4. Procedural Lightning Arcs (if prompt has electric/lightning)
  if (config.hasLightning) {
    drawLightningArcs(ctx, config, t, cx, cy, width, height);
  }

  // 5. Draw Image with Dynamic Transformation & Shadow Glow
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.save();
    ctx.translate(cx + offsetX, cy + offsetY);
    ctx.rotate(rotation);
    ctx.scale(scale, scale);

    const maxDim = Math.min(width, height) * 0.55;
    const aspect = img.naturalWidth / img.naturalHeight;
    let drawW = maxDim;
    let drawH = maxDim;
    if (aspect > 1) {
      drawH = maxDim / aspect;
    } else {
      drawW = maxDim * aspect;
    }

    ctx.shadowBlur = 28 * intensity;
    ctx.shadowColor = config.primaryColor;

    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  } else {
    // Fallback icon
    ctx.save();
    ctx.translate(cx + offsetX, cy + offsetY);
    ctx.scale(scale, scale);
    ctx.font = `${Math.floor(width * 0.28)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎁', 0, 0);
    ctx.restore();
  }

  // 6. Render Foreground Themed Particles (Over image)
  renderPromptParticles(ctx, config, t, cx, cy, width, height, false);

  // 7. Rotating Lens Flares & Energy Rings
  renderPromptAuraRings(ctx, config, t, cx, cy, Math.min(width, height) * 0.32);
}

/**
 * Renders particles tailored to the prompt config
 */
function renderPromptParticles(
  ctx: CanvasRenderingContext2D,
  config: PromptAnimationConfig,
  t: number,
  cx: number,
  cy: number,
  width: number,
  height: number,
  isBackground: boolean
): void {
  ctx.save();

  const count = Math.floor((isBackground ? config.particleCount * 0.6 : config.particleCount) * 0.9);

  for (let i = 0; i < count; i++) {
    const seed = i * 137.5;
    const speedFactor = 0.5 + ((i % 5) / 5) * 0.8;
    const progress = (t * speedFactor + seed / 360) % 1.0;

    let px = cx;
    let py = cy;
    let size = 3 + (i % 5) * 2.5;
    let alpha = (1 - progress) * (isBackground ? 0.4 : 0.85);
    let color = i % 2 === 0 ? config.primaryColor : config.secondaryColor;

    switch (config.particleType) {
      case 'flames': {
        const angle = seed + progress * Math.PI * 2;
        const radius = 25 + progress * (width * 0.38);
        px = cx + Math.cos(angle) * radius;
        py = cy + Math.sin(angle) * (radius * 0.5) - progress * 95;
        color = i % 3 === 0 ? '#fbbf24' : i % 2 === 0 ? '#f97316' : '#ef4444';
        size = 4 + (1 - progress) * 8;
        break;
      }
      case 'smoke': {
        const angle = seed + t * 0.8;
        const radius = 20 + progress * (width * 0.42);
        px = cx + Math.cos(angle) * radius;
        py = cy + Math.sin(angle) * radius + progress * 20;
        color = i % 2 === 0 ? config.primaryColor : 'rgba(200, 200, 220, 0.7)';
        size = 6 + progress * 14;
        alpha *= 0.5;
        break;
      }
      case 'hearts': {
        const angle = seed + t * 2 + progress * 3;
        const radius = 20 + progress * (width * 0.42);
        px = cx + Math.cos(angle) * radius;
        py = cy + Math.sin(angle) * radius;
        color = i % 2 === 0 ? '#f472b6' : '#ec4899';
        size = 5 + (1 - progress) * 6;
        break;
      }
      case 'petals': {
        const angle = seed + t * 1.5;
        const radius = 30 + progress * (width * 0.45);
        px = cx + Math.cos(angle) * radius;
        py = cy + Math.sin(angle) * radius + progress * 40;
        color = i % 2 === 0 ? '#f43f5e' : '#fda4af';
        size = 6 + (1 - progress) * 6;
        break;
      }
      case 'diamonds': {
        const angle = seed;
        const radius = 30 + ((i * 23) % Math.floor(width * 0.38));
        px = cx + Math.cos(angle) * radius;
        py = cy + Math.sin(angle) * radius;
        const twinkle = Math.sin(t * 6 + i);
        alpha = Math.max(0, twinkle) * 0.95;
        color = i % 2 === 0 ? '#38bdf8' : '#ffffff';
        size = 4 + Math.max(0, twinkle) * 8;
        break;
      }
      case 'shockwave': {
        const radius = 20 + progress * (width * 0.45);
        const angle = (i * Math.PI * 2) / count;
        px = cx + Math.cos(angle) * radius;
        py = cy + Math.sin(angle) * radius;
        color = config.primaryColor;
        size = 3 + (1 - progress) * 5;
        break;
      }
      case 'bubbles': {
        const angle = seed;
        const radius = 20 + ((i * 19) % Math.floor(width * 0.35));
        px = cx + Math.cos(angle) * radius;
        py = cy + Math.sin(angle) * radius - progress * 60;
        color = '#38bdf8';
        size = 4 + (i % 4) * 3;
        alpha *= 0.7;
        break;
      }
      case 'coins': {
        const angle = seed + t * 1.2;
        const radius = 25 + progress * (width * 0.42);
        px = cx + Math.cos(angle) * radius;
        py = cy + Math.sin(angle) * (radius * 0.7) + progress * 50;
        color = '#facc15';
        size = 5 + (1 - progress) * 6;
        break;
      }
      case 'snowflakes': {
        const angle = seed;
        const radius = 15 + ((i * 31) % Math.floor(width * 0.42));
        px = cx + Math.cos(angle) * radius + Math.sin(t * 3 + i) * 12;
        py = cy - (width * 0.35) + progress * (height * 0.85);
        color = '#bae6fd';
        size = 3.5 + (i % 3) * 2;
        break;
      }
      case 'runes': {
        const angle = seed + t * 0.9;
        const radius = 35 + progress * (width * 0.38);
        px = cx + Math.cos(angle) * radius;
        py = cy + Math.sin(angle) * radius;
        color = i % 2 === 0 ? '#c084fc' : '#818cf8';
        size = 5 + (1 - progress) * 5;
        break;
      }
      case 'notes': {
        const angle = seed + t * 1.8;
        const radius = 30 + progress * (width * 0.4);
        px = cx + Math.cos(angle) * radius;
        py = cy + Math.sin(angle) * radius - progress * 40;
        color = i % 2 === 0 ? '#f43f5e' : '#38bdf8';
        size = 5 + (1 - progress) * 5;
        break;
      }
      case 'feathers': {
        const angle = seed + Math.sin(t * 2 + i) * 0.6;
        const radius = 25 + progress * (width * 0.42);
        px = cx + Math.cos(angle) * radius;
        py = cy + Math.sin(angle) * radius + progress * 30;
        color = i % 2 === 0 ? '#fef08a' : '#f472b6';
        size = 6 + (1 - progress) * 6;
        break;
      }
      default: {
        const angle = seed + t + progress * Math.PI * 2;
        const radius = 25 + progress * (width * 0.4);
        px = cx + Math.cos(angle) * radius;
        py = cy + Math.sin(angle) * radius;
        size = 3 + (1 - progress) * 5;
      }
    }

    if (alpha <= 0.05) continue;

    ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
    ctx.fillStyle = color;
    ctx.shadowBlur = 8;
    ctx.shadowColor = color;

    if (config.particleType === 'diamonds' && !isBackground) {
      drawStar4(ctx, px, py, size * 1.8, size * 0.4);
    } else if (config.particleType === 'hearts' && !isBackground && i % 3 === 0) {
      drawMiniHeart(ctx, px, py, size * 1.4);
    } else if (config.particleType === 'coins' && !isBackground) {
      ctx.beginPath();
      ctx.arc(px, py, size * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (config.particleType === 'notes' && !isBackground) {
      ctx.font = `${Math.floor(size * 2)}px sans-serif`;
      ctx.fillText(i % 2 === 0 ? '♪' : '♫', px, py);
    } else if (config.particleType === 'snowflakes' && !isBackground) {
      drawStar4(ctx, px, py, size * 1.5, size * 0.6);
    } else {
      ctx.beginPath();
      ctx.arc(px, py, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Procedural lightning bolts
 */
function drawLightningArcs(
  ctx: CanvasRenderingContext2D,
  config: PromptAnimationConfig,
  t: number,
  cx: number,
  cy: number,
  width: number,
  height: number
): void {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = config.primaryColor;
  ctx.shadowBlur = 10;
  ctx.shadowColor = config.primaryColor;

  const boltTrigger = Math.sin(t * 12);
  if (boltTrigger > 0.4) {
    const startAngle = (t * 5) % (Math.PI * 2);
    let lx = cx + Math.cos(startAngle) * 40;
    let ly = cy + Math.sin(startAngle) * 40;

    ctx.beginPath();
    ctx.moveTo(lx, ly);

    for (let step = 0; step < 5; step++) {
      lx += (Math.random() - 0.5) * 35 + Math.cos(startAngle) * 25;
      ly += (Math.random() - 0.5) * 35 + Math.sin(startAngle) * 25;
      ctx.lineTo(lx, ly);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Concentric energy and aura rings matching prompt
 */
function renderPromptAuraRings(
  ctx: CanvasRenderingContext2D,
  config: PromptAnimationConfig,
  t: number,
  cx: number,
  cy: number,
  baseRadius: number
): void {
  ctx.save();

  const ringRadius = baseRadius + Math.sin(t * 3.5) * 6;
  ctx.lineWidth = 2.5 * config.intensity;
  ctx.strokeStyle = config.primaryColor;
  ctx.shadowBlur = 14 * config.intensity;
  ctx.shadowColor = config.primaryColor;

  ctx.beginPath();
  ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Secondary dashed rotating outer accent ring
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = config.secondaryColor;
  ctx.setLineDash([8, 12]);
  ctx.beginPath();
  ctx.arc(cx, cy, ringRadius + 14, t * 1.5, t * 1.5 + Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawStar4(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 4;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawMiniHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number
): void {
  ctx.beginPath();
  const topCurveHeight = size * 0.3;
  ctx.moveTo(cx, cy + size * 0.3);
  ctx.bezierCurveTo(
    cx - size * 0.5,
    cy - topCurveHeight,
    cx - size,
    cy + topCurveHeight,
    cx,
    cy + size
  );
  ctx.bezierCurveTo(
    cx + size,
    cy + topCurveHeight,
    cx + size * 0.5,
    cy - topCurveHeight,
    cx,
    cy + size * 0.3
  );
  ctx.fill();
}

/**
 * Generate Video directly from Image and User's Text Prompt!
 */
export async function generateVideoFromPromptAndImage(
  imageSrc: string,
  userPrompt: string,
  options: {
    durationSec?: number;
    fps?: number;
    width?: number;
    height?: number;
    speed?: number;
    intensity?: number;
    onProgress?: (percent: number, statusText: string) => void;
  } = {}
): Promise<{ videoUrl: string; blob: Blob; mimeType: string; config: PromptAnimationConfig }> {
  const durationSec = options.durationSec ?? 3.0;
  const fps = options.fps ?? 30;
  const width = options.width ?? 480;
  const height = options.height ?? 480;
  const totalFrames = Math.floor(durationSec * fps);

  options.onProgress?.(5, 'Analyzing prompt visual dynamics & physics...');
  const config = parsePromptToAnimationConfig(userPrompt, {
    speed: options.speed,
    intensity: options.intensity,
  });

  options.onProgress?.(15, `Synthesizing ${config.themeName}...`);

  // Preload Image
  const img = await new Promise<HTMLImageElement>((resolve) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => resolve(i);
    i.onerror = () => resolve(i);
    i.src = imageSrc;
  });

  // Setup Offscreen Canvas
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Could not create Canvas 2D context');

  renderPromptAnimationFrame(ctx, img, config, 0, width, height);

  // Setup MediaRecorder
  let mimeType = 'video/webm;codecs=vp9';
  if (typeof MediaRecorder !== 'undefined') {
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) {
      mimeType = 'video/webm;codecs=vp9';
    } else if (MediaRecorder.isTypeSupported('video/webm')) {
      mimeType = 'video/webm';
    } else if (MediaRecorder.isTypeSupported('video/mp4')) {
      mimeType = 'video/mp4';
    }
  }

  const hasCaptureStream = typeof (canvas as any).captureStream === 'function';
  const hasMediaRecorder = typeof MediaRecorder !== 'undefined';

  if (!hasCaptureStream || !hasMediaRecorder) {
    const dataUrl = canvas.toDataURL('image/png');
    const blob = await (await fetch(dataUrl)).blob();
    return { videoUrl: dataUrl, blob, mimeType: 'image/png', config };
  }

  const stream = (canvas as any).captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 2500000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  return new Promise((resolve, reject) => {
    recorder.onstop = async () => {
      try {
        const finalBlob = new Blob(chunks, { type: mimeType });
        const reader = new FileReader();
        reader.onloadend = () => {
          const videoDataUrl = reader.result as string;
          resolve({
            videoUrl: videoDataUrl,
            blob: finalBlob,
            mimeType,
            config,
          });
        };
        reader.readAsDataURL(finalBlob);
      } catch (err) {
        reject(err);
      }
    };

    recorder.onerror = (err) => reject(err);

    recorder.start();

    const frameIntervalMs = 1000 / fps;
    let currentFrame = 0;

    const intervalId = setInterval(() => {
      if (currentFrame >= totalFrames) {
        clearInterval(intervalId);
        options.onProgress?.(100, 'Finalizing video gift file...');
        setTimeout(() => {
          if (recorder.state === 'recording') {
            recorder.stop();
          }
        }, 100);
        return;
      }

      const timeMs = (currentFrame / fps) * 1000;
      renderPromptAnimationFrame(ctx, img, config, timeMs, width, height);

      currentFrame++;
      const progressPercent = Math.min(99, Math.round((currentFrame / totalFrames) * 100));
      options.onProgress?.(progressPercent, `Rendering frame ${currentFrame}/${totalFrames}...`);
    }, frameIntervalMs);
  });
}
