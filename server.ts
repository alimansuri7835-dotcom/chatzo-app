import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isDevMode = process.env.NODE_ENV === 'development';

interface InterpretGiftRequestBody {
  mediaUrl?: string;
  prompt?: string;
  adminUniqueId?: string;
  currentConfig?: Record<string, unknown>;
}

const GIFT_CONFIG_SCHEMA = {
  type: 'object',
  properties: {
    name: {
      type: 'string',
      description: 'Short display name of the gift (2 to 40 chars).',
    },
    coinPrice: {
      type: 'integer',
      description: 'Cost of the gift in diamonds/coins (minimum 1).',
    },
    category: {
      type: 'string',
      enum: ['Popular', 'Classic', 'Luxury', 'Lucky', 'Couple', 'Event', 'VIP'],
      description: 'Best matching catalog category.',
    },
    icon: {
      type: 'string',
      description: 'Single matching emoji icon fallback.',
    },
    badge: {
      type: 'string',
      description: 'Optional short uppercase badge such as VIP, NEW, GLOBAL, EVENT, CP, or empty string.',
    },
    description: {
      type: 'string',
      description: 'Concise 1-line description of the gift.',
    },
    detectedFormat: {
      type: 'string',
      enum: ['mp4', 'svga', 'gif', 'png', 'webp', 'mov', 'json', 'vap', 'pag', 'image'],
      description: 'Detected media format from the URL and prompt.',
    },
    displayMode: {
      type: 'string',
      enum: ['full_screen', 'half_screen'],
      description: 'Whether the gift overlay covers full screen or half screen.',
    },
    broadcastScope: {
      type: 'string',
      enum: ['room_only', 'global'],
      description: 'Whether the gift broadcasts only in the active chatroom or globally across all rooms.',
    },
    showSenderReceiverName: {
      type: 'boolean',
      description: 'Whether to display the sender and receiver banner during playback.',
    },
    bannerStyle: {
      type: 'string',
      enum: ['romantic_heart', 'luxury_crown', 'default_neon', 'minimal_premium'],
      description: 'Sender/receiver banner preset style.',
    },
    bannerBackground: {
      type: 'string',
      enum: ['glass', 'neon', 'royal_gold', 'minimal'],
      description: 'Visual backdrop style for the banner.',
    },
    showSenderDp: {
      type: 'boolean',
      description: 'Show sender profile picture in the banner.',
    },
    showReceiverDp: {
      type: 'boolean',
      description: 'Show receiver profile picture in the banner.',
    },
    showSenderName: {
      type: 'boolean',
      description: 'Show sender name in the banner.',
    },
    showReceiverName: {
      type: 'boolean',
      description: 'Show receiver name in the banner.',
    },
    customBannerText: {
      type: 'string',
      description: 'Optional custom banner template e.g. "{sender_name} sent {gift_name} to {receiver_name}".',
    },
    frameStyle: {
      type: 'string',
      enum: ['royal_gold', 'neon_cyber', 'romantic_rose', 'crystal_glass', 'minimal', 'none'],
      description: 'Frame/border styling around the gift stage overlay.',
    },
    durationSeconds: {
      type: 'number',
      description: 'Playback duration in seconds (1 to 24).',
    },
    durationMode: {
      type: 'string',
      enum: ['auto', '3', '5', '8', '10'],
      description: 'Duration preset mode ("auto" if custom or media-driven, or nearest preset).',
    },
    videoScale: {
      type: 'integer',
      description: 'Visual media scale percentage (30 to 120, default 100).',
    },
    edgeFade: {
      type: 'integer',
      description: '4-side edge/border feathering percentage (0 to 100).',
    },
    blendMode: {
      type: 'string',
      enum: ['normal', 'screen', 'lighten', 'color-dodge'],
      description: 'CSS blend mode (screen/lighten removes dark/black backgrounds on MP4/GIF).',
    },
    removeBlackBg: {
      type: 'boolean',
      description: 'Whether dark/black backgrounds should be blended away.',
    },
    fadeInMs: {
      type: 'integer',
      description: 'Smooth fade-in duration in milliseconds (0 to 2000).',
    },
    fadeOutSeconds: {
      type: 'number',
      description: 'Smooth fade-out duration in seconds (0.2 to 3.0).',
    },
    autoCleanup: {
      type: 'boolean',
      description: 'Automatically stop decoders, fade out smoothly, and unmount overlay after playback.',
    },
    soundEnabled: {
      type: 'boolean',
      description: 'Whether gift sound/audio is enabled.',
    },
    volume: {
      type: 'integer',
      description: 'Audio volume percentage (0 to 100).',
    },
    stageOverlayEnabled: {
      type: 'boolean',
      description: 'True if GIF/PNG/video should render in the live chatroom overlay stage.',
    },
    vipOnly: {
      type: 'boolean',
      description: 'Restrict to VIP users if explicitly requested in prompt.',
    },
    svipOnly: {
      type: 'boolean',
      description: 'Restrict to SVIP users if explicitly requested in prompt.',
    },
    cpOnly: {
      type: 'boolean',
      description: 'Restrict to Couple (CP) partners if explicitly requested in prompt.',
    },
    showOnGiftWall: {
      type: 'boolean',
      description: 'Whether eligible to appear on the Gift Wall.',
    },
    interpretationSummary: {
      type: 'string',
      description: 'Brief 1-2 sentence summary confirming how the prompt was mapped into settings.',
    },
  },
  required: [
    'name',
    'coinPrice',
    'category',
    'icon',
    'badge',
    'description',
    'detectedFormat',
    'displayMode',
    'broadcastScope',
    'showSenderReceiverName',
    'bannerStyle',
    'bannerBackground',
    'showSenderDp',
    'showReceiverDp',
    'showSenderName',
    'showReceiverName',
    'customBannerText',
    'frameStyle',
    'durationSeconds',
    'durationMode',
    'videoScale',
    'edgeFade',
    'blendMode',
    'removeBlackBg',
    'fadeInMs',
    'fadeOutSeconds',
    'autoCleanup',
    'soundEnabled',
    'volume',
    'stageOverlayEnabled',
    'vipOnly',
    'svipOnly',
    'cpOnly',
    'showOnGiftWall',
    'interpretationSummary',
  ],
};

