import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  X,
  Sparkles,
  CheckCircle2,
  Radio,
  Sliders,
  Headphones,
  Info,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';
import { useApp } from '../../context/AppContext';

interface VoiceTestModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VoiceTestModal: React.FC<VoiceTestModalProps> = ({ isOpen, onClose }) => {
  const { user, showToast } = useApp();

  const [hasMicPermission, setHasMicPermission] = useState<boolean | null>(null);
  const [deviceLabel, setDeviceLabel] = useState<string>('Default Microphone');
  const [volumeLevel, setVolumeLevel] = useState<number>(0);
  const [frequencyBars, setFrequencyBars] = useState<number[]>([15, 20, 30, 20, 15]);
  const [isLoopbackEnabled, setIsLoopbackEnabled] = useState<boolean>(false);
  const [micGain, setMicGain] = useState<number>(100);
  const [noiseSuppression, setNoiseSuppression] = useState<boolean>(true);
  const [peakDetected, setPeakDetected] = useState<boolean>(false);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const loopbackGainRef = useRef<GainNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Initialize Web Audio API and real microphone stream
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;

    const startAudioTest = async () => {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContextClass) {
          setHasMicPermission(false);
          return;
        }

        const audioCtx = new AudioContextClass();
        audioContextRef.current = audioCtx;

        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: noiseSuppression,
            autoGainControl: true,
          },
        });

        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        mediaStreamRef.current = stream;
        setHasMicPermission(true);

        const tracks = stream.getAudioTracks();
        if (tracks.length > 0 && tracks[0].label) {
          setDeviceLabel(tracks[0].label);
        }

        const source = audioCtx.createMediaStreamSource(stream);
        const gainNode = audioCtx.createGain();
        gainNode.gain.value = micGain / 100;
        gainNodeRef.current = gainNode;

        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.75;
        analyserRef.current = analyser;

        source.connect(gainNode);
        gainNode.connect(analyser);

        // Loopback node (muted by default until enabled by user)
        const loopbackGain = audioCtx.createGain();
        loopbackGain.gain.value = 0;
        loopbackGainRef.current = loopbackGain;
        gainNode.connect(loopbackGain);
        loopbackGain.connect(audioCtx.destination);

        // Start real-time analysis loop
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const updateMeters = () => {
          if (!isMounted) return;
          analyser.getByteFrequencyData(dataArray);

          // Calculate average volume
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          const normalizedVol = Math.min(100, Math.round((avg / 128) * 100));
          setVolumeLevel(normalizedVol);

          if (normalizedVol > 85) {
            setPeakDetected(true);
          } else {
            setPeakDetected(false);
          }

          // Compute 5 sample bands
          const step = Math.floor(dataArray.length / 5);
          const bars: number[] = [];
          for (let b = 0; b < 5; b++) {
            const val = dataArray[b * step] || 0;
            bars.push(Math.max(12, Math.round((val / 255) * 100)));
          }
          setFrequencyBars(bars);

          animationFrameRef.current = requestAnimationFrame(updateMeters);
        };

        updateMeters();
      } catch (err: any) {
        console.warn('Microphone access notice in Voice Test:', err);
        if (isMounted) {
          setHasMicPermission(false);
        }
      }
    };

    startAudioTest();

    return () => {
      isMounted = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
    };
  }, [isOpen, noiseSuppression]);

  // Adjust gain when slider changes
  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = micGain / 100;
    }
  }, [micGain]);

  // Adjust loopback when toggled
  useEffect(() => {
    if (loopbackGainRef.current) {
      loopbackGainRef.current.gain.value = isLoopbackEnabled ? 0.75 : 0;
    }
  }, [isLoopbackEnabled]);

  if (!isOpen) return null;

  const handleToggleLoopback = () => {
    soundEngine.playClick();
    const next = !isLoopbackEnabled;
    setIsLoopbackEnabled(next);
    if (next) {
      showToast('🎧 Headphone Loopback Active! Speak to test voice clarity.', 'info');
    }
  };

  const handleSpeakerChime = () => {
    soundEngine.playLevelUp();
    showToast('🔔 Speaker / Headphone chime played!', 'success');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-sm bg-white border border-[#E2E8F0] rounded-3xl p-5 shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-[#0F172A] overflow-hidden">
        {/* Modal Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-sm">
            <Radio className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <h3 className="text-base font-black text-[#0F172A] flex items-center space-x-1.5">
              <span>Broad Voice Test</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#059669]">
                LIVE
              </span>
            </h3>
            <p className="text-[11px] text-[#64748B]">
              Broadcasting mic test &amp; clarity monitor
            </p>
          </div>
        </div>

        {/* Active Device Info */}
        <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl mb-4 flex items-center justify-between">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className={`p-2 rounded-xl ${hasMicPermission ? 'bg-emerald-50 text-[#059669] border border-emerald-200' : 'bg-amber-50 text-[#D97706] border border-amber-200'}`}>
              <Mic className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#0F172A] truncate max-w-[170px]">
                {deviceLabel}
              </div>
              <div className="text-[9px] text-[#64748B] flex items-center space-x-1">
                <span className={`w-1.5 h-1.5 rounded-full ${hasMicPermission ? 'bg-[#10B981]' : 'bg-[#F59E0B]'} animate-ping`} />
                <span>{hasMicPermission ? 'Microphone Active' : 'Checking mic permissions...'}</span>
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="text-[10px] font-mono font-bold text-[#D97706] bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 tabular-nums">
              ID: {user.uniqueId || user.id.replace('u-', '')}
            </span>
          </div>
        </div>

        {/* Real-time Decibel VU Meter */}
        <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#0F172A] flex items-center space-x-1.5">
              <span>Voice Level (आवाज़ स्तर)</span>
              {peakDetected && (
                <span className="text-[9px] font-bold text-[#E11D48] bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                  PEAK 🔥
                </span>
              )}
            </span>
            <span className="text-xs font-mono font-black text-[#0F172A] tabular-nums">
              {volumeLevel}%
            </span>
          </div>

          {/* VU Meter Bars */}
          <div className="w-full h-3 bg-[#E2E8F0] rounded-full overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-75 ${
                volumeLevel > 80
                  ? 'bg-gradient-to-r from-[#10B981] via-[#F59E0B] to-rose-500'
                  : volumeLevel > 40
                  ? 'bg-gradient-to-r from-[#10B981] to-[#F59E0B]'
                  : 'bg-[#10B981]'
              }`}
              style={{ width: `${Math.max(4, volumeLevel)}%` }}
            />
          </div>

          {/* 5-Band Equalizer Frequency Wave */}
          <div className="mt-3 flex items-end justify-center space-x-2 h-10 pt-2 border-t border-[#E2E8F0]">
            {frequencyBars.map((height, i) => (
              <div
                key={i}
                className="w-5 rounded-t-md transition-all duration-75"
                style={{
                  height: `${height}%`,
                  background:
                    height > 75
                      ? 'linear-gradient(to top, #6366F1, #8B5CF6)'
                      : 'linear-gradient(to top, #10B981, #34D399)',
                }}
              />
            ))}
          </div>
          <div className="text-center mt-2 text-[10px] text-[#64748B]">
            Speak into your phone mic to test loudness &amp; clarity
          </div>
        </div>

        {/* Controls & Tools */}
        <div className="space-y-3 mb-4">
          {/* Echo / Loopback Test Button */}
          <button
            type="button"
            onClick={handleToggleLoopback}
            className={`w-full p-2.5 rounded-2xl border text-xs font-bold flex items-center justify-between transition cursor-pointer ${
              isLoopbackEnabled
                ? 'bg-indigo-50 border-[#6366F1] text-[#4F46E5] ring-1 ring-[#6366F1]/30'
                : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#1E293B] hover:bg-[#F1F5F9]'
            }`}
          >
            <div className="flex items-center space-x-2">
              <Headphones className="w-4 h-4 text-[#6366F1] shrink-0" />
              <span>Listen to Yourself (Headphone Loopback)</span>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                isLoopbackEnabled ? 'bg-[#6366F1] text-white' : 'bg-[#E2E8F0] text-[#475569]'
              }`}
            >
              {isLoopbackEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          {/* Gain Boost Slider */}
          <div className="p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl">
            <div className="flex items-center justify-between text-xs font-bold text-[#0F172A] mb-1.5">
              <span className="flex items-center space-x-1.5">
                <Sliders className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>Mic Sensitivity / Gain</span>
              </span>
              <span className="font-mono text-[#D97706] tabular-nums">{micGain}%</span>
            </div>
            <input
              type="range"
              min="50"
              max="200"
              value={micGain}
              onChange={(e) => setMicGain(Number(e.target.value))}
              className="w-full accent-[#6366F1] cursor-pointer h-1.5 bg-[#E2E8F0] rounded-lg"
            />
          </div>

          {/* Speaker Chime Test */}
          <button
            type="button"
            onClick={handleSpeakerChime}
            className="w-full py-2 px-3 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-semibold text-[#1E293B] flex items-center justify-center space-x-2 transition cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-[#6366F1]" />
            <span>Play Speaker Chime Test (स्पीकर टेस्ट)</span>
          </button>
        </div>

        {/* Done / OK Button */}
        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs shadow-md shadow-indigo-500/25 hover:brightness-105 active:scale-98 transition flex items-center justify-center space-x-1.5 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Mic Tested &amp; Ready for Broad! 🎙️</span>
        </button>
      </div>
    </div>
  );
};
