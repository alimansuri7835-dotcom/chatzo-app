import { useEffect, useMemo, useRef, useState } from 'react';
import type { PeerVoiceState } from './voiceAudioMixer';
import type { WaveformColorDef } from '../hooks/useVoiceActivity';

const SILENT_BARS: [number, number, number, number, number] = [0.15, 0.15, 0.15, 0.15, 0.15];

const DEFAULT_SILENT_STATE: PeerVoiceState = {
  isSpeaking: false,
  volume: 0,
  frequencyBars: SILENT_BARS,
};

export interface LocalMicAnalyserSnapshot {
  isSpeaking: boolean;
  volume: number;
  frequencyBars: [number, number, number, number, number];
  colorDef?: WaveformColorDef;
}

let zegoLocalState: PeerVoiceState = { ...DEFAULT_SILENT_STATE };
let analyserLocalState: LocalMicAnalyserSnapshot = {
  isSpeaking: false,
  volume: 0,
  frequencyBars: SILENT_BARS,
};
let mergedLocalState: PeerVoiceState & { colorDef?: WaveformColorDef } = {
  ...DEFAULT_SILENT_STATE,
};

const remoteVoiceMap = new Map<string, PeerVoiceState>();
const localSubscribers = new Set<() => void>();
const keySubscribers = new Map<string, Set<() => void>>();
const allRemoteSubscribers = new Set<() => void>();

function isSilentVoiceState(s?: PeerVoiceState | null): boolean {
  return !s || (!s.isSpeaking && (s.volume || 0) <= 0.001);
}

function recomputeAndNotifyLocal(): void {
  const nextSpeaking = Boolean(zegoLocalState.isSpeaking || analyserLocalState.isSpeaking);
  const nextVolume = nextSpeaking
    ? Math.max(zegoLocalState.volume || 0, analyserLocalState.volume || 0)
    : 0;
  const nextBars =
    zegoLocalState.isSpeaking && !analyserLocalState.isSpeaking
      ? zegoLocalState.frequencyBars
      : analyserLocalState.isSpeaking
      ? analyserLocalState.frequencyBars
      : zegoLocalState.frequencyBars;
  const nextColorDef = analyserLocalState.colorDef;

  const prevSilent = isSilentVoiceState(mergedLocalState);
  const nextSilent = !nextSpeaking && nextVolume <= 0.001;
  if (prevSilent && nextSilent && mergedLocalState.colorDef === nextColorDef) {
    return;
  }

  mergedLocalState = {
    isSpeaking: nextSpeaking,
    volume: nextVolume,
    frequencyBars: nextBars || SILENT_BARS,
    colorDef: nextColorDef,
  };

  localSubscribers.forEach((cb) => {
    try {
      cb();
    } catch {}
  });
}

export function publishLocalVoiceLevel(next: PeerVoiceState): void {
  const prevSilent = isSilentVoiceState(zegoLocalState);
  const nextSilent = isSilentVoiceState(next);
  if (prevSilent && nextSilent) return;

  zegoLocalState = next;
  recomputeAndNotifyLocal();
}

export function publishLocalMicAnalyser(next: LocalMicAnalyserSnapshot): void {
  const prevSilent = !analyserLocalState.isSpeaking && analyserLocalState.volume <= 0.001;
  const nextSilent = !next.isSpeaking && next.volume <= 0.001;
  if (prevSilent && nextSilent && analyserLocalState.colorDef === next.colorDef) {
    return;
  }

  analyserLocalState = next;
  recomputeAndNotifyLocal();
}