function sanitizeInterpretedConfig(raw: Record<string, unknown>, mediaUrl: string) {
  const cleanUrl = String(mediaUrl || '').trim();
  const lowerUrl = cleanUrl.toLowerCase().split('?')[0].split('#')[0];

  const validFormats = ['mp4', 'svga', 'gif', 'png', 'webp', 'mov', 'json', 'vap', 'pag', 'image'];
  let detectedFormat = String(raw.detectedFormat || '').toLowerCase();
  if (lowerUrl.endsWith('.svga')) detectedFormat = 'svga';
  else if (lowerUrl.endsWith('.mp4') || lowerUrl.endsWith('.webm') || lowerUrl.endsWith('.m4v')) detectedFormat = 'mp4';
  else if (lowerUrl.endsWith('.mov')) detectedFormat = 'mov';
  else if (lowerUrl.endsWith('.gif')) detectedFormat = 'gif';
  else if (lowerUrl.endsWith('.png')) detectedFormat = 'png';
  else if (lowerUrl.endsWith('.webp')) detectedFormat = 'webp';
  else if (lowerUrl.endsWith('.json')) detectedFormat = 'json';
  else if (lowerUrl.endsWith('.vap')) detectedFormat = 'vap';
  else if (lowerUrl.endsWith('.pag')) detectedFormat = 'pag';
  else if (!validFormats.includes(detectedFormat)) detectedFormat = 'mp4';

  const clampNum = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };

  const validCategories = ['Popular', 'Classic', 'Luxury', 'Lucky', 'Couple', 'Event', 'VIP'];
  const category = validCategories.includes(String(raw.category)) ? String(raw.category) : 'Popular';

  const displayMode = raw.displayMode === 'half_screen' ? 'half_screen' : 'full_screen';
  const broadcastScope = raw.broadcastScope === 'global' ? 'global' : 'room_only';

  const validBannerStyles = ['romantic_heart', 'luxury_crown', 'default_neon', 'minimal_premium'];
  const bannerStyle = validBannerStyles.includes(String(raw.bannerStyle))
    ? String(raw.bannerStyle)
    : 'luxury_crown';

  const validBannerBgs = ['glass', 'neon', 'royal_gold', 'minimal'];
  const bannerBackground = validBannerBgs.includes(String(raw.bannerBackground))
    ? String(raw.bannerBackground)
    : 'royal_gold';

  const validFrameStyles = ['royal_gold', 'neon_cyber', 'romantic_rose', 'crystal_glass', 'minimal', 'none'];
  const frameStyle = validFrameStyles.includes(String(raw.frameStyle))
    ? String(raw.frameStyle)
    : 'royal_gold';

  const validBlendModes = ['normal', 'screen', 'lighten', 'color-dodge'];
  const blendMode = validBlendModes.includes(String(raw.blendMode))
    ? String(raw.blendMode)
    : detectedFormat === 'mp4' || detectedFormat === 'mov'
    ? 'screen'
    : 'normal';

  const durationSeconds = Number(clampNum(raw.durationSeconds, 6, 1, 24).toFixed(1));
  const validDurationModes = ['auto', '3', '5', '8', '10'];
  const durationMode = validDurationModes.includes(String(raw.durationMode))
    ? String(raw.durationMode)
    : 'auto';

  return {
    name: String(raw.name || 'Custom Gift').trim().slice(0, 50) || 'Custom Gift',
    coinPrice: Math.round(clampNum(raw.coinPrice, 5000, 1, 10000000)),
    category,
    icon: String(raw.icon || '🎁').trim().slice(0, 4) || '🎁',
    badge: String(raw.badge || '').trim().toUpperCase().slice(0, 12),
    description: String(raw.description || '').trim().slice(0, 180),
    detectedFormat,
    displayMode,
    broadcastScope,
    showSenderReceiverName: raw.showSenderReceiverName !== false,
    bannerStyle,
    bannerBackground,
    showSenderDp: raw.showSenderDp !== false,
    showReceiverDp: raw.showReceiverDp !== false,
    showSenderName: raw.showSenderName !== false,
    showReceiverName: raw.showReceiverName !== false,
    customBannerText: String(raw.customBannerText || '').trim().slice(0, 140),
    frameStyle,
    durationSeconds,
    durationMode,
    videoScale: Math.round(clampNum(raw.videoScale, 100, 30, 120)),
    edgeFade: Math.round(
      clampNum(raw.edgeFade, detectedFormat === 'mp4' || detectedFormat === 'mov' ? 45 : 0, 0, 100)
    ),
    blendMode,
    removeBlackBg: Boolean(raw.removeBlackBg ?? blendMode !== 'normal'),
    fadeInMs: Math.round(clampNum(raw.fadeInMs, 350, 0, 2000)),
    fadeOutSeconds: Number(clampNum(raw.fadeOutSeconds, 0.7, 0.2, 3.0).toFixed(2)),
    autoCleanup: raw.autoCleanup !== false,
    soundEnabled: raw.soundEnabled !== false,
    volume: Math.round(clampNum(raw.volume, 90, 0, 100)),
    stageOverlayEnabled: raw.stageOverlayEnabled !== false,
    vipOnly: Boolean(raw.vipOnly),
    svipOnly: Boolean(raw.svipOnly),
    cpOnly: Boolean(raw.cpOnly),
    showOnGiftWall: raw.showOnGiftWall !== false,
    interpretationSummary:
      String(raw.interpretationSummary || '').trim() ||
      'Configured gift fields from prompt and cloud media URL.',
  };
}

