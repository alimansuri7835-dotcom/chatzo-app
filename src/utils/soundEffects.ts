/**
 * Web Audio API synthesizer for interactive room music, gift celebrations, and game clicks
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicOscillator: OscillatorNode | null = null;
  private musicGain: GainNode | null = null;
  private isMusicPlaying = false;
  private musicInterval: number | null = null;
  private customAudio: HTMLAudioElement | null = null;

  private isGestureListenerBound = false;

  constructor() {
    this.bindGestureUnlock();
  }

  private bindGestureUnlock() {
    if (typeof window === 'undefined' || this.isGestureListenerBound) return;
    this.isGestureListenerBound = true;
    const handleUnlock = () => {
      const ctx = this.getContext();
      if (ctx && ctx.state === 'running') {
        window.removeEventListener('pointerdown', handleUnlock);
        window.removeEventListener('touchstart', handleUnlock);
        window.removeEventListener('click', handleUnlock);
      }
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('touchstart', handleUnlock, { passive: true });
    window.addEventListener('click', handleUnlock, { passive: true });
  }

  public unlock() {
    this.getContext();
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // Play a snappy UI click or tap
  playClick() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.04);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch {
      // Ignore audio policy restriction
    }
  }

  // Play delightful coin reward jingle
  playCoinReward() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const notes = [987.77, 1318.51, 1567.98]; // B5, E6, G6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const startTime = ctx.currentTime + idx * 0.07;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.12, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.25);
      });
    } catch {
      // Audio error handling
    }
  }

  // Play gift celebration fanfare
  playGiftFanfare() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const startTime = ctx.currentTime + idx * 0.09;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.15, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.4);
      });
    } catch {
      // Audio context policy
    }
  }

  // Play grand royal VIP entrance fanfare with brass trumpet arpeggio and shimmer harmonics
  playVipEntranceFanfare(tier: string = 'gold') {
    this.playVipEntranceByTier(tier);
  }

  // Unique tier-based VIP Entrance sound effect triggers
  playVipEntranceByTier(tier: string = 'gold') {
    const normalized = (tier || 'gold').toLowerCase();
    switch (normalized) {
      case 'crown':
      case 'svip':
        this.playVipEntranceCrown();
        break;
      case 'diamond':
        this.playVipEntranceDiamond();
        break;
      case 'platinum':
        this.playVipEntrancePlatinum();
        break;
      case 'gold':
      default:
        this.playVipEntranceGold();
        break;
    }
  }

  // Tier 1 (Gold): Dragon Chariot Brass Triumph Fanfare with Warm Shimmer
  playVipEntranceGold() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Majestic ascending brass: C4, E4, G4, C5, E5, G5
      const trumpetNotes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
      trumpetNotes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle'; // Warm brass harmonic
        osc.frequency.setValueAtTime(freq, now);
        const startTime = now + idx * 0.07;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.2, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.48);
      });

      // Golden Chime Overtones
      const chimeNotes = [1046.5, 1318.5, 1567.98, 2093.0];
      chimeNotes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        const startTime = now + 0.42 + idx * 0.05;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.1, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.6);
      });
    } catch {
      // Audio policy safe
    }
  }

  // Tier 2 (Platinum): Cyber Jet Supersonic Warp with Electro Arpeggio
  playVipEntrancePlatinum() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Supersonic pitch swoop
      const swoop = ctx.createOscillator();
      const swoopGain = ctx.createGain();
      swoop.type = 'sawtooth';
      swoop.frequency.setValueAtTime(160, now);
      swoop.frequency.exponentialRampToValueAtTime(1400, now + 0.28);
      swoop.frequency.exponentialRampToValueAtTime(440, now + 0.45);

      swoopGain.gain.setValueAtTime(0.01, now);
      swoopGain.gain.linearRampToValueAtTime(0.14, now + 0.15);
      swoopGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

      swoop.connect(swoopGain);
      swoopGain.connect(ctx.destination);
      swoop.start(now);
      swoop.stop(now + 0.5);

      // High-energy futuristic synth chord: D4, A4, D5, F#5, A5
      const cyberNotes = [293.66, 440.0, 587.33, 739.99, 880.0, 1174.66];
      cyberNotes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        const startTime = now + 0.25 + idx * 0.05;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.16, startTime + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.45);
      });
    } catch {
      // Audio policy safe
    }
  }

  // Tier 3 (Diamond): Prismatic Crystalline Symphony with Crystal Bell Cascades
  playVipEntranceDiamond() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Sparkling diamond bell cascade: E5, G#5, B5, E6, G#6, B6, E7
      const diamondNotes = [659.25, 830.61, 987.77, 1318.51, 1661.22, 1975.53, 2637.02];
      diamondNotes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine'; // Pure crystalline clarity
        osc.frequency.setValueAtTime(freq, now);
        const startTime = now + idx * 0.055;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.18, startTime + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.7);
      });

      // Shimmering sub-pad chord for celestial weight
      [329.63, 493.88].forEach((freq) => {
        const pad = ctx.createOscillator();
        const padGain = ctx.createGain();
        pad.type = 'triangle';
        pad.frequency.setValueAtTime(freq, now);
        padGain.gain.setValueAtTime(0, now);
        padGain.gain.linearRampToValueAtTime(0.08, now + 0.1);
        padGain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
        pad.connect(padGain);
        padGain.connect(ctx.destination);
        pad.start(now);
        pad.stop(now + 0.85);
      });
    } catch {
      // Audio policy safe
    }
  }

  // Tier 4 (Crown / SVIP): Imperial Sovereign Grand Anthem (Timpani Roll + Full Regal Brass + Cathedral Chimes)
  playVipEntranceCrown() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // 1. Deep Timpani / Sub-Bass Impact Boom
      const timpani = ctx.createOscillator();
      const timpaniGain = ctx.createGain();
      timpani.type = 'sine';
      timpani.frequency.setValueAtTime(110, now);
      timpani.frequency.exponentialRampToValueAtTime(42, now + 0.4);
      timpaniGain.gain.setValueAtTime(0.35, now);
      timpaniGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      timpani.connect(timpaniGain);
      timpaniGain.connect(ctx.destination);
      timpani.start(now);
      timpani.stop(now + 0.6);

      // 2. Imperial Royal Brass Fanfare (Double Octaves C3-C6)
      const imperialNotes = [130.81, 196.0, 261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
      imperialNotes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        const startTime = now + 0.08 + idx * 0.06;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.22, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.6);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.65);
      });

      // 3. Royal Shimmering Cathedral Bells
      const crownChimes = [1318.51, 1567.98, 2093.0, 2637.02, 3135.96];
      crownChimes.forEach((freq, idx) => {
        const bell = ctx.createOscillator();
        const bellGain = ctx.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(freq, now);
        const startTime = now + 0.5 + idx * 0.06;
        bellGain.gain.setValueAtTime(0, startTime);
        bellGain.gain.linearRampToValueAtTime(0.14, startTime + 0.015);
        bellGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.7);
        bell.connect(bellGain);
        bellGain.connect(ctx.destination);
        bell.start(startTime);
        bell.stop(startTime + 0.75);
      });
    } catch {
      // Audio policy safe
    }
  }

  // Cinematic Vehicle Fly-By Swoosh Effect
  playVipEntranceSwoosh() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      filter.type = 'lowpass';

      osc.frequency.setValueAtTime(750, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.32);

      filter.frequency.setValueAtTime(3200, now);
      filter.frequency.exponentialRampToValueAtTime(350, now + 0.32);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.33);
    } catch {
      // Audio policy safe
    }
  }

  // Cinematic Stage Lock-In Stinger
  playVipArrivalStinger() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Sub-bass thump
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(150, now);
      sub.frequency.exponentialRampToValueAtTime(45, now + 0.25);
      subGain.gain.setValueAtTime(0.2, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.29);

      // Prismatic impact chime
      [880, 1318.5, 1760].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.3);
      });
    } catch {
      // Audio policy safe
    }
  }

  // Play custom uploaded MP3 audio or fallback to tier fanfare
  playCustomAudioUrl(url: string, fallbackTier: string = 'gold') {
    if (!url) {
      this.playVipEntranceByTier(fallbackTier);
      return;
    }
    try {
      this.stopCustomAudio();
      const audio = new Audio(url);
      audio.volume = 0.9;
      (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      this.customAudio = audio;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          this.playVipEntranceByTier(fallbackTier);
        });
      }
    } catch {
      this.playVipEntranceByTier(fallbackTier);
    }
  }

  // Stop custom audio preview playback
  stopCustomAudio() {
    if (this.customAudio) {
      try {
        this.customAudio.pause();
        this.customAudio.currentTime = 0;
      } catch {
        // Safe ignore
      }
      this.customAudio = null;
    }
  }

  // Synthesized custom preset: Cyber Bass Drop & Sub-Pulse
  playSynthBassDrop() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // High-to-sub drop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(450, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.55);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.65);

      // Cyber laser chirp
      [587.33, 880, 1174.66].forEach((freq, idx) => {
        const chirp = ctx.createOscillator();
        const chirpGain = ctx.createGain();
        chirp.type = 'triangle';
        chirp.frequency.setValueAtTime(freq, now + 0.1 + idx * 0.06);
        chirpGain.gain.setValueAtTime(0.12, now + 0.1 + idx * 0.06);
        chirpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35 + idx * 0.06);
        chirp.connect(chirpGain);
        chirpGain.connect(ctx.destination);
        chirp.start(now + 0.1 + idx * 0.06);
        chirp.stop(now + 0.4 + idx * 0.06);
      });
    } catch {}
  }

  // Synthesized custom preset: Phoenix Flame Flare
  playPhoenixFlareSound() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const notes = [329.63, 440, 554.37, 659.25, 880, 1108.73];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        gain.gain.setValueAtTime(0.01, now + idx * 0.06);
        gain.gain.linearRampToValueAtTime(0.2, now + idx * 0.06 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.55);
      });
    } catch {}
  }

  // Synthesized custom preset: Cosmic Galaxy Vortex
  playGalaxyVortexSound() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.35);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.65);
      gain.gain.setValueAtTime(0.02, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.2);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.75);

      // Star chimes
      [1480, 1760, 2217.46].forEach((freq, i) => {
        const bell = ctx.createOscillator();
        const bellGain = ctx.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(freq, now + 0.25 + i * 0.08);
        bellGain.gain.setValueAtTime(0.1, now + 0.25 + i * 0.08);
        bellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65 + i * 0.08);
        bell.connect(bellGain);
        bellGain.connect(ctx.destination);
        bell.start(now + 0.25 + i * 0.08);
        bell.stop(now + 0.7 + i * 0.08);
      });
    } catch {}
  }

  // Synthesized custom preset: Celestial Angelic Light Pillar
  playCelestialBellSound() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const cathedralChimes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
      cathedralChimes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.01, now + idx * 0.08);
        gain.gain.linearRampToValueAtTime(0.15, now + idx * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.7);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.75);
      });
    } catch {}
  }

  // Synthesized custom preset: DJ Airhorn & Club Stinger
  playDjAirhornStinger() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Airhorn sound: F#5 (740 Hz) and B5 (987.77 Hz) bursts
      [0, 0.12, 0.24, 0.42].forEach((offset) => {
        [740, 987.77].forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, now + offset);
          gain.gain.setValueAtTime(0.01, now + offset);
          gain.gain.linearRampToValueAtTime(0.14, now + offset + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.1);
        });
      });
    } catch {}
  }

  // Play coin game spin / win
  playCoinWin() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const startTime = ctx.currentTime + idx * 0.07;
        gain.gain.setValueAtTime(0.12, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.3);
      });
    } catch {
      // Ignore
    }
  }

  // Play triumphant Level Up celebration arpeggio
  playLevelUp() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      // Triumphant ascending harmonic sequence with golden resonance
      const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5]; // C4 -> E6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx >= 4 ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        const startTime = ctx.currentTime + idx * 0.08;
        const duration = idx === notes.length - 1 ? 0.8 : 0.25;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.18, startTime + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration + 0.05);
      });
    } catch {
      // Ignore audio policy restriction
    }
  }

  // Play success affirmation sound
  playSuccess() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const startTime = ctx.currentTime + idx * 0.06;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.12, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.22);
      });
    } catch {}
  }

  // Play error / blocked buzzer sound
  playError() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.16);
    } catch {}
  }

  // Play sparkle sound
  playSparkle() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const freqs = [1046.5, 1318.5, 1567.98, 2093.0];
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const startTime = ctx.currentTime + idx * 0.05;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.1, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.2);
      });
    } catch {}
  }

  // Play realistic dice rolling rattle
  playDiceRoll() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const times = [0, 0.04, 0.08, 0.13, 0.19, 0.26];
      times.forEach((t) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320 + Math.random() * 200, ctx.currentTime + t);
        gain.gain.setValueAtTime(0.08, ctx.currentTime + t);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.03);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + t);
        osc.stop(ctx.currentTime + t + 0.04);
      });
    } catch {
      // Audio policy
    }
  }

  // Play dramatic bomb/skull explosion boom
  playExplosion() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch {
      // Audio policy
    }
  }

  // Start rhythmic ambient party synth music in the background
  startPartyBeat() {
    if (this.isMusicPlaying) return;
    const ctx = this.getContext();
    if (!ctx) return;

    this.isMusicPlaying = true;
    let step = 0;
    const melody = [220, 261.63, 329.63, 392, 440, 329.63, 261.63, 196]; // A minor chill arpeggio

    this.musicInterval = window.setInterval(() => {
      if (!this.isMusicPlaying || !this.ctx) return;
      try {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();

        // Lead synth note
        osc.type = 'sine';
        osc.frequency.value = melody[step % melody.length];
        gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.28);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.3);

        // Sub bass kick on every 2 beats
        if (step % 2 === 0) {
          bassOsc.type = 'triangle';
          bassOsc.frequency.setValueAtTime(110, this.ctx.currentTime);
          bassOsc.frequency.exponentialRampToValueAtTime(45, this.ctx.currentTime + 0.18);
          bassGain.gain.setValueAtTime(0.09, this.ctx.currentTime);
          bassGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.2);
          bassOsc.connect(bassGain);
          bassGain.connect(this.ctx.destination);
          bassOsc.start();
          bassOsc.stop(this.ctx.currentTime + 0.22);
        }

        step++;
      } catch {
        // Audio error handling
      }
    }, 450);
  }

  stopPartyBeat() {
    this.isMusicPlaying = false;
    if (this.musicInterval !== null) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  toggleMusic(): boolean {
    if (this.isMusicPlaying) {
      this.stopPartyBeat();
      return false;
    } else {
      this.startPartyBeat();
      return true;
    }
  }

  getIsMusicPlaying() {
    return this.isMusicPlaying;
  }

  // Play romantic love match fanfare
  playLoveMatch() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const notes = [392, 523.25, 659.25, 783.99, 1046.5]; // G4, C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const startTime = ctx.currentTime + idx * 0.1;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.16, startTime + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.6);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.65);
      });
    } catch {}
  }

  // Play delicate harp/crystal chime for stage upgrade
  playHarpChime() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const chords = [587.33, 739.99, 880, 1174.66]; // D5, F#5, A5, D6
      chords.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const startTime = ctx.currentTime + idx * 0.06;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.14, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.55);
      });
    } catch {}
  }

  // Rocket countdown beep (3.. 2.. 1..)
  playRocketCountdown(isZero: boolean = false) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isZero ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(isZero ? 1046.5 : 587.33, ctx.currentTime); // D5 or C6
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (isZero ? 0.35 : 0.15));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (isZero ? 0.4 : 0.18));
    } catch {}
  }

  // Rocket ignition & ascending sonic thruster rumble
  playRocketIgnition() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      // Sub-bass rumble
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'sawtooth';
      bassOsc.frequency.setValueAtTime(55, ctx.currentTime);
      bassOsc.frequency.linearRampToValueAtTime(140, ctx.currentTime + 2.5);
      bassGain.gain.setValueAtTime(0.2, ctx.currentTime);
      bassGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 2.6);
      bassOsc.connect(bassGain);
      bassGain.connect(ctx.destination);
      bassOsc.start();
      bassOsc.stop(ctx.currentTime + 2.7);

      // Rocket ascent jet whoosh
      const jetOsc = ctx.createOscillator();
      const jetGain = ctx.createGain();
      jetOsc.type = 'triangle';
      jetOsc.frequency.setValueAtTime(180, ctx.currentTime);
      jetOsc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 2.2);
      jetGain.gain.setValueAtTime(0.15, ctx.currentTime);
      jetGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.4);
      jetOsc.connect(jetGain);
      jetGain.connect(ctx.destination);
      jetOsc.start();
      jetOsc.stop(ctx.currentTime + 2.5);
    } catch {}
  }

  // Cosmic detonation and diamond rain cascade
  playRocketExplosionDiamondRain() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      // Boom impact
      const boom = ctx.createOscillator();
      const boomGain = ctx.createGain();
      boom.type = 'triangle';
      boom.frequency.setValueAtTime(120, ctx.currentTime);
      boom.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 0.8);
      boomGain.gain.setValueAtTime(0.35, ctx.currentTime);
      boomGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
      boom.connect(boomGain);
      boomGain.connect(ctx.destination);
      boom.start();
      boom.stop(ctx.currentTime + 0.85);

      // Shimmering diamond chimes (pentatonic sparkles)
      const diamondNotes = [880, 987.77, 1174.66, 1318.51, 1567.98, 1760, 2093];
      diamondNotes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const startTime = ctx.currentTime + 0.15 + idx * 0.08;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.18, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.45);
      });
    } catch {}
  }

  // Romantic couple love chime with harp glissando
  playRomanticChime() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const romanticNotes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
      romanticNotes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const startTime = ctx.currentTime + idx * 0.07;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.18, startTime + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.6);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.65);
      });
    } catch {}
  }

  // Store purchase success chime
  playPurchaseSuccess() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      [587.33, 880, 1174.66].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const startTime = ctx.currentTime + idx * 0.08;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.2, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.4);
      });
    } catch {}
  }

  // Slot machine spinning click
  playSlotSpin() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      for (let i = 0; i < 6; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 400 + i * 80;
        const startTime = ctx.currentTime + i * 0.05;
        gain.gain.setValueAtTime(0.06, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.04);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.05);
      }
    } catch {}
  }

  // Slot reel stop thud
  playSlotReelStop() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.09);
    } catch {}
  }

  // Scatter trigger fanfare
  playScatterHit() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t = ctx.currentTime + idx * 0.08;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.2, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    } catch {}
  }

  // Mega Win celebration fanfare
  playMegaWinFanfare() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const chords = [
        [523.25, 659.25, 783.99],
        [587.33, 739.99, 880],
        [659.25, 830.61, 987.77],
        [783.99, 987.77, 1174.66],
        [1046.5, 1318.51, 1567.98],
      ];
      chords.forEach((chord, chordIdx) => {
        chord.forEach((freq) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = freq;
          const t = ctx.currentTime + chordIdx * 0.12;
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.15, t + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.55);
        });
      });
    } catch {}
  }

  // Bonus Game Mystery Item Pick reveal
  playBonusPick() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      [880, 1174.66, 1760].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t = ctx.currentTime + idx * 0.06;
        gain.gain.setValueAtTime(0.15, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    } catch {}
  }

  // Celebratory high-value diamond catch explosion with bass impact & triumphant crystal shimmer
  playHighValueExplosion(isFalcon: boolean = false) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      // 1. Deep Sub-bass Impact Boom
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'triangle';
      bassOsc.frequency.setValueAtTime(isFalcon ? 150 : 130, now);
      bassOsc.frequency.exponentialRampToValueAtTime(32, now + (isFalcon ? 0.6 : 0.45));
      bassGain.gain.setValueAtTime(0.35, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + (isFalcon ? 0.7 : 0.5));
      bassOsc.connect(bassGain);
      bassGain.connect(ctx.destination);
      bassOsc.start(now);
      bassOsc.stop(now + 0.75);

      // 2. High-speed crystalline arpeggio cascade
      const notes = isFalcon
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093] // C major triumphant 7-note shimmer
        : [587.33, 739.99, 880, 1174.66, 1479.98, 1760];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + 0.05 + idx * 0.045);
        gain.gain.setValueAtTime(0, now + 0.05 + idx * 0.045);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.07 + idx * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4 + idx * 0.045);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + 0.05 + idx * 0.045);
        osc.stop(now + 0.5 + idx * 0.045);
      });
    } catch {}
  }

  // Diamond Hunt: Realistic ticking sound for countdown (subtle clock tick-tock, intense tension ping when urgent)
  playCountdownTick(isUrgent: boolean = false, secondsLeft?: number) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      if (isUrgent) {
        // High-tension urgent alert tick with resonant ring (final 5 seconds)
        // Escalating pitch based on remaining seconds (5 down to 1)
        const baseFreq = secondsLeft !== undefined ? 1760 + (5 - Math.max(1, Math.min(5, secondsLeft))) * 130 : 1960;

        // Crisp transient click
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.65, now + 0.04);

        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.06);

        // Harmonic overtone bell ping
        const pingOsc = ctx.createOscillator();
        const pingGain = ctx.createGain();
        pingOsc.type = 'sine';
        pingOsc.frequency.setValueAtTime(baseFreq * 1.5, now);
        pingGain.gain.setValueAtTime(0.08, now);
        pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        pingOsc.connect(pingGain);
        pingGain.connect(ctx.destination);
        pingOsc.start(now);
        pingOsc.stop(now + 0.09);
      } else {
        // Natural rhythmic clock tick-tock
        const isTick = (secondsLeft ?? 0) % 2 === 0;
        const tickFreq = isTick ? 1400 : 1080;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(tickFreq, now);
        osc.frequency.exponentialRampToValueAtTime(tickFreq * 0.45, now + 0.025);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.035);
      }
    } catch {}
  }

  // Diamond Hunt: Sparkling crystalline bell chime for successful diamond catches
  playCatchChime(isHighValue: boolean = false, multiplier: number = 5) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      // Sparkling chime notes (Pentatonic / Lydian crystal bell scale)
      // C6, E6, G6, B6, E7, G7 for celestial shimmer
      const regularNotes = [1318.51, 1567.98, 1975.53, 2637.02]; // E6, G6, B6, E7
      const highValueNotes = [1046.5, 1318.51, 1567.98, 2093.0, 2637.02, 3135.96]; // C6, E6, G6, C7, E7, G7

      const notes = isHighValue ? highValueNotes : regularNotes;
      const stepInterval = isHighValue ? 0.055 : 0.065;

      notes.forEach((freq, idx) => {
        const noteTime = now + idx * stepInterval;

        // Primary bell tone
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, noteTime);

        // Bell envelope: instant chime attack, long singing ring decay
        const peakGain = isHighValue ? 0.16 : 0.14;
        const decayDuration = isHighValue ? 0.85 : 0.65;

        gain.gain.setValueAtTime(0, noteTime);
        gain.gain.linearRampToValueAtTime(peakGain, noteTime + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.001, noteTime + decayDuration);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(noteTime);
        osc.stop(noteTime + decayDuration + 0.05);

        // High crystal harmonic partial (2.75x frequency overtone for magical glass/crystal shimmer)
        const overtoneOsc = ctx.createOscillator();
        const overtoneGain = ctx.createGain();
        overtoneOsc.type = 'sine';
        overtoneOsc.frequency.setValueAtTime(freq * 2.76, noteTime);

        overtoneGain.gain.setValueAtTime(0, noteTime);
        overtoneGain.gain.linearRampToValueAtTime(peakGain * 0.35, noteTime + 0.002);
        overtoneGain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.35);

        overtoneOsc.connect(overtoneGain);
        overtoneGain.connect(ctx.destination);
        overtoneOsc.start(noteTime);
        overtoneOsc.stop(noteTime + 0.4);
      });
    } catch {}
  }

  // Alias for diamond catch chime
  playDiamondCatchChime(isHighValue: boolean = false, multiplier: number = 5) {
    this.playCatchChime(isHighValue, multiplier);
  }

  // Diamond Hunt: Dull, heavy physical thud impact for missed diamond catches
  playMissThud() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      // 1. Low frequency damped pitch drop ("thump / thud")
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(180, now);
      filter.frequency.exponentialRampToValueAtTime(60, now + 0.2);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.32, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.26);

      // 2. Muffled acoustic body impact noise (like striking felt/heavy velvet)
      const bufferSize = Math.floor(ctx.sampleRate * 0.08); // 80ms
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
      }

      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = buffer;

      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.setValueAtTime(150, now);
      noiseFilter.Q.setValueAtTime(1.5, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.25, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      noiseSource.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);

      noiseSource.start(now);
    } catch {}
  }

  // Alias for miss thud
  playDiamondMissThud() {
    this.playMissThud();
  }

  // Play interactive animated emoji sound reaction
  playEmojiSound(soundType: string = 'pop') {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      switch (soundType) {
        case 'laugh': {
          // Bouncy chuckling harmonics
          [520, 680, 560, 720, 600].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + i * 0.07);
            gain.gain.setValueAtTime(0.12, now + i * 0.07);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.06);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + i * 0.07);
            osc.stop(now + i * 0.07 + 0.07);
          });
          break;
        }
        case 'kiss': {
          // Authentic two-part "Mm-wah!" smooch kiss sound
          // Stage 1: Gentle lip seal ("mm")
          const osc1 = ctx.createOscillator();
          const gain1 = ctx.createGain();
          osc1.type = 'sine';
          osc1.frequency.setValueAtTime(220, now);
          osc1.frequency.linearRampToValueAtTime(340, now + 0.055);
          gain1.gain.setValueAtTime(0.08, now);
          gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
          osc1.connect(gain1);
          gain1.connect(ctx.destination);
          osc1.start(now);
          osc1.stop(now + 0.07);

          // Stage 2: Bright smooch release ("wah!") + crisp pop
          const popStart = now + 0.075;
          const osc2 = ctx.createOscillator();
          const gain2 = ctx.createGain();
          osc2.type = 'triangle';
          osc2.frequency.setValueAtTime(520, popStart);
          osc2.frequency.exponentialRampToValueAtTime(1650, popStart + 0.055);
          osc2.frequency.exponentialRampToValueAtTime(680, popStart + 0.14);
          gain2.gain.setValueAtTime(0.24, popStart);
          gain2.gain.exponentialRampToValueAtTime(0.001, popStart + 0.16);
          osc2.connect(gain2);
          gain2.connect(ctx.destination);
          osc2.start(popStart);
          osc2.stop(popStart + 0.17);

          // Soft air smooch burst
          const airDur = 0.09;
          const airBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * airDur), ctx.sampleRate);
          const airData = airBuf.getChannelData(0);
          for (let i = 0; i < airData.length; i++) {
            airData[i] = (Math.random() * 2 - 1) * (1 - i / airData.length);
          }
          const airSrc = ctx.createBufferSource();
          airSrc.buffer = airBuf;
          const airFilter = ctx.createBiquadFilter();
          airFilter.type = 'bandpass';
          airFilter.frequency.setValueAtTime(2400, popStart);
          airFilter.Q.setValueAtTime(2.5, popStart);
          const airGain = ctx.createGain();
          airGain.gain.setValueAtTime(0.14, popStart);
          airGain.gain.exponentialRampToValueAtTime(0.001, popStart + airDur);
          airSrc.connect(airFilter);
          airFilter.connect(airGain);
          airGain.connect(ctx.destination);
          airSrc.start(popStart);
          break;
        }
        case 'party': {
          // Celebratory brass chime fanfare
          [659.25, 830.61, 987.77, 1318.51].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.value = freq;
            const t = now + idx * 0.05;
            gain.gain.setValueAtTime(0.08, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.38);
          });
          break;
        }
        case 'sparkle':
        case 'cheer': {
          // Shimmering chime
          [1046.5, 1318.51, 1567.98, 2093].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            const t = now + idx * 0.04;
            gain.gain.setValueAtTime(0.1, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.3);
          });
          break;
        }
        case 'pop':
        default: {
          // Bouncy bubble pop
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(300, now);
          osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);
          gain.gain.setValueAtTime(0.15, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.14);
          break;
        }
      }
    } catch {}
  }

  // Cinematic Helicopter Turbine & Rotor Fly-By Sound Synthesizer
  playHelicopterFlyby() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      // 1. Dual Turbine Whistle & Air Rush (Jet Engine spool-up)
      const turbineOsc = ctx.createOscillator();
      const turbineGain = ctx.createGain();
      const turbineFilter = ctx.createBiquadFilter();

      turbineOsc.type = 'sawtooth';
      turbineOsc.frequency.setValueAtTime(320, now);
      turbineOsc.frequency.exponentialRampToValueAtTime(880, now + 1.2);
      turbineOsc.frequency.exponentialRampToValueAtTime(540, now + 3.2);

      turbineFilter.type = 'bandpass';
      turbineFilter.frequency.setValueAtTime(650, now);
      turbineFilter.frequency.exponentialRampToValueAtTime(1400, now + 1.2);
      turbineFilter.Q.value = 3.5;

      turbineGain.gain.setValueAtTime(0.001, now);
      turbineGain.gain.linearRampToValueAtTime(0.12, now + 0.8);
      turbineGain.gain.exponentialRampToValueAtTime(0.001, now + 3.5);

      turbineOsc.connect(turbineFilter);
      turbineFilter.connect(turbineGain);
      turbineGain.connect(ctx.destination);
      turbineOsc.start(now);
      turbineOsc.stop(now + 3.6);

      // 2. Main Rotor Blade Chop / Heavy Pulse ("whump-whump-whump")
      const chopBeats = 28;
      const beatInterval = 0.085; // ~12-14Hz rotor blade chop
      for (let i = 0; i < chopBeats; i++) {
        const beatTime = now + i * beatInterval;
        const chopOsc = ctx.createOscillator();
        const chopGain = ctx.createGain();
        const chopFilter = ctx.createBiquadFilter();

        chopOsc.type = 'triangle';
        chopOsc.frequency.setValueAtTime(85, beatTime);
        chopOsc.frequency.exponentialRampToValueAtTime(45, beatTime + 0.06);

        chopFilter.type = 'lowpass';
        chopFilter.frequency.value = 220;

        // Dynamic volume envelope modeling distance fly-by
        const distNorm = Math.sin((i / chopBeats) * Math.PI);
        const peakGain = 0.02 + distNorm * 0.16;

        chopGain.gain.setValueAtTime(0.001, beatTime);
        chopGain.gain.linearRampToValueAtTime(peakGain, beatTime + 0.015);
        chopGain.gain.exponentialRampToValueAtTime(0.001, beatTime + 0.07);

        chopOsc.connect(chopFilter);
        chopFilter.connect(chopGain);
        chopGain.connect(ctx.destination);
        chopOsc.start(beatTime);
        chopOsc.stop(beatTime + 0.075);
      }

      // 3. Luxurious Sub-Bass Swoosh & Gold Chimes
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(90, now + 0.8);
      subOsc.frequency.exponentialRampToValueAtTime(45, now + 2.2);

      subGain.gain.setValueAtTime(0.001, now + 0.8);
      subGain.gain.linearRampToValueAtTime(0.15, now + 1.2);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);

      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start(now + 0.8);
      subOsc.stop(now + 2.5);
    } catch {}
  }

  // Dedicated Mwah Kiss audio trigger for Hot Kiss / Flying Kiss gifts across all room listeners
  playMwahKiss() {
    this.playEmojiSound('kiss');
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + 0.14;
      [880, 1174.66, 1567.98].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.045);
        gain.gain.setValueAtTime(0.001, now + idx * 0.045);
        gain.gain.linearRampToValueAtTime(0.09, now + idx * 0.045 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.045);
        osc.stop(now + idx * 0.045 + 0.26);
      });
    } catch {}
  }

  // Playful cartoon "Boing + Wa-OW!" sound effect for the Wow Banana gift
  playWowBanana() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      // 1. Cartoon rubber boing / comic "Wa-OW!" formant glide
      const wowOsc = ctx.createOscillator();
      const wowFilter = ctx.createBiquadFilter();
      const wowGain = ctx.createGain();

      wowOsc.type = 'triangle';
      wowOsc.frequency.setValueAtTime(240, now);
      wowOsc.frequency.exponentialRampToValueAtTime(660, now + 0.14);
      wowOsc.frequency.exponentialRampToValueAtTime(480, now + 0.34);

      wowFilter.type = 'bandpass';
      wowFilter.frequency.setValueAtTime(700, now);
      wowFilter.frequency.exponentialRampToValueAtTime(1600, now + 0.14);
      wowFilter.frequency.exponentialRampToValueAtTime(950, now + 0.34);
      wowFilter.Q.value = 1.8;

      wowGain.gain.setValueAtTime(0.01, now);
      wowGain.gain.linearRampToValueAtTime(0.26, now + 0.03);
      wowGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      wowOsc.connect(wowFilter);
      wowFilter.connect(wowGain);
      wowGain.connect(ctx.destination);
      wowOsc.start(now);
      wowOsc.stop(now + 0.4);

      // 2. Crisp bubble pop accent
      const popOsc = ctx.createOscillator();
      const popGain = ctx.createGain();
      popOsc.type = 'sine';
      popOsc.frequency.setValueAtTime(420, now + 0.12);
      popOsc.frequency.exponentialRampToValueAtTime(1180, now + 0.18);
      popGain.gain.setValueAtTime(0.2, now + 0.12);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      popOsc.connect(popGain);
      popGain.connect(ctx.destination);
      popOsc.start(now + 0.12);
      popOsc.stop(now + 0.22);

      // 3. Bright golden comic sparkle triad (C6 - E6 - G6 - C7)
      const sparkleNotes = [1046.5, 1318.51, 1567.98, 2093.0];
      sparkleNotes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + 0.18 + idx * 0.055;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.11, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.26);
      });
    } catch {}
  }

  // Fallback synthesized 0s-10s royal celebration fanfare matching the staged card fly-in, wing burst, and romantic pad
  playRelationshipCelebrationFanfare() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      // Phase 1 (0s-2s): Shimmering comet whoosh & sparkle chimes
      const swooshOsc = ctx.createOscillator();
      const swooshGain = ctx.createGain();
      swooshOsc.type = 'sine';
      swooshOsc.frequency.setValueAtTime(220, now);
      swooshOsc.frequency.exponentialRampToValueAtTime(880, now + 1.85);
      swooshGain.gain.setValueAtTime(0.001, now);
      swooshGain.gain.linearRampToValueAtTime(0.09, now + 0.9);
      swooshGain.gain.exponentialRampToValueAtTime(0.001, now + 2.0);
      swooshOsc.connect(swooshGain);
      swooshGain.connect(ctx.destination);
      swooshOsc.start(now);
      swooshOsc.stop(now + 2.05);

      // Phase 2 (2.0s): Golden Wing Burst brass/bell impact chord
      const burstChord = [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
      burstChord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + 2.0 + idx * 0.035;
        osc.type = idx < 3 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(idx < 3 ? 0.14 : 0.09, t + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 1.65);
      });

      // Phase 3 (3.0s-6.5s): Romantic royal harp arpeggio & warm sustained shimmer pad
      const harpArp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98, 2093.0];
      harpArp.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + 3.0 + idx * 0.11;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.08, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 1.45);
      });

      // Warm ambient pad tail (3.5s -> 9.4s)
      [261.63, 329.63, 392.0, 523.25].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + 3.5);
        gain.gain.setValueAtTime(0.001, now + 3.5);
        gain.gain.linearRampToValueAtTime(0.045, now + 4.4);
        gain.gain.linearRampToValueAtTime(0.035, now + 8.0);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 9.6);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + 3.5);
        osc.stop(now + 9.7);
      });
    } catch {}
  }
}

export const soundEngine = new SoundEngine();