export function publishRemoteVoiceLevels(updates: Record<string, PeerVoiceState>): void {
  const changedKeys: string[] = [];

  for (const [key, nextState] of Object.entries(updates)) {
    if (!key) continue;
    const prev = remoteVoiceMap.get(key);
    const prevSilent = isSilentVoiceState(prev);
    const nextSilent = isSilentVoiceState(nextState);
    if (prevSilent && nextSilent) {
      if (prev && nextSilent) {
        remoteVoiceMap.set(key, nextState);
      }
      continue;
    }
    remoteVoiceMap.set(key, nextState);
    changedKeys.push(key);
  }

  if (changedKeys.length === 0) return;

  const notified = new Set<() => void>();
  for (const k of changedKeys) {
    const subs = keySubscribers.get(k);
    if (!subs) continue;
    subs.forEach((cb) => {
      if (!notified.has(cb)) {
        notified.add(cb);
        try {
          cb();
        } catch {}
      }
    });
  }

  if (allRemoteSubscribers.size > 0) {
    allRemoteSubscribers.forEach((cb) => {
      try {
        cb();
      } catch {}
    });
  }
}

export function removeRemoteVoiceKeys(keys: string[]): void {
  const removedActiveKeys: string[] = [];
  for (const k of keys) {
    if (!k) continue;
    const prev = remoteVoiceMap.get(k);
    if (remoteVoiceMap.delete(k) && !isSilentVoiceState(prev)) {
      removedActiveKeys.push(k);
    }
  }
  if (removedActiveKeys.length === 0) return;

  const notified = new Set<() => void>();
  for (const k of removedActiveKeys) {
    const subs = keySubscribers.get(k);
    if (!subs) continue;
    subs.forEach((cb) => {
      if (!notified.has(cb)) {
        notified.add(cb);
        try {
          cb();
        } catch {}
      }
    });
  }
  if (allRemoteSubscribers.size > 0) {
    allRemoteSubscribers.forEach((cb) => {
      try {
        cb();
      } catch {}
    });
  }
}

export function clearVoiceLevels(): void {
  const hadRemote = remoteVoiceMap.size > 0;
  const wasLocalActive = !isSilentVoiceState(mergedLocalState);

  remoteVoiceMap.clear();
  zegoLocalState = { ...DEFAULT_SILENT_STATE };
  analyserLocalState = {
    isSpeaking: false,
    volume: 0,
    frequencyBars: SILENT_BARS,
  };
  mergedLocalState = { ...DEFAULT_SILENT_STATE };

  if (wasLocalActive) {
    localSubscribers.forEach((cb) => {
      try {
        cb();
      } catch {}
    });
  }

  if (hadRemote) {
    const notified = new Set<() => void>();
    keySubscribers.forEach((subs) => {
      subs.forEach((cb) => {
        if (!notified.has(cb)) {
          notified.add(cb);
          try {
            cb();
          } catch {}
        }
      });
    });
    allRemoteSubscribers.forEach((cb) => {
      try {
        cb();
      } catch {}
    });
  }
}

export function getLocalVoiceStateSnapshot(): PeerVoiceState & { colorDef?: WaveformColorDef } {
  return mergedLocalState;
}

export function getRemoteVoiceStateForKeys(keys: string[]): PeerVoiceState | undefined {
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (!k) continue;
    const hit = remoteVoiceMap.get(k);
    if (hit) return hit;
  }
  return undefined;
}

export function hasAnyRemoteVoiceStateKey(keys: Set<string>): boolean {
  for (const k of keys) {
    if (remoteVoiceMap.has(k)) return true;
  }
  return false;
}

export function getAllRemoteVoiceStatesSnapshot(): Record<string, PeerVoiceState> {
  const out: Record<string, PeerVoiceState> = {};
  remoteVoiceMap.forEach((v, k) => {
    out[k] = v;
  });
  return out;
}

export function useLocalVoiceLevel(enabled: boolean = true): PeerVoiceState & { colorDef?: WaveformColorDef } {
  const [snap, setSnap] = useState(() =>
    enabled ? mergedLocalState : { ...DEFAULT_SILENT_STATE }
  );

  useEffect(() => {
    if (!enabled) {
      setSnap({ ...DEFAULT_SILENT_STATE });
      return;
    }
    setSnap(mergedLocalState);
    const onChange = () => setSnap(mergedLocalState);
    localSubscribers.add(onChange);
    return () => {
      localSubscribers.delete(onChange);
    };
  }, [enabled]);

  return snap;
}