const promptInterpretationCache = new Map<string, ReturnType<typeof sanitizeInterpretedConfig>>();

function isDailyQuotaExhausted(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('requests per day') ||
    lower.includes('free tier') ||
    lower.includes('upgrade your tier') ||
    lower.includes('quota') ||
    (lower.includes('429') && /\bplease retry in \d+[hm]/i.test(message))
  );
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  payload: {
    mediaUrl: string;
    prompt: string;
    currentConfig?: Record<string, unknown>;
  }
) {
  const cacheKey = `${payload.mediaUrl.trim()}::${payload.prompt.trim().toLowerCase()}`;
  const cached = promptInterpretationCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const systemInstruction = `You are a gift configuration assistant for the Chatzo live voice chatroom Master Admin Console.
Given a cloud media URL (MP4, SVGA, GIF, PNG, WebP, MOV, JSON) and a natural-language admin prompt, extract and infer the complete gift configuration as strict JSON.
Rules:
1. Extract exact gift name, diamond/coin price (convert "50k" -> 50000, "1 lakh" -> 100000, etc.), category, and badge if stated.
2. Interpret scope: "global", "all rooms", or "worldwide" -> broadcastScope="global"; "room only", "this room", or "local" -> broadcastScope="room_only".
3. Interpret display mode: "half screen", "compact", "banner sized", or "small" -> displayMode="half_screen"; "full screen", "fullscreen", or "stage" -> displayMode="full_screen".
4. Interpret sender/receiver display: if prompt mentions hiding sender/receiver, set showSenderReceiverName=false. Otherwise true, and choose bannerStyle ("luxury_crown", "romantic_heart", "default_neon", "minimal_premium") and bannerBackground ("royal_gold", "neon", "glass", "minimal") matching the tone (e.g. gold/royal/king -> luxury_crown + royal_gold; couple/love/rose -> romantic_heart + neon; cyber/neon -> default_neon + neon; clean/simple -> minimal_premium + minimal).
5. Interpret frameStyle ("royal_gold", "neon_cyber", "romantic_rose", "crystal_glass", "minimal", "none") matching the prompt ("no frame"/"borderless" -> "none").
6. Interpret timing, edge-fade, blend, fade-out, and cleanup:
   - durationSeconds (1..24, e.g. "8 seconds" -> 8; default 6 for MP4/SVGA, 5 for GIF/PNG).
   - edgeFade (0..100, e.g. "strong edge fade" -> 70, "no fade" -> 0, "soft edges" -> 50).
   - blendMode ("screen" or "lighten" when dark/black background removal is requested or for MP4, "normal" for transparent PNG/SVGA/GIF unless glow requested).
   - fadeInMs (e.g. 300..500) and fadeOutSeconds (0.2..3.0, e.g. "smooth 1.2s fade out" -> 1.2, "quick fade" -> 0.4).
   - autoCleanup: true unless explicitly told otherwise, ensuring finished overlays unmount cleanly.
7. If the admin did not specify a field, choose sensible defaults matching the media type and tone, or preserve relevant currentConfig values when appropriate.
8. Return only valid JSON matching the schema.`;

  const userInput = JSON.stringify({
    cloudMediaUrl: payload.mediaUrl,
    adminPrompt: payload.prompt,
    existingDraftValues: payload.currentConfig || null,
  });

  // Prefer gemini-3.5-flash-lite first to avoid exhausting gemini-4-hydrogen's strict 20 RPD Free Tier quota.
  const modelCandidates: Array<{ model: string; thinkingLevel?: 'minimal' | 'low' }> = [
    { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' },
    { model: 'gemini-4-hydrogen', thinkingLevel: 'low' },
  ];

  let lastErr: unknown;

  for (const candidate of modelCandidates) {
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const interaction = await ai.interactions.create({
          model: candidate.model,
          system_instruction: systemInstruction,
          input: `Interpret this Chatzo gift request and return the structured configuration JSON:\n${userInput}`,
          ...(candidate.thinkingLevel
            ? { generation_config: { thinking_level: candidate.thinkingLevel } }
            : {}),
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: GIFT_CONFIG_SCHEMA,
          },
        });

        const rawText = interaction.output_text?.trim();
        if (!rawText) {
          throw new Error('AI returned an empty response.');
        }
        const parsed = JSON.parse(rawText) as Record<string, unknown>;
        const sanitized = sanitizeInterpretedConfig(parsed, payload.mediaUrl);
        if (promptInterpretationCache.size >= 100) {
          const oldestKey = promptInterpretationCache.keys().next().value;
          if (oldestKey) promptInterpretationCache.delete(oldestKey);
        }
        promptInterpretationCache.set(cacheKey, sanitized);
        return sanitized;
      } catch (err: unknown) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);

        // Do not burn retries if daily/free-tier quota is exhausted; move immediately to next model or return error.
        if (isDailyQuotaExhausted(msg)) {
          break;
        }

        const isTransient =
          msg.includes('503') ||
          msg.includes('500') ||
          msg.toLowerCase().includes('unavailable') ||
          msg.toLowerCase().includes('timeout');
        if (!isTransient || attempt === maxAttempts) {
          break;
        }
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt - 1)));
      }
    }
  }

  throw lastErr;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, mode: isDevMode ? 'development' : 'production' });
  });

  app.post('/api/admin/interpret-gift-prompt', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as InterpretGiftRequestBody;
      const mediaUrl = String(body.mediaUrl || '').trim();
      const prompt = String(body.prompt || '').trim();
      const adminUniqueId = String(body.adminUniqueId || '').trim();

      if (adminUniqueId !== '78350001') {
        res.status(403).json({
          error:
            'Access denied: AI gift prompt configuration is restricted strictly to Super Admin ID 78350001.',
        });
        return;
      }

      if (!prompt && !mediaUrl) {
        res.status(400).json({
          error: 'Please provide a cloud media URL and an admin prompt describing the gift.',
        });
        return;
      }
      if (!prompt) {
        res.status(400).json({
          error: 'Please enter a natural-language prompt describing how this gift should look and behave.',
        });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const config = await callGeminiWithRetry(ai, {
        mediaUrl,
        prompt,
        currentConfig: body.currentConfig,
      });

      res.json({
        success: true,
        config,
        interpretationSummary: config.interpretationSummary,
      });
    } catch (err: unknown) {
      const errObj = err as { status?: number; message?: string };
      const rawMessage = errObj?.message || 'Failed to interpret gift prompt.';
      const isQuotaError =
        errObj?.status === 429 ||
        rawMessage.includes('429') ||
        rawMessage.includes('RESOURCE_EXHAUSTED') ||
        isDailyQuotaExhausted(rawMessage);
      const status =
        typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600
          ? errObj.status
          : rawMessage.includes('403') || rawMessage.includes('PERMISSION_DENIED')
          ? 403
          : isQuotaError
          ? 429
          : rawMessage.includes('400') || rawMessage.includes('API_KEY_INVALID')
          ? 400
          : 500;

      const userMessage = isQuotaError
        ? 'Gemini Free Tier rate limit reached. Please wait before retrying or select a billing-enabled API key in Settings > Secrets to increase your quota.'
        : rawMessage;

      console.warn('[interpret-gift-prompt] Request failed:', status, rawMessage);
      res.status(status).json({ error: userMessage });
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');

  if (isDevMode || !fs.existsSync(distIndexPath)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(distIndexPath);
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`[Chatzo Server] Listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Chatzo Server] Failed to start:', err);
  process.exit(1);
});
