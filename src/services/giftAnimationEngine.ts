/**
 * Chatzo Cinematic Virtual Gift Animation Engine
 * 
 * Manages full-screen 3D-style cinematic gift animations with realistic particle movement,
 * dynamic camera perspective, volumetric lighting, motion blur, and screen-shake impact moments.
 */

export type CinematicAnimationPreset =
  | 'helicopter'
  | 'luxury_car'
  | 'super_car'
  | 'dragon'
  | 'crown'
  | 'rose'
  | 'heart'
  | 'rocket'
  | 'diamond'
  | 'castle'
  | 'galaxy'
  | 'universe'
  | 'lion'
  | 'fireworks'
  | 'custom';

export type ParticleStyle =
  | 'fire'
  | 'diamonds'
  | 'petals'
  | 'sparkles'
  | 'smoke'
  | 'golden_dust'
  | 'electric'
  | 'confetti';

export type EntranceDirection =
  | 'top_right'
  | 'bottom_left'
  | 'center_zoom'
  | 'spiral'
  | 'sky_fall'
  | 'ground_up';

export type ImpactEffect =
  | 'screen_shake'
  | 'radial_shockwave'
  | 'color_flash'
  | 'meteor_crater'
  | 'light_burst';

export interface CinematicGiftConfig {
  giftId: string;
  name: string;
  price: number;
  asset?: string;
  animationPreset: CinematicAnimationPreset;
  duration: number; // Duration in milliseconds
  sound: string;
  particleStyle: ParticleStyle;
  entranceDirection: EntranceDirection;
  impactEffect: ImpactEffect;
}

export interface GiftAnimationPlayParams {
  giftId: string;
  giftName?: string;
  receiverId?: string;
  receiverName?: string;
  receiverAvatar?: string;
  senderName?: string;
  senderAvatar?: string;
  giftAsset?: string;
  combo?: number;
  showSenderReceiverName?: boolean;
}

export interface ActiveCinematicGiftEvent {
  id: string;
  params: GiftAnimationPlayParams;
  config: CinematicGiftConfig;
  startedAt: number;
}