export function usePeerVoiceLevel(
  keys: string[],
  enabled: boolean = true
): PeerVoiceState | undefined {
  const keySignature = useMemo(
    () => Array.from(new Set(keys.filter(Boolean))).join('|'),
    [keys]
  );
  const stableKeys = useMemo(
    () => (keySignature ? keySignature.split('|') : []),
    [keySignature]
  );
  const stableKeysRef = useRef(stableKeys);
  stableKeysRef.current = stableKeys;

  const [snap, setSnap] = useState<PeerVoiceState | undefined>(() =>
    enabled && stableKeys.length > 0 ? getRemoteVoiceStateForKeys(stableKeys) : undefined
  );

  useEffect(() => {
    if (!enabled || stableKeys.length === 0) {
      setSnap(undefined);
      return;
    }
    setSnap(getRemoteVoiceStateForKeys(stableKeys));

    const onChange = () => {
      setSnap(getRemoteVoiceStateForKeys(stableKeysRef.current));
    };

    stableKeys.forEach((k) => {
      let set = keySubscribers.get(k);
      if (!set) {
        set = new Set();
        keySubscribers.set(k, set);
      }
      set.add(onChange);
    });

    return () => {
      stableKeys.forEach((k) => {
        const set = keySubscribers.get(k);
        if (set) {
          set.delete(onChange);
          if (set.size === 0) {
            keySubscribers.delete(k);
          }
        }
      });
    };
  }, [enabled, keySignature]);

  return snap;
}

export function useAllRemoteVoiceStates(enabled: boolean = true): Record<string, PeerVoiceState> {
  const [snap, setSnap] = useState<Record<string, PeerVoiceState>>(() =>
    enabled ? getAllRemoteVoiceStatesSnapshot() : {}
  );

  useEffect(() => {
    if (!enabled) {
      setSnap({});
      return;
    }
    setSnap(getAllRemoteVoiceStatesSnapshot());
    const onChange = () => setSnap(getAllRemoteVoiceStatesSnapshot());
    allRemoteSubscribers.add(onChange);
    return () => {
      allRemoteSubscribers.delete(onChange);
    };
  }, [enabled]);

  return snap;
}

export interface SeatVoiceResolvedState {
  isSpeaking: boolean;
  volume: number;
  frequencyBars: [number, number, number, number, number];
  colorDef?: WaveformColorDef;
}

export function useSeatVoiceState(options: {
  isCurrentUser: boolean;
  isMicOn: boolean;
  isLocalStreamPublishing: boolean;
  isSeatMuted: boolean;
  seatIsSpeakingFallback?: boolean;
  userKeys: string[];
  enabled?: boolean;
}): SeatVoiceResolvedState {
  const {
    isCurrentUser,
    isMicOn,
    isLocalStreamPublishing,
    isSeatMuted,
    seatIsSpeakingFallback = false,
    userKeys,
    enabled = true,
  } = options;

  const localState = useLocalVoiceLevel(enabled && isCurrentUser && (isMicOn || isLocalStreamPublishing) && !isSeatMuted);
  const remoteState = usePeerVoiceLevel(userKeys, enabled && !isCurrentUser && !isSeatMuted);

  if (!enabled || isSeatMuted) {
    return DEFAULT_SILENT_STATE;
  }

  if (isCurrentUser) {
    const active = (isMicOn || isLocalStreamPublishing) && !isSeatMuted;
    if (!active) return DEFAULT_SILENT_STATE;
    return {
      isSpeaking: Boolean(localState.isSpeaking),
      volume: localState.isSpeaking ? localState.volume : 0,
      frequencyBars: localState.isSpeaking ? localState.frequencyBars : SILENT_BARS,
      colorDef: localState.colorDef,
    };
  }

  const isOtherSpeaking = Boolean(remoteState?.isSpeaking || seatIsSpeakingFallback);
  return {
    isSpeaking: isOtherSpeaking,
    volume: isOtherSpeaking ? remoteState?.volume ?? 0.55 : 0,
    frequencyBars: isOtherSpeaking && remoteState ? remoteState.frequencyBars : SILENT_BARS,
  };
}
