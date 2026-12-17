import { useState, useEffect, useRef, useCallback } from 'react';
import { ZegoExpressEngine } from 'zego-express-engine-webrtc';
import type { ZegoSoundLevelInfo, ZegoStreamList } from 'zego-express-engine-webrtc/sdk/code/zh/ZegoExpressEntity.web';
import type { Seat } from '../types';
import type { PeerVoiceState } from '../utils/voiceAudioMixer';
import { voiceAudioMixer } from '../utils/voiceAudioMixer';
import { generateZegoToken04 } from '../utils/zegoToken04';
import {
  clearVoiceLevels,
  publishLocalVoiceLevel,
  publishRemoteVoiceLevels,
  removeRemoteVoiceKeys,
} from '../utils/voiceLevelStore';

export type MicPermissionStatus = 'prompt' | 'granted' | 'denied' | 'unavailable';

export interface ZegoSignalPayload {
  type: 'seat-mute' | 'seat-kick' | 'leave' | string;
  targetId?: string;
  seatIndex?: number;
  isMuted?: boolean;
  [key: string]: any;
}

export interface UseZegoVoiceOptions {
  roomId?: string | null;
  userId?: string | null;
  userUniqueId?: string | null;
  userName?: string | null;
  mySeatIndex: number | null;
  seats?: Seat[];
  onForceMutedByAdmin?: () => void;
  onKickedFromSeatByAdmin?: () => void;
}

const DEFAULT_APP_ID_FALLBACK = '[APNA_ZEGO_APP_ID_YAHAN_DALEIN]';
const DEFAULT_SERVER_SECRET_FALLBACK = '[APNA_ZEGO_SERVER_SECRET_YAHAN_DALEIN]';
const ZEGO_AUDIO_CONTAINER_ID = 'chatzo-zego-audio-container';

// Module-level singleton ZegoExpressEngine so both PWA browsers and Capacitor Android builds
// share one clean engine instance without duplicate allocations.
let zegoEngineSingleton: ZegoExpressEngine | null = null;
let singletonAppId: number | null = null;

function resolveZegoCredentials(): {
  appID: number;
  serverSecret: string;
  serverUrls: string[];
  isConfigured: boolean;
} {
  const rawAppId = String(
    import.meta.env.VITE_ZEGO_APP_ID ?? DEFAULT_APP_ID_FALLBACK
  ).trim();
  const rawSecret = String(
    import.meta.env.VITE_ZEGO_SERVER_SECRET ?? DEFAULT_SERVER_SECRET_FALLBACK
  ).trim();
  const customServer = String(import.meta.env.VITE_ZEGO_SERVER_URL ?? '').trim();

  const parsedAppId = Number(rawAppId);
  const hasPlaceholder =
    !rawAppId ||
    rawAppId.includes('APNA_ZEGO') ||
    !rawSecret ||
    rawSecret.includes('APNA_ZEGO');

  const isConfigured =
    !hasPlaceholder && Number.isInteger(parsedAppId) && parsedAppId > 0 && rawSecret.length >= 16;

  const serverUrls = customServer
    ? [customServer]
    : isConfigured
    ? [
        `wss://webliveroom${parsedAppId}-api.zegocloud.com/ws`,
        `wss://webliveroom${parsedAppId}-api.zego.im/ws`,
      ]
    : [];

  return {
    appID: isConfigured ? parsedAppId : 0,
    serverSecret: rawSecret,
    serverUrls,
    isConfigured,
  };
}

function getOrCreateZegoEngine(
  appID: number,
  serverUrls: string[]
): ZegoExpressEngine | null {
  if (!Number.isInteger(appID) || appID <= 0 || serverUrls.length === 0) {
    return null;
  }

  if (zegoEngineSingleton && singletonAppId === appID) {
    return zegoEngineSingleton;
  }

  if (zegoEngineSingleton && singletonAppId !== appID) {
    try {
      zegoEngineSingleton.destroyEngine();
    } catch {}
    zegoEngineSingleton = null;
    singletonAppId = null;
  }

  try {
    try {
      ZegoExpressEngine.presetLogConfig({
        logLevel: 'disable',
        remoteLogLevel: 'disable',
      });
    } catch {}

    // Scenario 7 = HighQualityChatroom (optimized for multi-speaker voice rooms)
    const engine = new ZegoExpressEngine(appID, serverUrls, { scenario: 7 });
    try {
      engine.setDebugVerbose(false);
    } catch {}
    try {
      engine.setLogConfig({
        logLevel: 'disable',
        remoteLogLevel: 'disable',
      });
    } catch {}
    try {
      engine.setRoomScenario(7 as any);
    } catch {}

    zegoEngineSingleton = engine;
    singletonAppId = appID;
    return engine;
  } catch (err) {
    console.warn('[ZegoVoice] Failed to initialize ZegoExpressEngine:', err);
    return null;
  }
}

function sanitizeZegoId(raw: string, fallbackPrefix: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned || fallbackPrefix;
}

function ensureAudioContainer(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let container = document.getElementById(ZEGO_AUDIO_CONTAINER_ID);
  if (!container) {
    container = document.createElement('div');
    container.id = ZEGO_AUDIO_CONTAINER_ID;
    // Fixed 0x0 visually hidden container (avoid display:none so mobile browsers never suspend <audio>)
    container.style.cssText =
      'position:fixed;width:0;height:0;overflow:hidden;opacity:0;pointer-events:none;left:-9999px;top:-9999px;';
    container.setAttribute('aria-hidden', 'true');
    document.body.appendChild(container);
  }
  return container;
}