// Default Configuration Registry for all supported gifts and presets
export const CINEMATIC_GIFT_CONFIGS: Record<string, CinematicGiftConfig> = {
  // --- Target Reference Design Gifts ---
  'gift-rose': {
    giftId: 'gift-rose',
    name: 'Rose',
    price: 10,
    asset: '🌹',
    animationPreset: 'rose',
    duration: 5000,
    sound: 'romantic_chime',
    particleStyle: 'petals',
    entranceDirection: 'center_zoom',
    impactEffect: 'light_burst',
  },
  'gift-heart': {
    giftId: 'gift-heart',
    name: 'Heart',
    price: 20,
    asset: '💖',
    animationPreset: 'heart',
    duration: 5000,
    sound: 'romantic_chime',
    particleStyle: 'sparkles',
    entranceDirection: 'center_zoom',
    impactEffect: 'light_burst',
  },
  'gift-chocolate': {
    giftId: 'gift-chocolate',
    name: 'Chocolate',
    price: 50,
    asset: '🍫',
    animationPreset: 'rose',
    duration: 5000,
    sound: 'romantic_chime',
    particleStyle: 'sparkles',
    entranceDirection: 'center_zoom',
    impactEffect: 'light_burst',
  },
  'gift-kiss': {
    giftId: 'gift-kiss',
    name: 'Kiss',
    price: 100,
    asset: '💋',
    animationPreset: 'heart',
    duration: 5000,
    sound: 'romantic_chime',
    particleStyle: 'sparkles',
    entranceDirection: 'center_zoom',
    impactEffect: 'color_flash',
  },
  'gift-cake': {
    giftId: 'gift-cake',
    name: 'Cake',
    price: 200,
    asset: '🎂',
    animationPreset: 'crown',
    duration: 5000,
    sound: 'level_up',
    particleStyle: 'confetti',
    entranceDirection: 'sky_fall',
    impactEffect: 'color_flash',
  },
  'gift-diamond': {
    giftId: 'gift-diamond',
    name: 'Diamond',
    price: 500,
    asset: '💎',
    animationPreset: 'diamond',
    duration: 5000,
    sound: 'diamond_catch',
    particleStyle: 'diamonds',
    entranceDirection: 'center_zoom',
    impactEffect: 'radial_shockwave',
  },
  'gift-rocket': {
    giftId: 'gift-rocket',
    name: 'Rocket',
    price: 1000,
    asset: '🚀',
    animationPreset: 'rocket',
    duration: 5000,
    sound: 'rocket_ignition',
    particleStyle: 'fire',
    entranceDirection: 'ground_up',
    impactEffect: 'screen_shake',
  },
  'gift-crown': {
    giftId: 'gift-crown',
    name: 'Crown',
    price: 2500,
    asset: '👑',
    animationPreset: 'crown',
    duration: 5000,
    sound: 'level_up',
    particleStyle: 'golden_dust',
    entranceDirection: 'sky_fall',
    impactEffect: 'light_burst',
  },
  'gift-super-car': {
    giftId: 'gift-super-car',
    name: 'Super Car',
    price: 5000,
    asset: '🏎️',
    animationPreset: 'luxury_car',
    duration: 5000,
    sound: 'high_value_explosion',
    particleStyle: 'smoke',
    entranceDirection: 'bottom_left',
    impactEffect: 'screen_shake',
  },
  'gift-castle': {
    giftId: 'gift-castle',
    name: 'Castle',
    price: 10000,
    asset: '🏰',
    animationPreset: 'castle',
    duration: 5000,
    sound: 'mega_win',
    particleStyle: 'sparkles',
    entranceDirection: 'ground_up',
    impactEffect: 'radial_shockwave',
  },
  'gift-galaxy': {
    giftId: 'gift-galaxy',
    name: 'Galaxy',
    price: 25000,
    asset: '🌌',
    animationPreset: 'galaxy',
    duration: 5000,
    sound: 'celestial_bell',
    particleStyle: 'sparkles',
    entranceDirection: 'spiral',
    impactEffect: 'radial_shockwave',
  },
  'gift-universe': {
    giftId: 'gift-universe',
    name: 'Universe',
    price: 50000,
    asset: '🪐',
    animationPreset: 'universe',
    duration: 5000,
    sound: 'phoenix_flare',
    particleStyle: 'sparkles',
    entranceDirection: 'center_zoom',
    impactEffect: 'radial_shockwave',
  },
  'gift-motorcycle': {
    giftId: 'gift-motorcycle',
    name: 'Motorcycle',
    price: 400,
    asset: '🏍️',
    animationPreset: 'luxury_car',
    duration: 5000,
    sound: 'high_value_explosion',
    particleStyle: 'smoke',
    entranceDirection: 'bottom_left',
    impactEffect: 'screen_shake',
  },
  'gift-private-jet': {
    giftId: 'gift-private-jet',
    name: 'Private Jet',
    price: 4000,
    asset: '✈️',
    animationPreset: 'rocket',
    duration: 5000,
    sound: 'rocket_ignition',
    particleStyle: 'golden_dust',
    entranceDirection: 'top_right',
    impactEffect: 'screen_shake',
  },
  'gift-bronze-steed': {
    giftId: 'gift-bronze-steed',
    name: 'Bronze Steed',
    price: 8000,
    asset: '🐎',
    animationPreset: 'lion',
    duration: 5000,
    sound: 'high_value_explosion',
    particleStyle: 'golden_dust',
    entranceDirection: 'bottom_left',
    impactEffect: 'screen_shake',
  },
  'gift-neon-supercar': {
    giftId: 'gift-neon-supercar',
    name: 'Neon Supercar',
    price: 24000,
    asset: '🏎️',
    animationPreset: 'luxury_car',
    duration: 5000,
    sound: 'high_value_explosion',
    particleStyle: 'electric',
    entranceDirection: 'bottom_left',
    impactEffect: 'screen_shake',
  },
  'gift-bright-riser': {
    giftId: 'gift-bright-riser',
    name: 'Bright Riser',
    price: 36000,
    asset: '🦄',
    animationPreset: 'dragon',
    duration: 5000,
    sound: 'celestial_bell',
    particleStyle: 'sparkles',
    entranceDirection: 'spiral',
    impactEffect: 'radial_shockwave',
  },
  'gift-cruise-date': {
    giftId: 'gift-cruise-date',
    name: 'Cruise Date',
    price: 45000,
    asset: '🚢',
    animationPreset: 'castle',
    duration: 5000,
    sound: 'mega_win',
    particleStyle: 'sparkles',
    entranceDirection: 'center_zoom',
    impactEffect: 'radial_shockwave',
  },
  'gift-racing-car': {
    giftId: 'gift-racing-car',
    name: 'Racing Car',
    price: 60000,
    asset: '🏎️',
    animationPreset: 'luxury_car',
    duration: 5000,
    sound: 'high_value_explosion',
    particleStyle: 'smoke',
    entranceDirection: 'bottom_left',
    impactEffect: 'screen_shake',
  },
  'gift-romantic-helicopter': {
    giftId: 'gift-romantic-helicopter',
    name: 'Romantic Helicopter',
    price: 480000,
    asset: '🚁',
    animationPreset: 'helicopter',
    duration: 5000,
    sound: 'vip_entrance_swoosh',
    particleStyle: 'golden_dust',
    entranceDirection: 'top_right',
    impactEffect: 'screen_shake',
  },
  // Legacy / Alias mappings
  'gift-helicopter': {
    giftId: 'gift-helicopter',
    name: 'Romantic Helicopter',
    price: 15000,
    asset: '🚁',
    animationPreset: 'helicopter',
    duration: 5000,
    sound: 'vip_entrance_swoosh',
    particleStyle: 'golden_dust',
    entranceDirection: 'top_right',
    impactEffect: 'screen_shake',
  },
  'chatzo-helicopter': {
    giftId: 'chatzo-helicopter',
    name: 'Chatzo Royal Helicopter',
    price: 15000,
    asset: '🚁',
    animationPreset: 'helicopter',
    duration: 5000,
    sound: 'vip_entrance_swoosh',
    particleStyle: 'golden_dust',
    entranceDirection: 'top_right',
    impactEffect: 'screen_shake',
  },
  'gift-luxury-car': {
    giftId: 'gift-luxury-car',
    name: 'Cyber Supercar',
    price: 25000,
    asset: '🏎️',
    animationPreset: 'luxury_car',
    duration: 5000,
    sound: 'high_value_explosion',
    particleStyle: 'smoke',
    entranceDirection: 'bottom_left',
    impactEffect: 'screen_shake',
  },
  'gift-golden-dragon': {
    giftId: 'gift-golden-dragon',
    name: 'Celestial Golden Dragon',
    price: 50000,
    asset: '🐉',
    animationPreset: 'dragon',
    duration: 5000,
    sound: 'phoenix_flare',
    particleStyle: 'fire',
    entranceDirection: 'spiral',
    impactEffect: 'radial_shockwave',
  },
  'gift-imperial-crown': {
    giftId: 'gift-imperial-crown',
    name: 'Imperial Royal Crown',
    price: 12000,
    asset: '👑',
    animationPreset: 'crown',
    duration: 5000,
    sound: 'level_up',
    particleStyle: 'golden_dust',
    entranceDirection: 'sky_fall',
    impactEffect: 'light_burst',
  },
  'gift-eternal-rose': {
    giftId: 'gift-eternal-rose',
    name: 'Enchanted Crystal Rose',
    price: 5000,
    asset: '🌹',
    animationPreset: 'rose',
    duration: 5000,
    sound: 'romantic_chime',
    particleStyle: 'petals',
    entranceDirection: 'center_zoom',
    impactEffect: 'light_burst',
  },
  'gift-space-rocket': {
    giftId: 'gift-space-rocket',
    name: 'Cosmic Falcon Rocket',
    price: 35000,
    asset: '🚀',
    animationPreset: 'rocket',
    duration: 5000,
    sound: 'rocket_ignition',
    particleStyle: 'fire',
    entranceDirection: 'ground_up',
    impactEffect: 'screen_shake',
  },
  'gift-celestial-diamond': {
    giftId: 'gift-celestial-diamond',
    name: 'Grand Celestial Diamond',
    price: 20000,
    asset: '💎',
    animationPreset: 'diamond',
    duration: 5000,
    sound: 'diamond_catch',
    particleStyle: 'diamonds',
    entranceDirection: 'center_zoom',
    impactEffect: 'radial_shockwave',
  },
  'gift-golden-lion': {
    giftId: 'gift-golden-lion',
    name: 'Golden Royal Lion',
    price: 45000,
    asset: '🦁',
    animationPreset: 'lion',
    duration: 5000,
    sound: 'high_value_explosion',
    particleStyle: 'golden_dust',
    entranceDirection: 'bottom_left',
    impactEffect: 'screen_shake',
  },
  'gift-grand-fireworks': {
    giftId: 'gift-grand-fireworks',
    name: 'Grand Midnight Fireworks',
    price: 8000,
    asset: '🎆',
    animationPreset: 'fireworks',
    duration: 5000,
    sound: 'mega_win',
    particleStyle: 'confetti',
    entranceDirection: 'ground_up',
    impactEffect: 'color_flash',
  },
  'gift-pearl-dolphin': {
    giftId: 'gift-pearl-dolphin',
    name: 'Pearl Dolphin',
    price: 30000,
    asset: '🐬',
    animationPreset: 'dragon',
    duration: 5000,
    sound: 'celestial_bell',
    particleStyle: 'sparkles',
    entranceDirection: 'spiral',
    impactEffect: 'radial_shockwave',
  },
  'gift-jellyfish-fairy-castle': {
    giftId: 'gift-jellyfish-fairy-castle',
    name: 'Jellyfish Fairy Castle',
    price: 36000,
    asset: '🏰',
    animationPreset: 'crown',
    duration: 5000,
    sound: 'harp_chime',
    particleStyle: 'golden_dust',
    entranceDirection: 'sky_fall',
    impactEffect: 'light_burst',
  },
  'gift-azure-heart-chest': {
    giftId: 'gift-azure-heart-chest',
    name: 'Azure Heart Chest',
    price: 4000,
    asset: '💎',
    animationPreset: 'diamond',
    duration: 5000,
    sound: 'diamond_catch',
    particleStyle: 'diamonds',
    entranceDirection: 'center_zoom',
    impactEffect: 'radial_shockwave',
  },
};

