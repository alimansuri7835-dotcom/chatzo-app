import { useState, useEffect, useRef, useCallback } from 'react';
import { voiceAudioMixer, VOICE_COMMUNICATION_CONSTRAINTS } from '../utils/voiceAudioMixer';

export type VolumeTier = 'whisper' | 'normal' | 'loud' | 'peak';

export interface WaveformColorDef {
  tier: VolumeTier;
  label: string;
  primaryColor: string; // Hex color for avatar ring & accents
  glowColor: string; // rgba glow for drop-shadows & halos
  ringBorder: string; // Tailwind border class
  ringGlow: string; // rgba color for acoustic rings
  barGradient: string; // Tailwind gradient for equalizer bars
  badgeBg: string; // Tailwind background & border class
  badgeText: string; // Tailwind text color
  arcStroke: string; // Hex color for SVG acoustic arcs
  hue: number; // HSL hue degree (185 = Cyan, 150 = Emerald, 45 = Amber, 335 = Pink)
}

export interface VoiceActivityState {
  isSpeaking: boolean;
  volume: number; // 0 to 1 real-time voice volume
  intensity: number; // 0 to 1 smoothed animation intensity
  volumeTier: VolumeTier;
  colorDef: WaveformColorDef;
  frequencyBars: [number, number, number, number, number]; // 5 normalized frequency bands
  isUsingRealMic: boolean;
  micPermission: 'prompt' | 'granted' | 'denied' | 'unsupported';
  toggleManualSpeechTest: () => void;
  isManualTesting: boolean;
  manualTestTier: VolumeTier;
  cycleManualTestTier: () => void;
}

/**
 * Returns dynamic color definitions and styling based on voice volume level:
 * - Whisper (< 0.28): Cool neon Cyan & Aqua
 * - Normal (0.28 - 0.58): Vibrant Electric Emerald & Lime
 * - Loud (0.58 - 0.80): Radiant Solar Gold & Amber
 * - Peak (>= 0.80): Ultra High Voltage Hot Pink & Crimson Flame
 */
export function getWaveformColorForVolume(vol: number): WaveformColorDef {
  if (vol < 0.28) {
    return {
      tier: 'whisper',
      label: 'Soft',
      primaryColor: '#06b6d4',
      glowColor: 'rgba(6, 182, 212, 0.65)',
      ringBorder: 'border-cyan-400',
      ringGlow: 'rgba(34, 211, 238, 0.5)',
      barGradient: 'from-cyan-400 via-teal-300 to-sky-300',
      badgeBg: 'bg-cyan-950/90 border-cyan-400/80 text-cyan-300',
      badgeText: 'text-cyan-300',
      arcStroke: '#22d3ee',
      hue: 185,
    };
  } else if (vol < 0.58) {
    return {
      tier: 'normal',
      label: 'Speaking',
      primaryColor: '#10b981',
      glowColor: 'rgba(16, 185, 129, 0.75)',
      ringBorder: 'border-emerald-400',
      ringGlow: 'rgba(52, 211, 153, 0.6)',
      barGradient: 'from-emerald-400 via-teal-300 to-cyan-400',
      badgeBg: 'bg-emerald-950/90 border-emerald-400/80 text-emerald-300',
      badgeText: 'text-emerald-300',
      arcStroke: '#34d399',
      hue: 150,
    };
  } else if (vol < 0.80) {
    return {
      tier: 'loud',
      label: 'Loud',
      primaryColor: '#f59e0b',
      glowColor: 'rgba(245, 158, 11, 0.85)',
      ringBorder: 'border-amber-400',
      ringGlow: 'rgba(251, 191, 36, 0.7)',
      barGradient: 'from-amber-400 via-orange-400 to-yellow-300',
      badgeBg: 'bg-amber-950/90 border-amber-400/80 text-amber-300',
      badgeText: 'text-amber-300',
      arcStroke: '#fbbf24',
      hue: 45,
    };
  } else {
    return {
      tier: 'peak',
      label: 'Peak 🔥',
      primaryColor: '#ec4899',
      glowColor: 'rgba(236, 72, 153, 0.95)',
      ringBorder: 'border-pink-500',
      ringGlow: 'rgba(244, 63, 94, 0.85)',
      barGradient: 'from-rose-500 via-pink-500 to-fuchsia-400',
      badgeBg: 'bg-rose-950/95 border-pink-400 text-pink-200 shadow-[0_0_15px_rgba(236,72,153,0.8)]',
      badgeText: 'text-pink-300',
      arcStroke: '#f43f5e',
      hue: 335,
    };
  }
}