function buildVoiceBars(volume: number, phaseOffset: number): [number, number, number, number, number] {
  if (volume <= 0.04) {
    return [0.15, 0.15, 0.15, 0.15, 0.15];
  }
  const t = Date.now() * 0.011 + phaseOffset;
  const clamp = (v: number) => Math.max(0.18, Math.min(1.0, v));
  return [
    clamp(0.2 + volume * (0.45 + 0.25 * Math.sin(t))),
    clamp(0.26 + volume * (0.65 + 0.25 * Math.cos(t * 1.3))),
    clamp(0.32 + volume * (0.78 + 0.2 * Math.sin(t * 1.7))),
    clamp(0.24 + volume * (0.6 + 0.25 * Math.cos(t * 1.1))),
    clamp(0.18 + volume * (0.42 + 0.22 * Math.sin(t * 2.0))),
  ];
}

export function useZegoVoice({
  roomId,
  userId,
  userUniqueId,
  userName,
  mySeatIndex,
  seats,
  onForceMutedByAdmin,
  onKickedFromSeatByAdmin,
}: UseZegoVoiceOptions) {
  const [isMicOn, setIsMicOn] = useState<boolean>(false);
  const [isLocalStreamPublishing, setIsLocalStreamPublishing] = useState<boolean>(false);
  const [isSpeakerOn, setIsSpeakerOnState] = useState<boolean>(true);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [activeRemotePeers, setActiveRemotePeers] = useState<
    Array<{ streamId: string; zegoUserId: string; userName?: string }>
  >([]);
  const [peerLatencies, setPeerLatencies] = useState<Record<string, number>>({});
  // Static fallback references so AppContext consumers do not re-render on 5-10Hz sound level updates
  const remoteVoiceStatesRef = useRef<Record<string, PeerVoiceState>>({});
  const localSoundLevelRef = useRef<PeerVoiceState>({
    isSpeaking: false,
    volume: 0,
    frequencyBars: [0.15, 0.15, 0.15, 0.15, 0.15],
  });
  const [isPlaybackBlocked, setIsPlaybackBlocked] = useState<boolean>(false);
  const [micPermissionStatus, setMicPermissionStatus] = useState<MicPermissionStatus>('prompt');
  const [micPermissionError, setMicPermissionError] = useState<string | null>(null);

  const engineRef = useRef<ZegoExpressEngine | null>(null);
  const loggedInRoomRef = useRef<string | null>(null);
  const loginPromiseRef = useRef<Promise<boolean> | null>(null);
  const isRoomConnectedRef = useRef<boolean>(false);

  const localStreamRef = useRef<MediaStream | null>(null);
  const publishedStreamIdRef = useRef<string | null>(null);
  const isPublishingRef = useRef<boolean>(false);
  const isMicOnRef = useRef<boolean>(false);
  const isSpeakerOnRef = useRef<boolean>(true);

  const mySeatIndexRef = useRef<number | null>(mySeatIndex);
  const seatsRef = useRef<Seat[]>(seats || []);
  const roomIdRef = useRef<string | null>(roomId || null);
  const userIdRef = useRef<string | null>(userId || null);
  const userUniqueIdRef = useRef<string | null>(userUniqueId || null);
  const userNameRef = useRef<string>(userName || 'Chatzo User');

  const onForceMutedRef = useRef(onForceMutedByAdmin);
  const onKickedRef = useRef(onKickedFromSeatByAdmin);
  onForceMutedRef.current = onForceMutedByAdmin;
  onKickedRef.current = onKickedFromSeatByAdmin;

  // Remote audio playback registry keyed by Zego streamID
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const remoteAudioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const streamOwnerUserIdRef = useRef<Map<string, string>>(new Map());
  const streamOwnerNameRef = useRef<Map<string, string>>(new Map());
  const mutedPeerIdsRef = useRef<Set<string>>(new Set());
  const lastRemoteSpeakingAtRef = useRef<Map<string, number>>(new Map());
  const lastLocalSpeakingAtRef = useRef<number>(0);

  mySeatIndexRef.current = mySeatIndex;
  seatsRef.current = seats || [];
  roomIdRef.current = roomId || null;
  userIdRef.current = userId || null;
  userUniqueIdRef.current = userUniqueId || null;
  userNameRef.current = userName || 'Chatzo User';

  // Prefer Chatzo 8-digit uniqueId (e.g. "78350001") for Zego userID; fallback to sanitized uid
  const resolveLocalZegoUserId = useCallback((): string => {
    const uid = (userUniqueIdRef.current || '').trim();
    if (uid) return sanitizeZegoId(uid, 'user');
    return sanitizeZegoId(userIdRef.current || 'guest', 'guest');
  }, []);

  const buildSelfStreamId = useCallback(
    (activeRoomId: string, zegoUid: string): string => {
      const safeRoom = sanitizeZegoId(activeRoomId, 'room');
      const safeUser = sanitizeZegoId(zegoUid, 'user');
      return `${safeRoom}_${safeUser}`.slice(0, 128);
    },
    []
  );

  // Given a Zego streamID or remote Zego userID, find all matching app identifiers
  // (seat.user.id, seat.user.uniqueId, and Zego stream userID) so UI voice rings always match.
  const resolveAppUserKeysForStream = useCallback(
    (streamID: string, explicitZegoUid?: string): string[] => {
      const keys = new Set<string>();
      const knownOwner = explicitZegoUid || streamOwnerUserIdRef.current.get(streamID);
      if (knownOwner) {
        keys.add(knownOwner);
      }

      const activeRoom = roomIdRef.current;
      let parsedFromStreamId = '';
      if (activeRoom) {
        const prefix = `${sanitizeZegoId(activeRoom, 'room')}_`;
        if (streamID.startsWith(prefix)) {
          parsedFromStreamId = streamID.slice(prefix.length);
          if (parsedFromStreamId) keys.add(parsedFromStreamId);
        }
      }

      const candidateLookup = knownOwner || parsedFromStreamId;
      for (const s of seatsRef.current) {
        if (!s) continue;
        const su = s.user;
        const rawId = su?.id || s.uid || '';
        const rawUnique = su?.uniqueId || s.userId || '';
        if (!rawId && !rawUnique) continue;
        const cleanUid = rawUnique ? sanitizeZegoId(rawUnique, '') : '';
        const cleanId = rawId ? sanitizeZegoId(rawId, '') : '';
        if (
          (candidateLookup &&
            (candidateLookup === rawUnique ||
              candidateLookup === rawId ||
              candidateLookup === cleanUid ||
              candidateLookup === cleanId)) ||
          (rawUnique && streamID.endsWith(`_${rawUnique}`)) ||
          (cleanUid && streamID.endsWith(`_${cleanUid}`)) ||
          (cleanId && streamID.endsWith(`_${cleanId}`))
        ) {
          if (rawId) keys.add(rawId);
          if (rawUnique) keys.add(rawUnique);
        }
      }

      return Array.from(keys);
    },
    []
  );

  const rebuildActiveRemotePeers = useCallback(() => {
    const activeRoom = roomIdRef.current;
    const prefix = activeRoom ? `${sanitizeZegoId(activeRoom, 'room')}_` : '';
    const peers: Array<{ streamId: string; zegoUserId: string; userName?: string }> = [];
    remoteStreamsRef.current.forEach((_stream, sid) => {
      let zUid = streamOwnerUserIdRef.current.get(sid) || '';
      if (!zUid && prefix && sid.startsWith(prefix)) {
        zUid = sid.slice(prefix.length);
      }
      if (!zUid) {
        const lastUnderscore = sid.lastIndexOf('_');
        zUid = lastUnderscore >= 0 ? sid.slice(lastUnderscore + 1) : sid;
      }
      peers.push({
        streamId: sid,
        zegoUserId: zUid,
        userName: streamOwnerNameRef.current.get(sid),
      });
    });
    setActiveRemotePeers(peers);
  }, []);

  const isAnyPeerStreamMuted = useCallback((appKeys: string[]): boolean => {
    for (const k of appKeys) {
      if (mutedPeerIdsRef.current.has(k)) return true;
    }
    return false;
  }, []);

  const syncRemoteAudioElementsMute = useCallback(() => {
    const globalMuted = !isSpeakerOnRef.current;
    remoteAudioElsRef.current.forEach((audioEl, streamID) => {
      const keys = resolveAppUserKeysForStream(streamID);
      const peerMuted = isAnyPeerStreamMuted(keys);
      const shouldMute = globalMuted || peerMuted;
      audioEl.muted = shouldMute;
      audioEl.volume = shouldMute ? 0 : 1.0;
    });
  }, [isAnyPeerStreamMuted, resolveAppUserKeysForStream]);

  const stopPlayingRemoteStream = useCallback((streamID: string) => {
    const zg = engineRef.current || zegoEngineSingleton;
    if (zg) {
      try {
        zg.stopPlayingStream(streamID);
      } catch {}
    }

    const audioEl = remoteAudioElsRef.current.get(streamID);
    if (audioEl) {
      try {
        audioEl.pause();
        audioEl.srcObject = null;
        audioEl.remove();
      } catch {}
      remoteAudioElsRef.current.delete(streamID);
    }

    const ownerUid = streamOwnerUserIdRef.current.get(streamID);
    streamOwnerUserIdRef.current.delete(streamID);
    streamOwnerNameRef.current.delete(streamID);
    remoteStreamsRef.current.delete(streamID);

    const record: Record<string, MediaStream> = {};
    remoteStreamsRef.current.forEach((stream, sid) => {
      const mappedUid = streamOwnerUserIdRef.current.get(sid) || sid;
      record[mappedUid] = stream;
    });
    setRemoteStreams(record);
    rebuildActiveRemotePeers();

    if (ownerUid) {
      const keys = resolveAppUserKeysForStream(streamID, ownerUid);
      removeRemoteVoiceKeys(keys);
    }
  }, [rebuildActiveRemotePeers, resolveAppUserKeysForStream]);

  const startPlayingRemoteStream = useCallback(
    async (streamID: string, remoteZegoUserId?: string, remoteUserName?: string) => {
      const zg = engineRef.current || zegoEngineSingleton;
      if (!zg || !streamID) return;

      // Never play our own outgoing stream
      const selfUid = resolveLocalZegoUserId();
      if (
        streamID === publishedStreamIdRef.current ||
        (remoteZegoUserId && remoteZegoUserId === selfUid)
      ) {
        return;
      }

      if (remoteZegoUserId) {
        streamOwnerUserIdRef.current.set(streamID, remoteZegoUserId);
      }
      if (remoteUserName) {
        streamOwnerNameRef.current.set(streamID, remoteUserName);
      }

      // Avoid duplicate concurrent pull if already attached with live tracks
      const existingEl = remoteAudioElsRef.current.get(streamID);
      const existingStream = remoteStreamsRef.current.get(streamID);
      if (
        existingEl &&
        existingStream &&
        existingStream.getAudioTracks().some((t) => t.readyState === 'live')
      ) {
        syncRemoteAudioElementsMute();
        rebuildActiveRemotePeers();
        return;
      }

      try {
        const mediaStream = await zg.startPlayingStream(streamID, {
          video: false,
          audio: true,
          enableLowLatency: true,
        });

        // Verify we are still in the same room after async await
        if (!loggedInRoomRef.current) {
          try {
            zg.stopPlayingStream(streamID);
          } catch {}
          return;
        }

        remoteStreamsRef.current.set(streamID, mediaStream);

        const record: Record<string, MediaStream> = {};
        remoteStreamsRef.current.forEach((st, sid) => {
          const mappedUid = streamOwnerUserIdRef.current.get(sid) || sid;
          record[mappedUid] = st;
        });
        setRemoteStreams(record);
        rebuildActiveRemotePeers();

        const container = ensureAudioContainer();
        let audioEl = remoteAudioElsRef.current.get(streamID);
        if (!audioEl) {
          audioEl = document.createElement('audio');
          audioEl.autoplay = true;
          audioEl.setAttribute('autoplay', '');
          audioEl.setAttribute('playsinline', 'true');
          audioEl.setAttribute('webkit-playsinline', 'true');
          audioEl.dataset.zegoStreamId = streamID;
          if (container) {
            container.appendChild(audioEl);
          }
          remoteAudioElsRef.current.set(streamID, audioEl);
        }

        audioEl.srcObject = mediaStream;
        const appKeys = resolveAppUserKeysForStream(streamID, remoteZegoUserId);
        const shouldMute = !isSpeakerOnRef.current || isAnyPeerStreamMuted(appKeys);
        audioEl.muted = shouldMute;
        audioEl.volume = shouldMute ? 0 : 1.0;

        try {
          const playPromise = audioEl.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            await playPromise;
          }
          setIsPlaybackBlocked(false);
        } catch (playErr: any) {
          if (
            playErr?.name === 'NotAllowedError' ||
            String(playErr?.message || '').toLowerCase().includes('autoplay') ||
            String(playErr?.message || '').toLowerCase().includes('gesture')
          ) {
            setIsPlaybackBlocked(true);
          }
        }
      } catch (err) {
        console.warn(`[ZegoVoice] Failed to play remote stream ${streamID}:`, err);
      }
    },
    [
      isAnyPeerStreamMuted,
      rebuildActiveRemotePeers,
      resolveAppUserKeysForStream,
      resolveLocalZegoUserId,
      syncRemoteAudioElementsMute,
    ]
  );

  /**
   * Unlocks & plays all active remote <audio> elements after a user gesture on mobile browsers/PWAs.
   */
  const unlockAllRoomAudio = useCallback(async () => {
    voiceAudioMixer.initAudioSession();
    voiceAudioMixer.resumeAllPlayback();

    let stillBlocked = false;
    const elements = Array.from(remoteAudioElsRef.current.entries());
    for (const [streamID, audioEl] of elements) {
      const stream = remoteStreamsRef.current.get(streamID);
      if (stream && audioEl.srcObject !== stream) {
        audioEl.srcObject = stream;
      }
      const keys = resolveAppUserKeysForStream(streamID);
      const shouldMute = !isSpeakerOnRef.current || isAnyPeerStreamMuted(keys);
      audioEl.muted = shouldMute;
      audioEl.volume = shouldMute ? 0 : 1.0;

      if (audioEl.paused) {
        try {
          await audioEl.play();
        } catch (err: any) {
          if (err?.name === 'NotAllowedError') {
            stillBlocked = true;
          }
        }
      }
    }

    setIsPlaybackBlocked(stillBlocked);
  }, [isAnyPeerStreamMuted, resolveAppUserKeysForStream]);

  /**
   * Leaves seat / disables microphone:
   * - `releaseHardware = false`: Instant mute via `zg.mutePublishStreamAudio(localStream, true)`
   *   without destroying or recreating the stream (zero drop on mute or seat switch).
   * - `releaseHardware = true`: Stand up / kicked -> calls `zg.stopPublishingStream(streamID)`
   *   and `zg.destroyStream(localStream)` while keeping the user logged into the Zego room as a listener.
   */
  const disableMicOnSeat = useCallback((releaseHardware = false) => {
    const zg = engineRef.current || zegoEngineSingleton;
    const stream = localStreamRef.current;

    isMicOnRef.current = false;
    setIsMicOn(false);
    publishLocalVoiceLevel({
      isSpeaking: false,
      volume: 0,
      frequencyBars: [0.15, 0.15, 0.15, 0.15, 0.15],
    });
    voiceAudioMixer.setLocalMicMuted(true);

    if (releaseHardware) {
      if (zg && publishedStreamIdRef.current && isPublishingRef.current) {
        try {
          zg.stopPublishingStream(publishedStreamIdRef.current);
        } catch {}
      }
      isPublishingRef.current = false;
      setIsLocalStreamPublishing(false);
      publishedStreamIdRef.current = null;

      if (stream) {
        if (zg) {
          try {
            zg.destroyStream(stream);
          } catch {}
        }
        try {
          stream.getTracks().forEach((t) => t.stop());
        } catch {}
      }

      localStreamRef.current = null;
      setLocalStream(null);
      return;
    }

    // Instant non-destructive mute while seated
    if (stream) {
      if (zg) {
        try {
          zg.mutePublishStreamAudio(stream, true);
        } catch {}
      }
      stream.getAudioTracks().forEach((track) => {
        track.enabled = false;
      });
    }
  }, []);

  /**
   * Stops publishing, destroys local & remote streams, clears DOM <audio> elements,
   * stops sound level monitor, and logs out of the Zego room so zero ghost audio remains.
   */
  const cleanupAllConnections = useCallback(() => {
    const zg = engineRef.current || zegoEngineSingleton;
    const roomToLogout = loggedInRoomRef.current;

    disableMicOnSeat(true);

    const streamIds = Array.from(remoteStreamsRef.current.keys());
    for (const sid of streamIds) {
      stopPlayingRemoteStream(sid);
    }
    remoteStreamsRef.current.clear();
    remoteAudioElsRef.current.forEach((el) => {
      try {
        el.pause();
        el.srcObject = null;
        el.remove();
      } catch {}
    });
    remoteAudioElsRef.current.clear();
    streamOwnerUserIdRef.current.clear();
    streamOwnerNameRef.current.clear();
    lastRemoteSpeakingAtRef.current.clear();

    if (zg) {
      try {
        zg.setSoundLevelDelegate(false);
      } catch {}
      if (roomToLogout) {
        try {
          zg.logoutRoom(roomToLogout);
        } catch {}
      }
    }

    loggedInRoomRef.current = null;
    loginPromiseRef.current = null;
    isRoomConnectedRef.current = false;
    setIsLocalStreamPublishing(false);
    setRemoteStreams({});
    setActiveRemotePeers([]);
    clearVoiceLevels();
    setPeerLatencies({});
    setIsPlaybackBlocked(false);
  }, [disableMicOnSeat, stopPlayingRemoteStream]);

  // Room login & Zego event lifecycle
  useEffect(() => {
    if (!roomId || !userId) {
      cleanupAllConnections();
      return;
    }

    const creds = resolveZegoCredentials();
    if (!creds.isConfigured) {
      console.warn(
        '[ZegoVoice] VITE_ZEGO_APP_ID / VITE_ZEGO_SERVER_SECRET are still set to placeholders. Configure real credentials in .env to connect live Zego voice.'
      );
      return;
    }

    const zg = getOrCreateZegoEngine(creds.appID, creds.serverUrls);
    if (!zg) return;
    engineRef.current = zg;

    let cancelled = false;
    const activeZegoUid = resolveLocalZegoUserId();

    const handleRoomStreamUpdate = (
      eventRoomId: string,
      updateType: 'ADD' | 'DELETE',
      streamList: ZegoStreamList[]
    ) => {
      if (cancelled || eventRoomId !== roomId) return;
      if (updateType === 'ADD') {
        for (const item of streamList || []) {
          if (!item?.streamID) continue;
          startPlayingRemoteStream(item.streamID, item.user?.userID, item.user?.userName);
        }
      } else if (updateType === 'DELETE') {
        for (const item of streamList || []) {
          if (!item?.streamID) continue;
          stopPlayingRemoteStream(item.streamID);
        }
      }
    };

    let reconnectTimer: number | null = null;

    const handleRoomStateUpdate = (
      eventRoomId: string,
      state: 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED',
      errorCode: number
    ) => {
      if (cancelled || eventRoomId !== roomId) return;
      if (state === 'CONNECTED') {
        isRoomConnectedRef.current = true;
        if (reconnectTimer) {
          window.clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        // Re-ensure local stream is publishing if user was seated & unmuted before brief network drop
        const stream = localStreamRef.current;
        if (
          stream &&
          mySeatIndexRef.current !== null &&
          isMicOnRef.current &&
          !isPublishingRef.current
        ) {
          const sid = buildSelfStreamId(eventRoomId, activeZegoUid);
          try {
            const ok = zg.startPublishingStream(sid, stream);
            if (ok) {
              publishedStreamIdRef.current = sid;
              isPublishingRef.current = true;
              setIsLocalStreamPublishing(true);
              zg.mutePublishStreamAudio(stream, false);
            }
          } catch {}
        }
      } else if (state === 'DISCONNECTED') {
        isRoomConnectedRef.current = false;
        if (errorCode !== 0 && !reconnectTimer && loggedInRoomRef.current === roomId) {
          reconnectTimer = window.setTimeout(async () => {
            reconnectTimer = null;
            if (cancelled || roomIdRef.current !== roomId) return;
            try {
              const retryToken = generateZegoToken04(
                creds.appID,
                activeZegoUid,
                creds.serverSecret,
                86400
              );
              const reconnected = await zg.loginRoom(
                roomId,
                retryToken,
                {
                  userID: activeZegoUid,
                  userName: (userNameRef.current || 'Chatzo User').slice(0, 64),
                },
                { userUpdate: false }
              );
              if (reconnected && !cancelled) {
                loggedInRoomRef.current = roomId;
                isRoomConnectedRef.current = true;
              }
            } catch {}
          }, 2500);
        }
      }
    };

    const handleSoundLevelUpdate = (soundLevelList: ZegoSoundLevelInfo[]) => {
      if (cancelled || !Array.isArray(soundLevelList)) return;
      const now = Date.now();
      const nextUpdates: Record<string, PeerVoiceState> = {};

      for (const entry of soundLevelList) {
        const level = Number(entry?.soundLevel || 0);
        const normalizedVol = Math.min(1, Math.max(0, level / 65));

        if (entry.type === 'push' || entry.streamID === publishedStreamIdRef.current) {
          if (isMicOnRef.current) {
            const isSpeakingNow = level > 5;
            if (isSpeakingNow) lastLocalSpeakingAtRef.current = now;
            const keepSpeaking =
              isSpeakingNow || now - lastLocalSpeakingAtRef.current < 260;
            publishLocalVoiceLevel({
              isSpeaking: keepSpeaking,
              volume: keepSpeaking ? Math.max(0.14, normalizedVol) : 0,
              frequencyBars: keepSpeaking
                ? buildVoiceBars(Math.max(0.18, normalizedVol), 0)
                : [0.15, 0.15, 0.15, 0.15, 0.15],
            });
          }
          continue;
        }

        // Remote pulled stream
        const appKeys = resolveAppUserKeysForStream(entry.streamID);
        if (appKeys.length === 0) continue;

        const muted = isAnyPeerStreamMuted(appKeys);
        const isSpeakingNow = !muted && level > 6;
        if (isSpeakingNow) {
          lastRemoteSpeakingAtRef.current.set(entry.streamID, now);
        }
        const lastAt = lastRemoteSpeakingAtRef.current.get(entry.streamID) || 0;
        const keepSpeaking = !muted && (isSpeakingNow || now - lastAt < 260);
        const vol = keepSpeaking ? Math.max(0.15, normalizedVol) : 0;

        const peerState: PeerVoiceState = {
          isSpeaking: keepSpeaking,
          volume: vol,
          frequencyBars: buildVoiceBars(vol, entry.streamID.length * 0.7),
        };

        for (const k of appKeys) {
          nextUpdates[k] = peerState;
        }
      }

      if (Object.keys(nextUpdates).length > 0) {
        publishRemoteVoiceLevels(nextUpdates);
      }
    };

    const handleCapturedSoundLevelUpdate = (soundLevel: number) => {
      if (cancelled || !isMicOnRef.current) return;
      const now = Date.now();
      const level = Number(soundLevel || 0);
      const isSpeakingNow = level > 5;
      if (isSpeakingNow) lastLocalSpeakingAtRef.current = now;
      const keepSpeaking = isSpeakingNow || now - lastLocalSpeakingAtRef.current < 260;
      const normalizedVol = keepSpeaking
        ? Math.min(1, Math.max(0.14, level / 65))
        : 0;
      publishLocalVoiceLevel({
        isSpeaking: keepSpeaking,
        volume: normalizedVol,
        frequencyBars: buildVoiceBars(normalizedVol, 0),
      });
    };

    const handlePlayQualityUpdate = (streamID: string, stats: any) => {
      if (cancelled) return;
      const rtt = Number(stats?.audio?.audioLatency ?? stats?.rtt ?? 0);
      if (rtt > 0) {
        const keys = resolveAppUserKeysForStream(streamID);
        if (keys.length > 0) {
          setPeerLatencies((prev) => {
            const next = { ...prev };
            for (const k of keys) {
              next[k] = Math.round(rtt);
            }
            return next;
          });
        }
      }
    };

    const handleTokenWillExpire = (expRoomId: string) => {
      if (cancelled || expRoomId !== roomId) return;
      try {
        const renewed = generateZegoToken04(
          creds.appID,
          activeZegoUid,
          creds.serverSecret,
          86400
        );
        zg.renewToken(renewed, expRoomId);
      } catch (err) {
        console.warn('[ZegoVoice] Failed to renew Zego Token04:', err);
      }
    };

    const handleCustomCommand = (
      cmdRoomId: string,
      _fromUser: ZegoStreamList['user'],
      commandStr: string
    ) => {
      if (cancelled || cmdRoomId !== roomId) return;
      try {
        const payload = JSON.parse(commandStr) as ZegoSignalPayload;
        const target = payload?.targetId;
        const matchesSelf =
          target &&
          (target === userIdRef.current ||
            target === userUniqueIdRef.current ||
            target === activeZegoUid);
        if (!matchesSelf) return;

        if (payload.type === 'seat-mute' && payload.isMuted) {
          disableMicOnSeat(false);
          onForceMutedRef.current?.();
        } else if (payload.type === 'seat-kick') {
          disableMicOnSeat(true);
          onKickedRef.current?.();
        }
      } catch {}
    };

    zg.on('roomStreamUpdate', handleRoomStreamUpdate);
    zg.on('roomStateUpdate', handleRoomStateUpdate);
    zg.on('soundLevelUpdate', handleSoundLevelUpdate);
    zg.on('capturedSoundLevelUpdate', handleCapturedSoundLevelUpdate);
    zg.on('playQualityUpdate', handlePlayQualityUpdate);
    zg.on('tokenWillExpire', handleTokenWillExpire);
    zg.on('IMRecvCustomCommand', handleCustomCommand);

    const loginTask = (async (): Promise<boolean> => {
      if (loggedInRoomRef.current && loggedInRoomRef.current !== roomId) {
        try {
          zg.logoutRoom(loggedInRoomRef.current);
        } catch {}
        loggedInRoomRef.current = null;
      }

      const maxAttempts = 3;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        if (cancelled) return false;
        try {
          const token = generateZegoToken04(
            creds.appID,
            activeZegoUid,
            creds.serverSecret,
            86400
          );

          const ok = await zg.loginRoom(
            roomId,
            token,
            {
              userID: activeZegoUid,
              userName: (userNameRef.current || 'Chatzo User').slice(0, 64),
            },
            { userUpdate: false }
          );

          if (cancelled) {
            if (ok) {
              try {
                zg.logoutRoom(roomId);
              } catch {}
            }
            return false;
          }

          if (ok) {
            loggedInRoomRef.current = roomId;
            isRoomConnectedRef.current = true;
            try {
              zg.setSoundLevelDelegate(true, 200, { enableInBackground: false });
            } catch {}
            if (!isSpeakerOnRef.current) {
              try {
                zg.muteAllPlayAudioStreams(true);
              } catch {}
            }
            return true;
          }
        } catch {
          // Transient timeout (e.g. 1100002 network timeout) — retry after short backoff
        }

        if (attempt < maxAttempts - 1 && !cancelled) {
          await new Promise<void>((resolve) => {
            window.setTimeout(resolve, 1500 * (attempt + 1));
          });
        }
      }

      return false;
    })();

    loginPromiseRef.current = loginTask;

    return () => {
      cancelled = true;
      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      zg.off('roomStreamUpdate', handleRoomStreamUpdate);
      zg.off('roomStateUpdate', handleRoomStateUpdate);
      zg.off('soundLevelUpdate', handleSoundLevelUpdate);
      zg.off('capturedSoundLevelUpdate', handleCapturedSoundLevelUpdate);
      zg.off('playQualityUpdate', handlePlayQualityUpdate);
      zg.off('tokenWillExpire', handleTokenWillExpire);
      zg.off('IMRecvCustomCommand', handleCustomCommand);
      cleanupAllConnections();
    };
  }, [
    buildSelfStreamId,
    cleanupAllConnections,
    disableMicOnSeat,
    isAnyPeerStreamMuted,
    resolveAppUserKeysForStream,
    resolveLocalZegoUserId,
    roomId,
    startPlayingRemoteStream,
    stopPlayingRemoteStream,
    userId,
  ]);

  /**
   * Enables mic when taking/unmuting a seat:
   * - Reuses existing live stream via `zg.mutePublishStreamAudio(localStream, false)` if already created.
   * - Otherwise captures local audio via `zg.createStream({ camera: { audio: true, video: false, AEC: true, ANS: true, AGC: true } })`
   *   and publishes `${roomId}_${userId}` via `zg.startPublishingStream`.
   */
  const enableMicOnSeat = useCallback(
    async (_seatIndex: number): Promise<MediaStream | null> => {
      const activeRoomId = roomIdRef.current;
      const activeUserId = userIdRef.current;
      if (!activeRoomId || !activeUserId) return null;

      unlockAllRoomAudio().catch(() => {});

      const creds = resolveZegoCredentials();
      if (!creds.isConfigured) {
        setMicPermissionError(
          'Live voice is waiting for Zego AppID & ServerSecret in .env.'
        );
        return null;
      }

      const zg = engineRef.current || getOrCreateZegoEngine(creds.appID, creds.serverUrls);
      if (!zg) return null;
      engineRef.current = zg;

      // Ensure room login finished before publishing
      if (loggedInRoomRef.current !== activeRoomId && loginPromiseRef.current) {
        const loggedIn = await loginPromiseRef.current;
        if (!loggedIn) return null;
      }

      const zegoUid = resolveLocalZegoUserId();
      const streamID = buildSelfStreamId(activeRoomId, zegoUid);

      // Fast path: reuse existing live local audio stream without stopping/recreating
      const existingStream = localStreamRef.current;
      if (
        existingStream &&
        existingStream.getAudioTracks().some((t) => t.readyState === 'live')
      ) {
        existingStream.getAudioTracks().forEach((t) => {
          t.enabled = true;
        });
        try {
          zg.muteMicrophone(false);
        } catch {}
        try {
          zg.mutePublishStreamAudio(existingStream, false);
        } catch {}

        if (!isPublishingRef.current || publishedStreamIdRef.current !== streamID) {
          try {
            const started = zg.startPublishingStream(streamID, existingStream);
            if (started) {
              publishedStreamIdRef.current = streamID;
              isPublishingRef.current = true;
              setIsLocalStreamPublishing(true);
            }
          } catch {}
        }

        isMicOnRef.current = true;
        setIsMicOn(true);
        setMicPermissionStatus('granted');
        setMicPermissionError(null);
        voiceAudioMixer.setLocalMicMuted(false);
        return existingStream;
      }

      // Create new Zego local audio stream with AEC, ANS, and AGC enabled
      try {
        const stream = await zg.createStream({
          camera: {
            audio: true,
            video: false,
            AEC: true,
            ANS: true,
            AGC: true,
            channelCount: 1,
          },
        });

        // Guard if user exited room while permission prompt was open
        if (!roomIdRef.current || loggedInRoomRef.current !== activeRoomId) {
          try {
            zg.destroyStream(stream);
          } catch {}
          stream.getTracks().forEach((t) => t.stop());
          return null;
        }

        localStreamRef.current = stream;
        setLocalStream(stream);
        setMicPermissionStatus('granted');
        setMicPermissionError(null);
        voiceAudioMixer.setLocalMicMuted(false);

        const published = zg.startPublishingStream(streamID, stream);
        if (published) {
          publishedStreamIdRef.current = streamID;
          isPublishingRef.current = true;
          setIsLocalStreamPublishing(true);
          try {
            zg.mutePublishStreamAudio(stream, false);
          } catch {}
        }

        isMicOnRef.current = true;
        setIsMicOn(true);
        return stream;
      } catch (err: any) {
        const errMsg = String(err?.message || '').toLowerCase();
        const errCode = Number(err?.errorCode || err?.code || 0);
        const isDenied =
          err?.name === 'NotAllowedError' ||
          err?.name === 'PermissionDeniedError' ||
          errCode === 1103064 ||
          errMsg.includes('permission') ||
          errMsg.includes('denied');

        setMicPermissionStatus(isDenied ? 'denied' : 'unavailable');
        setMicPermissionError(
          isDenied
            ? 'Microphone access was blocked. Allow microphone permission in your browser/app settings to speak — you can keep listening to the room!'
            : 'Microphone device is unavailable or busy right now. You can still listen to everyone in the room.'
        );
        isMicOnRef.current = false;
        setIsMicOn(false);
        return null;
      }
    },
    [buildSelfStreamId, resolveLocalZegoUserId, unlockAllRoomAudio]
  );

  const setSpeakerEnabled = useCallback((enabled: boolean) => {
    isSpeakerOnRef.current = enabled;
    setIsSpeakerOnState(enabled);
    voiceAudioMixer.setSpeakerEnabled(enabled);

    const zg = engineRef.current || zegoEngineSingleton;
    if (zg) {
      try {
        zg.muteAllPlayAudioStreams(!enabled);
      } catch {}
    }

    syncRemoteAudioElementsMute();
    if (enabled) {
      unlockAllRoomAudio().catch(() => {});
    }
  }, [syncRemoteAudioElementsMute, unlockAllRoomAudio]);

  const setPeerMuted = useCallback(
    (peerUid: string, muted: boolean) => {
      if (!peerUid) return;
      if (muted) {
        mutedPeerIdsRef.current.add(peerUid);
      } else {
        mutedPeerIdsRef.current.delete(peerUid);
      }

      const zg = engineRef.current || zegoEngineSingleton;
      remoteAudioElsRef.current.forEach((audioEl, streamID) => {
        const keys = resolveAppUserKeysForStream(streamID);
        if (keys.includes(peerUid)) {
          const shouldMute = !isSpeakerOnRef.current || isAnyPeerStreamMuted(keys);
          audioEl.muted = shouldMute;
          audioEl.volume = shouldMute ? 0 : 1.0;
          if (zg) {
            try {
              zg.mutePlayStreamAudio(streamID, shouldMute);
            } catch {}
          }
        }
      });
    },
    [isAnyPeerStreamMuted, resolveAppUserKeysForStream]
  );

  const removePeer = useCallback(
    (peerUid: string) => {
      if (!peerUid) return;
      mutedPeerIdsRef.current.delete(peerUid);
      remoteStreamsRef.current.forEach((_stream, streamID) => {
        const keys = resolveAppUserKeysForStream(streamID);
        if (keys.includes(peerUid)) {
          stopPlayingRemoteStream(streamID);
        }
      });
    },
    [resolveAppUserKeysForStream, stopPlayingRemoteStream]
  );

  /**
   * Sends lightweight seat-moderation commands via Zego RTM custom command
   * (complementing Firestore real-time seat listeners).
   */
  const broadcastSignal = useCallback(
    async (payload: ZegoSignalPayload, overrideRoomId?: string): Promise<void> => {
      const targetRoomId = overrideRoomId || roomIdRef.current;
      const zg = engineRef.current || zegoEngineSingleton;
      if (!zg || !targetRoomId || !loggedInRoomRef.current) return;

      if (payload.type === 'leave') {
        return;
      }

      const targetId = payload.targetId;
      if (!targetId || targetId === 'all') return;

      // Resolve Zego userID (uniqueId if seated, else raw targetId)
      const targetIds = new Set<string>([targetId]);
      const seatedMatch = seatsRef.current.find((s) => s?.user?.id === targetId);
      if (seatedMatch?.user?.uniqueId) {
        targetIds.add(sanitizeZegoId(seatedMatch.user.uniqueId, targetId));
      }

      try {
        await zg.sendCustomCommand(
          targetRoomId,
          JSON.stringify(payload),
          Array.from(targetIds)
        );
      } catch {}
    },
    []
  );

  const clearMicPermissionError = useCallback(() => {
    setMicPermissionError(null);
  }, []);

  return {
    isMicOn,
    isLocalStreamPublishing,
    isSpeakerOn,
    localStream,
    remoteStreams,
    activeRemotePeers,
    peerLatencies,
    remoteVoiceStates: remoteVoiceStatesRef.current,
    localSoundLevel: localSoundLevelRef.current,
    isPlaybackBlocked,
    micPermissionStatus,
    micPermissionError,
    clearMicPermissionError,
    enableMicOnSeat,
    disableMicOnSeat,
    setSpeakerEnabled,
    setPeerMuted,
    removePeer,
    unlockAllRoomAudio,
    broadcastSignal,
    cleanupAllConnections,
  };
}