/**
 * GiftAnimationEngine Singleton
 */
class GiftAnimationEngineClass {
  private listeners: Set<(event: ActiveCinematicGiftEvent | null) => void> = new Set();
  private activeEvent: ActiveCinematicGiftEvent | null = null;
  private timer: any = null;
  private customConfigs: Map<string, CinematicGiftConfig> = new Map();

  /**
   * Register a new custom cinematic gift configuration at runtime
   */
  public registerGiftConfig(config: CinematicGiftConfig): void {
    this.customConfigs.set(config.giftId, config);
    if (config.name) {
      this.customConfigs.set(config.name.toLowerCase(), config);
    }
  }

  /**
   * Resolves the cinematic configuration for a given gift ID or name
   */
  public getGiftConfig(giftId: string, giftName?: string): CinematicGiftConfig {
    // 1. Check custom configs registered at runtime
    if (this.customConfigs.has(giftId)) {
      return this.customConfigs.get(giftId)!;
    }
    if (giftName && this.customConfigs.has(giftName.toLowerCase())) {
      return this.customConfigs.get(giftName.toLowerCase())!;
    }

    // 2. Check predefined configs
    if (CINEMATIC_GIFT_CONFIGS[giftId]) {
      return CINEMATIC_GIFT_CONFIGS[giftId];
    }

    // 3. Fallback matching by gift name / ID patterns
    const nameLower = (giftName || giftId).toLowerCase();

    if (nameLower.includes('universe') || nameLower.includes('cosmos') || nameLower.includes('saturn') || nameLower.includes('planet')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-universe'], giftId, name: giftName || 'Universe' };
    }
    if (nameLower.includes('galaxy') || nameLower.includes('nebula') || nameLower.includes('orbit')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-galaxy'], giftId, name: giftName || 'Galaxy' };
    }
    if (nameLower.includes('castle') || nameLower.includes('palace') || nameLower.includes('cruise')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-castle'], giftId, name: giftName || 'Castle' };
    }
    if (nameLower.includes('heart') || nameLower.includes('kiss')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-heart'], giftId, name: giftName || 'Heart' };
    }
    if (nameLower.includes('rose') || nameLower.includes('flower') || nameLower.includes('chocolate')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-rose'], giftId, name: giftName || 'Rose' };
    }
    if (nameLower.includes('heli') || nameLower.includes('chopper') || nameLower.includes('flight')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-helicopter'], giftId, name: giftName || 'Helicopter' };
    }
    if (nameLower.includes('car') || nameLower.includes('ferrari') || nameLower.includes('lambo') || nameLower.includes('supercar')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-luxury-car'], giftId, name: giftName || 'Luxury Car' };
    }
    if (nameLower.includes('dragon') || nameLower.includes('serpent') || nameLower.includes('beast')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-golden-dragon'], giftId, name: giftName || 'Golden Dragon' };
    }
    if (nameLower.includes('crown') || nameLower.includes('tiara') || nameLower.includes('king') || nameLower.includes('queen')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-imperial-crown'], giftId, name: giftName || 'Imperial Crown' };
    }
    if (nameLower.includes('rose') || nameLower.includes('flower') || nameLower.includes('love') || nameLower.includes('heart')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-eternal-rose'], giftId, name: giftName || 'Enchanted Rose' };
    }
    if (nameLower.includes('rocket') || nameLower.includes('space') || nameLower.includes('shuttle') || nameLower.includes('falcon')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-space-rocket'], giftId, name: giftName || 'Space Rocket' };
    }
    if (nameLower.includes('diamond') || nameLower.includes('gem') || nameLower.includes('crystal') || nameLower.includes('jewel')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-celestial-diamond'], giftId, name: giftName || 'Celestial Diamond' };
    }
    if (nameLower.includes('lion') || nameLower.includes('tiger') || nameLower.includes('panther')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-golden-lion'], giftId, name: giftName || 'Golden Lion' };
    }
    if (nameLower.includes('firework') || nameLower.includes('blast') || nameLower.includes('party') || nameLower.includes('celebration')) {
      return { ...CINEMATIC_GIFT_CONFIGS['gift-grand-fireworks'], giftId, name: giftName || 'Grand Fireworks' };
    }

    // Default Fallback: Custom 3D Materialization
    return {
      giftId,
      name: giftName || 'Celestial Gift',
      price: 1000,
      asset: '✨',
      animationPreset: 'custom',
      duration: 5000,
      sound: 'level_up',
      particleStyle: 'sparkles',
      entranceDirection: 'center_zoom',
      impactEffect: 'light_burst',
    };
  }