const MANUAL_TIERS: VolumeTier[] = ['whisper', 'normal', 'loud', 'peak'];
const TIER_VOLUMES: Record<VolumeTier, number> = {
  whisper: 0.22,
  normal: 0.45,
  loud: 0.68,
  peak: 0.92,
};

/**
 * Dynamic Hook to detect voice activity, real-time frequency data,
 * and volume-dependent color & intensity from the user's active microphone
 * in Party Room audio chat, using the Web Audio API.
 */
export function useVoiceActivity(
  enabled: boolean,
  sharedStream?: MediaStream | null
): VoiceActivityState {
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0);
  const [intensity, setIntensity] = useState<number>(0);
  const [volumeTier, setVolumeTier] = useState<VolumeTier>('normal');
  const [colorDef, setColorDef] = useState<WaveformColorDef>(getWaveformColorForVolume(0.45));
  const [frequencyBars, setFrequencyBars] = useState<[number, number, number, number, number]>([
    0.15, 0.15, 0.15, 0.15, 0.15,
  ]);
  const [isUsingRealMic, setIsUsingRealMic] = useState<boolean>(false);
  const [micPermission, setMicPermission] = useState<'prompt' | 'granted' | 'denied' | 'unsupported'>('prompt');
  const [isManualTesting, setIsManualTesting] = useState<boolean>(false);
  const [manualTestTier, setManualTestTier] = useState<VolumeTier>('normal');

  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const ownedStreamRef = useRef<MediaStream | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const simIntervalRef = useRef<number | null>(null);
  const smoothedVolRef = useRef<number>(0);

  const toggleManualSpeechTest = useCallback(() => {
    setIsManualTesting((prev) => {
      const next = !prev;
      if (next) {
        setIsSpeaking(true);
      }
      return next;
    });
  }, []);

  const cycleManualTestTier = useCallback(() => {
    setManualTestTier((current) => {
      const nextIdx = (MANUAL_TIERS.indexOf(current) + 1) % MANUAL_TIERS.length;
      const nextTier = MANUAL_TIERS[nextIdx];
      const targetVol = TIER_VOLUMES[nextTier];
      setVolume(targetVol);
      setIntensity(targetVol);
      setVolumeTier(nextTier);
      setColorDef(getWaveformColorForVolume(targetVol));

      if (nextTier === 'whisper') {
        setFrequencyBars([0.3, 0.45, 0.55, 0.35, 0.25]);
      } else if (nextTier === 'normal') {
        setFrequencyBars([0.45, 0.7, 0.85, 0.6, 0.4]);
      } else if (nextTier === 'loud') {
        setFrequencyBars([0.65, 0.88, 0.98, 0.82, 0.58]);
      } else {
        setFrequencyBars([0.9, 1.0, 1.0, 0.95, 0.85]);
      }
      return nextTier;
    });
  }, []);

  useEffect(() => {
    if (!enabled && !isManualTesting) {
      setIsSpeaking(false);
      setVolume(0);
      setIntensity(0);
      setVolumeTier('normal');
      setColorDef(getWaveformColorForVolume(0.45));
      setFrequencyBars([0.15, 0.15, 0.15, 0.15, 0.15]);
      setIsUsingRealMic(false);
      smoothedVolRef.current = 0;

      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (simIntervalRef.current) {
        window.clearInterval(simIntervalRef.current);
        simIntervalRef.current = null;
      }
      if (sourceNodeRef.current) {
        try {
          sourceNodeRef.current.disconnect();
        } catch {}
        sourceNodeRef.current = null;
      }
      if (ownedStreamRef.current) {
        ownedStreamRef.current.getTracks().forEach((track) => track.stop());
        ownedStreamRef.current = null;
      }
      return;
    }

    if (isManualTesting) {
      const targetVol = TIER_VOLUMES[manualTestTier];
      setIsSpeaking(true);
      setVolume(targetVol);
      setIntensity(targetVol);
      setVolumeTier(manualTestTier);
      setColorDef(getWaveformColorForVolume(targetVol));
      return;
    }

    let isMounted = true;

    const initMic = async () => {
      try {
        let activeStream: MediaStream | null = null;

        // Reuse the existing WebRTC localStream if active so Android WebView
        // never opens two competing hardware getUserMedia sessions!
        if (sharedStream && sharedStream.getAudioTracks().length > 0) {
          activeStream = sharedStream;
        } else if (navigator?.mediaDevices?.getUserMedia) {
          const fallbackStream = await navigator.mediaDevices.getUserMedia(
            VOICE_COMMUNICATION_CONSTRAINTS
          );
          if (!isMounted) {
            fallbackStream.getTracks().forEach((t) => t.stop());
            return;
          }
          ownedStreamRef.current = fallbackStream;
          activeStream = fallbackStream;
        } else {
          setMicPermission('unsupported');
          setIsSpeaking(false);
          setVolume(0);
          setIntensity(0);
          return;
        }

        setMicPermission('granted');
        setIsUsingRealMic(true);

        const ctx = voiceAudioMixer.initAudioSession();
        if (!ctx) {
          setIsSpeaking(false);
          setVolume(0);
          setIntensity(0);
          return;
        }

        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }

        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.45;
        analyserRef.current = analyser;

        const source = ctx.createMediaStreamSource(activeStream);
        source.connect(analyser);
        sourceNodeRef.current = source;

        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        const timeDomainArray = new Uint8Array(analyser.fftSize);

        let lastSpeakingTime = 0;
        let prevPublishedSpeaking = false;
        let prevPublishedVol = 0;

        const pollVoiceActivity = () => {
          if (!isMounted || !analyserRef.current) return;

          if (ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
          }

          // Ensure track is enabled and unmuted before detecting voice activity
          const audioTracks = activeStream ? activeStream.getAudioTracks() : [];
          const hasEnabledTrack =
            audioTracks.length > 0 &&
            audioTracks.some((t) => t.enabled && t.readyState === 'live');
          if (!hasEnabledTrack) {
            if (prevPublishedSpeaking || prevPublishedVol > 0) {
              prevPublishedSpeaking = false;
              prevPublishedVol = 0;
              setIsSpeaking(false);
              setVolume(0);
              setIntensity(0);
              setFrequencyBars([0.15, 0.15, 0.15, 0.15, 0.15]);
            }
            return;
          }

          // 1. Read frequency spectrum across human voice bands (~150Hz–3000Hz)
          analyserRef.current.getByteFrequencyData(dataArray);
          let speechSum = 0;
          let speechBinsCount = 0;
          for (let i = 1; i < Math.min(22, bufferLength); i++) {
            speechSum += dataArray[i];
            speechBinsCount++;
          }
          const rawAvg = speechSum / (speechBinsCount || 1);
          const freqVol = Math.max(0, (rawAvg - 8) / 85);

          // 2. Read TimeDomain RMS waveform amplitude (reliable on mobile mics with AGC)
          analyserRef.current.getByteTimeDomainData(timeDomainArray);
          let sumSq = 0;
          for (let i = 0; i < timeDomainArray.length; i++) {
            const norm = (timeDomainArray[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / (timeDomainArray.length || 1));
          const rmsVol = rms > 0.022 ? (rms - 0.018) * 4.5 : 0;

          const clampedVol = Math.min(1.0, Math.max(freqVol, rmsVol));
          smoothedVolRef.current = smoothedVolRef.current * 0.4 + clampedVol * 0.6;
          const currentVol = smoothedVolRef.current;

          const now = Date.now();
          const speechThreshold = 0.11;

          if (currentVol > speechThreshold) {
            lastSpeakingTime = now;
            const roundedVol = Math.round(currentVol * 10) / 10;
            if (!prevPublishedSpeaking || Math.abs(roundedVol - prevPublishedVol) >= 0.15) {
              prevPublishedSpeaking = true;
              prevPublishedVol = roundedVol;
              setIsSpeaking(true);
              setVolume(roundedVol);
              setIntensity(Math.min(1.0, roundedVol * 1.1));
              const resolvedColor = getWaveformColorForVolume(roundedVol);
              setVolumeTier(resolvedColor.tier);
              setColorDef(resolvedColor);
              const b1 = Math.max(0.2, Math.min(1.0, (dataArray[1] || 0) / 255 + 0.14));
              const b2 = Math.max(0.24, Math.min(1.0, (dataArray[3] || 0) / 255 + 0.18));
              const b3 = Math.max(0.28, Math.min(1.0, (dataArray[6] || 0) / 255 + 0.22));
              const b4 = Math.max(0.22, Math.min(1.0, (dataArray[11] || 0) / 255 + 0.16));
              const b5 = Math.max(0.18, Math.min(1.0, (dataArray[17] || 0) / 255 + 0.12));
              setFrequencyBars([b1, b2, b3, b4, b5]);
            }
          } else if (now - lastSpeakingTime > 260) {
            if (prevPublishedSpeaking || prevPublishedVol > 0) {
              prevPublishedSpeaking = false;
              prevPublishedVol = 0;
              setIsSpeaking(false);
              setVolume(0);
              setIntensity(0);
              setFrequencyBars([0.15, 0.15, 0.15, 0.15, 0.15]);
            }
          }
        };

        // 180ms throttled voice polling keeps chatroom UI silky-fast with zero 60fps React lag
        simIntervalRef.current = window.setInterval(pollVoiceActivity, 180);
      } catch (err) {
        console.warn('Microphone permission unavailable:', err);
        setMicPermission('denied');
        setIsUsingRealMic(false);
        setIsSpeaking(false);
        setVolume(0);
        setIntensity(0);
      }
    };

    // Realistic speech simulation fallback:
    // Cycles through conversational phases with varying volume intensity (soft, normal, loud bursts)
    let simPhase = 0; // 0 = soft, 1 = normal, 2 = loud, 3 = pause
    let nextPhaseTime = Date.now() + 2400;

    const applySimulatedStep = () => {
      const now = Date.now();
      if (now > nextPhaseTime) {
        simPhase = (simPhase + 1) % 4;
        const durations = [2400, 3200, 1800, 600];
        nextPhaseTime = now + durations[simPhase];
      }

      if (simPhase !== 3) {
        setIsSpeaking(true);
        const t = now * 0.009;

        // Base volume according to simulated phase
        let baseVol = 0.45;
        if (simPhase === 0) baseVol = 0.22; // whisper / soft
        if (simPhase === 1) baseVol = 0.48; // normal speaking
        if (simPhase === 2) baseVol = 0.76; // loud emphasis burst

        // Add organic micro-fluctuations
        const volFluctuation = Math.sin(t * 2.2) * 0.08 + Math.cos(t * 3.7) * 0.05;
        const simVol = Math.max(0.12, Math.min(0.98, baseVol + volFluctuation));

        setVolume(simVol);
        setIntensity(simVol);

        const resolvedColor = getWaveformColorForVolume(simVol);
        setVolumeTier(resolvedColor.tier);
        setColorDef(resolvedColor);

        // Generate frequency bar animations based on volume
        const barScale = 0.5 + simVol * 0.6;
        const b1 = Math.max(0.2, (0.35 + Math.sin(t * 1.8) * 0.3) * barScale);
        const b2 = Math.max(0.25, (0.6 + Math.cos(t * 2.4) * 0.3) * barScale);
        const b3 = Math.max(0.3, (0.8 + Math.sin(t * 3.1) * 0.2) * barScale);
        const b4 = Math.max(0.22, (0.55 + Math.cos(t * 2.1) * 0.3) * barScale);
        const b5 = Math.max(0.18, (0.35 + Math.sin(t * 3.6) * 0.25) * barScale);

        setFrequencyBars([
          Math.min(1.0, b1),
          Math.min(1.0, b2),
          Math.min(1.0, b3),
          Math.min(1.0, b4),
          Math.min(1.0, b5),
        ]);
      } else {
        // Brief pause between sentences
        setIsSpeaking(false);
        setVolume(0.04);
        setIntensity(0.02);
        setFrequencyBars([0.15, 0.15, 0.15, 0.15, 0.15]);
      }
    };

    const startSpeechSimulation = () => {
      if (simIntervalRef.current) return;
      simIntervalRef.current = window.setInterval(applySimulatedStep, 70);
    };

    initMic();

    return () => {
      isMounted = false;
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (simIntervalRef.current) {
        window.clearInterval(simIntervalRef.current);
        simIntervalRef.current = null;
      }
      if (sourceNodeRef.current) {
        try {
          sourceNodeRef.current.disconnect();
        } catch {}
        sourceNodeRef.current = null;
      }
      if (ownedStreamRef.current) {
        ownedStreamRef.current.getTracks().forEach((track) => track.stop());
        ownedStreamRef.current = null;
      }
    };
  }, [enabled, isManualTesting, manualTestTier, sharedStream]);

  return {
    isSpeaking,
    volume,
    intensity,
    volumeTier,
    colorDef,
    frequencyBars,
    isUsingRealMic,
    micPermission,
    toggleManualSpeechTest,
    isManualTesting,
    manualTestTier,
    cycleManualTestTier,
  };
}