  /**
   * Primary entry point: Triggers a cinematic gift animation
   */
  public play(params: GiftAnimationPlayParams): void {
    if (!params.giftId && !params.giftName) return;

    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    const config = { ...this.getGiftConfig(params.giftId, params.giftName), duration: 5000 };
    const event: ActiveCinematicGiftEvent = {
      id: `cinematic-gift-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      params,
      config,
      startedAt: Date.now(),
    };

    this.activeEvent = event;
    this.notify(event);

    // Auto-dismiss upon 5s duration completion
    this.timer = setTimeout(() => {
      this.stop();
    }, 5000);
  }

  /**
   * Stop / dismiss active cinematic animation
   */
  public stop(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.activeEvent = null;
    this.notify(null);
  }

  /**
   * Return currently active event (if any)
   */
  public getActiveEvent(): ActiveCinematicGiftEvent | null {
    return this.activeEvent;
  }

  /**
   * Subscription hook for React components
   */
  public subscribe(listener: (event: ActiveCinematicGiftEvent | null) => void): () => void {
    this.listeners.add(listener);
    // Initial emit
    listener(this.activeEvent);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(event: ActiveCinematicGiftEvent | null): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (err) {
        console.error('Error in GiftAnimationEngine listener', err);
      }
    });
  }
}

export const GiftAnimationEngine = new GiftAnimationEngineClass();
